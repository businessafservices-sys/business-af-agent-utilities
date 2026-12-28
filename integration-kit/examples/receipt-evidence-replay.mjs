// Offline ReceiptVerify evidence and retry-cap pilot. No network, wallet,
// signing, payment, persistence or ledger posting. Caller authenticates inputs.
import { pathToFileURL } from "node:url";
const NET="eip155:8453", ASSET="0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const PRICE=30000, HASH=/^0x[0-9a-fA-F]{64}$/, ADDRESS=/^0x[0-9a-fA-F]{40}$/, UINT=/^(0|[1-9][0-9]{0,77})$/;
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const valid=(s,p)=>typeof s==="string"&&p.test(s);
const lower=x=>typeof x==="string"?x.toLowerCase():"";
const uint=x=>valid(x,UINT)&&BigInt(x)<(1n<<256n);
const integer=x=>Number.isSafeInteger(x)&&x>=0;
function normalize(e) {
  if(!object(e)||e.network!==NET||lower(e.asset)!==ASSET||
     !valid(e.tx_hash,HASH)||!valid(e.payer,ADDRESS)||!valid(e.recipient,ADDRESS)||
     !uint(e.amount_base_units)||e.amount_base_units==="0"||!integer(e.log_index))
    throw Error("Invalid independently recorded Base USDC expectation");
  return {...e,tx_hash:lower(e.tx_hash),payer:lower(e.payer),recipient:lower(e.recipient),
    key:NET+":"+lower(e.tx_hash)+":"+e.log_index};
}
function host(url) {
  try {const u=new URL(url);return typeof url==="string"&&url.length<=2048&&u.protocol==="https:"&&!u.username&&!u.password&&!u.search&&!u.hash?u.hostname.toLowerCase():null;}catch{return null;}
}
function canonicalEndpoint(url){
  try {if(!host(url))return null;return new URL(url).href.replace(/\/+$/,"");}catch{return null;}
}
// Distinct matching RPC endpoints are not proof of independent infrastructure.
function quorum(r){
  if(!Array.isArray(r.evidence_sources)||!Array.isArray(r.provider_observations))return false;
  const complete=new Set(r.provider_observations.filter(x=>x?.status==="completed"&&
    x.finalized_height===r.finalized_height&&lower(x.finalized_block_hash)===lower(r.finalized_block_hash))
    .map(x=>canonicalEndpoint(x.provider)).filter(Boolean));
  return new Set(r.evidence_sources.filter(x=>complete.has(canonicalEndpoint(x))).map(host).filter(Boolean)).size>=2;
}
function assess(e,o){
  if(!object(o))return {kind:"invalid"};
  if(o.kind==="unavailable"||o.kind==="pending"||o.kind==="contradictory")return {kind:o.kind};
  if(o.kind!=="report"||!object(o.report))return {kind:"invalid"};
  const r=o.report;
  if(r.network!==NET||lower(r.asset)!==ASSET||!Array.isArray(r.payments)||r.payments.length!==1)return {kind:"invalid"};
  const p=r.payments[0];
  if(!object(p)||lower(p.tx_hash)!==e.tx_hash||p.log_index!==e.log_index||p.dedup_key!==e.key)return {kind:"invalid"};
  // Never infer a mismatch from a missing amount, but a different valid
  // observed value, explicit provider contradiction or explicit rejection holds.
  if((valid(p.payer,ADDRESS)&&lower(p.payer)!==e.payer)||
     (valid(p.recipient,ADDRESS)&&lower(p.recipient)!==e.recipient)||
     (uint(p.amount_base_units)&&p.amount_base_units!==e.amount_base_units)||
     p.decision==="mismatch"||p.decision==="contradictory")return {kind:"contradictory"};
  if(r.passed!==true||p.passed!==true||p.decision!=="matched_finalized"||
     !Array.isArray(r.issues)||r.issues.length||!valid(p.payer,ADDRESS)||!valid(p.recipient,ADDRESS)||
     !uint(p.amount_base_units)||!uint(r.finalized_height)||!valid(r.finalized_block_hash,HASH)||
     !uint(p.block_number)||!valid(p.block_hash,HASH)||BigInt(p.block_number)>BigInt(r.finalized_height)||
     (p.issues!==undefined&&(!Array.isArray(p.issues)||p.issues.length)))return {kind:"invalid"};
  let policy;
  if(r.evidence_policy==="two_source"){if(!quorum(r))return {kind:"invalid"};policy="two_source";}
  else if(r.evidence_policy==="single_provider"||r.evidence_policy===undefined){
    if(!host(r.evidence_source))return {kind:"invalid"};
    policy=r.evidence_policy===undefined?"legacy_unspecified":"single_provider";
  }else return {kind:"invalid"};
  return {kind:policy,anchor:p.block_number+":"+lower(p.block_hash),height:r.finalized_height};
}
// Evaluate all observations for ONE expected transfer, never the fee receipt.
// Keep conflicts sticky; order cannot be used to erase conflicting evidence.
// An unavailable retry alone cannot erase earlier positive evidence, but the
// candidate is historical evidence only, not a guarantee of current finality.
export function replayEvidence(expected,observations){
  const e=normalize(expected);
  if(!Array.isArray(observations)||observations.length>100)throw Error("Expected at most 100 observations");
  const assessed=observations.map(o=>assess(e,o)), kinds=assessed.map(x=>x.kind);
  const positives=assessed.filter(x=>x.anchor);
  const blockConflict=new Set(positives.map(x=>x.anchor)).size>1;
  const rank=kinds.includes("two_source")?"two_source":kinds.includes("single_provider")?"single_provider":kinds.includes("legacy_unspecified")?"legacy_unspecified":null;
  // Even two reports at the same finalized height must agree about that block.
  const finalizedAnchors=new Map();
  let finalizedConflict=false;
  for(let i=0;i<assessed.length;i++){
    if(!assessed[i].anchor)continue;
    const r=observations[i].report, key=r.finalized_height, hash=lower(r.finalized_block_hash);
    if(finalizedAnchors.has(key)&&finalizedAnchors.get(key)!==hash)finalizedConflict=true;
    finalizedAnchors.set(key,hash);
  }
  const conflict=kinds.includes("contradictory")||blockConflict||finalizedConflict;
  const reason=conflict?"contradictory":kinds.includes("invalid")?"invalid_or_incomplete":kinds.includes("pending")?"pending":
    rank==="two_source"?"two_source_match":rank?"insufficient_evidence":kinds.includes("unavailable")?"unavailable":"missing";
  const candidate=reason==="two_source_match";
  return {dedup_key:e.key,strongest_observed_policy:rank,reason,observation_kinds:kinds.sort(),
    candidate_count:candidate?1:0,action:candidate?"candidate_for_human_review":"hold",
    invoice:"not_linked",auto_post:false,spend_authorized:false,
    scope:"Caller-supplied evidence; no authentication, current finality guarantee, invoice linkage or payment authorization."};
}
// One logical paid request, append-only authoritative attempt history.
// All attempts consume the attempt count; unresolved authorizations reserve
// their full possible charge. No replacement after unresolved or settled fee.
// Caller must verify terminal non-charge independently and reserve atomically.
export function retryGate({budget_atomic,max_attempts,attempts}){
  if(!integer(budget_atomic)||!integer(max_attempts)||max_attempts<1||max_attempts>20||
     !Array.isArray(attempts)||attempts.length>20)throw Error("Invalid retry limits or attempt history");
  const seen=new Set();let charged=0,held=0,unresolved=false,settled=false;
  for(const a of attempts){
    if(!object(a)||!valid(a.id,/^[A-Za-z0-9_.:-]{1,128}$/)||seen.has(a.id)||
       !integer(a.max_atomic)||a.max_atomic!==PRICE||
       !["reserved","uncertain","settled","verified_not_charged"].includes(a.status))throw Error("Invalid/duplicate authorization record");
    seen.add(a.id);
    if(a.status==="reserved"||a.status==="uncertain"){held+=a.max_atomic;unresolved=true;}
    if(a.status==="settled"){
      if(a.settled_atomic!==a.max_atomic)throw Error("Settlement mismatch; manual reconciliation required");
      charged+=a.settled_atomic;settled=true;
    }else if(a.settled_atomic!==undefined&&a.settled_atomic!==0)throw Error("Inconsistent settlement history");
  }
  const remaining=Math.max(0,budget_atomic-charged-held);
  const reason=unresolved?"hold_uncertain_do_not_resign":settled?"hold_already_settled":attempts.length>=max_attempts?"hold_attempt_cap":
    remaining<PRICE?"hold_budget_cap":"eligible_for_separate_manual_authorization";
  return {reason,new_authorization_eligible_for_review:reason==="eligible_for_separate_manual_authorization",
    estimated_next_fee_atomic:PRICE,spent_atomic:charged,reserved_atomic:held,remaining_atomic:remaining,
    attempts_used:attempts.length,max_attempts,auto_retry:false,spend_authorized:false,amount_paid_by_helper_atomic:0};
}
export function sample(){
  const expected={network:NET,asset:ASSET,tx_hash:"0x"+"a".repeat(64),payer:"0x"+"1".repeat(40),recipient:"0x"+"2".repeat(40),amount_base_units:"1000000",log_index:515};
  const p={...expected,dedup_key:normalize(expected).key,decision:"matched_finalized",passed:true,block_number:"99",block_hash:"0x"+"b".repeat(64)};
  const single={network:NET,asset:ASSET,passed:true,issues:[],evidence_source:"https://rpc-a.invalid/",finalized_height:"100",finalized_block_hash:"0x"+"c".repeat(64),payments:[p]};
  const two={...single,evidence_policy:"two_source",evidence_sources:["https://rpc-a.invalid/","https://rpc-b.invalid/"],provider_observations:["https://rpc-a.invalid/","https://rpc-b.invalid/"].map(provider=>({provider,status:"completed",finalized_height:single.finalized_height,finalized_block_hash:single.finalized_block_hash}))};
  return {expected,S:{kind:"report",report:{...single,evidence_policy:"single_provider"}},T:{kind:"report",report:two},L:{kind:"report",report:single}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {expected,S,T}=sample();
 const sequences=Array.from({length:8},(_,i)=>i.toString(2).padStart(3,"0").replace(/0/g,"S").replace(/1/g,"T"));
 console.log(JSON.stringify({synthetic:true,sequences:sequences.map(sequence=>({sequence,...replayEvidence(expected,[...sequence].map(c=>c==="S"?S:T))})),retry:retryGate({budget_atomic:60000,max_attempts:2,attempts:[{id:"demo-1",max_atomic:30000,status:"uncertain"}]})},null,2));
}
