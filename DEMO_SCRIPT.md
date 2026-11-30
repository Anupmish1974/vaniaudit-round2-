# VaniAudit — 3-minute Round 2 demo script

Use only synthetic examples. Do not show real patient information.

## 0:00–0:20 — Problem and user
"In busy Indian wards, staff have to record incidents and pending work while caring for patients. Writing a clear handover takes time, and follow-ups can be missed. VaniAudit is a voice-first logbook for nurses and ward teams."

## 0:20–1:00 — Voice capture
1. Open the deployed HTTPS app (or localhost). Do not use an Android file-manager `content://` preview for the final test; it may not load sibling CSS/JS assets. Test the app from a proper web server URL.
2. Select Hindi / Hinglish in the microphone language selector.
3. Click the microphone and speak clearly:
   "ICU bed 4 par wrong dose diya gaya. Kal subah dose chart dobara check karna hai."
4. Stop recording. Show the transcript, then click **Log it**.

If browser microphone capture is unavailable, use Wispr Flow or device keyboard dictation in the same text box. Make the fallback visible and do not pretend it is the in-app microphone.

## 1:00–1:45 — Structured review
Show the generated Unit, Category, Severity, Summary and Follow-up. Explain that the original spoken text remains visible and fields are editable. Fix any incorrect suggestion. Set Follow-up status to **Pending**. Explain that severity is a suggestion and must be reviewed by staff.

## 1:45–2:15 — Validation and completion
Add the synthetic example:
"Pharmacy mein insulin stock 2 vials bacha hai, store team ko aaj 5 baje tak restock karna hai."
Show the follow-up field and status. Change it to **Completed** after the task is completed. Show that unresolved validation issues prevent verification.

## 2:15–2:45 — Shift handover
Open **Shift summary**. Show pending/in-progress and completed follow-ups, counts, and CSV export. Copy the summary.

## 2:45–3:00 — Close
"VaniAudit turns a spoken update into a reviewable shift record in one flow. This is an offline-first hackathon prototype with no API keys. Before real hospital use, it needs secure shared storage, staff access controls and clinical governance."

## Recording checklist
- Use synthetic data only.
- Test microphone permission on the exact browser/device before recording.
- Keep the final video under 3 minutes.
- Show the app actually transcribing live speech if the microphone works; otherwise disclose the dictation fallback.
- Make the GitHub repository public and test `docker compose up --build` from a clean clone.
