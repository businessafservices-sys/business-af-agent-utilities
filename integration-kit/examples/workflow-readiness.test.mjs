import {test} from "node:test";
import assert from "node:assert/strict";
import {planWork,checkReadiness} from "./workflow-readiness.mjs";

const NOW=Date.parse("2026-12-28T03:31:56.888Z");
const HASH="0x"+ "a".repeat(64), TX="0x791d72adcb55d50d77970f28a6d60a488e85a82323582fcf4ad97015ed13153f";
const p={tx_hash:TX,payer:"0x1601843c5e9bc251a3272907010afa41fa18347e",
 recipient:"0x8f10b468b06c6fd214b65f87778827f7d113f996",amount_base_units:"1001297861",
 log_index:515,passed:true,decision:"matched_finalized",block_number:"45130346",
 block_hash:HASH,dedup_key:"eip155:8453:"+TX+":515"};
const A="https://base.drpc.org/", B="https://base.gateway.tenderly.co/";
function receipt(policy="two_source") {return {charge:0,reference_test:true,verified:true,report:{
  passed:true,issues:[],network:"eip155:8453",asset:"0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
  evidence_policy:policy,evidence_source:A,evidence_sources:[A,B],
  provider_observations:[{provider:A,status:"completed"},{provider:B,status:"completed"},
   {provider:"https://base-rpc.publicnode.com/",status:"http_429"}],
  finalized_height:"76186743",finalized_block_hash:HASH,payments:[structuredClone(p)]}};}
function head(){return {chain:"base",chain_id:8453,number:"76191706",hash:HASH,
 timestamp:"2026-12-28T03:31:56.000Z",observed_at:new Date(NOW).toISOString(),finality_verified:false};}
const reply=(x,status=200,headers={})=>new Response(JSON.stringify(x),{status,headers});
function fake({r=()=>reply(receipt()),c=()=>reply(head()),policy="two_source"}={}) {
 const calls=[], waits=[]; let time=NOW;
 const run=()=>checkReadiness({policy,clock:()=>time,pause:async ms=>{waits.push(ms);time+=ms;},
  fetchImpl:async(url,opts)=>{
   calls.push(url);
   assert.equal(opts.method,"GET");assert.equal(opts.redirect,"error");
   assert.equal(opts.credentials,"omit");
   assert.deepEqual(opts.headers,{Accept:"application/json"});
   assert.equal(opts.body,undefined);
   assert.ok(opts.signal instanceof AbortSignal);
   return url.endsWith("/v1/head")?c():r();
  }});
 return {run,calls,waits};
}
test("cost planner chooses cheaper legal batches, exact atomic amounts",()=>{
 const x=planWork({receipts:100,invoices:100,transactions:10,budgetAtomic:1150000});
 assert.equal(x.total_atomic,1150000);assert.equal(x.all_single_atomic,6200000);
 assert.equal(x.savings_atomic,5050000);assert.equal(x.budget_status,"within_estimate");
 assert.equal(x.amount_paid_atomic,0);assert.equal(x.spend_authorized,false);
 assert.equal(x.rows.reduce((s,t)=>s+t.calls,0),26);
});
test("all workload counts 0..150 match dynamic-programming optimum",()=>{
 function optimum(n,min,max,one,batch){
  const dp=[0];
  for(let i=1;i<=n;i++){
   dp[i]=dp[i-1]+one;
   for(let k=min;k<=max&&k<=i;k++)dp[i]=Math.min(dp[i],dp[i-k]+batch);
  }
  return dp[n];
 }
 for(let n=0;n<=150;n++){
  assert.equal(planWork({invoices:n}).total_atomic,optimum(n,4,25,30000,100000));
  assert.equal(planWork({transactions:n}).total_atomic,optimum(n,2,5,20000,75000));
  assert.equal(planWork({receipts:n}).total_atomic,Math.ceil(n/5)*30000);
  assert.equal(planWork({receipts:n,invoices:n,transactions:n}).rows.reduce((s,r)=>s+r.covered,0),3*n);
 }
});
test("budget, beta cap, malformed/overflow counts",()=>{
 assert.equal(planWork({receipts:1,budgetAtomic:29999}).budget_status,"over_budget");
 assert.equal(planWork({receipts:1}).budget_status,"not_set");
 assert.equal(planWork({transactions:125}).chainpulse_day_cap_exceeded,false);
 assert.equal(planWork({transactions:126}).chainpulse_day_cap_exceeded,true);
 for(const n of [-1,NaN,Infinity,1.5,1000001,"5",null])assert.throws(()=>planWork({receipts:n}));
 assert.throws(()=>planWork({budgetAtomic:-1}));assert.throws(()=>planWork({budgetAtomic:1.9}));
});
test("both free checks pass; provider rate limit remains visible",async()=>{
 const s=fake(),x=await s.run();
 assert.equal(x.evaluation_status,"ready_for_free_evaluation");
 assert.equal(x.receipt.provider_rate_limit_reported,true);
 assert.equal(x.chainpulse.status,"head_observed");
 assert.equal(x.amount_paid_atomic,0);assert.equal(x.spend_authorized,false);
 assert.equal(s.calls.length,2);
});
test("both origins start concurrently, no duplicated provider probe",async()=>{
 let resolveReceipt,resolveHead;
 const r=new Promise(res=>resolveReceipt=res),c=new Promise(res=>resolveHead=res);
 const s=fake({r:()=>r,c:()=>c}), pending=s.run();
 assert.equal(s.calls.length,2);
 resolveReceipt(reply(receipt()));resolveHead(reply(head()));
 assert.equal((await pending).evaluation_status,"ready_for_free_evaluation");
});
test("bounded HTTP429 retry respects Retry-After",async()=>{
 let n=0;
 const s=fake({r:()=>++n===1?reply({},429,{"Retry-After":"1"}):reply(receipt())});
 const x=await s.run();assert.equal(x.receipt.status,"reference_matched");
 assert.equal(x.receipt.attempts,2);assert.deepEqual(s.waits,[1000]);assert.equal(s.calls.length,3);
});
test("long retry-after stops without retrying",async()=>{
 const s=fake({r:()=>reply({},429,{"Retry-After":"60"})});
 const x=await s.run();assert.equal(x.receipt.reason,"rate_limited");
 assert.equal(x.receipt.attempts,1);assert.deepEqual(s.waits,[]);assert.equal(x.evaluation_status,"hold");
});
test("second retryable failure is terminal and doesn't affect ChainPulse",async()=>{
 const s=fake({r:()=>reply({},503)});
 const x=await s.run();assert.equal(x.receipt.reason,"temporarily_unavailable");
 assert.equal(x.receipt.attempts,2);assert.equal(x.chainpulse.status,"head_observed");
 assert.equal(s.calls.length,3);assert.deepEqual(s.waits,[500]);
});
test("temporary transport failure retried at most once",async()=>{
 let seen=0;
 const s=fake({r:()=>{if(++seen===1)throw Error("timeout");return reply(receipt());}});
 const x=await s.run();assert.equal(x.receipt.attempts,2);assert.equal(x.receipt.status,"reference_matched");
});
test("unexpected payment request is not retried or signed",async()=>{
 const s=fake({r:()=>reply({},402)});const x=await s.run();
 assert.equal(x.receipt.reason,"unexpected_payment_required");assert.equal(s.calls.length,2);
 assert.equal(x.spend_authorized,false);
});
test("unverified 200 holds without downgrading or retrying",async()=>{
 const d=receipt();d.verified=false;d.report.passed=false;
 const s=fake({r:()=>reply(d)});const x=await s.run();
 assert.equal(x.receipt.reason,"reference_unverified_provider_rate_limit");
 assert.equal(x.receipt.policy,"two_source");assert.equal(s.calls.length,2);
 assert.ok(!s.calls.some(u=>u.endsWith("/receipt/probe")));
});
test("duplicate/absent provider evidence fails strict policy",async()=>{
 for(const mutate of [d=>d.report.evidence_sources=[A,A.slice(0,-1)],
  d=>d.report.provider_observations=[{provider:A,status:"completed"},{provider:B,status:"http_429"}],
  d=>d.report.evidence_sources=[]]){
   const d=receipt();mutate(d);const s=fake({r:()=>reply(d)});
   assert.equal((await s.run()).receipt.reason,"required_source_quorum_missing");
 }
});
test("explicit single-source policy only; never automatic",async()=>{
 const d=receipt("single_provider");
 const s=fake({r:()=>reply(d),policy:"single_provider"});
 const x=await s.run();assert.equal(x.receipt.status,"reference_matched");
 assert.ok(s.calls.some(u=>u.endsWith("/receipt/probe")));
 const strict=fake({r:()=>reply(d)});
 assert.equal((await strict.run()).receipt.reason,"reference_evidence_mismatch");
});
test("exact transfer, identity, log, finalized block and policy required",async()=>{
 for(const mutate of [
  d=>d.report.payments[0].payer="0x00",d=>d.report.payments[0].amount_base_units="1001297862",
  d=>d.report.payments[0].log_index=514,d=>d.report.payments[0].dedup_key="wrong",
  d=>d.report.finalized_height="1",d=>d.report.network="eip155:1",
  d=>d.report.asset="0x00",d=>d.report.issues=["mismatch"],d=>d.report.payments=[],
  d=>d.report.payments[0].block_hash="0x00",d=>d.report.evidence_policy="single_provider"
 ]){const d=receipt();mutate(d);assert.equal((await fake({r:()=>reply(d)}).run()).receipt.reason,"reference_evidence_mismatch");}
});
test("malformed and oversized responses fail without retry",async()=>{
 for(const r of [()=>new Response("not json"),()=>new Response("{}",{headers:{"content-length":"524289"}}),
  ()=>new Response("x".repeat(524289))]){
  const s=fake({r});const x=await s.run();assert.equal(x.receipt.reason,"malformed_or_incomplete_response");
  assert.equal(s.calls.length,2);
 }
});
test("stale or future head reports hold, not false availability",async()=>{
 for(const t of [NOW-121000,NOW+31000]){
  const d=head();d.timestamp=new Date(t).toISOString();
  assert.equal((await fake({c:()=>reply(d)}).run()).chainpulse.reason,"head_stale_or_clock_skew");
 }
 const d=head();d.chain_id=1;
 assert.equal((await fake({c:()=>reply(d)}).run()).chainpulse.reason,"head_evidence_malformed");
});
test("invalid policy fails without network access",async()=>{
 let called=false;
 await assert.rejects(checkReadiness({policy:"auto",fetchImpl:()=>{called=true;}}));
 assert.equal(called,false);
});
