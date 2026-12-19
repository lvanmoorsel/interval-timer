// One primary pictogram per session. Completion stays a separate symbol.
const sportIcons = {
  run:["Run","#75d5ff","M16 3a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 0 1 3.6 0ZM5 10l3-4 5 1-3 6 5 2 2 6M13 7l3 4h4M10 13l-3 5H2"],
  chest:["Chest · push","#ff947f","M9 3 8 5 4 6 2 10l2 3 2-1 1 8 5 1 5-1 1-8 2 1 2-3-2-4-4-1-1-2M6 9q3-2 6 0 3-2 6 0M6 12q2 3 6 1 4 2 6-1M12 9v4"],
  back:["Back · pull","#bfa2ff","M9 3 8 5 4 6 2 10l3 2 1-1 1 4 2 3v3h6v-3l2-3 1-4 1 1 3-2-2-4-4-1-1-2M5 8l5 3 2 6 2-6 5-3M12 6v11"],
  interval:["Interval","#ffd66a","M9 2h6m-3 0v3m6 2 2-2M20 13a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM8 15v-3m4 3V9m4 6v-4"],
  legs:["Legs","#72e6be","M6 3h12l1 7-3 5-1 6h-3l1-8 2-3M6 3l-1 7 3 5 1 6h3l-1-8-2-3M6 6h12M12 7v3"],
  shoulders:["Shoulders","#ffb483","M9 3v3L5 7Q2 8 2 13v5h4l1-6m8-9v3l4 1q3 1 3 6v5h-4l-1-6M5 7q4 1 2 5l1 9m11-14q-4 1-2 5l-1 9M9 9h6"],
  core:["Core","#efadff","M5 4l2 5-1 10 6 2 6-2-1-10 2-5M9 6h6M12 6v12M9 10h6m-6 4h6m-6 4h6"],
  bike:["Bike","#77deda","M9 16a3.7 3.7 0 1 1-7.4 0 3.7 3.7 0 0 1 7.4 0Zm13.5 0a3.7 3.7 0 1 1-7.4 0 3.7 3.7 0 0 1 7.4 0ZM5.3 16l4-8h7l-4.5 8H5.3M8 5l4 11M6 5h4m9 11L15 4h3"],
  circuit:["Circuit","#9caeff","M4 10a8 8 0 0 1 14-4l2 3m0-5v5h-5m5 5A8 8 0 0 1 6 18l-2-3m0 5v-5h5m2-6 4 3-4 3Z"],
  carry:["Grip & carry","#ffaf77","M8 10V7a4 4 0 0 1 8 0v3M5 10h14l2 10H3ZM9 14h6"],
  hyrox:["HYROX","#f7e53b","M3 19h15l4-4M7 16h10M9 16 5 4m9 12L10 4m3 8h5v4M3 7l4 12"],
  race:["Race","#fff188","M5 22V3q4-2 8 0t8 0v11q-4 2-8 0t-8 0M5 8q4-2 8 0t8 0M10 2v11m6-9v11"],
  recovery:["Herstel","#9fdf98","M4 18C0 7 12 9 20 3c1 10-1 18-13 16M3 22l12-10"],
  strength:["Kracht","#d2d6e0","M7 12h10M3 9v6m3-9v12m12-12v12m3-9v6M3 12h3m12 0h3"]
};
function sportType(s){
  const t=(s.title||"").toLowerCase();
  if(s.code==="RACE"||/wedstrijd|race day/.test(t))return "race";
  if(/interval|tabata|emom|hiit/.test(t))return "interval";
  if(/herstel|recovery|mobiliteit|shakeout|race-opener/.test(t))return "recovery";
  if(/hyrox|riddersterk|simulatie|box ·|racevorm/.test(t))return "hyrox";
  if(/circuit|power-endurance/.test(t))return "circuit";
  if(/fiets|bike|cycling/.test(t))return "bike";
  if(/chest|borst|bench|push|press/.test(t)&&!/shoulder press/.test(t))return "chest";
  if(/shoulder|schouder/.test(t))return "shoulders";
  if(/back|rug|pull/.test(t))return "back";
  if(/lower|benen|leg[s ]|squat|deadlift|hinge|trap bar/.test(t))return "legs";
  if(/core|buik|abs\b/.test(t))return "core";
  if(/grip|carry/.test(t))return "carry";
  if(/run|loop|lopen|kilometer|\bkm\b/.test(t))return "run";
  if(s.type==="interval")return "interval";
  return "strength";
}
function sportIcon(s){
  const [label,color,path]=sportIcons[sportType(s)];
  return `<i class="sport-icon" style="--sport:${color}" role="img" aria-label="${label}" title="${label}"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg></i>`;
}
