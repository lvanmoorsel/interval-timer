const vm = require("node:vm"), fs = require("node:fs"), assert = require("node:assert/strict");
const spoken = [];
const context = {
  store: {get: (_, d) => d}, document: {createElement:()=>({}),body:{append(){}}},
  window: {speechSynthesis:{speak:u=>spoken.push(u.text), cancel(){}, getVoices:()=>[]}},
  SpeechSynthesisUtterance: class {constructor(text){this.text=text;}},
  navigator:{}, muted:false, sound:{work(){},rest(){}}
};
const coach=vm.runInNewContext(fs.readFileSync(__dirname+"/../voice.js","utf8")+";voiceCoach",context);
const set={type:"work",manual:true,name:"Press",set:1,sets:3,detail:"2 × 4 kg · 8-10 reps",announceName:true};
assert.equal(coach.phrase(set),"Press. Set 1 van 3. 2 keer 4 kilo, 8 tot 10 herhalingen.");
assert.equal(coach.phrase(set,null,"classic"),"Press");
assert.equal(coach.phrase(set,null,"minimal"),"Press.");
assert.match(coach.phrase({...set,set:3}),/Laatste set/);
const rest={type:"rest",dur:30,name:"Press",next:"Press"};
coach.cue(rest,set);assert.equal(spoken.length,0);assert.equal(coach.fileFor(rest),"rest");assert.equal(coach.fileFor({...set,set:3}),"last");coach.settings.clips=false;coach.settings.quiet=false;coach.cue(rest,set);
for (let t=10500;t>8000;t-=100)coach.reminder(rest,t);
assert.deepEqual(spoken,["30 seconden rust.","Nog tien seconden."]);
context.muted=true;coach.cue(set);assert.equal(spoken.length,2);
context.muted=false;coach.settings.style="off";coach.cue(set);assert.equal(spoken.length,2);
console.log("PASS coaching, units, minimal, classic, reminder, mute");
