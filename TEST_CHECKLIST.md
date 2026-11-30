# VaniAudit test checklist

Prototype smoke tests, not clinical validation. Automated cases live in `tests/parser.test.js` (`npm test`).

| # | Input (synthetic) | Expected suggestion | Automated |
|---|---|---|---|
| 1 | `ICU bed 4 pe wrong dose diya gaya, nurse ne turant doctor ko inform kiya. Kal subah dose chart dobara check karna hai.` | ICU, bed 4, Error, High; doctor-informed stays in summary; follow-up due tomorrow 09:00; Pending | ✓ |
| 2 | `Pharmacy mein insulin stock 2 vials bacha hai, store team ko aaj 5 baje tak restock karna hai.` | Pharmacy, Alert, Medium; owner Store team; due today 17:00 | ✓ |
| 3 | `Night shift handover: Ward 5 mein 12 patients stable, bed 9 ka IV change morning team ko check karna hai.` | Ward 5, Handover, Low; owner Morning team; due next 09:00 | ✓ |
| 4 | `Doctor ne patient ko inform kar diya. Abhi koi follow-up pending nahi hai.` | No follow-up; status Not required; no warning | ✓ |
| 5 | `Ward 2 mein patient ko galat injection lag gaya.` | Ward 2, Error, High; “No follow-up action” blocks verification | ✓ |
| 6 | `OPD mein patient ko मामूली rash hua, doctor review required.` | OPD, Incident, Low; owner Doctor | ✓ |
| 7 | `आईसीयू बेड ४ पर रॉन्ग डोज़ दिया गया कल सुबह डोज़ चार्ट दोबारा चेक करना है` (no punctuation) | ICU, bed 4, Error, High; follow-up split at “दिया गया”; due tomorrow 09:00 | ✓ |
| 8 | `आईसीयू बेड 2 का ऑक्सीजन सिलेंडर खत्म होने वाला है, बायोमेडिकल टीम को तुरंत बदलना है।` | ICU, Alert, High; Biomedical team; due in 30 min | ✓ |
| 9 | `Ward 3 mein bed 7 ka patient gir gaya, sir pe halki chot hai. Doctor ko abhi check karna hai.` | Incident, Medium (falls never Low) | ✓ |
| 10 | Text with UHID, 10-digit mobile and 12-digit Aadhaar-like number | All three masked before storage | ✓ |
| 11 | `Kal raat Ward 6 mein patient behosh hua tha.` | Event time yesterday 21:00; High | ✓ |
| 12 | `Patient ko rash hua.` | “Unit missing” blocks verification | ✓ |

## Verified in this package
- `node --check` on all JS; 12/12 parser tests pass (IST and UTC).
- Headless Chrome run: demo records, verify, follow-up completion, SBAR handover, audit chain and tamper test — no console errors; desktop and 390 px mobile layouts checked.

## Must be tested by the submitter
- `docker compose up --build` from a clean clone → <http://localhost:8080>.
- Live mic in the chosen language on the demo device (grant permission).
- Deployed HTTPS URL on a second device; install as app and reopen with network off.
- Demo video public/unlisted and under 3 minutes.
