# Business AF × ChainPulse developer integration kit (0.1.0 beta)

Python and Node.js clients for ten x402 APIs plus a no-spend local MCP server. Built for independent, non-custodial payment reconciliation in autonomous workflows. This is a source distribution, not a hosted MCP service or production guarantee.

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

Python can also be installed with `pip install 'git+https://github.com/businessafservices-sys/business-af-agent-utilities.git#subdirectory=integration-kit/python'`; pin a commit for production evaluation. JavaScript can be imported directly or installed from the local javascript directory. No PyPI/npm registry release yet.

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

## Paid integration (explicit opt-in only)

These SDKs do not create wallets, sign, manage secrets, automatically spend, or auto-retry. Use an approved external x402 v2 exact Base EIP-3009 signer. Inspect the live quote, exact serialized request body, merchant, network, price and authorization before signing. The caller supplies the base64 x402 PaymentPayload to `submit` with `authorize=True, max_atomic=30000` (Python) or `{authorize:true,maxAtomic:30000}` (JS) for a 3-cent receipt. **No paid call was made to test this SDK**. The signed path is mock-tested only; the production endpoints previously accepted separately owner-funded Coinbase pilot purchases.

A quote is bound to its original client and request bytes; one submission attempt per quote, and the same payer/authorization nonce cannot be reused within that client. Client rejects changed resource, asset, payee, scheme, network, price, authorization recipient/value, and missing/insufficient cap. Signatures are validated by the payment infrastructure, not by this client. The cap is per call, not per session. Use a durable application-wide authorization/nonce ledger and cumulative spending cap across processes. If a submission times out, returns uncertain settlement or lacks an explicit success receipt, **never sign a replacement**; reconcile the original nonce, receipt and chain transfer, and contact businessaf.services@gmail.com as needed. Do not log signed payloads, keys or customer confidential data. Use a trusted external signer and do not authorize payment before approval. No retry is automatic.

| Route key | POST | USDC |
|---|---|---:|
| receipt | Business AF /v1/receipt | 0.03 |
| invoice | Business AF /v1/invoice | 0.03 |
| invoice_batch | Business AF /v1/batch | 0.10 |
| clean | Business AF /v1/clean | 0.02 |
| schema | Business AF /v1/schema | 0.01 |
| file | Business AF /v1/file | 0.05 |
| math | Business AF /v1/math | 0.02 |
| data | Business AF /v1/data | 0.02 |
| chain_report | ChainPulse /v1/report | 0.02 |
| chain_batch | ChainPulse /v1/batch | 0.075 |

Native USDC on Base mainnet only, 1 USDC = 1,000,000 atomic units. Prices pinned fail-closed; if changed, review SDK updates before use. ChainPulse is a limited beta (25 new authorizations/day).

## ReceiptVerify reconciliation workflow

1. Record expected transfer independently in your ledger (payer, recipient, amount as an integer string, tx hash; optionally log index). Never derive expectations from the transaction being tested.
2. Run free demo, live reference probe and preflight. For higher confidence use two-source mode; two distinct RPC endpoints may still share infrastructure.
3. After explicit authorized purchase, verify result.passed and each payment's decision, issues, matched log, and evidence. A successful API payment does not mean that the receipt under investigation matched.
4. Deduplicate using chain ID + transaction hash + log index in a durable ledger. Stop on missing, pending, conflicting or failed evidence. Do not mark paid merely because data was returned.
5. Use ChainPulse separately for mined transaction observation; it is not proof of settlement finality, ownership, compliance or service delivery.

[Prior settlement evidence](../docs/receiptverify-integration-and-evidence.md). Prior Coinbase pilot purchases were owner-funded validation, not customer sales.

## MCP (local stdio, free-only)

Install the Python optional dependency as above. Configure a compatible local MCP client:

```json
{"mcpServers":{"businessaf":{"command":"businessaf-mcp","args":[]}}}
```

Use an absolute path to the virtual environment executable if needed. The server exposes catalog, receipt_reference, receipt_status, business_demo, business_preflight, chain_head, chain_preview and payment_quote. None can sign or submit a payment. Network requests go only to the two published service origins; public/synthetic inputs recommended. If the free server is blocked or unavailable, report the error and stop. No HTTP remote endpoint, registry listing or ChatGPT installation is implied.

## Evaluation and tests

```sh
python -m unittest discover -s python/tests -v
cd javascript && npm test
```

MCP tests require the optional MCP dependency. Test suites mock signed settlement; they do not charge a wallet. Live smoke tests only make unsigned calls. See [402flow evaluation](examples/402flow-evaluation.md) for integration criteria. Send feedback to businessaf.services@gmail.com.

## Registry publication preparation

The Python distribution now includes its MCP runtime dependency and executable alias `businessaf-agent-sdk` for simple stdio launch. The registry manifest is `server.json`. The prior GitHub beta remains unchanged. Registry availability must be verified before using registry install commands.

Maintainer-only: configure a pending PyPI Trusted Publisher for project `businessaf-agent-sdk`, GitHub owner `businessafservices-sys`, repository `business-af-agent-utilities`, workflow `publish-pypi.yml`, environment `pypi`. Run the manual PyPI workflow only after authentication. First npm publication requires an authenticated npm account with 2FA; publish the JavaScript package using the beta dist-tag. After confirming both public version 0.1.0 releases and ownership, the manual MCP workflow can register `io.github.businessafservices-sys/businessaf-agent-sdk` via GitHub OIDC. No payment API is involved.
