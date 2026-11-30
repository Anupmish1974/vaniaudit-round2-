# VaniAudit — 3-minute demo script

Synthetic examples only. Before recording: open the app on the real device/browser, tap **Reset all data**, type your name in **Logged by**, grant mic permission once.

## 0:00–0:20 — Problem
“In Indian wards, nurses record errors and pending work while caring for patients. Handover is verbal or scribbled, and ‘kal subah check karna hai’ gets lost between shifts. VaniAudit is a voice-first ward logbook: speak once, get an accountable record.”

## 0:20–0:55 — Speak (the wow moment)
1. Mic language: **Hindi / Hinglish**. Tap the blue mic and say:
   *“ICU bed 4 par wrong dose diya gaya. Kal subah dose chart dobara check karna hai.”*
2. Tap the mic again to stop. Point out that the live transcript may be in Devanagari — “this is what Chrome really outputs, and VaniAudit understands it.”
3. Tap **Log it**.

If live mic isn’t available, say so on camera and dictate with Wispr Flow or the keyboard mic into the same box.

## 0:55–1:35 — Review with reasons
Show the new record: **ICU · Bed 4 · Error · High**, follow-up extracted, **Due tomorrow 09:00**.
- Point to the “why” line: *Severity ← ‘wrong dose’*. “Every suggestion explains itself, and staff can edit any field. The spoken words stay visible.”
- Point to **Owner not assigned** → type “Night sister”.
- Tap **✓ Verify** — it succeeds and is attributed to your name.

## 1:35–2:00 — Safety checks + privacy
Tap the **Try** chip *“Ward 2 mein patient ko galat injection…”*, then **Log it**. Show **⚠ No follow-up action** and tap Verify — it is blocked. “High-severity events can’t be closed without a follow-up.”
Optional: type *“Ward 4 relative ka number 9876543210, bed 3 dressing kal karni hai”* → show **🔒 Masked: Phone number**.

## 2:00–2:25 — Follow-ups + handover
Open **Follow-ups**: tasks sorted by due time, overdue in red. Tap **Mark done** on one.
Open **Handover**: the SBAR summary. Tap **Read aloud** for 2 seconds, then **Share** (WhatsApp) or **Download CSV**.

## 2:25–2:45 — Audit trail
Open **Audit trail**: “Chain intact — SHA-256.” Tap **Run tamper test**: “If anyone edits a past event, the chain breaks — here it’s detected at event #N.”

## 2:45–3:00 — Close
“VaniAudit turns a spoken update into a verified, tamper-evident shift record and an SBAR handover — offline, with no API keys and no patient data leaving the device. Next: a supervised one-ward pilot, then secure shared storage, staff roles and clinical governance.”

## Recording checklist
- Under 3 minutes; synthetic data only.
- Test the mic on the exact device/browser first. Desktop Chrome is the most reliable for live Hindi transcription.
- The insulin example (“aaj 5 baje tak”) will show **Overdue** if you record after 5 pm — that’s correct behaviour; you can mention it.
- GitHub repo public; `docker compose up --build` tested from a clean clone; YouTube video public or unlisted.
