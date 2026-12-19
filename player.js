// One timer, two presentations. Persist deadlines rather than counting background ticks.
const player = (() => {
  const key="coach-session-v1", box=$("mini");
  let active=false, full=false, source="trainer", phaseKey="", lastTime="";
  function save(){
    if(!active)return;
    store.set(key,{workout,idx,endAt,remaining,running,activeMs,resumedAt,source,muted,saved:Date.now()});
  }
  function show(){
    box.hidden=!active||full||!$("edit").hidden;
    document.body.classList.toggle("docked",!box.hidden);
  }
  function draw(){
    if(!active)return;
    const p=phases[idx];
    const id=[idx,running,full].join(":");
    if(phaseKey!==id){
      phaseKey=id;
      const next=phases.slice(idx+1).find(x=>x.type==="work");
      const title=p?.type==="work"?p.name:p?.type==="rest"?"Rust":p?.type==="prepare"?"Voorbereiden":p?"Cooling-down":"Sessie klaar";
      const set=x=>x?.set?" · "+x.set+"/"+x.sets:x?.round?" · ronde "+x.round:"";
      $("mini-title").textContent=title+(p?.type==="work"?set(p):"");
      if(p?.type==="work" && p.detail)$("mini-title").textContent+=" · "+p.detail;
      $("mini-next").textContent=next?"Straks: "+next.name+set(next):p?"Laatste onderdeel":"Tik om af te sluiten";
      $("mini-play").innerHTML=icon(running?"pause":"play");
      $("mini-play").setAttribute("aria-label",running?"Pauzeren":"Starten");
      $("mini-play").hidden=!p;
      $("mini-next-btn").innerHTML=p?.manual?"✓":icon("next");
      $("mini-next-btn").setAttribute("aria-label",p?.manual?"Set voltooid":"Volgende fase");
      $("mini-next-btn").hidden=!p;
      $("mini-close").textContent=p?"×":"Klaar";
      $("mini-close").setAttribute("aria-label",p?"Stop sessie":"Sessie afsluiten");
      box.dataset.phase=p?.type||"done";
      $("mini-open").title=[title,p?.detail,$("mini-next").textContent].filter(Boolean).join(" · ");
    }
    if(p?.type==="rest") $("mini-title").textContent=running && remaining<=10000?"Bijna klaar":"Rust";
    const value=p?mmss(Math.max(0,remaining)/1000):"00:00";
    if(value!==lastTime){$("mini-time").textContent=lastTime=value;}
    const frac=p?.dur?1-remaining/(p.dur*1000):idx/phases.length;
    $("mini-progress").style.transform="scaleX("+Math.max(0,Math.min(1,frac))+")";
  }
  function start(){
    source=$("home").hidden?"trainer":"home";
    if(!$("run").hidden)source=workout.sessionId?"trainer":"home";
    if($(source).hidden)showView(source);
    active=true; full=false;phaseKey="";lastTime="";
    show();draw();save();
  }
  function expand(){
    if(!phases[idx])return $("back").click();
    source=$("home").hidden?"trainer":"home";
    full=true;showView("run");show();render();
  }
  function shrink(){
    full=false;showView(source);show();draw();save();
  }
  function close(){
    active=false;full=false;store.set(key,null);show();
  }
  function restore(){
    const x=store.get(key,null);
    if(!x?.workout || !Number.isInteger(x.idx))return;
    try{
      const list=buildPhases(normalize(x.workout));
      if(x.idx<0||x.idx>list.length||!Number.isFinite(x.endAt))throw Error();
      workout=x.workout;phases=list;idx=x.idx;endAt=x.endAt;remaining=x.remaining;
      running=!!x.running && idx<list.length;activeMs=x.activeMs;resumedAt=x.resumedAt;
      muted=!!x.muted;paintMute();voiceCoach.paint();
      active=true;full=false;source=x.source==="home"?"home":"trainer";
      $("title").textContent=workout.title;
      if(running){timerId=setInterval(tick,100);tick();}
      if(phases[idx])render();
      show();draw();save();
    }catch{close();}
  }
  $("mini-open").onclick=expand;
  $("mini-play").onclick=toggle;
  $("mini-next-btn").onclick=()=>phases[idx]?.manual?$("complete-set").click():skip();
  $("mini-close").onclick=()=>{if(!phases[idx]||confirm("Sessie stoppen en de timer sluiten?"))$("back").click();};
  $("minimize").onclick=shrink;
  window.addEventListener("pagehide",save);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)save();});
  window.addEventListener("pageshow",e=>{if(e.persisted && running)tick();});
  return {start,save,show,draw,close,restore,active:()=>active,full:()=>full};
})();

window.syncPlayerView=player.show;
