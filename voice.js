// Device-local coaching. Only the current cue is spoken. No microphone or external TTS service.
const voiceCoach = (() => {
  const synth = window.speechSynthesis;
  const settings = {quiet:true, style:"personal", voice:"", volume:80, tones:55, rate:100, clips:true, ...store.get("coach-audio",{})};
  const sheet = document.createElement("dialog");
  sheet.id = "voice-sheet";
  sheet.lang = "nl";
  sheet.innerHTML = `<form method="dialog"><header><b>Audio coach</b><button aria-label="Sluiten">Klaar</button></header>
    <label>Geluid<select id="vc-route"><option value="clips">Coach + muziek</option><option value="speech">Uitgebreide stem</option><option value="silent">Alleen beeld</option></select></label>
    <p id="vc-help"></p>
    <label>Coaching<select id="vc-style"><option value="minimal">Minimal · alleen wissels</option><option value="personal">Personal · sets en rust</option><option value="performance">Performance · extra focus</option><option value="classic">Classic · English</option><option value="off">Stem uit</option></select></label>
    <label>Stem<select id="vc-voice"></select></label>
    <label>Stemvolume <output></output><input type="range" min="0" max="100" id="vc-volume"></label>
    <label>Timerpiepjes <output></output><input type="range" min="0" max="100" id="vc-tones"></label>
    <label>Spreektempo <output></output><input type="range" min="75" max="125" step="5" id="vc-rate"></label>
    <p id="vc-status" aria-live="polite"></p>
    <button type="button" id="vc-test">Stem testen</button>
    <p>Houd de app open. Gebruik het maantje om het scherm te dimmen. iOS bepaalt of andere audio blijft spelen.</p></form>`;
  document.body.append(sheet);
  const el=k=>document.getElementById("vc-"+k);
  let warned=false;
  function mix(){
    try{
      if(settings.quiet || !navigator.audioSession)return false;
      const type=settings.clips?"ambient":"auto";
      if(navigator.audioSession.type!==type)navigator.audioSession.type=type;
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
    document.querySelectorAll("[data-audio-label]").forEach(n=>n.textContent=muted?"Gedempt":settings.quiet?"Alleen beeld":settings.clips?"Coach + muziek":"Uitgebreide stem");
  }
  let serial=0, source=null, speaking=false;
  const buffers=new Map();
  function stop(){
    serial++;
    if(source){source.stop();source=null;}
    if(speaking){synth.cancel();speaking=false;}
  }
  function fileFor(p){
    if(p.type==="work")return p.set>1?(p.set===p.sets?"last":"set"):p.round>1?"round":"start";
    return {prepare:"ready",rest:"rest",cooldown:"cool",done:"done"}[p.type]||"next";
  }
  async function clip(file){
    const id=serial, audio=ctx;
    if(!audio || !mix()){
      el("status").textContent="Geen audiomix beschikbaar. De coach blijft stil.";
      return;
    }
    try{
      if(!buffers.has(file)){
        const res=await fetch("cues/"+file+".wav");
        if(!res.ok)throw Error();
        buffers.set(file,await audio.decodeAudioData(await res.arrayBuffer()));
      }
      if(id!==serial || audio!==ctx)return;
      if(audio.state!=="running"){
        await Promise.race([audio.resume(),new Promise(resolve=>setTimeout(resolve,1500))]);
        if(id!==serial || audio!==ctx)return;
        if(audio.state!=="running")throw Error();
      }
      const node=audio.createBufferSource(), gain=audio.createGain();
      node.buffer=buffers.get(file);
      node.playbackRate.value=settings.rate/100;
      gain.gain.value=settings.volume/100;
      node.connect(gain).connect(audio.destination);
      source=node;
      node.onended=()=>{if(source===node)source=null;};
      node.start();
      if(file==="test")el("status").textContent="Test gestart. Niets gehoord? Zet de stille modus uit en controleer je mediavolume.";
    }catch{
      if(id===serial)el("status").textContent="Fragment niet gestart. Probeer opnieuw met de app open en verbinding.";
    }
  }
  function speak(text,preview=false,file="start"){
    if(settings.quiet || muted || !settings.volume)return;
    stop();
    if(settings.clips)return clip(file);
    if(!text || !synth || settings.style==="off")return;
    const u=new SpeechSynthesisUtterance(text);
    const english=settings.style==="classic";
    u.lang=english?"en-GB":"nl-NL";
    const v=voices().find(x=>x.voiceURI===settings.voice);
    if(!english && v)u.voice=v;
    u.rate=settings.rate/100;u.volume=settings.volume/100;
    if(preview)u.onerror=ev=>{if(!["canceled","interrupted"].includes(ev.error))el("status").textContent="Geen spraak beschikbaar. Controleer je toestelstemmen.";};
    speaking=true;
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
    if(settings.clips || text)speak(text,false,fileFor(p));else stop();
  }
  function reset(){warned=false;stop();}
  function reminder(p,ms){
    if(warned || p.type!=="rest" || p.dur<20 || ms>10000 || ms<9000)return;
    warned=true;
    if(settings.clips || ["personal","performance"].includes(settings.style))
      speak(settings.style==="performance"?"Nog tien seconden. Maak je klaar.":"Nog tien seconden.",false,"ten");
  }
  function controls(){
    el("route").value=settings.quiet?"silent":settings.clips?"clips":"speech";
    for(const k of ["style","voice","tones","volume","rate"])
      el(k).parentNode.style.display=settings.quiet || (settings.clips && !["volume","rate"].includes(k))?"none":"";
    el("help").textContent=settings.quiet?"De timer geeft alleen visuele aanwijzingen.":settings.clips?"Korte Nederlandse aanwijzingen zonder piepjes. Zet de stille modus van je iPhone uit.":"Oefeningen en sets via de systeemstem. Dit kan muziek onderbreken.";
    const reason=muted?"Zet het timergeluid aan.":running?"Pauzeer voor de test.":settings.quiet?"":!settings.volume?"Verhoog het stemvolume.":!settings.clips && (!synth || settings.style==="off")?"Stem uit of niet beschikbaar.":"";
    el("test").disabled=settings.quiet || !!reason;
    el("status").textContent=reason;
    paint();
  }
  function init(){
    el("route").onchange=()=>{
      stop();cancelCountdown();
      if(ctx){ctx.close().catch(()=>{});ctx=null;}
      settings.quiet=el("route").value==="silent";
      settings.clips=el("route").value==="clips";
      store.set("coach-audio",settings);
      controls();
      if(running){unlockAudio();scheduleCountdown();}
    };
    refresh();
    for(const k in settings){
      const input=el(k);if(!input)continue;
      if(input.type==="checkbox")input.checked=settings[k];
      else if(k!=="voice")input.value=settings[k];
      const display=()=>{if(input.type==="range")input.parentNode.querySelector("output").value=input.value+"%";};
      display();
      input.oninput=()=>{
        settings[k]=input.type==="checkbox"?input.checked:input.type==="range"?Number(input.value):input.value;
        store.set("coach-audio",settings); display();stop();
        if(k==="style")refresh();
        controls();
        if(k==="tones"){if(running && settings.tones)unlockAudio();scheduleCountdown();}
        paint();
      };
    }
    synth?.addEventListener?.("voiceschanged",refresh);
    document.addEventListener("click",ev=>{
      if(!ev.target.closest("[data-audio]"))return;
      refresh();
      controls();
      sheet.showModal();
    });
    sheet.onclose=()=>{if(!running)stop();};
    el("test").onclick=()=>{
      if(running||muted)return;
      stop();
      if(settings.clips){
        el("status").textContent="Test laden…";
        unlockAudio();
        return speak("",true,"test");
      }
      const sample=phrase({type:"work",set:2,sets:3,name:"Schouders",manual:true,announceName:true});
      el("status").textContent=sample;
      speak(sample,true);
    };
    paint();
  }
  return {settings,init,mix,fileFor,stop,paint,speak,phrase,cue,reminder,reset};
})();
