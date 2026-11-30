(function(){
"use strict";
const CATS=["Incident","Error","Alert","Handover"], SEVS=["Low","Medium","High"];
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let entries=[]; let showCsvMode=false;
const KEY="vaniaudit.v1";
function load(){
  try{entries=JSON.parse(localStorage.getItem(KEY)||"[]")}catch(e){entries=[]}
  // Backward-compatible migration for entries created by VaniAudit v1.
  entries=entries.map(e=>{
    const id=String(e.id||"");
    const allowedStatus=["Not set","Pending","In progress","Completed","Not required"];
    const time=String(e.time||"");
    return {
      id:/^[a-zA-Z0-9_-]{1,64}$/.test(id)?id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),
      time:!isNaN(new Date(time).getTime())?time:toLocalInput(new Date()),
      unit:String(e.unit||"").slice(0,80),
      category:CATS.includes(e.category)?e.category:"Incident",
      severity:SEVS.includes(e.severity)?e.severity:"Medium",
      summary:String(e.summary||"").slice(0,1000),
      follow:String(e.follow||"").slice(0,1000),
      orig:String(e.orig||"").slice(0,3000),
      verified:e.verified===true,flagged:e.flagged===true,
      followStatus:allowedStatus.includes(e.followStatus)?e.followStatus:(e.follow?"Pending":"Not set"),
      createdAt:e.createdAt||time||new Date().toISOString()
    };
  });
  save();
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(entries))}catch(e){}}
function toast(t){const el=$("toast");el.textContent=t;el.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove("on"),1800)}

/* ---------- time helpers ---------- */
const p2=n=>String(n).padStart(2,"0");
const toLocalInput=d=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
const fmt=iso=>{const d=new Date(iso);if(isNaN(d))return iso;return d.toLocaleString("en-IN",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit",hour12:true})};

/* ---------- parser (rule-based, Hindi / Hinglish / English) ---------- */
const R={
  handover:/hand\s?over|handing over|shift (change|end|summary)|next shift|agli shift|अगली शिफ्ट|हैंडओवर|सौंप|charge (de|diya|handed)|रिपोर्ट सौंप/i,
  error:/\b(error|mistake|wrong|galat|galti|missed|miss ho|mix.?up|incorrect|overdose|underdose|delay(ed)?|late)\b|ग़?लती|गलत|चूक|भूल|देरी/i,
  alert:/\b(alert|warning|shortage|stock ?out|out of stock|low stock|khatam|outbreak|risk|alarm|power cut|leak|expired|expiry)\b|\bstock\b.{0,24}\b(left|remain|bacha|bache|only|low|\d+)\b|चेतावनी|अलर्ट|कमी|खत्म|ख़त्म|बिजली गई|लीक|स्टॉक कम/i,
  incident:/\b(fall|fell|gir|gira|girne|fight|injury|injured|chot|aag|fire|accident|attack|complaint|bleeding|seizure|adverse reaction|allergic|rash|fainted|behosh|violence|harass\w*)\b|गिर|चोट|आग|दुर्घटना|झगड़ा|बेहोश|खून|दौरा/i,
  high:/\b(critical|life.?threatening|serious injury|severe|emergency|code blue|cardiac arrest|uncontrolled bleeding|wrong dose|overdose|wrong injection|galat (dose|injection|dawai|dawa)|medication error|suicide attempt|fire|unconscious|fatal|death|died)\b|गंभीर चोट|जानलेवा|आपातकाल|कार्डियक अरेस्ट|अत्यधिक खून|गलत डोज|गलत इंजेक्शन|गलत दवा|ओवरडोज़?|बेहोश|मौत|आग/i,
  low:/\b(minor|small|chhota|chhoti|routine|normal|stable|all ok|all fine|no issue|ok hai|theek hai|thik hai)\b|छोटा|छोटी|सामान्य|ठीक है|मामूली/i,
  follow:/follow.?up|\b(check|call|refer(red)?|review|repair|arrange|order|escalate|monitor|recheck|verify|replace|restock|send|sanitize|train|schedule|assign)\b|\b(karna hai|karni hai|karwana hai|karwani hai|bhejna hai|bhejni hai|mangwana hai|mangwani hai|dekhna hai|check karna|dobara check|kal tak|tomorrow|by \d|before \d|pending|due|required|needed)\b|ना है|नी है|करना है|करनी है|करवाना है|भेजना है|जांच करनी|दोबारा जांच|कल तक|निगरानी रखनी|व्यवस्था करनी/i,
  strongFollow:/follow.?up|karna hai|karni hai|karwana hai|karwani hai|bhejna hai|bhejni hai|mangwana hai|mangwani hai|needed|required|should|must|pending|due|ना है|नी है|करना है|करनी है|करवाना है|भेजना है|कल तक|चाहिए/i
};
function detectUnit(t){
  let m;
  if((m=t.match(/\b(nicu|picu|icu|ccu|hdu)\b/i)))return m[1].toUpperCase();
  if(/आईसीयू/.test(t))return"ICU";
  if((m=t.match(/\bward\s*[-#:]?\s*(\d+|[a-z]\b)/i)))return"Ward "+m[1].toUpperCase();
  if((m=t.match(/वार्ड\s*(?:नंबर|नं\.?|न\.)?\s*[-#:]?\s*(\d+)/)))return"Ward "+m[1];
  if((m=t.match(/\b(class(?:room)?|section|std)\s*[-#:]?\s*(\d{1,2}\s?[a-z]?)\b/i)))return"Class "+m[2].replace(/\s/g,"").toUpperCase();
  if((m=t.match(/(?:कक्षा|क्लास)\s*(\d{1,2})\s*([a-zA-Z]?)/)))return"Class "+m[1]+m[2].toUpperCase();
  if((m=t.match(/\b(zone|block|sector|village|gaon|camp|route)\s*[-#:]?\s*(\w+)/i)))return cap(m[1]==="gaon"?"village":m[1])+" "+(/^\d+$/.test(m[2])?m[2]:cap(m[2]));
  if((m=t.match(/(?:जोन|ब्लॉक|ज़ोन|गाँव|गांव)\s*[-#:]?\s*(\S+)/)))return"Field Zone "+m[1];
  if(/\b(opd)\b|ओपीडी/i.test(t))return"OPD";
  if(/\b(ot|operation theatre|operation theater)\b|ओटी/i.test(t))return"OT";
  if(/\b(er|emergency room|casualty|trauma)\b|इमरजेंसी रूम|कैजुअल्टी/i.test(t))return"Emergency";
  if(/\blabour room|labor room|delivery room\b|लेबर रूम/i.test(t))return"Labour Room";
  if(/\bpharmacy\b|dawai ghar|फार्मेसी|मेडिकल स्टोर/i.test(t))return"Pharmacy";
  if(/\b(lab|laboratory|pathology)\b|लैब/i.test(t))return"Lab";
  if(/\b(canteen|mid.?day meal|kitchen)\b|किचन|मिड.?डे/i.test(t))return"Kitchen / Mid-day meal";
  if(/\b(playground|ground|library|staff ?room|lab)\b|मैदान|लाइब्रेरी/i.test(t))return"School common area";
  if(/\b(ambulance)\b|एम्बुलेंस|एंबुलेंस/i.test(t))return"Ambulance";
  if(/\b(field|visit|survey)\b|फील्ड|सर्वे/i.test(t))return"Field";
  return"";
}
function cap(s){return s.charAt(0).toUpperCase()+s.slice(1).toLowerCase()}
function detectTime(t){
  const now=new Date(),d=new Date(now);
  const relativePart=(t.match(/(?:kal|tomorrow|yesterday|parso|day before yesterday|परसों|कल)[^.!?।;]*/i)||[""])[0];
  const pastCue=/\b(tha|thi|the|gaya|gayi|hua|hui|kiya|diya|was|were|yesterday)\b|था|थी|थे|गया|गई|हुआ|हुई|किया|दिया/i.test(relativePart);
  if(/\b(parso|day before yesterday)\b|परसों/i.test(t))d.setDate(d.getDate()-(pastCue?2:-2));
  else if(/\b(kal|tomorrow)\b|कल/i.test(t))d.setDate(d.getDate()+(pastCue?-1:1));
  else if(/\b(yesterday)\b|बीते कल/i.test(t))d.setDate(d.getDate()-1);

  let m=t.match(/(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.|baje|बजे)/i);
  if(m){
    let h=+m[1],mi=m[2]?+m[2]:0;const u=m[3].toLowerCase();
    if(h>23||mi>59)return toLocalInput(d);
    const pm=/pm|p\.m/.test(u)||/(shaam|sham|raat|dopahar|dophar|शाम|रात|दोपहर)/i.test(t);
    const am=/am|a\.m/.test(u)||/(subah|savere|सुबह|सवेरे)/i.test(t);
    if(pm&&h<12)h+=12; else if(am&&h===12)h=0;
    else if(!pm&&!am&&/baje|बजे/i.test(u)&&h<12){
      const sameDay=d.toDateString()===now.toDateString();
      const t1=new Date(d);t1.setHours(h,mi,0,0);const t2=new Date(d);t2.setHours(h+12,mi,0,0);
      // same day: choose the most recent interpretation that is not in the future; otherwise keep old afternoon default for 1-6
      if(sameDay){h=(t2<=now)?h+12:(t1<=now?h:(h<7?h+12:h))}
      else if(h<7)h+=12;
    }
    d.setHours(h,mi,0,0);
  }else if(/subah|savere|सुबह|सवेरे/i.test(t))d.setHours(9,0,0,0);
  else if(/dopahar|dophar|दोपहर/i.test(t))d.setHours(14,0,0,0);
  else if(/shaam|sham|शाम/i.test(t))d.setHours(18,0,0,0);
  else if(/raat|रात/i.test(t))d.setHours(21,0,0,0);
  return toLocalInput(d);
}
function clauses(t){return t.split(/(?<=[.!?।;])\s+|,\s*|\n+/).map(s=>s.trim()).filter(Boolean)}
function parseLine(raw){
  const text=raw.replace(/\s+/g," ").trim();
  const cl=clauses(text);
  // category
  let category="Incident";
  for(const c of ["handover","error","alert","incident"]){if(R[c].test(text)){category=cap(c);break}}
  // severity
  let severity="Medium";
  if(R.high.test(text) && !/no (injury|harm|bleeding|error)|not serious|गलती नहीं|चोट नहीं|खून नहीं/i.test(text) && !/(wrong dose|overdose|wrong injection|medication error|galat \w+|fatal|death|died|unconscious|fire|गलत \S+|ओवरडोज़?|मौत|आग|बेहोश)[^.!?।;]{0,25}(\bnahi\b|\bnahin\b|\bnot\b|\bno\b|\bdid not\b|नहीं|नही)/i.test(text))severity="High";
  else if(R.low.test(text) || /no harm|without injury|कोई चोट नहीं|मामूली चोट/i.test(text))severity="Low";
  // follow-up
  let follow="",fi=-1;
  for(let i=cl.length-1;i>=0;i--){
    const clause=cl[i];
    const completed=/\b(already|completed|done|informed|told|called|checked|reviewed|resolved|fixed|sent|arranged)\b|पहले ही|सूचित कर दिया|बता दिया|जांच लिया|ठीक कर दिया|भेज दिया/i.test(clause);
    const negated=/\b(no|not|never|without)\b.{0,28}\b(follow.?up|pending|action|check)\b|\b(follow.?up|pending|action)\b.{0,18}\b(no|not|none|nahi|nahin)\b|\b(koi|abhi)\b.{0,24}\b(pending|follow.?up)\b.{0,12}\b(nahi|nahin)\b|फॉलो.?अप नहीं|कोई काम बाकी नहीं|जांच की जरूरत नहीं/i.test(clause);
    if(R.follow.test(clause) && !completed && !negated && R.strongFollow.test(clause)){follow=clause;fi=i;break}
  }
  // summary = everything except the follow-up clause
  let summary=cl.filter((c,i)=>i!==fi).join(" ").trim()||text;
  if(summary.length>180)summary=summary.slice(0,177).replace(/\s+\S*$/,"")+"…";
  if(fi===0&&cl.length===1){summary=text;follow=R.strongFollow.test(text)?text:""}
  return {
    id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),
    time:(()=>{const t=detectTime(cl.filter((c,i)=>i!==fi).join(" ")||text);return new Date(t)>new Date(Date.now()+36e5)?toLocalInput(new Date()):t})(),unit:detectUnit(text),category,severity,summary,follow,
    orig:text,verified:false,flagged:false,
    followStatus:follow?"Pending":"Not set",
    createdAt:new Date().toISOString()
  };
}

/* ---------- validation / issues ---------- */
function issues(e){
  const out=[];
  if(!e.unit.trim())out.push("Unit missing");
  if(!e.follow.trim() && (e.severity==="High" || (e.severity==="Medium" && e.followStatus!=="Not required")))out.push("No follow-up");
  if(e.follow.trim() && (!e.followStatus || e.followStatus==="Not set"))out.push("Follow-up status missing");
  if(!e.summary.trim())out.push("Summary empty");
  if(new Date(e.time)>new Date(Date.now()+3600e3))out.push("Time in future");
  return out;
}
const needsAttention=e=>e.flagged||issues(e).length>0;

/* ---------- filters ---------- */
function filtered(){
  const q=$("fq").value.trim().toLowerCase(),u=$("fu").value,c=$("fc").value,s=$("fs").value,t=$("ft").value;
  return entries.filter(e=>{
    if(u&&e.unit!==u)return false;if(c&&e.category!==c)return false;if(s&&e.severity!==s)return false;
    if(t==="flag"&&!needsAttention(e))return false;
    if(t==="unver"&&e.verified)return false;
    if(t==="ver"&&!e.verified)return false;
    if(q&&!(`${e.unit} ${e.category} ${e.severity} ${e.summary} ${e.follow} ${e.orig}`.toLowerCase().includes(q)))return false;
    return true;
  }).sort((a,b)=>new Date(b.time)-new Date(a.time));
}
function refreshUnits(){
  const cur=$("fu").value,units=[...new Set(entries.map(e=>e.unit).filter(Boolean))].sort();
  $("fu").innerHTML='<option value="">All units</option>'+units.map(u=>`<option${u===cur?" selected":""}>${esc(u)}</option>`).join("");
}
function statTiles(list){
  const hi=list.filter(e=>e.severity==="High").length,att=list.filter(needsAttention).length,
        ver=list.filter(e=>e.verified).length,mf=list.filter(e=>issues(e).includes("No follow-up")).length,
        pending=list.filter(e=>e.follow&&["Pending","In progress"].includes(e.followStatus)).length,
        completed=list.filter(e=>e.follow&&e.followStatus==="Completed").length;
  return `<div class="stat"><b>${list.length}</b><span>Entries</span></div>
  <div class="stat hi"><b>${hi}</b><span>High severity</span></div>
  <div class="stat wr"><b>${att}</b><span>Need attention</span></div>
  <div class="stat wr"><b>${mf}</b><span>No follow-up</span></div>
  <div class="stat"><b>${pending}</b><span>Open follow-ups</span></div>
  <div class="stat"><b>${completed}</b><span>Completed follow-ups</span></div>
  <div class="stat"><b>${ver}/${list.length}</b><span>Verified</span></div>`;
}

/* ---------- render ---------- */
function render(){
  refreshUnits();
  const list=filtered();
  $("stats").innerHTML=statTiles(entries);
  if(!list.length){
    $("list").innerHTML=`<div class="card empty">${entries.length?"Koi entry filter se match nahi hui.":"Abhi koi entry nahi. Upar bolo ya paste karo — ya ek example chip dabao."}</div>`;
  }else{
    $("list").innerHTML=list.map(e=>{
      const is=issues(e);
      return `<article class="entry sev-${e.severity}${e.verified?" verified":""}${e.flagged?" flagged":""}" data-id="${e.id}">
      <div class="head">
        <span class="badge ${e.severity}">${e.severity}</span><span class="badge">${e.category}</span>
        ${e.verified?'<span class="badge ok">✓ Verified</span>':""}
        ${e.flagged?'<span class="badge issue">⚑ Flagged</span>':""}
        ${is.map(i=>`<span class="badge issue">⚠ ${i}</span>`).join("")}
        <div class="actions">
          <button class="btn sm" data-a="ver">${e.verified?"Unverify":"✓ Verify"}</button>
          <button class="btn sm" data-a="flag">${e.flagged?"Unflag":"⚑ Flag"}</button>
          <button class="btn sm danger" data-a="del" aria-label="Delete">✕</button>
        </div>
      </div>
      <div class="grid">
        <div class="fld"><label>Timestamp</label><input type="datetime-local" data-f="time" value="${esc(e.time)}"></div>
        <div class="fld ${e.unit.trim()?"":"miss"}"><label>Unit / Dept</label><input data-f="unit" value="${esc(e.unit)}" placeholder="e.g. Ward 3"></div>
        <div class="fld"><label>Category</label><select data-f="category">${CATS.map(c=>`<option${c===e.category?" selected":""}>${c}</option>`).join("")}</select></div>
        <div class="fld"><label>Severity <small style="font-weight:400;color:#b45309">Suggested — review required</small></label><select data-f="severity">${SEVS.map(c=>`<option${c===e.severity?" selected":""}>${c}</option>`).join("")}</select></div>
        <div class="fld w2"><label>Summary</label><textarea data-f="summary">${esc(e.summary)}</textarea></div>
        <div class="fld"><label>Follow-up action</label><textarea data-f="follow" placeholder="Kya karna hai, kaun karega, kab tak?">${esc(e.follow)}</textarea></div>
        <div class="fld"><label>Follow-up status</label><select data-f="followStatus"><option${(e.followStatus||"Not set")==="Not set"?" selected":""}>Not set</option><option${(e.followStatus||"")==="Pending"?" selected":""}>Pending</option><option${(e.followStatus||"")==="In progress"?" selected":""}>In progress</option><option${(e.followStatus||"")==="Completed"?" selected":""}>Completed</option><option${(e.followStatus||"")==="Not required"?" selected":""}>Not required</option></select></div>
      </div>
      <div class="orig">🎙 ${esc(e.orig)}</div></article>`;
    }).join("");
  }
  renderSummary();
}

/* ---------- summary & export ---------- */
function scopeText(){
  const p=[];["fu","fc","fs","ft"].forEach(id=>{const v=$(id).value;if(v)p.push($(id).selectedOptions[0].textContent)});
  if($("fq").value.trim())p.push(`“${$("fq").value.trim()}”`);
  return p.length?p.join(", "):"all entries";
}
function buildSummary(list){
  const by=(k)=>list.reduce((a,e)=>(a[e[k]||"Unassigned"]=(a[e[k]||"Unassigned"]||0)+1,a),{});
  const line=e=>`• [${fmt(e.time)}] ${e.unit||"Unassigned"} — ${e.category}: ${e.summary}${e.follow?`\n    ↳ Follow-up: ${e.follow} [${e.followStatus||"Pending"}]`:"\n    ↳ Follow-up: ⚠ NOT SET"}${e.verified?"":"  (unverified)"}`;
  const L=[];
  L.push("VANIAUDIT — SHIFT / AUDIT SUMMARY");
  L.push(`Site: ${$("site").value||"—"}   Shift: ${$("shift").value}   Reporter: ${$("staff").value||"—"}`);
  L.push(`Generated: ${new Date().toLocaleString("en-IN")}   Scope: ${scopeText()}`);
  L.push("");
  const c=by("category"),s=by("severity");
  L.push(`Total ${list.length} | Incidents ${c.Incident||0} | Errors ${c.Error||0} | Alerts ${c.Alert||0} | Handovers ${c.Handover||0}`);
  L.push(`High ${s.High||0} | Medium ${s.Medium||0} | Low ${s.Low||0} | Verified ${list.filter(e=>e.verified).length}/${list.length}`);
  L.push(`Open follow-ups ${list.filter(e=>e.follow&&["Pending","In progress"].includes(e.followStatus)).length} | Completed follow-ups ${list.filter(e=>e.follow&&e.followStatus==="Completed").length}`);
  const sec=(title,arr)=>{if(arr.length){L.push("");L.push(title);arr.forEach(e=>L.push(line(e)))}};
  const chron=[...list].sort((a,b)=>new Date(a.time)-new Date(b.time));
  sec("🔴 HIGH SEVERITY",chron.filter(e=>e.severity==="High"));
  sec("⏳ PENDING / IN-PROGRESS FOLLOW-UPS",chron.filter(e=>e.follow&&["Pending","In progress"].includes(e.followStatus))); 
  sec("✓ COMPLETED FOLLOW-UPS",chron.filter(e=>e.follow&&e.followStatus==="Completed"));
  sec("⚠ MISSING FOLLOW-UP / DETAILS",chron.filter(e=>issues(e).length&&e.severity!=="High"));
  sec("🔁 HANDOVER NOTES",chron.filter(e=>e.category==="Handover"));
  L.push("");L.push("BY UNIT");
  Object.entries(by("unit")).sort((a,b)=>b[1]-a[1]).forEach(([k,v])=>L.push(`  ${k}: ${v}`));
  if(!list.length)L.push("(no entries)");
  return L.join("\n");
}
function buildCsv(list){
  const q=v=>{let t=String(v??"");if(/^[=+\-@\t\r]/.test(t))t="'"+t;return `"${t.replace(/"/g,'""')}"`};
  const head=["Timestamp","Unit","Category","Severity","Summary", "Follow-up Action","Follow-up Status","Verified","Flagged","Issues","Original Text"];
  const rows=[...list].sort((a,b)=>new Date(a.time)-new Date(b.time)).map(e=>[e.time.replace("T"," "),e.unit,e.category,e.severity,e.summary,e.follow,e.followStatus||"Not set",e.verified?"Yes":"No",e.flagged?"Yes":"No",issues(e).join("; "),e.orig].map(q).join(","));
  return [head.map(q).join(","),...rows].join("\n");
}
function renderSummary(){
  const list=filtered();
  $("scope").textContent=scopeText();
  $("sstats").innerHTML=statTiles(list);
  $("out").textContent=showCsvMode?buildCsv(list):buildSummary(list);
  const bu=list.reduce((a,e)=>(a[e.unit||"Unassigned"]=(a[e.unit||"Unassigned"]||0)+1,a),{}),mx=Math.max(1,...Object.values(bu));
  $("bars").innerHTML=Object.entries(bu).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="bar-r"><span>${esc(k)}</span><div class="t"><i style="width:${v/mx*100}%"></i></div><b>${v}</b></div>`).join("");
}
async function copy(text,label){
  try{await navigator.clipboard.writeText(text);toast(label+" copied ✓");return}catch(e){}
  try{
    const ta=document.createElement("textarea");ta.value=text;ta.style.position="fixed";ta.style.opacity="0";document.body.appendChild(ta);ta.select();
    const ok=document.execCommand("copy");ta.remove();if(ok){toast(label+" copied ✓");return}
  }catch(e){}
  toast("Copy blocked — text ko select karke copy karo");
  const r=document.createRange();r.selectNodeContents($("out"));const s=getSelection();s.removeAllRanges();s.addRange(r);
}

/* ---------- actions ---------- */
function addFromText(txt){
  const lines=txt.split(/\n+/).map(s=>s.trim()).filter(Boolean);
  if(!lines.length){setMsg("Pehle kuch bolo ya paste karo.",true);return 0}
  lines.forEach(l=>entries.push(parseLine(l)));
  save();render();return lines.length;
}
function setMsg(t,err){const m=$("msg");m.textContent=t;m.className="msg"+(err?" err":"")}
$("add").onclick=()=>{
  const n=addFromText($("inp").value);
  if(n){$("inp").value="";setMsg(`${n} entr${n>1?"ies":"y"} logged. Neeche check karke ✓ Verify karo.`);toast("Logged ✓")}
};
$("inp").addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key==="Enter"){e.preventDefault();$("add").click()}});
$("clr").onclick=()=>{$("inp").value="";setMsg("");$("inp").focus()};

const EX=[
 "ICU bed 4 pe wrong dose diya gaya, nurse ne turant doctor ko inform kiya. Kal subah dose chart dobara check karna hai.",
 "Ward 3 mein oxygen cylinder ka stock low hai, 2 cylinder bache hain. Store se 10 cylinder mangwana hai.",
 "OPD mein ek patient ko antibiotic injection ke baad rash aur khujli hui, adverse reaction hai. Doctor se review karwana hai.",
 "Night shift handover: Ward 5 mein 12 patients stable, bed 9 ka IV change karna pending hai, morning team check kare.",
 "Ward 6 mein 3 patients ko fever mila, possible infection outbreak alert. Infection control team ko kal tak report bhejni hai.",
 "Ward 2 mein patient ko galat injection lag gaya, sister ne turant doctor ko bataya.",
 "वार्ड 6 में एक मरीज बिस्तर से गिर गया, मामूली चोट आई। डॉक्टर को सूचित करना है।"
];
$("examples").innerHTML='<span class="hint" style="align-self:center">Try:</span>'+EX.map((t,i)=>`<button class="chip" data-i="${i}">${esc(t.slice(0,46))}…</button>`).join("");
$("examples").onclick=e=>{const b=e.target.closest(".chip");if(b){const ta=$("inp");ta.value+=(ta.value?"\n":"")+EX[+b.dataset.i];ta.focus()}};

$("demo").onclick=()=>{
  const have=new Set(entries.map(e=>e.orig));
  const fresh=EX.filter(t=>!have.has(t.replace(/\s+/g," ").trim()));
  if(!fresh.length){toast("Demo entries already loaded");return}
  fresh.forEach(t=>entries.push(parseLine(t)));save();render();toast(fresh.length+" demo entries added");
};
$("wipe").onclick=function(){
  if(this.dataset.arm){entries=[];save();render();this.textContent="Delete all";delete this.dataset.arm;toast("All entries deleted")}
  else{this.dataset.arm=1;this.textContent="Sure? Tap again";setTimeout(()=>{this.textContent="Delete all";delete this.dataset.arm},3000)}
};

/* edit / verify / flag / delete (event delegation) */
$("list").addEventListener("change",ev=>{
  const f=ev.target.dataset.f;if(!f)return;
  const id=ev.target.closest(".entry").dataset.id,e=entries.find(x=>x.id===id);if(!e)return;
  e[f]=ev.target.value;
  if(f==="follow" && e.follow.trim() && (!e.followStatus || e.followStatus==="Not set"))e.followStatus="Pending";
  if(f==="followStatus" && e.followStatus==="Not required")e.followStatus="Not required";
  if(f==="follow" && !e.follow.trim())e.followStatus="Not set";
  e.verified=false;save();render();
});
$("list").addEventListener("click",ev=>{
  const b=ev.target.closest("[data-a]");if(!b)return;
  const id=b.closest(".entry").dataset.id,i=entries.findIndex(x=>x.id===id);if(i<0)return;
  const a=b.dataset.a,e=entries[i];
  if(a==="ver"){
    if(!e.verified && issues(e).length){toast("Verify se pehle issues fix karein: "+issues(e).join(", "));return}
    e.verified=!e.verified;
  }
  if(a==="flag")e.flagged=!e.flagged;
  if(a==="del"){entries.splice(i,1);toast("Entry deleted")}
  save();render();
});
["fq","fu","fc","fs","ft"].forEach(id=>$(id).addEventListener("input",render));
["shift","staff","site"].forEach(id=>$(id).addEventListener("input",renderSummary));

/* tabs */
function tab(sum){
  $("viewLog").classList.toggle("hidden",sum);$("viewSum").classList.toggle("hidden",!sum);
  $("tabLog").classList.toggle("on",!sum);$("tabSum").classList.toggle("on",sum);
  if(sum)renderSummary();
}
$("tabLog").onclick=()=>tab(false);$("tabSum").onclick=()=>tab(true);
$("cpSum").onclick=()=>{showCsvMode=false;renderSummary();copy(buildSummary(filtered()),"Summary")};
$("dlCsv").onclick=()=>{const b=new Blob(["\ufeff"+buildCsv(filtered())],{type:"text/csv;charset=utf-8"}),a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="vaniaudit-shift-"+toLocalInput(new Date()).replace(/[:T]/g,"-")+".csv";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);toast("CSV downloaded ✓")};
$("cpCsv").onclick=()=>copy(buildCsv(filtered()),"CSV");
$("showCsv").onclick=function(){showCsvMode=!showCsvMode;this.textContent=showCsvMode?"Show summary":"Show CSV";renderSummary()};

/* ---------- voice (Web Speech API; falls back to Wispr/keyboard dictation) ---------- */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;let rec=null,listening=false,base="",recErr=false;
$("mic").onclick=()=>{
  if(!SR){setMsg("Is browser/frame mein mic dictation available nahi. Wispr Flow ya keyboard mic (Win+H / phone keyboard 🎙) se box mein bolo — wahi kaam karega.",true);$("inp").focus();return}
  if(listening){rec&&rec.stop();return}
  try{
    rec=new SR();rec.lang=$("lang").value;rec.interimResults=true;rec.continuous=true;
    base=$("inp").value+($("inp").value&&!/\s$/.test($("inp").value)?" ":"");
    rec.onresult=e=>{
      let finalText="", interimText="", prevFinal="";
      for(let i=0;i<e.results.length;i++){
        const part=e.results[i][0].transcript;
        if(e.results[i].isFinal){
          const norm=part.trim().toLowerCase();
          if(norm&&norm===prevFinal)continue; // skip exact repeated final result (duplicate-text guard)
          prevFinal=norm;finalText+=part.trim()+" ";
        }else interimText+=part;
      }
      $("inp").value=base+finalText+interimText;
      setMsg("Live transcription… rukne par text review karke Log it dabayein.");
    };
    rec.onerror=e=>{recErr=true;setMsg(e.error==="not-allowed"||e.error==="service-not-allowed"?"Mic permission blocked. Wispr Flow / keyboard dictation se box mein bolo, ya browser mein mic allow karo.":"Voice error: "+e.error,true)};
    rec.onend=()=>{listening=false;$("mic").classList.remove("rec");$("mic").textContent="🎙";if(recErr)return;setMsg("Voice capture complete. Text review karein, phir Log it dabayein.")};
    recErr=false;rec.start();listening=true;$("mic").classList.add("rec");$("mic").textContent="■";setMsg("Sun raha hoon… bolna band karke ■ dabao.");
  }catch(err){setMsg("Mic start nahi hua — Wispr Flow se box mein bolo.",true)}
};

load();render();
if("serviceWorker"in navigator&&/^https:|^http:\/\/localhost/.test(location.href))navigator.serviceWorker.register("sw.js").catch(()=>{});
})();
