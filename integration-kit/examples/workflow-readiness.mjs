// No-spend integration readiness and workload planner, Node.js >=20.
// This file cannot sign/submit payments. Only three exact public GET URLs are allowed.
import { pathToFileURL } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";

const BA = "https://business-af-agent-utilities.risskit20.workers.dev";
const CP = "https://chainpulse-intelligence.risskit20.workers.dev";
const URLS = Object.freeze({
  two_source: BA + "/receipt/two-source-probe",
  single_provider: BA + "/receipt/probe",
  chain: CP + "/v1/head"
});
const allowed = new Set(Object.values(URLS));
const ASSET = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const REF = Object.freeze({
  tx_hash: "0x791d72adcb55d50d77970f28a6d60a488e85a82323582fcf4ad97015ed13153f",
  payer: "0x1601843c5e9bc251a3272907010afa41fa18347e",
  recipient: "0x8f10b468b06c6fd214b65f87778827f7d113f996",
  amount_base_units: "1001297861", log_index: 515
});
const HASH = /^0x[0-9a-fA-F]{64}$/;
const UINT = /^(0|[1-9][0-9]{0,19})$/;
const RETRYABLE = new Set([429, 502, 503, 504]);
const MAX_BODY = 524288;
const lower = s => typeof s === "string" ? s.toLowerCase() : "";
const uint = s => typeof s === "string" && UINT.test(s);
const hash = s => typeof s === "string" && s.length === 66 && HASH.test(s);
const numeric = (n, name, max=1_000_000) => {
  if (!Number.isSafeInteger(n) || n < 0 || n > max) throw Error("Invalid "+name);
  return n;
};
const usd = n => (n / 1_000_000).toFixed(6);

// Minimize advertised per-call fees with full batches and cheapest legal remainder.
// Planning only. No reservations/capability to pay, no assumed discounts.
export function planWork({receipts=0,invoices=0,transactions=0,budgetAtomic=null}={}) {
  numeric(receipts,"receipt count"); numeric(invoices,"invoice count");
  numeric(transactions,"transaction count");
  if (budgetAtomic !== null) numeric(budgetAtomic,"budget",Number.MAX_SAFE_INTEGER);
  const r = Math.ceil(receipts/5);
  const iFull = Math.floor(invoices/25), iRem = invoices % 25;
  const iUseRemainderBatch = iRem>=4 || (iFull>0 && iRem===3); // redistribute one invoice to meet the four-invoice minimum
  const iBatch = iFull + (iUseRemainderBatch ? 1 : 0), iSingle = iUseRemainderBatch ? 0 : iRem;
  const cFull = Math.floor(transactions/5), cRem = transactions%5;
  const cBatch = cFull + (cRem>=4 ? 1 : 0), cSingle = cRem<4 ? cRem : 0;
  const rows = [
    {route:"/v1/receipt",service:"Business AF",calls:r,covered:receipts,unit_atomic:20000},
    {route:"/v1/batch",service:"Business AF",calls:iBatch,covered:invoices-iSingle,unit_atomic:50000},
    {route:"/v1/invoice",service:"Business AF",calls:iSingle,covered:iSingle,unit_atomic:20000},
    {route:"/v1/batch",service:"ChainPulse",calls:cBatch,covered:transactions-cSingle,unit_atomic:49000},
    {route:"/v1/report",service:"ChainPulse",calls:cSingle,covered:cSingle,unit_atomic:15000}
  ].map(x=>({...x,cost_atomic:x.calls*x.unit_atomic}));
  const total = rows.reduce((s,x)=>s+x.cost_atomic,0);
  const allSingles = receipts*20000+invoices*20000+transactions*15000;
  return {rows, total_atomic:total, total_usdc:usd(total),
    all_single_atomic:allSingles, savings_atomic:allSingles-total,
    savings_usdc:usd(allSingles-total), budget_atomic:budgetAtomic,
    budget_status:budgetAtomic===null?"not_set":total<=budgetAtomic?"within_estimate":"over_budget",
    chainpulse_calls:cBatch+cSingle,
    chainpulse_day_cap_exceeded:cBatch+cSingle>100,
    // Current published beta cap; actual availability unknown, may already be consumed.
    note:"Advertised price estimate only; assume distinct valid records, no retries or fees. ChainPulse 100 new authorizations/UTC day, 700/UTC month; check availability. Confirm actual 402 terms and authorize separately.",
    spend_authorized:false, amount_paid_atomic:0};
}

async function jsonBody(res) {
  const size = res.headers.get("content-length");
  if (size!==null && Number(size)>MAX_BODY) {
    if(res.body) void res.body.cancel().catch(()=>{});
    throw Error("oversized_response");
  }
  const reader = res.body?.getReader();
  if (!reader) throw Error("missing_body");
  let n=0; const chunks=[];
  try {
    while(true) {
      const {value,done}=await reader.read();
      if(done)break;
      n+=value.length;
      if(n>MAX_BODY) {void reader.cancel().catch(()=>{});throw Error("oversized_response");}
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } finally {reader.releaseLock();}
}
function retryDelay(header, now) {
  if (header===null) return 500;
  if (/^[0-9]+$/.test(header)) return Number(header)*1000;
  const t=Date.parse(header);
  return Number.isFinite(t) ? Math.max(0,t-now) : Infinity;
}
const failure = (reason,attempts,status=null)=>({ok:false,reason,attempts,http_status:status});

// Strictly read-only; no URLs, headers, tokens or bodies supplied by the CLI caller.
// At most 2 GET attempts and at most 2 seconds of waiting; respect longer Retry-After
// by stopping. No retry on a semantic mismatch, malformed JSON or HTTP 402.
async function readPublic(url, fetchImpl, deadline, clock, pause) {
  if(!allowed.has(url)) throw Error("URL not allowlisted");
  let last=failure("deadline",0);
  for(let attempt=1;attempt<=2;attempt++) {
    const remaining=deadline-clock();
    if(remaining<=0)return last;
    let res;
    try {
      res=await fetchImpl(url,{method:"GET",headers:{Accept:"application/json"},
        redirect:"error",credentials:"omit",cache:"no-store",
        signal:AbortSignal.timeout(Math.min(5000,Math.max(1,remaining)))});
    } catch {
      last=failure("transport_or_timeout",attempt);
      if(attempt===2 || deadline-clock()<=500)return last;
      await pause(500);continue;
    }
    if(res.status===200) {
      try {return {ok:true,data:await jsonBody(res),attempts:attempt,http_status:200};}
      catch {return failure("malformed_or_incomplete_response",attempt,200);}
    }
    const status=res.status;
    const delay=retryDelay(res.headers.get("retry-after"),clock());
    if(res.body)void res.body.cancel().catch(()=>{});
    const reason=status===429?"rate_limited":status===402?"unexpected_payment_required":
      RETRYABLE.has(status)?"temporarily_unavailable":"unexpected_http_status";
    last=failure(reason,attempt,status);
    if(!RETRYABLE.has(status)||attempt===2||delay>2000||deadline-clock()<=delay)return last;
    await pause(delay);
  }
  return last;
}
const unready = (reason,attempts,http_status)=>({status:"hold",reason,attempts,http_status});
function receiptVerdict(r,policy) {
  if(!r.ok)return unready(r.reason,r.attempts,r.http_status);
  const d=r.data, e=d?.report, p=e?.payments?.[0];
  const obs=Array.isArray(e?.provider_observations)?e.provider_observations:[];
  const sources=Array.isArray(e?.evidence_sources)?e.evidence_sources.map(x=>typeof x==="string"?x.replace(/\/+$/,"").toLowerCase():""):[];
  const notedRateLimit=obs.some(x=>x?.status==="http_429") ||
     (Array.isArray(e?.provider_attempts)&&e.provider_attempts.some(x=>x?.reason==="http_429"));
  const hold=reason=>({...unready(reason,r.attempts,200),policy,provider_rate_limit_reported:notedRateLimit});
  if(d?.charge!==0||d?.reference_test!==true||d?.verified!==true||e?.passed!==true)
    return hold(notedRateLimit?"reference_unverified_provider_rate_limit":"reference_unverified");
  if(e.network!=="eip155:8453"||lower(e.asset)!==ASSET||
    e.evidence_policy!==policy||!Array.isArray(e.issues)||e.issues.length!==0||
    !Array.isArray(e.payments)||e.payments.length!==1||!p||
    p.passed!==true||p.decision!=="matched_finalized"||
    lower(p.tx_hash)!==REF.tx_hash||lower(p.payer)!==REF.payer||
    lower(p.recipient)!==REF.recipient||p.amount_base_units!==REF.amount_base_units||
    p.log_index!==REF.log_index||
    p.dedup_key!=="eip155:8453:"+REF.tx_hash+":"+REF.log_index||
    !uint(p.block_number)||!uint(e.finalized_height)||
    BigInt(p.block_number)>BigInt(e.finalized_height)||
    !hash(p.block_hash)||!hash(e.finalized_block_hash))return hold("reference_evidence_mismatch");
  if(policy==="two_source") {
    const completed=new Set(obs.filter(o=>o?.status==="completed"&&typeof o.provider==="string")
      .map(o=>o.provider.replace(/\/+$/,"").toLowerCase()));
    if(new Set(sources.filter(s=>s.startsWith("https://")&&completed.has(s))).size<2)
      return hold("required_source_quorum_missing");
  } else if(!String(e.evidence_source??"").startsWith("https://")) return hold("source_missing");
  return {status:"reference_matched",policy,attempts:r.attempts,http_status:200,
    provider_rate_limit_reported:notedRateLimit, finalized_height:e.finalized_height,
    note:"Fixed historical transfer only; not cryptographic proof or a live customer ledger check."};
}
function headVerdict(r,clock) {
  if(!r.ok)return unready(r.reason,r.attempts,r.http_status);
  const d=r.data, observed=Date.parse(d?.observed_at), blockTime=Date.parse(d?.timestamp), now=clock();
  if(d?.chain!=="base"||d.chain_id!==8453||!uint(d.number)||!hash(d.hash)||
    !Number.isFinite(observed)||!Number.isFinite(blockTime)||
    typeof d.finality_verified!=="boolean")return unready("head_evidence_malformed",r.attempts,200);
  if(now-observed>120000||now-blockTime>120000||observed-now>30000||
     blockTime-now>30000||blockTime-observed>30000)
    return unready("head_stale_or_clock_skew",r.attempts,200);
  return {status:"head_observed",attempts:r.attempts,http_status:200,head_number:d.number,
    observed_at:d.observed_at,note:"Fresh observed head only; no finality guarantee."};
}

// Checks different origins concurrently; never double-probes ReceiptVerify.
// clock/pause/fetch injection is for deterministic testing, not arbitrary URLs.
export async function checkReadiness({policy="two_source",fetchImpl=globalThis.fetch,
  clock=Date.now,pause=sleep,timeoutMs=12000}={}) {
  if(!["two_source","single_provider"].includes(policy))throw Error("Invalid evidence policy");
  numeric(timeoutMs,"deadline",30000);if(timeoutMs<1000)throw Error("Deadline too short");
  const start=clock(),deadline=start+timeoutMs;
  const [r,c]=await Promise.all([
    readPublic(URLS[policy],fetchImpl,deadline,clock,pause),
    readPublic(URLS.chain,fetchImpl,deadline,clock,pause)
  ]);
  const receipt=receiptVerdict(r,policy), chainpulse=headVerdict(c,clock);
  return {schema_version:1, mode:"free_reference_only",checked_at:new Date(clock()).toISOString(),
    elapsed_ms:clock()-start,receipt,chainpulse,
    evaluation_status:receipt.status==="reference_matched"&&chainpulse.status==="head_observed"?
      "ready_for_free_evaluation":"hold",
    spend_authorized:false,amount_paid_atomic:0,
    limitation:"Point-in-time free GET checks; no paid fulfillment, SLA, customer reconciliation or permission to spend."};
}

function cli(args) {
  const options={}, known=new Set(["receipts","invoices","transactions","budget-atomic"]);
  let live=false,policy="two_source";
  for(const arg of args) {
    if(arg==="--live") {live=true;continue;}
    if(arg==="--single-provider"){policy="single_provider";continue;}
    const m=/^--([a-z-]+)=(0|[1-9][0-9]*)$/.exec(arg);
    if(!m||!known.has(m[1]))throw Error("Unknown option: "+arg);
    options[m[1]==="budget-atomic"?"budgetAtomic":m[1]]=Number(m[2]);
  }
  return {live,policy,options};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    const {live,policy,options}=cli(process.argv.slice(2)), plan=planWork(options);
    const readiness=live?await checkReadiness({policy}):null;
    console.log(JSON.stringify({plan,readiness},null,2));
    if(plan.budget_status==="over_budget"||plan.chainpulse_day_cap_exceeded||
       (readiness&&readiness.evaluation_status==="hold"))process.exitCode=2;
  } catch(err) {console.error(err.message);process.exitCode=1;}
}
