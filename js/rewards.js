/* Rewards: daily goal + streak (with freezes), XP and levels, daily quests, achievements that unlock
   focus scenes, themes, accents and cat cosmetics, and a self leaderboard (you vs past you).
   Everything is worked out from your recorded work, so every device agrees and nothing extra is stored
   except freeze purchases (kind 'rbuy') and which unlocks you've already seen (settings.rwSeen). */

const FREEZE_COST=200,FREEZE_MAX=2,QUEST_XP=15,TASK_XP=20,GOAL_XP=10;
let RWC=null;

/* ---------- catalogue ---------- */
const SCENES={desk:{name:'Night desk',d:'The original: moonlit window and stars.'},dawn:{name:'Sunrise',d:'Warm morning sky with a rising sun.'},
  rain:{name:'Rainy window',d:'Rain streaming down the glass. The lamp glows a little warmer.'},snow:{name:'Snowfall',d:'Slow snow outside the window.'},
  library:{name:'Library',d:'A bookshelf full of books behind your desk.'},aurora:{name:'Aurora',d:'Northern lights drifting across the night sky.'}};
const COSMETICS={lights:{name:'String lights',d:'Fairy lights along the top of the room.'},bow:{name:'Bow tie',d:'A dapper bow tie for the cat.'},scarf:{name:'Cosy scarf',d:'A knitted scarf for the cat.'}};
const RWNAME=id=>{const[k,v]=id.split(':');return k==='scene'?SCENES[v].name+' focus screen':k==='cos'?COSMETICS[v].name:k==='theme'?(THEMES[v]?THEMES[v].name:v)+' theme':k==='accent'?((ACCENTS.find(a=>a[1]===v)||[v])[0])+' accent':id};

/* value(st) → number, t → target. r: rewards it unlocks. */
const ACH=[
  {id:'first',n:'First step',d:'Track your first session',v:s=>s.min>0?1:0,t:1,r:['accent:#3ecf8e']},
  {id:'s3',n:'Warming up',d:'Reach a 3-day streak',v:s=>s.best,t:3,r:['accent:#ff7a45']},
  {id:'s7',n:'One week strong',d:'Reach a 7-day streak',v:s=>s.best,t:7,r:['scene:dawn']},
  {id:'s14',n:'Fortnight',d:'Reach a 14-day streak',v:s=>s.best,t:14,r:['theme:forest']},
  {id:'s30',n:'Monthly rhythm',d:'Reach a 30-day streak',v:s=>s.best,t:30,r:['scene:rain']},
  {id:'s60',n:'Unstoppable',d:'Reach a 60-day streak',v:s=>s.best,t:60,r:['theme:ember']},
  {id:'s100',n:'Triple digits',d:'Reach a 100-day streak',v:s=>s.best,t:100,r:['scene:aurora','theme:aurora']},
  {id:'h10',n:'Ten hours',d:'Track 10 hours of work',v:s=>Math.floor(s.min/60),t:10,r:['cos:lights']},
  {id:'h50',n:'Fifty hours',d:'Track 50 hours of work',v:s=>Math.floor(s.min/60),t:50,r:['scene:snow']},
  {id:'h100',n:'Centurion',d:'Track 100 hours of work',v:s=>Math.floor(s.min/60),t:100,r:['scene:library']},
  {id:'h250',n:'Deep worker',d:'Track 250 hours of work',v:s=>Math.floor(s.min/60),t:250,r:['accent:#d4af37']},
  {id:'p10',n:'Tomato sprout',d:'Finish 10 Pomodoro rounds',v:s=>s.pomos,t:10,r:['cos:bow']},
  {id:'p50',n:'Tomato farmer',d:'Finish 50 Pomodoro rounds',v:s=>s.pomos,t:50,r:['accent:#7fd4f0']},
  {id:'p200',n:'Pomodoro master',d:'Finish 200 Pomodoro rounds',v:s=>s.pomos,t:200,r:[]},
  {id:'pw',n:'Perfect week',d:'Hit your goal every day of a Monday–Sunday week (days off excused)',v:s=>s.perfect,t:1,r:['cos:scarf']},
  {id:'t25',n:'Getting things done',d:'Finish 25 tasks',v:s=>s.tasks,t:25,r:[]},
  {id:'t100',n:'Task crusher',d:'Finish 100 tasks',v:s=>s.tasks,t:100,r:[]},
  {id:'early',n:'Early bird',d:'Start 5 sessions before 08:00',v:s=>s.early,t:5,r:[]},
  {id:'pb',n:'Personal best',d:'Beat your best week',v:s=>s.records,t:1,r:[]},
  {id:'habit',n:'Habit formed',d:'Keep a daily routine for 21 planned days in a row',v:s=>s.rtBest,t:21,r:[]},
  {id:'ice',n:'Saved by the ice',d:'Have a streak freeze save your streak',v:s=>s.frozeN,t:1,r:[]},
  {id:'quests',n:'Quest log',d:'Complete 50 daily quests',v:s=>s.questN,t:50,r:[]}];
const rwOwned=()=>{const s=rw(),o=new Set(['scene:desk']);for(const a of ACH)if(s.ach[a.id])a.r.forEach(x=>o.add(x));return o};
const rwLock=id=>{for(const a of ACH)if(a.r.includes(id))return a;return null};
const rwHas=id=>!rwLock(id)||rwOwned().has(id);

/* ---------- daily quests ---------- */
const QUESTS=[
  {id:'pomo2',n:'Finish 2 Pomodoro rounds',v:d=>d.pomos,t:2},
  {id:'task1',n:'Finish a task',v:d=>d.tasks,t:1},
  {id:'m90',n:'Work 90 minutes in total',v:d=>d.min,t:90},
  {id:'am45',n:'Work 45 minutes before noon',v:d=>d.am,t:45},
  {id:'early',n:'Start working before 09:00',v:d=>d.first<540?1:0,t:1},
  {id:'deep',n:'Do one 50-minute session',v:d=>d.long,t:50},
  {id:'two',n:'Work on 2 different subjects',v:d=>d.subj,t:2},
  {id:'rtn',n:'Tick off a daily routine',v:d=>d.rtn,t:1,need:()=>items('rtn').length>0}];
function hashStr(s){let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0}
function questsFor(k){const pool=QUESTS.filter(q=>!q.need||q.need()),out=[];let h=hashStr('q'+k);
  while(out.length<3&&out.length<pool.length){const q=pool[h%pool.length];if(!out.includes(q))out.push(q);h=Math.imul(h^(h>>>15),2246822507)>>>0||1}return out}

/* ---------- the numbers ---------- */
function rwDay(k,doneBy){const S=wsDay(k);let min=0,pomos=0,first=1440,long=0,am=0;const subj=new Set();
  for(const x of S){const m=x.b-x.a;min+=m;if(x.h==='pomodoro'&&m>=15)pomos++;if(x.a<first)first=x.a;if(m>long)long=m;if(x.j)subj.add(x.j);am+=Math.max(0,Math.min(x.b,720)-x.a)}
  const dn=doneBy[k]||{n:0,r:0};return{min,pomos,first,long,am,subj:subj.size,tasks:dn.n,rtn:dn.r,sess:S}}
function rw(){if(RWC)return RWC;
  const goal=Math.max(5,+ST.goal||60),t0=sod(new Date()),tk=dkey(t0);
  // first recorded day
  let start=tk;for(const v of Object.values(S.items))if(v&&!v.del&&v.kind==='ws'&&v.date<start)start=v.date;
  const doneBy={};for(const[id,v]of Object.entries(S.items))if(v&&!v.del&&v.done&&!v.skipped&&!v.caughtUp&&v.doneAt&&(v.kind==='task'||v.kind==='inst')){const o=doneBy[v.doneAt]=doneBy[v.doneAt]||{n:0,r:0};if(id.startsWith('rt_'))o.r++;else o.n++}
  const buys={};let spent=0;for(const b of items('rbuy')){spent+=+b.cost||0;if(b.what==='freeze')buys[b.date]=(buys[b.date]||0)+1}
  const st={goal,start,today:tk,days:{},weeks:{},min:0,pomos:0,tasks:0,early:0,goalDays:0,questN:0,questXP:0,perfect:0,records:0,frozeN:0,
    streak:0,best:0,freezes:0,earned:0,longest:0,bestDay:null,maxPomoDay:0,ach:{}};
  let run=0;
  for(let d=parseD(start);dkey(d)<=tk;d=addD(d,1)){const k=dkey(d),isT=k===tk,ds=rwDay(k,doneBy),off=!!isOff(d);
    st.min+=ds.min;st.pomos+=ds.pomos;st.tasks+=ds.tasks;st.early+=ds.sess.filter(x=>x.a<480).length;if(ds.long>st.longest)st.longest=ds.long;if(ds.pomos>st.maxPomoDay)st.maxPomoDay=ds.pomos;
    if(!st.bestDay||ds.min>st.bestDay.min)st.bestDay={k,min:ds.min};
    const qs=questsFor(k).map(q=>({...q,val:q.v(ds),ok:q.v(ds)>=q.t}));const qd=qs.filter(q=>q.ok).length;st.questN+=qd;st.questXP+=qd*QUEST_XP;
    st.freezes=Math.min(FREEZE_MAX,st.freezes+(buys[k]||0));
    const kept=ds.min>=goal;let state;
    if(kept){run++;st.goalDays++;state='kept';if(run%7===0&&st.freezes<FREEZE_MAX){st.freezes++;st.earned++}}
    else if(isT)state=off?'off':'today';
    else if(off)state='off';
    else if(run>0&&st.freezes>0){st.freezes--;st.frozeN++;state='frozen'}
    else{run=0;state=ds.min>0?'short':'miss'}
    if(run>st.best)st.best=run;
    st.days[k]={...ds,state,qs,off};
    const wk=dkey(monday(d)),w=st.weeks[wk]=st.weeks[wk]||{k:wk,min:0,tasks:0,goal:0,days:0,ok:0,offd:0};w.min+=ds.min;w.tasks+=ds.tasks;w.days++;if(kept){w.goal++;w.ok++}if(off&&!kept)w.offd++}
  st.streak=run;
  // perfect weeks (complete Mon–Sun weeks) and personal-best weeks
  let bestW=-1;for(const w of Object.values(st.weeks).sort((a,b)=>a.k.localeCompare(b.k))){const done=dkey(addD(parseD(w.k),6))<tk;
    if(done&&w.days===7&&w.ok>0&&w.ok+w.offd===7)st.perfect++;if(bestW>=0&&w.min>bestW&&w.min>0)st.records++;if(done||w.k===dkey(monday(t0)))bestW=Math.max(bestW,w.min)}
  // longest run of a daily routine over its planned days
  st.rtBest=0;for(const r of items('rtn')){const days=(r.days&&r.days.length?r.days:[0,1,2,3,4,5,6]).map(Number);let n=0;
    for(let d=parseD(r.from&&r.from>start?r.from:start);dkey(d)<tk;d=addD(d,1)){if(!days.includes(dow(d))||isOff(d))continue;const v=live('rt_'+r.id+'_'+dkey(d).replace(/-/g,''));if(v&&v.done&&!v.skipped){n++;st.rtBest=Math.max(st.rtBest,n)}else n=0}}
  st.xp=st.min+st.tasks*TASK_XP+st.goalDays*GOAL_XP+st.questXP;st.spent=spent;st.bal=Math.max(0,st.xp-spent);
  st.level=Math.floor((-1+Math.sqrt(1+4*st.xp/75))/2)+1;const lo=75*(st.level-1)*st.level,hi=75*st.level*(st.level+1);st.lvlP=(st.xp-lo)/(hi-lo);st.lvlNext=hi-st.xp;
  for(const a of ACH)st.ach[a.id]=a.v(st)>=a.t;
  st.td=st.days[tk];
  return RWC=st}

/* ---------- small pieces of UI ---------- */
const FLAME=(c='')=>`<svg class="flame ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-6 1-9.5z"/></svg>`;
const ICE=(on)=>`<svg class="ice${on?' on':''}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 4l3 2 3-2M9 20l3-2 3 2M3 10.5l3.5-.5L5 7M21 13.5l-3.5.5L19 17M3 13.5l3.5.5L5 17M21 10.5l-3.5-.5L19 7"/></svg>`;
const LOCK=`<svg class="lk" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`;
function ring(p,size=64,w=7){const r=(size-w)/2,c=2*Math.PI*r;return`<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size/2}" cy="${size/2}" r="${r}" class="rb" stroke-width="${w}"/><circle cx="${size/2}" cy="${size/2}" r="${r}" class="rf" stroke-width="${w}" stroke-dasharray="${c}" stroke-dashoffset="${c*(1-Math.min(1,p))}" transform="rotate(-90 ${size/2} ${size/2})"/></svg>`}
function streakChip(){const el=$('#streak');if(!el)return;if(!ST.onboarded){el.hidden=true;return}const s=rw(),td=s.td||{min:0};el.hidden=false;
  const kept=td.min>=s.goal;el.className='streak'+(kept?' on':'');el.title=kept?`Daily goal reached · ${s.streak}-day streak`:`${fmtDur(td.min)} of ${fmtDur(s.goal)} today · keep your ${s.streak}-day streak going`;
  el.innerHTML=`${ring(td.min/s.goal,22,3)}${FLAME()}<b>${s.streak}</b>`}

/* ---------- the Progress page ---------- */
VIEWS.progress=()=>{const s=rw(),td=s.td||{min:0,qs:questsFor(s.today).map(q=>({...q,val:0,ok:false}))},kept=td.min>=s.goal,t0=sod(new Date());
  const canBuy=s.bal>=FREEZE_COST&&s.freezes<FREEZE_MAX;
  // streak calendar: last 6 weeks
  const m0=addD(monday(t0),-35),cal=[];for(let i=0;i<42;i++){const d=addD(m0,i),k=dkey(d),x=s.days[k],st=k>s.today?'fut':x?x.state:'none';
    cal.push(`<span class="sd st-${st}${k===s.today?' isnow':''}" title="${DAYL[dow(d)]} ${d.getDate()} ${MON[d.getMonth()]}${x?' · '+fmtDur(x.min)+' · '+({kept:'goal hit',frozen:'streak freeze used',off:'day off',short:'under goal',miss:'nothing tracked',today:'today'}[st]||''):''}">${d.getDate()}</span>`)}
  // you vs past you
  const now=new Date(),wkK=dkey(monday(t0)),lastK=dkey(addD(monday(t0),-7)),nowM=dm(now),dayIdx=dow(t0);
  const upTo=(mk,dayN)=>{let m=0;for(let i=0;i<=dayN;i++){const d=addD(parseD(mk),i),S=wsDay(dkey(d));for(const x of S)m+=i<dayN?x.b-x.a:Math.max(0,Math.min(x.b,nowM)-x.a)}return m};
  const weeks=Object.values(s.weeks).sort((a,b)=>b.min-a.min),done=weeks.filter(w=>w.k!==wkK);
  const thisW=upTo(wkK,dayIdx),lastW=upTo(lastK,dayIdx),bestWk=done[0],bestW=bestWk?upTo(bestWk.k,dayIdx):0,avgW=done.length?Math.round(done.reduce((a,w)=>a+upTo(w.k,dayIdx),0)/done.length):0;
  const race=[['This week','you',thisW],['Last week',fmtD(parseD(lastK)),lastW],['Your best week',bestWk?fmtD(parseD(bestWk.k)):'—',bestW],['Your average week',`${done.length} week${done.length===1?'':'s'}`,avgW]].sort((a,b)=>b[2]-a[2]);
  const rmax=Math.max(1,...race.map(r=>r[2])),rank=weeks.findIndex(w=>w.k===wkK)+1;
  const sameDays=Object.entries(s.days).filter(([k])=>k<s.today&&dow(parseD(k))===dow(t0));const avgDay=sameDays.length?sameDays.reduce((a,[,x])=>a+x.min,0)/sameDays.length:0;
  const top=weeks.slice(0,6);if(rank>6)top.push(weeks[rank-1]);
  const achs=ACH.map(a=>({...a,val:a.v(s),ok:s.ach[a.id]})).sort((a,b)=>(b.ok-a.ok)||(b.val/b.t)-(a.val/a.t));const nAch=achs.filter(a=>a.ok).length;
  const owned=rwOwned(),scene=ST.scene||'desk',cos=ST.cos||[];
  const lockTxt=id=>{const a=rwLock(id);return a?`${a.n}: ${a.d.toLowerCase()}`:''};
  return`<div class="pg"><div class="ph"><div><h1>Progress</h1><p class="muted small">Hit your daily goal to keep your streak. Earn XP for every minute, task and quest, and unlock focus screens, themes and more. The only one you're competing with is past you.</p></div></div>
  <div class="rw-hero">
   <div class="card rw-streak"><div class="rw-big">${FLAME(kept?'on':'')}<b>${s.streak}</b><span>day streak</span></div><div><p class="small muted" style="margin:6px 0 0">${kept?`Goal reached today. Come back tomorrow for day ${s.streak+1}.`:s.streak?`Track ${fmtDur(Math.max(0,s.goal-td.min))} more today to make it ${s.streak+1}.`:`Track ${fmtDur(s.goal)} today to start a streak.`} Longest: ${s.best} day${s.best===1?'':'s'}.</p>
     <div class="rw-fz"><span class="small muted">Streak freezes</span>${[...Array(FREEZE_MAX)].map((_,i)=>ICE(i<s.freezes)).join('')}<button class="btn sm${canBuy?'':' g'}" data-act="buyfreeze"${canBuy?'':' disabled'} title="A freeze covers one missed day automatically. You also earn one every 7 days of streak.">Buy · ${FREEZE_COST} XP</button></div></div></div>
   <div class="card rw-today">${ring(td.min/s.goal,92,9)}<div class="rw-rt"><b>${fmtDur(td.min)}</b><span class="small muted">of ${fmtDur(s.goal)}</span></div><div><h2>Today</h2><p class="small muted">${avgDay?`Your average ${DAYL[dow(t0)]}: ${fmtDur(avgDay)}.`:'Your daily goal counts tracked work: timers, Pomodoros and logged sessions.'}</p>
     <div class="chips">${[30,60,90,120,180].map(m=>`<button class="chip${s.goal===m?' on':''}" data-act="setgoal" data-v="${m}">${fmtDur(m)}</button>`).join('')}</div></div></div>
   <div class="card rw-lvl"><div class="rw-lv">Level <b>${s.level}</b></div><div class="rw-xpb"><i style="width:${Math.round(100*s.lvlP)}%"></i></div><p class="small muted">${s.xp.toLocaleString()} XP · ${s.lvlNext.toLocaleString()} to level ${s.level+1}<br>${s.bal.toLocaleString()} XP to spend</p>
     <p class="small dimt">1 XP a minute · ${TASK_XP} a task · ${GOAL_XP} a goal day · ${QUEST_XP} a quest</p></div></div>
  <div class="cols2"><div class="card"><h2>Daily quests</h2><p class="small muted">Three new ones every day, ${QUEST_XP} XP each.</p>${td.qs.map(q=>`<div class="qrow${q.ok?' ok':''}"><span class="qck">${q.ok?'✓':''}</span><div><b>${esc(q.n)}</b><div class="qbar"><i style="width:${Math.min(100,100*q.val/q.t)}%"></i></div></div><span class="small muted">${q.t>=30?fmtDur(Math.min(q.val,q.t))+' / '+fmtDur(q.t):Math.min(q.val,q.t)+' / '+q.t}</span></div>`).join('')}</div>
   <div class="card"><h2>Streak calendar</h2><p class="small muted">Last 6 weeks. Days off don't count against you; a freeze covers a missed day.</p><div class="scal">${DAYS.map(d=>`<span class="sh">${d}</span>`).join('')}${cal.join('')}</div>
    <div class="legend"><span class="sd st-kept"></span>Goal hit<span class="sd st-frozen"></span>Frozen<span class="sd st-off"></span>Day off<span class="sd st-short"></span>Under goal</div></div></div>
  <div class="card"><div class="ph"><div><h2>You vs past you</h2><p class="small muted" style="margin:2px 0 0">Where each week stood by ${DAYL[dow(t0)]} ${fmtT(nowM)}.${rank?` By full totals this week is <b style="color:var(--ink)">#${rank}</b> of ${weeks.length} so far.`:''}</p></div></div>
   ${race.map(([n,sub,v],i)=>`<div class="race${n==='This week'?' me':''}"><span class="rp">${i+1}</span><span class="rn"><b>${n}</b><span class="small muted">${sub}</span></span><span class="rbar"><i style="width:${100*v/rmax}%"></i></span><b class="rv">${fmtDur(v)}</b></div>`).join('')}
   <div class="cols2" style="margin-top:14px"><div><h3>Top weeks</h3>${top.map(w=>`<div class="kv${w.k===wkK?' me':''}"><span>#${weeks.indexOf(w)+1} · week of ${fmtD(parseD(w.k))}${w.k===wkK?' (now)':''}</span><span class="small muted">${fmtDur(w.min)} · ${w.goal} goal day${w.goal===1?'':'s'}</span></div>`).join('')||'<p class="small dimt">No weeks yet.</p>'}</div>
    <div><h3>Records</h3>${[['Longest streak',s.best+' days'],['Best day',s.bestDay&&s.bestDay.min?fmtDur(s.bestDay.min)+' · '+fmtD(parseD(s.bestDay.k)):'—'],['Best week',bestWk?fmtDur(bestWk.min)+' · '+fmtD(parseD(bestWk.k)):'—'],['Longest session',s.longest?fmtDur(s.longest):'—'],['Most Pomodoros in a day',s.maxPomoDay||'—'],['Tasks finished',s.tasks],['Quests completed',s.questN]].map(([a,b])=>`<div class="kv"><span>${a}</span><b>${b}</b></div>`).join('')}</div></div></div>
  <div class="card"><h2>Achievements <span class="small muted">${nAch} of ${ACH.length}</span></h2><div class="achs">${achs.map(a=>`<div class="ach${a.ok?' ok':''}"><span class="abadge">${a.ok?FLAME('on'):LOCK}</span><div><b>${esc(a.n)}</b><div class="small muted">${esc(a.d)}</div>${a.ok?'':`<div class="qbar"><i style="width:${Math.min(100,100*a.val/a.t)}%"></i></div><div class="small dimt">${Math.min(a.val,a.t)} / ${a.t}</div>`}${a.r.length?`<div class="small rwr">${a.ok?'Unlocked':'Unlocks'}: ${a.r.map(RWNAME).join(', ')}</div>`:''}</div></div>`).join('')}</div></div>
  <div class="card"><h2>Focus screen</h2><p class="small muted">Pick the scene for the Pomodoro focus screen and dress up the cat.</p><div class="scenes">${Object.entries(SCENES).map(([k,v])=>{const have=owned.has('scene:'+k);
     return`<button class="scard${scene===k?' on':''}${have?'':' locked'}" data-act="setscene" data-v="${k}"${have?'':` title="${esc(lockTxt('scene:'+k))}"`}><span class="sprev sp-${k}"></span><b>${have?'':LOCK}${v.name}</b><span class="small muted">${have?v.d:esc(lockTxt('scene:'+k))}</span></button>`}).join('')}</div>
   <div class="chips" style="margin-top:10px">${Object.entries(COSMETICS).map(([k,v])=>{const have=owned.has('cos:'+k);return`<button class="chip${cos.includes(k)?' on':''}" data-act="setcos" data-v="${k}"${have?'':` disabled title="${esc(lockTxt('cos:'+k))}"`}>${have?'':LOCK}${v.name}</button>`}).join('')}</div>
   <p class="small dimt">Unlocked themes and accent colours appear in Settings → Appearance.</p></div></div>`};
const fmtD=d=>`${d.getDate()} ${MON[d.getMonth()]}`;

/* ---------- celebrations (once, on any device) ---------- */
function rwCheck(){if(!ST.onboarded||!S.items.settings)return;RWC=null;const s=rw(),got=ACH.filter(a=>s.ach[a.id]).map(a=>a.id),seen=ST.rwSeen,msgs=[],patch={};
  if(!Array.isArray(seen)){patch.rwSeen=got;if(got.length)msgs.push(`Rewards are here. You've already earned ${got.length} achievement${got.length===1?'':'s'}.`)}
  else{const nw=ACH.filter(a=>s.ach[a.id]&&!seen.includes(a.id));if(nw.length){patch.rwSeen=[...new Set([...seen,...got])];const a=nw[0];
    msgs.push(`Achievement unlocked: ${a.n}${a.r.length?' · '+a.r.map(RWNAME).join(', '):''}${nw.length>1?` (+${nw.length-1} more)`:''}`)}}
  const td=s.td;if(td&&td.min>=s.goal&&ST.rwGoal!==s.today){patch.rwGoal=s.today;msgs.push(`Daily goal reached · ${s.streak}-day streak`)}
  if(Object.keys(patch).length){QUIET=true;setSettings(patch);QUIET=false;RWC=null;if(msgs.length)toast(msgs.join('. '),{label:'See',fn:()=>navTo('progress')})}}

Object.assign(ACT,{
  goprog:()=>navTo('progress'),
  setgoal:b=>setSettings({goal:+b.dataset.v}),
  buyfreeze:()=>{const s=rw();if(s.freezes>=FREEZE_MAX){toast('You already hold the most freezes ('+FREEZE_MAX+').');return}if(s.bal<FREEZE_COST){toast(`You need ${FREEZE_COST} XP to spend (you have ${s.bal}).`);return}
    put('rb_'+Date.now().toString(36),{kind:'rbuy',what:'freeze',cost:FREEZE_COST,date:s.today});toast('Streak freeze bought. It covers one missed day automatically.')},
  setscene:b=>{const k=b.dataset.v;if(!rwHas('scene:'+k)){const a=rwLock('scene:'+k);toast(`Locked. ${a.n}: ${a.d.toLowerCase()}.`);return}setSettings({scene:k})},
  setcos:b=>{const k=b.dataset.v;if(!rwHas('cos:'+k))return;const c=new Set(ST.cos||[]);c.has(k)?c.delete(k):c.add(k);setSettings({cos:[...c]})}
});
