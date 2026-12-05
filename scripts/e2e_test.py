#!/usr/bin/env python3
"""End-to-end API test for the WhatsApp Message & Phone Call Automation System.

Exercises the complete BRD flow against the dev server (port 3000):
  FR-1  payment API key -> auto form + link
  FR-2  3 cards standard, 4th locked -> unlock -> 4th allowed
  FR-3  schedules: date (past) + daily time + category
  FR-4  pending reminder / confirmation / cancellation + appreciation
  FR-5  recording upload + call schedule -> call plays voice, hangs up
  FR-6  monthly report compile + CSV download + WhatsApp/email delivery
"""
import datetime
import http.cookiejar
import json
import os
import sys
import urllib.request
import uuid

import utils.transport
import utils.session
BASE = os.environ.get("BASE_URL", "http://localhost:3000")
PASS = 0
FAIL = 0

jar = http.cookiejar.CookieJar()
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))


def req(method, path, body=None, headers=None, raw=False):
    data = None
    hdrs = {"Content-Type": "application/json"}
    if headers:
        hdrs.update(headers)
    if body is not None:
        data = json.dumps(body).encode() if not raw else body
    r = urllib.request.Request(BASE + path, data=data, headers=hdrs, method=method)
    try:
        resp = opener.open(r)
        content = resp.read()
        status = resp.status
    except urllib.error.HTTPError as e:
        content = e.read()
        status = e.code
    try:
        return status, json.loads(content)
    except Exception:
        return status, content


def check(name, cond, detail=""):
    global PASS, FAIL
    if cond:
        PASS += 1
        print(f"  (pass) {name}")
    else:
        FAIL += 1
        print(f"  (FAIL) {name} {detail}")


email = f"e2e-{uuid.uuid4().hex[:8]}@business.com"

print("== Auth ==")
s, d = req("POST", "/api/auth/signup", {
    "email": email, "password": "Password123!",
    "name": "E2E Owner", "businessName": "E2E Fitness", "timezone": "Asia/Dubai",
})
check("owner signup", s == 200 and d.get("ok"), d)

print("== FR-1: payment form ==")
s, d = req("POST", "/api/form", {"apiKey": "simulated_payment_provider_key_0001"})
check("API key saved -> form auto-created", s == 200 and d.get("form", {}).get("slug"), d)
slug = d["form"]["slug"]
s, d = req("POST", "/api/form", {"apiKey": "short"})
check("invalid API key rejected", s == 400, d)
s, d = req("GET", f"/api/public/{slug}")
check("public form reachable via link", s == 200 and d["form"]["cards"] == [], d)

print("== FR-2: subscription cards ==")
for i in range(1, 4):
    s, d = req("POST", "/api/cards", {"title": f"Plan {i}", "amount": 10 * i, "currency": "USD"})
    check(f"card {i} created", s == 200, d)
s, d = req("POST", "/api/cards", {"title": "Plan 4", "amount": 49, "currency": "USD"})
check("4th card blocked on standard plan (fail closed)", s == 400, d)
s, d = req("POST", "/api/cards/unlock")
check("4th card unlocked after fixed-amount payment", s == 200 and d.get("plan") == "PRO", d)
s, d = req("POST", "/api/cards", {"title": "Plan 4", "amount": 49, "currency": "USD"})
check("4th card now allowed", s == 200, d)
s, d = req("POST", "/api/cards", {"title": "Plan 5", "amount": 99, "currency": "USD"})
check("5th card always rejected", s == 400, d)
s, d = req("GET", f"/api/public/{slug}")
check("all 4 cards visible on the public form", s == 200 and len(d["form"]["cards"]) == 4, d)
card_id = d["form"]["cards"][0]["id"]

print("== Member flow: pending -> reminder (FR-4.1) ==")
s, d = req("POST", f"/api/public/{slug}/submit", {
    "name": "Ahmed Hassan", "email": "ahmed@example.com",
    "phone": "+971501234567", "cardId": card_id,
})
check("member submits form -> checkout link", s == 200 and d.get("checkoutUrl"), d)
ref = d["payment"]["ref"]
s, d = req("POST", f"/api/public/checkout/{ref}/abandon")
check("member abandons checkout (stays pending)", s == 200 and d.get("status") == "PENDING", d)
s, d = req("POST", "/api/cron/tick")
check("tick queues + sends pending reminder", s == 200 and d.get("pendingRemindersQueued", 0) >= 1 and d.get("runsSent", 0) >= 1, d)
s, d = req("GET", "/api/runs")
kinds = [r["kind"] for r in d["runs"]]
check("pending reminder run recorded", "PENDING_REMINDER" in kinds, kinds)
reminder = next(r for r in d["runs"] if r["kind"] == "PENDING_REMINDER")
check("reminder contains payment link", "/f/" in (reminder["content"] or "") and "checkout" in (reminder["content"] or ""), reminder["content"])

print("== Member flow: pay -> confirmation (FR-4.2) ==")
s, d = req("POST", f"/api/public/checkout/{ref}/pay")
check("payment succeeds", s == 200, d)
s, d = req("GET", "/api/members")
member = next((m for m in d["members"] if m["phone"] == "+971501234567"), None)
check("member status CONFIRMED", member and member["status"] == "CONFIRMED", member)
s, d = req("POST", "/api/cron/tick")
s, d = req("GET", "/api/runs")
kinds = [r["kind"] for r in d["runs"]]
check("confirmation message recorded", "CONFIRMATION" in kinds, kinds)

print("== FR-4.3: cancellation + appreciation ==")
s, d = req("GET", "/api/members")
member_id = next(m["id"] for m in d["members"] if m["phone"] == "+971501234567")
s, d = req("POST", f"/api/members/{member_id}/cancel")
check("owner cancels membership", s == 200 and d["member"]["status"] == "CANCELLED", d)
s, d = req("POST", "/api/cron/tick")
s, d = req("GET", "/api/runs")
kinds = [r["kind"] for r in d["runs"]]
check("cancellation message recorded", "CANCELLATION" in kinds, kinds)
check("appreciation (thank-you) message recorded", "APPRECIATION" in kinds, kinds)

print("== Second member (stays active for broadcasts) ==")
s, d = req("POST", f"/api/public/{slug}/submit", {
    "name": "Fatima Noor", "email": "fatima@example.com",
    "phone": "+971507654321", "cardId": card_id,
})
ref2 = d["payment"]["ref"]
s, d = req("POST", f"/api/public/checkout/{ref2}/pay")
check("second member pays and is confirmed", s == 200, d)

print("== FR-3: date + time schedules ==")
s, d = req("POST", "/api/schedules", {"name": "Launch broadcast", "type": "DATE", "channel": "MESSAGE", "date": "2026-11-01", "time": "09:00", "messageTemplate": "Hi {{name}}, big news from {{business}}!"})
check("DATE schedule created", s == 200, d)
s, d = req("POST", "/api/schedules", {"name": "Daily 9am", "type": "TIME", "channel": "MESSAGE", "time": "09:00"})
check("TIME schedule created", s == 200 and d.get("schedule", {}).get("timeOfDay") == "09:00", d)
s, d = req("POST", "/api/schedules", {"name": "Pending custom", "type": "CATEGORY", "channel": "MESSAGE", "category": "PENDING", "messageTemplate": "Dear {{name}}, please complete your {{amount}} {{currency}} payment at {{business}}: {{link}}"})
check("CATEGORY schedule with custom pending message", s == 200, d)
s, d = req("POST", "/api/cron/tick")
check("past DATE schedule dispatched (one-shot)", s == 200 and d.get("broadcastsDispatched", 0) >= 1, d)
s, d = req("GET", "/api/runs")
broadcasts = [r for r in d["runs"] if r["kind"] == "SCHEDULED_BROADCAST"]
check("broadcast run sent to non-cancelled members", len(broadcasts) >= 1 and all(r["status"] in ("SENT", "QUEUED") for r in broadcasts), [r["status"] for r in broadcasts])

print("== FR-5: recording + automated call ==")
# multipart upload
boundary = uuid.uuid4().hex
audio = b"ID3\x03\x00\x00\x00\x00\x00\x00" + b"\x00" * 512  # fake mp3 payload
parts = []
parts.append(f"--{boundary}\r\nContent-Disposition: form-data; name=\"name\"\r\n\r\nWelcome message\r\n".encode())
parts.append(f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"welcome.mp3\"\r\nContent-Type: audio/mpeg\r\n\r\n".encode() + audio + b"\r\n")
parts.append(f"--{boundary}--\r\n".encode())
body = b"".join(parts)
s, d = req("POST", "/api/recordings", body, headers={"Content-Type": f"multipart/form-data; boundary={boundary}"}, raw=True)
check("recording uploaded", s == 200 and d.get("recording"), d if isinstance(d, dict) else d[:200])
recording_id = d["recording"]["id"]
s, d = req("GET", f"/api/recordings/{recording_id}/file")
check("recording file served back", s == 200 and len(d) > 100, s)
s, d = req("POST", "/api/schedules", {"name": "Welcome calls", "type": "DATE", "channel": "CALL", "date": "2026-11-01", "time": "10:00", "recordingId": recording_id})
check("CALL schedule with recorded voice", s == 200 and d.get("schedule", {}).get("recordingId") == recording_id, d)
s, d = req("POST", "/api/cron/tick")
s, d = req("GET", "/api/runs")
calls = [r for r in d["runs"] if r["channel"] == "CALL"]
check("call work item completed", len(calls) >= 1 and calls[0]["status"] == "COMPLETED", [(r["status"], r.get("detail")) for r in calls])
if calls:
    detail = calls[0].get("detail") or ""
    check("call timeline: plays voice then cuts automatically", "playing owner's recorded voice" in detail and "call cut automatically" in detail, detail)

print("== FR-6: monthly data ==")
s, d = req("PATCH", "/api/settings", {"whatsappNumber": "+971501112233"})
check("owner sets WhatsApp number for monthly delivery", s == 200 and d.get("owner", {}).get("whatsappNumber") == "+971501112233", d)
REPORT_MONTH = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m")
s, d = req("POST", "/api/reports/generate", {"month": REPORT_MONTH})
check("monthly report compiled + delivered", s == 200 and d.get("report"), d)
report = d.get("report", {})
check("WhatsApp delivery recorded", report.get("whatsappStatus") in ("SENT", "FAILED"), report.get("whatsappStatus"))
check("email delivery recorded", report.get("emailStatus") in ("SENT", "FAILED"), report.get("emailStatus"))
s, d = req("GET", f"/api/reports/{report['id']}/download")
csv_text = d.decode() if isinstance(d, bytes) else str(d)
check("CSV download works with member + payment data", s == 200 and "Ahmed Hassan" in csv_text and "SUCCEEDED" in csv_text, csv_text[:200])

print("== Security checks ==")
jar2 = http.cookiejar.CookieJar()
opener2 = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar2))
r = urllib.request.Request(BASE + "/api/cards", method="GET")
try:
    resp = opener2.open(r)
    code = resp.status
except urllib.error.HTTPError as e:
    code = e.code
check("APIs require authentication (401 without session)", code == 401, code)

print(f"\n===== E2E RESULT: {PASS} passed, {FAIL} failed =====")
sys.exit(1 if FAIL else 0)
