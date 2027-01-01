# Business AF Agent Utilities

<!-- Agents Index public publisher-ownership proof: ba-agentsindex-20261231 -->

**[Verify a payment for 0.02 USDC (1–5 receipts)](#integration-recipe-recurring-x402-payment-reconciliation)** · [Free historical reference](https://business-af-agent-utilities.risskit20.workers.dev/receipt/two-source-probe) · [Current x402 catalog](https://business-af-agent-utilities.risskit20.workers.dev/.well-known/x402)

**[Run the no-wallet agent demo](https://github.com/businessafservices-sys/business-af-agent-utilities/blob/main/integration-kit/README.md#run-the-agent-demo)** · Six simulated payment exceptions and two optional free public lookups. No npm install. [Try the free two-source receipt check](https://business-af-agent-utilities.risskit20.workers.dev/receipt/two-source-probe)

[![M8ven Score](https://m8ven.ai/badge/mcp/businessafservices-sys-business-af-agent-utilities-uty3p9?v=a0ff63fc6dca55efe3a77a7214ddfb96)](https://m8ven.ai/mcp/businessafservices-sys-business-af-agent-utilities-uty3p9?s=readme)

**Verify a USDC transfer on Base and reconcile autonomous AI payment receipts.** ReceiptVerify AF is our flagship non-custodial Base USDC reconciliation API, backed by seven additional pay-per-call validation tools. [Integration guide and settlement evidence](docs/receiptverify-integration-and-evidence.md). [Live API](https://business-af-agent-utilities.risskit20.workers.dev/) · [OpenAPI](https://business-af-agent-utilities.risskit20.workers.dev/openapi.json) · [Agent guide](https://business-af-agent-utilities.risskit20.workers.dev/llms.txt).

**[Public trust and verification center](docs/trust-and-verification.md)** — independently funded delivery records, free reproducible probes, developer verification, known service limits and outstanding enterprise assurance. No implied certification or partnership.

## Fee-split settlement review (offline)

[Run the synthetic three-leg reconciliation fixture](integration-kit/examples/fee-split-review.mjs) with `node integration-kit/examples/fee-split-review.mjs` (12 deterministic checks). It compares independently expected gross, net and fee transfers, holds ambiguous or mismatched evidence, and does not contact a chain, validate facilitator-specific events, authorize payment, or establish fulfillment. It supports synthetic Base and Base Sepolia inputs; the live ReceiptVerify API remains Base mainnet only. [Agent402 buyer request board](https://agent402.tools/marketplace/requests) is another free discovery channel; listing does not guarantee demand.

## Paid but no result?

[Open a free two-source receipt check](https://business-af-agent-utilities.risskit20.workers.dev/receipt/two-source-probe) · [Try the offline merchant example](integration-kit/examples/merchant-reconciliation.md)

No wallet or signup needed for this example. It checks one fixed public transfer on Base. Look for `charge: 0`, `verified: true` and `matched_finalized`. The reference event has log index 515. If providers disagree or evidence is unavailable, keep the case open.

**What would you do with a customer ticket?** Suppose your ledger expects 12.50 native USDC (12,500,000 atomic units). These are illustrative outcomes, separate from the public example.

| What you find | Next action for the merchant |
|---|---|
| Sender, recipient and amount match, but the API response was lost | Look up the original request and delivery log. Recover the stored result if authorized. Never charge again just because the response is missing. |
| The same network, transaction hash and log index already credited another order | Hold the second credit for review. Enforce uniqueness in your ledger across requests. Different logs in one transaction can represent separate payments. |
| The amount is 12.05 USDC or the recipient differs | Leave the order unresolved. Compare against the original order record before deciding on fulfillment. |

ReceiptVerify checks the transfer. Only your system can bind it to an order and decide whether delivery or a refund is due. Two RPC endpoints can share infrastructure.

**Try this on your workflow.** [Request a synthetic walkthrough](mailto:businessaf.services@gmail.com?subject=ReceiptVerify%20walkthrough&body=Workflow%20%28checkout%2C%20API%2C%20payout%29%3A%20%0AApproximate%20exceptions%20per%20month%3A%20). Include only the workflow and approximate monthly exception count. Keep customer data, keys and signatures private. [Self-service pricing and limits](docs/recurring-verification.md) start at 0.02 USDC per authorized call for one to five transfers.

## Developer evaluation

**Building an agent or payment workflow?** [Join our free five-minute developer evaluation](https://github.com/businessafservices-sys/business-af-agent-utilities/issues/1). No wallet, signup, payment, or confidential data required for the reference exercise. We are seeking five independent evaluators and candid integration feedback.

**Invoice automation:** at the advertised $0.05 per 25-invoice full batch, 1,000 invoices cost $2 in API calls (40 batches). A $50 discrepancy, if detected and prevented, would cover the API charge for 25,000 invoices at that utilization; detection and recovery are not guaranteed. [Try a synthetic invoice-batch demo free](https://business-af-agent-utilities.risskit20.workers.dev/demo/batch).

**Payment:** x402 with native USDC on Base mainnet. All eight Business AF routes passed owner-funded Coinbase CDP live settlement and public validation; all eight are indexed in public Bazaar. Two independently funded SchemaCheck evaluations have been verified; no recurring commercial customer confirmed. Curated inclusion pending. Solana is being developed but is not yet available.

**Independent paid delivery:** On Dec 24, 2026, SettledScout purchased SchemaCheck AF for 0.01 native Base USDC using an external wallet. [Public delivery record](https://settled.tools/e/14207848) · [On-chain transfer](https://basescan.org/tx/0x8a5bd80a9696f53da700e33d42116c9c75d40602cb7f3877448ac554e16675d1). Settled reported successful delivery, Grade A and a `pay` recommendation for this endpoint only. This is a third-party automated evaluation, not an ordinary commercial sale, a repeat commercial customer, or evidence about other endpoints.

On Dec 27, 2026, AgenticRouter independently paid 0.01 native Base USDC for SchemaCheck AF and marked the answer VALID. [Public router check](https://agenticrouter.io/apis/check-generated-json-against-a-bounded-schema-subset-types-be8d70c9e61e1910b6fbec8f0b3405541fa94b6a36b2095114008c504f3324c9) · [On-chain payment](https://basescan.org/tx/0x1d72a70dd8ee939fd16481451328a526f41cd8ab00c7b3e863411dd30a820ac8). The same router also bought a ChainPulse report separately. AgenticRouter's valid-check badge runs through Jan 10, 2027, subject to its live rules. [Seller catalog](https://agenticrouter.io/sellers/business-af-agent-utilities.risskit20.workers.dev) showed 8 listed and 7 available to buy on Dec 27 at the old prices. On Dec 28 the invoice batch was repriced to $0.05; marketplace refresh and routing eligibility remain to be confirmed. The check assesses response validity, not correctness of all content. No repeat commercial adoption or partnership is implied.

| POST endpoint | Price (USDC) | Use |
|---|---:|---|
| `/v1/receipt` | 0.02 | Match up to 5 finalized Base native USDC receipts |
| `/v1/invoice` | 0.02 | Reconcile invoice totals |
| `/v1/batch` | 0.05 | Check 4–25 invoices and duplicate references |
| `/v1/clean` | 0.02 | Trim and deduplicate records |
| `/v1/schema` | 0.01 | Validate JSON against supported schema constraints |
| `/v1/file` | 0.05 | Inspect small file structure, not malware |
| `/v1/math` | 0.02 | Exact decimal arithmetic |
| `/v1/data` | 0.02 | Validate fields and duplicate IDs |


**Pricing update (Dec 28, 2026):** production Business AF v0.8.6 and ChainPulse v0.2.5 now have all ten advertised paid routes at or below 0.05 USDC. The current live quote is authoritative. PyPI and the official MCP Registry now have v0.1.1 publicly verified, including the new price pins. npm beta v0.1.1 is published and independently verified with the updated price pins. Install the beta or pin v0.1.1; the default latest tag remains at v0.1.0. No new paid settlement test after this pricing change. On Dec 31, Agent402 support confirmed its router can purchase all ten updated routes; the separate AgenticRouter price refresh is still pending. This is routing eligibility, not a sale or guarantee of traffic.

## Choose the right financial verification or validation API

- **Verify a USDC transfer / reconcile an x402 receipt:** use `/v1/receipt` for 1–5 finalized native USDC transfers matched against independently recorded payer, recipient and exact integer amount. Optional two-source RPC agreement; no signing or custody. A blockchain transfer match is not proof of delivery or customer identity.
- **Validate invoice totals or check duplicate invoice references:** use `/v1/invoice` for one invoice and `/v1/batch` for 4–25 invoices. Recalculate arithmetic; do not infer tax rates, bank settlement or fraudulent intent.
- **Deduplicate or validate JSON records:** use `/v1/clean` to trim whitespace and remove exact duplicates; `/v1/data` to report missing fields, type mismatches and duplicate IDs without modifying records; `/v1/schema` to check supported JSON schema constraints.
- **File integrity or exact decimal arithmetic:** use `/v1/file` to check basic file structure and obtain SHA-256, not malware detection; `/v1/math` to check sums, differences or products using decimal strings.
- **Decode a mined Base transaction hash without matching an expected ledger entry:** use [ChainPulse Intelligence](https://github.com/businessafservices-sys/chainpulse-intelligence) for status, fee components, observed confirmations and transfer events, not a finalized reconciliation verdict.

## Machine-readable marketplace discovery

[Agent402 seller index](https://agent402.tools/api/index?seller=business-af-agent-utilities.risskit20.workers.dev) lists our eight paid routes. On Dec 31, 2026, Agent402 support confirmed all eight are purchasable at the current prices, including ReceiptVerify at 0.02 USDC and invoice batch at 0.05 USDC. Its `settlement_required` status refers to proven-seller qualification, not a purchase blocker. Check the live index for eligibility; marketplace indexing is not a partnership, endorsement, or proof of customer sales. For repeat workflows, the direct API remains available at the prices above.

## Start without spending

**New: [free workflow readiness and cost planner](integration-kit/README.md#workflow-readiness-and-exact-cost-planning-new-no-spend).** Node.js 20+, no dependencies, wallet or payment. Estimate exact atomic USDC batch costs and optionally check current ReceiptVerify reference/provider agreement and ChainPulse head with conservative holds and bounded retries. Source and offline tests are public; this is not a live-settlement guarantee.

```sh
curl https://business-af-agent-utilities.risskit20.workers.dev/demo/receipt
curl https://business-af-agent-utilities.risskit20.workers.dev/receipt/probe
curl https://business-af-agent-utilities.risskit20.workers.dev/quote/math
```

Use the free `/agent/match`, `/preflight/{id}`, and `/plan/invoices` helpers to select and budget a tool before sending a paid request. The actual HTTP 402 challenge is authoritative for price, asset, recipient and network. Use an authorized x402 client, cap spend, and retain the settlement receipt. No confidential data during the pilot. Receipt verification is RPC-reported finalized Base native USDC evidence; it does not establish identity, service delivery, ownership, or sanctions compliance. Do not submit a new authorization when settlement is uncertain.

## Integration recipe: recurring x402 payment reconciliation

**[Recurring verification pricing and self-service integration](docs/recurring-verification.md)** — at full batch utilization, 1,000 finalized transfer checks cost 4 USDC, 10,000 cost 40 USDC. No upfront subscription or negotiation required for current x402 calls; higher volumes are subject to evaluation. Prepaid/monthly billing is not yet offered.

**[Equal transfers and missing results: offline exception cases](integration-kit/examples/ambiguous-receipts.mjs)** — independently reported developer feedback led to 11 new synthetic cases, all passed locally. Equal-amount transfers may have distinct log indices; conflicting claims hold both orders and the result-digest check remains separate from payment evidence. No purchases, fulfillment or production changes.

**[Recurring merchant reconciliation starter](integration-kit/examples/merchant-reconciliation.md)** — plan a queue of expected transfers, batch up to five per call, cap estimated fees, reject duplicates, and hold incomplete/mismatched evidence for human review. Try the no-spend synthetic demo and 21-case test suite. At full batch utilization, 100 receipts cost an estimated 0.40 USDC in 20 calls. Source-only; no automatic payments or posting.

For a platform that already receives payment receipts, use this as a separate check before marking a payment reconciled. Keep a local ledger of expected payer, recipient, token and amount; do not infer the expected values from the transaction being checked.

1. **Free smoke test:** GET `/receipt/probe` uses a fixed historical public transfer and tests real RPC connectivity. GET `/demo/receipt` is only a synthetic example. GET `/receipt/two-source-probe` demonstrates the optional two-source evidence policy.
2. **Prepare the job:** group up to 5 Base native USDC transfers per request, with exact integer amounts in millionths of USDC. POST the same body to `/preflight/receipt` for free input validation. Preflight alone does not check the chain.
3. **Budget:** at the current advertised $0.02 per request, 100 transfers in full groups of five are $0.40, versus $2.00 in single-transfer requests. Set a daily ceiling in your own scheduler and confirm actual 402 terms before signing. A completed negative result is still a paid check.
4. **Run:** an authorized x402 buyer can use the CLI below (Bash; Node/npm and a funded AgentCash wallet required). This is an optional paid call, not an automatic test. The public historical example intentionally uses no customer data.

```bash
# Free: inspect the supported input contract
npx agentcash@latest check https://business-af-agent-utilities.risskit20.workers.dev/v1/receipt
# Optional: only if you approve a $0.02 USDC payment
npx agentcash@latest fetch https://business-af-agent-utilities.risskit20.workers.dev/v1/receipt \
  -m POST -b '{"payments":[{"tx_hash":"0x791d72adcb55d50d77970f28a6d60a488e85a82323582fcf4ad97015ed13153f","payer":"0x1601843c5e9bc251a3272907010afa41fa18347e","recipient":"0x8f10b468b06c6fd214b65f87778827f7d113f996","amount_base_units":"1001297861"}]}' \
  --payment-protocol x402 --payment-network base --max-amount 0.02
```

5. **Record and reconcile:** check each returned payment's `passed`, `decision` and `dedup_key`; persist the unique chain/transaction/log identifier, expected record and verification output. Reject mismatches, hold unavailable or uncertain results for review, and prevent duplicate posting across runs using a database unique constraint. Reconcile the fee for this API call separately from the transaction being checked. Do not blindly retry a paid request after an uncertain settlement or sign a replacement authorization.
6. **Schedule safely:** run only on newly received or explicitly queued records. Stop at your daily budget, and require human review for discrepancies and unresolved settlements. This API is an independent check relative to your application's own ledger, not independent cryptographic proof from multiple providers. It cannot establish customer identity, service delivery, compliance or ownership.

This recipe uses the live Base service; it is not a claim that a third-party scheduler or buyer has adopted it. Solana payment support is not live.

Questions: businessaf.services@gmail.com. This repository contains public integration documentation, not the proprietary server implementation.

## Developer SDKs and MCP

A developer-maintained verifier reported a matching result for our free historical Base reference transfer. [Developer discussion](https://github.com/businessafservices-sys/business-af-agent-utilities/issues/1#issuecomment-8111872247). This compares implementations using overlapping RPC infrastructure, not independent cryptographic proof. [New offline transfer-versus-invoice status example](integration-kit/examples/receipt-invoice-status.mjs) separates matched transfer evidence, authoritative quote/order linkage, duplicate detection and human review. Run `node integration-kit/examples/receipt-invoice-status.mjs`; no payment or network requests. This example uses synthetic order data only and does not authenticate ledger contents or establish customer identity or fulfillment.

The current repository MCP source includes explicit read-only, non-destructive, idempotency and open-world annotations for all eight tools, verified over stdio. These annotations are included in the published Python/MCP v0.1.1 release. M8ven's [trust-index snapshot](https://m8ven.ai/mcp/businessafservices-sys/business-af-agent-utilities) upgraded from Grade C to Grade B (Emerging; Verified Publisher), based on source commit 287e58d read Dec 27, 2026; it is a third-party static code review at a past commit, not an audit or certification of the installed package.

[Python, JavaScript and no-spend MCP integration kit](integration-kit/README.md) — free smoke tests, explicit payment safeguards, and ReceiptVerify reconciliation examples.

## Public developer distribution — v0.1.1 Python/MCP/npm beta

- [Python SDK on PyPI](https://pypi.org/project/businessaf-agent-sdk/0.1.1/) — `python -m pip install businessaf-agent-sdk==0.1.1`
- [JavaScript SDK on npm](https://www.npmjs.com/package/businessaf-agent-sdk/v/0.1.1) — `npm install businessaf-agent-sdk@0.1.1` (or `@beta`). Default `latest` remains 0.1.0. Keep the payment safeguards enabled.
- [Official MCP Registry listing](https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.businessafservices-sys%2Fbusinessaf-agent-sdk) — `io.github.businessafservices-sys/businessaf-agent-sdk`, active/latest v0.1.1; local stdio, free-only tools.
**Cross-verifier integration:** BIU's developer [reported two no-payment comparisons](https://github.com/businessafservices-sys/business-af-agent-utilities/issues/1#issuecomment-8115547926): 1,001,297,861 atomic USDC was `settled / amount-only`; a one-unit mismatch was `rejected`. Their hex log index `0x203` and our decimal `515` identify the same log. [Run the offline comparison adapter](integration-kit/examples/receipt-cross-verifier.mjs) with `node integration-kit/examples/receipt-cross-verifier.mjs` (41 assertions). It preserves `contradictory` provider disagreement separately from `unavailable`, keeps duplicate and invoice-link status separate, and never auto-posts. BIU results are developer-reported, not independently rerun by us, and neither verifier proves a quote/order link or cryptographic finality.

- [MCPRush directory listing](https://mcprush.com/businessafservices-sys/business-af-and-chainpulse-no-spend-mcp) — independently imported local, no-spend MCP server v0.1.1 (refresh confirmed by MCPRush Dec 31); listing is unclaimed. Directory scanner results are not a security audit or endorsement.
- [Agents Index](https://agentsindex.org/agents/io-github-businessafservices-sys-businessaf-agent-sdk/) — free, reviewed local MCP listing v0.1.1; ownership proof submitted; badge activation pending. No hosted wallet or payment access.

The shared SDK covers both APIs. It does not sign transactions or automatically spend; paid submissions require an external authorized signer and an explicit cap. The MCP server exposes free tools and unsigned quotes only. Public registry availability is not an endorsement, hosted MCP service, customer adoption, or production SLA.



**Release evidence (December 28, 2026, Arizona):** [PyPI trusted publishing](https://github.com/businessafservices-sys/business-af-agent-utilities/actions/runs/52435237787) and [MCP OIDC publishing](https://github.com/businessafservices-sys/business-af-agent-utilities/actions/runs/52435488926) succeeded. The new PyPI version has provenance for both release files; the official registry reports v0.1.1 active/latest. Source tests: 15 JavaScript, 8 Python/MCP, including all current quote pins and stale-price rejection. No paid calls were made. On December 30, 2026 (Arizona), npm v0.1.1 beta was published; public SHA-512 matched the tested archive and all 15 tests passed after a clean public install. No paid calls.
