# Business AF + ChainPulse — public trust and verification center

Evidence snapshot: December 27, 2026 (Arizona time). This page distinguishes observed evidence, self-reported safeguards, and outstanding assurance. It is not an enterprise certification, uptime promise, or endorsement.

## Products and official endpoints

| Product | Live origin and contract | What the result establishes |
|---|---|---|
| Business AF Agent Utilities | [API](https://business-af-agent-utilities.risskit20.workers.dev/) · [OpenAPI](https://business-af-agent-utilities.risskit20.workers.dev/openapi.json) · [agent guidance](https://business-af-agent-utilities.risskit20.workers.dev/llms.txt) | ReceiptVerify matches finalized native USDC transfers on Base against caller-supplied ledger expectations. Other tools perform bounded invoice, file, data, math and schema checks. |
| ChainPulse Intelligence | [API](https://chainpulse-intelligence.risskit20.workers.dev/) · [OpenAPI](https://chainpulse-intelligence.risskit20.workers.dev/openapi.json) · [agent guidance](https://chainpulse-intelligence.risskit20.workers.dev/llms.txt) | Reports mined transaction evidence, fee components, observed confirmations and ERC20-style transfer events; not finality verification or trading advice. |

Both use Cloudflare Workers for hosting and have passed owner-funded Coinbase Developer Platform x402 settlement on Base. Cloudflare and Coinbase are service providers, not endorsers, investors, resellers or guarantors of our products. Their own assurance does not certify our application.

## Verify our evidence yourself

| Evidence | Public record | Boundary |
|---|---|---|
| Business AF external paid SchemaCheck evaluation, Dec 24 | [Settled delivery](https://settled.tools/e/14207848) · [Base transfer, 0.01 USDC](https://basescan.org/tx/0x8a5bd80a9696f53da700e33d42116c9c75d40602cb7f3877448ac554e16675d1) | Independent automated delivery evaluation for this route only. |
| Business AF external paid SchemaCheck evaluation, Dec 27 | [AgenticRouter result](https://agenticrouter.io/apis/check-generated-json-against-a-bounded-schema-subset-types-be8d70c9e61e1910b6fbec8f0b3405541fa94b6a36b2095114008c504f3324c9) · [Base transfer, 0.01 USDC](https://basescan.org/tx/0x1d72a70dd8ee939fd16481451328a526f41cd8ab00c7b3e863411dd30a820ac8) | VALID response evaluation, not comprehensive correctness certification. |
| ChainPulse external paid report evaluation, Dec 27 | [AgenticRouter result](https://agenticrouter.io/apis/chainpulse-validated-transaction-intelligence-report-256ce80752f9c6770d9c664b8459386538680a8ea46bc98f4d4f6eb96541105f) · [Base transfer, 0.02 USDC](https://basescan.org/tx/0xd0509818d709457e97b283684b3cc870bb58bb5550148fe9bed7e75c1c5b7d56) | VALID response evaluation for reported endpoint only. |
| Coinbase pilot settlement and endpoint validation | [Integration and settlement evidence](receiptverify-integration-and-evidence.md) | All 10 paid routes passed owner-funded pilot validation; this does not establish demand. Public Bazaar indexing is not curated inclusion. |
| Developer cross-verifier comparison | [Public developer discussion](https://github.com/businessafservices-sys/business-af-agent-utilities/issues/1#issuecomment-8115547926) · [Offline comparison adapter](../integration-kit/examples/receipt-cross-verifier.mjs) | Developer reported an exact match and rejection of a one-atomic-unit mismatch. Overlapping infrastructure and developer-reported results are not an independent live replay or cryptographic proof. |
| Third-party repository trust snapshot | [M8ven Trust Index](https://m8ven.ai/mcp/businessafservices-sys/business-af-agent-utilities) | Verified Publisher, Grade B Emerging, snapshot of source commit 287e58d as of Dec 27. Not an audit of production or a certification of the installed package. |
| Developer distribution | [PyPI v0.1.0](https://pypi.org/project/businessaf-agent-sdk/0.1.0/) · [npm v0.1.0](https://www.npmjs.com/package/businessaf-agent-sdk/v/0.1.0) · [MCP Registry](https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.businessafservices-sys%2Fbusinessaf-agent-sdk) | Public package and namespace availability. MCP is local stdio, free-only. Not a hosted MCP certification, endorsement or usage proof. |

Three externally funded automated evaluations totaling 0.04 native USDC were verified at this snapshot. These are separate from owner-funded validation. No ordinary recurring commercial buyer or signed enterprise partnership is confirmed. The AgenticRouter result badges are time-limited; inspect their current state before relying on them.

## Check health and compatibility without payment

- [ReceiptVerify fixed historical reference](https://business-af-agent-utilities.risskit20.workers.dev/receipt/probe) — checks live RPC retrieval against a known public transfer.
- [ReceiptVerify two-source reference](https://business-af-agent-utilities.risskit20.workers.dev/receipt/two-source-probe) — requests agreement of two reported RPC sources; do not silently downgrade a strict evidence policy.
- [ChainPulse head](https://chainpulse-intelligence.risskit20.workers.dev/v1/head) — current observed Base head, not a finality guarantee.
- [No-spend readiness and cost planner](../integration-kit/examples/workflow-readiness.mjs) — Node.js 20+, no dependencies, signer or wallet; attempts only allowlisted free GETs. No paid route, redirect, or payment. Run locally; [offline tests](../integration-kit/examples/workflow-readiness.test.mjs) check source-quorum, rate limit, stale/malformed evidence, exact cost planning and holds.

At approximately 8:32 PM Arizona time on Dec 27, the free strict reference matched through dRPC and Tenderly; publicnode reported HTTP 429. An earlier strict probe that day could not reach quorum and was held. The ChainPulse head probe returned observed block 76191706 at 2026-12-28T03:31:56.888Z, with finality_verified false. These point-in-time observations are not continuous uptime, latency percentiles or an SLA. Provider agreement is not independent cryptographic proof; underlying providers can share infrastructure. The new readiness helper has 17 local deterministic passing test cases; five existing JS SDK tests also passed. The new helper's own transport was tested with mocks, not a direct live replay; published package v0.1.0 and production endpoints are unchanged.

## Safe evaluation and integration boundaries

- Inspect the live official OpenAPI and the actual HTTP 402 challenge for exact price, asset, network and recipient. Quotes are unsigned. Use your own authorized payment client, a budget limit and a durable payment receipt.
- The public SDK and no-spend MCP do not sign payments for you or spend automatically. Check payment and fulfillment separately. If settlement remains uncertain, do not sign a replacement authorization; reconcile the original request and follow your authorized client's recovery procedure.
- ReceiptVerify is not a custodian or proof of identity, invoice authorization, sanctions compliance, order linkage, or fulfillment. Record expectations independently, hold discrepancies and unavailable evidence, and deduplicate chain/transaction/log identifiers before posting. ChainPulse reports do not establish finality, asset safety or trading outcomes.
- Use public or synthetic, non-confidential inputs during evaluation. Do not send secrets, keys, seed phrases, payment-card or sensitive customer information. Request appropriate data-handling terms and security review before using production confidential information. No blanket data deletion, data residency, or retention promise is made here.
- Report a security issue privately to businessaf.services@gmail.com; do not include secrets or other people's private data, and do not access, modify or disrupt systems without permission. For ordinary integration feedback, use [public issue #1](https://github.com/businessafservices-sys/business-af-agent-utilities/issues/1) with non-sensitive fixtures.

## Assurance gaps and next milestones

| Assurance | Current status |
|---|---|
| Independent paid delivery and reproducible free reference evidence | Observed evidence above, limited by scope and date. |
| Documented API contract and public package distribution | Available; production server implementation is not published. |
| Continuous independently monitored availability, measured latency and recovery history | Not yet established as a public, sustained history. |
| Independent security penetration test and remediation report | Not completed/verified. |
| Our own SOC 2 attestation, ISO certification, signed SLA, formal vendor risk documentation | Not claimed. Cloudflare's own [compliance resources](https://www.cloudflare.com/trust-hub/compliance-resources/) apply to Cloudflare's scoped service, not our organization. |
| Production data lifecycle, access controls and formal buyer contract | Require documented verification before confidential or enterprise production use. |
| Recurring external customers and signed integrations | Not confirmed as of this evidence snapshot. |

The goal is independently reproducible evidence and transparent limits, not invented trust badges. Current advertised per-call prices remain in each product's README; the actual quote is authoritative. For security, support, and integration questions: businessaf.services@gmail.com. No response-time SLA is offered by this page.
