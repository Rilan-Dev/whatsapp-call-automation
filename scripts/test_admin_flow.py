#!/usr/bin/env python3
"""End-to-end API test: platform admin flow + WhatsApp config flow.

Run: python3 scripts/test_admin_flow.py [base_url]
"""
import json
import sys
import urllib.request
import os
import http.cookiejar

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3000"
ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL", "admin@callflow.app")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "CallFlowAdmin#2025")

jar = http.cookiejar.CookieJar()
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))

PASS = 0
FAIL = 0


def call(method, path, body=None, expect=200, label=""):
    global PASS, FAIL
    req = urllib.request.Request(BASE + path, method=method)
    data = None
    if body is not None:
        data = json.dumps(body).encode()
        req.add_header("Content-Type", "application/json")
    try:
        with opener.open(req, data=data) as res:
            status, payload = res.status, json.loads(res.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        status, payload = e.code, json.loads(e.read().decode() or "{}")
    ok = status == expect
    if ok:
        PASS += 1
        print(f"  (pass) [{status}] {label or path}")
    else:
        FAIL += 1
        print(f"  (FAIL) [{status} != {expect}] {label or path}: {json.dumps(payload)[:200]}")
    return payload


import random
tenant_email = f"admin-e2e-{random.randint(100000, 999999)}@business.com"
TENANT_PW = "Password123!"
print("== 0. Journey tenant setup ==")
call("POST", "/api/auth/signup", {"email": tenant_email, "password": TENANT_PW, "name": "Journey Tenant", "businessName": "Journey Trading Co", "timezone": "Asia/Dubai"}, 200, "tenant signup")
call("POST", "/api/auth/login", {"email": tenant_email, "password": TENANT_PW}, 200, "tenant login")

print("== 1. Admin auth ==")
call("POST", "/api/admin/auth/login", {"email": ADMIN_EMAIL, "password": "wrong"}, 400, "wrong admin password rejected")
call("POST", "/api/admin/auth/login", {"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, 200, "admin login")

print("== 2. Admin data APIs ==")
stats = call("GET", "/api/admin/stats", label="stats")
tenants = call("GET", "/api/admin/tenants", label="tenants list")
subs = call("GET", "/api/admin/subscriptions", label="subscriptions list")
call("GET", "/api/admin/payments", label="payments ledger")
call("GET", "/api/admin/audit", label="audit log")

assert stats["totals"]["tenants"] == len(tenants["tenants"]), "stats/tenants mismatch"
assert len(subs["subscriptions"]) >= 1, "expected backfilled subscriptions"

target = next(t for t in tenants["tenants"] if t["email"] == tenant_email)
tid = target["id"]
print(f"     target tenant: {target['businessName']} ({tid}), sub={target['subscription']['status']}")

print("== 3. Tenant detail ==")
detail = call("GET", f"/api/admin/tenants/{tid}", label="tenant detail")
assert detail["tenant"]["subscription"]["status"] == "TRIAL", "fresh tenant should be on TRIAL"

print("== 4. Subscription create/renew + payment record ==")
ref = f"TEST-REF-{random.randint(100000, 999999)}"  # unique per run (refs are unique in the ledger)
call("POST", f"/api/admin/tenants/{tid}/subscription",
     {"plan": "PRO", "billingPeriod": "YEARLY", "amount": 250, "currency": "USD", "recordPayment": True, "paymentMethod": "BANK_TRANSFER", "ref": ref},
     200, "create PRO yearly sub + record payment")
detail = call("GET", f"/api/admin/tenants/{tid}", label="tenant after renew")
sub = detail["tenant"]["subscription"]
assert sub["plan"] == "PRO" and sub["status"] == "ACTIVE", "sub should now be PRO ACTIVE"
assert sub["expiresAt"] > "2027", "yearly renewal should extend well into 2027+"
assert any(p["ref"] == ref for p in detail["tenant"]["payments"]), "payment recorded"
ledger = call("GET", "/api/admin/payments", label="ledger after record")
assert any(p.get("ref") == ref for p in ledger["payments"]), "payment in ledger"

print("== 5. Manual expiry reminder ==")
rem = call("POST", f"/api/admin/tenants/{tid}/remind", {}, 200, "send reminder now")
print(f"     whatsapp leg: {rem.get('result', {}).get('whatsapp', {}).get('detail', 'n/a')[:80]}")

print("== 6. Suspend / login block / unsuspend ==")
call("POST", f"/api/admin/tenants/{tid}/suspend", {"suspended": True}, 200, "suspend tenant")
call("POST", "/api/auth/login", {"email": tenant_email, "password": TENANT_PW}, 403, "tenant login blocked while suspended")
call("POST", f"/api/admin/tenants/{tid}/suspend", {"suspended": False}, 200, "un-suspend tenant")
call("POST", "/api/auth/login", {"email": tenant_email, "password": TENANT_PW}, 200, "tenant login restored")

print("== 7. Password reset by admin ==")
call("POST", f"/api/admin/tenants/{tid}/password", {"password": "TempPass#9x"}, 200, "admin resets tenant password")
call("POST", "/api/auth/login", {"email": tenant_email, "password": TENANT_PW}, 400, "old password rejected")
call("POST", "/api/auth/login", {"email": tenant_email, "password": "TempPass#9x"}, 200, "new password works")
call("POST", f"/api/admin/tenants/{tid}/password", {"password": TENANT_PW}, 200, "restore original password")

print("== 8. Subscription cancel / reactivate (engine enforcement) ==")
sub_id = sub["id"]
call("PATCH", f"/api/admin/subscriptions/{sub_id}", {"status": "CANCELLED"}, 200, "cancel subscription")
call("POST", "/api/cron/tick", {}, 200, "tick with cancelled tenant")
call("PATCH", f"/api/admin/subscriptions/{sub_id}", {"status": "ACTIVE"}, 200, "reactivate subscription")

print("== 9. Signup -> trial subscription ==")
email = f"saas-e2e-{random.randint(100000, 999999)}@business.com"
call("POST", "/api/auth/signup", {"email": email, "password": "Password123!", "name": "SaaS Test", "businessName": "SaaS Trial Co", "timezone": "Asia/Dubai"}, 200, "new signup")
new_tenants = call("GET", "/api/admin/tenants", label="tenants after signup")
new_t = next(t for t in new_tenants["tenants"] if t["email"] == email)
assert new_t["subscription"] and new_t["subscription"]["status"] == "TRIAL", "signup should create TRIAL sub"
assert 13 <= new_t["subscription"]["daysLeft"] <= 14, "trial should be ~14 days"

print("== 10. Tenant WhatsApp Cloud API config ==")
call("GET", "/api/settings/whatsapp", None, 200, "wa status (unconfigured)")
# Fail-closed save: an unverified pair (bad token) is rejected with the
# Meta verify error, and nothing is persisted.
t = call("PUT", "/api/settings/whatsapp", {"phoneNumberId": "123456789012345", "wabaId": "987654321", "accessToken": "EAAG_fake_token_for_validation_test_1234567890"}, 400, "save with bad token rejected")
assert "Meta" in str(t.get("error", "")), f"verify error surfaced, got: {t}"
# WABA ID must be numeric (emails are rejected)
t = call("PUT", "/api/settings/whatsapp", {"phoneNumberId": "123456789012345", "wabaId": "someone@example.com", "accessToken": "EAAG_fake_token_for_validation_test_1234567890"}, 400, "save with email WABA ID rejected")
assert "numeric" in str(t.get("error", "")), f"numeric-WABA validation, got: {t}"
t = call("GET", "/api/settings/whatsapp", None, 200, "wa status (still unconfigured - nothing saved)")
assert not t.get("configured"), f"rejected save must not persist, got: {t}"
t = call("POST", "/api/settings/whatsapp/test", {"to": "+971501234567"}, 200, "test message via simulation")
assert t.get("simulated") is True, "without a saved config should be simulation"
call("DELETE", "/api/settings/whatsapp", None, 200, "disconnect wa config (idempotent)")

print("== 11. Admin logout ==")
call("POST", "/api/admin/auth/logout", None, 200, "admin logout")
call("GET", "/api/admin/tenants", None, 401, "admin APIs blocked after logout")

print(f"\nRESULT: {PASS} passed, {FAIL} failed")
sys.exit(1 if FAIL else 0)
