import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync,spawn} from "node:child_process";
import {fileURLToPath} from "node:url";
import {RestartJournal} from "./receipt-restart-journal.mjs";
import {sample} from "./receipt-evidence-replay.mjs";
const {expected,S,T,L}=sample();
const moduleURL=new URL("./receipt-restart-journal.mjs",import.meta.url).href;
const sampleURL=new URL("./receipt-evidence-replay.mjs",import.meta.url).href;
function setup(t){
 const dir=mkdtempSync(join(tmpdir(),"receipt-journal-")),path=join(dir,"journal.sqlite");
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 return path;
}
function withDB(p,fn){const d=new RestartJournal(p);try{return fn(d);}finally{d.close();}}
const create=d=>d.createRequest("request-1",expected,60000,2);
function child(path,body){
 return `import {RestartJournal} from ${JSON.stringify(moduleURL)};import {sample} from ${JSON.stringify(sampleURL)};const {expected,S,T,L}=sample(); const d=new RestartJournal(${JSON.stringify(path)}); ${body}`;
}
test("forced process exit after committed reservation preserves uncertain cap and blocks resubmission",t=>{
 const p=setup(t);
 const r=spawnSync(process.execPath,["--input-type=module","-e",child(p,`d.createRequest("request-1",expected,60000,2);d.reserve("request-1","a");process.kill(process.pid,"SIGKILL");`)]);
 assert.equal(r.signal,"SIGKILL");
 withDB(p,d=>{
  const state=d.snapshot("request-1");assert.equal(state.gate.reserved_atomic,30000);assert.equal(state.gate.reason,"hold_uncertain_do_not_resign");
  assert.equal(d.reserve("request-1","a").reserved,false);assert.equal(d.reserve("request-1","b").reserved,false);
 });
});
test("forced exit after evidence, duplicate survives and late mismatch changes same review row",t=>{
 const p=setup(t);
 const r=spawnSync(process.execPath,["--input-type=module","-e",child(p,`d.createRequest("request-1",expected,60000,2);d.observe("request-1",T);process.kill(process.pid,"SIGKILL");`)]);
 assert.equal(r.signal,"SIGKILL");
 withDB(p,d=>{
  assert.equal(d.snapshot("request-1").review.candidate_count,1);
  const r=d.observe("request-1",T);assert.equal(r.duplicate,true);assert.equal(r.observation_count,1);
  assert.equal(d.observe("request-1",S).review.candidate_count,1);
  const bad=structuredClone(T);bad.report.payments[0].amount_base_units="1000001";
  assert.equal(d.observe("request-1",bad).review.reason,"contradictory"); assert.equal(d.snapshot("request-1").review_item_count,1);
 });
 withDB(p,d=>{let r=d.observe("request-1",T);assert.equal(r.review.candidate_count,0);assert.equal(r.review.action,"hold");assert.equal(r.review.auto_post,false);});
});
test("request and transfer exact identity immutable",t=>withDB(setup(t),d=>{
 assert.equal(create(d).created,true);assert.equal(create(d).created,false);
 assert.throws(()=>d.createRequest("different",expected,60000,2));
 assert.throws(()=>d.createRequest("request-1",expected,90000,3));
}));
test("verified non-charge permits only capped new reservation after restart",t=>{
 const p=setup(t);withDB(p,d=>{create(d);d.reserve("request-1","a");d.recordOutcome("request-1","a","uncertain");});
 withDB(p,d=>{
  assert.throws(()=>d.recordOutcome("request-1","a","verified_not_charged"));
  assert.equal(d.reserve("request-1","b").reserved,false);
  d.recordOutcome("request-1","a","verified_not_charged",{evidence_ref:"synthetic-check-a"});
  assert.equal(d.reserve("request-1","b").reserved,true);
  d.recordOutcome("request-1","b","verified_not_charged",{evidence_ref:"synthetic-check-b"});
  assert.equal(d.reserve("request-1","c").reason,"hold_attempt_cap");
 });
});
test("settled fee cannot be rewritten or duplicated",t=>withDB(setup(t),d=>{
 create(d);d.reserve("request-1","a");
 assert.throws(()=>d.recordOutcome("request-1","a","settled",{settled_atomic:1,evidence_ref:"synthetic"}));
 d.recordOutcome("request-1","a","settled",{settled_atomic:30000,evidence_ref:"synthetic"});
 assert.equal(d.reserve("request-1","b").reason,"hold_already_settled");
 assert.throws(()=>d.recordOutcome("request-1","a","verified_not_charged",{evidence_ref:"synthetic"}));
}));
test("zero budget no reservation",t=>withDB(setup(t),d=>{
 d.createRequest("request-1",expected,0,2);assert.equal(d.reserve("request-1","a").reason,"hold_budget_cap");
}));
test("canonical object ordering duplicate",t=>withDB(setup(t),d=>{
 create(d);d.observe("request-1",T);
 const reordered=Object.fromEntries(Object.entries(T).reverse());assert.equal(d.observe("request-1",reordered).duplicate,true);
}));
test("observation limit fails closed and survives retry",t=>withDB(setup(t),d=>{
 create(d);d.observe("request-1",T);
 for(let i=0;i<99;i++)d.observe("request-1",{...S,synthetic_id:i});
 assert.equal(d.snapshot("request-1").review.candidate_count,1);
 assert.equal(d.observe("request-1",{...S,synthetic_id:100}).review.reason,"observation_limit_manual_review");
 assert.equal(d.observe("request-1",T).review.candidate_count,0);
}));
test("concurrent separate processes reserve at most one attempt",async t=>{
 const p=setup(t);withDB(p,d=>create(d));
 function run(a){return new Promise((resolve,reject)=>{
  const proc=spawn(process.execPath,["--input-type=module","-e",child(p,`console.log(JSON.stringify(d.reserve("request-1",${JSON.stringify(a)})));d.close();`)]);
  let out="",err="";proc.stdout.on("data",b=>out+=b);proc.stderr.on("data",b=>err+=b);proc.on("error",reject);
  proc.on("close",code=>code===0?resolve(JSON.parse(out)):reject(Error(err)));
 });}
 const results=await Promise.all([run("a"),run("b")]);assert.equal(results.filter(r=>r.reserved).length,1);
 withDB(p,d=>assert.equal(d.snapshot("request-1").gate.reserved_atomic,30000));
});
