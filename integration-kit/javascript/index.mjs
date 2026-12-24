const BA = "https://business-af-agent-utilities.risskit20.workers.dev";
const CP = "https://chainpulse-intelligence.risskit20.workers.dev";
const ASSET = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const PAYEE = "0x887162005b9f141d3c885bd86fdecd31a90e00ec";
const HASH = /^0x[0-9a-fA-F]{64}$/;
const LIMIT = 2_000_000;
export const routes = Object.freeze(Object.fromEntries(Object.entries({
  receipt: [BA,"receipt",30000], invoice:[BA,"invoice",30000],
  invoice_batch:[BA,"batch",100000], clean:[BA,"clean",20000],
  schema:[BA,"schema",10000], file:[BA,"file",50000],
  math:[BA,"math",20000], data:[BA,"data",20000],
  chain_report:[CP,"report",20000], chain_batch:[CP,"batch",75000]
}).map(([k,v])=>[k,Object.freeze(v)])));
export class PaymentUncertain extends Error {}
function routeInfo(route) {
  if (!Object.hasOwn(routes,route)) throw new Error("Unknown route");
  return routes[route];
}
const url = r => {const [o,p]=routeInfo(r); return o+"/v1/"+p;};
function body(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Expected JSON object");
  const result=JSON.stringify(value,(_,v)=>{if(typeof v==="number"&&!Number.isFinite(v))throw new Error("Non-finite number");return v;});
  if (Buffer.byteLength(result)>LIMIT) throw new Error("Request too large");
  return result;
}
function decode(value) {
  if (typeof value!=="string" || value.length>500000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value) || value.length%4!==0) throw new Error("Invalid x402 header");
  const x=JSON.parse(Buffer.from(value,"base64").toString("utf8"));
  if(!x||typeof x!=="object"||Array.isArray(x))throw new Error("Invalid x402 object");
  return x;
}
function validate(offer,route) {
  const a=offer.accepts?.[0];
  if (offer.x402Version!==2||offer.resource?.url!==url(route)||offer.accepts?.length!==1||
      a?.scheme!=="exact"||a.network!=="eip155:8453"||String(a.amount)!==String(routeInfo(route)[2])||
      String(a.asset).toLowerCase()!==ASSET||String(a.payTo).toLowerCase()!==PAYEE) throw new Error("Payment offer differs from pinned terms");
  return a;
}
function canonical(v) {
  if (Array.isArray(v)) return "["+v.map(canonical).join(",")+"]";
  if(v&&typeof v==="object") return "{"+Object.keys(v).sort().map(k=>JSON.stringify(k)+":"+canonical(v[k])).join(",")+"}";
  return JSON.stringify(v);
}
export class Client {
  #prepared=new WeakSet();
  #usedAuthorizations=new Set();
  #fetch; #timeout;
  constructor({fetchImpl=globalThis.fetch,timeoutMs=60000}={}) {this.#fetch=fetchImpl;this.#timeout=timeoutMs;}
  async #call(method,url,data,payment) {
    const headers={Accept:"application/json"};
    if(data!==undefined)headers["Content-Type"]="application/json";
    if(payment!==undefined)headers["PAYMENT-SIGNATURE"]=payment;
    const res=await this.#fetch(url,{method,headers,body:data,redirect:"error",signal:AbortSignal.timeout(this.#timeout)});
    const reader=res.body?.getReader();
    if(!reader)throw new Error("Missing response body");
    const chunks=[];let size=0;
    try {while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>LIMIT){await reader.cancel();throw new Error("Response too large");}chunks.push(value);}}
    finally{reader.releaseLock();}
    return {status:res.status,headers:res.headers,result:JSON.parse(Buffer.concat(chunks).toString("utf8"))};
  }
  async #free(method,url,data) {
    const r=await this.#call(method,url,data);
    if(r.status<200||r.status>=300)throw new Error("Free request HTTP "+r.status);
    return r.result;
  }
  openapi(service="businessaf"){if(!["businessaf","chainpulse"].includes(service))throw new Error("Unknown service");return this.#free("GET",(service==="businessaf"?BA:CP)+"/openapi.json");}
  demo(route){const [o,p]=routeInfo(route);if(o!==BA)throw new Error("Business AF only");return this.#free("GET",o+"/demo/"+p);}
  preflight(route,value){const [o,p]=routeInfo(route);if(o!==BA)throw new Error("Business AF only");return this.#free("POST",o+"/preflight/"+p,body(value));}
  receiptProbe(twoSource=false){return this.#free("GET",BA+(twoSource?"/receipt/two-source-probe":"/receipt/probe"));}
  receiptStatus(){return this.#free("GET",BA+"/receipt/status");}
  chainHead(){return this.#free("GET",CP+"/v1/head");}
  chainPreview(hash){if(typeof hash!=="string"||!HASH.test(hash)||hash.length!==66)throw new Error("Invalid hash");return this.#free("GET",CP+"/v1/preview/"+hash);}
  async prepare(route,value){
    const requestBody=body(value);
    const r=await this.#call("POST",url(route),requestBody);
    if(r.status!==402)throw new Error("Expected unsigned HTTP 402, got "+r.status);
    const rawOffer=r.headers.get("payment-required");validate(decode(rawOffer),route);
    const quote=Object.freeze({route,requestBody,rawOffer,amountAtomic:routeInfo(route)[2]});
    this.#prepared.add(quote);return quote;
  }
  async submit(quote,signedPayment,{authorize=false,maxAtomic=0}={}){
    if(authorize!==true||!Number.isSafeInteger(maxAtomic)||maxAtomic<quote.amountAtomic)throw new Error("Explicit authorization and integer USDC cap required");
    const accepted=validate(decode(quote.rawOffer),quote.route),signed=decode(signedPayment);
    if(signed.x402Version!==2||canonical(signed.accepted)!==canonical(accepted)||signed.resource?.url!==url(quote.route)||!signed.payload||typeof signed.payload!=="object"||Array.isArray(signed.payload))throw new Error("Signed payment does not match prepared terms");
    const auth=signed.payload.authorization,payer=String(auth?.from).toLowerCase(),nonce=String(auth?.nonce).toLowerCase();
    if(String(auth?.to).toLowerCase()!==PAYEE||String(auth?.value)!==String(quote.amountAtomic)||!/^0x[0-9a-f]{40}$/.test(payer)||nonce.length!==66||!HASH.test(nonce))throw new Error("EIP-3009 authorization differs from pinned amount or recipient");
    const key=payer+":"+nonce;
    if(this.#usedAuthorizations.has(key))throw new Error("Authorization already submitted by this client");
    if(!this.#prepared.delete(quote))throw new Error("Quote not prepared by client or already submitted");
    this.#usedAuthorizations.add(key);
    try {
      const r=await this.#call("POST",url(quote.route),quote.requestBody,signedPayment);
      const receipt=decode(r.headers.get("payment-response"));
      if(r.status<200||r.status>=300||receipt.success!==true||typeof receipt.transaction!=="string"||receipt.transaction.length!==66||!HASH.test(receipt.transaction)||receipt.network!=="eip155:8453")throw new Error("Settlement or fulfillment not confirmed");
      return {result:r.result,payment:receipt};
    } catch(e){throw new PaymentUncertain("Do not retry or sign again; reconcile original authorization and on-chain payment.",{cause:e});}
  }
}
