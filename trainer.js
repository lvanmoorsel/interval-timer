// Trainer: schema, week, doel, loggen en wijzigingen bovenop de interval timer.
// Data komt uit de private repo lvanmoorsel/training-data via de GitHub API.
// Het token staat alleen op dit toestel (localStorage) en heeft alleen toegang tot die repo.
(() => {
"use strict";
const REPO = "lvanmoorsel/training-data";
const API = `https://api.github.com/repos/${REPO}/contents/`;
const QS = new URLSearchParams(location.search);
// Test mode only on this machine: file:// or localhost with ?trsrc=local and window.TRAINER_DEMO.
const LOCAL = (location.protocol === "file:" || ["localhost", "127.0.0.1"].includes(location.hostname)) && QS.get("trsrc") === "local";
const TODAY_OVERRIDE = LOCAL ? QS.get("today") : null;

const T = {
  token: store.get("tr-token", ""),
  data: store.get("tr-cache", null),
  queue: store.get("tr-queue", []),
  tab: "summary", weekOffset: 0, session: null, loading: false, error: "",
};

// ---------- helpers ----------
const isoToday = () => TODAY_OVERRIDE || new Date().toLocaleDateString("sv-SE");
const D = s => new Date(s + "T12:00:00");
const addDays = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv-SE"); };
const diffDays = (a, b) => Math.round((D(b) - D(a)) / 864e5);
const mondayOf = s => addDays(s, -((D(s).getDay() + 6) % 7));
const fmt = (s, o) => D(s).toLocaleDateString("en-GB", o);
const dayShort = s => fmt(s, { weekday: "short" }).toUpperCase();
const dayLong = s => fmt(s, { weekday: "long", day: "numeric", month: "long" });
const dayMid = s => fmt(s, { weekday: "short", day: "numeric", month: "short" });
const b64 = str => btoa(unescape(encodeURIComponent(str)));
const chev = '<svg class="tr-chev" viewBox="0 0 8 14"><path d="M1 1l6 6-6 6"/></svg>';
const G = {
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M9.5 17.2L4.8 12.5l1.6-1.6 3.1 3.1 8.1-8.1 1.6 1.6z"/></svg>',
  checkc: '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1.5 14.4L6.6 12.5l1.4-1.4 2.5 2.5 5.6-5.6 1.4 1.4z"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" fill="none"/></svg>',
  bubble: '<svg viewBox="0 0 24 24"><path d="M12 3C6.5 3 2 6.6 2 11c0 2.5 1.4 4.7 3.6 6.2L5 21l4.2-2.3c.9.2 1.8.3 2.8.3 5.5 0 10-3.6 10-8s-4.5-8-10-8z"/></svg>',
  pencil: '<svg viewBox="0 0 24 24"><path d="M3 17.2V21h3.8L17.8 9.9 14 6.1zM20.7 7a1 1 0 0 0 0-1.4l-2.3-2.3a1 1 0 0 0-1.4 0l-1.8 1.8 3.8 3.8z"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><path d="M7 2h2v2h6V2h2v2h2a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2zm-2 7v10h14V9z"/></svg>',
  flag: '<svg viewBox="0 0 24 24"><path d="M14.4 6L14 4H5v17h2v-7h5.6l.4 2h7V6z"/></svg>',
  sum: '<svg viewBox="0 0 24 24"><path d="M12 2l1.8 4.6L19 7l-4 3.4 1.3 5.1L12 12.8l-4.3 2.7L9 10.4 5 7l5.2-.4z"/></svg>',
  timer: '<svg viewBox="0 0 24 24"><path d="M9 1h6v2H9zm10 6.4l1.4-1.4-1.4-1.4-1.4 1.4A9 9 0 1 0 19 7.4zM12 21a7 7 0 1 1 0-14 7 7 0 0 1 0 14zm1-11h-2v5h2z"/></svg>',
  sync: '<svg viewBox="0 0 24 24"><path d="M12 4V1L8 5l4 4V6a6 6 0 0 1 5.7 7.9l1.5 1.5A8 8 0 0 0 12 4zm0 14a6 6 0 0 1-5.7-7.9L4.8 8.6A8 8 0 0 0 12 20v3l4-4-4-4z"/></svg>',
  minus: '<svg viewBox="0 0 24 24"><path d="M5 11h14v2H5z"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><path d="M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3h-4l-.4 2.9a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1a7.4 7.4 0 0 0 1.7 1L11 21h4l.4-2.9a7.4 7.4 0 0 0 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z" transform="translate(-1 0)"/></svg>',
  back: '<svg viewBox="0 0 13 21"><path d="M11 2L3 10.5 11 19"/></svg>',
  refresh: '<svg viewBox="0 0 24 24"><path d="M17.6 6.4A8 8 0 1 0 19.7 14h-2.1a6 6 0 1 1-1.4-6.2L13 11h7V4z"/></svg>',
};

// ---------- data ----------
async function getFile(path, raw = true) {
  if (LOCAL) {
    const v = (window.TRAINER_DEMO || {})[path];
    return v === undefined ? null : JSON.parse(JSON.stringify(v));
  }
  const r = await fetch(API + path, {
    cache: "no-store",
    headers: { Authorization: `Bearer ${T.token}`, Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
  });
  if (r.status === 404) return null;
  if (r.status === 401 || r.status === 403) throw new Error("Token rejected. Check it in Settings.");
  if (!r.ok) throw new Error(`GitHub ${r.status} on ${path}`);
  return r.json();
}

async function putFile(path, obj, message) {
  if (LOCAL) { console.log("PUT", path, obj); return; }
  let sha;
  const head = await getFile(path, false).catch(() => null);
  if (head && head.sha) sha = head.sha;
  const r = await fetch(API + path, {
    method: "PUT",
    headers: { Authorization: `Bearer ${T.token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
    body: JSON.stringify({ message, content: b64(JSON.stringify(obj, null, 1) + "\n"), ...(sha ? { sha } : {}) }),
  });
  if (!r.ok) throw new Error(`Save failed (${r.status})`);
}

async function load() {
  if (T.loading) return;
  const requestToken=T.token;
  if (!T.token && !LOCAL) { render(); return; }
  T.loading = true; T.error = ""; render();
  try {
    await flushQueue();
    const [plan, goals, changes, sync, logList, metrics] = await Promise.all([
      getFile("plan.json"), getFile("goals.json"), getFile("changes.json"), getFile("sync-state.json"),
      LOCAL ? getFile("log/index.json") : getFile("log", false),
      getFile("daily.json?ref=coach-metrics").catch(() => undefined),
    ]);
    const cycles = {};
    const wanted = plan.cycles;
    const files = await Promise.all(wanted.map(c => getFile(c.file)));
    wanted.forEach((c,i) => { if (files[i]) cycles[c.id] = files[i]; });
    const logs = (logList || []).map(f => (typeof f === "string" ? f : f.name)).filter(n => n.endsWith(".json") && n !== "index.json");
    if(requestToken!==T.token){T.loading=false;return;}
    T.data = { plan, goals, changes, sync, cycles, logs, metrics: metrics || T.data?.metrics, stale: !metrics, fetched: new Date().toISOString() };
    store.set("tr-cache", T.data);
  } catch (e) { T.error = e.message; }
  T.loading = false; render();
}

async function flushQueue() {
  if (!T.queue.length) return;
  const rest = [];
  for (const q of T.queue) { try { await putFile(q.path, q.obj, q.msg); } catch { rest.push(q); } }
  T.queue = rest; store.set("tr-queue", rest);
}

// ---------- model ----------
function allSessions() {
  if (!T.data) return [];
  return Object.values(T.data.cycles).flatMap(c => c.sessions.map(s => ({ ...s, cycle: c.id })));
}
const loggedIds = () => new Set((T.data?.logs || []).map(n => n.replace(/\.json$/, "").slice(11)));
// One Edge day can cover at most one plan entry. Never infer sets or a race result.
function matchDays(sessions,logs,days,today,choices={}){
  const found={}, reserved=new Set(logs.map(f=>f.slice(0,10)));
  const ids=new Set(logs.map(f=>f.slice(11,-5)));
  const eligible=sessions.filter(s=>s.date<=today && s.code!=="RACE" && !ids.has(s.id) && s.status!=="done");
  for(const s of sessions)if(ids.has(s.id)||s.status==="done")reserved.add(s.date);
  const candidates=Object.keys(days).filter(d=>d<=today && days[d].sessions>0 && days[d].minutes>0).sort();
  function assign(s,d,manual){
    found[s.id]={date:d,manual,minutes:days[d].minutes};
    reserved.add(d);
  }
  for(const s of eligible){
    const d=choices[s.id];
    if(d>=s.date && candidates.includes(d) && !reserved.has(d))assign(s,d,true);
  }
  for(const lag of [0,1,2,3]){
    for(const d of candidates){
      if(reserved.has(d)||days[d].sessions!==1)continue;
      const options=eligible.filter(s=>!found[s.id] && choices[s.id]!==false && s.duration_min>0 &&
        !s.optional && s.status!=="skipped" && s.date<=d && diffDays(s.date,d)<=3 &&
        days[d].minutes>=Math.max(15,s.duration_min*.70) && days[d].minutes<=1.35*s.duration_min);
      const possible=options.filter(s=>diffDays(s.date,d)===lag);
      if(possible.length!==1 || (lag && options.length!==1))continue;
      const s=possible[0];
      if(lag && sessions.some(x=>x.date===d && x.id!==s.id))continue;
      if(lag && candidates.some(x=>x!==d&&!reserved.has(x)&&x>=s.date&&diffDays(s.date,x)<=3 &&
        days[x].sessions===1 && days[x].minutes>=s.duration_min*.7 && days[x].minutes<=1.35*s.duration_min))continue;
      assign(s,d,false);
    }
  }
  return found;
}
const corrections=store.get("coach-edge-choice", {});
let matches={};
function actualDate(s){
  const log=T.data.logs.find(f=>f.slice(11,-5)===s.id);
  return log?.slice(0,10)||matches[s.id]?.date||s.date;
}
function edgeStatus(s){
  const x=matches[s.id];
  if(!x)return "";
  return (x.manual?"Edge bevestigd":"Edge · schatting")+" · "+briefDate(x.date)+" · "+x.minutes+" min";
}
function matchControl(s){
  if(s.code==="RACE"||s.date>isoToday()||s.status==="done"||loggedIds().has(s.id))return "";
  const x=matches[s.id], days=T.data.metrics?.days||{};
  const taken=new Set([...Object.values(matches).map(m=>m.date),...T.data.logs.map(f=>f.slice(0,10))]);
  const dates=Object.keys(days).sort().filter(d=>d>=s.date && d<=isoToday() && days[d].sessions===1 && (!taken.has(d)||d===x?.date));
  return `<details class="tc-panel"><summary>${x?"✓ "+edgeStatus(s):"Later gedaan? Koppel Edge"}</summary>
    <p>Automatisch bij één passende sessie op dezelfde dag of maximaal drie dagen later. Dit bevestigt geen oefeningen of gewichten. Correcties blijven op dit toestel.</p>
    <label class="match-choice">Uitgevoerd op<select data-match="${esc(s.id)}">
    <option value="auto" ${corrections[s.id]===undefined?"selected":""}>Automatisch</option>
    <option value="none" ${corrections[s.id]===false?"selected":""}>Open laten</option>
    ${dates.map(d=>`<option value="${d}" ${corrections[s.id]===d?"selected":""}>${d} · ${days[d].minutes} min</option>`).join("")}</select></label></details>`;
}
document.addEventListener("change",e=>{
  const id=e.target.dataset.match;
  if(!id)return;
  if(e.target.value==="auto")delete corrections[id];else corrections[id]=e.target.value==="none"?false:e.target.value;
  store.set("coach-edge-choice",corrections);
  render();toast("Edge-koppeling bijgewerkt");
});

function stateOf(s, logged = loggedIds()) {
  if(matches[s.id])return "done";
  const today = isoToday();
  if (logged.has(s.id) || s.status === "done") return "done";
  if (s.status === "skipped" && s.code==="RACE") return "skipped";
  if (s.date === today) return "today";
  if (s.date < today) return s.optional ? "missed-opt" : "tolog";
  return "planned";
}
function activeCycle() {
  const today = isoToday(), list = T.data.plan.cycles;
  const cur = list.find(c => c.start <= today && today <= c.end) || list.find(c => c.start > today) || list[list.length - 1];
  return T.data.cycles[cur.id] || Object.values(T.data.cycles)[0];
}
const goalOf = c => T.data.goals.goals.find(g => g.id === c.goal);
const blockName = (c, id) => (c.blocks.find(b => b.id === id) || {}).name || id;
function currentWeek(c) {
  const today = isoToday();
  const past = c.sessions.filter(s => s.date <= today);
  if (!past.length) return Math.min(...c.sessions.map(s => s.week));
  const last = past[past.length - 1];
  return mondayOf(last.date) === mondayOf(today) || last.week === Math.max(...c.sessions.map(s => s.week)) ? last.week : last.week + 1;
}
function kmOf(b) {
  if (b.kind === "circuit") return b.items.reduce((n, i) => n + kmOf(i), 0);
  if (b.kind !== "run") return 0;
  const t = `${b.name} ${b.detail || ""}`;
  let m = t.match(/(\d+(?:[.,]\d+)?)\s?km/); if (m) return parseFloat(m[1].replace(",", "."));
  m = t.match(/(\d{3,4})\s?m\b/); if (m) return Number(m[1]) / 1000;
  return 0;
}
const sessionKm = s => s.blocks.reduce((n, b) => n + kmOf(b), 0);
const findSession = id => allSessions().find(s => s.id === id);

// ---------- views ----------
const tabsDef = [["summary","Vandaag",G.sum],["week","Plan",G.cal],["progress","Inzicht",G.sync]];
function paintTabs(){
  const current=({timers:"summary",changes:"progress",goal:"week"})[T.tab]||T.tab;
  $("tr-tabs").innerHTML=tabsDef.map(([k,l,ic])=>`<button data-tab="${k}" class="${current===k?"on":""}" ${current===k?'aria-current="page"':""}>${ic}<span>${l}</span></button>`).join("");
}

function stateIcon(st) {
  if (st === "done") return `<span class="tr-state done">${G.check}</span>`;
  if (st === "skipped") return `<span class="tr-state skip">${G.x}</span>`;
  if (st === "tolog") return `<span class="tr-state todo"></span>`;
  if (st === "today") return `<span class="tr-cap y">Today</span>`;
  return `<span class="tr-state plan"></span>`;
}

function setupView() {
  return `<div class="tr-lt"><h1>Trainer</h1></div>
  <p class="tr-p">Connect your private training data once. The token stays on this phone and only opens <b>${REPO}</b>.</p>
  <div class="tr-list tr-pad">
    <ol class="tr-steps">
      <li>On github.com: Settings → Developer settings → Fine-grained tokens → Generate new token.</li>
      <li>Repository access: <b>Only select repositories</b> → <b>training-data</b>.</li>
      <li>Permissions: <b>Contents · Read and write</b>. Nothing else. Expiry 90 days.</li>
      <li>Copy the token and paste it below.</li>
    </ol>
  </div>
  <input id="tr-token-in" class="tr-input" placeholder="github_pat_…" autocomplete="off" autocapitalize="off" spellcheck="false" value="">
  <button class="tr-btn fill" data-act="tr-save-token">Connect</button>
  <p class="tr-err">${esc(T.error)}</p>
  <button class="tr-btn gray" data-tab="timers">Just use the timer</button>`;
}

// The private feed contains daily totals only. Missing dates stay empty.
const metric = (n,unit="") => Number.isFinite(n) ? n.toLocaleString("nl-NL",{maximumFractionDigits:2})+unit : "—";
const dayKeys = () => Object.keys(T.data.metrics?.days || {}).filter(d=>d<=isoToday()).sort();
function coachNote(g) {
  return g?.coach_note ? `<div class="tc-note"><strong>${g.coach_mode==="recovery"?"Herstelmodus":"Coach"}</strong><p>${esc(g.coach_note)}</p></div>` : "";
}
// Explanations stay on the device. Only compare measurements with a known date.
const briefDate=d=>d?nlDate(d,{day:"numeric",month:"short"}):"Geen data";
function coachBrief(today,hero,g){
  const m=T.data.metrics, days=m?.days||{}, weights=(m?.weights||[]).filter(w=>w.measured_at.slice(0,10)<=today);
  const keys=dayKeys(), day=keys.filter(d=>Number.isFinite(days[d].recovery)).at(-1);
  const h=days[day], prior=day && days[addDays(day,-1)], w=weights.at(-1), before=weights.at(-2);
  const wd=w?.measured_at.slice(0,10), balance=keys.filter(d=>Number.isFinite(days[d].tsb)).at(-1);
  const logs=loggedIds(), sessions=allSessions();
  const recent=sessions.filter(s=>s.date<=today && s.date>=addDays(today,-6));
  const finished=T.data.logs.filter(n=>n.slice(0,10)>=addDays(today,-6)&&n.slice(0,10)<=today).length;
  const edgeDays=keys.filter(d=>d>=addDays(today,-6) && days[d].sessions);
  const observed=edgeDays.reduce((n,d)=>n+days[d].sessions,0);
  const missing=recent.filter(s=>stateOf(s,logs)==="tolog");
  const last=sessions.filter(s=>s.date<=today&&logs.has(s.id)).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
  const recovery=g.coach_mode==="recovery", dateIsToday=hero?.date===today;
  const change=Number.isFinite(prior?.recovery)?Math.round(h.recovery-prior.recovery):null;
  const note=recovery?"Je schema staat op herstel. Een readiness-score verandert die afspraak niet.":g.coach_note||g.aim;
  const points=Array.from({length:7},(_,i)=>days[addDays(today,i-6)]?.recovery);
  const spark=points.map(n=>`<i style="height:${Number.isFinite(n)?Math.min(100,Math.max(4,n)):4}%;opacity:${Number.isFinite(n)?1:.22}"></i>`).join("");
  const card=(id,title,num,sub)=>`<button data-brief="${id}" aria-expanded="false" aria-controls="why-${id}"><small>${title}</small><strong>${num}</strong><span>${sub}</span></button>`;
  const panel=(id,text,tab,label)=>`<div class="why" id="why-${id}" hidden>${text}<button data-tab="${tab}">${label} ›</button></div>`;
  const rec=h?`<p>Readiness op ${briefDate(day)}: <b>${metric(h.recovery)}/100</b>.${change===null?"":change===0?" Gelijk aan de dag ervoor.":" "+Math.abs(change)+" punten "+(change>0?"hoger":"lager")+" dan de dag ervoor."}</p>
    <div class="brief-chart" aria-label="Readiness afgelopen zeven dagen">${spark}</div>
    ${line("HRV",metric(h.hrv," ms"))}${line("Rusthartslag",metric(h.rhr," bpm"))}
    ${line("Slaap",h.tst_sec?Math.floor(h.tst_sec/3600)+" u "+Math.floor(h.tst_sec%3600/60)+" min":"—")}
    ${balance?line("Balans · "+briefDate(balance),metric(days[balance].tsb)):""}`:"<p>Er is nog geen herstelmeting.</p>";
  const body=w?`<p>${w.time_source==="export"?"Export":"Weging"} van ${briefDate(wd)}. ${before?"Verschil met "+briefDate(before.measured_at.slice(0,10))+": "+metric(+(w.weight_kg-before.weight_kg).toFixed(2)," kg")+".":"Dit is je eerste gekoppelde weging. Voor een trend zijn meer meetdagen nodig."}</p>
    ${line("Vetpercentage",metric(w.fat_pct,"%"))}${line("Vetvrije massa",metric(w.lean_kg," kg"))}
    <p>Gewicht geeft context bij je krachtprogressie en bepaalt je trainingsbelasting niet.</p>`:"<p>Nog geen Fitdays-weging via Apple Health.</p>";
  const lastDay=last&&days[last.date], after=last&&days[addDays(last.date,1)];
  const plan=`<p>Laatste 7 dagen · ${finished} gelogd in je schema. Edge registreerde ${observed} sessie${observed===1?"":"s"} t/m ${briefDate(m?.backup)}. De gegevens kunnen overlappen.</p>
  ${line("Voorlopig gekoppeld",Object.values(matches).filter(x=>!x.manual && x.date>=addDays(today,-6)).length)}
  ${missing.length?`<button data-session="${esc(missing.at(-1).id)}">Nog te bevestigen · ${briefDate(missing.at(-1).date)} ›</button>`:""}${last?`<button data-session="${esc(last.id)}">Laatste log · ${briefDate(last.date)} · ${esc(last.title)} ›</button>
    ${line("Strain die dag",metric(lastDay?.strain))}${line("Readiness → volgende dag",metric(lastDay?.recovery)+" → "+metric(after?.recovery))}`:"<p>Nog geen trainingslog.</p>"}`;
  return `<div class="tc-cover brief">
    <div class="brief-top"><small>✦　${recovery?"Herstelmodus":dateIsToday?"Vandaag":"Volgende sessie"}</small>
    <button data-tab="goal">${esc(g.title)} · ${Math.max(0,diffDays(today,g.date))} d ›</button></div>
    <h2>${recovery?"Herstel voorop":hero?esc(hero.title):"Geen sessie gepland"}</h2>
    <p>${recovery?esc(g.coach_note||note):hero?briefDate(hero.date)+" · "+esc(hero.location||"")+(hero.duration_min?" · "+hero.duration_min+" min":""):esc(note)}</p>

  ${hero?`<button class="brief-action" data-session="${esc(hero.id)}">${sportIcon(hero)}<span>${recovery?(stateOf(hero,logs)==="done"?"Bekijk trainingslog":esc(hero.title)):"Bekijk de sessie"}<small>${dateIsToday?"Vandaag":briefDate(hero.date)} · ${esc(hero.code)}${hero.duration_min?" · "+hero.duration_min+" min":""}${hero.outlook?.event_id?" · Outlook":""}</small></span>›</button>`:""}
    ${!recovery && hero && stateOf(hero,logs)!=="done"?`<button class="tr-btn fill" data-start="${esc(hero.id)}">${G.play} Start sessie</button>`:""}
  </div>
  ${T.data.stale?'<div class="tr-foot">Opgeslagen gegevens</div>':""}
  <div class="signals">
    ${card("edge","Edge",metric(h?.recovery), "Herstel · "+briefDate(day))}
    ${card("fit","Fitdays",metric(w?.weight_kg)+(w?"<em> kg</em>":""),briefDate(wd))}
    ${card("plan","Schema",finished+"<em> gelogd</em>","Laatste 7 dagen")}
  </div>
  ${panel("edge",rec,"progress","Bekijk je belasting")}
  ${panel("fit",body,"progress","Bekijk je wegingen")}
  ${panel("plan",plan,"goal","Bekijk je doelen")}
  <details class="tc-panel coach-query"><summary>✦　Wat valt op?</summary>
  <p>${day===today&&change!==null?`Je readiness is ${metric(h.recovery)}${change?" ("+(change>0?"+":"")+change+" sinds gisteren)":""}.`:"Er is geen volledige vergelijking met gisteren."}
  ${balance?`De balans op ${briefDate(balance)} was ${metric(days[balance].tsb)}. ${days[balance].tsb<0?"Je recente belasting lag boven je langere gemiddelde.":"Je recente belasting lag niet boven je langere gemiddelde."}`:""}</p>
  ${w?`<p>Fitdays · ${metric(w.weight_kg," kg")} op ${briefDate(wd)}. ${new Set(weights.map(x=>x.measured_at.slice(0,10))).size<2?"Nog geen gewichtstrend.":"Bekijk je meetreeks onder Inzicht."}</p>`:""}
  <p>${esc(note)}</p>
  ${last?`<button class="tc-link" data-session="${esc(last.id)}">Laatste log en herstel · ${briefDate(last.date)} ›</button>`:""}
  <small>Samenvatting op basis van je coachplan en dagwaarden · lokaal berekend</small></details>`;
}
document.addEventListener("click",event=>{
  const button=event.target.closest("[data-brief]");
  if(!button)return;
  const show=button.getAttribute("aria-expanded")!=="true";
  for(const item of document.querySelectorAll("[data-brief]")){
    const open=show && item===button;
    item.setAttribute("aria-expanded",String(open));
    $(item.getAttribute("aria-controls")).hidden=!open;
  }
  if(show){
    const target=$(button.getAttribute("aria-controls"));
    const delta=target.getBoundingClientRect().bottom-innerHeight+(document.body.classList.contains("docked")?190:95);
    if(delta>0)window.scrollBy(0,Math.min(delta,Math.max(0,button.getBoundingClientRect().top-20)));
  }
});
function measurementOn(d){
  const w=T.data.metrics?.weights?.filter(x=>x.measured_at.slice(0,10)===d).at(-1);
  return w?line("Fitdays · "+(w.time_source==="export"?"export":"weging"),metric(w.weight_kg," kg")+" · "+metric(w.fat_pct,"%")):"";
}

function roadmap(c,g){
  const done=loggedIds();
  const milestones=(g.milestones||[]).map(m=>`<div class="tr-row"><div class="tr-main"><div class="tr-t">${esc(m.label)}</div><div class="tr-s">${esc(m.target)}</div></div><b class="tr-tint">${esc(m.result || "◇")}</b></div>`).join("");
  return `${coachNote(g)}<div class="tr-sh"><h2>Coachdoelen</h2><span class="tr-s">${esc(T.data.goals.updated)}</span></div>
  <div class="tr-list">${milestones}<button class="tc-link" data-tab="changes">Coach changes & Outlook ${chev}</button></div>
  <div class="tr-sh"><h2>Opbouw naar de wedstrijd</h2></div>
  ${c.blocks.map(b=>{
    const sessions=c.sessions.filter(s=>s.block===b.id);
    const weeks=[...new Set(sessions.map(s=>s.week))];
    return `<details class="tc-panel"><summary>${esc(b.name)} <small>W${b.weeks.join("–")}</small></summary>
    <p>${esc(planFocus(b.focus))}</p>${weeks.map(w=>{
      const list=sessions.filter(s=>s.week===w);
      const days=[...new Set(list.map(s=>mondayOf(s.date)))];
      return days.map(mon=>{
        const part=list.filter(s=>mondayOf(s.date)===mon);
        const count=part.filter(s=>stateOf(s,done)==="done").length;
        return `<button class="tc-link" data-week="${diffDays(mondayOf(isoToday()),mon)/7}">Week ${w} · ${dayMid(part[0].date)} <span>${count}/${part.length}　›</span></button>`;
      }).join("");
    }).join("")}</details>`;
  }).join("")}
  ${g.to_verify?.length?`<details class="tc-panel"><summary>Nog te controleren</summary>${g.to_verify.map(x=>`<p>${esc(x)}</p>`).join("")}</details>`:""}`;
}
function line(label,value){return `<div class="tc-line"><span>${esc(label)}</span><b>${esc(value)}</b></div>`;}
function trainingLogs(day){
  const files=(T.data.logs||[]).filter(n=>n.startsWith(day+"-") && /^[a-zA-Z0-9._-]+[.]json$/.test(n));
  return files.map(n=>`<details class="tc-panel" data-record="${esc(n)}"><summary>Trainingslog · ${esc(n.slice(11,-5))}</summary><div>Loading…</div></details>`).join("");
}
document.addEventListener("toggle",async e=>{
  const panel=e.target, file=panel.dataset?.record;
  if(!file || !panel.open)return;
  const box=panel.querySelector("div");
  try{
    const log=T.queue.findLast(x=>x.path==="log/"+file)?.obj || await getFile("log/"+file);
    if(!log)throw Error();
    box.innerHTML=`<p>${log.source==="app-quick"?"Quick log · as planned":"Vastgelegd in je trainingslog"}</p>`+
      (log.exercises||[]).map(x=>`<p><b>${esc(x.name)}</b><br>${esc(x.planned)} → ${esc(x.done||"—")}</p>`).join("")+
      (log.effort?line("Effort",log.effort+"/10"):"")+(log.minutes?line("Minutes",log.minutes):"")+
      (log.run_pace?line("Pace",log.run_pace):"")+`<p>${esc(log.note)}</p>`;
  }catch{box.textContent="Log unavailable. Reopen when connected.";}
},true);
function dayDetail(d,includeLogs=true){
  const m=T.data.metrics, h=m?.days?.[d], after=m?.days?.[addDays(d,1)];
  if(!h)return measurementOn(d)+(includeLogs?trainingLogs(d):"");
  const pair=k=>metric(h[k])+" → "+metric(after?.[k]);
  return `<details class="tc-panel"><summary>${dayMid(d)} · Strain ${metric(h.strain)}${d>=m.backup?" *":""}</summary>
  ${allSessions().filter(s=>s.date===d).map(s=>`<button class="tc-link" data-session="${esc(s.id)}">${esc(s.title)} <span>${esc(stateOf(s))} ›</span></button>`).join("")}
  ${includeLogs?trainingLogs(d):""}
  ${measurementOn(d)}
  ${line("Edge-sessies",h.sessions?h.sessions+" · "+h.minutes+" min":"—")}
  ${line("Readiness → volgende ochtend",pair("recovery"))}${line("HRV → volgende ochtend",pair("hrv"))}
  ${line("Rustpols",metric(h.rhr," bpm"))}${line("Slaap",metric(h.tst_sec==null?null:h.tst_sec/3600," h"))}
  ${line("Balance",metric(h.tsb))}${line("42 d / 7 d",metric(h.ctl)+" / "+metric(h.atl))}
  </details>`;
}
function progressView(){
  const m=T.data.metrics, dates=dayKeys(), d=dates.at(-1), h=m?.days?.[d], weights=m?.weights||[], w=weights.at(-1);
  const last=dates.filter(x=>Number.isFinite(m.days[x].tsb)).at(-1);
  const top=`<div class="tr-lt"><h1>Inzicht</h1><button class="tr-tint" data-tab="changes">Updates & Outlook ›</button></div>${status()}`;
  if(!m)return top+'<p class="tr-p">No private measurements available. Refresh to try again.</p>';
  const chart=Array.from({length:7},(_,i)=>addDays(d||isoToday(),i-6)).map(x=>{
    const n=m.days[x]?.strain;
    return `<div>${metric(n)}<i style="height:${Number.isFinite(n)?Math.min(100,n*4.5):0}px"></i>${D(x).getDate()}</div>`;
  }).join("");
  return top+`${T.data.stale?'<p class="tr-errtxt">Offline · saved measurements</p>':""}
  ${h?`<div class="tr-sh"><h2>Edge · herstel</h2><span class="tr-s">${dayMid(d)}</span></div>
  <div class="tr-stats"><div><b>${metric(h.recovery)}</b><span>Readiness</span></div><div><b>${metric(h.hrv)}</b><span>HRV · ms</span></div><div><b>${metric(h.rhr)}</b><span>Rustpols</span></div></div>
  <details class="tc-panel"><summary>Dagbelasting · ${metric(h.strain)}${d>=m.backup?" *":""}</summary><div class="tc-chart">${chart}</div><p>Laatste zeven dagen · * voorlopig</p></details>
  ${last?`<details class="tc-panel"><summary>Balans · ${dayMid(last)} <small>${metric(m.days[last].tsb)}</small></summary>
  ${line("42 days",metric(m.days[last].ctl))}${line("7 days",metric(m.days[last].atl))}<p>Long-term minus recent load, based on TRIMP through the last complete day. This is not a clearance to train.</p></details>`:""}`:""}
  <div class="tr-sh" id="body-metrics"><h2>Fitdays · lichaam</h2><span class="tr-s">Fitdays</span></div>
  ${w?`<details class="tc-panel"><summary>${metric(w.weight_kg," kg")} <small>${dayMid(w.measured_at.slice(0,10))}</small></summary>
  ${line("Vetpercentage",metric(w.fat_pct,"%"))}${line("Vetvrije massa",metric(w.lean_kg," kg"))}
  ${line(w.time_source==="export"?"Exporttijd":"Gemeten",w.measured_at.slice(0,16).replace("T"," "))}
  ${weights.length>1?`<p>Recent measurements</p>${weights.slice(-8,-1).reverse().map(v=>line(v.measured_at.slice(0,10),metric(v.weight_kg," kg"))).join("")}`:""}</details>`:'<div class="tr-foot">Waiting for the first measurement.</div>'}
  <details class="tc-panel"><summary>Per trainingsdag</summary><div class="tr-foot">* Voorlopig · volledige back-up ${esc(m.backup)}. Een streepje betekent dat data ontbreken.</div>
  <label class="tc-line">Kies datum <input type="date" id="tc-date" value="${esc(d)}"></label><div id="tc-day">${dayDetail(d)}</div>
  <details class="tc-panel"><summary>Vorige 13 meetdagen</summary>${dates.slice(-14,-1).reverse().map(d=>dayDetail(d)).join("")}</details></details>`;
}
document.addEventListener("change",e=>{
  if(e.target.id!=="tc-date")return;
  $("tc-day").innerHTML=dayDetail(e.target.value)||'<p class="tr-foot">No measurement on this date.</p>';
  const panel=$("tc-day").querySelector("details");
  if(panel)panel.open=true;
});

function summaryView() {
  const c = activeCycle(), g = goalOf(c), today = isoToday(), logged = loggedIds();
  const ses = allSessions();
  const cal = ses.filter(s => !s.optional);
  const todays = ses.filter(s => s.date === today && s.status !== "skipped");
  const upcoming = ses.filter(s => s.date > today && s.status !== "skipped" && !s.optional);
  const hero = todays.find(s => !s.optional && stateOf(s, logged) !== "done") || todays[0] || upcoming[0];
  const attention = cal.filter(s => s.date < today && s.date >= addDays(today, -7) && stateOf(s, logged) === "tolog");
  const mon = mondayOf(today);
  const strip = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(mon, i), s = cal.find(x => x.date === d) || ses.find(x => x.date === d);
    const st = s ? stateOf(s, logged) : "rest";
    const label = st === "done" ? G.check : st === "skipped" ? "✕" : st === "today" ? esc(s.code.split("-")[0]) : s ? "·" : "";
    return `<div ${s?`data-session="${esc(s.id)}"`:`data-day="${d}"`}>${"MDWDVZZ"[i]}<b class="${st === "tolog" ? "todo" : st}">${label}</b></div>`;
  }).join("");


  return `<div class="brief-header"><div><div class="tr-date">${nlDate(today,{weekday:"long",day:"numeric",month:"long"})}</div><h1>Vandaag</h1></div>
    <button class="solo-timer" data-tab="timers">${G.timer} Timer</button>
    <button class="tr-avatar" data-act="tr-settings" aria-label="Settings">${G.gear}</button></div>
  ${T.error||T.queue.length?status():""}
  ${coachBrief(today,hero,g)}
  <div class="tr-sh"><h2>Deze week</h2><button class="tr-tint" data-week="0">Bekijk plan ›</button></div>
  <div class="tr-list tr-strip">${strip}</div>
  <details class="tc-panel"><summary>Meer · audio en synchronisatie${attention.length?" · "+attention.length+" open":""}</summary>
  ${attention.length ? `<details class="tc-panel"><summary>Nog te loggen · ${attention.length}</summary><div class="tr-list">${attention.map(s => `<div class="tr-row ic" data-log="${s.id}"><div class="tr-sq o">${G.pencil}</div><div class="tr-main"><div class="tr-t">Log ${fmt(s.date, { weekday: "long" })}</div><div class="tr-s">${esc(s.code)} · ${esc(s.title)}</div></div><button class="tr-quick" data-quick="${s.id}" aria-label="Done as planned">${G.check} Done</button></div>`).join("")}</div><div class="tr-foot">Tik op de training om afwijkingen vast te leggen. Done bevestigt het hele schema.</div></details>` : ""}

    <button class="audio-link" data-audio>Audio coach <span data-audio-label></span></button>
    ${status()}<button class="tc-link" data-tab="changes">Updates en Outlook ›</button></details>`;
}

function shortSpec(b) {
  if (b.kind === "circuit") return b.detail ? b.detail.split(" · ")[0].replace(/ \(.*$/, "") : "";
  if (b.kind === "finisher") return b.detail || "";
  const parts = [];
  if (b.sets && b.reps) parts.push(`${b.sets} × ${b.reps}`); else if (b.reps) parts.push(b.reps);
  if (b.detail && parts.length === 0) parts.push(b.detail);
  else if (b.detail && /kg/.test(b.detail)) parts.push(b.detail.split(" · ")[0]);
  return parts.join(" · ");
}

function status() {
  const bits = [];
  if (T.loading) bits.push("Syncing…");
  if (T.error) bits.push(`<span class="tr-errtxt">${esc(T.error)}</span>`);
  if (T.queue.length) bits.push(`${T.queue.length} log${T.queue.length > 1 ? "s" : ""} waiting to upload`);
  if (!bits.length && T.data?.fetched) bits.push(`Updated ${new Date(T.data.fetched).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`);
  return `<button class="tr-status" data-act="tr-refresh">${G.refresh}<span>${bits.join(" · ")}</span></button>`;
}

// The calendar joins the plan, dated logs and daily Edge counts without inferring completion.
const monthKey = d => d.slice(0,7);
function moveMonth(d, delta) {
  const local = D(monthKey(d)+"-01");
  local.setMonth(local.getMonth()+delta);
  return local.toLocaleDateString("sv-SE");
}
const nlDate=(d,options)=>D(d).toLocaleDateString("nl-NL",options);
const monthLabel=d=>nlDate(d,{month:"long",year:"numeric"});
const shortDay=d=>nlDate(d,{weekday:"short",day:"numeric"});
function planSwitch(month,day) {
  return `<div class="tr-segc cal-switch"><button data-week="${diffDays(mondayOf(isoToday()),mondayOf(day))/7}" class="${month?"":"on"}">Week</button><button data-month="${day}" class="${month?"on":""}">Maand</button></div>`;
}
const calStates = {
  done:["✓","Gedaan"],skipped:["×","Overgeslagen"],tolog:["?","Open"],
  "missed-opt":["○","Optioneel"],planned:["•","Gepland"],today:["•","Vandaag"],
  bonus:["○","Optioneel"],edge:["◇","Edge"],later:["↗","Verplaatst"],estimate:["✓","Edge-schatting"]
};
function planFocus(text){
  if(goalOf(activeCycle())?.coach_mode!=="recovery")return text;
  return (text||"").replace(/Deadlift naar 100 kg/i,"Deadliftdoel gepauzeerd");
}
function trainingFocus(s){
  const cycle=T.data.cycles[s.cycle], g=goalOf(cycle);
  const title=s.title.toLowerCase(), exercises=s.blocks.map(b=>b.name).join(" ").toLowerCase();
  const benchmark=g.benchmarks?.find(b=>b.session===s.id);
  const milestone=g.milestones?.find(m=>/pull-up/i.test(m.target)&&/\d/.test(m.target)&&!m.result);
  const lift=pattern=>g.strength_targets?.find(t=>pattern.test(t.lift));
  const target=t=>t?t.lift+" · "+t.to:null;
  if(s.code==="RACE")return ["Wedstrijd",g.aim];
  if(s.block==="herstel")return ["Herstel","Belastbaarheid beoordelen"];
  if(cycle.deload_weeks?.includes(s.week))return ["Herstelweek","Minder volume, techniek behouden"];
  if(benchmark)return ["Simulatie",benchmark.what];
  if(s.block==="taper")return ["Taper","Fris aan de start"];
  if(/pull-up|pull ·|upper · pull/.test(title+" "+exercises))
    return ["Trekkracht",milestone?.target||target(lift(/pull-up/i))||"Rugkracht en grip"];
  if(/push|press|borst/.test(title))
    return ["Duwkracht",target(lift(/incline/i))||"Borst en schouders"];
  if(/lower|benen/.test(title))return ["Benen en duurloop","Beenkracht en rompcontrole"];
  if(/circuit|station|simulatie|hyrox/.test(title+" "+exercises))return ["Combinatie","Lopen en stations combineren"];
  if(s.blocks.some(b=>b.kind==="run"))return ["Lopen","Duurvermogen en tempo"];
  return ["Kracht",planFocus(cycle.blocks.find(b=>b.id===s.block)?.focus)||s.title];
}
function focusCard(s){
  const [type,target]=trainingFocus(s),g=goalOf(T.data.cycles[s.cycle]);
  const month=g.monthly_goals?.[monthKey(s.date)]?.focus;
  return `<details class="tc-panel focus-line"><summary><span>${esc(type)}</span> · ${esc(target)}</summary>
    ${month?`<p>Maanddoel · ${esc(month)}</p>`:""}<p>${esc(g.aim)}</p>
    <small>Doel voor het traject. De sets voor deze sessie staan bij de trainingsblokken.</small></details>`;
}
function weekGoal(sessions,mon,sun){
  if(!sessions.length)return "";
  const fixed=sessions.filter(s=>!s.optional&&stateOf(s)!=="skipped");
  const lead=sessions.find(s=>s.date>=isoToday()&&!s.optional)||fixed.at(-1)||sessions.at(-1);
  const cycle=T.data.cycles[lead.cycle],g=goalOf(cycle);
  const current=mon<=isoToday()&&isoToday()<=sun;
  const recovery=current&&goalOf(activeCycle()).coach_mode==="recovery";
  const deload=cycle.deload_weeks?.includes(lead.week);
  const aim=recovery?"Herstel en belastbaarheid":deload?"Herstelweek · minder volume":g.benchmarks?.find(b=>sessions.some(s=>s.id===b.session))?.what||g.monthly_goals?.[monthKey(lead.date)]?.focus||blockName(cycle,lead.block);
  const completed=fixed.filter(s=>stateOf(s)==="done");
  const next=completed.filter(s=>Number.isFinite(T.data.metrics?.days?.[addDays(actualDate(s),1)]?.recovery));
  const weighed=T.data.metrics?.weights?.some(w=>w.measured_at.slice(0,10)>=mon&&w.measured_at.slice(0,10)<=sun);
  return `<details class="tc-panel focus-line"><summary><span>Weekdoel</span> · ${esc(aim)}</summary>
    <p>${esc(recovery?goalOf(activeCycle()).coach_note:planFocus(cycle.blocks.find(b=>b.id===lead.block)?.focus))}</p>
    ${line("Edge · ochtendmeting na sessie",next.length+" / "+fixed.length)}
    ${line("Fitdays · één weging",weighed?"✓ Gemeten":"Open")}
    ${[...new Set(sessions.map(s=>trainingFocus(s).join(" · ")))].map(t=>`<p>${esc(t)}</p>`).join("")}</details>`;
}
function journey(){
  const c=activeCycle(),g=goalOf(c);
  const total=c.sessions.filter(s=>!s.optional&&stateOf(s)!=="skipped");
  const done=total.filter(s=>stateOf(s)==="done").length;
  return `<details class="tc-panel journey"><summary>${esc(g.title)} · ${done}/${total.length} vaste sessies</summary>
    <progress max="${total.length||1}" value="${done}"></progress><p>Inclusief voorlopige Edge-koppelingen.</p>${goalView()}</details>`;
}

function monthGoals(list,first,end,state,events){
  const M=T.data.metrics, days=M?.days||{}, today=isoToday(), current=first<=today&&today<end;
  const core=list.filter(s=>!s.optional && state(s)!=="skipped");
  const achieved=core.filter(s=>state(s)==="done"), auto=achieved.filter(s=>matches[s.id]&&!matches[s.id].manual);
  const behind=core.filter(s=>state(s)==="tolog");
  const focus=list.find(s=>s.date>=today&&!s.optional)||list.at(-1), c=focus&&T.data.cycles[focus.cycle];
  const goal=c&&goalOf(c), block=c?.blocks.find(b=>b.id===focus.block);
  const weeks=[...new Set(list.map(s=>mondayOf(s.date)))];
  const weighDays=[...new Set((M?.weights||[]).map(w=>w.measured_at.slice(0,10)).filter(d=>d>=first&&d<end))];
  const paired=achieved.filter(s=>Number.isFinite(days[addDays(actualDate(s),1)]?.recovery));
  const measured=weeks.filter(mon=>weighDays.some(d=>mondayOf(d)===mon));
  const recent=(M?.weights||[]).filter(w=>w.measured_at.slice(0,10)<end).at(-1);
  function bar(title,n,total,note){
    return `<div class="goal-meter"><div><b>${title}</b><span>${total?n+" / "+total:"—"}</span></div><progress max="${total||1}" value="${n}"></progress><small>${esc(note)}</small></div>`;
  }
  const main=goal?.coach_mode==="recovery" && current?"Herstel en ritme":block?.name||"Maanddoelen";
  const bonusDone=list.filter(s=>s.optional&&state(s)==="done").length;
  const workouts=core.filter(s=>state(s)==="done").map(actualDate);
  const recentHRV=workouts.map(d=>M?.days?.[addDays(d,1)]?.hrv).filter(Number.isFinite);
  const monthWeights=(M?.weights||[]).filter(w=>w.measured_at.slice(0,10)>=first&&w.measured_at.slice(0,10)<end);
  const showGoal=goal?.monthly_goals?.[monthKey(first)];
  const target=showGoal?.focus||events.find(b=>b.date>=today)?.what||block?.name||"Geen blok gepland";
  const pastWeek=new Set(weeks.filter(mon=>mon<=today));
  const weeksDue=measured.filter(mon=>pastWeek.has(mon)).length;
  const focusDays=core.filter(s=>s.date<=today);
  const progress=focusDays.length?Math.round(100*focusDays.filter(s=>state(s)==="done").length/focusDays.length):null;
  return `<div class="month-goals"><div class="goal-banner"><div><small>${esc(goal?.title||"Coach")} · ${briefDate(goal?.date)}</small><h2>${esc(target)}</h2></div>
</div>
    ${bar("Vaste sessies",achieved.length,core.length,auto.length+" via Edge geschat · "+behind.length+" open · "+bonusDone+" bonus gedaan")}
    <div class="layers" data-group="month"><button data-pane="calendar">Kalender</button><button data-pane="goals">Doelen</button><button data-pane="load">Opbouw</button></div></div>
    <div data-layer="goals">
      <div class="tc-panel"><strong>${esc(main)}</strong><p>${esc(current&&goal?.coach_mode==="recovery"?goal.coach_note:planFocus(block?.focus||"Geen schema in deze maand."))}</p>
      ${progress!==null?line("Tot nu toe · inclusief schattingen",progress+"%"):""}
      ${bar("Edge · herstel na training",paired.length,core.length,"Doel: een readiness-meting de ochtend na elke vaste training.")}
      ${recentHRV.length?line("HRV na training · "+recentHRV.length+" metingen",metric(Math.round(recentHRV.reduce((a,b)=>a+b,0)/recentHRV.length)," ms")):""}
      ${bar("Fitdays · weegmomenten",measured.length,weeks.length,"Doel: één weging per schemaweek in deze maand.")}
      ${pastWeek.size?line("Schemaweken tot nu toe",weeksDue+" / "+pastWeek.size+" gewogen"):""}
      ${weighDays.length>=2?line("Verschil deze maand",metric(+(monthWeights.at(-1).weight_kg-monthWeights[0].weight_kg).toFixed(2)," kg")):""}
      ${recent?line("Laatste weging · "+briefDate(recent.measured_at.slice(0,10)),metric(recent.weight_kg," kg")):""}
      <p>Dit zijn meetdoelen. In herstelmodus blijft het trainingsvolume voorlopig.</p></div>
      ${events.length?`<div class="tr-sh"><h2>Deze maand</h2></div><div class="tr-list">${events.map(b=>`<button class="tc-link" data-day="${b.date}">${esc(b.what)}<span>${briefDate(b.date)} ›</span></button>`).join("")}</div>`:""}
      ${(goal?.milestones||[]).length?`<details class="tc-panel"><summary>Coachdoelen · hele traject</summary>${goal.milestones.map(m=>`<p><b>${esc(m.label)}</b> · ${esc(m.target)}<br>${esc(m.result||"Nog niet bevestigd")}</p>`).join("")}</details>`:""}
      ${journey()}
      ${behind.length?`<details class="tc-panel"><summary>Nog te koppelen · ${behind.length}</summary>${behind.map(s=>`<button class="tc-link" data-session="${esc(s.id)}">${esc(s.title)} <span>${briefDate(s.date)} ›</span></button>`).join("")}</details>`:""}
    </div>`;
}
function showLayer(name){
  T.pane=name;
  document.querySelectorAll("[data-pane]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.pane===name)));
  document.querySelectorAll("[data-layer]").forEach(p=>p.hidden=p.dataset.layer!==name);
}
document.addEventListener("click",e=>{
  const tab=e.target.closest("[data-pane]");
  if(tab)showLayer(tab.dataset.pane);
});

function monthView(){
  const today=isoToday(), day=T.calendarDay||today, first=monthKey(day)+"-01", end=moveMonth(first,1);
  const logs=loggedIds(), sessions=allSessions().sort((a,b)=>(a.date+(a.time||"")).localeCompare(b.date+(b.time||"")));
  const list=sessions.filter(s=>s.date>=first && s.date<end);
  const state=s=>{
    const v=stateOf(s,logs);
    return s.optional && ["planned","today","missed-opt"].includes(v)?"bonus":v;
  };
  const cycles=T.data.cycles, metrics=T.data.metrics?.days||{};
  const logDays=new Set(T.data.logs.map(n=>n.slice(0,10)));
  const on=d=>list.filter(s=>s.date===d);

  const marks=k=>`<i class="cal-mark ${k}">${calStates[k][0]}</i>`;
  const start=mondayOf(first), count=Math.ceil(diffDays(start,end)/7)*7;
  const grid=Array.from({length:count},(_,i)=>{
    const d=addDays(start,i);
    if(d<first||d>=end)return '<span></span>';
    const kinds=[...new Set(on(d).map(s=>actualDate(s)!==d?"later":matches[s.id]&&!matches[s.id].manual?"estimate":state(s)))];
    if(Object.values(matches).some(x=>x.date===d&&!x.manual)&&!kinds.includes("estimate"))kinds.push("estimate");
    if((logDays.has(d)||Object.values(matches).some(x=>x.date===d&&x.manual))&&!kinds.includes("done"))kinds.unshift("done");
    if(metrics[d]?.sessions && !kinds.includes("done") && !kinds.includes("estimate"))kinds.push("edge");
    const scheduled=on(d);
    const entries=[...scheduled,...sessions.filter(s=>s.date!==d && actualDate(s)===d)];
    const race=scheduled.some(s=>s.code==="RACE");
    const names=entries.map(s=>sportIcons[sportType(s)][0]).join(", ");
    const icons=entries.slice(0,2).map(sportIcon).join("");
    return `<button data-day="${d}" aria-label="${esc([d,names,...kinds.map(k=>calStates[k][1])].filter(Boolean).join(", "))}" aria-pressed="${d===day}" class="${d===today?"now":""} ${race?"race-day":""}"><span class="date-line">${D(d).getDate()}${kinds.map(marks).join("")}</span><div class="date-sports">${icons}</div></button>`;
  }).join("");
  const goalDates=T.data.goals.goals.flatMap(g=>[...(g.benchmarks||[]),{date:g.date,what:g.title}]);
  function item(s){
    const k=matches[s.id]&&!matches[s.id].manual?"estimate":state(s);
    return `<button class="cal-item" data-session="${esc(s.id)}">${marks(k)}${sportIcon(s)}<span><b>${esc(s.title)}</b><small>${esc(trainingFocus(s)[0])} · ${edgeStatus(s)||calStates[k][1]}${s.duration_min&&!matches[s.id]?" · "+s.duration_min+" min":""}${s.outlook?.event_id?" · Outlook":""}</small></span>${chev}</button>`;
  }
  const monthsWeeks=[...new Set(list.map(s=>mondayOf(s.date)))];
  const volumes=monthsWeeks.map(mon=>{
    const week=list.filter(s=>mondayOf(s.date)===mon);
    const fixed=week.filter(s=>!s.optional && state(s)!=="skipped");
    return {mon,number:week[0].week,light:week.some(s=>cycles[s.cycle].deload_weeks?.includes(s.week)),
      minutes:fixed.reduce((sum,s)=>sum+s.duration_min,0)};
  });
  const peak=Math.max(1,...volumes.map(v=>v.minutes));
  const graph=volumes.length?`<div class="tc-panel cal-volume"><strong>Geplande minuten</strong>
    ${volumes.map(v=>`<button data-week="${diffDays(mondayOf(today),v.mon)/7}" class="${v.light?"light":""}"><span>W${v.number}${v.light?" ↓":""}</span><i><em style="width:${100*v.minutes/peak}%"></em></i><b>${v.minutes}</b></button>`).join("")}
    <p>Alleen vaste sessies binnen deze maand, zonder overgeslagen trainingen.${volumes.some(v=>v.light)?" ↓ Herstelweek.":""}</p></div>`:"";
  const weekGroups=monthsWeeks.map(mon=>{
    const entries=list.filter(s=>mondayOf(s.date)===mon);
    const focuses=[...new Set(entries.map(s=>{
      const c=cycles[s.cycle];
      return blockName(c,s.block)+(c.deload_weeks?.includes(s.week)?" · Deload":"");
    }))].join(" / ");
    const a=entries[0];
    return `<div class="tr-sh"><h2>Week ${a.week} · ${esc(focuses)}</h2><button class="tr-tint" data-week="${diffDays(mondayOf(today),mon)/7}">Week ›</button></div>
      <div class="tr-list">${entries.map(s=>`<div class="cal-entry"><button data-day="${s.date}">${shortDay(s.date)}</button>${item(s)}</div>`).join("")}</div>
`;
  }).join("");
  const blocks=[...new Map(list.map(s=>[s.cycle+s.block,cycles[s.cycle].blocks.find(b=>b.id===s.block)])).values()].filter(Boolean);
  const events=goalDates.filter(b=>b.date>=first&&b.date<end);
  const milestones=events.map(b=>`<button class="tc-link" data-day="${b.date}">${esc(b.what)}<span>${shortDay(b.date)} ›</span></button>`).join("");
  const days=[...new Set([...sessions.map(s=>monthKey(s.date)),monthKey(today)])].sort();
  const jump=days.map(m=>`<button data-month="${m}-01" class="${m===monthKey(day)?"current":""}">${nlDate(m+"-01",{month:"short"})}<small>${m.slice(2,4)}</small></button>`).join("");
  const here=[...on(day),...sessions.filter(s=>s.date!==day && actualDate(s)===day)], info=metrics[day], records=trainingLogs(day);
  const after=metrics[addDays(day,1)];
  return `${planSwitch(true,day)}
  <div class="cal-heading"><button data-month="${moveMonth(day,-1)}" aria-label="Vorige maand">‹</button><h1>${monthLabel(day)}</h1><button data-month="${end}" aria-label="Volgende maand">›</button></div>
  <div class="cal-jump">${jump}</div>
  ${monthGoals(list,first,end,state,events)}
  <div data-layer="calendar">
  <div class="cal-card"><div class="cal-grid">${"MDWDVZZ".split("").map(t=>`<small>${t}</small>`).join("")}${grid}</div>
  <div class="cal-key">${["done","estimate","later","planned","skipped","tolog","bonus","edge"].map(k=>`<span>${marks(k)} ${calStates[k][1]}</span>`).join("")}</div></div>
  <div id="cal-focus" class="tr-sh"><h2>${nlDate(day,{weekday:"long",day:"numeric",month:"long"})}</h2><button class="tr-tint" data-month="${today}">Vandaag</button></div>
  <div class="tr-list">${here.map(item).join("")||'<p class="tr-pad tr-s">Geen schematraining</p>'}</div>
  ${records}
  ${measurementOn(day)}
  ${info?`<details class="tc-panel"><summary>Edge · ${info.sessions?info.sessions+(info.sessions===1?" sessie · ":" sessies · ")+info.minutes+" min":"Dagwaarden"}</summary>
    ${line("Strain",metric(info.strain))}${line("Balans",metric(info.tsb))}${line("Readiness → morgen",metric(info.recovery)+" → "+metric(after?.recovery))}${line("HRV → morgen",metric(info.hrv)+" → "+metric(after?.hrv))}</details>`:""}
  </div><div data-layer="load">
  <div class="tr-sh"><h2>Maandopbouw</h2></div>
  ${goalOf(activeCycle())?.coach_mode==="recovery" && end>today?'<div class="tr-foot">Herstelmodus · het programma hieronder is voorlopig.</div>':""}
  ${graph}
  ${blocks.map(b=>`<div class="tc-panel"><strong>${esc(b.name)}</strong><p>${esc(planFocus(b.focus))}</p></div>`).join("")}
  ${milestones?`<div class="tr-list">${milestones}</div>`:""}
  ${weekGroups||'<p class="tr-foot">Geen schema voor deze maand.</p>'}</div>`;
}

function weekView() {
  const today = isoToday(), logged = loggedIds();
  const mon = addDays(mondayOf(today), 7 * T.weekOffset), sun = addDays(mon, 6);
  const ses = allSessions().filter(s => s.date >= mon && s.date <= sun).sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
  const c = ses.length ? T.data.cycles[ses[0].cycle] : activeCycle();
  const w = ses.find(s => !s.optional) || ses[0];
  const core = ses.filter(s => !s.optional && stateOf(s,logged)!=="skipped");
  const done = core.filter(s => stateOf(s, logged) === "done").length;
  const km = core.reduce((n, s) => n + sessionKm(s), 0);
  const tolog = core.filter(s => stateOf(s, logged) === "tolog").length;
  const deload = w && c.deload_weeks?.includes(w.week);
  const mixed=new Set(ses.map(s=>s.cycle)).size>1;
  const title = mixed?"Overgangsweek":w ? `Week ${w.week}` : "Week";
  const seg = [[-1, "Vorige"], [0, "Deze week"], [1, "Volgende"]];
  return `${planSwitch(false,mon<=today && today<=sun?today:mon)}<div class="tr-date">${mixed?"Herstel · "+esc(activeCycle().title):w ? esc(blockName(c, w.block)) + (deload ? " · Deload" : "") + " · " + esc(c.title) : "No sessions"}</div>
  <div class="tr-lt"><h1>${title}</h1><span class="tr-tint">${fmt(mon, { day: "numeric", month: "short" })} – ${fmt(sun, { day: "numeric", month: "short" })}</span></div>
  <div class="tr-segc">${seg.map(([o, l]) => `<button data-week="${o}" class="${T.weekOffset === o ? "on" : ""}">${l}</button>`).join("")}<button data-week="${T.weekOffset - 1}" aria-label="Previous week">‹</button><button data-week="${T.weekOffset + 1}" aria-label="Next week">›</button></div>
  <div class="tr-stats"><div><b>${done}/${core.length}</b><span>Sessies</span></div><div><b>${km ? km.toFixed(km % 1 ? 1 : 0) : "—"}</b><span>Km gepland</span></div><div><b>${tolog}</b><span>Te loggen</span></div></div>
  ${weekGoal(ses,mon,sun)}
  <div class="tr-list">${ses.length ? ses.map(s => {
    const st = stateOf(s, logged);
    const sub = matches[s.id] ? `<div class="tr-s">${edgeStatus(s)}</div>` : st === "skipped" ? `<div class="tr-s red">Niet gestart${s.outlook?.deleted_seen ? " · removed from Outlook" : ""}</div>`
      : st === "tolog" ? `<div class="tr-s orange">Nog open</div>`
      : `<div class="tr-s">${esc(s.time || "")} · ${esc(s.location)}${s.with?.length ? " · with " + esc(s.with.join(", ")) : ""}</div>`;
    return `<div class="tr-row wk ${st === "skipped" ? "struck" : ""}" data-session="${s.id}"><div class="tr-dt"><small>${dayShort(s.date)}</small><b class="${s.date === today ? "tint" : ""}">${D(s.date).getDate()}</b></div>
      ${sportIcon(s)}<div class="tr-main"><div class="tr-t">${esc(s.code)} ${esc(s.title)}${s.status === "moved" ? ' <span class="tr-cap g">Moved</span>' : ""}${s.optional ? ' <span class="tr-cap gr">Bonus</span>' : ""}</div>${sub}</div>${stateIcon(st)}</div>`;
  }).join("") : `<div class="tr-row"><div class="tr-main tr-s">Nothing planned this week.</div></div>`}</div>
  ${journey()}`;
}

function goalView() {
  const c = activeCycle(), g = goalOf(c), today = isoToday(), logged = loggedIds();
  const start = c.sessions[0].date, total = Math.max(1, diffDays(start, g.date)), left = diffDays(today, g.date);
  const C = 2 * Math.PI * 48, frac = Math.min(1, Math.max(0, 1 - left / total));
  const weeks = [...new Set(c.sessions.map(s => s.week))].sort((a, b) => a - b), cw = currentWeek(c), last = weeks[weeks.length - 1];
  const nextGoal = T.data.goals.goals.find(x => x.date > g.date);
  const bench = (g.benchmarks || []).map(b => {
    const s = findSession(b.session), done = logged.has(b.session) || b.result;
    const icon = done ? `<span class="tr-state done">${G.check}</span>` : b.date < today ? `<span class="tr-state todo"></span>` : `<span class="tr-state plan"></span>`;
    const right = b.result ? esc(b.result) : done ? "Logged" : b.date < today ? `<span class="orange">Log</span>` : `${diffDays(today, b.date)} d`;
    return `<div class="tr-row" ${s ? `data-${!done && b.date < today ? "log" : "session"}="${b.session}"` : ""}>${icon}<div class="tr-main"><div class="tr-t">${esc(b.what)}</div><div class="tr-s">${esc(s ? s.code : b.session)} · ${dayMid(b.date)}</div></div><span class="tr-v">${right}</span></div>`;
  }).join("");
  return `<div class="tr-date">${dayMid(g.date)} · ${esc(g.location)}</div>
  <div class="tr-lt"><h1>${esc(g.title)}</h1></div>

  <div class="tr-list"><div class="tr-ring-card"><div class="tr-ring"><svg width="110" height="110"><circle cx="55" cy="55" r="48" stroke="#3a3a3c" stroke-width="11" fill="none"/><circle cx="55" cy="55" r="48" stroke="var(--prepare)" stroke-width="11" fill="none" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - frac)}"/></svg><div class="tr-ring-c"><b>${Math.max(0, left)}</b><small>DAGEN</small></div></div>
    <div><div class="tr-t b">${esc(g.division)}</div><div class="tr-s">${esc(g.aim)}</div></div></div>
    <div class="tr-blocks">${weeks.map(w => { let k = w < cw ? "d" : w === cw ? "c" : ""; if (c.deload_weeks?.includes(w)) k += " dl"; if (w === last) k = "race"; return `<i class="${k}" title="Week ${w}"></i>`; }).join("")}</div>
    <div class="tr-blabels">${c.blocks.filter(b => b.weeks[0] > 0 || c.blocks.length < 5).map(b => `<span>${esc(b.name)}</span>`).join("")}</div>
  </div>
  <button class="audio-link" data-month="${today}">Maandplanning <span>Kalender ›</span></button>
  ${roadmap(c,g)}
  ${bench ? `<div class="tr-sh"><h2>Benchmarks</h2></div><div class="tr-list">${bench}</div>` : ""}
  ${g.strength_targets?.length ? `<div class="tr-sh"><h2>Kracht</h2><a>Doelen</a></div><div class="tr-list">${g.strength_targets.map(t => `<div class="tr-row"><div class="tr-main"><div class="tr-t">${esc(t.lift)}</div><div class="tr-s">${esc(t.from)} → <b class="tr-white">${esc(t.to)}</b></div></div></div>`).join("")}</div>` : ""}
  ${g.constraints?.length ? `<div class="tr-foot">${g.constraints.map(esc).join("<br>")}</div>` : ""}
  ${nextGoal ? `<div class="tr-sh"><h2>Next goal</h2></div><div class="tr-list"><div class="tr-row ic"><div class="tr-sq r">${G.flag}</div><div class="tr-main"><div class="tr-t">${esc(nextGoal.title)} · ${esc(nextGoal.division.split(",")[0])}</div><div class="tr-s">${dayMid(nextGoal.date)}</div></div><span class="tr-v">${diffDays(today, nextGoal.date)} d</span></div></div>` : ""}`;
}

function changesView() {
  const ch = T.data.changes?.entries || [], today = isoToday(), logged = loggedIds();
  const latest = ch[0];
  const upcoming = allSessions().filter(s => !s.optional && s.calendar !== false && s.date >= today && s.date <= addDays(today, 49) && s.status !== "skipped");
  const linked = upcoming.filter(s => s.outlook?.event_id).length;
  const since = latest ? latest.date : "0000";
  const waiting = (T.data.logs || []).filter(n => n.slice(0, 10) >= since).length;
  const sync = T.data.sync;
  const icon = t => t === "-" ? `<div class="tr-sq r">${G.minus}</div>` : t === "+" ? `<div class="tr-sq g">${G.plus}</div>` : `<div class="tr-sq y">${G.pencil}</div>`;
  const prompt = encodeURIComponent("/coach");
  return `<div class="tr-date">${latest ? "From your last /coach · " + dayMid(latest.date) : "No changes yet"}</div>
  <div class="tr-lt"><h1>Updates</h1><button class="tr-tint" data-tab="progress">‹ Inzicht</button></div>
  ${latest ? `<div class="tr-list"><div class="tr-row ic"><div class="tr-sq y">${G.bubble}</div><div class="tr-main"><div class="tr-t">${esc(latest.title)}</div><div class="tr-s">${esc(latest.summary)}</div></div></div></div>
  <div class="tr-sh"><h2>Wat is aangepast</h2><a>${latest.items.length}</a></div>
  <div class="tr-list">${latest.items.map(i => `<div class="tr-row ic">${icon(i.type)}<div class="tr-main"><div class="tr-t">${esc(i.title)}</div><div class="tr-s">${esc(i.detail || "")}</div></div></div>`).join("")}</div>
  ${latest.rule ? `<div class="tr-foot">Rule applied: ${esc(latest.rule)}</div>` : ""}` : ""}
  <div class="tr-sh"><h2>Outlook</h2></div>
  <div class="tr-list">
    <div class="tr-row ic"><div class="tr-sq b">${G.sync}</div><div class="tr-main"><div class="tr-t">Laatste controle</div></div><span class="tr-v">${sync ? esc(dayMid(sync.last_run.slice(0, 10)) + " " + sync.last_run.slice(11, 16)) : "—"}</span></div>
    <div class="tr-row ic"><div class="tr-sq g">${G.cal}</div><div class="tr-main"><div class="tr-t">Komende 7 weken in agenda</div></div><span class="tr-v">${linked} / ${upcoming.length}</span></div>
    <div class="tr-row ic"><div class="tr-sq o">${G.pencil}</div><div class="tr-main"><div class="tr-t">Logs for the coach</div></div><span class="tr-v">${waiting}</span></div>
  </div>
  ${ch.length > 1 ? `<div class="tr-sh"><h2>Earlier</h2></div><div class="tr-list">${ch.slice(1, 8).map(e => `<div class="tr-row"><div class="tr-main"><div class="tr-t">${esc(e.title)}</div><div class="tr-s">${dayMid(e.date)}</div></div></div>`).join("")}</div>` : ""}
  <a class="tr-btn fill tr-mt" href="https://claude.ai/new?q=${prompt}" target="_blank" rel="noopener">${G.bubble} Open /coach in Claude</a>
  <div class="tr-foot tr-center">Talk to the coach in Claude. Changes land here.</div>`;
}

function blockRows(blocks) {
  let n = 0;
  return blocks.map(b => {
    if (b.kind === "circuit") {
      return `<div class="tr-row nb"><div class="tr-n">${++n}</div><div class="tr-main"><div class="tr-t">${esc(b.name)}</div><div class="tr-s">${esc(b.detail || "")}</div>
        <div class="tr-sub">${b.items.map(i => `<div class="${i.kind === "run" ? "run" : ""}">${i.kind === "run" ? "🏃 " : "→ "}${esc(i.kind === "run" ? i.detail || i.name : [i.name, shortSpec(i)].filter(Boolean).join(" · "))}</div>`).join("")}</div></div></div>`;
    }
    const sub = [b.kind === "finisher" ? (b.items || []).map(i => i.name).join(", ") : "", b.detail && !/kg/.test(b.detail) ? b.detail : (b.detail || "")].filter(Boolean).join(" · ");
    return `<div class="tr-row nb"><div class="tr-n ${b.kind === "run" ? "run" : ""}">${++n}</div><div class="tr-main"><div class="tr-t">${esc(b.name)}</div>${sub ? `<div class="tr-s">${esc(sub)}</div>` : ""}</div><span class="tr-v">${esc(b.sets && b.reps ? `${b.sets} × ${b.reps}` : b.reps || "")}</span></div>`;
  }).join("");
}

function sessionView(id=T.session) {
  const s = findSession(id);
  if (!s) return `<p class="tr-p">Session not found.</p>`;
  const c = T.data.cycles[s.cycle], st = stateOf(s), preview=goalOf(activeCycle())?.coach_mode==="recovery"||s.date<isoToday();
  return `<div class="tr-nav"><button class="tr-back" data-act="tr-back">${G.back}<span>${esc(tabsDef.find(t => t[0] === T.tab)?.[1]||"Terug")}</span></button></div>
  <div class="tr-kick"><span class="tr-cap y">${esc(s.code)}</span><span class="tr-cap gr">Week ${s.week} · ${esc(blockName(c, s.block))}</span>${s.with?.length ? `<span class="tr-cap gr">With ${esc(s.with.join(", "))}</span>` : ""}${s.optional ? '<span class="tr-cap gr">Bonus</span>' : ""}</div>
  <div class="tr-lt">${sportIcon(s)}<h1 class="tr-h1s">${esc(s.title)}</h1></div>
  <div class="tr-s tr-ml">${s.duration_min?s.duration_min+" min · ":""}${esc(s.location)}</div>
  ${focusCard(s)}
  <details class="tc-panel"><summary>Planning en coachnotitie</summary><div class="tr-list tr-mt">
    <div class="tr-row ic"><div class="tr-sq b">${G.cal}</div><div class="tr-main"><div class="tr-t">${dayMid(s.date)}${s.time ? ", " + esc(s.time) : ""}</div><div class="tr-s">${s.optional ? "Optioneel, niet in Outlook" : s.outlook?.event_id ? "In Scholt-Outlook" : "Not in Outlook yet"}</div></div>${matches[s.id]&&!matches[s.id].manual?'<span class="tr-cap gr">Geschat</span>':st === "done" ? '<span class="tr-cap g">Done</span>' : st === "skipped" ? '<span class="tr-cap r">Skipped</span>' : s.outlook?.event_id ? '<span class="tr-cap g">Synced</span>' : ""}</div>
    ${s.notes ? `<div class="tr-row ic"><div class="tr-sq y">${G.bubble}</div><div class="tr-main"><div class="tr-t">Coachnotitie</div><div class="tr-s">${esc(s.notes)}</div></div></div>` : ""}
  </div></details>
  ${goalOf(c)?.coach_mode==="recovery"?'<p class="tr-foot">Herstelmodus · schema ter referentie</p>':""}
  ${matchControl(s)}
  ${trainingLogs(actualDate(s))}
  ${dayDetail(actualDate(s),false)}
  <details class="tc-panel"><summary>Oefeningen · ${s.blocks.length} blokken</summary><div class="tr-list">${blockRows(s.blocks)}</div></details>
  <div class="tr-bbar"><button class="tr-btn ${preview?"gray":"fill"}" data-start="${s.id}">${G.play} ${preview?"Timer bekijken":"Start sessie"}</button><button class="tr-sub-btn" data-log="${s.id}">${loggedIds().has(s.id) ? "Log aanpassen" : "Training loggen"}</button></div>`;
}

function render() {
  const v = $("tr-view");
  if (!v) return;
  if(T.data)matches=matchDays(allSessions(),T.data.logs,T.data.metrics?.days||{},isoToday(),corrections);
  paintTabs();
  renderPlanTimers();
  if (T.tab === "timers") return;
  if (!T.token && !LOCAL) { v.innerHTML = setupView(); return; }
  if (!T.data) { v.innerHTML = `<div class="tr-lt"><h1>Trainer</h1></div>${status()}<p class="tr-p">${T.loading ? "Loading your schedule…" : "No data yet."}</p>`; return; }
  try {
    const opened=[...v.querySelectorAll("details")].map((x,i)=>x.open?i:-1);
    const screen=T.session||(T.tab==="week" && T.month?"month-"+T.calendarDay:T.tab);
    const same=v.dataset.screen===screen;
    const brief=same && v.querySelector('[data-brief][aria-expanded="true"]')?.dataset.brief;
    const selectedDate=same && $("tc-date")?.value;
    v.dataset.screen=screen;
    v.innerHTML = T.session ? sessionView() : T.tab === "summary" ? summaryView() : T.tab === "week" ? (T.month ? monthView() : weekView()) : T.tab === "goal" ? goalView() : T.tab === "progress" ? progressView() : changesView();
    if(same){
      if(brief && $("why-"+brief)){
        $("why-"+brief).hidden=false;
        v.querySelector('[data-brief="'+brief+'"]').setAttribute("aria-expanded","true");
      }
      if(selectedDate && $("tc-date")){
        $("tc-date").value=selectedDate;
        $("tc-day").innerHTML=dayDetail(selectedDate)||'<p class="tr-foot">No measurement on this date.</p>';
      }
      v.querySelectorAll("details").forEach((el,i)=>{if(opened.includes(i))el.open=true});
    }
  } catch (e) { v.innerHTML = `<p class="tr-p tr-errtxt">Could not show this screen: ${esc(e.message)}</p>`; console.error(e); }
  if(v.querySelector("[data-pane]"))showLayer(T.pane||"calendar");
  const strip=v.querySelector(".cal-jump"), current=strip?.querySelector(".current");
  if(current)strip.scrollLeft=current.offsetLeft-strip.offsetLeft-strip.clientWidth/2+current.offsetWidth/2;
  if(T.peek)$("session-layer").innerHTML=sessionView(T.peek);
  voiceCoach.paint();
  v.classList.toggle("with-bbar", !!T.session);
}

// ---------- navigation ----------
function closePeek(){
  T.peek=null;
  $("peek-bg").hidden=true;
  $("session-layer").hidden=true;
  $("session-layer").innerHTML="";
  document.body.classList.remove("tr-noscroll");
}
document.addEventListener("keydown",e=>{if(e.key==="Escape" && T.peek && $("tr-sheet").hidden)closePeek();});
function setTab(tab) {
  if(T.peek)closePeek();
  if(tab==="week" && T.month===undefined)T.month=false;
  T.tab = tab; T.session = null;
  if (tab === "timers") { showView("home"); renderHome(); paintTabs(); renderPlanTimers(); window.scrollTo(0, 0); return; }
  showView("trainer"); render(); window.scrollTo(0, 0);
}
window.trainerMarkTimers = () => { T.tab = "timers"; T.session = null; paintTabs(); renderPlanTimers(); };
window.trainerShow = () => setTab(T.tab === "timers" ? "summary" : T.tab);

function startSession(id, reviewed=false) {
  if(T.peek)closePeek();
  const s = findSession(id);
  if (!s) return;
  if (!reviewed && goalOf(activeCycle())?.coach_mode==="recovery") {
    const sheet=$("tr-sheet");
    sheet.innerHTML=`<div class="tc-dialog" role="dialog" aria-modal="true" aria-label="Herstelmodus">
      <h2>Herstelmodus</h2><p>${esc(goalOf(activeCycle()).coach_note)}</p>
      <button class="tr-btn fill" data-act="tr-close">Back to plan</button>
      <button class="tr-btn gray" data-act="tr-open-timer" data-id="${esc(s.id)}">Preview timer</button></div>`;
    sheet.hidden=false;
    document.body.classList.add("tr-noscroll");
    sheet.querySelector("button").focus();
    return;
  }
  const w = normalize(s.timer);
  w.id = "plan-" + s.id; w.sessionId = s.id; w.title = `${s.code} · ${s.title}`;
  if (w.prepare > 15) w.prepare = 15;
  startWorkout(w);
}
// Called by app.js when a plan workout is closed.
window.trainerAfterWorkout = (w, finished) => {
  T.tab = T.tab === "timers" ? "summary" : T.tab;
  showView("trainer"); T.session = w.sessionId; render();
  if (finished) openLog(w.sessionId, Math.round((w._activeSeconds || 0) / 60));
};

// ---------- log sheet ----------
function loggable(s) {
  const out = [];
  const add = b => { if (["strength", "station", "finisher"].includes(b.kind)) out.push(b); };
  s.blocks.forEach(b => (b.kind === "circuit" ? b.items.forEach(add) : add(b)));
  const seen = new Set();
  return out.filter(b => { const k = b.name; if (seen.has(k)) return false; seen.add(k); return true; });
}
function plannedText(b) {
  return [b.sets && b.reps ? `${b.sets}x${b.reps}` : b.reps, b.detail].filter(Boolean).join(" @ ");
}
function openLog(id, minutes) {
  const s = findSession(id);
  if (!s) return;
  const ex = loggable(s), runs = sessionKm(s);
  $("tr-sheet").innerHTML = `<div class="tr-sheet-card" role="dialog" aria-label="Log session">
    <div class="tr-grab"></div>
    <div class="tr-snav"><button data-act="tr-close">Cancel</button><div class="tr-t b">Log ${esc(s.code)}</div><button class="b" data-act="tr-save-log" data-id="${s.id}">Save</button></div>
    <div class="tr-sbody">
      <div class="tr-sh"><h2>Effort</h2><a id="tr-eff-l">—</a></div>
      <div class="tr-list"><div class="tr-rpe">${Array.from({ length: 10 }, (_, i) => `<button data-eff="${i + 1}">${i + 1}</button>`).join("")}</div><div class="tr-rpe-l"><span>Easy</span><span>Max</span></div>
        <div class="tr-row"><div class="tr-main"><div class="tr-t">Load</div></div><div class="tr-segc sm" id="tr-load">${[["too_light", "Light"], ["right", "Right"], ["too_heavy", "Heavy"]].map(([k, l]) => `<button data-load="${k}" class="${k === "right" ? "on" : ""}">${l}</button>`).join("")}</div></div>
      </div>
      <div class="tr-sh"><h2>What you did</h2><a>Tap to change</a></div>
      <div class="tr-list">${ex.map((b, i) => `<div class="tr-lex" data-i="${i}"><div class="tr-row"><div class="tr-main"><div class="tr-t">${esc(b.name)}</div><div class="tr-s">Plan ${esc(plannedText(b) || "as written")}</div></div><span class="tr-ok">${G.checkc}</span></div>
        <input class="tr-input sm" data-done="${i}" placeholder="What you did, e.g. 3x10 @ 2x20 kg" hidden></div>`).join("")}
        ${runs ? `<div class="tr-lex"><div class="tr-row"><div class="tr-main"><div class="tr-t">Running · ${runs.toFixed(runs % 1 ? 1 : 0)} km</div><div class="tr-s">Average pace (optional)</div></div><input class="tr-input xs" id="tr-pace" placeholder="5:55" inputmode="numeric"></div></div>` : ""}
      </div>
      <div class="tr-sh"><h2>Note for the coach</h2></div>
      <textarea id="tr-note" class="tr-input" rows="3" placeholder="How did it feel? Use the mic on your keyboard."></textarea>
      <div class="tr-foot">Saves one file to training-data. Your next /coach reads it.${minutes ? ` Timer: ${minutes} min.` : ""}</div>
      <p class="tr-err" id="tr-log-err"></p>
    </div></div>`;
  $("tr-sheet").hidden = false;
  $("tr-sheet").dataset.minutes = minutes || "";
  document.body.classList.add("tr-noscroll");
}
function openSettings() {
  const d = T.data;
  $("tr-sheet").innerHTML = `<div class="tr-sheet-card short" role="dialog" aria-label="Settings">
    <div class="tr-grab"></div>
    <div class="tr-snav"><span></span><div class="tr-t b">Settings</div><button class="b" data-act="tr-close">Done</button></div>
    <div class="tr-sbody">
      <div class="tr-list">
        <div class="tr-row"><div class="tr-main"><div class="tr-t">Training data</div></div><span class="tr-v">${LOCAL ? "test copy" : esc(REPO)}</span></div>
        <div class="tr-row"><div class="tr-main"><div class="tr-t">Last updated</div></div><span class="tr-v">${d?.fetched ? new Date(d.fetched).toLocaleString("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit" }) : "never"}</span></div>
        <div class="tr-row"><div class="tr-main"><div class="tr-t">Logs waiting to upload</div></div><span class="tr-v">${T.queue.length}</span></div>
        <div class="tr-row"><div class="tr-main"><div class="tr-t">Logs in the repo</div></div><span class="tr-v">${d?.logs?.length ?? 0}</span></div>
      </div>
      <button class="tr-btn gray" data-act="tr-refresh-close">${G.refresh} Refresh now</button>
      <a class="tr-btn gray" href="https://github.com/${REPO}" target="_blank" rel="noopener">Open data on GitHub</a>
      <button class="tr-btn danger" data-act="tr-disconnect">Disconnect this phone</button>
      <div class="tr-foot tr-center">Trainer · version 25. The token only opens ${esc(REPO)} and never leaves this phone.</div>
    </div></div>`;
  $("tr-sheet").hidden = false;
  document.body.classList.add("tr-noscroll");
}
function toast(msg) {
  let el = $("tr-toast");
  if (!el) { el = document.createElement("div"); el.id = "tr-toast"; document.body.appendChild(el); }
  el.textContent = msg; el.classList.add("on");
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("on"), 2200);
}
async function quickLog(id) {
  const s = findSession(id);
  if (!s) return;
  const today = isoToday();
  const obj = { session: id, date: s.date <= today ? actualDate(s) : today, logged_at: new Date().toISOString(), source: "app-quick",
    effort: null, load: "right", exercises: loggable(s).map(b => ({ name: b.name, planned: plannedText(b), done: "as planned" })),
    run_pace: null, minutes: null, note: "", processed_by_coach: null };
  await storeLog(obj, `log: ${s.code} ${s.title} (app, as planned)`);
  toast(`${s.code} logged as planned`);
}
async function storeLog(obj, msg) {
  const path = `log/${obj.date}-${obj.session}.json`;
  let queued = false;
  try { await putFile(path, obj, msg); }
  catch (e) { T.queue.push({ path, obj, msg }); store.set("tr-queue", T.queue); queued = true; }
  const name = path.slice(4);
  if (T.data && !T.data.logs.includes(name)) { T.data.logs.push(name); store.set("tr-cache", T.data); }
  render();
  return queued;
}
function closeSheet() { $("tr-sheet").hidden = true; $("tr-sheet").innerHTML = ""; document.body.classList.toggle("tr-noscroll",!!T.peek); }

async function saveLog(id) {
  const s = findSession(id), ex = loggable(s);
  const eff = $("tr-sheet").querySelector("[data-eff].on");
  const load = $("tr-sheet").querySelector("[data-load].on");
  const exercises = ex.map((b, i) => {
    const inp = $("tr-sheet").querySelector(`[data-done="${i}"]`);
    const done = inp && !inp.hidden && inp.value.trim() ? inp.value.trim() : "as planned";
    return { name: b.name, planned: plannedText(b), done };
  });
  const pace = $("tr-pace")?.value.trim();
  const today = isoToday();
  const obj = {
    session: id, date: s.date <= today ? actualDate(s) : today, logged_at: new Date().toISOString(), source: "app",
    effort: eff ? Number(eff.dataset.eff) : null, load: load ? load.dataset.load : null,
    exercises, run_pace: pace || null, minutes: Number($("tr-sheet").dataset.minutes) || null,
    note: $("tr-note").value.trim(), processed_by_coach: null,
  };
  const btn = $("tr-sheet").querySelector('[data-act="tr-save-log"]');
  btn.textContent = "Saving…";
  const queued = await storeLog(obj, `log: ${s.code} ${s.title} (app)`);
  closeSheet(); render();
  toast(queued ? "No connection. Saved, uploads later" : `${s.code} saved for the coach`);
}

// ---------- plan timers inside the Timers tab ----------
function renderPlanTimers() {
  const box = $("plan-timers");
  if (!box) return;
  if (!T.data) { box.innerHTML = ""; return; }
  const today = isoToday(), mon = mondayOf(today), sun = addDays(mon, 6);
  const ses = allSessions().filter(s => s.date >= today && s.date <= addDays(sun, 7) && s.status !== "skipped").slice(0, 6);
  box.innerHTML = ses.length ? `<h2>From your plan</h2><div class="tr-hscroll">${ses.map(s => `<div class="tr-pcard">${sportIcon(s)}<span class="tr-cap ${s.date === today ? "y" : "gr"}">${s.date === today ? "Today" : dayMid(s.date)}</span><div class="tr-t b">${esc(s.code)} · ${esc(s.title)}</div><div class="tr-s">${s.duration_min} min${s.optional ? " · bonus" : ""}</div><button class="tr-play" data-start="${s.id}">${G.play} Start</button></div>`).join("")}</div>` : "";
}

// ---------- events ----------
document.addEventListener("click", e => {
  const t = e.target.closest("[data-month],[data-day],[data-quick],[data-tab],[data-session],[data-start],[data-log],[data-week],[data-act^='tr-'],[data-eff],[data-load],.tr-lex .tr-row");
  if (!t) return;
  if (t.matches(".tr-lex .tr-row")) {
    const inp = t.parentElement.querySelector("input[data-done]");
    if (inp) { inp.hidden = !inp.hidden; t.querySelector(".tr-ok").classList.toggle("off", !inp.hidden); if (!inp.hidden) inp.focus(); }
    return;
  }
  if (t.dataset.eff) { t.parentElement.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === t)); $("tr-eff-l").textContent = t.dataset.eff; return; }
  if (t.dataset.load) { t.parentElement.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === t)); return; }
  if (t.dataset.quick) { e.stopPropagation(); return quickLog(t.dataset.quick); }
  if(t.dataset.tab){
    if(t.dataset.tab==="goal"){
      T.month=true;T.calendarDay=isoToday();T.pane="goals";return setTab("week");
    }
    const body=t.closest("#why-fit");
    setTab(t.dataset.tab);
    if(body){
      const section=$("body-metrics");
      if(section?.nextElementSibling?.matches("details"))section.nextElementSibling.open=true;
      section?.scrollIntoView({block:"center"});
    }
    return;
  }
  if (t.dataset.start) { e.stopPropagation(); return startSession(t.dataset.start); }
  if (t.dataset.log) { e.stopPropagation(); return openLog(t.dataset.log); }
  if(t.dataset.month || t.dataset.day){
    if(t.dataset.day || !t.closest(".cal-heading,.cal-jump"))T.pane="calendar";
    const d=t.dataset.day || t.dataset.month;
    const firstSession=allSessions().find(s=>monthKey(s.date)===monthKey(d));
    T.calendarDay=t.dataset.month && d.endsWith("-01") && d!==isoToday() && firstSession?firstSession.date:d;T.month=true;T.session=null;T.tab="week";
    showView("trainer");render();
    if(t.dataset.day){
      const focus=$("cal-focus");
      if(focus && (focus.getBoundingClientRect().top<0 || focus.getBoundingClientRect().bottom>innerHeight-175))
        focus.scrollIntoView({block:"center"});
    }else window.scrollTo(0,0);
    return;
  }
  if(t.dataset.week!==undefined){T.month=false;T.weekOffset=Number(t.dataset.week);return setTab("week");}
  if(t.dataset.session){
    if(T.peek)closePeek();
    if(["summary","week","progress","goal"].includes(T.tab) && !T.session){
      const drawer=$("session-layer");
      T.peek=t.dataset.session;
      drawer.innerHTML=sessionView(T.peek);
      $("peek-bg").hidden=false;
      drawer.hidden=false;
      drawer.scrollTop=0;
      document.body.classList.add("tr-noscroll");
      return;
    }
    T.backScroll=window.scrollY;
    T.session=t.dataset.session;render();window.scrollTo(0,0);return;
  }
  const act = t.dataset.act;
  if (act === "tr-open-timer") {closeSheet();return startSession(t.dataset.id,true);}
  if (act === "tr-back" && T.peek) return closePeek();
  if (act === "tr-back") { T.session = null; render(); window.scrollTo(0,T.backScroll||0); }
  if (act === "tr-refresh") load();
  if (act === "tr-close") closeSheet();
  if (act === "tr-save-log") saveLog(t.dataset.id);
  if (act === "tr-save-token") {
    const v = $("tr-token-in").value.trim();
    if (!v) return;
    T.token = v; store.set("tr-token", v); load();
  }
  if (act === "tr-settings") openSettings();
  if (act === "tr-disconnect") {
    if (t.dataset.armed !== "1") { t.dataset.armed = "1"; t.textContent = "Tap again to disconnect"; return; }
    T.token = ""; T.data = null; store.set("tr-token", ""); store.set("tr-cache", null); closeSheet(); render();
  }
  if (act === "tr-refresh-close") { closeSheet(); load(); }
});
$("tr-sheet").addEventListener("click", e => { if (e.target.id === "tr-sheet") closeSheet(); });

setInterval(() => {
  if (T.token && !LOCAL && !document.hidden && !$("trainer").hidden && $("tr-sheet").hidden && !T.session && !T.peek && !document.querySelector("#tr-view details[open]") && !document.activeElement.matches("input,textarea")) load();
}, 15 * 60 * 1000);
// ---------- start ----------
voiceCoach.init();
paintTabs();
if (T.token || LOCAL) { setTab(LOCAL && QS.get("tab") || "summary"); load().then(() => {
  if (!LOCAL) return;
  if (QS.get("week")) { T.month=false; T.weekOffset = Number(QS.get("week")); render(); }
  if (QS.get("session")) { T.session = QS.get("session"); render(); }
  if (QS.get("log")) openLog(QS.get("log"));
}); } else { setTab("summary"); }
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && (T.token || LOCAL) && !$("trainer").hidden) load();
});
})();

player.restore();
