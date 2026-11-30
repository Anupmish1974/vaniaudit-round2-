/*!
 * VaniAudit parser — deterministic, offline, rule-based (no LLM, no network, no API key).
 * Understands Hindi (Devanagari), Hinglish (Roman Hindi) and Indian English ward speech.
 * Works in the browser (window.VaniParser) and in Node (require) for automated tests.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.VaniParser = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const CATS = ["Error", "Incident", "Alert", "Handover"];
  const SEVS = ["Low", "Medium", "High"];
  const STATUSES = ["Not set", "Pending", "In progress", "Completed", "Not required"];
  const OPEN = ["Not set", "Pending", "In progress"];

  const p2 = n => String(n).padStart(2, "0");
  const toLocalInput = d =>
    `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  /* ------------------------------------------------------------------
   * 1. Script normalisation
   * Chrome's hi-IN speech engine writes English ward words in Devanagari
   * ("आईसीयू बेड 4 पर रॉन्ग डोज"). We map common loanwords to Latin so the
   * same rules work for spoken Hindi, typed Hinglish and English.
   * ------------------------------------------------------------------ */
  const DEV_DIGITS = "०१२३४५६७८९";
  const normDigits = s => s.replace(/[०-९]/g, d => String(DEV_DIGITS.indexOf(d)));
  const stripNukta = s => s.normalize("NFD").replace(/़/g, "").normalize("NFC");

  const LOAN = {
    "आईसीयू": "icu", "एनआईसीयू": "nicu", "पीआईसीयू": "picu", "सीसीयू": "ccu", "एचडीयू": "hdu",
    "ओपीडी": "opd", "ओटी": "ot", "बेड": "bed", "वार्ड": "ward", "नंबर": "number", "नं": "number",
    "रॉन्ग": "wrong", "रोंग": "wrong", "रांग": "wrong", "राँग": "wrong",
    "डोज": "dose", "डोस": "dose", "ओवरडोज": "overdose", "चार्ट": "chart", "चेक": "check", "रीचेक": "recheck",
    "फार्मेसी": "pharmacy", "फार्मसी": "pharmacy", "फ़ार्मेसी": "pharmacy", "इंसुलिन": "insulin", "इन्सुलिन": "insulin",
    "स्टॉक": "stock", "स्टाक": "stock", "वायल": "vial", "वायल्स": "vials", "वाइल": "vial", "स्टोर": "store", "टीम": "team",
    "रीस्टॉक": "restock", "डॉक्टर": "doctor", "डाक्टर": "doctor", "नर्स": "nurse", "सिस्टर": "sister",
    "इंजेक्शन": "injection", "हैंडओवर": "handover", "शिफ्ट": "shift", "मॉर्निंग": "morning", "मार्निंग": "morning",
    "नाइट": "night", "इवनिंग": "evening", "पेशेंट": "patient", "पेशंट": "patient", "पेशेंट्स": "patients",
    "आईवी": "iv", "ड्रिप": "drip", "कैनुला": "cannula", "ऑक्सीजन": "oxygen", "आक्सीजन": "oxygen",
    "सिलेंडर": "cylinder", "सिलिंडर": "cylinder", "रिव्यू": "review", "अलर्ट": "alert",
    "इमरजेंसी": "emergency", "कैजुअल्टी": "casualty", "लैब": "lab", "एंबुलेंस": "ambulance", "एम्बुलेंस": "ambulance",
    "स्टेबल": "stable", "क्रिटिकल": "critical", "एरर": "error", "मिस्टेक": "mistake",
    "इंफॉर्म": "inform", "इन्फॉर्म": "inform", "कॉल": "call", "रिपोर्ट": "report", "अर्जेंट": "urgent",
    "शॉर्टेज": "shortage", "एक्सपायर": "expired", "एक्सपायरी": "expiry", "लीक": "leak", "फॉल": "fall",
    "रैश": "rash", "एलर्जी": "allergy", "रिएक्शन": "reaction", "बीपी": "bp", "शुगर": "sugar", "ब्लड": "blood",
    "डायलिसिस": "dialysis", "रेडियोलॉजी": "radiology", "मेडिसिन": "medicine", "टैबलेट": "tablet",
    "पंप": "pump", "मॉनिटर": "monitor", "वेंटिलेटर": "ventilator", "बायोमेडिकल": "biomedical",
    "हाउसकीपिंग": "housekeeping", "इंचार्ज": "in-charge", "स्टाफ": "staff", "पेंडिंग": "pending",
    "कंप्लीट": "completed", "कम्पलीट": "completed", "एएनएम": "anm", "आशा": "asha", "ड्यूटी": "duty",
    "माइनर": "minor", "सीरियस": "serious", "सीवियर": "severe", "फॉलोअप": "follow-up", "रीस्टॉकिंग": "restock"
  };
  const PHRASES = [
    [/फॉलो\s*-?\s*अप/g, "follow-up"], [/हैंड\s*ओवर/g, "handover"], [/लेबर\s*रूम/g, "labour room"],
    [/ऑपरेशन\s*थिएटर/g, "operation theatre"], [/इन\s*-?\s*चार्ज/g, "in-charge"], [/कोड\s*ब्लू/g, "code blue"],
    [/स्टॉक\s+लो(?=[\s,.।]|$)/g, "stock low"], [/मेडिकल\s+स्टोर/g, "pharmacy"]
  ];

  function normalize(s) {
    let t = stripNukta(normDigits(String(s || "")));
    PHRASES.forEach(([re, rep]) => { t = t.replace(re, rep); });
    t = t.replace(/[ऀ-ॣ०-ॿ]+/g, w => LOAN[w] || w);
    return t;
  }

  /* ------------------------------------------------------------------
   * 2. Privacy guard — mask identifiers BEFORE anything is stored
   * ------------------------------------------------------------------ */
  const PHI_RULES = [
    [/\b(uhid|mrn|ipd?\s?no|reg(?:istration)?\s?no|cr\s?no|patient\s?id)\b\.?\s*[:#-]?\s*[a-z0-9\/-]*\d[a-z0-9\/-]*/gi, "$1 [ID masked]", "Hospital ID"],
    [/(?<!\d)\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)/g, "[ID masked]", "Aadhaar-like number"],
    [/(?:\+?91[\s-]?)?(?<!\d)[6-9]\d{4}[\s-]?\d{5}(?!\d)/g, "[phone masked]", "Phone number"],
    [/\b(mr|mrs|ms|shri|smt|kumari)\.?\s+[a-z]+/gi, "$1 [name masked]", "Name"],
    [/\b(patient|mareez|marij|pt)\s+(?:ka\s+|ki\s+)?(?:name|naam)\s*(?:hai|is|:)?\s*[a-z]+/gi, "$1 [name masked]", "Name"],
    [/(श्रीमती|श्री)\s+[ऀ-ॿ]+/g, "$1 [name masked]", "Name"]
  ];
  function maskPHI(raw) {
    let text = String(raw || "");
    const masked = [];
    PHI_RULES.forEach(([re, rep, label]) => {
      const hits = text.match(re);
      if (hits) { text = text.replace(re, rep); masked.push(`${label}${hits.length > 1 ? " ×" + hits.length : ""}`); }
    });
    return { text, masked };
  }

  /* ------------------------------------------------------------------
   * 3. Clause splitting — works even when speech output has no punctuation
   * ------------------------------------------------------------------ */
  const BOUND = new Set(["hai", "hain", "tha", "thi", "gaya", "gayi", "gaye", "gai", "gae", "hua", "hui", "hue",
    "kiya", "kiye", "kia", "diya", "diye", "dia", "liya", "kare", "karein", "karen", "chahiye",
    "है", "हैं", "था", "थी", "थे", "गया", "गई", "गयी", "गये", "गए", "हुआ", "हुई", "हुए", "किया", "किये", "किए",
    "दिया", "दिये", "दिए", "लिया", "करे", "करें", "चाहिए"]);
  const NO_SPLIT_BEFORE = new Set(["ki", "kyunki", "kyonki", "to", "jo", "ke", "ka", "ko", "कि", "क्योंकि", "तो", "जो", "के", "का", "को"]);
  const cleanTok = t => t.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");

  function splitClauses(text) {
    const parts = text.split(/(?<=[!?।;])\s*|(?<=\.)\s+|,\s*|\n+/).map(s => s && s.trim()).filter(Boolean);
    const out = [];
    for (const part of parts) {
      const toks = part.split(/\s+/);
      let cur = [];
      toks.forEach((tk, i) => {
        cur.push(tk);
        const k = cleanTok(tk), n = i + 1 < toks.length ? cleanTok(toks[i + 1]) : null;
        if (n !== null && BOUND.has(k) && !BOUND.has(n) && !NO_SPLIT_BEFORE.has(n) && cur.length >= 3) {
          out.push(cur.join(" ")); cur = [];
        }
      });
      if (cur.length) out.push(cur.join(" "));
    }
    return out;
  }

  /* ------------------------------------------------------------------
   * 4. Rules (applied to normalised text)
   * ------------------------------------------------------------------ */
  const R = {
    error: /\b(error|mistake|wrong|galat|galti|missed|miss ho|mix-?up|incorrect|overdose|underdose|delay(?:ed)?|der se|chhoot gay[ai])\b|गलती|गलत|चूक|भूल|देरी|छूट/i,
    incident: /\b(fall|fell|fallen|gir|gira|giri|gire|girne|fight|injury|injured|chot|aag|fire|accident|attack|assault|complaint|bleeding|seizure|fits?|fainted|behosh|violence|harass\w*|rash|reaction|allerg\w*|itching|vomit\w*|ulti|breathless\w*|absconded|bhaag gay[ai]|needle.?stick)\b|गिर|चोट|आग|दुर्घटना|झगडा|बेहोश|खून|दौरा|उल्टी|खुजली|सांस/i,
    alert: /\b(alert|warning|shortage|stock.?out|out of stock|low stock|stock low|khatam|outbreak|risk|alarm|power cut|leak\w*|expired|expiry|not working|kharab|faulty|breakdown)\b|\bstock\b.{0,30}\b(left|remain\w*|bacha|bache|bachi|only|low|\d+)\b|चेतावनी|कमी|खत्म|बिजली|लीक|खराब/i,
    handover: /hand\s?-?over|handing over|shift (?:change|end|summary|report)|next shift|agli shift|अगली shift|सौंप/i,
    high: /\b(critical|life.?threatening|serious|severe|medical emergency|code blue|cardiac arrest|uncontrolled bleeding|heavy bleeding|wrong (?:dose|drug|medicine|medication|patient|injection|blood|site)|galat (?:dose|dawai|dawa|injection|medicine|blood|patient|khoon)|overdose|medication error|suicide|fire|aag|unconscious|behosh|fatal|death|died|seizure|anaphyla\w*|not breathing|saans nahi|oxygen.{0,30}(?:khatam|khatm|low|shortage|out|finish\w*))\b|गंभीर|जानलेवा|आपातकाल|(?:गलत|galat)\s*(?:dose|दवा|दवाई|injection|medicine|blood)|बेहोश|मौत|आग|दौरा|oxygen.{0,30}खत्म/i,
    negHigh: /\b(no|not|without|koi)\s+(injury|harm|bleeding|error|serious|chot)\b|not serious|serious nahi|chot nahi|गंभीर नहीं|चोट नहीं|खून नहीं|गलती नहीं/i,
    low: /\b(minor|small|mild|halk[aie]|chhot[aie]|routine|normal|stable|all ok|all fine|no issue|no harm|ok hai|theek hai|thik hai|mamuli|maamuli)\b|मामूली|छोटा|छोटी|सामान्य|ठीक है|स्थिर|हल्की|हल्का/i,
    fall: /\b(fall|fell|fallen|gir\w*)\b|गिर/i,
    strongFollow: /follow.?up|\b\w+(?:na|ni|ne)\s+(?:hai|he)\b|\b(kare|karein|karen|karo|kariye|chahiye|needs? to|needed|required|should|must|pending|due(?! to)|please|asap|ensure)\b|[ऀ-ॿ]+(?:ना|नी|ने)\s+है|करें|करे(?=[\s,.।]|$)|चाहिए|कल तक/i,
    completed: /\b(already|completed|done|informed|told|called|checked|reviewed|resolved|fixed|sent|arranged|given|kar (?:diya|di|liya|li|chuke)|ho (?:gaya|gayi|chuka)|bata diya|de diya)\b|पहले ही|कर दिया|कर दी|कर लिया|हो गया|बता दिया|भेज दिया|दे दिया/i,
    negFollow: /\b(no|not|never|without)\b.{0,28}\b(follow.?up|pending|action|check)\b|\b(follow.?up|pending|action)\b.{0,18}\b(no|not|none|nahi|nahin|nhi)\b|\b(koi|abhi)\b.{0,24}\b(pending|follow.?up|kaam)\b.{0,12}\b(nahi|nahin|nhi)\b|(?:follow-up|pending)\s*नहीं|कोई काम बाकी नहीं|कुछ बाकी नहीं|जरूरत नहीं|\b(?:need|zarurat|jarurat) nahi\b/i,
    owner: /\b(store team|pharmacy team|morning team|day team|evening team|night team|next shift|agli shift|ward in-?charge|sister in-?charge|nursing in-?charge|in-?charge|biomedical team|biomedical|housekeeping|maintenance|lab team|it team|security|duty doctor|resident doctor|rmo|consultant|doctor|dr\.\s?[a-z]+|dr\s[a-z]+|pharmacist|anm|asha|staff nurse|sister|nurse|store)\b|अगली shift/i
  };

  const firstMatch = (re, s) => { const m = String(s).match(re); return m ? m[0].trim() : ""; };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

  function detectUnit(N) {
    let m;
    if ((m = N.match(/\b(nicu|picu|sicu|micu|icu|ccu|hdu|iccu)\b/i))) return m[1].toUpperCase();
    if ((m = N.match(/\bward\s*(?:no\.?|number|nr)?\s*[-#:]?\s*(\d+|[a-z])\b/i))) return "Ward " + m[1].toUpperCase();
    if ((m = N.match(/\b(general|female|male|maternity|paediatric|pediatric|surgical|medical|ortho|isolation|burns?)\s+ward\b/i))) return cap(m[1]) + " Ward";
    if (/\bopd\b/i.test(N)) return "OPD";
    if (/\b(ot|operation theat(?:re|er))\b/i.test(N)) return "OT";
    if (/\b(labou?r room|delivery room)\b/i.test(N)) return "Labour Room";
    if (/\b(emergency room|emergency ward|casualty|trauma|er)\b/i.test(N)) return "Emergency";
    if (/\b(pharmacy|dawai ghar|dispensary)\b/i.test(N)) return "Pharmacy";
    if (/\b(lab|laboratory|pathology)\b/i.test(N)) return "Lab";
    if (/\b(radiology|x-?ray|ct scan|mri)\b/i.test(N)) return "Radiology";
    if (/\bdialysis\b/i.test(N)) return "Dialysis";
    if (/\bambulance\b/i.test(N)) return "Ambulance";
    return "";
  }
  function detectBed(N) {
    const m = N.match(/\bbed\s*(?:no\.?|number|nr)?\s*[-#:]?\s*(\d{1,3}[a-z]?)\b/i);
    return m ? m[1].toUpperCase() : "";
  }

  /* time-of-day words shared by event time and due time */
  const AM_CTX = /\b(subah|savere|morning)\b|सुबह|सवेरे/i;
  const PM_CTX = /\b(shaam|sham|dopahar|dophar|evening|afternoon)\b|शाम|दोपहर/i;
  const NIGHT_CTX = /\b(raat|night|tonight)\b|रात/i;

  function clock(s) {
    const m = s.match(/(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.|baje|बजे|o'?clock)/i);
    if (!m) return null;
    let h = +m[1]; const mi = m[2] ? +m[2] : 0;
    if (h > 23 || mi > 59) return null;
    const u = m[3].toLowerCase();
    const isPM = /^p/.test(u), isAM = /^a/.test(u);
    const night = NIGHT_CTX.test(s), pmc = PM_CTX.test(s), amc = AM_CTX.test(s);
    if ((isPM || pmc || (night && h >= 6)) && h < 12) h += 12;
    else if (isAM && h === 12) h = 0;
    else if (!isAM && !isPM && !amc && !pmc && !night && h < 7) h += 12;
    return { h, mi };
  }

  function detectEventTime(s, now) {
    const d = new Date(now);
    const past = /\b(tha|thi|gaya|gayi|hua|hui|kiya|diya|was|were|yesterday)\b|था|थी|थे|गया|गई|हुआ|हुई|किया|दिया/i.test(s);
    let explicitDay = false;
    if (/\b(parso|day before yesterday)\b|परसों/i.test(s)) { d.setDate(d.getDate() - 2); explicitDay = true; }
    else if (/\byesterday\b/i.test(s) || (/\bkal\b|कल/i.test(s) && past)) { d.setDate(d.getDate() - 1); explicitDay = true; }
    const c = clock(s);
    if (c) d.setHours(c.h, c.mi, 0, 0);
    else if (AM_CTX.test(s) && !/\bmorning team\b/i.test(s)) d.setHours(9, 0, 0, 0);
    else if (PM_CTX.test(s)) d.setHours(/dopahar|dophar|afternoon|दोपहर/i.test(s) ? 14 : 18, 0, 0, 0);
    else if (/\braat\b|रात/i.test(s)) d.setHours(21, 0, 0, 0);
    if (!explicitDay && d.getTime() > now.getTime() + 3600e3) d.setDate(d.getDate() - 1); // events are in the past
    return toLocalInput(d);
  }

  function detectDue(s, now) {
    if (!s) return { due: "", why: "" };
    const d = new Date(now);
    let day = false, why = [];
    if (/\b(parso|day after tomorrow)\b|परसों/i.test(s)) { d.setDate(d.getDate() + 2); day = true; why.push("parso"); }
    else if (/\b(kal|tomorrow)\b|कल/i.test(s)) { d.setDate(d.getDate() + 1); day = true; why.push("kal → tomorrow"); }
    else if (/\b(aaj|aj|today|tonight)\b|आज/i.test(s)) { day = true; why.push("aaj → today"); }
    if (!day && /\b(turant|abhi|immediately|urgent(?:ly)?|asap|right now|stat)\b|तुरंत|अभी|फौरन/i.test(s)) {
      return { due: toLocalInput(new Date(now.getTime() + 30 * 60e3)), why: "“turant/abhi” → within 30 min" };
    }
    const c = clock(s);
    let h = null, mi = 0;
    if (c) { h = c.h; mi = c.mi; why.push(`${p2(h)}:${p2(mi)}`); }
    else if (AM_CTX.test(s)) { h = 9; why.push("subah/morning → 09:00"); }
    else if (/dopahar|dophar|afternoon|दोपहर/i.test(s)) { h = 14; why.push("dopahar → 14:00"); }
    else if (PM_CTX.test(s)) { h = 18; why.push("shaam → 18:00"); }
    else if (NIGHT_CTX.test(s)) { h = 21; why.push("raat → 21:00"); }
    if (h === null && !day) return { due: "", why: "" };
    if (h === null) { h = 18; why.push("end of day 18:00"); }
    d.setHours(h, mi, 0, 0);
    if (!day && d < now) d.setDate(d.getDate() + 1);
    return { due: toLocalInput(d), why: why.join(", ") };
  }

  function detectOwner(s) {
    const m = String(s).match(R.owner);
    if (!m) return "";
    const o = m[0].trim().toLowerCase();
    if (o === "agli shift" || o === "अगली shift" || o === "next shift") return "Next shift";
    const SPECIAL = { anm: "ANM", asha: "ASHA", rmo: "RMO", "it team": "IT team", store: "Store team" };
    if (SPECIAL[o]) return SPECIAL[o];
    if (/^dr[.\s]/.test(o)) return "Dr. " + cap(o.replace(/^dr\.?\s?/, ""));
    return cap(o);
  }

  /* ------------------------------------------------------------------
   * 5. Main parse
   * ------------------------------------------------------------------ */
  function parse(raw, now) {
    now = now ? new Date(now) : new Date();
    const priv = maskPHI(normDigits(String(raw || "")).replace(/\s+/g, " ").trim());
    const text = priv.text;
    const cl = splitClauses(text);
    const ncl = cl.map(normalize);
    const N = normalize(text);

    // category (patient-safety first)
    let category = "Incident", catWhy = "no strong cue — please review";
    const em = firstMatch(R.error, N), im = firstMatch(R.incident, N), hm = firstMatch(R.handover, N), am = firstMatch(R.alert, N);
    if (em) { category = "Error"; catWhy = `“${em}”`; }
    else if (im) { category = "Incident"; catWhy = `“${im}”`; }
    else if (hm) { category = "Handover"; catWhy = `“${hm}”`; }
    else if (am) { category = "Alert"; catWhy = `“${am}”`; }

    // severity (a suggestion — staff confirm)
    let severity = "Medium", sevWhy = "default — staff to confirm";
    const hi = firstMatch(R.high, N);
    if (hi && !R.negHigh.test(N)) { severity = "High"; sevWhy = `“${hi}”`; }
    else {
      const lo = firstMatch(R.low, N);
      if (lo) { severity = "Low"; sevWhy = `“${lo}”`; }
    }
    if (severity === "Low" && (category === "Error" || R.fall.test(N))) {
      severity = "Medium";
      sevWhy += ` → raised to Medium (${category === "Error" ? "errors" : "patient falls"} are never Low)`;
    }

    // follow-up: last actionable clause that is not already done / negated
    let follow = "", fi = -1, followWhy = "";
    for (let i = ncl.length - 1; i >= 0; i--) {
      const c = ncl[i];
      if (R.negFollow.test(c) || R.completed.test(c)) continue;
      const sm = firstMatch(R.strongFollow, c);
      if (sm) { follow = cl[i]; fi = i; followWhy = `“${sm}”`; break; }
    }
    const negatedFollow = !follow && R.negFollow.test(N);

    let summary = text;
    if (fi >= 0 && cl.length > 1) {
      summary = text.replace(cl[fi], " ").replace(/\s*,\s*,/g, ",").replace(/\s+([,.।])/g, "$1")
        .replace(/^[\s,;:.।-]+|[\s,;:-]+$/g, "").replace(/\s{2,}/g, " ").trim() || text;
    }
    if (summary.length > 240) summary = summary.slice(0, 237).replace(/\s+\S*$/, "") + "…";
    follow = follow.replace(/^[\s,;:-]+/, "").trim();
    follow = follow.charAt(0).toUpperCase() + follow.slice(1);

    const nFollow = fi >= 0 ? ncl[fi] : "";
    const dueInfo = detectDue(nFollow, now);
    const eventText = ncl.filter((c, i) => i !== fi).join(" ") || N;

    return {
      id: uid(),
      time: detectEventTime(eventText, now),
      unit: detectUnit(N),
      bed: detectBed(eventText) || detectBed(N),
      category, severity, summary, follow,
      owner: follow ? detectOwner(nFollow) : "",
      due: dueInfo.due,
      followStatus: follow ? "Pending" : (negatedFollow ? "Not required" : "Not set"),
      orig: text,
      privacy: priv.masked,
      why: {
        category: catWhy, severity: sevWhy,
        follow: follow ? followWhy + (dueInfo.why ? ` · due: ${dueInfo.why}` : "") : (negatedFollow ? "speaker said no follow-up is pending" : "")
      },
      verified: false, flagged: false,
      createdAt: now.toISOString()
    };
  }

  /* ------------------------------------------------------------------
   * 6. Validation shared by UI and tests
   * ------------------------------------------------------------------ */
  function issues(e, now) {
    now = now ? new Date(now) : new Date();
    const out = [], f = String(e.follow || "").trim();
    if (!String(e.unit || "").trim()) out.push("Unit missing");
    if (!String(e.summary || "").trim()) out.push("Summary empty");
    if (!f && (e.severity === "High" || (e.severity === "Medium" && e.followStatus !== "Not required"))) out.push("No follow-up action");
    if (f && (!e.followStatus || e.followStatus === "Not set")) out.push("Follow-up status not set");
    if (f && e.severity === "High" && !e.due && OPEN.includes(e.followStatus)) out.push("Due time missing");
    if (e.time && new Date(e.time).getTime() > now.getTime() + 3600e3) out.push("Event time in future");
    return out;
  }
  function hints(e) {
    const out = [];
    if (String(e.follow || "").trim() && OPEN.includes(e.followStatus) && !String(e.owner || "").trim()) out.push("Owner not assigned");
    return out;
  }
  function followState(e, now) {
    now = now ? new Date(now).getTime() : Date.now();
    if (!String(e.follow || "").trim() || e.followStatus === "Not required") return "none";
    if (e.followStatus === "Completed") return "done";
    if (e.due) {
      const t = new Date(e.due).getTime();
      if (!isNaN(t) && t < now) return "overdue";
      if (!isNaN(t) && t - now < 2 * 3600e3) return "soon";
    }
    return "open";
  }
  function fnv(s) {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(16).padStart(8, "0");
  }
  const fingerprint = e => fnv(JSON.stringify([e.time, e.unit, e.bed, e.category, e.severity, e.summary, e.follow, e.owner, e.due, e.followStatus]));

  return { CATS, SEVS, STATUSES, OPEN, parse, normalize, splitClauses, maskPHI, issues, hints, followState,
    fingerprint, fnv, toLocalInput, uid, detectUnit, detectDue };
});
