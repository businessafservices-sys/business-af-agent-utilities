import {test} from "node:test";
import assert from "node:assert/strict";
import {Client, routes,PaymentUncertain} from "./index.mjs";
const enc=x=>Buffer.from(JSON.stringify(x)).toString("base64");
function setup(){
 const calls=[], offer={x402Version:2,resource:{url:routes.receipt[0]+"/v1/receipt"},accepts:[{scheme:"exact",network:"eip155:8453",amount:"20000",asset:"0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",payTo:"0x887162005b9f141d3c885bd86fdecd31a90e00ec"}]};
 let uncertain=false;
 const client=new Client({fetchImpl:async(url,opts)=>{
  calls.push([url,opts]);
  if(opts.headers["PAYMENT-SIGNATURE"]){if(uncertain)throw new Error("timeout");return new Response('{"result":{"passed":true}}',{status:200,headers:{"payment-response":enc({success:true,transaction:"0x"+"a".repeat(64),network:"eip155:8453"})}});}
  return new Response("{}",{status:402,headers:{"payment-required":enc(offer)}});
 }});
 return {client,calls,offer,signed:()=>enc({x402Version:2,resource:offer.resource,accepted:offer.accepts[0],payload:{signature:"test-only",authorization:{from:"0x"+"1".repeat(40),to:offer.accepts[0].payTo,value:"20000",nonce:"0x"+"2".repeat(64)}}}),fail:()=>uncertain=true};
}
test("quote and cap are no spend",async()=>{const {client,calls,signed}=setup();const q=await client.prepare("receipt",{});assert.equal(calls[0][1].headers["PAYMENT-SIGNATURE"],undefined);await assert.rejects(client.submit(q,signed()));await assert.rejects(client.submit(q,signed(),{authorize:true,maxAtomic:19999}));assert.equal(calls.length,1);});
test("reject altered terms",async()=>{const {client,offer}=setup();for(const [k,v] of [["amount","1"],["network","eip155:1"],["payTo","0x00"],["asset","0x00"]]){const o=offer.accepts[0][k];offer.accepts[0][k]=v;await assert.rejects(client.prepare("receipt",{}));offer.accepts[0][k]=o;}});
test("immutable body and no replay",async()=>{const {client,calls,signed}=setup();const data={payments:[1]},q=await client.prepare("receipt",data);data.payments.push(2);assert.equal((await client.submit(q,signed(),{authorize:true,maxAtomic:20000})).payment.success,true);assert.deepEqual(JSON.parse(calls[1][1].body),{payments:[1]});await assert.rejects(client.submit(q,signed(),{authorize:true,maxAtomic:20000}));assert.equal(calls.length,2);});
test("uncertain outcome does not retry",async()=>{const {client,calls,signed,fail}=setup();const q=await client.prepare("receipt",{});fail();await assert.rejects(client.submit(q,signed(),{authorize:true,maxAtomic:20000}),PaymentUncertain);await assert.rejects(client.submit(q,signed(),{authorize:true,maxAtomic:20000}));assert.equal(calls.length,2);});
test("signed offer mismatch and unknown route",async()=>{const {client,calls,offer,signed}=setup();const q=await client.prepare("receipt",{});offer.accepts[0].amount="1";await assert.rejects(client.submit(q,signed(),{authorize:true,maxAtomic:20000}));await assert.rejects(client.prepare("__proto__",{}));assert.equal(calls.length,1);});

const revisedPins={"receipt":20000,"invoice":20000,"invoice_batch":50000,"clean":20000,"schema":10000,"file":50000,"math":20000,"data":20000,"chain_report":15000,"chain_batch":49000};
const oldPins={receipt:30000,invoice:30000,invoice_batch:100000,chain_report:20000,chain_batch:75000};
for(const [route,amount] of Object.entries(revisedPins))test("unsigned current price: "+route,async()=>{const {client,calls,offer}=setup();offer.resource.url=routes[route][0]+"/v1/"+routes[route][1];offer.accepts[0].amount=String(amount);const q=await client.prepare(route,{});assert.equal(q.amountAtomic,amount);assert.equal(calls[0][1].headers["PAYMENT-SIGNATURE"],undefined);if(oldPins[route]){offer.accepts[0].amount=String(oldPins[route]);await assert.rejects(client.prepare(route,{}),/pinned terms/);}});
