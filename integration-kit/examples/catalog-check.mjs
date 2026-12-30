// Node 20+. Run node integration-kit/examples/catalog-check.mjs [--live]
// Offline by default. Live mode only GETs our two public discovery documents.
// No wallet, payment, POST, cookie, retry or redirect. Does not test third-party indexing.
import assert from 'node:assert/strict';
import {routes} from '../javascript/index.mjs';
const origins=['https://business-af-agent-utilities.risskit20.workers.dev','https://chainpulse-intelligence.risskit20.workers.dev'];
const expected=Object.values(routes);
assert.equal(expected.length,10);
const asset='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
const payTo='0x887162005b9f141d3c885bd86fdecd31a90e00ec';
function verify(origin,d) {
  const list=expected.filter(([base])=>base===origin);
  assert.equal(list.length,origin===origins[0]?8:2);
  assert.equal(d.mode,'live');
  assert.equal(d.version,1);
  assert.equal(d.resources.length,list.length);
  assert.equal(d.resourceCatalog.length,list.length);
  for (const [,path,amount] of list) {
    const url=origin+'/v1/'+path;
    assert.ok(d.resources.includes(url),url+' missing URL');
    const row=d.resourceCatalog.find(x=>x.resource===url);
    assert.equal(row?.method,'POST',url+' method');
    const compatible=row.accepts.some(a=>a.scheme==='exact'&&a.network==='eip155:8453'&&
      a.asset?.toLowerCase()===asset&&a.payTo?.toLowerCase()===payTo&&a.amount===String(amount));
    assert.ok(compatible,url+' expected Base USDC amount '+amount+' and original recipient');
  }
}
const args=process.argv.slice(2);
assert.ok(!args.length||(args.length===1&&args[0]==='--live'));
for (const origin of origins) {
  if(args.length) {
    const res=await fetch(origin+'/.well-known/x402',{method:'GET',redirect:'error',credentials:'omit',signal:AbortSignal.timeout(15000)});
    assert.equal(res.status,200,origin+' discovery status');
    verify(origin,await res.json());
    console.log('Public catalog matches SDK',origin);
  } else {
    const resourceCatalog=expected.filter(([base])=>base===origin).map(([,path,n])=>({resource:origin+'/v1/'+path,method:'POST',accepts:[{scheme:'exact',network:'eip155:8453',asset,payTo,amount:String(n)}]}));
    const d={version:1,mode:'live',resources:resourceCatalog.map(x=>x.resource),resourceCatalog};
    verify(origin,d);
    for(const change of [x=>x.mode='disabled',x=>x.resources.pop(),x=>x.resourceCatalog.pop(),x=>x.resourceCatalog[0].method='GET',...['asset','network','amount','scheme','payTo'].map(k=>x=>x.resourceCatalog[0].accepts[0][k]='unexpected')]){
      const altered=structuredClone(d);change(altered);assert.throws(()=>verify(origin,altered));
    }
    console.log('Synthetic catalog and 9 negative checks passed',origin);
  }
}
