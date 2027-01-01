// No network, signing, payment, or ledger writes. Synthetic decoded logs only.
import assert from 'node:assert/strict';
const integer = x => typeof x === 'string' && /^[1-9][0-9]*$/.test(x);
const address = x => typeof x === 'string' && /^0x[0-9a-f]{40}$/.test(x);
const txHash = x => typeof x === 'string' && /^0x[0-9a-f]{64}$/.test(x);
export function review(expected, evidence) {
  const hold = reason => ({decision:'hold', reason});
  if (!expected || !evidence || !['eip155:8453','eip155:84532'].includes(expected.network)) return hold('invalid_scope');
  const asset = expected.network === 'eip155:8453' ? '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913' : '0x036cbd53842c5426634e7929541ec2318f3dcf7e';
  const {payer,vault,merchant,feeRecipient,gross,net,fee} = expected;
  if (![payer,vault,merchant,feeRecipient].every(address) || new Set([payer,vault,merchant,feeRecipient]).size!==4 ||
      ![gross,net,fee].every(integer) || BigInt(gross)!==BigInt(net)+BigInt(fee) ||
      !txHash(expected.hash) || typeof expected.orderId !== 'string' || !expected.orderId) return hold('invalid_expectations');
  if (evidence.network!==expected.network || evidence.hash!==expected.hash || evidence.status!=='success' || evidence.finalized!==true || !Array.isArray(evidence.transfers)) return hold('missing_or_unfinalized_evidence');
  const logs=evidence.transfers;
  if (!logs.every(l=>l && Number.isSafeInteger(l.index)&&l.index>=0&&address(l.token)&&address(l.from)&&address(l.to)&&integer(l.amount)) ||
      new Set(logs.map(l=>l.index)).size!==logs.length) return hold('malformed_or_duplicate_logs');
  const legs=[[payer,vault,gross],[vault,merchant,net],[vault,feeRecipient,fee]];
  const chosen=[];
  for (const [from,to,amount] of legs) {
    const matches=logs.filter(l=>l.token===asset&&l.from===from&&l.to===to);
    if(matches.length!==1||matches[0].amount!==amount) return hold('missing_ambiguous_or_wrong_transfer');
    chosen.push(matches[0].index);
  }
  if (new Set(chosen).size!==3) return hold('overlapping_legs');
  const related=logs.filter(l=>l.token===asset&&(l.from===vault||l.to===vault));
  if(related.length!==3) return hold('unexpected_vault_transfer');
  return {decision:'candidate_for_review',orderId:expected.orderId,keys:chosen.map(i=>expected.network+':'+expected.hash+':'+i),gross,net,fee};
}
// Fixed synthetic example; not a P2Flux receipt, chain proof, or paid settlement.
const a=n=>'0x'+String(n).repeat(40);
const asset='0x036cbd53842c5426634e7929541ec2318f3dcf7e';
const expected={network:'eip155:84532',hash:'0x'+'a'.repeat(64),orderId:'demo-order',payer:a(1),vault:a(2),merchant:a(3),feeRecipient:a(4),gross:'20000',net:'17000',fee:'3000'};
const evidence={network:expected.network,hash:expected.hash,status:'success',finalized:true,transfers:[
 {index:10,token:asset,from:a(1),to:a(2),amount:'20000'},
 {index:11,token:asset,from:a(2),to:a(3),amount:'17000'},
 {index:12,token:asset,from:a(2),to:a(4),amount:'3000'}]};
const cases=[
 ['valid split',e=>e,true],
 ['wrong fee',e=>{e.transfers[2].amount='2999';return e},false],
 ['wrong merchant',e=>{e.transfers[1].to=a(5);return e},false],
 ['wrong token',e=>{e.transfers[0].token=a(9);return e},false],
 ['not finalized',e=>{e.finalized=false;return e},false],
 ['duplicate index',e=>{e.transfers[2].index=11;return e},false],
 ['ambiguous repeated leg',e=>{e.transfers.push({...e.transfers[0],index:13});return e},false],
 ['unexpected vault transfer',e=>{e.transfers.push({index:14,token:asset,from:a(2),to:a(5),amount:'1'});return e},false],
 ['wrong transaction',e=>{e.hash='0x'+'b'.repeat(64);return e},false],
 ['failed transaction',e=>{e.status='reverted';return e},false],
 ['wrong network',e=>{e.network='eip155:8453';return e},false]
];
for(const [name,change,pass] of cases) {
 const actual=review(expected,change(structuredClone(evidence)));
 assert.equal(actual.decision==='candidate_for_review',pass,name);
 console.log('PASS',name);
}
assert.equal(review({...expected,fee:'3001'},evidence).decision,'hold');
console.log('PASS inconsistent expectations');
console.log('12/12 synthetic tests passed; no network or payment.');
