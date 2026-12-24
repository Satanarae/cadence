/* Cadence · pomodoro.js · Pomodoro timer and the focus screen (low-poly desk, laptop and a white cat).
   Timing works from timestamps, so it stays right even if the tab sleeps. Runs on this device; the preset choice syncs. */
'use strict';
const POMO_PRESETS=[
  {id:'25/5',name:'Classic 25 / 5',focus:25,short:5,long:15,every:4},
  {id:'30/5',name:'30 / 5',focus:30,short:5,long:15,every:4},
  {id:'30/10',name:'30 / 10',focus:30,short:10,long:20,every:4},
  {id:'40/10',name:'40 / 10',focus:40,short:10,long:20,every:3},
  {id:'50/10',name:'50 / 10',focus:50,short:10,long:30,every:3},
  {id:'52/17',name:'52 / 17',focus:52,short:17,long:17,every:0},
  {id:'90/20',name:'Deep work 90 / 20',focus:90,short:20,long:20,every:0},
];
const LSP='cadence.pomo.v1';
let PM=lsGet(LSP);            // running state on this device: {cfg, phase, round, endsAt, segStart, pausedLeft, taskId, startedAt}
const pcfg=()=>{const p=ST.pomo||{};if(p.preset==='custom')return{id:'custom',name:'Custom',focus:+p.focus||45,short:+p.short||10,long:+p.long||20,every:+p.every||0};return POMO_PRESETS.find(x=>x.id===p.preset)||POMO_PRESETS[1]};
const popt=k=>({auto:true,sound:true,tick:true,...(ST.pomo||{})})[k];
const PHN={focus:'Focus',short:'Short break',long:'Long break'};
const pmSave=()=>lsSet(LSP,PM);
const isLongNext=c=>c.every>0&&PM&&PM.round%c.every===0;

/* ---------- task timer + work history ---------- */
const pomoTask=()=>PM&&PM.taskId?TMAP[PM.taskId]:null;
function pomoLog(a,b){if(b-a<60000)return;const t=pomoTask(),m=Math.round((b-a)/60000);
  QUIET=true;if(t&&!t.done){setTask(t.id,{startedAt:0,logged:t.logged+m});recordWork(t,a,b,'pomodoro');if(m>=10)noteHabit(t,new Date(a))}
  else recordWork({id:'pomo',title:'Focus session',subject:''},a,b,'pomodoro');QUIET=false}
function pomoRunTask(on){const t=pomoTask();if(!t||t.done)return;QUIET=true;setTask(t.id,{startedAt:on?Date.now():0});QUIET=false}

/* ---------- engine ---------- */
function pomoStart(taskId){
  for(const o of TASKS)if(o.run&&o.id!==taskId)endTimer(o.id,true); // other timers are logged, not lost
  // If the chosen task's timer is already running, the focus round carries it on: the time since you pressed Start
  // stays with the task and is logged together with this round.
  const cur=taskId&&TMAP[taskId],now=Date.now(),since=cur&&cur.run&&cur.run<now?cur.run:now;
  const c=pcfg();PM={cfg:c,phase:'focus',round:1,endsAt:now+c.focus*60000,segStart:since,taskId:taskId||'',pausedLeft:0};pmSave();
  if(!(cur&&cur.run))pomoRunTask(true);refresh();fsOpen();chime('start');
  if(since<now-60000)toast(`Focus on ${cur.title}. The ${fmtDur((now-since)/60000)} since you started counts too.`)}
/* Starting a task while a Pomodoro runs switches the Pomodoro to it; the time so far stays with the previous task. */
function pomoSwitch(id){const t=TMAP[id];if(!PM||!t||t.done)return false;const now=Date.now();
  QUIET=true;for(const o of TASKS)if(o.run&&o.id!==id&&o.id!==PM.taskId)endTimer(o.id,true);
  if(PM.phase==='focus'&&!PM.pausedLeft){pomoLog(PM.segStart,now);PM.segStart=now}
  PM.taskId=id;pmSave();if(PM.phase==='focus'&&!PM.pausedLeft)setTask(id,{startedAt:now});QUIET=false;refresh();
  toast(PM.phase==='focus'?'Focus now on '+t.title+'.':'Next focus round: '+t.title+'.');return true}
function pomoNext(at){ // finish the current phase at time `at`, move to the next
  const c=PM.cfg;
  if(PM.phase==='focus'){pomoLog(PM.segStart,at);const lg=c.every>0&&PM.round%c.every===0;PM.phase=lg?'long':'short';PM.endsAt=at+(lg?c.long:c.short)*60000}
  else{PM.round++;PM.phase='focus';PM.endsAt=at+c.focus*60000}
  PM.segStart=at;PM.pausedLeft=0;
  if(!popt('auto')&&at<Date.now()-1000){/* waited while away */}
}
function pomoTick(){
  if(!PM){tickCancel();return}const now=Date.now();tickPlan();
  if(!PM.pausedLeft&&now>=PM.endsAt){
    const was=PM.phase;
    if(popt('auto')){while(PM&&now>=PM.endsAt)pomoNext(PM.endsAt)}
    else{pomoNext(PM.endsAt);PM.pausedLeft=PM.endsAt-PM.segStart;PM.waiting=true}
    if(PM.phase==='focus')pomoRunTask(!PM.pausedLeft);else pomoRunTask(false);
    pmSave();refresh();pomoAlert(was);fsSync(true)}
  fsUpdate();pomoPill();
}
function pomoAlert(was){const t=pomoTask(),c=PM.cfg,br=PM.phase!=='focus';
  const title=br?(PM.phase==='long'?`Long break · ${c.long} min`:`Break · ${c.short} min`):`Back to focus${t?': '+t.title:''}`;
  const body=br?'Stand up, drink some water. The laptop is closed.':`${c.focus} min, round ${PM.round}${c.every?' of '+c.every:''}.`;
  chime(br?'break':'focus');if(NP.on&&'Notification' in window&&Notification.permission==='granted')notify(title,body,'pomo'+PM.endsAt);
  if(!FS.open)toast(title,{label:'Open',fn:fsOpen})}
function pomoPause(){tickCancel();if(!PM)return;if(PM.pausedLeft){const left=PM.pausedLeft;PM.endsAt=Date.now()+left;PM.segStart=PM.waiting?Date.now():Date.now();PM.pausedLeft=0;PM.waiting=false;if(PM.phase==='focus')pomoRunTask(true)}
  else{PM.pausedLeft=Math.max(1000,PM.endsAt-Date.now());if(PM.phase==='focus'){pomoLog(PM.segStart,Date.now());pomoRunTask(false)}}
  pmSave();refresh();fsUpdate()}
function pomoSkip(){tickCancel();if(!PM)return;const at=Date.now();if(PM.pausedLeft&&PM.phase==='focus')PM.segStart=at;pomoNext(at);
  if(PM.phase==='focus')pomoRunTask(true);else pomoRunTask(false);pmSave();refresh();fsSync(true);fsUpdate()}
function pomoStop(){tickCancel();if(!PM)return;if(PM.phase==='focus'&&!PM.pausedLeft)pomoLog(PM.segStart,Date.now());pomoRunTask(false);PM=null;try{localStorage.removeItem(LSP)}catch(e){}refresh();fsClose()}
function pomoLeft(){return PM?(PM.pausedLeft||Math.max(0,PM.endsAt-Date.now())):0}
const mmss=ms=>{const s=Math.ceil(ms/1000);return pad(Math.floor(s/60))+':'+pad(s%60)};
function pomoPill(){const fb=$('#focus');if(!fb||!PM)return;fb.hidden=false;fb.classList.toggle('brk',PM.phase!=='focus');
  fb.textContent=(PM.phase==='focus'?'Focus ':'Break ')+mmss(pomoLeft())+(PM.pausedLeft?' · paused':'')}
setInterval(pomoTick,1000);

/* ---------- sound (small chime, made on the fly) ---------- */
let ACX=null;
function chime(kind){if(!popt('sound'))return;try{ACX=ACX||new (window.AudioContext||window.webkitAudioContext)();const now=ACX.currentTime;
  const notes=kind==='break'?[660,523]:kind==='focus'?[523,660,784]:[587,784];
  notes.forEach((f,i)=>{const o=ACX.createOscillator(),g=ACX.createGain();o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(0,now+i*.16);g.gain.linearRampToValueAtTime(.18,now+i*.16+.02);g.gain.exponentialRampToValueAtTime(.001,now+i*.16+.7);o.connect(g).connect(ACX.destination);o.start(now+i*.16);o.stop(now+i*.16+.75)})}catch(e){}}

/* Clock ticks for the last 5 seconds of a phase. They're scheduled on the audio clock up to a minute ahead, so they
   stay exact even when the browser slows timers in a background tab; pause, skip or stop cancels them. */
let TICKS=null;
function tickAt(at,alt){const o=ACX.createOscillator(),f=ACX.createBiquadFilter(),g=ACX.createGain();o.type='square';o.frequency.value=alt?1250:1700;
  f.type='bandpass';f.frequency.value=alt?1250:1700;f.Q.value=9;g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(.28,at+.004);g.gain.exponentialRampToValueAtTime(.001,at+.07);
  o.connect(f).connect(g).connect(ACX.destination);o.start(at);o.stop(at+.09);return o}
function tickCancel(){if(!TICKS)return;for(const n of TICKS.nodes)try{n.stop()}catch(e){}TICKS=null}
function tickPlan(){if(!PM||PM.pausedLeft||!popt('sound')||!popt('tick')){tickCancel();return}
  const left=PM.endsAt-Date.now();if(left>65000||left<=0||(TICKS&&TICKS.key===PM.endsAt))return;tickCancel();
  try{ACX=ACX||new (window.AudioContext||window.webkitAudioContext)();if(ACX.state==='suspended')ACX.resume();const t0=ACX.currentTime,nodes=[];
    for(let i=5;i>=1;i--){const at=t0+(left-i*1000)/1000;if(at>t0)nodes.push(tickAt(at,i%2))}TICKS={key:PM.endsAt,nodes}}catch(e){}}

/* ---------- start dialog + settings ---------- */
function presetPicker(sel){const p=ST.pomo||{},cur=sel||p.preset||'30/5';
  return`<div class="chips">${POMO_PRESETS.map(x=>`<button type="button" class="chip pchip${cur===x.id?' on':''}" data-act="pomopick" data-v="${x.id}">${x.name}</button>`).join('')}<button type="button" class="chip pchip${cur==='custom'?' on':''}" data-act="pomopick" data-v="custom">Custom</button></div>
  <div class="fg pcust"${cur==='custom'?'':' hidden'}><label class="f">Focus (min)<input id="pF" type="number" min="5" max="180" value="${+p.focus||45}"></label><label class="f">Short break (min)<input id="pS" type="number" min="1" max="60" value="${+p.short||10}"></label><label class="f">Long break (min)<input id="pL" type="number" min="1" max="90" value="${+p.long||20}"></label><label class="f">Long break every (rounds, 0 = never)<input id="pE" type="number" min="0" max="12" value="${p.every??4}"></label></div>
  <p class="small muted" id="pDesc">${presetDesc(cur)}</p>`}
function presetDesc(id){const c=id==='custom'?{focus:+val('pF')||(ST.pomo||{}).focus||45,short:+val('pS')||(ST.pomo||{}).short||10,long:+val('pL')||(ST.pomo||{}).long||20,every:+(val('pE')||(ST.pomo||{}).every||0)}:POMO_PRESETS.find(x=>x.id===id);if(!c)return'';
  return`${c.focus} min focus, ${c.short} min break${c.every?`, and every ${c.every}${c.every===2?'nd':c.every===3?'rd':'th'} break is a longer ${c.long} min one`:''}.`}
function readPreset(){const id=document.querySelector('.pchip.on')?.dataset.v||'30/5';const o={...(ST.pomo||{}),preset:id};
  if(id==='custom'){o.focus=Math.max(5,+val('pF')||45);o.short=Math.max(1,+val('pS')||10);o.long=Math.max(1,+val('pL')||20);o.every=Math.max(0,+val('pE')||0)}return o}
function pomoModal(taskId){
  if(PM){fsOpen();return}
  const running=TASKS.find(x=>x.run&&!x.done);taskId=taskId||(running&&running.id)||'';
  const open=TASKS.filter(t=>!t.done&&!t.skipped).sort(byDue).slice(0,25);if(taskId&&TMAP[taskId]&&!open.some(t=>t.id===taskId))open.unshift(TMAP[taskId]);
  openModal(`<h2>Start a Pomodoro</h2><p class="small muted">Pick a rhythm. The focus screen opens with your desk; the laptop closes and the cat takes over during breaks.</p>
  ${presetPicker()}
  <div class="fg"><label class="f" style="grid-column:1/-1">Working on<select id="pT"><option value="">Nothing specific</option>${open.map(t=>`<option value="${esc(t.id)}"${t.id===taskId?' selected':''}>${esc(t.title)}${t.subject?' · '+esc(short(t.subject)):''}</option>`).join('')}</select></label></div>
  ${running?`<p class="small" style="color:var(--acc2)">${esc(running.title)} is running (${fmtDur((Date.now()-running.run)/60000)}). Focus takes it over and keeps that time.</p>`:''}
  <p class="small dimt">Focus time is logged on the task and shows in Insights. Other reminders are muted while you focus.</p>
  <div class="acts"><button class="btn" data-act="close">Cancel</button><button class="btn p" data-act="pomogo">Start focus</button></div>`)}
function pomoSettingsCard(){const p=ST.pomo||{};
  return`<div class="card"><h2>Pomodoro</h2><p class="small muted">Default rhythm for the focus timer. You can change it every time you start.</p>${presetPicker()}
  <label class="chk" style="grid-template-columns:auto 1fr"><input type="checkbox" data-pomo="auto"${popt('auto')?' checked':''}><span>Start the next phase automatically</span></label>
  <label class="chk" style="grid-template-columns:auto 1fr"><input type="checkbox" data-pomo="tick"${popt('tick')?' checked':''}><span>Clock ticking for the last 5 seconds of each focus and break</span></label>
  <label class="chk" style="grid-template-columns:auto 1fr"><input type="checkbox" data-pomo="sound"${popt('sound')?' checked':''}><span>Play a soft chime when a phase ends</span></label>
  <div class="acts" style="justify-content:flex-start"><button class="btn sm" data-act="pomosave">Save rhythm</button></div></div>`}

/* ---------- focus screen ---------- */
const FS={open:false,lock:null,tok:0,x:150,y:330,face:1,sleeping:false,closed:false};
function fsOpen(){if(!PM)return;let el=$('#fs');if(!el){el=document.createElement('div');el.id='fs';el.className='fs';el.innerHTML=fsHtml();document.body.appendChild(el);bgFacets()}
  el.hidden=false;FS.open=true;document.body.classList.add('fsopen');fsSync(false);fsUpdate();
  try{navigator.wakeLock?.request('screen').then(l=>FS.lock=l).catch(()=>{})}catch(e){}}
function fsClose(){const el=$('#fs');if(el)el.hidden=true;FS.open=false;FS.tok++;document.body.classList.remove('fsopen');try{FS.lock?.release()}catch(e){}FS.lock=null}
function fsUpdate(){if(!FS.open||!PM)return;const c=PM.cfg,t=pomoTask(),left=pomoLeft(),tot=(PM.phase==='focus'?c.focus:PM.phase==='long'?c.long:c.short)*60000;
  $('#fsClock').textContent=mmss(left);$('#fsPhase').textContent=PHN[PM.phase]+(PM.pausedLeft?(PM.waiting?' · ready when you are':' · paused'):'');
  $('#fsTask').textContent=t?t.title+(t.subject?' · '+t.subject:''):'Focus session';
  $('#fsBar').style.width=Math.max(0,Math.min(100,100*(1-left/tot)))+'%';
  $('#fsRounds').innerHTML=c.every?[...Array(c.every)].map((_,i)=>`<i class="${i<((PM.round-1)%c.every)+(PM.phase!=='focus'?1:0)?'on':''}"></i>`).join(''):`<span class="small muted">Round ${PM.round}</span>`;
  $('#fsNext').textContent=PM.phase==='focus'?(c.every&&PM.round%c.every===0?`Then a long ${c.long} min break`:`Then a ${c.short} min break`):`Until ${fmtT(dm(new Date(Date.now()+left)))}`;
  $('#fsPause').textContent=PM.pausedLeft?(PM.waiting?'Start '+PHN[PM.phase].toLowerCase():'Resume'):'Pause';
  document.querySelector('#fs').classList.toggle('brk',PM.phase!=='focus')}
function fsHtml(){return`<div class="fs-in">
  <div class="fs-top"><span class="fs-ph" id="fsPhase"></span><button class="btn sm g" data-act="fsmin" aria-label="Back to the app">Back to app</button></div>
  <div class="scene">${sceneSvg()}</div>
  <div class="fs-clock" id="fsClock">00:00</div><div class="fs-task" id="fsTask"></div>
  <div class="fs-bar"><i id="fsBar"></i></div><div class="fs-meta"><span id="fsRounds" class="fs-rounds"></span><span id="fsNext" class="small muted"></span></div>
  <div class="acts" style="justify-content:center"><button class="btn" data-act="pomostop">Stop</button><button class="btn" data-act="pomoskip">Skip</button><button class="btn p" data-act="pomopause" id="fsPause">Pause</button></div></div>`}

/* The scene: everything is drawn with flat polygons, coloured from the app theme (see .sc-* in app.css). */
function sceneSvg(){const P=(c,pts)=>`<polygon class="${c}" points="${pts}"/>`;
  return`<svg viewBox="0 0 800 480" role="img" aria-label="A desk with a laptop and a white cat" id="scn">
  <g id="bg"></g>
  <g class="win">${P('sc-wf','560,60 730,60 730,200 560,200')}${P('sc-wg','570,70 720,70 720,190 570,190')}${P('sc-moon','668,96 684,104 690,122 680,138 662,140 650,126 652,108')}${P('sc-moon2','668,96 684,104 676,118 662,116')}
    <circle class="sc-star" cx="596" cy="96" r="1.6"/><circle class="sc-star s2" cx="622" cy="150" r="1.3"/><circle class="sc-star s3" cx="700" cy="170" r="1.2"/></g>
  ${P('sc-cone','690,150 760,150 800,300 600,300')}
  <g class="lamp">${P('sc-l2','722,300 748,300 744,292 726,292')}${P('sc-l1','733,292 737,292 712,200 708,200')}${P('sc-l1','708,200 712,200 744,150 740,148')}${P('sc-l3','722,142 762,142 770,160 714,160')}${P('sc-l2','722,142 742,134 762,142')}</g>
  <g class="plant">${P('sc-pt','96,296 136,296 130,270 102,270')}${P('sc-pt2','102,270 130,270 128,264 104,264')}${P('sc-lf','116,264 92,226 110,232')}${P('sc-lf2','116,264 110,232 120,214')}${P('sc-lf','118,264 120,214 132,236')}${P('sc-lf2','118,264 132,236 148,228')}${P('sc-lf','116,264 100,246 84,248')}</g>
  ${P('sc-floor','0,410 800,410 800,480 0,480')}<ellipse class="sc-shadow" cx="400" cy="440" rx="390" ry="10"/>
  ${P('sc-dk1','40,292 760,292 790,334 10,334')}${P('sc-dk1b','40,292 400,292 380,334 10,334')}${P('sc-dk2','10,334 790,334 790,352 10,352')}
  ${P('sc-dk3','44,352 64,352 62,440 46,440')}${P('sc-dk3','736,352 756,352 754,440 738,440')}
  <g class="mug">${P('sc-mg','580,316 606,316 604,290 582,290')}${P('sc-mg2','593,316 606,316 604,290 593,290')}${P('sc-mg3','606,298 616,300 614,310 605,309')}<path class="sc-steam" d="M588 284 q-5 -8 0 -16 q5 -8 0 -16"/><path class="sc-steam st2" d="M598 284 q-5 -8 0 -16 q5 -8 0 -16"/></g>
  <g class="laptop">${P('sc-lp1','318,322 482,322 496,334 304,334')}${P('sc-lp2','318,322 400,322 400,334 304,334')}
    <g class="lid">${P('sc-lp1','324,322 476,322 468,212 332,212')}${P('sc-scr','334,316 466,316 459,220 341,220')}
      <rect class="sc-code" x="350" y="232" width="52" height="4" rx="2"/><rect class="sc-code c2" x="358" y="244" width="70" height="4" rx="2"/><rect class="sc-code" x="358" y="256" width="40" height="4" rx="2"/><rect class="sc-code c2" x="350" y="268" width="84" height="4" rx="2"/><rect class="sc-code" x="358" y="280" width="56" height="4" rx="2"/><rect class="sc-code cur" x="358" y="292" width="8" height="5"/></g>
    <g class="lidc">${P('sc-lp1','318,318 482,318 496,330 304,330')}${P('sc-lp2','318,318 400,318 400,330 304,330')}<circle class="sc-logo" cx="400" cy="325" r="2.5"/></g></g>
  <g id="catSleep" class="cat" transform="translate(400 320)" style="display:none">
    ${P('c3','-40,0 -30,-20 -8,-26 -12,0')}${P('c1','-12,0 -8,-26 18,-26 16,0')}${P('c2','16,0 18,-26 32,-18 40,0')}
    ${P('c2','26,-12 34,-28 50,-24 54,-8 36,-4')}${P('c1','34,-28 50,-24 44,-14 32,-16')}${P('c1','34,-26 35,-40 42,-29')}${P('ce','36,-29 37,-36 41,-30')}${P('c1','44,-27 51,-38 50,-23')}${P('ce','46,-26 50,-33 49,-25')}
    <path class="eyez" d="M39 -18 q3 2 6 0"/>${P('c3','-42,0 -24,5 22,5 38,1 20,-1 -30,-2')}
    <g class="zz"><text x="56" y="-34">z</text><text x="64" y="-46" class="z2">z</text><text x="74" y="-60" class="z3">Z</text></g></g>
  <g id="cat" class="cat" transform="translate(150 330)"><g id="catFlip">
    <g class="tail">${P('c2','-40,-26 -52,-34 -58,-50 -55,-64 -48,-67 -50,-52 -46,-38 -36,-30')}${P('c1','-55,-64 -48,-67 -46,-60 -52,-58')}</g>
    <g class="leg lb2">${P('c3','-28,-18 -22,-18 -23,0 -28,0')}</g><g class="leg lf2">${P('c3','24,-18 30,-18 29,0 24,0')}</g>
    ${P('c2','-42,-28 -34,-38 -24,-28 -30,-14 -40,-16')}${P('c1','-34,-38 -10,-44 14,-42 6,-28 -24,-28')}${P('c1','14,-42 28,-34 26,-22 6,-28')}${P('c2','-24,-28 6,-28 26,-22 22,-14 -30,-14')}
    <g class="leg lb1">${P('c1','-37,-18 -29,-18 -30,0 -37,0')}</g><g class="leg lf1">${P('c1','15,-18 23,-18 22,0 15,0')}</g>
    <g class="head">${P('c1','24,-50 34,-61 48,-59 55,-48 40,-44')}${P('c2','24,-50 40,-44 36,-33 25,-38')}${P('c1','40,-44 55,-48 53,-37 36,-33')}
      ${P('c1','25,-55 26,-71 36,-61')}${P('ce','28,-58 28.5,-66 33,-61')}${P('c1','42,-60 50,-73 53,-54')}${P('ce','45,-59 49.5,-67 51,-57')}
      ${P('cy','43,-51 48,-51.5 47,-47.5 43.5,-47.5')}${P('cn','53,-44 56.5,-44 54.7,-41.6')}</g></g></g>
  </svg>`}
function bgFacets(){const g=$('#bg');if(!g)return;let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  const cols=9,rows=5,W=800,H=300,pts=[];for(let r=0;r<=rows;r++)for(let c=0;c<=cols;c++){const ed=r===0||r===rows||c===0||c===cols;pts.push([c*W/cols+(ed?0:(rnd()-.5)*60),r*H/rows+(ed?0:(rnd()-.5)*40)])}
  let h='';for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const a=pts[r*(cols+1)+c],b=pts[r*(cols+1)+c+1],d=pts[(r+1)*(cols+1)+c],e=pts[(r+1)*(cols+1)+c+1];
    const k1='bf'+(1+Math.floor(rnd()*4)),k2='bf'+(1+Math.floor(rnd()*4));h+=`<polygon class="${k1}" points="${a} ${b} ${e}"/><polygon class="${k2}" points="${a} ${e} ${d}"/>`}
  g.innerHTML=h+'<polygon class="bf2" points="0,300 800,300 800,410 0,410"/>'}

/* ---------- the cat ---------- */
const RM=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait=(ms,tok)=>new Promise(r=>setTimeout(()=>r(tok===FS.tok),ms));
function catPut(){const c=$('#cat'),f=$('#catFlip');if(!c)return;c.setAttribute('transform',`translate(${FS.x} ${FS.y})`);f.setAttribute('transform',`scale(${FS.face} 1)`)}
async function catMove(x,y,ms,tok,walk=true){const c=$('#cat');if(!c)return false;const x0=FS.x,y0=FS.y,t0=performance.now();if(walk)c.classList.add('walking');
  return new Promise(res=>{const step=now=>{if(tok!==FS.tok){c.classList.remove('walking');return res(false)}const k=Math.min(1,(now-t0)/ms);
    FS.x=x0+(x-x0)*k;FS.y=walk?y0+(y-y0)*k:y0+(y-y0)*k-Math.sin(k*Math.PI)*34;catPut();if(k<1)requestAnimationFrame(step);else{c.classList.remove('walking');res(true)}};requestAnimationFrame(step)})}
async function catWalkTo(x,tok){FS.face=x>=FS.x?1:-1;catPut();return catMove(x,FS.y,Math.abs(x-FS.x)/58*1000,tok)}
async function roam(tok){while(tok===FS.tok){let x;do x=90+Math.random()*620;while(Math.abs(x-FS.x)<90);
  if(!await catWalkTo(x,tok))return;if(!await wait(1200+Math.random()*3200,tok))return}}
function laptop(closed){const s=$('#scn');if(s)s.classList.toggle('closed',closed);FS.closed=closed}
function sleepCat(on){const w=$('#cat'),s=$('#catSleep');if(!w)return;w.style.display=on?'none':'';s.style.display=on?'':'none';FS.sleeping=on}
/* Bring the scene in line with the phase. `animate` = play the transition (laptop closing, cat hopping up). */
async function fsSync(animate){if(!FS.open||!PM||!$('#cat'))return;const brk=PM.phase!=='focus',tok=++FS.tok;
  if(!animate||RM()){laptop(brk);if(brk){sleepCat(true)}else{sleepCat(false);if(FS.y!==330){FS.y=330;FS.x=Math.max(FS.x,470)}catPut();if(!RM())roam(tok)}return}
  if(brk){laptop(true);if(FS.sleeping)return;if(!await wait(900,tok))return;if(!await catWalkTo(400,tok))return;
    if(!await catMove(400,322,520,tok,false))return;sleepCat(true)}
  else{if(FS.sleeping){sleepCat(false);FS.x=400;FS.y=322;FS.face=1;catPut();if(!await wait(400,tok))return;if(!await catMove(470,330,520,tok,false))return}
    laptop(false);if(!await wait(600,tok))return;roam(tok)}}

/* ---------- hooks ---------- */
Object.assign(ACT,{
  pomo:b=>pomoModal(b.dataset.id),
  pomopick:b=>{document.querySelectorAll('.pchip').forEach(c=>c.classList.toggle('on',c===b));const cu=document.querySelector('.pcust');if(cu)cu.hidden=b.dataset.v!=='custom';const d=$('#pDesc');if(d)d.textContent=presetDesc(b.dataset.v)},
  pomogo:()=>{const o=readPreset(),task=val('pT');MSNAP=null;closeModal();QUIET=true;setSettings({pomo:o});QUIET=false;refresh();pomoStart(task)},
  pomosave:()=>{setSettings({pomo:{...readPreset(),auto:popt('auto'),sound:popt('sound')}});toast('Pomodoro rhythm saved.')},
  pomopause:()=>pomoPause(),pomoskip:()=>pomoSkip(),pomostop:()=>pomoStop(),
  fsmin:()=>fsClose(),
});
document.addEventListener('change',e=>{const el=e.target;if(el.dataset.pomo){setSettings({pomo:{...(ST.pomo||{}),[el.dataset.pomo]:el.checked}});return}
  if(['pF','pS','pL','pE'].includes(el.id)){const d=$('#pDesc');if(d)d.textContent=presetDesc('custom')}});
document.addEventListener('keydown',e=>{if(!FS.open)return;if(e.key==='Escape')fsClose();else if(e.key===' '&&e.target===document.body){e.preventDefault();pomoPause()}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&FS.open){pomoTick();try{if(!FS.lock)navigator.wakeLock?.request('screen').then(l=>FS.lock=l).catch(()=>{})}catch(e){}}});
if(PM)setTimeout(()=>{pomoTick();pomoPill()},0);
