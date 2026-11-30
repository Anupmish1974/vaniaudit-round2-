/* Run: node tests/parser.test.js   (no dependencies) */
"use strict";
const assert = require("assert");
const P = require("../parser.js");

const NOW = new Date(2026, 10, 30, 20, 6); // 30 Nov 2026, 20:06 local
const at = (dayOffset, h, m = 0) => P.toLocalInput(new Date(2026, 10, 30 + dayOffset, h, m));
let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log("  ✓ " + name); }
  catch (e) { fail++; console.log("  ✗ " + name + "\n      " + e.message); }
}
const parse = t => P.parse(t, NOW);

console.log("\nVaniAudit parser tests\n");

test("1. Hinglish medication error with completed action + next-day follow-up", () => {
  const r = parse("ICU bed 4 pe wrong dose diya gaya, nurse ne turant doctor ko inform kiya. Kal subah dose chart dobara check karna hai.");
  assert.strictEqual(r.unit, "ICU"); assert.strictEqual(r.bed, "4");
  assert.strictEqual(r.category, "Error"); assert.strictEqual(r.severity, "High");
  assert.match(r.summary, /doctor ko inform kiya/);
  assert.match(r.follow, /^Kal subah dose chart dobara check karna hai/);
  assert.strictEqual(r.followStatus, "Pending");
  assert.strictEqual(r.due, at(1, 9));
  assert.deepStrictEqual(P.issues(r, NOW), []);
  assert.deepStrictEqual(P.hints(r), ["Owner not assigned"]);
});

test("2. Pharmacy stock alert with owner and same-day 5 pm deadline", () => {
  const r = parse("Pharmacy mein insulin stock 2 vials bacha hai, store team ko aaj 5 baje tak restock karna hai.");
  assert.strictEqual(r.unit, "Pharmacy"); assert.strictEqual(r.category, "Alert"); assert.strictEqual(r.severity, "Medium");
  assert.match(r.follow, /restock karna hai/); assert.strictEqual(r.owner, "Store team");
  assert.strictEqual(r.due, at(0, 17));
  assert.strictEqual(P.followState(r, NOW), "overdue");
});

test("3. Night handover — Low severity, morning team owns IV change, due next morning", () => {
  const r = parse("Night shift handover: Ward 5 mein 12 patients stable, bed 9 ka IV change morning team ko check karna hai.");
  assert.strictEqual(r.unit, "Ward 5"); assert.strictEqual(r.category, "Handover"); assert.strictEqual(r.severity, "Low");
  assert.match(r.follow, /IV change/); assert.strictEqual(r.owner, "Morning team");
  assert.strictEqual(r.due, at(1, 9));
});

test("4. Negated follow-up is not extracted and is marked Not required", () => {
  const r = parse("Doctor ne patient ko inform kar diya. Abhi koi follow-up pending nahi hai.");
  assert.strictEqual(r.follow, ""); assert.strictEqual(r.followStatus, "Not required");
  assert.ok(!P.issues(r, NOW).includes("No follow-up action"));
});

test("5. Wrong injection → Error/High with missing follow-up warning", () => {
  const r = parse("Ward 2 mein patient ko galat injection lag gaya.");
  assert.strictEqual(r.unit, "Ward 2"); assert.strictEqual(r.category, "Error"); assert.strictEqual(r.severity, "High");
  assert.ok(P.issues(r, NOW).includes("No follow-up action"));
});

test("6. OPD mixed-script rash → Incident, review follow-up for doctor", () => {
  const r = parse("OPD mein patient ko मामूली rash hua, doctor review required.");
  assert.strictEqual(r.unit, "OPD"); assert.strictEqual(r.category, "Incident"); assert.strictEqual(r.severity, "Low");
  assert.match(r.follow, /doctor review required/i); assert.strictEqual(r.owner, "Doctor");
});

test("7. Pure Devanagari speech output WITHOUT punctuation (Chrome hi-IN style)", () => {
  const r = parse("आईसीयू बेड ४ पर रॉन्ग डोज़ दिया गया कल सुबह डोज़ चार्ट दोबारा चेक करना है");
  assert.strictEqual(r.unit, "ICU"); assert.strictEqual(r.bed, "4");
  assert.strictEqual(r.category, "Error"); assert.strictEqual(r.severity, "High");
  assert.match(r.follow, /^कल सुबह/); assert.strictEqual(r.due, at(1, 9));
  assert.match(r.summary, /दिया गया$/);
});

test("8. Devanagari oxygen alert → High, biomedical team, due within 30 min", () => {
  const r = parse("आईसीयू बेड 2 का ऑक्सीजन सिलेंडर खत्म होने वाला है, बायोमेडिकल टीम को तुरंत बदलना है।");
  assert.strictEqual(r.unit, "ICU"); assert.strictEqual(r.category, "Alert"); assert.strictEqual(r.severity, "High");
  assert.strictEqual(r.owner, "Biomedical team");
  assert.strictEqual(r.due, P.toLocalInput(new Date(NOW.getTime() + 30 * 60e3)));
});

test("9. Patient fall with 'halki chot' is never Low", () => {
  const r = parse("Ward 3 mein bed 7 ka patient gir gaya, sir pe halki chot hai. Doctor ko abhi check karna hai.");
  assert.strictEqual(r.category, "Incident"); assert.strictEqual(r.severity, "Medium");
  assert.strictEqual(r.bed, "7"); assert.strictEqual(r.owner, "Doctor");
});

test("10. Privacy guard masks phone, Aadhaar-like and UHID numbers before storage", () => {
  const r = parse("Ward 4 patient UHID 12345678 relative ka number 9876543210, Aadhaar 1234 5678 9012. Bed 3 dressing kal karni hai.");
  assert.ok(!/9876543210|1234 5678 9012|12345678/.test(r.orig + r.summary + r.follow));
  assert.ok(r.privacy.length >= 3);
});

test("11. Yesterday event: 'kal raat' + past tense → event time yesterday 21:00", () => {
  const r = parse("Kal raat Ward 6 mein patient behosh hua tha.");
  assert.strictEqual(r.time, at(-1, 21)); assert.strictEqual(r.severity, "High");
});

test("12. Verified records require all validation issues fixed", () => {
  const r = parse("Patient ko rash hua.");
  assert.ok(P.issues(r, NOW).includes("Unit missing"));
});

console.log(`\n${pass} passed, ${fail} failed\n`);
process.exit(fail ? 1 : 0);
