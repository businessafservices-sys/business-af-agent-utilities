"""No keys, automatic payments, redirects or retries."""
import base64
import json
import re
import urllib.request
import urllib.error
from dataclasses import dataclass
from threading import Lock
from types import MappingProxyType

BA = "https://business-af-agent-utilities.risskit20.workers.dev"
CP = "https://chainpulse-intelligence.risskit20.workers.dev"
ASSET = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913"
PAYEE = "0x887162005b9f141d3c885bd86fdecd31a90e00ec"
ROUTES = MappingProxyType({
    "receipt": (BA, "receipt", 30000), "invoice": (BA, "invoice", 30000),
    "invoice_batch": (BA, "batch", 100000), "clean": (BA, "clean", 20000),
    "schema": (BA, "schema", 10000), "file": (BA, "file", 50000),
    "math": (BA, "math", 20000), "data": (BA, "data", 20000),
    "chain_report": (CP, "report", 20000), "chain_batch": (CP, "batch", 75000),
})
HASH = re.compile(r"0x[0-9a-fA-F]{64}\Z")
LIMIT = 2_000_000

class PaymentUncertain(RuntimeError):
    """Do not sign again; reconcile payment and service outcome out of band."""

class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **kw):
        return None

def _transport(method, url, data, headers, timeout):
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        response = urllib.request.build_opener(_NoRedirect()).open(req, timeout=timeout)
    except urllib.error.HTTPError as e:
        response = e
    with response:
        raw = response.read(LIMIT + 1)
        if len(raw) > LIMIT:
            raise ValueError("Response too large")
        return response.code, {k.lower(): v for k, v in response.headers.items()}, json.loads(raw)

def _decode(value):
    if not isinstance(value, str) or len(value) > 500_000:
        raise ValueError("Missing or oversized x402 header")
    result = json.loads(base64.b64decode(value, validate=True))
    if not isinstance(result, dict):
        raise ValueError("Invalid payment header")
    return result

def _body(value):
    if not isinstance(value, dict):
        raise ValueError("Expected a JSON object")
    result = json.dumps(value, allow_nan=False, separators=(",", ":")).encode()
    if len(result) > LIMIT:
        raise ValueError("Request too large")
    return result

def _url(route):
    origin, path, _ = ROUTES[route]
    return origin + "/v1/" + path

def _validate(offer, route):
    url, amount = _url(route), ROUTES[route][2]
    if offer.get("x402Version") != 2 or offer.get("resource", {}).get("url") != url:
        raise ValueError("Unexpected x402 version or resource")
    accepts = offer.get("accepts")
    if not isinstance(accepts, list) or len(accepts) != 1:
        raise ValueError("Expected one payment offer")
    a = accepts[0]
    if (a.get("scheme"), a.get("network"), str(a.get("amount")), str(a.get("asset","")).lower(), str(a.get("payTo","")).lower()) != (
        "exact", "eip155:8453", str(amount), ASSET, PAYEE):
        raise ValueError("Payment offer differs from pinned terms")
    return a

@dataclass(frozen=True, eq=False)
class Quote:
    route: str
    request_body: bytes
    raw_offer: str
    amount_atomic: int

    @property
    def offer(self):
        return _decode(self.raw_offer)

class Client:
    def __init__(self, timeout=60, transport=None):
        self.timeout = timeout
        self._transport = transport or _transport
        self._prepared = set()
        self._used_authorizations = set()
        self._lock = Lock()

    def _call(self, method, url, data=None, payment=None):
        headers = {"Accept": "application/json", "User-Agent": "BusinessAF-Agent-SDK/0.1.0 (Python)"}
        if data is not None:
            headers["Content-Type"] = "application/json"
        if payment is not None:
            headers["PAYMENT-SIGNATURE"] = payment
        return self._transport(method, url, data, headers, self.timeout)

    def _free(self, method, url, data=None):
        status, _, result = self._call(method, url, data)
        if not 200 <= status < 300:
            raise RuntimeError(f"Free request HTTP {status}: {result}")
        return result

    def openapi(self, service="businessaf"):
        if service not in ("businessaf", "chainpulse"):
            raise ValueError("Unknown service")
        return self._free("GET", (BA if service == "businessaf" else CP) + "/openapi.json")

    def demo(self, route):
        origin, path, _ = ROUTES[route]
        if origin != BA:
            raise ValueError("Demo applies to Business AF")
        return self._free("GET", origin + "/demo/" + path)

    def preflight(self, route, body):
        origin, path, _ = ROUTES[route]
        if origin != BA:
            raise ValueError("Preflight applies to Business AF")
        return self._free("POST", origin + "/preflight/" + path, _body(body))

    def receipt_probe(self, two_source=False):
        return self._free("GET", BA + ("/receipt/two-source-probe" if two_source else "/receipt/probe"))

    def receipt_status(self):
        return self._free("GET", BA + "/receipt/status")

    def chain_head(self):
        return self._free("GET", CP + "/v1/head")

    def chain_preview(self, tx_hash):
        if not HASH.fullmatch(tx_hash):
            raise ValueError("Invalid hash")
        return self._free("GET", CP + "/v1/preview/" + tx_hash)

    def prepare(self, route, body):
        data = _body(body)
        status, headers, _ = self._call("POST", _url(route), data)
        if status != 402:
            raise RuntimeError(f"Expected unsigned HTTP 402, got {status}")
        raw = headers.get("payment-required")
        _validate(_decode(raw), route)
        quote = Quote(route, data, raw, ROUTES[route][2])
        with self._lock:
            self._prepared.add(quote)
        return quote

    def submit(self, quote, signed_payment, *, authorize=False, max_atomic=0):
        if authorize is not True or type(max_atomic) is not int or max_atomic < quote.amount_atomic:
            raise PermissionError("Explicit authorization and sufficient integer USDC cap required")
        offer = quote.offer
        accepted = _validate(offer, quote.route)
        signed = _decode(signed_payment)
        if (signed.get("x402Version") != 2 or signed.get("accepted") != accepted
                or signed.get("resource", {}).get("url") != _url(quote.route)
                or not isinstance(signed.get("payload"), dict)):
            raise ValueError("Signed payment does not match prepared terms")
        auth = signed["payload"].get("authorization", {})
        payer, nonce = str(auth.get("from", "")).lower(), str(auth.get("nonce", "")).lower()
        if (str(auth.get("to", "")).lower() != PAYEE or str(auth.get("value")) != str(quote.amount_atomic)
                or not re.fullmatch(r"0x[0-9a-f]{40}", payer) or not HASH.fullmatch(nonce)):
            raise ValueError("EIP-3009 authorization differs from pinned amount or recipient")
        with self._lock:
            if (payer, nonce) in self._used_authorizations:
                raise ValueError("Authorization already submitted by this client")
            if quote not in self._prepared:
                raise ValueError("Quote was not prepared by this client or was already submitted")
            self._prepared.remove(quote)
            self._used_authorizations.add((payer, nonce))
        try:
            status, headers, result = self._call("POST", _url(quote.route), quote.request_body, signed_payment)
            receipt = _decode(headers.get("payment-response"))
            if not 200 <= status < 300 or receipt.get("success") is not True or not HASH.fullmatch(receipt.get("transaction", "")) or receipt.get("network") != "eip155:8453":
                raise ValueError("Settlement or fulfillment not confirmed")
            return {"result": result, "payment": receipt}
        except Exception as exc:
            raise PaymentUncertain("Do not retry or sign again; reconcile the original authorization and on-chain payment.") from exc
