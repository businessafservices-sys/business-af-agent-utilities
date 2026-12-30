// Run with Node 20+. Only the literal --live flag enables two free GETs.
import {Client} from '../javascript/index.mjs';
import assert from 'node:assert/strict';
const hash='0x791d72adcb55d50d77970f28a6d60a488e85a82323582fcf4ad97015ed13153f';
const args=process.argv.slice(2);
if(args.length && (args.length!==1 || args[0]!=='--live')) throw Error('Use no flags or --live');
const live=args.length===1;
const allowed=new Set([
  'https://business-af-agent-utilities.risskit20.workers.dev/receipt/two-source-probe',
  'https://chainpulse-intelligence.risskit20.workers.dev/v1/preview/'+hash
]);
const client=new Client({fetchImpl:(url,init)=>{
  assert.equal(init.method,'GET');
  assert.equal(init.redirect,'error');
  assert.deepEqual(Object.keys(init.headers),['Accept']);
  assert.ok(live && allowed.delete(url),'unexpected network request');
  return fetch(url,init);
}});
// Synthetic ledger only. No path here can issue a charge, release an order or deliver goods.
const expected={payer:'wallet-A',recipient:'merchant-B',atomic:'12500000'};
const event={...expected,network:'eip155:8453',nativeUSDC:true,finalized:true,hash:'sample-A',index:4};
function review(e,used){
  if(!e || e.finalized!==true || e.network!=='eip155:8453' || e.nativeUSDC!==true) return 'HOLD_EVIDENCE';
  if(e.payer!==expected.payer || e.recipient!==expected.recipient || e.atomic!==expected.atomic) return 'HOLD_MISMATCH';
  if(used.has([e.network,e.hash,e.index].join(':'))) return 'HOLD_REUSED_EVENT';
  return 'CHECK_ORDER_AND_DELIVERY';
}
const credited=new Set(['eip155:8453:sample-A:4']);
for(const [scenario,change,want] of [
  ['missing response, separate log',{index:5},'CHECK_ORDER_AND_DELIVERY'],
  ['duplicate claim',{},'HOLD_REUSED_EVENT'],
  ['short by one atomic unit',{atomic:'12499999'},'HOLD_MISMATCH'],
  ['wrong merchant',{recipient:'merchant-C'},'HOLD_MISMATCH'],
  ['unfinalized',{finalized:false},'HOLD_EVIDENCE'],
  ['wrong asset',{nativeUSDC:false},'HOLD_EVIDENCE']
]){
  const decision=review({...event,...change},credited);
  assert.equal(decision,want);
  console.log('Synthetic |',scenario,'=>',decision);
}
if(live){
  const probe=await client.receiptProbe(true);
  const row=probe.report?.payments?.[0];
  assert.ok(probe.charge===0 && probe.reference_test===true && probe.verified===true &&
    probe.report?.evidence_policy==='two_source' && row?.tx_hash===hash &&
    row?.decision==='matched_finalized' && row?.log_index===515,'Hold: unexpected reference evidence');
  console.log('Fixed historical reference matched. No customer order checked.');
  const preview=await client.chainPreview(hash);
  console.log('ChainPulse observation only:',preview);
}
console.log('No payment or fulfillment attempted.');
