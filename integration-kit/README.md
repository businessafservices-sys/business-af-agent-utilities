# Business AF × ChainPulse developer integration kit (0.1.1 beta)

## Run the agent demo

**No install.** [Check a fixed historical USDC receipt](https://business-af-agent-utilities.risskit20.workers.dev/receipt/two-source-probe) and [preview the same transaction on ChainPulse](https://chainpulse-intelligence.risskit20.workers.dev/v1/preview/0x791d72adcb55d50d77970f28a6d60a488e85a82323582fcf4ad97015ed13153f). Only the receipt check evaluates finalized transfer evidence. Neither endpoint proves delivery.

**Node 20+** from a fresh terminal, with Git installed. No npm installation or wallet required.

```sh
git clone --depth 1 https://github.com/businessafservices-sys/business-af-agent-utilities.git
cd business-af-agent-utilities
node integration-kit/examples/agent-recovery.mjs
```

The [demo](examples/agent-recovery.mjs) runs six offline assertions. A separate matching event goes to order and delivery review. Reused, short, wrong-recipient, unfinalized and wrong-asset events stay on hold. The ledger is synthetic and in memory. For live accounting use durable uniqueness on network, transaction hash and log index plus an authenticated order binding.

Add `--live` for two optional free GET requests using the repository SDK. It stops if the fixed reference does not match. Never re-sign a payment based on a timeout.

**Already using MCP?** With the local server configured, ask your agent to "Run receipt_reference on the fixed public sample. Report the decision and log index. Stop if unavailable. Do not use a wallet or make a purchase." Expect log index 515 on success.

[Send a workflow question](mailto:businessaf.services@gmail.com?subject=Agent%20demo%20feedback) with the scenario and rough monthly count only. Keep keys, signatures and customer records private.

Python and Node.js clients for ten x402 APIs plus a no-spend local MCP server. Built for independent, non-custodial payment reconciliation in autonomous workflows. These are public beta packages, not a hosted MCP service or production guarantee.

## Public developer distribution — v0.1.1 Python/MCP/npm beta

- [Python SDK on PyPI](https://pypi.org/project/businessaf-agent-sdk/0.1.1/) — `python -m pip install businessaf-agent-sdk==0.1.1`
- [JavaScript SDK on npm](https://www.npmjs.com/package/businessaf-agent-sdk/v/0.1.1) — `npm install businessaf-agent-sdk@0.1.1` (or `@beta`). Default `latest` remains 0.1.0. Keep the payment safeguards enabled.
- [Official MCP Registry listing](https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.businessafservices-sys%2Fbusinessaf-agent-sdk) — `io.github.businessafservices-sys/businessaf-agent-sdk`, active/latest v0.1.1; local stdio, free-only tools.

The shared SDK covers both APIs. It does not sign transactions or automatically spend; paid submissions require an external authorized signer and an explicit cap. The MCP server exposes free tools and unsigned quotes only. Public registry availability is not an endorsement, hosted MCP service, customer adoption, or production SLA.


**Pricing update (Dec 28, 2026):** production Business AF v0.8.6 and ChainPulse v0.2.5 now have all ten advertised paid routes at or below 0.05 USDC. The current live quote is authoritative. PyPI and the official MCP Registry now have v0.1.1 publicly verified, including the new price pins. npm beta v0.1.1 is published and independently verified with the updated price pins. Install the beta or pin v0.1.1; the default latest tag remains at v0.1.0. No new paid settlement test after this pricing change. Marketplace price refresh is pending.

## Check discovery before routing a buyer

Run `node integration-kit/examples/catalog-check.mjs` from the repository root for offline checks. Add `--live` for two free public GETs. The [catalog checker](examples/catalog-check.mjs) compares ten route declarations to this repository's expected price, asset, recipient and network. It does not verify third-party availability or settle a payment. If an intermediary shows different terms, stop and ask it to refresh. Never override a rejected quote.

## Install from GitHub

```sh
git clone https://github.com/businessafservices-sys/business-af-agent-utilities.git
cd business-af-agent-utilities/integration-kit
python -m venv .venv
# Activate the virtual environment for your OS.
python -m pip install ./python
# Optional MCP server:
python -m pip install './python[mcp]'
# Node.js >=20: no runtime dependencies
cd javascript && npm test && cd ..
```

Python can also be installed with `pip install 'git+https://github.com/businessafservices-sys/business-af-agent-utilities.git#subdirectory=integration-kit/python'`; pin a commit for production evaluation. JavaScript can be imported directly or installed from the local javascript directory. The Python distribution is available at version 0.1.1; the JavaScript npm beta is also v0.1.1. Install that exact version for revised prices.

## Start free (no wallet needed)

```sh
python examples/smoke.py
node examples/smoke.mjs
```

Python:

```python
import json
from businessaf import Client
c = Client()
body = json.load(open("examples/receipt.json"))
print(c.receipt_probe(two_source=True))
print(c.preflight("receipt", body))
q = c.prepare("receipt", body)  # unsigned HTTP 402, no funds
print(q.amount_atomic, q.offer["resource"]["url"])
```

JavaScript:

```js
import {Client} from "./javascript/index.mjs";
import {readFile} from "node:fs/promises";
const c = new Client();
const body = JSON.parse(await readFile("examples/receipt.json","utf8"));
console.log(await c.preflight("receipt",body));
const q = await c.prepare("receipt",body);
console.log(q.amountAtomic);
```

Unsigned quotes and preflight do not verify a customer's payment or guarantee future settlement. The probe checks a fixed historical public transaction. The demo uses synthetic data. ChainPulse preview reports mined observations, not a finality guarantee.

## No-spend reconciliation review example

From the cloned integration kit, run:

```sh
node examples/receipt-ledger-review.mjs          # 11 synthetic decision checks; no network
node examples/receipt-ledger-review.mjs --live   # free probes, preflight, unsigned quote and preview
```

The example holds malformed expectations, wrong network, failed or incomplete matches, amount/log mismatches and duplicate keys. A positive match is **only a candidate for review**, not an automatic ledger posting. The application must verify required source policy, finalized block evidence and a separately recorded authorized expectation, then enforce the deduplication key with a durable transactional unique constraint. The live mode confirms the fixed public reference and quote; it does not verify a customer's transfer, sign a payment or call a paid route with a signature. It is not a production accounting engine.

Verified December 23, 2026 Arizona time: 11/11 synthetic checks, plus successful free two-source reference, preflight (charge 0), unsigned 30,000 atomic USDC quote and ChainPulse preview. No funds moved.

## Workflow readiness and exact cost planning (new, no spend)

[Workflow readiness tool](examples/workflow-readiness.mjs) · [17-case test suite](examples/workflow-readiness.test.mjs). Run from the cloned integration kit with Node.js 20+, no installation, API key, wallet or signer:

```sh
# Offline: exact atomic-USDC cost estimate; 0.698 USDC budget
node examples/workflow-readiness.mjs --receipts=100 --invoices=100 --transactions=10 --budget-atomic=698000
# Optional live readiness: two free GETs to the existing origins, never a paid route
node examples/workflow-readiness.mjs --live --receipts=100 --invoices=100 --transactions=10 --budget-atomic=698000
# Run deterministic offline tests
node --test examples/workflow-readiness.test.mjs
```

The advertised price estimate for this example is **0.698 USDC in 26 calls**, versus 4.15 USDC in 210 individual calls (3.452 USDC saved, about 83.2%). The planner chooses batching only when economical: 4–25 invoices (redistribute remainder when economical), 4–5 ChainPulse reports (2–3 are cheaper individually), and up to five receipts. Assumes valid distinct records, no repeat calls, no additional fees or discounts. The ChainPulse 100-new-authorizations-per-UTC-day beta cap (also 700 per UTC month) is checked for the planned workload, not reserved or guaranteed; the actual remaining allowance is unknown. A budget estimate supplies no payment authorization.

Live mode concurrently checks the fixed ReceiptVerify historical public reference and ChainPulse's observed Base head. It defaults to two-source evidence; rate limits can hold the receipt check rather than silently downgrading. `--single-provider` is an explicit alternative policy, never an automatic fallback. The reference must match the expected transaction, exact native USDC amount, payer, recipient, log and finalized block evidence; in two-source mode it must report two distinct completed endpoints. The head must be structurally valid and recent relative to the local system clock. The tool reports provider rate-limiting even when other providers agree. A transient HTTP 429/502/503/504 or transport error gets at most one bounded retry; longer Retry-After values stop instead of being ignored. Unexpected HTTP 402, malformed responses, stale head, contradictory or missing evidence and policy mismatch hold. No signing, paid POST, credentials, redirects, or external origins. Do not run repeatedly in a tight loop.

The JSON result is suitable for a developer's automation; exit 0 means no detected hold/budget issue, exit 2 means hold/over-budget/day-cap exceeded, exit 1 means invalid arguments or unexpected local failure. Offline mode has no readiness result and an unset budget is not authorization. Live readiness is a point-in-time free reference evaluation, not proof of uptime, a customer transfer, paid fulfillment or permission to spend. Confirm the actual 402 challenge before any separate authorized payment. This tool is GitHub source only; v0.1.0 registry packages and production APIs are unchanged.

Tested December 27, 2026 Arizona time: 17 local deterministic test cases passed, including all counts 0–150 versus a dynamic-programming optimum, simultaneous GET initiation, temporary rate limits, no hidden policy downgrade, exact reference mismatch, source quorum, bounded response size and stale head. Independently refreshed the existing free production probe and head in a browser: two-source reference matched (dRPC/Tenderly; publicnode HTTP 429) and ChainPulse returned a fresh observed block. The new tool's own live transport is not yet independently exercised; its tests use injected mock responses based on observed API shape. No funds moved.

## Recurring merchant reconciliation starter (no spend)

[Integration guide](examples/merchant-reconciliation.md) · [Source](examples/merchant-reconciliation.mjs) · [21-case local tests](examples/merchant-reconciliation.test.mjs).

```sh
node examples/merchant-reconciliation.mjs demo
node --test examples/merchant-reconciliation.test.mjs
```

Use your own independent ledger expectations and durable duplicate history to plan batches of up to five receipts, estimate exact fees and cap the proposed workload. Review results against the original manifest, requiring two-source finalized evidence and exact amount/log matching. Holds are explicit; candidates require human/authorized application review. At full utilization, 100 receipts cost an estimated 0.40 USDC in 20 calls versus 2.00 USDC individually, excluding repeated requests or other fees. No network, signer, payment, file writes or automatic ledger posting. Synthetic demo and tests are offline. GitHub source only; production and registry packages unchanged.

## Evidence replay and retry-cap evaluation (no spend)

[Source](examples/receipt-evidence-replay.mjs) · [49 deterministic offline tests](examples/receipt-evidence-replay.test.mjs). Developed in response to [independent developer feedback](https://github.com/businessafservices-sys/business-af-agent-utilities/issues/1#issuecomment-8151359680).

```sh
node examples/receipt-evidence-replay.mjs
node --test examples/receipt-evidence-replay.test.mjs
```

The local module evaluates multiple caller-authenticated, single-transfer reports against one independently recorded Base native USDC expectation. It preserves matching stronger evidence when a weaker retry arrives later, emits at most one human-review candidate per transfer, and treats an exact amount mismatch or conflicting block anchor as a sticky hold. The eight S/T three-response permutations (S = single-provider; T = matching two-source) and a one-atomic-unit mismatch in each position are tested. An older unlabeled single-provider report is classified as `legacy_unspecified`; only a matching explicit `two_source` report with two distinct completed RPC hosts and matching finalized anchors can qualify. Incomplete, pending, or contradictory evidence holds; a transient unavailable retry does not erase a previous good observation, but the output is historical evidence only, not a claim of present finality. No invoice link, automatic posting, or authentication of evidence.

**Historical-price fixtures:** the replay and restart prototypes below intentionally retain the prior 30,000-atomic test amount and are not current quote planners; do not use them as production authorization logic or migrate an existing journal without reconciling its old reserved fees.

The separate `retryGate` reviews an independently verified, complete authorization history for **one logical paid request**. It counts every attempt toward an explicit cap, reserves the full expected 30,000 atomic USDC on an uncertain or outstanding authorization, holds a settled request rather than generating another payment, and never treats a timeout as proof of non-charge. Only a separately verified terminal non-charge leaves room to consider a new manually authorized attempt, subject to both count and budget limits. Caller must atomically reserve attempts in durable storage and enforce aggregate budgets across requests; this helper does not do so, enforce a network spend cap, sign, or submit anything. Actual 402 terms and any external fees require separate verification/authorization.

Tested Dec 28, 2026: 49/49 local tests passed, including all eight sequence cases and 24 inserted mismatches; original 21-case merchant planner suite also passed. Synthetic fixture only, not a live paid API test. The API and the published SDK versions remain unchanged; explicit policy on legacy single-provider responses is a separate server-side compatibility consideration.

## Durable restart and duplicate-delivery pilot (no spend)

[SQLite journal](examples/receipt-restart-journal.mjs) · [Nine offline integration tests](examples/receipt-restart-journal.test.mjs). Node.js 24+ with built-in `node:sqlite`; no external dependencies. This is an optional, source-only local **single-transfer** prototype, not the distributed production service.

```sh
node --test examples/receipt-restart-journal.test.mjs
```

The journal records immutable expectations, a unique transfer key and one review item per logical request. It uses SQLite WAL, FULL synchronous mode and immediate transactions to persist fee reservations before any separate manual authorization. A new attempt cannot replace an unresolved or settled attempt; repeating an existing attempt ID never grants authorization. Terminal no-charge and settlement records need a caller-verified reference. The journal does not actually verify those payment outcomes. Limits are per logical request, not a global organization budget, and the fixed price estimate must be checked against the real 402 challenge.

Distinct observations are retained and replayed against the initial expectation, identical JSON deliveries are deduplicated, and a late contradiction changes the same review item to hold. At the 100-observation limit the item stays held for manual review. Application errors must be treated as holds; no application should catch an error and continue using a previous candidate as approval. No invoice link or automated posting. Use a dedicated private local filesystem and synthetic data; production encryption, access control, backups/recovery, aggregate budgets, multi-host concurrency and service-level guarantees are not implemented. Never use this prototype to send/sign payments or process confidential data. Caller must authenticate results and reconcile external fee settlement independently.

Tested Dec 28, 2026: 9/9 tests passed, including two separate processes forcibly terminated with SIGKILL after a committed reservation or evidence observation, restart and duplicate delivery, late contradiction, two competing local processes, verified non-charge, immutable requests, cap and overflow. This does not simulate disk failure or a distributed crash. No live API call, new payment, wallet, production configuration, published SDK or price change.

## Paid integration (explicit opt-in only)

These SDKs do not create wallets, sign, manage secrets, automatically spend, or auto-retry. Use an approved external x402 v2 exact Base EIP-3009 signer. Inspect the live quote, exact serialized request body, merchant, network, price and authorization before signing. The caller supplies the base64 x402 PaymentPayload to `submit` with `authorize=True, max_atomic=20000` (Python) or `{authorize:true,maxAtomic:20000}` (JS) for a 2-cent receipt. **No paid call was made to test this SDK**. The signed path is mock-tested only; the production endpoints previously accepted separately owner-funded Coinbase pilot purchases.

A quote is bound to its original client and request bytes; one submission attempt per quote, and the same payer/authorization nonce cannot be reused within that client. Client rejects changed resource, asset, payee, scheme, network, price, authorization recipient/value, and missing/insufficient cap. Signatures are validated by the payment infrastructure, not by this client. The cap is per call, not per session. Use a durable application-wide authorization/nonce ledger and cumulative spending cap across processes. If a submission times out, returns uncertain settlement or lacks an explicit success receipt, **never sign a replacement**; reconcile the original nonce, receipt and chain transfer, and contact businessaf.services@gmail.com as needed. Do not log signed payloads, keys or customer confidential data. Use a trusted external signer and do not authorize payment before approval. No retry is automatic.

| Route key | POST | USDC |
|---|---|---:|
| receipt | Business AF /v1/receipt | 0.02 |
| invoice | Business AF /v1/invoice | 0.02 |
| invoice_batch | Business AF /v1/batch | 0.05 |
| clean | Business AF /v1/clean | 0.02 |
| schema | Business AF /v1/schema | 0.01 |
| file | Business AF /v1/file | 0.05 |
| math | Business AF /v1/math | 0.02 |
| data | Business AF /v1/data | 0.02 |
| chain_report | ChainPulse /v1/report | 0.015 |
| chain_batch | ChainPulse /v1/batch | 0.049 |

Native USDC on Base mainnet only, 1 USDC = 1,000,000 atomic units. Prices pinned fail-closed; if changed, review SDK updates before use. ChainPulse is a limited beta (100 new authorizations/day; 700/month).

## ReceiptVerify reconciliation workflow

1. Record expected transfer independently in your ledger (payer, recipient, amount as an integer string, tx hash; optionally log index). Never derive expectations from the transaction being tested.
2. Run free demo, live reference probe and preflight. For higher confidence use two-source mode; two distinct RPC endpoints may still share infrastructure.
3. After explicit authorized purchase, verify result.passed and each payment's decision, issues, matched log, and evidence. A successful API payment does not mean that the receipt under investigation matched.
4. Deduplicate using chain ID + transaction hash + log index in a durable ledger. Stop on missing, pending, conflicting or failed evidence. Do not mark paid merely because data was returned.
5. Use ChainPulse separately for mined transaction observation; it is not proof of settlement finality, ownership, compliance or service delivery.

[Prior settlement evidence](../docs/receiptverify-integration-and-evidence.md). Prior Coinbase pilot purchases were owner-funded validation, not customer sales.

## MCP (local stdio, free-only)

Install the published Python package (the MCP runtime dependency is included), or install from GitHub as above. Configure a compatible local MCP client:

```json
{"mcpServers":{"businessaf":{"command":"businessaf-mcp","args":[]}}}
```

Use an absolute path to the virtual environment executable if needed. The server exposes catalog, receipt_reference, receipt_status, business_demo, business_preflight, chain_head, chain_preview and payment_quote. None can sign or submit a payment. Network requests go only to the two published service origins; public/synthetic inputs recommended. If the free server is blocked or unavailable, report the error and stop. The official registry listing points to the local stdio package, not a remote HTTP endpoint or an automatic ChatGPT installation.

## Evaluation and tests

```sh
python -m unittest discover -s python/tests -v
cd javascript && npm test
```

MCP tests require the optional MCP dependency. Test suites mock signed settlement; they do not charge a wallet. Live smoke tests only make unsigned calls. See [402flow evaluation](examples/402flow-evaluation.md) for integration criteria. Send feedback to businessaf.services@gmail.com.

## Registry verification and maintenance

The Python distribution includes its MCP runtime dependency and executable alias `businessaf-agent-sdk`; the registry manifest is `server.json`. PyPI and the official MCP Registry were independently checked for v0.1.1 on December 28 Arizona time; the earlier npm beta v0.1.0 was independently checked before the December 30 v0.1.1 update. The npm package integrity was independently verified against the tested release archive; maintainer `businessaf` and fresh-install JavaScript tests (5/5) were verified. All 11 free live SDK smoke checks passed, including the single- and two-source receipt probes, preflight, both OpenAPI descriptions, ChainPulse head and preview, and unsigned receipt/report quotes. No paid API call was made in this verification. Any future publication must use the authenticated maintainer and approved release workflow, not an automatic republish.


**Release evidence (December 28, 2026, Arizona):** [PyPI trusted publishing](https://github.com/businessafservices-sys/business-af-agent-utilities/actions/runs/52435237787) and [MCP OIDC publishing](https://github.com/businessafservices-sys/business-af-agent-utilities/actions/runs/52435488926) succeeded. The new PyPI version has provenance for both release files; the official registry reports v0.1.1 active/latest. Source tests: 15 JavaScript, 8 Python/MCP, including all current quote pins and stale-price rejection. No paid calls were made. On December 30, 2026 (Arizona), npm v0.1.1 beta was published; public SHA-512 matched the tested archive and all 15 tests passed after a clean public install. No paid calls.
