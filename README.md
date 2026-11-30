# VaniAudit (वाणी ऑडिट) — Round 2 Prototype

**A voice-first incident and shift-handover logbook for frontline healthcare teams in India.**

VaniAudit demonstrates one focused end-to-end workflow: **speak → transcribe → structure → review → verify → hand over**.

## Core workflow

1. A staff member speaks in Hindi, Hinglish or English using the browser microphone (where Web Speech API is supported), or uses Wispr Flow / the device keyboard dictation in the text box.
2. The transcript remains visible as the original source. The local rule-based parser suggests unit, category, severity, summary and follow-up.
3. The staff member reviews and edits the suggested fields. A record cannot be marked Verified while validation issues remain.
4. Follow-ups are tracked as Not set, Pending, In progress, Completed or Not required.
5. The filtered shift summary and CSV can be copied for handover.

## Run locally

### Docker (recommended for a reproducible demo)

```bash
docker compose up --build
```

Open <http://localhost:8080>.

### Without Docker

Open `index.html` in Chrome or Edge. For browser microphone access, use `localhost` or an HTTPS deployment and grant microphone permission. If the browser does not support SpeechRecognition, use Wispr Flow or the phone/desktop keyboard dictation into the text box.

## Dependencies, environment variables and secrets

- Static HTML, CSS and vanilla JavaScript; no build step.
- **Required environment variables: none. Required API keys: none.**
- `.env.example` is included for transparency; no value in it is needed to run this prototype. Do not add real secrets to GitHub.
- Docker image uses Nginx Alpine to serve the static files.
- Browser speech recognition is provided by the browser / device speech service when supported. Availability, language coverage, network requirements and privacy behavior depend on that provider; it is not bundled or guaranteed by this repository.
- Optional future integrations (not implemented): authenticated hospital backend, approved speech-to-text provider, and hospital information system integration. Any such integration would require separate security, privacy, procurement and cost review.
- The parser is deterministic, local, rule-based logic. **This prototype does not claim to use an LLM or clinical AI.**

## Language support

- Parser rules (unit, category, severity, follow-up) are written for **Hindi (Devanagari), Hinglish and English**.
- The microphone language list also offers Marathi, Tamil, Telugu and Bengali for browser speech recognition only. Transcription depends on the browser, and the parser does not reliably structure those languages yet; staff must fill the fields manually.

## Data and safety limitations

- Entries are stored in browser `localStorage` on the current device only. There is no server sync, account system, encryption-at-rest or multi-user access.
- Do not enter real patient-identifiable, sensitive or confidential clinical data. Use synthetic demo cases only.
- This is a hackathon prototype and not a certified medical-record system, clinical decision-support tool or substitute for hospital policy and professional judgement.
- Severity and extracted follow-ups are suggestions, not clinical determinations. Staff must review every field before verification.
- Browser speech recognition availability and language quality depend on the browser, operating system and speech service. Wispr Flow or keyboard dictation is an alternative input path.

## Demo cases

Use **Load demo entries** to populate synthetic healthcare-only examples. The demo covers medication error, oxygen stock alert, OPD adverse reaction review, ward handover, infection-outbreak alert, a wrong-injection error and a Hindi (Devanagari) patient-fall entry. Clear the records before recording a clean walkthrough.

## Addressable market — planning hypothesis, not a verified market statistic

VaniAudit is initially aimed at Indian hospitals and clinics with ward / shift-based frontline teams. The first reachable segment is a small, direct-outreach pilot cohort: **10 hospitals × 5 wards × 20 frontline users = 1,000 potential pilot users**. This is a bottom-up launch-planning assumption, not a claim about the total Indian healthcare market or a validated customer count. Validate the number of suitable sites, procurement route and willingness to pay through interviews before making revenue forecasts.

## Cost and availability risks

| Dependency | Prototype position | Risk to a real rollout |
|---|---|---|
| App hosting | Static site; can be self-hosted | Free tiers may change limits or availability; production uptime needs a paid / managed plan |
| Docker / Nginx | Open-source components | Image updates and hosting operations still need maintenance |
| Voice recognition | Browser / device speech service when available | Browser, language and network support vary; provider may process audio remotely and may change terms |
| Database / login | Not implemented; localStorage only | Secure shared storage, backups, access controls and audit logs add engineering and operating cost |
| Hospital integration | Not implemented | Vendor access, approvals, interoperability work and procurement can be lengthy and costly |

## Launch plan

1. Run a supervised, two-week pilot in one ward using synthetic or appropriately governed test data.
2. Measure transcription correction rate, time to complete a handover, missing follow-up rate and staff usability.
3. Co-design multilingual vocabulary and validation with nurses and ward in-charges.
4. Before any real deployment, add secure identity and role permissions, encrypted backend storage, retention controls, tamper-evident audit logs, hospital IT/security review and appropriate clinical governance.
5. Integrate with existing hospital workflows only after privacy, security and regulatory review.

## Repository contents

- `index.html` — app structure
- `style.css` — responsive interface
- `app.js` — local parser, validation, voice capture, review, summary and CSV
- `sw.js`, `manifest.webmanifest`, `icon.svg` — offline cache and installable PWA (works offline after first load over HTTPS/localhost)
- `.env.example` — states that no variables are needed
- `Dockerfile`, `docker-compose.yml` — containerized local run
- `docs/DEMO_SCRIPT.md` — short demo walkthrough
- `docs/TEST_CHECKLIST.md` — parser smoke-test cases
- `VaniAudit_Round2_Pitch_Deck.pdf` — Round 2 idea deck

## License

MIT

