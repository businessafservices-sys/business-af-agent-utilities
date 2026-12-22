# How to reconcile Base USDC payments in an automated workflow

When an invoice is marked paid, the automation should compare the expected payment with actual on-chain evidence. A transaction hash by itself is not proof that the correct amount reached the correct recipient.

Business AF ReceiptVerify is a public pilot for this check: POST /v1/receipt reconciles 1–5 finalized native USDC transfer records on Base against expected payer, recipient, amount and optional transfer log index. Advertised price: 0.03 USDC per batch (0.006 USDC per record at five records), paid using x402. Paid settlement verification is pending.

## Example: reconcile one historical transfer without purchasing

This request uses a historical public blockchain example. It should obtain a payment challenge, not authorize a payment.

```bash
curl -i -X POST 'https://business-af-agent-utilities.risskit20.workers.dev/v1/receipt' \
  -H 'Content-Type: application/json' \
  --data '{"payments":[{"tx_hash":"0x791d72adcb55d50d77970f28a6d60a488e85a82323582fcf4ad97015ed13153f","payer":"0x1601843c5e9bc251a3272907010afa41fa18347e","recipient":"0x8f10b468b06c6fd214b65f87778827f7d113f996","amount_base_units":"1001297861","log_index":515}]}'
```

Use integer base units rather than floating-point amounts. Native Base USDC has six decimals, so $1.00 nominal USDC is 1000000 units.

## Workflow decision

- Match: use verified data as one input to your fulfillment policy.
- Mismatch: hold fulfillment and compare expected and observed values.
- Pending, unavailable or inconclusive: retry the evidence check according to your own budget and rules. Do not treat an inconclusive result as a match.
- Payment challenge: inspect the live quoted amount, chain, USDC contract and payee. Sign only through an authorized x402 client.

## When not to use this API

If all you need is a bare transaction lookup, a block explorer or your own RPC is a useful option. ReceiptVerify is intended to remove reconciliation work when an agent has expected payment fields, especially in batches. It is not a wallet, checkout processor or guarantee of a legitimate transaction.

[Live API](https://business-af-agent-utilities.risskit20.workers.dev/) · [Integration overview](../README.md)
