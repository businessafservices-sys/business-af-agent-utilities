# Recurring financial verification — direct pay-per-use

ReceiptVerify AF reconciles up to five distinct finalized Base native-USDC transfers against your application's independently recorded expectations. No account or subscription is required to make an authorized x402 purchase. We don't hold funds or sign payments. A successful match is not proof of identity, fulfillment, invoice linkage, or a compliance determination.

## Monthly workload examples (not minimums or prepaid plans)

| Expected receipts per month | Full 5-receipt calls | Estimated total USDC |
|---:|---:|---:|
| 1,000 | 200 | 4.00 |
| 10,000 | 2,000 | 40.00 |
| 100,000 | 20,000 | 400.00 |

Each ReceiptVerify request costs 0.02 USDC, or 0.004 per transfer when five are supplied. A single-invoice check costs 0.02; 4–25 invoices cost 0.05 per batch (as low as 0.002 per invoice). At full utilization, 1,000 invoice checks cost 2 USDC. Prices are estimates for distinct valid records without retries, network fees, discounts or SLA. Check the exact live challenge. High volumes need a capacity and reliability evaluation; listed examples do not reserve capacity. ChainPulse has a separate 100-new-authorization/day and 700/month beta limit.

## Integrate without waiting for a quote

1. Check [free reference](https://business-af-agent-utilities.risskit20.workers.dev/receipt/probe), [two-source reference](https://business-af-agent-utilities.risskit20.workers.dev/receipt/two-source-probe) and [OpenAPI](https://business-af-agent-utilities.risskit20.workers.dev/openapi.json).
2. Run the [offline merchant reconciliation planner](../integration-kit/examples/merchant-reconciliation.md) and [workload readiness planner](../integration-kit/README.md#workflow-readiness-and-exact-cost-planning-new-no-spend) with synthetic/independently recorded data and your own authorized budget. Use the current GitHub source; published SDK v0.1.0 pins former prices.
3. Set a durable daily/monthly application spend cap and verify the live quote before each separate payment authorization. The external x402 client handles signing under explicit customer policy; the SDK and MCP server cannot sign or auto-spend. Do not sign a replacement while a payment is uncertain. Keep completed receipt and deduplication records before posting.

## Larger workloads

For teams planning repeat verification, email businessaf.services@gmail.com with approximate monthly volume, reconciliation workflow and required reliability/latency. We can scope a no-spend evaluation and discuss a prepaid or monthly commercial plan if there is demonstrated demand. There is no prepaid balance, auto-renewal or monthly subscription checkout currently offered; direct x402 remains the self-service purchase path. No contract, pricing guarantee or minimum commitment is made by this page.
