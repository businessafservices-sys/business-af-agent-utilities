# ReceiptVerify AF — independent settlement evidence for autonomous AI payments

**Business AF Agent Utilities · Base mainnet · x402 v2 · $0.02 USDC per request (up to five transfers).** ReceiptVerify is a non-custodial, post-payment reconciliation API. It compares independently supplied ledger expectations against finalized native USDC Transfer logs on Base. It complements payment authorization, wallet controls, and facilitators; it does not control funds, authorize payments, certify delivery or identity, assess sanctions, or provide audit assurance.

## Free evaluation (no wallet required)
- [Live API](https://business-af-agent-utilities.risskit20.workers.dev/)
- [OpenAPI contract](https://business-af-agent-utilities.risskit20.workers.dev/openapi.json)
- [Provider availability](https://business-af-agent-utilities.risskit20.workers.dev/receipt/status)
- [Real fixed historical transfer probe](https://business-af-agent-utilities.risskit20.workers.dev/receipt/probe)
- [Two-source reference probe](https://business-af-agent-utilities.risskit20.workers.dev/receipt/two-source-probe)
- [Synthetic example](https://business-af-agent-utilities.risskit20.workers.dev/demo/receipt)

The two-source option requires two distinct RPC endpoints to agree. It is not independent cryptographic proof; endpoints may share infrastructure. On Dec 23, 2026 Arizona time the fixed reference passed with dRPC and Tenderly, while another provider returned HTTP 429. Single-provider status and probe also responded, but publicnode failed on the single-source reference call. These point observations are not an uptime SLA.

## Integration contract
POST /v1/receipt, Content-Type: application/json. Supply expected values from your own payment ledger, not the blockchain observation. Amounts are exact integer strings in millionths of USDC, never floating point. Optional top-level evidence_policy = "two_source" requests agreement without changing the advertised fee.

```json
{
  "evidence_policy": "two_source",
  "payments": [{
    "tx_hash": "0x791d72adcb55d50d77970f28a6d60a488e85a82323582fcf4ad97015ed13153f",
    "payer": "0x1601843c5e9bc251a3272907010afa41fa18347e",
    "recipient": "0x8f10b468b06c6fd214b65f87778827f7d113f996",
    "amount_base_units": "1001297861"
  }]
}
```

Free input check: send the same body to POST /preflight/receipt; this validates acceptance, not settlement. A paid call requires an authorized x402 client. Inspect the actual 402 terms (exact scheme, Base eip155:8453, native USDC contract, designated recipient, 20000 atomic units for the check) and enforce a maximum 0.02 USDC budget. Do not submit a payment signature in a free test. On ambiguous settlement never create another authorization until the first is reconciled. Treat a completed negative result as a paid check.

## Production reconciliation pattern
1. Store expected payer, recipient, amount, transaction hash, and internal order ID in an append-only ledger. Keep authorization, merchant delivery, finality and reconciliation as distinct states.
2. Batch 1–5 pending transfers with no confidential information. Use two-source policy when corroboration is mandatory; don't downgrade silently.
3. Accept matched_finalized only if the expected fields match, the decision is positive, and any required source policy was satisfied. Treat mismatches, incomplete evidence, provider disagreement, and unavailable responses as review/hold conditions. Do not auto-post failed results.
4. Persist the chain/tx/log dedup_key with a unique database constraint. The API is stateless with respect to the caller's accounting ledger. Keep the API fee receipt separate.
5. Code for explicit budget, timeout, transport failure, request validation failure and uncertain settlement. Error/status semantics are documented in live OpenAPI, and may change with version.
6. Record evidence source(s), block height/hash, policy and optional unsigned evidence digest. A digest is not a signature or proof of authenticity.

## Cost model
At the current advertised price, 100 checks in complete groups of five cost $0.40 USDC (0.004 per transfer), versus $2 for individual requests. Actual x402 quote governs. No bulk contract or uptime guarantee is implied.

## Reproducible settlement evidence
Dec 23 2026 (Arizona time): 10/10 owner-funded Base mainnet Coinbase CDP pilot settlements independently matched native USDC Transfer amount, payer and receiving wallet; Coinbase dashboard reported ten settlements. All ten entries indexed in public Bazaar and returned in non-curated MCP discovery. This does not establish sales, other customers, curated approval, AWS deployment, or repeat traffic. At initial audit two transactions were under the RPC-reported finalized head and eight were mined but not yet independently verified finalized.

| Product/route | USDC | BaseScan transaction |
|---|---:|---|
| ReceiptVerify /receipt | .03 | [receipt](https://basescan.org/tx/0xeaf86b1c06044be7798e47774c15f552a0cb86cdc06020f6b09fe94756ddffcf) |
| Invoice /invoice | .03 | [receipt](https://basescan.org/tx/0x79959cc2604dfee6e5b50bf8d1e53b15ac4b194e8a77fff0b7aa935358069b81) |
| Invoice batch /batch | .10 | [receipt](https://basescan.org/tx/0xaa9dd180e3c4360a711f37de12c47d2c41c8036efd6f9c0cc8d4e59f7cb0b37c) |
| Clean /clean | .02 | [receipt](https://basescan.org/tx/0x9b88d77f56057cbf5ac4fa4a5be795179daa4d36c95cd06dd14ce78d6177c13b) |
| Schema /schema | .01 | [receipt](https://basescan.org/tx/0x4f704a59e91676155c85e868db13880fc980e6261e343faa53a742905cbeae2e) |
| File /file | .05 | [receipt](https://basescan.org/tx/0x3c426bd03610987158f07d32f850a6ca561fbf619829b37582852f1b0c899def) |
| Math /math | .02 | [receipt](https://basescan.org/tx/0xa4ac328d4d0abbb91b8513e881b3d97709e291fd4cfa810b2c6eecbad21de490) |
| Data /data | .02 | [receipt](https://basescan.org/tx/0x47063d442c7625b4cf82956bc67534108902750b28d9a53d16fe527539f879ca) |
| ChainPulse /report | .02 | [receipt](https://basescan.org/tx/0xbd64ad3fdf2242ecd5b22f5953bdb7667545459d4766193dd1dcb297b4d858a7) |
| ChainPulse /batch | .075 | [receipt](https://basescan.org/tx/0x835eae2911f0cfd6b1f2c480ac211896d0b54fb1c0bbfda7cc481ded775e63b2) |

All ten routes passed Coinbase's public validation API with accepted simulation on Dec 23 (Arizona time); validation is not curation or a paid call. Total = 0.375 USDC, including the exact 0.075 batch fee (not a rounded display value). No new test purchases made for this documentation.

## Independent third-party paid evaluation — December 24, 2026

**Independent paid delivery:** On Dec 24, 2026, SettledScout purchased SchemaCheck AF for 0.01 native Base USDC using an external wallet. [Public delivery record](https://settled.tools/e/14207848) · [On-chain transfer](https://basescan.org/tx/0x8a5bd80a9696f53da700e33d42116c9c75d40602cb7f3877448ac554e16675d1). Settled reported successful delivery, Grade A and a `pay` recommendation for this endpoint only. This is one third-party automated evaluation, not an ordinary commercial sale, repeat customer, or evidence about other endpoints.

The public chain record shows 0.01 USDC transferred from SettledScout's external wallet to the existing merchant recipient (distinct from the owner-funded pilot wallet); the delivery record corresponds to `/v1/schema`. This evidence is separate from the ten owner-funded pilot settlements above. ReceiptVerify's [separate free public check](https://settled.tools/e/14012136) reported Grade B and `pay`, but no paid delivery receipt on that route at this checkpoint. Neither result establishes customer adoption or a service-level guarantee.

## Related API
[ChainPulse Intelligence](https://chainpulse-intelligence.risskit20.workers.dev/) decodes mined Base transactions, observed confirmations, gas and transfer events; $0.015 single or $0.049 for 2–5. It does not guarantee finality. Use ReceiptVerify for exact finalized-native-USDC matching. ChainPulse paid beta is limited.

Contact: businessaf.services@gmail.com. We welcome a free-probe interoperability evaluation and feedback on exception reconciliation. No integration commitment is implied.
