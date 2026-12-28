// ReceiptVerify local single-transfer restart journal. Node 24+, built-in SQLite.
// No network, credentials, payment, signing or ledger posting. Use synthetic data
// for this evaluation. Caller must authenticate all reports and settlement facts.
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { replayEvidence, retryGate } from "./receipt-evidence-replay.mjs";
const PRICE=30000, MAX_REPORT_BYTES=256000, MAX_REPORTS=100;
const ID=/^[A-Za-z0-9_.:-]{1,128}$/;
const safeId=x=>typeof x==="string"&&ID.test(x);
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==="object"?
  Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
function json(x){
  const s=JSON.stringify(canonical(x));
  if(typeof s!=="string"||Buffer.byteLength(s)>MAX_REPORT_BYTES)throw Error("Invalid or oversized JSON");
  return s;
}
const hash=s=>createHash("sha256").update(s).digest("hex");
const expectFields=["network","asset","tx_hash","payer","recipient","amount_base_units","log_index"];
function expectedValue(e){
  if(!e||typeof e!=="object")throw Error("Invalid expectation");
  const fields=Object.fromEntries(expectFields.map(k=>[k,e[k]]));
  // Normalize address/hash casing, preserve exact integers.
  for(const k of ["asset","tx_hash","payer","recipient"])if(typeof fields[k]==="string")fields[k]=fields[k].toLowerCase();
  const checked=replayEvidence(fields,[]);
  return {fields,key:checked.dedup_key};
}
const VERSION=1;
export class RestartJournal {
  constructor(path){
    if(typeof path!=="string"||!path||path===":memory:")throw Error("Use a dedicated file-backed journal");
    this.db=new DatabaseSync(path);
    try {
      this.db.exec("PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;");
      this.tx(()=>{
        const v=this.db.prepare("PRAGMA user_version").get().user_version;
        if(v===VERSION)return;
        if(v!==0||this.db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get().n!==0)throw Error("Incompatible journal database");
        this.db.exec(`
          CREATE TABLE requests(id TEXT PRIMARY KEY, transfer_key TEXT UNIQUE NOT NULL, expected TEXT NOT NULL,
            budget INTEGER NOT NULL CHECK(budget>=0), max_attempts INTEGER NOT NULL CHECK(max_attempts BETWEEN 1 AND 20), overflow INTEGER NOT NULL DEFAULT 0 CHECK(overflow IN (0,1)));
          CREATE TABLE observations(request_id TEXT NOT NULL REFERENCES requests(id), digest TEXT NOT NULL, body TEXT NOT NULL,
            PRIMARY KEY(request_id,digest));
          CREATE TABLE review_items(transfer_key TEXT PRIMARY KEY,request_id TEXT UNIQUE NOT NULL REFERENCES requests(id), body TEXT NOT NULL);
          CREATE TABLE attempts(attempt_id TEXT PRIMARY KEY, request_id TEXT NOT NULL REFERENCES requests(id), max_atomic INTEGER NOT NULL,
            status TEXT NOT NULL CHECK(status IN ('reserved','uncertain','settled','verified_not_charged')),
            settled_atomic INTEGER NOT NULL DEFAULT 0, evidence_ref TEXT);
          PRAGMA user_version=1;`);
      });
    }catch(e){this.db.close();throw e;}
  }
  tx(fn){
    this.db.exec("BEGIN IMMEDIATE");
    try{const out=fn();this.db.exec("COMMIT");return out;}catch(e){this.db.exec("ROLLBACK");throw e;}
  }
  close(){this.db.close();}
  request(id){
    if(!safeId(id))throw Error("Invalid request ID");
    const r=this.db.prepare("SELECT * FROM requests WHERE id=?").get(id);
    if(!r)throw Error("Unknown request");
    return r;
  }
  createRequest(id,expected,budget_atomic,max_attempts){
    if(!safeId(id))throw Error("Invalid request ID");
    retryGate({budget_atomic,max_attempts,attempts:[]});
    const {key,fields}=expectedValue(expected),body=json(fields);
    return this.tx(()=>{
      const prior=this.db.prepare("SELECT * FROM requests WHERE id=? OR transfer_key=?").all(id,key);
      if(prior.length){
        if(prior.length!==1||prior[0].id!==id||prior[0].transfer_key!==key||prior[0].expected!==body||
           prior[0].budget!==budget_atomic||prior[0].max_attempts!==max_attempts)throw Error("Request identity or immutable terms conflict");
        return {created:false,transfer_key:key};
      }
      this.db.prepare("INSERT INTO requests(id,transfer_key,expected,budget,max_attempts) VALUES(?,?,?,?,?)").run(id,key,body,budget_atomic,max_attempts);
      this.db.prepare("INSERT INTO review_items VALUES(?,?,?)").run(key,id,json(replayEvidence(fields,[])));
      return {created:true,transfer_key:key};
    });
  }
  history(id){
    return this.db.prepare("SELECT attempt_id AS id,max_atomic,status,settled_atomic FROM attempts WHERE request_id=? ORDER BY attempt_id").all(id);
  }
  gate(id){
    const r=this.request(id);
    return retryGate({budget_atomic:r.budget,max_attempts:r.max_attempts,attempts:this.history(id)});
  }
  // Atomically reserve estimated fee *before* any external authorized submission.
  // This is not authorization. Replaying an attempt ID never creates permission
  // to send or sign again; check authoritative settlement before any transition.
  reserve(id,attemptId){
    if(!safeId(attemptId))throw Error("Invalid attempt ID");
    return this.tx(()=>{
      const r=this.request(id),prev=this.db.prepare("SELECT * FROM attempts WHERE attempt_id=?").get(attemptId);
      if(prev){
        if(prev.request_id!==id)throw Error("Attempt ID already bound to another request");
        return {reserved:false,reason:"existing_attempt_reconcile_only",spend_authorized:false,gate:this.gate(id)};
      }
      const g=this.gate(id);
      if(!g.new_authorization_eligible_for_review)return {reserved:false,reason:g.reason,spend_authorized:false,gate:g};
      this.db.prepare("INSERT INTO attempts(attempt_id,request_id,max_atomic,status) VALUES(?,?,?,'reserved')").run(attemptId,r.id,PRICE);
      return {reserved:true,reason:"recorded_reservation_not_payment_authorization",spend_authorized:false,gate:this.gate(id)};
    });
  }
  // Terminal outcomes require independently verified external evidence. This
  // reference is merely a local pointer, not proof; the helper cannot verify it.
  recordOutcome(id,attemptId,status,{settled_atomic=0,evidence_ref=null}={}){
    if(!safeId(attemptId)||!["uncertain","settled","verified_not_charged"].includes(status))throw Error("Invalid outcome");
    if(status==="settled"?settled_atomic!==PRICE:settled_atomic!==0)throw Error("Unexpected settlement amount");
    if(status!=="uncertain"&&!safeId(evidence_ref))throw Error("Terminal outcome needs verified evidence reference");
    if(status==="uncertain"&&evidence_ref!==null)throw Error("Uncertain outcome cannot claim verified evidence");
    return this.tx(()=>{
      this.request(id);
      const a=this.db.prepare("SELECT * FROM attempts WHERE attempt_id=? AND request_id=?").get(attemptId,id);
      if(!a)throw Error("Unknown attempt");
      if(a.status===status&&a.settled_atomic===settled_atomic&&a.evidence_ref===evidence_ref)return this.gate(id);
      if(!["reserved","uncertain"].includes(a.status))throw Error("Terminal attempt cannot be rewritten");
      this.db.prepare("UPDATE attempts SET status=?,settled_atomic=?,evidence_ref=? WHERE attempt_id=?").run(status,settled_atomic,evidence_ref,attemptId);
      return this.gate(id);
    });
  }
  // A single durable review item, not a posted accounting entry. Persist every
  // distinct supplied observation and re-evaluate all of them; a late mismatch
  // updates the same item to hold, including after an unclean process exit.
  observe(id,observation){
    const body=json(observation),digest=hash(body);
    return this.tx(()=>{
      const r=this.request(id);
      const prev=this.db.prepare("SELECT body FROM observations WHERE request_id=? AND digest=?").get(id,digest);
      if(prev&&prev.body!==body)throw Error("Observation digest collision");
      if(!prev){
        const n=this.db.prepare("SELECT count(*) AS n FROM observations WHERE request_id=?").get(id).n;
        if(n>=MAX_REPORTS)this.db.prepare("UPDATE requests SET overflow=1 WHERE id=?").run(id);
        else this.db.prepare("INSERT INTO observations VALUES(?,?,?)").run(id,digest,body);
      }
      const observations=this.db.prepare("SELECT body FROM observations WHERE request_id=? ORDER BY digest").all(id).map(x=>JSON.parse(x.body));
      const out=replayEvidence(JSON.parse(r.expected),observations);
      const overflow=this.request(id).overflow===1;
      if(overflow){out.reason="observation_limit_manual_review";out.candidate_count=0;out.action="hold";}
      this.db.prepare("UPDATE review_items SET body=? WHERE request_id=?").run(json(out),id);
      return {duplicate:!!prev,observation_count:observations.length,review:out};
    });
  }
  snapshot(id){
    return this.tx(()=>{
      const r=this.request(id);
      const item=this.db.prepare("SELECT body FROM review_items WHERE request_id=?").get(id);
      if(!item)throw Error("Missing durable review item");
      return {transfer_key:r.transfer_key,review_item_count:1,review:JSON.parse(item.body),gate:this.gate(id)};
    });
  }
}
