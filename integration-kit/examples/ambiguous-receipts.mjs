// Offline, synthetic demonstration only. No wallet, network, payment, or fulfillment.
// Run: node integration-kit/examples/ambiguous-receipts.mjs
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const network = 'eip155:8453';
const hash = '0x' + 'a'.repeat(64);
const key = index => `${network}:${hash}:${index}`;
const terms = Object.freeze({ payer:'payer-A', recipient:'merchant-B', atomic:'1000000' });
const transfer = index => ({ ...terms, key:key(index), finalized:true, nativeUSDC:true });
const order = (id, eventKey, committedKey = null, result = null) =>
  ({ id, ...terms, eventKey, committedKey, result });

// committedKey represents a separately authenticated, durable merchant order binding.
// A candidate or reservation is not such a binding. This example does not implement
// merchant authentication, durable uniqueness, authorization, or RPC verification.
function review(orders, events) {
  const byKey = new Map();
  for (const event of events) {
    if (byKey.has(event.key)) throw Error('duplicate evidence key; hold entire review');
    byKey.set(event.key, event);
  }
  const claims = new Map();
  for (const o of orders) {
    for (const k of new Set([o.eventKey,o.committedKey].filter(Boolean))) {
      if (!claims.has(k)) claims.set(k, new Set());
      claims.get(k).add(o.id);
    }
  }
  return orders.map(o => {
    const e = byKey.get(o.eventKey);
    const matched = !!(e && e.finalized && e.nativeUSDC &&
      e.payer===o.payer && e.recipient===o.recipient && e.atomic===o.atomic);
    const settlement = matched ? 'MATCHED' : 'UNVERIFIED';
    const conflict = [o.eventKey,o.committedKey].filter(Boolean)
      .some(k => claims.get(k)?.size > 1);
    const linked = matched && !conflict && o.committedKey===e.key;
    const binding = conflict ? 'CONFLICT' : linked ? 'LINKED' : 'UNLINKED';
    const r = o.result;
    const result = !linked ? 'NOT_EVALUATED' : !r ? 'MISSING' :
      (r.orderId===o.id && typeof r.bytes==='string' &&
        typeof r.digest==='string' && sha(r.bytes)===r.digest) ?
        'SAVED_DIGEST_MATCH' : 'INVALID';
    const action = !matched || conflict || !linked ? 'HOLD_REVIEW' :
      result==='SAVED_DIGEST_MATCH' ? 'CHECK_AUTHENTICATED_RETRIEVAL' :
      result==='MISSING' ? 'CHECK_JOB_STATUS_NO_REPAY' : 'HOLD_REVIEW';
    return { order:o.id, settlement, binding, result, action };
  });
}
const a=transfer(4), b=transfer(5);
const saved = {orderId:'J',bytes:'synthetic result J',digest:sha('synthetic result J')};
function check(label, orders, events, expected) {
  assert.deepEqual(review(orders,events).map(x=>[x.settlement,x.binding,x.result,x.action]),expected,label);
  console.log('PASS',label);
}
const conflict=['MATCHED','CONFLICT','NOT_EVALUATED','HOLD_REVIEW'];
const unlinked=['MATCHED','UNLINKED','NOT_EVALUATED','HOLD_REVIEW'];
const missing=['MATCHED','LINKED','MISSING','CHECK_JOB_STATUS_NO_REPAY'];
const recovered=['MATCHED','LINKED','SAVED_DIGEST_MATCH','CHECK_AUTHENTICATED_RETRIEVAL'];
const invalid=['MATCHED','LINKED','INVALID','HOLD_REVIEW'];
const unverified=['UNVERIFIED','UNLINKED','NOT_EVALUATED','HOLD_REVIEW'];
check('same event, two orders: hold both',[order('J',a.key),order('K',a.key)],[a],[conflict,conflict]);
check('reverse arrival order cannot select winner',[order('K',a.key),order('J',a.key)],[a],[conflict,conflict]);
check('equal transfers, separate indices, no order binding',[order('J',a.key),order('K',b.key)],[a,b],[unlinked,unlinked]);
check('equal transfers, independently bound indices',[order('J',a.key,a.key),order('K',b.key,b.key)],[a,b],[missing,missing]);
check('authentic binding and saved J digest',[order('J',a.key,a.key,saved),order('K',b.key)],[a,b],[recovered,unlinked]);
check('conflicting claims override saved digest',[order('J',a.key,a.key,saved),order('K',a.key)],[a,b],[conflict,conflict]);
check('corrupted saved body',[order('J',a.key,a.key,{...saved,bytes:'changed'})],[a],[invalid]);
check('result belongs to wrong order',[order('J',a.key,a.key,{...saved,orderId:'K'})],[a],[invalid]);
check('unfinalized transfer',[order('J',a.key,a.key,saved)],[{...a,finalized:false}],[unverified]);
check('short payment',[order('J',a.key,a.key,saved)],[{...a,atomic:'999999'}],[unverified]);
assert.throws(()=>review([order('J',a.key)],[a,a]),/duplicate evidence key/);
console.log('PASS duplicate evidence key');
console.log('11/11 synthetic checks passed; no payment or fulfillment attempted.');
