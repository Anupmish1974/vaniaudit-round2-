# VaniAudit test checklist

These are prototype smoke-test cases, not clinical validation.

| Input (synthetic) | Expected parser suggestion |
|---|---|
| `ICU bed 4 pe wrong dose diya gaya, nurse ne turant doctor ko inform kiya. Kal subah dose chart dobara check karna hai.` | Unit ICU; Error; High; past doctor notification remains in summary; next-day dose-chart check is Pending follow-up |
| `Pharmacy mein insulin stock 2 vials bacha hai, store team ko aaj 5 baje tak restock karna hai.` | Unit Pharmacy; Alert; Medium; restock is Pending follow-up |
| `Night shift handover: Ward 5 mein 12 patients stable, bed 9 ka IV change morning team ko check karna hai.` | Unit Ward 5; Handover; Low; IV change is Pending follow-up |
| `Doctor ne patient ko inform kar diya. Abhi koi follow-up pending nahi hai.` | No follow-up extracted from the negated statement |
| `Ward 2 mein patient ko galat injection lag gaya.` | Unit Ward 2; Error; High; missing follow-up warning |
| `वार्ड 4 में मरीज को गलत दवा दे दी गई। डॉक्टर को तुरंत बताया। कल सुबह दवा चार्ट दोबारा जांचना है।` | Unit Ward 4; Error; High; dose-chart re-check is Pending follow-up |
| `OPD mein patient ko मामूली rash hua, doctor review required.` | Unit OPD; review suggested; staff must review severity and details |

## Verified in the delivered source package

- JavaScript syntax check (`node --check app.js`).
- All JavaScript direct DOM ID references exist in `index.html`.
- Parser smoke tests for the first four cases above.
- No API key or secret is required to start the app.

## Must be tested by the submitter before recording/submission

- Run `docker compose up --build` from a clean clone.
- Open the app in the actual browser/device used for the demo.
- Grant microphone permission and test live voice capture in the selected language.
- If browser speech recognition is unavailable, demonstrate Wispr Flow/device keyboard dictation and state that it is the fallback.
- Test the deployed HTTPS URL on a second device.
- Confirm YouTube demo is public or unlisted and under 3 minutes.

## Important

Parser output is a suggestion. Do not use the prototype to make clinical decisions or enter real patient-identifiable data.
