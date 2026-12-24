"""Free requests ONLY. No signing, no wallet, no settlement."""
import json
from pathlib import Path
from businessaf import Client

body=json.loads(Path(__file__).with_name("receipt.json").read_text())
c=Client(timeout=90)
for service in ("businessaf","chainpulse"):
    print(service,"OpenAPI",c.openapi(service)["info"]["version"])
print("Receipt demo",c.demo("receipt")["mode"])
print("Preflight",c.preflight("receipt",body))
print("Receipt probe",c.receipt_probe()["verified"])
p=c.receipt_probe(two_source=True)
print("Two-source probe",p.get("verified"))
assert p.get("verified") is True, "Two-source probe unavailable; do not purchase"
print("Chain head",c.chain_head())
print("Chain preview",c.chain_preview(body["payments"][0]["tx_hash"]))
for route, data in [("receipt",body),("chain_report",{"hash":body["payments"][0]["tx_hash"]})]:
    print(route, "unsigned quote atomic", c.prepare(route,data).amount_atomic)
