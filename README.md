# Business AF Agent Utilities

Pay-per-call HTTP validation tools for autonomous workflows, AI agents, and developers. [Live API](https://business-af-agent-utilities.risskit20.workers.dev/) · [OpenAPI](https://business-af-agent-utilities.risskit20.workers.dev/openapi.json) · [Agent guide](https://business-af-agent-utilities.risskit20.workers.dev/llms.txt).

**Payment:** x402 with native USDC on Base mainnet. Owner-funded live settlement test passed for ReceiptVerify; independent customer purchases have not been verified. Solana is being developed but is not yet available.

| POST endpoint | Price (USDC) | Use |
|---|---:|---|
| `/v1/receipt` | 0.03 | Match up to 5 finalized Base native USDC receipts |
| `/v1/invoice` | 0.03 | Reconcile invoice totals |
| `/v1/batch` | 0.10 | Check 4–25 invoices and duplicate references |
| `/v1/clean` | 0.02 | Trim and deduplicate records |
| `/v1/schema` | 0.01 | Validate JSON against supported schema constraints |
| `/v1/file` | 0.05 | Inspect small file structure, not malware |
| `/v1/math` | 0.02 | Exact decimal arithmetic |
| `/v1/data` | 0.02 | Validate fields and duplicate IDs |

## Start without spending

```sh
curl https://business-af-agent-utilities.risskit20.workers.dev/demo/receipt
curl https://business-af-agent-utilities.risskit20.workers.dev/receipt/probe
curl https://business-af-agent-utilities.risskit20.workers.dev/quote/math
```

Use the free `/agent/match`, `/preflight/{id}`, and `/plan/invoices` helpers to select and budget a tool before sending a paid request. The actual HTTP 402 challenge is authoritative for price, asset, recipient and network. Use an authorized x402 client, cap spend, and retain the settlement receipt. No confidential data during the pilot. Receipt verification is RPC-reported finalized Base native USDC evidence; it does not establish identity, service delivery, ownership, or sanctions compliance. Do not submit a new authorization when settlement is uncertain.

Questions: businessaf.services@gmail.com. This repository contains public integration documentation, not the proprietary server implementation.
