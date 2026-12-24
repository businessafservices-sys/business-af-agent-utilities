# 402flow integration evaluation — prepared for Scott Ellis

**Objective:** verify whether an external autonomous payment workflow can reconcile actual finalized Base native-USDC transfer logs independently of its own payment orchestration. ReceiptVerify is an auxiliary evidence service, not a custodian, signer, facilitator, identity verifier or substitute for the platform's ledger.

## January 5 evaluation: no mainnet payments from this guide
- Use 402flow's independently supplied testnet SDK and testnet-only wallet for its separate checkout evaluation. Testnet balances and transaction IDs cannot be verified by our mainnet ReceiptVerify API.
- Use the public historical fixture in receipt.json with our free live reference and preflight tools; use synthetic examples for integration wiring.
- Install the Python or JS SDK; run smoke tests without wallet access.
- Inspect the exact unsigned x402 offer for ReceiptVerify (30,000 atomic USDC), and optional two-source evidence mode. Agent frameworks can use the no-spend MCP server to discover tools and quote.
- Simulate mismatch, unavailable provider, duplicate ledger key, ambiguous payment and retry behavior locally. Confirm no replacement authorization is issued.
- Separate any future real merchant settlement evaluation from testnet; require mutual scope, explicit payer approval and budget first. No financial or commercial commitment.

## Acceptance criteria
- Expected payer, payee, amount, token and log index match finalized transfer evidence; errors do not silently mark a payment reconciled.
- Persist deduplication key and evidence; contradictory/error outcomes remain unresolved.
- No funds move in the SDK smoke and MCP test; owner-funded historical settlements remain marked as tests.
- Evaluate actual latency and RPC availability, not a claimed SLA. Two-source agreement is not independent validator proof.
- Agree next steps only after review; no implied endorsement, partnership or signed agreement.

## Integration resources
- https://business-af-agent-utilities.risskit20.workers.dev/openapi.json
- https://chainpulse-intelligence.risskit20.workers.dev/openapi.json
- https://github.com/businessafservices-sys/business-af-agent-utilities/blob/main/docs/receiptverify-integration-and-evidence.md
- Contact: businessaf.services@gmail.com
