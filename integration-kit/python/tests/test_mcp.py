"""Connect over stdio using the real MCP Python client."""
import unittest
import sys
import os
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

class MCPTests(unittest.IsolatedAsyncioTestCase):
    async def test_stdio(self):
        params=StdioServerParameters(command=sys.executable,args=["-m","businessaf.mcp_server"],env=dict(os.environ))
        async with stdio_client(params) as (r,w):
            async with ClientSession(r,w) as session:
                await session.initialize()
                tools=await session.list_tools()
                names={t.name for t in tools.tools}
                self.assertEqual(names,{"catalog","receipt_reference","receipt_status","business_demo","business_preflight","chain_head","chain_preview","payment_quote"})
                for tool in tools.tools:
                    self.assertIsNotNone(tool.annotations)
                    self.assertIs(tool.annotations.readOnlyHint, True)
                    self.assertIs(tool.annotations.destructiveHint, False)
                    self.assertIs(tool.annotations.idempotentHint, True)
                    self.assertIs(tool.annotations.openWorldHint, tool.name != "catalog")
                response=await session.call_tool("catalog",{})
                self.assertFalse(response.isError)
                self.assertIn("49000",str(response.content))
