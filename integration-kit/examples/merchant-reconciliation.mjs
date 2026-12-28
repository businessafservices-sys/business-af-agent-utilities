// ReceiptVerify AF merchant reconciliation starter, Node >=20.
// Entirely local: no network, signer, wallet, payment, posting or file writes.
// Caller supplies independently recorded expectations and durable duplicate history.
import {createHash} from "node:crypto";
import {readFileSync, statSync} from "node:fs";
import {pathToFileURL} from "node:url";

export const NETWORK="eip155:8453";
export const ASSET="0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const PRICE=30000, MAX_ROWS=1000, MAX_HISTORY=100000, MAX_FILE=20_000_000;
const HASH=/^0x[0-9a-fA-F]{64}$/, ADDR=/^0x[0-9a-fA-F]{40}$/;
const ID=/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$/;
const UINT=/^(0|[1-9][0-9]{0,77})$/;
const UINT256=(1n<<256n)-1n;
const lower=x=>typeof x==="string"?x.toLowerCase():"";
const valid=(x,re)=>typeof x==="string"&&re.test(x);
const uint=x=>valid(x,UINT)&&BigInt(x)<=UINT256;
const idx=x=>Number.isSafeInteger(x)&&x>=0;
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const digest=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
const keyFor=(tx,li)=>NETWORK+":"+lower(tx)+":"+li;
const identity=r=>object(r)&&valid(r.tx_hash,HASH)&&idx(r.log_index)?keyFor(r.tx_hash,r.log_index):null;

function historyKeys(values) {
  if(!Array.isArray(values)||values.length>MAX_HISTORY)throw Error("Invalid reviewed_keys history");
  const keys=new Set();
  for(const k of values){
    const m=typeof k==="string"&&/^eip155:8453:(0x[0-9a-fA-F]{64}):(0|[1-9][0-9]*)$/.exec(k);
    if(!m||!idx(Number(m[2])))throw Error("Invalid reviewed key");
    keys.add(keyFor(m[1],Number(m[2])));
  }
  return keys;
}
function historyOrders(values) {
  if(!Array.isArray(values)||values.length>MAX_HISTORY||values.some(x=>!valid(x,ID)))throw Error("Invalid reviewed_order_ids history");
  return new Set(values);
}
function expectation(r) {
  if(!object(r)||!valid(r.order_id,ID)||!identity(r)||!valid(r.payer,ADDR)||!valid(r.recipient,ADDR)||
     !uint(r.amount_base_units)||r.amount_base_units==="0")return null;
  return {order_id:r.order_id,tx_hash:lower(r.tx_hash),payer:lower(r.payer),recipient:lower(r.recipient),
    amount_base_units:r.amount_base_units,log_index:r.log_index};
}
function incr(map,key){if(key!==null)map.set(key,(map.get(key)||0)+1);}
function fields(r){return {tx_hash:r.tx_hash,payer:r.payer,recipient:r.recipient,amount_base_units:r.amount_base_units,log_index:r.log_index};}
function makeBatch(rows) {
  const payload={evidence_policy:"two_source",payments:rows.map(fields)};
  const local_rows=rows.map(r=>({order_id:r.order_id,dedup_key:identity(r)}));
  const batch_id=digest({version:1,payload,local_rows});
  return {batch_id,price_atomic:PRICE,payload,local_rows};
}

// Deterministic, budget-capped queue, not payment authorization. Every batch
// fits the existing API 1–5 limit; all colliding rows (including malformed
// rows sharing a recognizable key or order ID) are held, not first-wins.
export function planReconciliation(ledger,budgetAtomic=0) {
  if(!object(ledger)||ledger.network!==NETWORK||lower(ledger.asset)!==ASSET||
     !Array.isArray(ledger.rows)||ledger.rows.length>MAX_ROWS)throw Error("Invalid Base native USDC ledger (max 1000 rows)");
  if(!Number.isSafeInteger(budgetAtomic)||budgetAtomic<0)throw Error("Budget must be a nonnegative safe integer in atomic USDC");
  const seen=historyKeys(ledger.reviewed_keys),orders=historyOrders(ledger.reviewed_order_ids);
  const keys=new Map(),ids=new Map();
  for(const r of ledger.rows){incr(keys,identity(r));incr(ids,object(r)&&valid(r.order_id,ID)?r.order_id:null);}
  const accepted=[],held=[];
  for(const [row_index,r] of ledger.rows.entries()){
    const e=expectation(r),key=identity(r);
    const order_id=object(r)&&valid(r.order_id,ID)?r.order_id:null;
    let reason;
    if(!e)reason="invalid_expectation";
    else if(keys.get(key)>1||ids.get(order_id)>1)reason="duplicate_input";
    else if(seen.has(key)||orders.has(order_id))reason="already_reviewed";
    if(reason)held.push({row_index,order_id,reason}); else accepted.push(e);
  }
  accepted.sort((a,b)=>a.order_id<b.order_id?-1:a.order_id>b.order_id?1:0);
  const maxBatches=Math.floor(budgetAtomic/PRICE);
  const scheduled=accepted.slice(0,maxBatches*5);
  const deferred=accepted.slice(scheduled.length).map(r=>({order_id:r.order_id,reason:"budget_not_scheduled"}));
  const batches=[];
  for(let i=0;i<scheduled.length;i+=5)batches.push(makeBatch(scheduled.slice(i,i+5)));
  return {schema_version:1,network:NETWORK,asset:ASSET,evidence_policy:"two_source",
    price_atomic_per_request:PRICE,budget_atomic:budgetAtomic,estimated_fee_atomic:batches.length*PRICE,
    estimate_all_eligible_atomic:Math.ceil(accepted.length/5)*PRICE,
    not_authorization:true,amount_paid_atomic:0,input_count:ledger.rows.length,
    scheduled_count:scheduled.length,held,deferred,batches,
    note:"Local planning only; inspect actual 402 terms and obtain separate explicit authorization before any submission."};
}

function endpoint(x) {
  if(typeof x!=="string"||x.length>2048)return null;
  try {
    const u=new URL(x);
    if(u.protocol!=="https:"||u.username||u.password||u.search||u.hash||!u.hostname)return null;
    return {name:u.href.replace(/\/+$/,""),host:u.hostname.toLowerCase()};
  } catch{return null;}
}
function strictQuorum(r) {
  if(!Array.isArray(r.evidence_sources)||!Array.isArray(r.provider_observations))return false;
  const completed=new Set(r.provider_observations.filter(x=>x?.status==="completed")
     .map(x=>endpoint(x.provider)?.name).filter(Boolean));
  const hosts=new Set(r.evidence_sources.map(endpoint).filter(x=>x&&completed.has(x.name)).map(x=>x.host));
  return hosts.size>=2;
}
function holdBatch(batch,reason) {
  return {batch_id:batch.batch_id,status:"hold",reason,records:batch.local_rows.map(r=>({...r,action:"hold"}))};
}
function reviewBatch(batch,report) {
  if(!object(report)||report.network!==NETWORK||lower(report.asset)!==ASSET||
     report.evidence_policy!=="two_source"||report.passed!==true||
     !Array.isArray(report.issues)||report.issues.length!==0||
     !Array.isArray(report.payments)||report.payments.length!==batch.payload.payments.length)
    return holdBatch(batch,"report_missing_or_not_clean");
  if(!uint(report.finalized_height)||!valid(report.finalized_block_hash,HASH)||!strictQuorum(report))
    return holdBatch(batch,"finalized_evidence_or_quorum_missing");
  const byKey=new Map();
  for(const p of report.payments){
    const k=identity(p);
    if(!k||byKey.has(k)||p.dedup_key!==k)return holdBatch(batch,"duplicate_or_invalid_report_key");
    byKey.set(k,p);
  }
  const records=[];
  for(let i=0;i<batch.payload.payments.length;i++){
    const e=batch.payload.payments[i],local=batch.local_rows[i],p=byKey.get(local.dedup_key);
    if(!p||p.passed!==true||p.decision!=="matched_finalized"||
       lower(p.tx_hash)!==e.tx_hash||lower(p.payer)!==e.payer||lower(p.recipient)!==e.recipient||
       p.amount_base_units!==e.amount_base_units||p.log_index!==e.log_index||
       !uint(p.block_number)||BigInt(p.block_number)>BigInt(report.finalized_height)||!valid(p.block_hash,HASH)||
       (p.issues!==undefined&&(!Array.isArray(p.issues)||p.issues.length!==0)))
      return holdBatch(batch,"exact_transfer_or_finality_mismatch");
    records.push({...local,action:"candidate_for_human_review",block_number:p.block_number,block_hash:lower(p.block_hash)});
  }
  return {batch_id:batch.batch_id,status:"candidate_batch_for_review",records};
}

// Regenerate the manifest from the original ledger and budget instead of
// accepting a possibly edited plan. Bind reports to exact request + local IDs;
// no response signatures or authenticity claims are provided by the digest.
// Deliberately hold a whole batch for any mismatch (other batches independent).
export function reviewReconciliation(ledger,budgetAtomic,responses) {
  const plan=planReconciliation(ledger,budgetAtomic);
  if(!Array.isArray(responses)||responses.length>plan.batches.length)throw Error("Invalid response collection");
  const wanted=new Set(plan.batches.map(b=>b.batch_id)), byId=new Map();
  for(const r of responses){
    if(!object(r)||!wanted.has(r.batch_id)||byId.has(r.batch_id))throw Error("Unexpected or duplicate batch ID");
    byId.set(r.batch_id,r.report);
  }
  const results=plan.batches.map(b=>byId.has(b.batch_id)?reviewBatch(b,byId.get(b.batch_id)):holdBatch(b,"response_missing"));
  const candidates=results.reduce((n,b)=>n+(b.status==="candidate_batch_for_review"?b.records.length:0),0);
  return {schema_version:1,mode:"local_evidence_review",candidate_count:candidates,
    held_count:plan.input_count-candidates,input_count:plan.input_count,
    input_holds:plan.held,budget_deferred:plan.deferred,results,
    auto_post:false,spend_authorized:false,amount_paid_atomic:0,
    limitation:"Caller must authenticate the result, confirm fee settlement separately, preserve authoritative order linkage and enforce durable transactional uniqueness. No cryptographic finality, identity or fulfillment proof."};
}

export function syntheticDemo() {
  const row=(i,extra={})=>({order_id:"demo-"+String(i).padStart(2,"0"),tx_hash:"0x"+i.toString(16).padStart(64,"0"),
    payer:"0x"+"1".repeat(40),recipient:"0x"+"2".repeat(40),amount_base_units:"1000000",log_index:0,...extra});
  const ledger={network:NETWORK,asset:ASSET,rows:[...Array.from({length:6},(_,i)=>row(i+1)),
    row(7),row(8,{tx_hash:row(7).tx_hash}),row(9)],reviewed_keys:[identity(row(9))],reviewed_order_ids:[]};
  const plan=planReconciliation(ledger,60000);
  const responses=plan.batches.map(batch=>({batch_id:batch.batch_id,report:{
    network:NETWORK,asset:ASSET,evidence_policy:"two_source",passed:true,issues:[],finalized_height:"100",
    finalized_block_hash:"0x"+"c".repeat(64),evidence_sources:["https://rpc-a.invalid/","https://rpc-b.invalid/"],
    provider_observations:[{provider:"https://rpc-a.invalid/",status:"completed"},{provider:"https://rpc-b.invalid/",status:"completed"}],
    payments:batch.payload.payments.map(p=>({...p,passed:true,decision:"matched_finalized",dedup_key:identity(p),block_number:"99",block_hash:"0x"+"b".repeat(64)}))
  }}));
  // A separate batch with a one-atomic-unit mismatch must hold.
  responses[1].report.payments[0].amount_base_units="1000001";
  return {synthetic:true,ledger,plan,responses,review:reviewReconciliation(ledger,60000,responses)};
}
function readJSON(path) {
  if(statSync(path).size>MAX_FILE)throw Error("Input file too large");
  return JSON.parse(readFileSync(path,"utf8"));
}
function budget(s) {if(!valid(s,/^(0|[1-9][0-9]*)$/)||!Number.isSafeInteger(Number(s)))throw Error("Invalid atomic budget");return Number(s);}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try {
    const [mode,ledgerPath,cap,reportPath,...rest]=process.argv.slice(2);
    if(rest.length)throw Error("Unexpected arguments");
    let result;
    if(mode==="demo"&&ledgerPath===undefined)result=syntheticDemo();
    else if(mode==="plan"&&ledgerPath!==undefined&&cap!==undefined&&reportPath===undefined)result=planReconciliation(readJSON(ledgerPath),budget(cap));
    else if(mode==="review"&&ledgerPath!==undefined&&cap!==undefined&&reportPath!==undefined)result=reviewReconciliation(readJSON(ledgerPath),budget(cap),readJSON(reportPath));
    else throw Error("Use demo | plan ledger.json budget_atomic | review ledger.json budget_atomic responses.json");
    console.log(JSON.stringify(result,null,2));
    if(mode==="plan"&&(result.held.length||result.deferred.length)||mode==="review"&&result.held_count>0)process.exitCode=2;
  } catch(e){console.error(e.message);process.exitCode=1;}
}
