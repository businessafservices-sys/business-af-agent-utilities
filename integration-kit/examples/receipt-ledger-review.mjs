// Demonstration only: no wallet, signer, or payment submission.
import assert from "node:assert/strict";
import { Client } from "../javascript/index.mjs";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const reference = JSON.parse(await readFile(new URL("receipt.json", import.meta.url), "utf8"));
const chain = "eip155:8453";
const asset = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const lower = x => typeof x === "string" ? x.toLowerCase() : "";
const hold = reason => ({ action: "hold", reason });
const isAddr = x => typeof x === "string" && /^0x[0-9a-fA-F]{40}$/.test(x);
const isHash = x => typeof x === "string" && /^0x[0-9a-fA-F]{64}$/.test(x);
const isAmount = x => typeof x === "string" && /^(0|[1-9][0-9]*)$/.test(x);

// Example for a single expected transfer. For batches, match by exact inputs,
// check count/uniqueness, and apply a transactional durable unique constraint.
export function decide(expected, report, seen = new Set()) {
  if (!expected || !isHash(expected.tx_hash) || !isAddr(expected.payer) ||
      !isAddr(expected.recipient) || !isAmount(expected.amount_base_units) ||
      (expected.log_index !== undefined && (!Number.isSafeInteger(expected.log_index) || expected.log_index < 0)))
    return hold("invalid_expectation");
  if (report?.network !== chain || lower(report.asset) !== asset ||
      report.passed !== true || !Array.isArray(report.issues) || report.issues.length ||
      !Array.isArray(report.payments) || report.payments.length !== 1) return hold("report_not_clean");
  const p = report.payments[0];
  if (!p || p.passed !== true || p.decision !== "matched_finalized" ||
      lower(p.tx_hash) !== lower(expected.tx_hash) ||
      lower(p.payer) !== lower(expected.payer) ||
      lower(p.recipient) !== lower(expected.recipient) ||
      typeof p.amount_base_units !== "string" || p.amount_base_units !== expected.amount_base_units ||
      !Number.isSafeInteger(p.log_index) || p.log_index < 0 ||
      (expected.log_index !== undefined && p.log_index !== expected.log_index))
    return hold("match_incomplete");
  const key = chain + ":" + lower(p.tx_hash) + ":" + p.log_index;
  if (p.dedup_key !== key || seen.has(key)) return hold("duplicate_or_bad_key");
  // A positive decision is only a candidate, never auto-post. Verify requested
  // source policy, block evidence and authoritative ledger before posting.
  return { action: "candidate_for_review", dedupKey: key };
}
function offline() {
  const e = reference.payments[0];
  const key = chain + ":" + lower(e.tx_hash) + ":" + e.log_index;
  const p = {...e, passed:true, decision:"matched_finalized",dedup_key:key};
  const r = {network:chain,asset,passed:true,issues:[],payments:[p]};
  assert.equal(decide(e,r).action,"candidate_for_review");
  assert.equal(decide(e,r,new Set([key])).action,"hold");
  assert.equal(decide(e,{...r,passed:false}).action,"hold");
  assert.equal(decide(e,{...r,payments:[{...p,amount_base_units:"1"}]}).action,"hold");
  assert.equal(decide(e,{...r,payments:[{...p,log_index:0}]}).action,"hold");
  assert.equal(decide(e,{...r,network:"eip155:84532"}).action,"hold");
  assert.equal(decide(e,{...r,payments:[]}).action,"hold");
  assert.equal(decide(e,{...r,payments:[null]}).action,"hold");
  assert.equal(decide({...e,tx_hash:undefined},r).action,"hold");
  assert.equal(decide({...e,amount_base_units:"1.5"},r).action,"hold");
  assert.equal(decide(e,{...r,payments:[{...p,dedup_key:"invalid"}]}).action,"hold");
  console.log("11/11 offline ledger decision checks passed (synthetic only).");
}
async function live() {
  const c = new Client({timeoutMs:30000,fetchImpl:async (url,init)=>{
    if (new Headers(init.headers).has("PAYMENT-SIGNATURE")) throw Error("No payment allowed");
    return fetch(url,init);
  }});
  const probe = await c.receiptProbe(true);
  console.log("Two-source reference verified:",probe.verified === true);
  if (probe.verified !== true) throw Error("Reference not verified; stop and investigate");
  console.log("Free preflight:",await c.preflight("receipt",reference));
  const quote=await c.prepare("receipt",reference);
  console.log("Unsigned receipt quote atomic USDC:",quote.amountAtomic);
  assert.equal(quote.amountAtomic,30000);
  const preview=await c.chainPreview(reference.payments[0].tx_hash);
  console.log("ChainPulse preview returned:",Boolean(preview));
  console.log("No payments submitted. Probe is a fixed historical reference, not your own receipt.");
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  offline();
  if (process.argv.includes("--live")) await live();
}
