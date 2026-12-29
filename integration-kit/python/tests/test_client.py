import base64
import json
import unittest
from businessaf.client import Client, ROUTES, ASSET, PAYEE, PaymentUncertain

def encode(x):
    return base64.b64encode(json.dumps(x).encode()).decode()

class Tests(unittest.TestCase):
    def setUp(self):
        self.calls = []
        self.bad = False
        self.uncertain = False
        self.offer = {"x402Version":2,"resource":{"url":ROUTES["receipt"][0]+"/v1/receipt"},"accepts":[{"scheme":"exact","network":"eip155:8453","amount":"20000","asset":ASSET,"payTo":PAYEE}]}
        self.client = Client(transport=self.transport)
    def transport(self, method,url,data,headers,timeout):
        self.calls.append((method,url,data,headers))
        if "PAYMENT-SIGNATURE" in headers:
            if self.uncertain: raise TimeoutError()
            return 200, {"payment-response":encode({"success":True,"transaction":"0x"+"a"*64,"network":"eip155:8453"})}, {"result":{"passed":True}}
        return 402, {"payment-required":encode(self.offer)}, {}
    def signed(self):
        return encode({"x402Version":2,"resource":self.offer["resource"],"accepted":self.offer["accepts"][0],"payload":{"signature":"test-only","authorization":{"from":"0x"+"1"*40,"to":PAYEE,"value":"20000","nonce":"0x"+"2"*64}}})
    def test_quote_no_payment_and_cap(self):
        q=self.client.prepare("receipt",{"payments":[]})
        self.assertNotIn("PAYMENT-SIGNATURE",self.calls[0][3])
        with self.assertRaises(PermissionError): self.client.submit(q,self.signed())
        with self.assertRaises(PermissionError): self.client.submit(q,self.signed(),authorize=True,max_atomic=19999)
        self.assertEqual(len(self.calls),1)
    def test_mismatched_offer(self):
        for field,bad in [("amount","30001"),("network","eip155:1"),("payTo","0x"+"0"*40),("asset","0x"+"1"*40)]:
            with self.subTest(field=field):
                old=self.offer["accepts"][0][field];self.offer["accepts"][0][field]=bad
                with self.assertRaises(ValueError):self.client.prepare("receipt",{})
                self.offer["accepts"][0][field]=old
    def test_body_snapshot_and_replay(self):
        data={"payments":[1]};q=self.client.prepare("receipt",data);data["payments"].append(2)
        out=self.client.submit(q,self.signed(),authorize=True,max_atomic=20000)
        self.assertTrue(out["payment"]["success"])
        self.assertEqual(json.loads(self.calls[-1][2]),{"payments":[1]})
        with self.assertRaises(ValueError):self.client.submit(q,self.signed(),authorize=True,max_atomic=20000)
        self.assertEqual(len(self.calls),2)
    def test_uncertain_never_retries(self):
        q=self.client.prepare("receipt",{});self.uncertain=True
        with self.assertRaises(PaymentUncertain):self.client.submit(q,self.signed(),authorize=True,max_atomic=20000)
        with self.assertRaises(ValueError):self.client.submit(q,self.signed(),authorize=True,max_atomic=20000)
        self.assertEqual(len(self.calls),2)
    def test_signed_mismatch(self):
        q=self.client.prepare("receipt",{});self.offer["accepts"][0]["amount"]="1"
        with self.assertRaises(ValueError):self.client.submit(q,self.signed(),authorize=True,max_atomic=20000)
        self.assertEqual(len(self.calls),1)
    def test_unknown_route(self):
        with self.assertRaises(KeyError):self.client.prepare("https://evil.invalid",{})
        self.assertEqual(self.calls,[])

    def test_all_revised_pins_and_stale_prices(self):
        expected = {"receipt":20000,"invoice":20000,"invoice_batch":50000,"clean":20000,"schema":10000,"file":50000,"math":20000,"data":20000,"chain_report":15000,"chain_batch":49000}
        stale = {"receipt":30000,"invoice":30000,"invoice_batch":100000,"chain_report":20000,"chain_batch":75000}
        self.assertEqual(set(ROUTES),set(expected))
        for route, price in expected.items():
            with self.subTest(route=route):
                origin,path,_ = ROUTES[route]
                self.offer["resource"]["url"] = origin+"/v1/"+path
                self.offer["accepts"][0]["amount"] = str(price)
                self.assertEqual(self.client.prepare(route,{}).amount_atomic,price)
                self.assertNotIn("PAYMENT-SIGNATURE",self.calls[-1][3])
                if route in stale:
                    self.offer["accepts"][0]["amount"] = str(stale[route])
                    with self.assertRaises(ValueError): self.client.prepare(route,{})
