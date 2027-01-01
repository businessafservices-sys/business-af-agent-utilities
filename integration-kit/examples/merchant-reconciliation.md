# Recurring merchant reconciliation — local, no-spend starter

For payment infrastructure teams evaluating ReceiptVerify AF, this source-only example turns a queue of independently recorded Base USDC payment expectations into a bounded batch plan and a conservative review queue. It does not call the network, pay for anything, sign messages, store credentials, move money, or post a ledger entry.

## Run the example

From the cloned `integration-kit` directory on Node.js 20+ (no dependencies):

```sh
node examples/merchant-reconciliation.mjs demo
node --test examples/merchant-reconciliation.test.mjs
node examples/merchant-reconciliation.mjs plan ledger.json 600000
node examples/merchant-reconciliation.mjs review ledger.json 600000 responses.json
```

The demo is entirely synthetic, including its RPC names and block hashes: nine input rows, six scheduled checks in two batches at an estimated 0.04 USDC, five candidates for human review, four held (a duplicate pair, a previously reviewed transfer, and a one-atomic-unit amount mismatch). No payment is made. Exit 0 means no detected hold (or demo output), 2 means holds or budget deferrals, and 1 means invalid input or a local failure. JSON is printed to stdout.

## Connect your own ledger

Supply a JSON object with:
- `network`: `eip155:8453`; `asset`: native Base USDC contract `0x833589fcd6edb6e08f4c7c32d4f71b54bda02913`.
- `rows`: up to 1,000 objects with local `order_id`, `tx_hash`, `payer`, `recipient`, `amount_base_units` (positive exact integer string; USDC uses six decimals), and `log_index` (nonnegative safe integer). The log index is required by this starter even though the API supports more flexible matching.
- `reviewed_keys`: prior reserved or reconciled keys (format `eip155:8453:<tx_hash>:<log_index>`); `reviewed_order_ids`: prior reserved or reconciled local order IDs. Both arrays are required; empty only for a genuinely fresh ledger. Persist these in your own durable transaction store, not just an ephemeral file.

Keep the expected payer, recipient, amount and order linkage from a source independent of the receipt under review. Do not populate the expected values from the same report you are trying to verify. Do not send confidential data in the pilot.

The plan sorts eligible records deterministically, holds duplicate or malformed inputs, and batches at most five transfers per request. At the advertised 0.02 USDC per call, 100 valid distinct receipts require 20 calls (0.40 USDC), versus 100 separate calls (2.00 USDC), excluding extra fees or repeated requests. A budget of 400000 atomic USDC is a 0.40 USDC ceiling (one million atomic units = 1 USDC); it does **not** authorize payment. Local order IDs stay outside the API payload. The manifest's SHA-256 batch ID binds the request and local mapping, but does not authenticate a response.

## Optional API evaluation, separate from this tool

For any proposed `batch.payload`, the existing JavaScript SDK's `Client.preflight("receipt", batch.payload)` is free; `Client.prepare("receipt", batch.payload)` obtains an unsigned payment challenge. Neither verifies a customer's receipt. Check the actual HTTP 402 price, network, asset and recipient against authorized limits. Use a separately approved x402 client only if explicitly authorized; never replace an uncertain signed authorization with a new payment. Save the authenticated result and confirm the API fee settlement separately.

Provide a local `responses.json` array containing objects with `batch_id` (from the unchanged plan) and `report` (the raw ReceiptVerify response body's `result`). Review uses the original ledger and budget to reproduce the requests. It does not trust array order, does not interpret payment success as fulfillment, and holds a whole batch if any individual result fails, is missing, or mismatches. Other complete batches can still be review candidates. It requires finalized block evidence and two-source policy with two distinct completed RPC hosts; this is not cryptographic proof and RPCs may share infrastructure. Single-provider responses hold rather than silently downgrading.

## Production boundary

Candidates require human/authorized application review and a durable transactional unique constraint on chain + transaction hash + log index AND the local order ID. Reserve the relevant keys atomically before committing, reconcile authoritative records, independently authenticate responses, retain evidence and fee receipts, and handle concurrency/retries in your own system. The starter never posts, reserves, authorizes or pays. Its local offline tests do not establish live API settlement, uptime, audit certification, identity, sanctions compliance or fulfillment.

Revalidated Dec 30, 2026: 21/21 deterministic local tests passed at the current 20,000-atomic price pin, including 100-record cost, count boundaries, duplicate collisions, prior-reviewed records, strict amount/log matching, source quorum, malformed/missing results, and mixed-batch holds. Source-only example; the Python/MCP v0.1.1 release uses current price pins, and npm beta v0.1.1 is verified with current price pins (default latest remains v0.1.0). This test does not exercise a paid API call or change production.

[Source](merchant-reconciliation.mjs) · [Tests](merchant-reconciliation.test.mjs) · [ReceiptVerify integration and evidence](../../docs/receiptverify-integration-and-evidence.md)
