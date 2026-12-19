// Device-local coaching. Only the current cue is spoken. No microphone or external TTS service.
const voiceCoach = (() => {
  const synth = window.speechSynthesis;
  const settings = {quiet:true, style:"personal", voice:"", volume:80, tones:55, rate:100, mix:true, ...store.get("coach-audio",{})};
  const sheet = document.createElement("dialog");
  sheet.id = "voice-sheet";
  sheet.lang = "nl";
  sheet.innerHTML = `<form method="dialog"><header><b>Audio coach</b><button aria-label="Sluiten">Klaar</button></header>
    <label>Muziekmodus<input type="checkbox" id="vc-quiet"></label>
    <p>Met muziekmodus aan blijven stem en piepjes stil. De timer toont alle wissels. Zet deze modus uit voor gesproken coaching.</p>
    <label>Coaching<select id="vc-style"><option value="minimal">Minimal · alleen wissels</option><option value="personal">Personal · sets en rust</option><option value="performance">Performance · extra focus</option><option value="classic">Classic · English</option><option value="off">Stem uit</option></select></label>
    <label>Stem<select id="vc-voice"></select></label>
    <label>Stemvolume <output></output><input type="range" min="0" max="100" id="vc-volume"></label>
    <label>Timerpiepjes <output></output><input type="range" min="0" max="100" id="vc-tones"></label>
    <label>Spreektempo <output></output><input type="range" min="75" max="125" step="5" id="vc-rate"></label>
    <label>Audiomix proberen<input type="checkbox" id="vc-mix"></label>
    <p id="vc-status" aria-live="polite"></p>
    <button type="button" id="vc-test">Stem testen</button>
    <p>Houd de app open. Gebruik het maantje om het scherm te dimmen. iOS bepaalt of andere audio blijft spelen.</p></form>`;
  document.body.append(sheet);
  const el=k=>document.getElementById("vc-"+k);
  let warned=false;
  function mix(){
    try{
      if(settings.quiet || !navigator.audioSession)return false;
      navigator.audioSession.type=settings.mix?"ambient":"auto";
      return navigator.audioSession.type==="ambient";
    }catch{return false;}
  }
  function voices(){
    return (synth?.getVoices()||[]).filter(v=>v.localService && /^nl[-_]/i.test(v.lang));
  }
  function refresh(){
    const list=voices();
    el("voice").replaceChildren(new Option("Automatisch · Nederlands",""),...list.map(v=>new Option(v.name+" · "+v.lang,v.voiceURI)));
    el("voice").value=list.some(v=>v.voiceURI===settings.voice)?settings.voice:"";
    el("voice").disabled=settings.style==="classic" || !list.length;
  }
  function paint(){
    document.querySelectorAll("[data-audio-label]").forEach(n=>n.textContent=settings.quiet?"Muziekmodus":muted?"Gedempt":el("style").selectedOptions[0]?.textContent.split(" · ")[0]);
  }
  function stop(){
    if(synth?.speaking || synth?.pending)synth.cancel();
  }
  function speak(text,preview=false){
    if(settings.quiet || !text || muted || !synth || !settings.volume || settings.style==="off")return;
    mix();
    stop();
    const u=new SpeechSynthesisUtterance(text);
    const english=settings.style==="classic";
    u.lang=english?"en-GB":"nl-NL";
    const list=voices(), v=list.find(x=>x.voiceURI===settings.voice)||list.find(x=>x.lang==="nl-NL")||list[0];
    if(!english && v)u.voice=v;
    u.rate=settings.rate/100;u.volume=settings.volume/100;
    if(preview)u.onerror=ev=>{if(!["canceled","interrupted"].includes(ev.error))el("status").textContent="Geen spraak beschikbaar. Controleer je toestelstemmen.";};
    synth.speak(u);
  }
  function phrase(p,next,style=settings.style){
    const classic=style==="classic", brief=style==="minimal";
    if(p.type==="done")return classic?"Done":brief?"Klaar.":"Training afgerond. Hoe voelde het? Leg het vast in je logboek.";
    if(p.type==="cooldown")return classic?"Cooldown":"Tijd om af te bouwen.";
    if(classic)return p.type==="work"?(p.announceName?p.name:""):p.next?"Next: "+p.next:"";
    if(p.type==="prepare")return p.dur<4?"":(brief?"Eerst: ":"We beginnen met ")+p.next+".";
    if(p.type==="rest"){
      if(p.dur<5)return "";
      const change=next && next.name!==p.name;
      if(brief)return change?"Hierna: "+p.next+".":"Rust.";
      const cue=p.dur+" seconden rust.";
      return change && p.dur>=12?cue+" Hierna: "+p.next+".":cue;
    }
    const label=p.set?"Set "+p.set+" van "+p.sets:"Ronde "+p.round;
    if(!p.manual && p.dur<5)return "";
    if(brief || (!p.manual && p.dur<12))return p.set>1?label+".":p.name+".";
    if(p.set>1){
      if(p.set===p.sets)return "Laatste set. "+p.name+".";
      return label+". "+(style==="performance"?"Focus op je techniek.":p.set%2===0?"Je kunt beginnen.":"Neem je tijd.");
    }
    const detail=(p.detail||"").replace(/(\d)\s*[x×]\s*(\d)/gi,"$1 keer $2").replace(/(\d)\s*[-–]\s*(\d)/g,"$1 tot $2").replace(/\bkg\b/gi,"kilo").replace(/\breps\b/gi,"herhalingen").replace(/\s*·\s*/g,", ");
    return [p.name,label,p.manual && detail.length<70?detail:""].filter(Boolean).join(". ")+".";
  }
  function cue(p,next){
    warned=false;
    if(p.type==="work")sound.work();
    else if(p.type==="rest"||p.type==="cooldown")sound.rest();
    const text=phrase(p,next);
    if(text)speak(text);else stop();
  }
  function reset(){warned=false;stop();}
  function reminder(p,ms){
    if(warned || p.type!=="rest" || p.dur<20 || ms>10000 || ms<9000)return;
    warned=true;
    if(["personal","performance"].includes(settings.style))
      speak(settings.style==="performance"?"Nog tien seconden. Maak je klaar.":"Nog tien seconden.");
  }
  function init(){
    refresh();
    for(const k in settings){
      const input=el(k);
      if(input.type==="checkbox")input.checked=settings[k];
      else if(k!=="voice")input.value=settings[k];
      const display=()=>{if(input.type==="range")input.parentNode.querySelector("output").value=input.value+"%";};
      display();
      input.oninput=()=>{
        settings[k]=input.type==="checkbox"?input.checked:input.type==="range"?Number(input.value):input.value;
        store.set("coach-audio",settings); display();stop();
        if(k==="quiet"){
          cancelCountdown();
          if(settings.quiet && ctx){ctx.close().catch(()=>{});ctx=null;}
          else if(running){unlockAudio();scheduleCountdown();}
          el("test").disabled=settings.quiet || running || muted;
          el("status").textContent=settings.quiet?"Alleen visuele aanwijzingen.":"Spraak kan andere audio onderbreken.";
        }
        if(k==="style")refresh();
        if(k==="mix")mix();
        if(k==="tones"){if(running && settings.tones)unlockAudio();scheduleCountdown();}
        paint();
      };
    }
    synth?.addEventListener?.("voiceschanged",refresh);
    document.addEventListener("click",ev=>{
      if(!ev.target.closest("[data-audio]"))return;
      refresh();
      el("status").textContent=muted?"De timer is gedempt. Zet het geluid eerst aan.":running?"De timer loopt door. Pauzeer voor de test.":!synth?"Spraak is niet beschikbaar op dit toestel.":"De test duurt enkele seconden en wordt niet gelogd.";
      el("test").disabled=settings.quiet || running || muted;
      if(settings.quiet)el("status").textContent="Alleen visuele aanwijzingen.";
      sheet.showModal();
    });
    sheet.onclose=()=>{if(!running)stop();};
    el("test").onclick=()=>{
      if(running||muted)return;
      stop();
      const mixed=mix();
      if(settings.tones){unlockAudio();sound.tick();}
      const sample=phrase({type:"work",set:2,sets:3,name:"Schouders",manual:true,announceName:true});
      el("status").textContent=(!settings.volume || settings.style==="off" || !synth?"Stem uit. ":sample+" ")+(mixed?"Mixmodus aangevraagd.":"Controleer of je muziek blijft spelen.");
      speak(sample,true);
    };
    paint();
  }
  return {settings,init,mix,stop,paint,speak,phrase,cue,reminder,reset};
})();
