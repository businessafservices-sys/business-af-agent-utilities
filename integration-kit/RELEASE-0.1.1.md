# v0.1.1 release candidate — December 28, 2026

This source version replaces the obsolete quoted amounts pinned by v0.1.0. All ten API prices (USDC per call): receipt 0.02, invoice 0.02, invoice_batch 0.05, clean 0.02, schema 0.01, file 0.05, math 0.02, data 0.02, chain_report 0.015, chain_batch 0.049. The live quote remains authoritative. Any unexpected offer, even a cheaper amount, fails closed; do not bypass this check.

15 JavaScript and 8 Python/MCP tests passed locally including all ten current quote pins, rejection of five stale prices, cap/signer checks and mock no-retry tests. Local npm pack dry run and offline Python wheel build passed. No live paid calls made; prior pilot tests are not new-price validation or customer sales.

Source version 0.1.1 is not a claim of release to any registry. Publish PyPI using the existing trusted workflow on main; after validating the public version and ownership marker, publish MCP via the existing OIDC workflow. npm must be published by the authenticated maintainer under beta, not latest. Independently verify installations and public versions before updating registry badges and documentation.
