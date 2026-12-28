import test from "node:test";
import assert from "node:assert/strict";
import {sample,replayEvidence,retryGate} from "./receipt-evidence-replay.mjs";
const {expected,S,T,L}=sample(), clone=structuredClone;
const sequences=Array.from({length:8},(_,i)=>i.toString(2).padStart(3,"0").replace(/0/g,"S").replace(/1/g,"T"));
const obs=s=>[...s].map(c=>clone(c==="S"?S:T));
for(const seq of sequences){
  test(seq+" returns at most one candidate",()=>{
    const r=replayEvidence(expected,obs(seq));
    assert.equal(r.candidate_count,seq==="SSS"?0:1);
    assert.equal(r.action,seq==="SSS"?"hold":"candidate_for_human_review");
    assert.equal(r.auto_post,false);assert.equal(r.invoice,"not_linked");
  });
  for(let i=0;i<3;i++)test(seq+" mismatch at "+i+" stays held",()=>{
    const a=obs(seq);a[i].report.payments[0].amount_base_units="1000001";
    const r=replayEvidence(expected,a);assert.equal(r.reason,"contradictory");assert.equal(r.candidate_count,0);
  });
}
test("legacy unlabeled single stays insufficient",()=>{
  assert.equal(replayEvidence(expected,[L]).strongest_observed_policy,"legacy_unspecified");
  assert.equal(replayEvidence(expected,[T,L]).candidate_count,1);
});
test("provider disagreement not unavailable; binding absent",()=>{
  const r=replayEvidence(expected,[T,{kind:"contradictory"}]);
  assert.equal(r.reason,"contradictory");assert.equal(r.action,"hold");assert.equal(r.invoice,"not_linked");assert.equal(r.auto_post,false);
  const u=replayEvidence(expected,[{kind:"unavailable"}]);assert.equal(u.reason,"unavailable");
});
test("transient unavailable does not erase previous stronger matching observation",()=>{
  assert.equal(replayEvidence(expected,[T,{kind:"unavailable"}]).candidate_count,1);
});
test("pending or incomplete stays held even with positive evidence",()=>{
  assert.equal(replayEvidence(expected,[T,{kind:"pending"}]).reason,"pending");
  assert.equal(replayEvidence(expected,[T,{kind:"report"}]).reason,"invalid_or_incomplete");
});
test("same height different finalized hash stays held",()=>{
  const other=clone(T);other.report.finalized_block_hash="0x"+"d".repeat(64);
  for(const p of other.report.provider_observations)p.finalized_block_hash=other.report.finalized_block_hash;
  assert.equal(replayEvidence(expected,[T,other]).reason,"contradictory");
});
test("different inclusion block stays held",()=>{
  const other=clone(T);other.report.payments[0].block_hash="0x"+"e".repeat(64);
  assert.equal(replayEvidence(expected,[T,other]).reason,"contradictory");
});
test("wrong source anchor never counts as two-source",()=>{
  const other=clone(T);other.report.provider_observations[1].finalized_height="101";
  assert.equal(replayEvidence(expected,[other]).candidate_count,0);
});
test("multiple endpoints same host not quorum",()=>{
  const other=clone(T);other.report.evidence_sources[1]="https://rpc-a.invalid/second";
  other.report.provider_observations[1].provider=other.report.evidence_sources[1];
  assert.equal(replayEvidence(expected,[other]).candidate_count,0);
});
test("wrong log, asset, or missing amount held",()=>{
  for(const mutate of [o=>o.report.payments[0].log_index=516,o=>o.report.asset="0x"+"3".repeat(40),o=>delete o.report.payments[0].amount_base_units]){
    const a=clone(T);mutate(a);assert.equal(replayEvidence(expected,[a]).candidate_count,0);
  }
});
test("malformed own expectation errors",()=>assert.throws(()=>replayEvidence({...expected,amount_base_units:5},[T])));
const rec=(status,id="a")=>({id,status,max_atomic:30000,...(status==="settled"?{settled_atomic:30000}:{})});
const gate=(attempts,budget_atomic=60000,max_attempts=2)=>retryGate({budget_atomic,max_attempts,attempts});
test("zero budget and insufficient fee cap stop",()=>{assert.equal(gate([],0).reason,"hold_budget_cap");assert.equal(gate([],29999).reason,"hold_budget_cap");});
test("exact budget eligible for separate manual approval, never authorized",()=>{let r=gate([],30000);assert.equal(r.new_authorization_eligible_for_review,true);assert.equal(r.spend_authorized,false);assert.equal(r.auto_retry,false);});
test("uncertain reserves full fee and forbids even a funded replacement",()=>{let r=gate([rec("uncertain")]);assert.equal(r.reason,"hold_uncertain_do_not_resign");assert.equal(r.reserved_atomic,30000);assert.equal(r.new_authorization_eligible_for_review,false);});
test("reserved authorization and settlement block duplicate payment",()=>{assert.equal(gate([rec("reserved")]).reason,"hold_uncertain_do_not_resign");assert.equal(gate([rec("settled")]).reason,"hold_already_settled");});
test("verified non-charge can be considered only under count cap",()=>{assert.equal(gate([rec("verified_not_charged")]).new_authorization_eligible_for_review,true);assert.equal(gate([rec("verified_not_charged"),rec("verified_not_charged","b")]).reason,"hold_attempt_cap");});
test("duplicate history IDs and unrecognized status rejected",()=>{assert.throws(()=>gate([rec("reserved"),rec("uncertain")]));assert.throws(()=>gate([rec("probably_failed")]));});
test("fee mismatch raises error",()=>assert.throws(()=>gate([{...rec("settled"),settled_atomic:10000}])));
