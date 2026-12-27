// Offline, synthetic reconciliation example. No network, wallet, signer or payment.
// Transfer evidence and invoice association are intentionally separate.
import assert from "node:assert/strict";
import { decide } from "./receipt-ledger-review.mjs";
import { pathToFileURL } from "node:url";

export function classify(expected, report, order, seen = new Set()) {
  const result = decide(expected, report); // do not conflate historical transfer with duplicate posting
  const transfer = result.action === "candidate_for_review"
    ? { status: "matched_finalized", dedupKey: result.dedupKey }
    : { status: "unverified", reason: result.reason };
  let invoice = { status: "not_linked" };
  // 'order' must come from the caller's authoritative pre-payment ledger.
  // This example cannot authenticate the ledger, quote, invoice, or customer.
  if (order !== undefined && order !== null) {
    const valid = typeof order.invoiceId === "string" && order.invoiceId.trim() !== "" &&
      typeof order.quoteId === "string" && order.quoteId.trim() !== "" &&
      typeof order.txHash === "string" && typeof order.payer === "string" &&
      typeof order.recipient === "string" && typeof order.amountAtomic === "string" &&
      /^(0|[1-9][0-9]*)$/.test(order.amountAtomic) &&
      order.network === "eip155:8453" &&
      order.asset === "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913" &&
      Number.isSafeInteger(order.logIndex) && order.logIndex >= 0;
    if (!valid) invoice = { status: "incomplete_order_link" };
    else if (transfer.status !== "matched_finalized") invoice = { status: "transfer_unverified" };
    else {
      const p = report.payments[0];
      invoice = order.txHash.toLowerCase() === p.tx_hash.toLowerCase() &&
        order.payer.toLowerCase() === p.payer.toLowerCase() &&
        order.recipient.toLowerCase() === p.recipient.toLowerCase() &&
        order.amountAtomic === p.amount_base_units && order.logIndex === p.log_index
        ? { status: "linked_fields_match", invoiceId: order.invoiceId, quoteId: order.quoteId }
        : { status: "linked_fields_mismatch" };
    }
  }
  const duplicate = transfer.status === "matched_finalized" && seen.has(transfer.dedupKey);
  return {
    transfer, invoice, duplicate,
    action: transfer.status === "matched_finalized" && invoice.status === "linked_fields_match" && !duplicate
      ? "candidate_for_human_review" : "hold",
    autoPost: false
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const network = "eip155:8453", asset = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
  const e = {tx_hash: "0x" + "a".repeat(64), payer: "0x" + "1".repeat(40), recipient: "0x" + "2".repeat(40), amount_base_units: "10000", log_index: 3};
  const key = network + ":" + e.tx_hash + ":3";
  const p = {...e, passed: true, decision: "matched_finalized", dedup_key: key};
  const report = {network, asset, passed: true, issues: [], payments: [p]};
  const order = {invoiceId:"demo-invoice", quoteId:"demo-quote", network, asset, txHash:e.tx_hash, payer:e.payer, recipient:e.recipient, amountAtomic:e.amount_base_units, logIndex:3};
  assert.equal(classify(e,report).transfer.status,"matched_finalized");
  assert.equal(classify(e,report).invoice.status,"not_linked");
  assert.equal(classify(e,report).action,"hold");
  assert.equal(classify(e,report,order).invoice.status,"linked_fields_match");
  assert.equal(classify(e,report,order).action,"candidate_for_human_review");
  assert.equal(classify(e,report,order).autoPost,false);
  assert.equal(classify(e,report,{...order,amountAtomic:"10001"}).invoice.status,"linked_fields_mismatch");
  assert.equal(classify(e,report,{...order,logIndex:4}).action,"hold");
  assert.equal(classify(e,report,{...order,quoteId:""}).invoice.status,"incomplete_order_link");
  assert.equal(classify(e,report,order,new Set([key])).duplicate,true);
  assert.equal(classify(e,report,order,new Set([key])).action,"hold");
  assert.equal(classify(e,{...report,passed:false},order).invoice.status,"transfer_unverified");
  assert.equal(classify(e,report,{...order,network:"eip155:1"}).action,"hold");
  console.log("13/13 synthetic transfer-versus-invoice assertions passed. No network or payment.");
}
