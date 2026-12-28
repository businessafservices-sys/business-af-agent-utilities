import test from "node:test";
import assert from "node:assert/strict";
import {planReconciliation,reviewReconciliation,syntheticDemo,NETWORK,ASSET} from "./merchant-reconciliation.mjs";
const hash=n=>"0x"+n.toString(16).padStart(64,"0");
const row=(i,extra={})=>({order_id:"order-"+String(i).padStart(4,"0"),tx_hash:hash(i),payer:"0x"+"1".repeat(40),
 recipient:"0x"+"2".repeat(40),amount_base_units:"1000000",log_index:0,...extra});
const ledger=rows=>({network:NETWORK,asset:ASSET,rows,reviewed_keys:[],reviewed_order_ids:[]});
const key=p=>NETWORK+":"+p.tx_hash.toLowerCase()+":"+p.log_index;
function response(batch) {
 return {batch_id:batch.batch_id,report:{network:NETWORK,asset:ASSET,evidence_policy:"two_source",passed:true,issues:[],
 finalized_height:"100",finalized_block_hash:hash(100),evidence_sources:["https://a.invalid/","https://b.invalid/"],
 provider_observations:[{provider:"https://a.invalid/",status:"completed"},{provider:"https://b.invalid/",status:"completed"}],
 payments:batch.payload.payments.map(p=>({...p,passed:true,decision:"matched_finalized",dedup_key:key(p),block_number:"99",block_hash:hash(99)}))}};
}
const one=()=>ledger([row(1)]);
const example=()=>{const l=one(),plan=planReconciliation(l,30000);return {l,r:response(plan.batches[0])};};
function holdWith(change,reason) {
 const {l,r}=example();change(r.report);
 const result=reviewReconciliation(l,30000,[r]);
 assert.equal(result.candidate_count,0);
 assert.equal(result.results[0].reason,reason);
 assert.equal(result.auto_post,false);
}
test("100 receipts become exactly 20 five-receipt calls for 0.60 USDC",()=>{
 const p=planReconciliation(ledger(Array.from({length:100},(_,i)=>row(i+1))),600000);
 assert.equal(p.batches.length,20);assert.equal(p.estimated_fee_atomic,600000);assert.equal(p.scheduled_count,100);
 assert.ok(p.batches.every(b=>b.payload.payments.length===5&&b.payload.evidence_policy==="two_source"));
 assert.equal(p.not_authorization,true);assert.equal(p.amount_paid_atomic,0);
});
test("every size 0..151 fits batches, exact budget, all rows preserved",()=>{
 for(let n=0;n<=151;n++){
  const p=planReconciliation(ledger(Array.from({length:n},(_,i)=>row(i+1))),Math.ceil(n/5)*30000);
  assert.equal(p.batches.length,Math.ceil(n/5));assert.equal(p.scheduled_count,n);
  assert.equal(p.batches.flatMap(b=>b.payload.payments).length,n);
 }
});
test("budget below one payment defers all; limited cap retains leftovers",()=>{
 const l=ledger(Array.from({length:7},(_,i)=>row(i+1)));
 assert.equal(planReconciliation(l,29999).deferred.length,7);
 const p=planReconciliation(l,59999);
 assert.equal(p.scheduled_count,5);assert.equal(p.deferred.length,2);assert.equal(p.estimated_fee_atomic,30000);
});
test("invalid budget, network, asset, nonarray and missing history refused",()=>{
 for(const b of [-1,1.5,Infinity,NaN,"30000",Number.MAX_SAFE_INTEGER+1])assert.throws(()=>planReconciliation(one(),b));
 for(const change of [{network:"eip155:1"},{asset:hash(1)},{rows:null},{reviewed_keys:null},{reviewed_order_ids:null}])
 assert.throws(()=>planReconciliation({...one(),...change},30000));
});
test("no order ID in paid API payload; normalized hex and deterministic reordered input",()=>{
 const a=row(2,{payer:"0x"+"A".repeat(40)}),b=row(1);
 const p=planReconciliation(ledger([a,b]),30000),q=planReconciliation(ledger([b,a]),30000);
 assert.deepEqual(p.batches,q.batches);
 assert.equal(p.batches[0].payload.payments[1].payer,"0x"+"a".repeat(40));
 assert.ok(p.batches[0].payload.payments.every(r=>!("order_id"in r)));
});
test("all duplicate chain/log rows held; same tx with different log is allowed",()=>{
 const a=row(1),b=row(2,{tx_hash:a.tx_hash}),c=row(3,{tx_hash:a.tx_hash,log_index:1});
 const p=planReconciliation(ledger([a,b,c]),30000);
 assert.equal(p.held.length,2);assert.ok(p.held.every(x=>x.reason==="duplicate_input"));
 assert.equal(p.scheduled_count,1);
});
test("duplicate order IDs hold both even across distinct transaction hashes",()=>{
 const p=planReconciliation(ledger([row(1),row(2,{order_id:row(1).order_id})]),30000);
 assert.equal(p.held.length,2);assert.equal(p.scheduled_count,0);
});
test("malformed colliding record cannot leave a valid duplicate eligible",()=>{
 const a=row(1),p=planReconciliation(ledger([a,row(2,{tx_hash:a.tx_hash,amount_base_units:"bad"})]),30000);
 assert.equal(p.scheduled_count,0);assert.equal(p.held.length,2);
});
test("prior durable reviewed key or order ID excluded",()=>{
 const l=ledger([row(1),row(2),row(3)]);
 l.reviewed_keys=[key(row(1))];l.reviewed_order_ids=[row(2).order_id];
 const p=planReconciliation(l,30000);assert.equal(p.held.length,2);assert.equal(p.scheduled_count,1);
});
test("invalid expectation fields including exact atomic overflow held",()=>{
 const changes=[{amount_base_units:"1.2"},{amount_base_units:1},{amount_base_units:"01"},{amount_base_units:"0"},
 {amount_base_units:String(1n<<256n)},{log_index:-1},{log_index:0.1},{log_index:Number.MAX_SAFE_INTEGER+1},
 {payer:"bad"},{recipient:"bad"},{tx_hash:"bad"},{order_id:" "},{log_index:undefined}];
 const p=planReconciliation(ledger(changes.map((x,i)=>row(i+1,x))),300000);
 assert.equal(p.held.length,changes.length);assert.equal(p.scheduled_count,0);
});
test("exact response can become review candidate only, never post or payment",()=>{
 const {l,r}=example(),result=reviewReconciliation(l,30000,[r]);
 assert.equal(result.candidate_count,1);assert.equal(result.auto_post,false);assert.equal(result.spend_authorized,false);
 assert.equal(result.amount_paid_atomic,0);assert.equal(result.results[0].records[0].action,"candidate_for_human_review");
});
test("out-of-order exact receipt response is matched by key, not array position",()=>{
 const l=ledger([row(1),row(2),row(3)]),p=planReconciliation(l,30000),r=response(p.batches[0]);
 r.report.payments.reverse();
 assert.equal(reviewReconciliation(l,30000,[r]).candidate_count,3);
});
test("missing response holds entire batch",()=>{
 const result=reviewReconciliation(one(),30000,[]);
 assert.equal(result.candidate_count,0);assert.equal(result.results[0].reason,"response_missing");
});
test("unknown, duplicate, excess and altered manifest responses rejected",()=>{
 const {l,r}=example();
 assert.throws(()=>reviewReconciliation(l,30000,[{...r,batch_id:"wrong"}]));
 const l2=ledger(Array.from({length:6},(_,i)=>row(i+1))),p=planReconciliation(l2,60000),q=response(p.batches[0]);
 assert.throws(()=>reviewReconciliation(l2,60000,[q,q]));
 assert.throws(()=>reviewReconciliation(l,30000,[r,r]));
 assert.throws(()=>reviewReconciliation(ledger([row(1,{amount_base_units:"1000001"})]),30000,[r]));
 assert.throws(()=>reviewReconciliation(l,0,[r]));
});
test("negative, wrong network, wrong asset, downgraded policy, top-level issues, missing or extra payment hold",()=>{
 for(const m of [r=>r.passed=false,r=>r.network="eip155:1",r=>r.asset="0x00",r=>r.evidence_policy="single_provider",
 r=>r.issues=["issue"],r=>r.payments=[],r=>r.payments.push({...r.payments[0]})])holdWith(m,"report_missing_or_not_clean");
});
test("missing or malformed finalized evidence and provider quorum hold",()=>{
 for(const m of [r=>r.finalized_height="bogus",r=>r.finalized_block_hash="bad",r=>r.evidence_sources=[],
 r=>r.evidence_sources=["https://a.invalid/","https://a.invalid/path"],r=>r.provider_observations[1].status="http_429",
 r=>r.evidence_sources=["https://a.invalid/","https://name:pass@b.invalid/"]])holdWith(m,"finalized_evidence_or_quorum_missing");
});
test("same host with distinct completed endpoints is not a two-host quorum",()=>{
 holdWith(r=>{r.evidence_sources=["https://a.invalid/","https://a.invalid/path"];
 r.provider_observations=[{provider:"https://a.invalid/",status:"completed"},{provider:"https://a.invalid/path",status:"completed"}];},"finalized_evidence_or_quorum_missing");
});
test("exact amount, payer, recipient, decision and finality discrepancies hold",()=>{
 for(const m of [p=>p.amount_base_units="1000001",p=>p.payer="0x"+"9".repeat(40),p=>p.recipient="0x"+"9".repeat(40),
 p=>p.passed=false,p=>p.decision="pending",p=>p.block_number="101",p=>p.block_number="bad",p=>p.block_hash="bad",p=>p.issues=["mismatch"]])
 holdWith(r=>m(r.payments[0]),"exact_transfer_or_finality_mismatch");
});
test("response wrong dedup key or duplicate report item held",()=>{
 holdWith(r=>r.payments[0].dedup_key="bad","duplicate_or_invalid_report_key");
 const l=ledger([row(1),row(2)]),p=planReconciliation(l,30000),r=response(p.batches[0]);
 r.report.payments[1]={...r.report.payments[0]};
 assert.equal(reviewReconciliation(l,30000,[r]).results[0].reason,"duplicate_or_invalid_report_key");
});
test("partial batch mismatch holds all records in that batch, not unrelated batches",()=>{
 const l=ledger(Array.from({length:6},(_,i)=>row(i+1))),p=planReconciliation(l,60000),responses=p.batches.map(response);
 responses[0].report.payments[1].amount_base_units="1000001";
 const r=reviewReconciliation(l,60000,responses);
 assert.equal(r.candidate_count,1);assert.equal(r.held_count,5);assert.equal(r.results[0].status,"hold");
});
test("synthetic demo: five review candidates, four holds, two planned calls, zero paid",()=>{
 const d=syntheticDemo();
 assert.equal(d.synthetic,true);assert.equal(d.review.candidate_count,5);assert.equal(d.review.held_count,4);
 assert.equal(d.plan.estimated_fee_atomic,60000);assert.equal(d.review.amount_paid_atomic,0);
});
