"""Stdio MCP server: no signing, no payment execution tools."""
import json
from mcp.server.fastmcp import FastMCP
from mcp.types import ToolAnnotations
from .client import Client, ROUTES

mcp = FastMCP("Business AF and ChainPulse (no spend)")
client = Client()

# These hints describe behavior, not a guarantee of trust or availability.
# All handlers refrain from signing, paying, or mutating remote records.
LOCAL_READ = ToolAnnotations(readOnlyHint=True, destructiveHint=False, idempotentHint=True, openWorldHint=False)
NETWORK_READ = ToolAnnotations(readOnlyHint=True, destructiveHint=False, idempotentHint=True, openWorldHint=True)

@mcp.tool(annotations=LOCAL_READ)
def catalog() -> dict:
    """Return fixed service prices in USDC atomic units; no purchase."""
    return {k: {"origin": v[0], "path": "/v1/" + v[1], "amount_atomic": v[2]} for k, v in ROUTES.items()}

@mcp.tool(annotations=NETWORK_READ)
def receipt_reference(two_source: bool = True) -> dict:
    """Free public historical receipt probe, not a customer payment."""
    return client.receipt_probe(two_source)

@mcp.tool(annotations=NETWORK_READ)
def receipt_status() -> dict:
    """Free provider health/status."""
    return client.receipt_status()

@mcp.tool(annotations=NETWORK_READ)
def business_demo(route: str) -> dict:
    """Free synthetic Business AF example (not live evidence)."""
    return client.demo(route)

@mcp.tool(annotations=NETWORK_READ)
def business_preflight(route: str, body: dict) -> dict:
    """Free input validation; use public/synthetic data, not secrets."""
    return client.preflight(route, body)

@mcp.tool(annotations=NETWORK_READ)
def chain_head() -> dict:
    """Free observed Base chain head."""
    return client.chain_head()

@mcp.tool(annotations=NETWORK_READ)
def chain_preview(tx_hash: str) -> dict:
    """Free mined Base transaction preview; no finality guarantee."""
    return client.chain_preview(tx_hash)

@mcp.tool(annotations=NETWORK_READ)
def payment_quote(route: str, body: dict) -> dict:
    """Unsigned x402 quote only. Cannot pay or sign, even if requested."""
    # A new client avoids accumulating prepared quote handles in a long-lived server.
    quote = Client().prepare(route, body)
    return {"route": route, "amount_atomic": quote.amount_atomic, "offer": quote.offer, "payment_executed": False}

def main():
    mcp.run(transport="stdio")

if __name__ == "__main__":
    main()
