// Offline comparison of two verifier representations; no wallet or network.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

export function normalizeLogIndex(value) {
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value) || value < 0) throw new RangeError("invalid log index");
    return value;
  }
  if (typeof value !== "string" || !/^(?:0|[1-9][0-9]*|0x[0-9a-fA-F]+)$/.test(value))
    throw new TypeError("invalid log index");
  const index = BigInt(value);
  if (index > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError("log index too large");
  return Number(index);
}
export function transferKey(network, txHash, logIndex) {
  if (network !== "eip155:8453" || typeof txHash !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(txHash))
    throw new TypeError("expected Base mainnet and full transaction hash");
  return network + ":" + txHash.toLowerCase() + ":" + normalizeLogIndex(logIndex);
}
// Input is caller-supplied evidence, not independently authenticated by this adapter.
// Do not translate a third-party verdict into ReceiptVerify finality or invoice proof.
export function review({network, txHash, logIndex, verdict, boundBy}, seen = new Set()) {
  let key = null;
  try { key = transferKey(network, txHash, logIndex); } catch { /* retain hold */ }
  const known = ["settled", "rejected", "pending", "contradictory", "unavailable"];
  const observation = known.includes(verdict) ? verdict : "unavailable";
  return {
    observation, boundBy: typeof boundBy === "string" ? boundBy : null,
    dedupKey: key, duplicate: key !== null && seen.has(key),
    invoice: "not_linked", action: "hold", autoPost: false
  };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const network = "eip155:8453";
  const txHash = "0x791d72adcb55d50d77970f28a6d60a488e85a82323582fcf4ad97015ed13153f";
  const base = {network, txHash, logIndex:"0x203", verdict:"settled", boundBy:"amount-only"};
  const key = transferKey(network, txHash, 515);
  assert.equal(normalizeLogIndex("0x203"), 515);
  assert.equal(normalizeLogIndex("515"), 515);
  assert.equal(normalizeLogIndex(515), 515);
  assert.equal(normalizeLogIndex("0x0"), 0);
  assert.equal(transferKey(network, "0x"+txHash.slice(2).toUpperCase(), "0x203"), key);
  for (const bad of [-1, 0.5, Infinity, "515.0", " 515", "-1", "0x", "01", "", null,
      "9007199254740992", "0x20000000000000", Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => normalizeLogIndex(bad));
  }
  assert.throws(() => transferKey("eip155:84532", txHash, 515));
  assert.throws(() => transferKey(network, "0x1", 515));
  assert.equal(review(base).observation, "settled");
  assert.equal(review(base).boundBy, "amount-only");
  assert.equal(review(base).invoice, "not_linked");
  assert.equal(review(base).dedupKey, key);
  assert.equal(review(base).action, "hold");
  assert.equal(review(base, new Set([key])).duplicate, true);
  assert.equal(review(base, new Set([key])).observation, "settled");
  assert.equal(review({...base, verdict:"rejected", boundBy:undefined}).observation, "rejected");
  assert.equal(review({...base, verdict:"pending"}).observation, "pending");
  assert.equal(review({...base, verdict:"unavailable"}).observation, "unavailable");
  const disagreement = review({...base, verdict:"contradictory", boundBy:undefined});
  const unavailable = review({...base, verdict:"unavailable", boundBy:undefined});
  assert.equal(disagreement.observation, "contradictory");
  assert.notEqual(disagreement.observation, unavailable.observation);
  assert.equal(disagreement.action, "hold");
  assert.equal(disagreement.autoPost, false);
  assert.equal(disagreement.invoice, "not_linked");
  assert.equal(disagreement.boundBy, null);
  assert.equal(unavailable.action, "hold");
  assert.equal(unavailable.autoPost, false);
  assert.equal(review({...base, verdict:"unexpected"}).observation, "unavailable");
  assert.equal(review({...base, logIndex:"invalid"}).dedupKey, null);
  assert.equal(review(base).autoPost, false);
  console.log("41 offline assertions passed: normalization, duplicate separation, provider disagreement and fail-closed review. No network or payment.");
}
