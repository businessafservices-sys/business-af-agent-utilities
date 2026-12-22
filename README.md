# Business AF — Agent Utilities

Pay-per-request HTTP utilities for AI agents, automation services and developers.

- **Live service:** https://business-af-agent-utilities.risskit20.workers.dev/
- **Payment:** x402, USDC on Base (mainnet)
- **Status:** public pilot; independent paid settlement verification is pending.
- **Business contact:** businessaf.services@gmail.com

## ReceiptVerify

Reconcile one to five finalized native USDC transfers on Base against expected payer, recipient, amount and optional event log index. Use this when an automated workflow needs on-chain evidence of a payment rather than trusting a transaction hash alone.

| Endpoint | Method | Advertised price |
| --- | --- | --- |
| `/v1/receipt` | POST | 0.03 USDC per batch |

Request example (historical public on-chain data; not an instruction to transfer funds):

```json
{
  "payments": [{
    "tx_hash": "0x791d72adcb55d50d77970f28a6d60a488e85a82323582fcf4ad97015ed13153f",
    "payer": "0x1601843c5e9bc251a3272907010afa41fa18347e",
    "recipient": "0x8f10b468b06c6fd214b65f87778827f7d113f996",
    "amount_base_units": "1001297861",
    "log_index": 515
  }]
}
```

## Integration workflow

1. Start at the service homepage and inspect the current API documentation and pricing.
2. Send an unpaid request to obtain the HTTP 402 challenge.
3. Inspect the actual payment requirements, network, asset, amount and recipient. Use an x402-compatible client only if the user or agent's configured budget authorizes the payment.
4. Validate returned evidence against your expected transfer; handle pending, unavailable or inconsistent data explicitly.

Do not retry payment blindly. Verify settlement before purchasing again. Never provide private keys or seed phrases to this service. The server is the source of truth for current routes, quotes and limits.

## Feedback

Open an issue for integration questions or email businessaf.services@gmail.com. Please include the endpoint and a redacted response, never wallet secrets or credentials.

This repository contains public integration documentation, not the proprietary server implementation.
