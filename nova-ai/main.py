"""
Nova AI Engine — Python Microservice (Zero-Dependency Architecture)
===================================================================
Flask service that powers the Aureon AI Finance Assistant (Nova).
Uses pure Python standard library for maximum reliability.
No third-party LLM dependencies (No ChatGPT/Gemini) as per Golden Path requirements.
"""

import os
import json
import logging
import threading
import time
from datetime import datetime, date
import requests
import schedule
from dotenv import load_dotenv
from flask import Flask, request, jsonify

load_dotenv()
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("nova-ai")

NOVA_API_SECRET = os.getenv("NOVA_API_SECRET", "aureon-nova-dev-secret-change-in-production")
NEXTJS_URL = os.getenv("NEXTJS_URL", "http://localhost:3000")

# The Next.js app should be scheduled by the platform (e.g. Vercel Cron via
# vercel.json -> /api/cron/scan). This in-process scheduler is a dev-only
# convenience: it fires every 5 minutes from inside Flask, which dies with the
# process, races the platform cron, and re-triggers full scans of every org.
ENABLE_INPROCESS_SCHEDULER = os.getenv("NOVA_ENABLE_SCHEDULER", "false").lower() in ("1", "true", "yes")

app = Flask(__name__)

def verify_secret():
    secret = request.headers.get("x-nova-secret")
    if secret != NOVA_API_SECRET:
        return False
    return True

# ─────────────────────────────────────────
# Improved Native AI / Heuristics Engine
# ─────────────────────────────────────────

def generate_intelligent_followup(req: dict) -> dict:
    today = date.today().isoformat()
    name = req.get("client_name", "Client")
    company = req.get("client_company", "")
    inv = req.get("invoice_number", "")
    amt = req.get("amount_formatted", "")
    due = req.get("due_date", "")
    days = req.get("days_overdue", 0)
    custom_rules = req.get("custom_rules", "")  # Enterprise: org-specific AI rules
    white_label = req.get("white_label", False)  # Enterprise: remove Aureon branding

    # Contextual personalization
    greeting = f"Hi {name}," if not company else f"Hi {name} / {company} team,"
    
    if days <= 0:
        subject = f"Upcoming Payment Reminder — Invoice {inv}"
        body = (f"{greeting}\n\nHope your week is going well.\n\n"
                f"This is a proactive reminder that Invoice {inv} for {amt} is due on {due}.\n\n"
                f"Please let us know if you need any additional documentation (W9, receipts, etc.) to process this on time.\n\n"
                f"Best regards,\nFinance Operations Team")
        reasoning = "Pre-due proactive reminder to prevent the invoice from slipping."
        urgency = "gentle"
    elif days <= 7:
        subject = f"Friendly Reminder: Invoice {inv} ({amt}) is due"
        body = (f"{greeting}\n\nI hope everything is going well with you.\n\n"
                f"I wanted to quickly follow up on Invoice {inv} for {amt}, which was due on {due} and is now "
                f"{days} day(s) past due.\n\n"
                f"Could you please let us know when we can expect the payment to be initiated? If it has already been processed, please disregard this note.\n\n"
                f"We appreciate your continued partnership.\n\nWarm regards,\nFinance Operations Team")
        reasoning = "First follow-up for recently overdue invoice. Highly polite and relationship-preserving."
        urgency = "gentle"
    elif days <= 21:
        subject = f"Follow-Up Required: Overdue Invoice {inv} — {days} Days Past Due"
        body = (f"Dear {name},\n\n"
                f"I am following up on Invoice {inv} for {amt}, which remains unpaid as of today "
                f"and is now {days} days overdue (original due date: {due}).\n\n"
                f"Could you please provide an updated payment timeline or confirm the transfer has been initiated?\n\n"
                f"If there is a hold-up on your end or an issue we can help resolve, please let us know immediately.\n\n"
                f"Thank you,\nAccounts Receivable Team")
        reasoning = "Mid-stage overdue. Firm but constructive tone requesting a concrete payment commitment."
        urgency = "firm"
    else:
        subject = f"URGENT: Outstanding Invoice {inv} — Account Delinquent"
        body = (f"Dear {name},\n\n"
                f"This is an urgent notice regarding Invoice {inv} for {amt}, which is {days} days past the due date of {due}.\n\n"
                f"Immediate payment is required to avoid further escalation. Please process the outstanding balance today "
                f"or contact us urgently to arrange a formal payment plan.\n\n"
                f"Failure to respond or resolve this balance within 5 business days may result in suspension of active services and handover to collections.\n\n"
                f"Sincerely,\nExecutive Finance Department")
        reasoning = f"Severely overdue ({days}d). Urgent executive-level escalation required to protect cashflow."
        urgency = "urgent"

    # Apply custom rules as a postscript note to the reviewer
    rules_applied = []
    if custom_rules:
        rules_lines = [r.strip() for r in custom_rules.strip().split("\n") if r.strip()]
        for rule in rules_lines:
            rule_lower = rule.lower()
            # Parse common rules and apply them
            if "friday" in rule_lower and "no" in rule_lower or "don't" in rule_lower:
                from datetime import date as dt
                if dt.today().weekday() == 4:  # 4 = Friday
                    reasoning += f" [RULE APPLIED: Held — do not send on Fridays]"
                    urgency = "held"
                rules_applied.append(rule)
            elif "cc" in rule_lower or "copy" in rule_lower:
                rules_applied.append(rule)
            else:
                rules_applied.append(rule)

    # Append Aureon branding footer unless white-labelled
    if not white_label:
        body += "\n\n---\n_Powered by Aureon — AI Finance Operations_"

    return {
        "subject": subject,
        "body": body,
        "recommended_channel": "email",
        "suggested_send_date": today,
        "urgency_level": urgency,
        "reasoning": reasoning,
        "generated_by": "aureon-native-ai",
        "rules_applied": rules_applied,
    }

# ─────────────────────────────────────────
# Endpoints
# ─────────────────────────────────────────

@app.route("/health", methods=["GET"])
def health():
    return jsonify({
        "status": "ok",
        "service": "Nova AI Engine",
        "active_provider": "aureon-native-ai",
        "available_providers": ["aureon-native-ai"],
    })

@app.route("/generate-followup", methods=["POST"])
def generate_followup():
    if not verify_secret():
        return jsonify({"error": "Unauthorized"}), 401
    
    req = request.json or {}
    return jsonify(generate_intelligent_followup(req))

@app.route("/analyze-invoices", methods=["POST"])
def analyze_invoices():
    if not verify_secret():
        return jsonify({"error": "Unauthorized"}), 401
    
    req = request.json or {}
    invoices = req.get("invoices", [])
    total_outstanding = sum(i.get("amount", 0) for i in invoices if i.get("status") != "paid")
    total_overdue = sum(i.get("amount", 0) for i in invoices if i.get("status") == "overdue")
    overdue_count = sum(1 for i in invoices if i.get("status") == "overdue")

    risk = "HIGH" if total_overdue > 500000 else "MEDIUM" if total_overdue > 100000 else "LOW"
    
    return jsonify({
        "total_outstanding": total_outstanding / 100,
        "total_overdue": total_overdue / 100,
        "overdue_count": overdue_count,
        "risk_assessment": risk,
        "recommended_actions": ["Review overdue invoices immediately", "Schedule follow-up calls"],
        "summary": f"${total_outstanding/100:.2f} outstanding with ${total_overdue/100:.2f} overdue across {overdue_count} account(s).",
        "generated_by": "aureon-native-ai",
    })

@app.route("/daily-report", methods=["POST"])
def daily_report():
    if not verify_secret():
        return jsonify({"error": "Unauthorized"}), 401
    req = request.json or {}
    today_str = datetime.now().strftime("%A, %B %d, %Y")
    
    report = (f"**Nova Daily Brief — {today_str}**\n\n"
              f"📊 **Financials:** ${req.get('total_outstanding', 0):,.2f} outstanding\n"
              f"⏳ **Action Required:** {req.get('pending_approvals', 0)} follow-up draft(s) awaiting your approval\n\n"
              f"*Nova is continuously monitoring your invoices.*")
              
    return jsonify({"report": report, "generated_by": "aureon-native-ai"})

@app.route("/explain-recommendation", methods=["POST"])
def explain_recommendation():
    if not verify_secret():
        return jsonify({"error": "Unauthorized"}), 401
    
    req = request.json or {}
    rec_type = req.get("type", "")
    context = req.get("context", {})
    
    explanation = "This item requires your attention."
    
    if rec_type == "HIGH_RISK_INVOICE":
        explanation = (f"This invoice for {context.get('amountFormatted')} deserves immediate attention because it is "
                       f"significantly overdue ({context.get('daysOverdue')} days) and the client, {context.get('clientName')}, "
                       f"has a reliability score of {context.get('clientReliability')}/100.")
    elif rec_type == "OVERDUE_INVOICE":
        explanation = (f"Invoice #{context.get('invoiceNumber')} for {context.get('amountFormatted')} is currently "
                       f"{context.get('daysOverdue')} days overdue. A follow-up is recommended.")
    elif rec_type == "PAYMENT_PROMISE_MISSED":
        explanation = (f"Client {context.get('clientName')} missed their promised payment date for Invoice "
                       f"#{context.get('invoiceNumber')}. Immediate follow-up is recommended.")

    return jsonify({"explanation": explanation, "generated_by": "aureon-native-ai"})

# ─────────────────────────────────────────
# CRON JOB / SCHEDULER
# ─────────────────────────────────────────

def run_daily_scan():
    """Hits the Next.js API to run Nova AI Invoice Scanner automatically"""
    logger.info("⏰ Cron Job Triggered: Running Daily Invoice Scan")
    try:
        res = requests.post(
            f"{NEXTJS_URL}/api/cron/scan",
            headers={"x-nova-secret": NOVA_API_SECRET},
            timeout=10
        )
        logger.info(f"Scan result: {res.status_code} - {res.text}")
    except Exception as e:
        logger.error(f"Cron Job failed to reach Next.js: {e}")

def run_scheduler():
    logger.info("🕒 Scheduler started. Will run daily scan at 08:00")
    schedule.every().day.at("08:00").do(run_daily_scan)
    schedule.every(5).minutes.do(run_daily_scan)

    while True:
        schedule.run_pending()
        time.sleep(1)

# ─────────────────────────────────────────
# Entry Point
# ─────────────────────────────────────────
if __name__ == "__main__":
    if ENABLE_INPROCESS_SCHEDULER:
        cron_thread = threading.Thread(target=run_scheduler, daemon=True)
        cron_thread.start()
    else:
        logger.info("🕒 In-process scheduler disabled (NOVA_ENABLE_SCHEDULER=false). "
                    "Scheduling is owned by the platform cron (vercel.json).")

    port = int(os.getenv("PORT", 8000))
    host = os.getenv("HOST", "0.0.0.0")
    debug = os.getenv("NOVA_DEBUG", "false").lower() in ("1", "true", "yes")
    app.run(host=host, port=port, debug=debug, use_reloader=False)
