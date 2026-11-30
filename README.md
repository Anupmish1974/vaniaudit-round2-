# VaniAudit (वाणी ऑडिट)
Live app: https://vaniaudit-round2.vercel.app 
GitHub: https://github.com/Anupmish1974/vaniaudit-round2
YouTube:https://youtu.be/jvYQ4FwtYZk
**Speak a ward update in Hindi, Hinglish or English. Get a structured, verified, tamper-evident shift record — and an SBAR handover — in one flow.**

> *“ICU bed 4 pe wrong dose diya gaya, nurse ne turant doctor ko inform kiya. Kal subah dose chart dobara check karna hai.”*
>
> → **ICU · Bed 4 · Error · High** · Follow-up: *dose chart re-check* · **Due tomorrow 09:00** · Status *Pending* · logged in the hash-chained audit trail.

## The problem

Nurses in Indian wards record incidents, errors and pending work while caring for patients. Handover is often verbal or scribbled; follow-ups (“kal subah check karna hai”) get lost between shifts. Typing forms in English slows people down, and generic dictation produces a wall of text, not an accountable record.

## What VaniAudit does

| Step | What happens |
|---|---|
| **1. Speak** | Tap the mic (Web Speech API, 8 Indian languages) or dictate with Wispr Flow / keyboard mic. Live transcript appears on a ruled register page. |
| **2. Mask** | Phone numbers, Aadhaar-like numbers, UHID/MRN numbers and titled names are masked **before** anything is stored. |
| **3. Structure** | An offline rule engine extracts unit, bed, category, severity, summary, follow-up, **owner** and **due time** — and shows *why* (“Severity ← ‘wrong dose’”). Works on Roman Hinglish *and* on the Devanagari that Chrome’s hi-IN engine actually outputs, even without punctuation. |
| **4. Review & verify** | Every field is editable; the original words stay visible. A record cannot be verified while issues remain (missing unit, High severity without follow-up or due time, etc.). Editing a verified record un-verifies it. |
| **5. Track** | Follow-ups tab: every “karna hai” becomes a task with owner and due time; overdue work rises to the top; Start / Mark done. |
| **6. Hand over** | SBAR handover (Situation, Background, Assessment, Recommendation) — open follow-ups always carry forward. Copy, share to WhatsApp, read aloud, or download CSV (Excel-safe UTF-8). |
| **7. Audit** | Every create / edit / verify / status change / delete is written to an append-only log where each event carries the **SHA-256 hash of the previous one**. A built-in tamper test proves that changing any past event is detected. |

## Why it stands out

- **Built for how Hindi speech-to-text really behaves.** Chrome’s hi-IN engine writes “आईसीयू बेड 4 पर रॉन्ग डोज़” with no punctuation. VaniAudit normalises 100+ ward loanwords and Devanagari digits and splits clauses at Hindi verb boundaries (“…दिया गया | कल सुबह…”).
- **Who, what, by when.** Owner and due time are extracted from natural speech (“store team ko aaj 5 baje tak”, “morning team”, “turant”).
- **Safety by design.** Severity is a suggestion with its reason shown; patient falls and medication errors are never auto-rated Low; High severity needs a follow-up and due time before verification.
- **Accountability.** Verifications are attributed to a named staff member and fingerprinted; the hash chain makes silent edits visible.
- **Offline-first, zero cost to run.** Static PWA (installable, cached by a service worker). No backend, no database, no API keys, no LLM.
- **Tested.** 12 automated parser tests (Hinglish, Devanagari, negation, privacy masking, time logic) run in CI on every push.

## Run it

### Docker (recommended)

```bash
docker compose up --build
```
Open <http://localhost:8080>. Health check: <http://localhost:8080/healthz>.

### Without Docker

```bash
python3 -m http.server 8080     # or any static server
```
Open <http://localhost:8080> in Chrome or Edge. Microphone access needs `localhost` or HTTPS.

### Tests

```bash
npm test         # parser tests, no dependencies
npm run check    # syntax check of all JS
```

## Environment variables, keys, secrets

**None.** `.env.example` exists only to state that. Do not commit secrets.

## Architecture

```
index.html        UI shell (4 tabs: Log · Follow-ups · Handover · Audit trail)
style.css         "ward register" design, mobile-first, print stylesheet for handover
parser.js         rule engine: script normalisation, PHI masking, clause split, category/severity/owner/due, validation
app.js            state, editing, verification, follow-up board, SBAR builder, CSV, SHA-256 audit chain, voice capture
sw.js             offline cache (network-first, cache fallback)
nginx.conf        CSP, Permissions-Policy (microphone=self), no-referrer, healthz
tests/            node parser tests
.github/workflows CI: syntax check, tests, docker build
```

Data lives in the browser’s `localStorage` on this device only.

## Limitations (honest)

- Prototype — **not** a certified medical-record system or clinical decision support. Do not enter real patient data.
- Rule-based parsing covers common ward phrasing; unusual phrasing falls back to safe defaults (Medium severity, “please review”).
- Browser speech recognition is provided by the browser vendor; availability, language quality and whether audio is processed remotely depend on that provider. Dictation via Wispr Flow or the keyboard mic is supported as an alternative.
- The audit chain is tamper-*evident* on one device; a production system needs a server-side, append-only store with signed events.
- PHI masking is pattern-based and will not catch every identifier.

## Roadmap

1. Two-week supervised pilot in one ward with synthetic or governed data; measure correction rate, handover time and missed follow-up rate.
2. Co-design vocabulary with nurses and ward in-charges (more languages, local drug names).
3. Before real use: authenticated roles, encrypted shared storage, server-side signed audit log, retention policy, hospital IT/security review, clinical governance and DPDP Act 2023 compliance review.
4. Optional: on-device speech model for fully offline voice; HIS integration after approvals.

**Pilot sizing hypothesis (not market data):** 10 hospitals × 5 wards × 20 frontline staff = 1,000 pilot users. Validate through interviews before forecasting revenue.

## License

MIT © 2026 Anoop Mishra
