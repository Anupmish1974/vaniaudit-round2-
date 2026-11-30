/* VaniAudit app — offline-first, no backend, no API key. */
(function () {
"use strict";
const P = window.VaniParser;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const K = { entries: "vaniaudit.v2.entries", audit: "vaniaudit.v2.audit", settings: "vaniaudit.v2.settings", legacy: "vaniaudit.v1" };
const LABEL = { time: "Event time", unit: "Unit", bed: "Bed", category: "Category", severity: "Severity", summary: "Summary",
  follow: "Follow-up", owner: "Owner", due: "Due", followStatus: "Status" };

let entries = [], audit = [], tab = "log", showCsv = false, fresh = new Set();
let settings = { name: "", lang: "hi-IN", site: "", shift: "Night (20:00–08:00)", window: "12", unit: "" };

/* ---------------- storage ---------------- */
function read(k, f) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? f; } catch (e) { return f; } }
function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { toast("Could not save — browser storage is full or blocked"); } }
const saveEntries = () => write(K.entries, entries);
const saveSettings = () => write(K.settings, settings);
const saveAudit = () => write(K.audit, audit);

function sanitize(e) {
  const s = v => String(v ?? "");
  const okDate = v => s(v) && !isNaN(new Date(s(v)).getTime());
  const w = e.why && typeof e.why === "object" ? e.why : {};
  return {
    id: /^[\w-]{1,64}$/.test(s(e.id)) ? s(e.id) : P.uid(),
    time: okDate(e.time) ? s(e.time).slice(0, 16) : P.toLocalInput(new Date()),
    unit: s(e.unit).slice(0, 80), bed: s(e.bed).slice(0, 20),
    category: P.CATS.includes(e.category) ? e.category : "Incident",
    severity: P.SEVS.includes(e.severity) ? e.severity : "Medium",
    summary: s(e.summary).slice(0, 1000), follow: s(e.follow).slice(0, 1000), owner: s(e.owner).slice(0, 80),
    due: okDate(e.due) ? s(e.due).slice(0, 16) : "",
    followStatus: P.STATUSES.includes(e.followStatus) ? e.followStatus : (e.follow ? "Pending" : "Not set"),
    orig: s(e.orig).slice(0, 3000),
    why: { category: s(w.category).slice(0, 160), severity: s(w.severity).slice(0, 160), follow: s(w.follow).slice(0, 160) },
    privacy: Array.isArray(e.privacy) ? e.privacy.map(s).slice(0, 10) : [],
    verified: e.verified === true, verifiedBy: s(e.verifiedBy).slice(0, 80), verifiedAt: s(e.verifiedAt),
    flagged: e.flagged === true, createdBy: s(e.createdBy).slice(0, 80),
    createdAt: okDate(e.createdAt) ? s(e.createdAt) : new Date().toISOString(), completedAt: s(e.completedAt)
  };
}
function load() {
  let raw = read(K.entries, null);
  if (!Array.isArray(raw)) raw = read(K.legacy, []);
  entries = (Array.isArray(raw) ? raw : []).map(sanitize);
  audit = read(K.audit, []); if (!Array.isArray(audit)) audit = [];
  settings = Object.assign(settings, read(K.settings, {}));
  saveEntries();
}

/* ---------------- helpers ---------------- */
function toast(t) { const el = $("toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("on"), 2600); }
function setMsg(t, kind) { const m = $("msg"); m.textContent = t; m.className = "msg" + (kind ? " " + kind : ""); }
const fmt = v => { const d = new Date(v); if (isNaN(d)) return "—"; return d.toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: true }); };
const fmtTime = v => { const d = new Date(v); if (isNaN(d)) return "—"; return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true }); };
function rel(v, now = Date.now()) {
  const t = new Date(v).getTime(); if (isNaN(t)) return "";
  let m = Math.round((t - now) / 60000); const late = m < 0; m = Math.abs(m);
  const txt = m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h ${m % 60 ? (m % 60) + " min" : ""}`.trim() : `${Math.round(m / 1440)} d`;
  return late ? `overdue by ${txt}` : `in ${txt}`;
}
const short = (v, n = 60) => { const s = String(v ?? ""); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
const actor = () => settings.name.trim() || "Unnamed staff";
const isOpen = e => e.follow.trim() && P.OPEN.includes(e.followStatus);
const label = e => `${e.unit || "No unit"}${e.bed ? " · Bed " + e.bed : ""} — ${e.category}`;

/* ---------------- tamper-evident audit chain ---------------- */
function fnvHash(s) { return "fnv1a-" + P.fnv(s) + P.fnv(s.split("").reverse().join("")); }
async function digest(s, alg) {
  if (alg === "SHA-256" && window.crypto && crypto.subtle) {
    const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
  }
  return fnvHash(s);
}
const canon = ev => JSON.stringify([ev.seq, ev.ts, ev.actor, ev.action, ev.entryId, ev.detail, ev.prevHash]);
let chainQ = Promise.resolve();
function logEvent(action, entryId, detail) {
  chainQ = chainQ.then(async () => {
    const prev = audit.length ? audit[audit.length - 1].hash : "GENESIS";
    const alg = window.crypto && crypto.subtle ? "SHA-256" : "FNV";
    const ev = { seq: audit.length + 1, ts: new Date().toISOString(), actor: actor(), action, entryId: entryId || "", detail: String(detail || ""), prevHash: prev, alg };
    ev.hash = await digest(canon(ev), alg);
    audit.push(ev); saveAudit();
    if (tab === "audit") renderAudit();
  }).catch(() => {});
  return chainQ;
}
async function verifyChain(list) {
  let prev = "GENESIS";
  for (const ev of list) {
    if (ev.prevHash !== prev) return { ok: false, at: ev.seq };
    const h = await digest(canon(ev), ev.alg);
    if (h !== ev.hash) return { ok: false, at: ev.seq };
    prev = ev.hash;
  }
  return { ok: true, count: list.length };
}

/* ---------------- logging records ---------------- */
function addFromText(txt) {
  const lines = txt.split(/\n+/).map(s => s.trim()).filter(Boolean);
  if (!lines.length) { setMsg("Type or speak an update first.", "err"); $("inp").focus(); return 0; }
  const now = new Date(); fresh = new Set();
  let masked = 0;
  lines.forEach(l => {
    const e = sanitize(Object.assign(P.parse(l, now), { createdBy: settings.name }));
    entries.push(e); fresh.add(e.id); masked += e.privacy.length;
    logEvent("Created", e.id, `${label(e)} / ${e.severity}${e.privacy.length ? " · masked: " + e.privacy.join(", ") : ""}`);
  });
  ["fq", "fu", "fc", "fs", "ft"].forEach(id => { $(id).value = ""; });
  saveEntries(); render();
  const first = document.querySelector(".entry.fresh"); if (first) first.scrollIntoView({ behavior: "smooth", block: "center" });
  setMsg(`${lines.length} record${lines.length > 1 ? "s" : ""} logged. Check the suggestions, fix anything wrong, then verify.${masked ? " Identifiers were masked." : ""}`, "good");
  return lines.length;
}
$("add").onclick = () => { if (addFromText($("inp").value)) { $("inp").value = ""; toast("Logged — please review"); } };
$("inp").addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); $("add").click(); } });
$("clr").onclick = () => { $("inp").value = ""; setMsg(""); $("inp").focus(); };

const EX = [
  "ICU bed 4 pe wrong dose diya gaya, nurse ne turant doctor ko inform kiya. Kal subah dose chart dobara check karna hai.",
  "Pharmacy mein insulin stock 2 vials bacha hai, store team ko aaj 5 baje tak restock karna hai.",
  "Night shift handover: Ward 5 mein 12 patients stable, bed 9 ka IV change morning team ko check karna hai.",
  "आईसीयू बेड 2 का ऑक्सीजन सिलेंडर खत्म होने वाला है, बायोमेडिकल टीम को तुरंत बदलना है।",
  "Ward 3 mein bed 7 ka patient gir gaya, sir pe halki chot hai. Doctor ko abhi check karna hai.",
  "OPD mein patient ko मामूली rash hua, doctor review required.",
  "Ward 2 mein patient ko galat injection lag gaya, sister ne turant doctor ko bataya."
];
$("examples").innerHTML = '<span class="hint">Try:</span>' + EX.map((t, i) => `<button class="chip" type="button" data-i="${i}">${esc(short(t, 48))}</button>`).join("");
$("examples").onclick = e => { const b = e.target.closest(".chip"); if (!b) return; const ta = $("inp"); ta.value += (ta.value ? "\n" : "") + EX[+b.dataset.i]; ta.focus(); };
$("demo").onclick = () => {
  const now = new Date(); fresh = new Set();
  EX.forEach(t => { const e = sanitize(Object.assign(P.parse(t, now), { createdBy: settings.name || "Demo" })); entries.push(e); fresh.add(e.id); logEvent("Created", e.id, `${label(e)} / ${e.severity} (demo)`); });
  saveEntries(); render(); toast(`${EX.length} demo records added`);
};
$("exportJson").onclick = () => download(`vaniaudit-backup-${P.toLocalInput(new Date()).slice(0, 10)}.json`, JSON.stringify({ app: "VaniAudit", version: 2, exportedAt: new Date().toISOString(), entries, audit }, null, 2), "application/json");

function arm(btn, label, fn) {
  if (btn.dataset.arm) { delete btn.dataset.arm; btn.classList.remove("armed"); btn.textContent = label; fn(); return; }
  btn.dataset.arm = 1; btn.classList.add("armed"); btn.textContent = "Tap again to confirm";
  setTimeout(() => { if (btn.isConnected && btn.dataset.arm) { delete btn.dataset.arm; btn.classList.remove("armed"); btn.textContent = label; } }, 3000);
}
$("wipe").onclick = function () { arm(this, "Reset all data", () => { entries = []; audit = []; fresh = new Set(); saveEntries(); saveAudit(); render(); renderAudit(); toast("All records and the audit log were reset"); }); };

/* ---------------- editing ---------------- */
function updateField(e, f, to) {
  const from = e[f]; if (from === to) return;
  e[f] = to;
  if (f === "follow") {
    if (to.trim() && e.followStatus === "Not set") e.followStatus = "Pending";
    if (!to.trim() && P.OPEN.includes(e.followStatus)) e.followStatus = "Not set";
  }
  if (f === "followStatus") e.completedAt = to === "Completed" ? new Date().toISOString() : "";
  logEvent(f === "followStatus" ? "Status changed" : "Edited", e.id, `${LABEL[f]}: “${short(from, 50)}” → “${short(to, 50)}”`);
  if (e.verified) { e.verified = false; e.verifiedBy = ""; logEvent("Unverified", e.id, "Automatically unverified because the record changed"); }
  saveEntries(); render();
}
$("list").addEventListener("change", ev => {
  const f = ev.target.dataset.f; if (!f) return;
  const e = entries.find(x => x.id === ev.target.closest(".entry").dataset.id);
  if (e) updateField(e, f, ev.target.value);
});
$("list").addEventListener("click", ev => {
  const b = ev.target.closest("[data-a]"); if (!b) return;
  const i = entries.findIndex(x => x.id === b.closest(".entry").dataset.id); if (i < 0) return;
  const e = entries[i], a = b.dataset.a;
  if (a === "ver") {
    if (!e.verified) {
      const is = P.issues(e);
      if (is.length) { toast("Fix before verifying: " + is.join(", ")); return; }
      e.verified = true; e.verifiedBy = actor(); e.verifiedAt = new Date().toISOString();
      logEvent("Verified", e.id, `${label(e)} · record fingerprint ${P.fingerprint(e)}`);
      if (!settings.name.trim()) toast("Verified. Add your name in “Logged by” so verifications are attributed.");
    } else { e.verified = false; e.verifiedBy = ""; logEvent("Unverified", e.id, label(e)); }
  }
  if (a === "flag") { e.flagged = !e.flagged; logEvent(e.flagged ? "Flagged" : "Unflagged", e.id, label(e)); }
  if (a === "del") { arm(b, "✕", () => { entries.splice(i, 1); logEvent("Deleted", e.id, `${label(e)}: ${short(e.summary, 80)}`); saveEntries(); render(); toast("Record deleted — kept in the audit trail"); }); return; }
  saveEntries(); render();
});

/* ---------------- filters + stats ---------------- */
function filtered() {
  const q = $("fq").value.trim().toLowerCase(), u = $("fu").value, c = $("fc").value, s = $("fs").value, t = $("ft").value;
  return entries.filter(e => {
    if (u && e.unit !== u) return false; if (c && e.category !== c) return false; if (s && e.severity !== s) return false;
    if (t === "flag" && !(e.flagged || P.issues(e).length)) return false;
    if (t === "unver" && e.verified) return false;
    if (t === "ver" && !e.verified) return false;
    if (t === "open" && !isOpen(e)) return false;
    if (q && !`${e.unit} ${e.bed} ${e.category} ${e.severity} ${e.summary} ${e.follow} ${e.owner} ${e.orig}`.toLowerCase().includes(q)) return false;
    return true;
  }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}
function unitOptions(sel, cur) {
  const units = [...new Set(entries.map(e => e.unit).filter(Boolean))].sort();
  sel.innerHTML = '<option value="">All units</option>' + units.map(u => `<option${u === cur ? " selected" : ""}>${esc(u)}</option>`).join("");
}
function statTiles(list, now = Date.now()) {
  const hi = list.filter(e => e.severity === "High").length;
  const att = list.filter(e => e.flagged || P.issues(e).length).length;
  const open = list.filter(isOpen).length;
  const late = list.filter(e => P.followState(e, now) === "overdue").length;
  const ver = list.filter(e => e.verified).length;
  return `<div class="stat"><b>${list.length}</b><span>Records</span></div>
  <div class="stat hi"><b>${hi}</b><span>High severity</span></div>
  <div class="stat md"><b>${att}</b><span>Need attention</span></div>
  <div class="stat"><b>${open}</b><span>Open follow-ups</span></div>
  <div class="stat hi"><b>${late}</b><span>Overdue</span></div>
  <div class="stat lo"><b>${ver}/${list.length}</b><span>Verified</span></div>`;
}

/* ---------------- render: log ---------------- */
function entryCard(e, now) {
  const is = P.issues(e, now), hs = P.hints(e), fs = P.followState(e, now);
  const opt = (arr, v) => arr.map(x => `<option${x === v ? " selected" : ""}>${esc(x)}</option>`).join("");
  const why = [
    e.why.category && `<span><b>Category</b> ← ${esc(e.why.category)}</span>`,
    e.why.severity && `<span><b>Severity</b> ← ${esc(e.why.severity)}</span>`,
    e.why.follow && `<span><b>Follow-up</b> ← ${esc(e.why.follow)}</span>`
  ].filter(Boolean).join("");
  return `<article class="entry sev-${e.severity}${e.verified ? " verified" : ""}${e.flagged ? " flagged" : ""}${fresh.has(e.id) ? " fresh" : ""}" data-id="${esc(e.id)}">
  <div class="head">
    <div class="badges">
      <span class="badge ${e.severity}">${e.severity}</span><span class="badge">${e.category}</span>
      ${fs === "overdue" ? `<span class="badge late">Overdue</span>` : fs === "soon" ? `<span class="badge soon">Due ${esc(rel(e.due, now))}</span>` : ""}
      ${e.verified ? `<span class="badge ok">✓ Verified by ${esc(e.verifiedBy || "staff")}</span>` : ""}
      ${e.flagged ? `<span class="badge issue">⚑ Flagged</span>` : ""}
      ${e.privacy.length ? `<span class="badge priv" title="${esc(e.privacy.join(", "))}">🔒 Masked: ${esc(e.privacy.join(", "))}</span>` : ""}
      ${is.map(i => `<span class="badge issue">⚠ ${esc(i)}</span>`).join("")}
      ${hs.map(i => `<span class="badge hint">${esc(i)}</span>`).join("")}
    </div>
    <div class="actions">
      <button class="btn sm${e.verified ? "" : " pri"}" type="button" data-a="ver">${e.verified ? "Unverify" : "✓ Verify"}</button>
      <button class="btn sm" type="button" data-a="flag">${e.flagged ? "Unflag" : "⚑ Flag"}</button>
      <button class="btn sm danger" type="button" data-a="del" aria-label="Delete record">✕</button>
    </div>
  </div>
  <div class="grid">
    <div class="fld"><label>Event time</label><input type="datetime-local" data-f="time" value="${esc(e.time)}"></div>
    <div class="fld${e.unit.trim() ? "" : " miss"}"><label>Unit / ward</label><input data-f="unit" value="${esc(e.unit)}" placeholder="e.g. Ward 3"></div>
    <div class="fld"><label>Bed</label><input data-f="bed" value="${esc(e.bed)}" placeholder="—"></div>
    <div class="fld"><label>Category</label><select data-f="category">${opt(P.CATS, e.category)}</select></div>
    <div class="fld"><label>Severity (suggested)</label><select data-f="severity">${opt(P.SEVS, e.severity)}</select></div>
    <div class="fld"><label>Follow-up status</label><select data-f="followStatus">${opt(P.STATUSES, e.followStatus)}</select></div>
    <div class="fld"><label>Owner</label><input data-f="owner" value="${esc(e.owner)}" placeholder="Who will do it?"></div>
    <div class="fld"><label>Due</label><input type="datetime-local" data-f="due" value="${esc(e.due)}"></div>
    <div class="fld w2${e.summary.trim() ? "" : " miss"}"><label>Summary</label><textarea data-f="summary">${esc(e.summary)}</textarea></div>
    <div class="fld w2"><label>Follow-up action</label><textarea data-f="follow" placeholder="Kya karna hai?">${esc(e.follow)}</textarea></div>
  </div>
  ${why ? `<div class="why">${why}</div>` : ""}
  <div class="orig"><span>🎙 As spoken:</span>${esc(e.orig)}</div>
  </article>`;
}
function render() {
  const now = Date.now();
  unitOptions($("fu"), $("fu").value);
  const list = filtered();
  $("stats").innerHTML = statTiles(entries, now);
  if (!list.length) {
    $("list").innerHTML = entries.length
      ? `<div class="empty">No records match these filters.</div>`
      : `<div class="empty"><b>Your shift log is empty.</b><ol><li>Tap the mic and speak an update — or tap a “Try” example.</li><li>Check the suggested unit, severity, owner and due time.</li><li>Verify, then open Handover to share the SBAR summary.</li></ol></div>`;
  } else $("list").innerHTML = list.map(e => entryCard(e, now)).join("");
  const open = entries.filter(isOpen), late = open.filter(e => P.followState(e, now) === "overdue").length;
  const c = $("tabTaskCount"); c.hidden = !open.length; c.textContent = late ? `${late} late` : open.length; c.className = "count" + (late ? "" : " calm");
  if (tab === "tasks") renderTasks();
  if (tab === "handover") renderHandover();
  setTimeout(() => { fresh = new Set(); }, 2500);
}
["fq", "fu", "fc", "fs", "ft"].forEach(id => $(id).addEventListener("input", render));

/* ---------------- render: follow-ups ---------------- */
function renderTasks() {
  const now = Date.now();
  const rank = { overdue: 0, soon: 1, open: 2 }, sevR = { High: 0, Medium: 1, Low: 2 };
  const open = entries.filter(isOpen).sort((a, b) => {
    const sa = P.followState(a, now), sb = P.followState(b, now);
    if (rank[sa] !== rank[sb]) return rank[sa] - rank[sb];
    const da = a.due ? new Date(a.due).getTime() : Infinity, db = b.due ? new Date(b.due).getTime() : Infinity;
    return da - db || sevR[a.severity] - sevR[b.severity];
  });
  const done = entries.filter(e => e.follow.trim() && e.followStatus === "Completed").sort((a, b) => (b.completedAt || "").localeCompare(a.completedAt || ""));
  const late = open.filter(e => P.followState(e, now) === "overdue").length;
  const soon = open.filter(e => P.followState(e, now) === "soon").length;
  $("taskStats").innerHTML = `<div class="stat"><b>${open.length}</b><span>Open</span></div><div class="stat hi"><b>${late}</b><span>Overdue</span></div>
    <div class="stat md"><b>${soon}</b><span>Due within 2 h</span></div><div class="stat"><b>${open.filter(e => !e.owner.trim()).length}</b><span>No owner</span></div>
    <div class="stat lo"><b>${done.length}</b><span>Completed</span></div>`;
  const card = (e, isDone) => {
    const fs = P.followState(e, now);
    return `<div class="task ${fs}" data-id="${esc(e.id)}">
      <div class="task-main">
        <div class="task-title">${esc(e.follow)}</div>
        <div class="task-meta"><span class="badge ${e.severity}">${e.severity}</span><span>${esc(e.unit || "No unit")}${e.bed ? " · Bed " + esc(e.bed) : ""}</span>
          <span>Owner: ${esc(e.owner || "not assigned")}</span>
          <span class="${fs === "overdue" ? "late" : ""}">${isDone ? "Completed " + esc(fmt(e.completedAt)) : e.due ? `Due ${esc(fmt(e.due))} (${esc(rel(e.due, now))})` : "No due time"}</span>
          ${isDone ? "" : `<span>${esc(e.followStatus)}</span>`}</div>
        <div class="task-ctx">${esc(short(e.summary, 160))}</div>
      </div>
      <div class="task-act">${isDone ? `<button class="btn sm" type="button" data-t="Pending">Reopen</button>`
        : `${e.followStatus !== "In progress" ? `<button class="btn sm" type="button" data-t="In progress">Start</button>` : ""}<button class="btn sm pri" type="button" data-t="Completed">Mark done</button>`}</div>
    </div>`;
  };
  $("taskList").innerHTML = open.length ? open.map(e => card(e, false)).join("") : `<div class="empty">No open follow-ups. Anything ending in “karna hai”, “check kare” or “required” shows up here.</div>`;
  $("doneList").innerHTML = done.length ? done.slice(0, 20).map(e => card(e, true)).join("") : `<div class="hint">Nothing completed yet.</div>`;
}
["taskList", "doneList"].forEach(id => $(id).addEventListener("click", ev => {
  const b = ev.target.closest("[data-t]"); if (!b) return;
  const e = entries.find(x => x.id === b.closest(".task").dataset.id); if (!e) return;
  updateField(e, "followStatus", b.dataset.t);
  toast(b.dataset.t === "Completed" ? "Marked done" : b.dataset.t === "In progress" ? "Started" : "Reopened");
}));

/* ---------------- handover (SBAR) ---------------- */
function handoverList() {
  const now = Date.now(), w = settings.window, cutoff = w === "all" ? null : now - (+w) * 3600e3;
  return entries.filter(e => (!settings.unit || e.unit === settings.unit) &&
    (!cutoff || new Date(e.time).getTime() >= cutoff || new Date(e.createdAt).getTime() >= cutoff || isOpen(e)))
    .sort((a, b) => new Date(a.time) - new Date(b.time));
}
function buildSBAR(list) {
  const now = Date.now(), L = [];
  const where = e => `${e.unit || "Unit?"}${e.bed ? " bed " + e.bed : ""}`;
  const count = c => list.filter(e => e.category === c).length;
  const open = list.filter(isOpen).sort((a, b) => (a.due ? new Date(a.due) : Infinity) - (b.due ? new Date(b.due) : Infinity));
  const late = open.filter(e => P.followState(e, now) === "overdue");
  const issuesList = list.filter(e => P.issues(e, now).length);
  L.push("VANIAUDIT SHIFT HANDOVER (SBAR)");
  L.push(`Site: ${settings.site || "—"} | Shift: ${settings.shift} | Handed over by: ${actor()}`);
  L.push(`Generated: ${new Date().toLocaleString("en-IN")} | Covers: ${settings.window === "all" ? "all records" : "last " + settings.window + " h"} + all open follow-ups | Unit: ${settings.unit || "all"}`);
  L.push("");
  L.push("S — SITUATION");
  L.push(`• ${list.length} records: ${count("Error")} errors, ${count("Incident")} incidents, ${count("Alert")} alerts, ${count("Handover")} handover notes`);
  L.push(`• ${list.filter(e => e.severity === "High").length} high severity | ${open.length} open follow-ups (${late.length} overdue) | ${list.filter(e => e.verified).length}/${list.length} verified`);
  L.push("");
  L.push("B — BACKGROUND (what happened)");
  if (!list.length) L.push("• No records in this window.");
  list.forEach(e => L.push(`• ${fmtTime(e.time)} ${where(e)} — ${e.category}/${e.severity}: ${e.summary}${e.verified ? "" : " (not verified)"}`));
  L.push("");
  L.push("A — ASSESSMENT (watch closely)");
  const hi = list.filter(e => e.severity === "High"), al = list.filter(e => e.category === "Alert" && e.severity !== "High");
  if (!hi.length && !al.length && !issuesList.length) L.push("• Nothing high-risk recorded.");
  hi.forEach(e => L.push(`• HIGH — ${where(e)}: ${e.summary}`));
  al.forEach(e => L.push(`• Alert — ${where(e)}: ${e.summary}`));
  issuesList.forEach(e => L.push(`• Incomplete record — ${where(e)}: ${P.issues(e, now).join(", ")}`));
  L.push("");
  L.push("R — RECOMMENDATION (next shift must do)");
  if (!open.length) L.push("• No open follow-ups.");
  open.forEach((e, i) => {
    const fs = P.followState(e, now);
    L.push(`${i + 1}. ${fs === "overdue" ? "[OVERDUE] " : ""}${e.follow} — ${e.owner || "owner not assigned"} — ${e.due ? "due " + fmt(e.due) : "no due time"} — ${where(e)} [${e.followStatus}]`);
  });
  const done = list.filter(e => e.follow.trim() && e.followStatus === "Completed");
  if (done.length) { L.push(""); L.push("Completed this shift"); done.forEach(e => L.push(`✓ ${e.follow} — ${where(e)}`)); }
  L.push("");
  L.push("Prototype record. Severity and follow-ups are suggestions reviewed by staff, not clinical decisions.");
  return L.join("\n");
}
function buildCsv(list) {
  const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const head = ["Event time", "Unit", "Bed", "Category", "Severity", "Summary", "Follow-up action", "Owner", "Due", "Follow-up status", "Verified", "Verified by", "Flagged", "Issues", "Masked identifiers", "Logged by", "As spoken"];
  const rows = list.map(e => [e.time.replace("T", " "), e.unit, e.bed, e.category, e.severity, e.summary, e.follow, e.owner, e.due.replace("T", " "), e.followStatus,
    e.verified ? "Yes" : "No", e.verifiedBy, e.flagged ? "Yes" : "No", P.issues(e).join("; "), e.privacy.join("; "), e.createdBy, e.orig].map(q).join(","));
  return [head.map(q).join(","), ...rows].join("\r\n");
}
function renderHandover() {
  unitOptions($("hUnit"), settings.unit);
  const list = handoverList();
  $("hStats").innerHTML = statTiles(list);
  $("out").textContent = showCsv ? buildCsv(list) : buildSBAR(list);
}
function download(name, text, type) {
  const blob = new Blob([type === "text/csv" ? "﻿" + text : text], { type: type + ";charset=utf-8" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
async function copy(text, what) {
  try { await navigator.clipboard.writeText(text); toast(what + " copied"); return; } catch (e) {}
  try { const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
    const ok = document.execCommand("copy"); ta.remove(); if (ok) { toast(what + " copied"); return; } } catch (e) {}
  toast("Copy was blocked — select the text and copy it manually");
}
$("hWindow").onchange = e => { settings.window = e.target.value; saveSettings(); renderHandover(); };
$("hUnit").onchange = e => { settings.unit = e.target.value; saveSettings(); renderHandover(); };
$("hShift").onchange = e => { settings.shift = e.target.value; saveSettings(); renderHandover(); };
$("hSite").oninput = e => { settings.site = e.target.value; saveSettings(); renderHandover(); };
$("cpSum").onclick = () => { const t = buildSBAR(handoverList()); copy(t, "Handover"); logEvent("Handover copied", "", `${handoverList().length} records`); };
$("share").onclick = async () => {
  const t = buildSBAR(handoverList());
  logEvent("Handover shared", "", `${handoverList().length} records`);
  if (navigator.share) { try { await navigator.share({ title: "VaniAudit shift handover", text: t }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
  window.open("https://wa.me/?text=" + encodeURIComponent(t), "_blank", "noopener");
};
$("dlCsv").onclick = () => { download(`vaniaudit-${P.toLocalInput(new Date()).slice(0, 10)}.csv`, buildCsv(handoverList()), "text/csv"); toast("CSV downloaded"); };
$("showCsv").onclick = function () { showCsv = !showCsv; this.textContent = showCsv ? "Show SBAR" : "Show CSV"; renderHandover(); };
$("speak").onclick = function () {
  if (!("speechSynthesis" in window)) { toast("Read aloud isn't supported in this browser"); return; }
  if (speechSynthesis.speaking) { speechSynthesis.cancel(); this.textContent = "Read aloud"; return; }
  const text = buildSBAR(handoverList()).replace(/[•✓|—]/g, " ").replace(/\bS\s+SITUATION/, "Situation").replace(/\bB\s+BACKGROUND/, "Background").replace(/\bA\s+ASSESSMENT/, "Assessment").replace(/\bR\s+RECOMMENDATION/, "Recommendation");
  const u = new SpeechSynthesisUtterance(text);
  const v = speechSynthesis.getVoices().find(x => /en-IN|hi-IN/i.test(x.lang)); if (v) u.voice = v; u.lang = v ? v.lang : "en-IN"; u.rate = 1;
  u.onend = u.onerror = () => { this.textContent = "Read aloud"; };
  speechSynthesis.speak(u); this.textContent = "Stop reading";
};

/* ---------------- audit view ---------------- */
async function renderAudit() {
  const el = $("chain");
  if (!audit.length) { el.className = "chain"; el.textContent = "No events yet. Log a record to start the chain."; }
  else {
    const r = await verifyChain(audit);
    el.className = "chain " + (r.ok ? "ok" : "bad");
    el.textContent = r.ok ? `✓ Chain intact — ${r.count} events, each linked to the previous by ${audit[audit.length - 1].alg === "SHA-256" ? "SHA-256" : "a fallback hash (open over HTTPS for SHA-256)"}.`
      : `✗ Chain broken at event #${r.at}. A stored event was changed or removed.`;
  }
  const byId = Object.fromEntries(entries.map(e => [e.id, e]));
  $("auditList").innerHTML = audit.slice().reverse().slice(0, 300).map(ev => `<li>
    <span class="seq">#${ev.seq}</span><span><span class="act">${esc(ev.action)}</span> · ${esc(ev.actor)} · ${esc(fmt(ev.ts))}${ev.entryId && !byId[ev.entryId] && ev.action !== "Deleted" ? " · record since deleted" : ""}</span>
    <span class="hash" title="${esc(ev.hash)}">${esc(String(ev.hash).slice(0, 10))}</span>
    <span class="det">${esc(ev.detail)}</span></li>`).join("");
}
$("verifyChain").onclick = async () => { await chainQ; await renderAudit(); toast("Chain checked"); };
$("tamper").onclick = async () => {
  await chainQ;
  const out = $("tamperOut"); out.hidden = false;
  if (audit.length < 2) { out.textContent = "Log at least two records first, then run the tamper test."; return; }
  const copyList = JSON.parse(JSON.stringify(audit)), k = Math.floor(copyList.length / 2);
  copyList[k].detail += " (quietly edited)";
  const r = await verifyChain(copyList);
  out.textContent = r.ok ? "Tamper test did not detect the change." :
    `Tamper test: we secretly edited event #${copyList[k].seq} in a copy of the log. Detected — the chain breaks at event #${r.at}. Your real log was not changed.`;
};
$("dlAudit").onclick = () => download(`vaniaudit-audit-${P.toLocalInput(new Date()).slice(0, 10)}.json`, JSON.stringify(audit, null, 2), "application/json");

/* ---------------- tabs ---------------- */
function setTab(t) {
  tab = t;
  document.querySelectorAll(".tabs button").forEach(b => { const on = b.dataset.tab === t; b.classList.toggle("on", on); if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  document.querySelectorAll(".view").forEach(v => { v.hidden = v.id !== "view-" + t; });
  if (t === "tasks") renderTasks();
  if (t === "handover") renderHandover();
  if (t === "audit") renderAudit();
  if (t === "log") render();
  window.scrollTo({ top: 0 });
}
document.querySelector(".tabs").addEventListener("click", e => { const b = e.target.closest("[data-tab]"); if (b) setTab(b.dataset.tab); });

/* ---------------- voice capture (Web Speech API) ---------------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, listening = false, userStop = false, base = "", acc = "", session = "", restarts = 0;
function micUI(on) {
  listening = on; const m = $("mic");
  m.classList.toggle("rec", on); m.setAttribute("aria-pressed", on); m.setAttribute("aria-label", on ? "Stop voice capture" : "Start voice capture");
  $("live").hidden = !on;
}
function startRec(isFresh) {
  if (isFresh) { const v = $("inp").value; base = v + (v && !/\s$/.test(v) ? " " : ""); acc = ""; session = ""; restarts = 0; userStop = false; }
  rec = new SR(); rec.lang = $("lang").value; rec.interimResults = true; rec.continuous = true; rec.maxAlternatives = 1;
  rec.onresult = e => {
    const finals = []; let interim = "";
    for (let i = 0; i < e.results.length; i++) {
      const t = e.results[i][0].transcript.trim(); if (!t) continue;
      if (e.results[i].isFinal) finals.push(t); else interim += (interim ? " " : "") + t;
    }
    // Android Chrome repeats earlier text inside later results — de-duplicate.
    let s = "";
    finals.forEach(p => { const lp = p.toLowerCase(), ls = s.toLowerCase(); if (!s) s = p; else if (lp.startsWith(ls)) s = p; else if (!ls.endsWith(lp)) s += " " + p; });
    if (interim && s && interim.toLowerCase().startsWith(s.toLowerCase())) interim = interim.slice(s.length).trim();
    session = s;
    $("inp").value = base + [acc, s, interim].filter(Boolean).join(" ");
    $("liveText").textContent = interim ? "Hearing: " + short(interim, 70) : "Listening… tap the mic again to stop";
  };
  rec.onerror = e => {
    if (e.error === "not-allowed" || e.error === "service-not-allowed") { userStop = true; setMsg("Microphone permission is blocked. Allow it in the browser’s site settings, or dictate with Wispr Flow / your keyboard’s mic into the box.", "err"); }
    else if (e.error === "network") { userStop = true; setMsg("Browser speech needs an internet connection. Dictate with your keyboard’s mic instead, then tap Log it.", "err"); }
    else if (e.error === "audio-capture") { userStop = true; setMsg("No microphone was found on this device.", "err"); }
  };
  rec.onend = () => {
    acc = [acc, session].filter(Boolean).join(" "); session = "";
    if (listening && !userStop && restarts < 8) { restarts++; try { startRec(false); return; } catch (err) {} }
    micUI(false);
    if (!$("msg").classList.contains("err")) setMsg($("inp").value.trim() ? "Transcript ready. Check the words, then tap Log it." : "Nothing was heard. Try again a little closer to the mic.", $("inp").value.trim() ? "good" : "err");
  };
  rec.start(); micUI(true);
}
$("mic").onclick = () => {
  if (!SR) { setMsg("This browser can’t transcribe live. Use Chrome or Edge — or dictate with Wispr Flow / your keyboard’s mic (Win+H, or the 🎙 on your phone keyboard) into the box.", "err"); $("inp").focus(); return; }
  if (listening) { userStop = true; try { rec && rec.stop(); } catch (e) {} return; }
  try { setMsg("Listening — speak your update, then tap the mic again to stop."); startRec(true); }
  catch (err) { micUI(false); setMsg("The microphone could not start. Dictate with Wispr Flow or your keyboard’s mic instead.", "err"); }
};
$("lang").onchange = e => { settings.lang = e.target.value; saveSettings(); };
$("staffName").oninput = e => { settings.name = e.target.value.slice(0, 60); saveSettings(); };

/* ---------------- connectivity + offline ---------------- */
function net() { const p = $("netPill"); p.textContent = navigator.onLine ? "Online" : "Offline — still saving"; p.className = "pill" + (navigator.onLine ? "" : " off"); }
addEventListener("online", net); addEventListener("offline", net);
if ("serviceWorker" in navigator && (location.protocol === "https:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) {
  navigator.serviceWorker.register("sw.js").then(() => { $("swPill").hidden = false; }).catch(() => {});
}
setInterval(() => { if (!document.activeElement || !document.activeElement.closest(".entry")) { if (tab === "log") render(); else if (tab === "tasks") renderTasks(); } }, 60000);

/* ---------------- boot ---------------- */
load();
$("lang").value = settings.lang; $("staffName").value = settings.name;
$("hWindow").value = settings.window; $("hShift").value = settings.shift; $("hSite").value = settings.site;
net(); render();
})();
