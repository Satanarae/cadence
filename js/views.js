/* Cadence · views.js · Rendering: calendar, task list and pages. */
'use strict';
/* ============ rendering ============ */
const VS={lo:420,hi:1410,px:0.62};
const TABS=[['calendar','Calendar'],['timetable','Monthly plan','Plan'],['subjects','Subjects'],['tasks','Tasks'],['insights','Insights','Stats'],['progress','Progress','Goals'],['prefs','Settings','<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-label="Settings" style="vertical-align:-3px"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>']];
function renderTop(){
  $('#nav').innerHTML=TABS.map(([k,n,sh])=>`<a href="#${k}" class="${UI.tab===k?'on':''}">${sh?`<span class="lg">${n}</span><span class="sm">${sh}</span>`:n}</a>`).join('');
  const s=$('#sync');s.className='sync '+(SY.state==='ok'?'ok':SY.state==='err'?'err':SY.state==='busy'?'busy':'');
  s.querySelector('b').textContent=SY.state==='ok'?'Synced '+fmtT(dm(new Date(SY.last))):SY.state==='busy'?'Syncing…':SY.state==='err'?'Sync problem':'This device only';
  s.title=SY.err||'Sync status';
  const fr=TASKS.find(t=>t.run&&!t.done),fb=$('#focus');if(fb&&PM){pomoPill()}else if(fb){fb.hidden=!fr;fb.classList.remove('brk');if(fr)fb.innerHTML=`Focus · ${esc(fr.title.length>18?fr.title.slice(0,17)+'…':fr.title)} <span data-run="${fr.run}">${fmtDur((Date.now()-fr.run)/60000)}</span>`}
  streakChip();
  const ab=$('#ate');if(ab){const mn=ST.onboarded&&mealNow();ab.hidden=!mn;if(mn)ab.title='Log '+MEALS[mn.key].toLowerCase()+' as just eaten'}
  const tb=$('#trip'),on=ST.loc==='gps'||ST.loc==='manual';tb.hidden=!on||!ST.onboarded;
  if(on){const tr=lsGet(LST);if(tr&&tr.manual){tb.className='trip on';tb.textContent='Arrived · '+fmtDur((Date.now()-tr.manual)/60000)}else{tb.className='trip';tb.textContent='Leaving now'}}
}
function render(){
  renderTop();
  const full=UI.tab==='tasks'||UI.tab==='prefs'||UI.tab==='insights';$('.wrap').classList.toggle('full',full);$('.wrap').classList.toggle('notcal',UI.tab!=='calendar');
  const m=$('#main'),grid=UI.tab==='calendar'&&UI.view!=='month',mob=innerWidth<=640,cal=grid&&!mob;
  const same=UI.lastView===UI.view+UI.tab+(mob?'m':'')+(grid?+UI.anchor:'');
  if(grid&&mob)VS.px=0.9;
  m.classList.toggle('calmode',cal);m.style.height=cal?Math.max(420,innerHeight-m.offsetTop)+'px':'';
  m.innerHTML=(VIEWS[UI.tab]||VIEWS.calendar)();
  const th=$('.top').offsetHeight;document.documentElement.style.setProperty('--toph',th+'px');
  if(!same)UI.scrolled=false;
  if(grid&&mob&&!UI.scrolled&&$('#modal').hidden){const g=$('.gsc');if(g){const today=UI.view==='day'?+sod(UI.anchor)===+sod(new Date()):true;
    const m0=today?Math.min(Math.max(nowMin()-60,VS.lo),VS.hi):VS.lo,want=Math.max(0,Math.round(g.getBoundingClientRect().top+scrollY-th-90+(m0-VS.lo)*VS.px));
    window.scrollTo(0,want);UI.scrolled=Math.abs(scrollY-want)<6}}
  UI.lastView=UI.view+UI.tab+(mob?'m':'')+(grid?+UI.anchor:'');
  if(cal){const g=$('.gsc');if(g&&g.clientHeight>50){const px=g.clientHeight/(VS.hi-VS.lo);if(Math.abs(px-VS.px)>.004){VS.px=px;m.innerHTML=VIEWS.calendar()}}}
  if(!full)$('#side').innerHTML=viewSide();
}
function lanes(bs){bs.sort((a,b)=>a.s-b.s||b.e-a.e);let cl=[],end=-1;
  const fl=()=>{const n=Math.max(...cl.map(b=>b.lane))+1;cl.forEach(b=>b.n=n);cl=[]};
  for(const b of bs){if(b.s>=end&&cl.length)fl();const used=new Set(cl.filter(x=>x.e>b.s).map(x=>x.lane));let l=0;while(used.has(l))l++;b.lane=l;cl.push(b);end=Math.max(end,b.e)}
  if(cl.length)fl()}
function blkLabel(b){const tm=fmtT(b.s)+'–'+fmtT(b.e);
  switch(b.t){case'class':return`<b>${esc(b.c.subject)}</b><span>${TYPES[b.c.type]||''} · ${esc(b.c.room||'')}</span><span>${tm}</span>`;
    case'event':return`<b>${esc(b.ev.title)}</b><span>${tm}</span>`;
    case'study':case'ptask':return`<b>${esc(b.task.title)}</b><span>${esc(b.task.subject||'Personal')} · ${fmtDur(b.e-b.s)}</span>`;
    case'work':return`<b><svg class="ck" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 6.5 5 9l5-6"/></svg>${esc(b.task.title)}</b><span>${esc(b.task.subject||'Personal')} · ${fmtDur(b.e-b.s)}</span>`;
    case'miss':return`<b>Missed · ${esc(b.task.title)}</b><span>${fmtDur(b.e-b.s)} planned</span>`;
    case'commute':return`<b>Commute ${b.dir}</b><span>${fmtDur(b.e-b.s)}</span>`;
    default:return`<b>${b.eaten?'<svg class="ck" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 6.5 5 9l5-6"/></svg>':''}${esc(b.label)}${b.clash?' (on the go)':''}${b.floating?' · not yet':''}</b><span>${fmtDur(b.e-b.s)}</span>`}}
function blkTitle(b){const d=fmtDur(b.e-b.s);switch(b.t){case'work':return'Done: '+b.task.title+' · '+d;case'miss':return'Missed: '+b.task.title+' · '+d;case'class':return b.c.subject+' '+fmtT(b.s);case'event':return b.ev.title;case'study':case'ptask':return b.task.title+' · '+d;case'commute':return'Commute '+b.dir+' · '+d;default:return b.label+' · '+d}}
function colHtml(d){
  const k=dkey(d),F=dayFixed(d),P=PLAN.get(k),today=+d===+sod(new Date());
  const bl=[...F.B,...(P?P.study:[]),...workBlocks(k)].map(b=>({...b}));lanes(bl);REG[k]=bl;
  const{lo,hi,px}=VS,y=m=>(m-lo)*px;
  let h=F.sleep.map(s=>{const a=Math.max(s.s,lo),e=Math.min(s.e,hi);return e-a>=10?`<div class="slp" style="top:${y(a)}px;height:${(e-a)*px}px">${e-a>=25?'Sleep':''}</div>`:''}).join('');
  h+=bl.map((b,i)=>{if(b.e<=lo||b.s>=hi)return'';const s=Math.max(b.s,lo),e=Math.min(b.e,hi),w=100/b.n;
    const ht=Math.max(10,(e-s)*px-2),tiny=ht<31,mid=!tiny&&ht<46;
    return`<button class="blk b-${b.t}${b.clash?' b-clash':''}${b.task&&b.task.done?' b-done':''}${b.run?' b-run':''}${b.floating?' b-float':''}${b.eaten?' b-eaten':''}${tiny?' tiny':''}${mid?' mid':''}" data-act="blk" data-k="${k}" data-i="${i}" title="${esc(blkTitle(b))}" style="top:${y(s)}px;height:${ht}px;left:calc(${b.lane*w}% + 2px);width:calc(${w}% - 4px)${tiny?';line-height:'+(ht-2)+'px':''}">${tiny?esc(blkTitle(b)):blkLabel(b)}</button>`}).join('');
  for(const g of F.gaps||[])if(!g.go){const a=Math.max(g.s+g.cm,lo),e=Math.min(g.e-g.cm,hi);if((e-a)*px>=24)h+=`<button class="gapbtn" data-act="gap" data-k="${k}" data-s="${g.s}" style="top:${y((a+e)/2)}px" title="Go home between ${fmtT(g.s)} and ${fmtT(g.e)}?">Go home?</button>`}
  const H=(hi-lo)*px;
  for(const t of dueOn(k)){const m=Math.min(Math.max(dm(t.due),lo),hi),top=Math.max(1,Math.min(y(m),H-2));
    h+=`<div class="dl${top<24?' below':''}${t.done?' done':''}" style="top:${top}px" title="${esc(t.title)}"><span>${fmtT(dm(t.due))} · ${esc(t.title)}${t.subject?' · '+esc(short(t.subject)):''}</span></div>`}
  if(today&&nowMin()>=lo&&nowMin()<=hi)h+=`<div class="now" style="top:${y(nowMin())}px"></div>`;
  for(const p of presDay(k)){const a=Math.max(p.a,lo),e=Math.min(p.b,hi);if(e-a>=2)h+=`<div class="pres" style="top:${y(a)}px;height:${(e-a)*px}px" title="In the workspace ${fmtT(p.a)}–${fmtT(p.b)}${p.dev?' · '+esc(p.dev):''}"></div>`}
  return`<div class="col${today?' today':''}${F.off?' off':''}" style="--hh:${60*px}px">${h}</div>`;
}
function calBar(){const v=UI.view,a=UI.anchor;let label;
  if(v==='month')label=MONL[a.getMonth()]+' '+a.getFullYear();
  else if(v==='week'){const m=monday(a),e=addD(m,6);label=`${m.getDate()} ${MON[m.getMonth()]} – ${e.getDate()} ${MON[e.getMonth()]} ${e.getFullYear()}`}
  else label=`${DAYL[dow(a)]}, ${a.getDate()} ${MON[a.getMonth()]}`;
  const wk=inSem(a)?`<span class="pill">Week ${weekNo(a)} · ${weekLabel(a)}</span>`:`<span class="pill">Outside semester</span>`;
  return`<div class="calbar"><div class="seg"><button data-act="prev" aria-label="Previous">‹</button><button data-act="today">Today</button><button data-act="next" aria-label="Next">›</button></div><h2>${label}</h2>${wk}<div class="seg">${['day','week','month'].map(x=>`<button data-act="view" data-v="${x}" class="${v===x?'on':''}">${x[0].toUpperCase()+x.slice(1)}</button>`).join('')}</div><button class="btn sm" data-act="pomo">Focus</button><button class="btn sm p" data-act="newtask">+ Task</button></div>`}
function weekStats(days){let study=0,pers=0,dues=0;for(const d of days){const P=PLAN.get(dkey(d));if(P)for(const b of P.study){if(b.t==='study')study+=b.e-b.s;else pers+=b.e-b.s}dues+=dueOn(dkey(d)).filter(t=>!t.done).length}
  const risk=TASKS.filter(t=>!t.done&&t.short).length;
  return`<div class="stats"><span>Planned study <b>${fmtDur(study)}</b></span><span>Personal <b>${fmtDur(pers)}</b></span><span>Deadlines <b>${dues}</b></span>${risk?`<span style="color:var(--warn)">${risk} task${risk>1?'s':''} won't fit before the deadline</span>`:''}</div>`}
const VIEWS={};
VIEWS.calendar=()=>{
  if(UI.view==='month')return calBar()+monthView();
  const days=UI.view==='week'?[...Array(7)].map((_,i)=>addD(monday(UI.anchor),i)):[sod(UI.anchor)];
  REG={};const n=days.length,t0=+sod(new Date());
  {let lo=1440,hi=0;for(const d of days){const F=dayFixed(d),P=PLAN.get(dkey(d));lo=Math.min(lo,F.wake);hi=Math.max(hi,F.sleep.length>1?F.sleep[1].s:1440);for(const b of[...F.B,...(P?P.study:[])]){lo=Math.min(lo,b.s);hi=Math.max(hi,b.e)}}
   VS.lo=Math.max(0,Math.floor(lo/60)*60);VS.hi=Math.min(1440,Math.max(VS.lo+360,Math.ceil(hi/60)*60))}
  const notes=[];for(const d of days){const F=dayFixed(d);if(F.early)notes.push(`<span class="pill w">${DAYS[dow(d)]}: early start, wake ${fmtT(F.wake)}</span>`);if(F.late)notes.push(`<span class="pill w">${DAYS[dow(d)]}: runs into wind-down</span>`)}
  const head=`<div class="crow dh-row" style="--n:${n}"><div></div>${days.map(d=>`<div class="dh${+d===t0?' today':''}" data-act="goday" data-k="${dkey(d)}">${DAYS[dow(d)]}<b>${d.getDate()}</b>${inSem(d)&&live(dparId(d))?`<span class="hol par">${parity(d)}</span>`:''}${isOff(d)?`<span class="hol" title="${esc(isOff(d).title||"Day off")}">${esc(isOff(d).title||"Day off")}</span>`:""}</div>`).join('')}</div>`;
  const dues=`<div class="crow dues" style="--n:${n}"><div class="lbl">Due</div>${days.map(d=>`<div>${dueOn(dkey(d)).map(t=>`<button class="dchip${t.done?' done':''}" data-act="task" data-id="${esc(t.id)}">${fmtT(dm(t.due))} ${esc(t.title)}${t.subject?' · '+esc(t.subject):''}</button>`).join('')}</div>`).join('')}</div>`;
  const step=VS.px*60<30?2:1,hrs=[];for(let m=Math.ceil(VS.lo/60)*60+60;m<VS.hi;m+=60*step)hrs.push(`<span style="top:${(m-VS.lo)*VS.px}px">${pad(m/60)}:00</span>`);
  return calBar()+weekStats(days)+(notes.length?`<div class="notes">${notes.join('')}</div>`:'')+
    `<div class="cal${n>1?' wk':''}">${head}${dues}<div class="gsc"><div class="crow" style="--n:${n};height:${(VS.hi-VS.lo)*VS.px}px"><div class="hrs">${hrs.join('')}</div>${days.map(colHtml).join('')}</div></div></div>`+
    `<div class="legend"><span><i style="background:var(--cls);border-left:3px solid var(--acc)"></i>Class</span><span><i style="background:var(--acc)"></i>Study (auto)</span><span><i style="background:var(--pt)"></i>Personal</span><span><i style="border:1px dashed var(--ln2)"></i>Commute</span><span><i style="background:var(--s3)"></i>Meals &amp; routine</span><span><i style="background:var(--due)"></i>Deadline</span><span class="dimt">Tap a block to start it or adjust it.</span></div>`;
};
function monthView(){const a=UI.anchor,f=new Date(a.getFullYear(),a.getMonth(),1),st=monday(f),t0=+sod(new Date());
  let h=DAYS.map(x=>`<div class="mh">${x}</div>`).join('');
  for(let i=0;i<42;i++){const d=addD(st,i),k=dkey(d),cl=classesOn(d).length,ev=eventsOn(d).length,du=dueOn(k);
    h+=`<div class="mc${d.getMonth()!==a.getMonth()?' out':''}${+d===t0?' today':''}" data-act="goday" data-k="${k}" role="button" tabindex="0"><span class="mn">${d.getDate()}</span>${cl||ev?`<span class="mcl">${cl?cl+(cl>1?' classes':' class'):''}${cl&&ev?' · ':''}${ev?ev+(ev>1?' events':' event'):''}</span>`:''}${du.slice(0,3).map(t=>`<span class="dchip${t.done?' done':''}" title="${esc(t.title+' · '+(t.subject||'Personal'))}">${esc(t.title)}${t.subject?' · '+esc(short(t.subject)):''}</span>`).join('')}${du.length>3?`<span class="mcl">+${du.length-3} more</span>`:''}</div>`}
  return`<div class="mg">${h}</div>`}

/* ---- task list (right) ---- */
const short=s=>!s?'':s.length<=14?s:s.split(/\s+/).filter(w=>/^[A-Za-zÀ-ž0-9]/.test(w)&&!/^(and|of|for|i|w)$/i.test(w)).map(w=>/^\d/.test(w)?w:w[0].toUpperCase()).join('');
const byDue=(a,b)=>(a.due?+a.due:9e15)-(b.due?+b.due:9e15);
function relDue(d){if(!d)return'No deadline';const now=new Date(),days=Math.round((sod(d)-sod(now))/864e5),tm=fmtT(dm(d));
  if(d<now)return days===0?'Overdue · '+tm:'Overdue '+(-days)+'d';if(days===0)return'Today '+tm;if(days===1)return'Tomorrow '+tm;if(days<7)return DAYS[dow(d)]+' '+tm;return d.getDate()+' '+MON[d.getMonth()]}
function nextBlock(t){const k=dkey(new Date()),n=nowMin();for(let i=0;i<21;i++){const P=PLAN.get(dkey(addD(sod(new Date()),i)));if(!P)break;const b=P.study.find(b=>b.task.id===t.id&&(i>0||b.e>n));if(b)return{d:addD(sod(new Date()),i),b}}return null}
function taskCard(t){
  const over=t.due&&t.due<new Date()&&!t.done,pct=t.done?100:Math.min(100,Math.round(100*t.logged/Math.max(1,t.pred)));
  const nb=!t.done&&nextBlock(t),fac=t.pred!==t.est&&!t.done;
  let meta=t.done?(t.skipped?'Skipped':'Done · '+fmtDur(t.logged)):`${fmtDur(t.logged)} of ~${fmtDur(t.pred)}`+(fac?` <span class="dimt">(you said ${fmtDur(t.est)}, adjusted from your history)</span>`:'');
  let plan='';if(!t.done){if(t.fixed){const fb=dayFixed(parseD(t.fixed.k)).B.find(x=>x.task&&x.task.id===t.id);plan=`${t.routine?'Today':'Fixed: '+DAYS[dow(parseD(t.fixed.k))]} ${fb?fmtT(fb.s)+'–'+fmtT(fb.e):''}`}else if(t.short)plan=`Needs ${fmtDur(t.short)} more than your free time before the deadline`;else if(nb)plan=`Next session ${+nb.d===+sod(new Date())?'today':DAYS[dow(nb.d)]} ${fmtT(nb.b.s)}`}
  return`<div class="tc${t.run?' running':''}${t.short?' risk':''}${over?' over':''}${t.done?' done':''}">
  <div class="tct"><span class="tag">${esc(t.subject||'Personal')}</span><span class="due${over?' over':''}">${t.routine?'Daily routine':relDue(t.due)}</span></div>
  <button class="tt" data-act="task" data-id="${esc(t.id)}">${esc(t.title)}${t.topic?`<span class="small muted" style="display:block;font-weight:400">${esc(t.topic)}</span>`:''}</button>
  <div class="bar"><i style="width:${pct}%"></i></div>
  <div class="tm">${meta}</div>${plan?`<div class="tm${t.short?' w':''}">${plan}</div>`:''}
  <div class="ta">${t.done?`<button class="btn sm g" data-act="reopen" data-id="${esc(t.id)}">Reopen</button>`:`${t.run?`<button class="btn sm p" data-act="tend" data-id="${esc(t.id)}">End · <span data-run="${t.run}">${fmtDur((Date.now()-t.run)/60000)}</span></button>`:`<button class="btn sm" data-act="tstart" data-id="${esc(t.id)}">Start</button><button class="btn sm" data-act="pomo" data-id="${esc(t.id)}" title="Pomodoro">Focus</button>`}<button class="btn sm" data-act="log" data-m="15" data-id="${esc(t.id)}">+15m</button><button class="btn sm" data-act="log" data-m="30" data-id="${esc(t.id)}">+30m</button><button class="btn sm${t.run?'':' p'}" data-act="done" data-id="${esc(t.id)}">Done</button>`}</div></div>`}
function groupHtml(title,list,emptyTxt){return`<div class="grp"><span>${title}</span><span>${list.length||''}</span></div>`+(list.length?list.map(taskCard).join(''):(emptyTxt?`<div class="empty">${emptyTxt}</div>`:''))}
function viewSide(){
  const f=UI.filter,now=new Date(),t0=sod(now),wk=addD(t0,7),lim=addD(t0,36);
  const Ls=TASKS.filter(t=>(f==='all'||t.cat===f)&&!t.skipped&&(!t.routine||t.rday===dkey(now)));
  const open=Ls.filter(t=>!t.done&&(!t.due||t.due<lim)).sort(byDue);
  const att=open.filter(t=>(t.due&&t.due<now)||t.short),soon=open.filter(t=>!att.includes(t)&&t.due&&t.due<wk),later=open.filter(t=>!att.includes(t)&&!soon.includes(t));
  const done=Ls.filter(t=>t.done&&t.doneAt>=dkey(addD(t0,-4))).sort((a,b)=>b.doneAt.localeCompare(a.doneAt)).slice(0,5);
  let nu='';const P=PLAN.get(dkey(t0)),F=dayFixed(t0),n=nowMin();
  const nx=[...F.B.filter(b=>b.t!=='meal'&&b.t!=='routine'),...(P?P.study:[])].filter(b=>b.e>n).sort((a,b)=>a.s-b.s)[0];
  if(nx)nu=`<div class="nextup"><span class="small muted">${nx.s<=n?'Now':'Next'} · ${fmtT(nx.s)}–${fmtT(nx.e)}</span><b>${nx.t==='class'?esc(nx.c.subject)+' · '+(TYPES[nx.c.type]||''):nx.t==='event'?esc(nx.ev.title):nx.t==='commute'?'Commute '+nx.dir:esc(nx.task.title)}</b>${nx.t==='class'?`<span class="small muted">${esc(nx.c.room||'')}</span>`:''}</div>`;
  const rn=TASKS.filter(t=>t.run&&!t.done);
  if(rn.length)nu=rn.map(t=>`<div class="nextup runbox"><div><span class="small muted">In progress · <span data-run="${t.run}">${fmtDur((Date.now()-t.run)/60000)}</span></span><b>${esc(t.title)}</b><span class="small muted">${esc(t.subject||'Personal')}</span></div><button class="btn sm p" data-act="tend" data-id="${esc(t.id)}">End</button></div>`).join('')+nu;
  return`<div class="sh"><h2>Tasks</h2><button class="btn sm p" data-act="newtask">+ Add</button></div>${presLine()}${nu}
  <div class="seg">${[['all','All'],['academic','Academic'],['personal','Personal']].map(([k,l])=>`<button data-act="filter" data-f="${k}" class="${f===k?'on':''}">${l}</button>`).join('')}</div>
  ${att.length?groupHtml('Needs attention',att):''}${groupHtml('Next 7 days',soon,'Nothing due this week.')}${later.length?groupHtml('Later',later):''}${done.length?groupHtml('Recently done',done):''}`;
}

/* ---- pages ---- */
VIEWS.timetable=()=>{
  const cls=items('class').sort((a,b)=>a.day-b.day||toMin(a.start)-toMin(b.start)),t0=dkey(new Date());
  const groups=DAYL.map((n,i)=>({n,i,l:cls.filter(c=>+c.day===i)})).filter(g=>g.l.length||g.i<5);
  const exc=items('exc').filter(x=>x.date>=t0).sort((a,b)=>a.date.localeCompare(b.date));
  const evs=items('event').sort((a,b)=>a.date.localeCompare(b.date));
  return`<div class="pg"><div class="ph"><div><h1>Monthly plan</h1><p class="muted small">Your recurring timetable. Cadence asks you to review it at the start of each month and checks weekly for changes. Edits apply immediately.</p></div><div class="acts" style="margin:0"><button class="btn" data-act="weekly">Weekly check</button><button class="btn p" data-act="addclass">+ Add class</button></div></div>
  <div class="card"><h3>Semester</h3><div class="fg" style="margin-top:10px"><label class="f">Starts<input type="date" data-set="semStart" value="${esc(ST.semStart)}"></label><label class="f">Ends<input type="date" data-set="semEnd" value="${esc(ST.semEnd)}"></label><label class="f">Week 1 is<select data-set="firstOdd" data-bool="1"><option value="true"${ST.firstOdd?' selected':''}>odd · nieparzysty</option><option value="false"${!ST.firstOdd?' selected':''}>even · parzysty</option></select></label></div><p class="small muted">This week is week ${weekNo(new Date())}, an <b style="color:var(--acc2)">${parity(new Date())}</b> week. If that's wrong, flip "Week 1 is". To change single days or weeks, use <b>Odd and even weeks</b> below.</p></div>
  ${parityCard()}
  <div class="card"><div class="ph"><div><h3>Breaks &amp; holidays</h3><p class="small muted" style="margin:2px 0 0"><b>Breaks</b> cancel classes but still plan study. <b>Days off</b> plan nothing at all: no classes, study or routines.</p></div><div class="acts" style="margin:0"><button class="btn sm" data-act="addbrk">+ Break</button><button class="btn sm" data-act="addbrk" data-off="1">+ Day off</button><button class="btn sm g" data-act="plhol">Add Polish public holidays</button></div></div>${items('brk').filter(b=>b.to>=dkey(addD(new Date(),-1))).sort((a,b)=>a.from.localeCompare(b.from)).map(b=>`<div class="kv"><span>${esc(b.title||'Break')} <span class="small muted">· ${esc(b.from)}${b.to!==b.from?' → '+esc(b.to):''}</span> ${b.off?'<span class="pill">day off</span>':'<span class="pill w">no classes</span>'}</span><button class="btn sm g" data-act="delbrk" data-id="${b.id}">Remove</button></div>`).join('')||'<p class="small dimt">None yet. Add your winter break, or Christmas as days off.</p>'}</div>
  ${groups.map(g=>`<div class="card" style="padding:0"><div style="padding:12px 14px;border-bottom:1px solid var(--ln)"><h3>${g.n}</h3></div>${g.l.length?g.l.map(c=>`<div class="row"><span class="tm2">${esc(c.start)}–${esc(c.end)}</span><div><b>${esc(c.subject)}</b><div class="small muted">${TYPES[c.type]||esc(c.type)} · ${esc(c.room||'no room')}${c.parity!=='all'?` · <span class="pill">${c.parity} weeks</span>`:''}${c.campus===false?' · online':''}</div></div><button class="btn sm g" data-act="editclass" data-id="${c.id}">Edit</button></div>`).join(''):`<div class="row"><span class="tm2"></span><span class="small dimt">No classes</span></div>`}</div>`).join('')}
  <div class="card"><div class="ph"><h3>Personal events (fixed time)</h3><button class="btn sm" data-act="addevent">+ Event</button></div>${evs.length?evs.map(e=>`<div class="kv"><span>${esc(e.title)} <span class="muted small">· ${e.repeat?'every '+DAYL[dow(parseD(e.date))]:esc(e.date)} ${esc(e.start)}–${esc(e.end)}${e.campus?' · on campus':''}</span></span><button class="btn sm g" data-act="editevent" data-id="${e.id}">Edit</button></div>`).join(''):`<p class="small dimt">Things like gym, work shifts or meetings. They block time and can add a commute.</p>`}</div>
  <div class="card"><h3>Upcoming cancellations</h3>${exc.length?exc.map(x=>{const c=live(x.ref);return`<div class="kv"><span>${esc(x.date)} · ${esc(c?c.subject||c.title:'Removed item')}</span><button class="btn sm g" data-act="unexc" data-id="${x.id}">Restore</button></div>`}).join(''):`<p class="small dimt">None. Cancel a single class from the calendar or in the weekly check.</p>`}</div>
  ${S.preset?`<div><button class="btn g" data-act="reimport">Re-add classes from the timetable in your data file</button></div>`:''}</div>`};
function subjects(){const s=new Set();items('class').forEach(c=>s.add(c.subject));items('req').forEach(r=>s.add(r.subject));items('task').forEach(t=>t.subject&&s.add(t.subject));return[...s].filter(x=>x&&!isProj(x)).sort((a,b)=>a.localeCompare(b))}
const projects=()=>items('proj').sort((a,b)=>a.name.localeCompare(b.name));
function reqDesc(r){if(r.rec==='before')return`Before each ${(TYPES[r.classType]||'class').toLowerCase()}, due when it starts · can start up to ${+r.dueDays||7} days ahead`;if(r.rec==='weekly')return`Every ${DAYL[+r.weekday]}, due ${esc(r.dueTime||'23:59')}`;if(r.rec==='once')return`Due ${esc(r.date||'?')} ${esc(r.dueTime||'23:59')}`;
  return`After each ${(TYPES[r.classType]||'class').toLowerCase()}, due ${r.dueMode==='days'?`${+r.dueDays||7} days later at ${esc(r.dueTime||'23:59')}`:'before the next one'}`}
VIEWS.tasks=()=>{
  const f=UI.tfilter,now=new Date();
  let l=TASKS.filter(t=>!t.skipped&&(!t.routine||t.rday===dkey(now)));
  if(f==='open')l=l.filter(t=>!t.done);else if(f==='done')l=l.filter(t=>t.done);else if(f==='personal')l=l.filter(t=>t.cat==='personal'&&!t.done);else if(f==='academic')l=l.filter(t=>t.cat==='academic'&&!t.done);
  l.sort(f==='done'?(a,b)=>b.doneAt.localeCompare(a.doneAt):byDue);
  const over=l.filter(t=>!t.done&&t.due&&t.due<now),rest=l.filter(t=>!over.includes(t));
  const bySubj=(lsGet('cadence.tsort')||'due')==='subject',grid=h=>`<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:8px;align-items:start">${h}</div>`;
  let body;
  if(bySubj&&l.length){ // one group per subject (projects and personal last), overdue first inside each, then by due date
    const G=new Map();for(const t of [...over,...rest]){const k=t.subject||'';if(!G.has(k))G.set(k,[]);G.get(k).push(t)}
    const rank=k=>!k?2:isProj(k)?1:0,keys=[...G.keys()].sort((a,b)=>rank(a)-rank(b)||a.localeCompare(b));
    body=keys.map(k=>{const ts=G.get(k),open=ts.filter(t=>!t.done),left=open.reduce((a,t)=>a+t.left,0),od=open.filter(t=>t.due&&t.due<now).length;
      return`<div class="grp tg"><span>${esc(k||'Personal')}${isProj(k)?' <span class="small dimt">· project</span>':''}</span><span>${ts.length} task${ts.length===1?'':'s'}${f!=='done'&&left?' · '+fmtDur(left)+' left':''}${od?` · <b style="color:var(--due)">${od} overdue</b>`:''}</span></div>${grid(ts.map(taskCard).join(''))}`}).join('')}
  else body=grid(over.map(taskCard).join('')+rest.map(taskCard).join('')||'<div class="empty">Nothing here.</div>');
  return`<div class="pg"><div class="ph"><div><h1>Tasks</h1><p class="muted small">Coursework appears from your subject requirements. Add your own: personal tasks get scheduled around classes, meals and sleep too.</p></div><div class="acts" style="margin:0"><button class="btn" data-act="addevent">+ Fixed event</button><button class="btn" data-act="addrtn">+ Daily routine</button><button class="btn p" data-act="newtask">+ Task</button></div></div>
  ${routinesCard()}
  <div class="tbar"><div class="seg">${[['open','Open'],['academic','Academic'],['personal','Personal'],['done','Done']].map(([k,n])=>`<button data-act="tfilter" data-f="${k}" class="${f===k?'on':''}">${n}</button>`).join('')}</div>
  <div class="seg"><span class="small muted" style="align-self:center;padding:0 6px">Sort</span>${[['due','By due date'],['subject','By subject']].map(([k,n])=>`<button data-act="tsort" data-s="${k}" class="${(bySubj?'subject':'due')===k?'on':''}">${n}</button>`).join('')}</div></div>
  ${body}</div>`};
VIEWS.prefs=()=>{
  const lf=L().f||{},keys=Object.keys(lf).sort((a,b)=>lf[b].n-lf[a].n);
  const f=(id,label,type='number',extra='')=>`<label class="f">${label}<input type="${type}" data-set="${id}" value="${esc(ST[id])}" ${extra}></label>`;
  const pl=ST.places||{};
  return`<div class="pg"><h1>Settings</h1>
  <div class="card" id="syncCard"><h2>Sync across your devices</h2><p class="small muted">Your data lives in <b>your own private GitHub repo</b> as one <code>data.json</code> file. Each device connects with a fine-grained token that can only touch that repo. Nothing is sent anywhere else. No AI service is involved.</p>
  ${CFG?.token?`<div class="kv"><span>Repo</span><span>${esc(CFG.owner)}/${esc(CFG.repo)} · ${esc(CFG.path||'data.json')}</span></div><div class="kv"><span>Status</span><span>${SY.state==='ok'?'Synced at '+fmtT(dm(new Date(SY.last))):SY.state==='err'?'<span style="color:var(--due)">'+esc(SY.err)+'</span>':'Syncing…'}</span></div><div class="acts"><button class="btn d" data-act="disconnect">Disconnect this device</button><button class="btn p" data-act="syncnow">Sync now</button></div>`:syncForm('pf')}</div>
  <div class="card"><h2>Appearance</h2><p class="small muted">Theme</p><div class="chips" style="margin-top:6px">${Object.entries(THEMES).map(([k,t])=>{const lk=!rwHas('theme:'+k),a=lk&&rwLock('theme:'+k);return`<button class="chip${(ST.theme||'black')===k?' on':''}" data-act="theme" data-v="${k}"${lk?` disabled title="Unlock with ${esc(a.n)}: ${esc(a.d.toLowerCase())}"`:''}>${lk?LOCK:''}<i class="sw" style="background:${t.bg};border:1px solid ${t.ln2}"></i>${t.name}</button>`}).join('')}</div>
  <p class="small muted" style="margin-top:14px">Accent colour</p><div class="chips" style="margin-top:6px">${ACCENTS.map(([n,c])=>{const lk=!rwHas('accent:'+c),a=lk&&rwLock('accent:'+c);return`<button class="chip${(ST.accent||'#9370db').toLowerCase()===c?' on':''}" data-act="accent" data-v="${c}"${lk?` disabled title="Unlock with ${esc(a.n)}: ${esc(a.d.toLowerCase())}"`:''}>${lk?LOCK:''}<i class="sw" style="background:${c}"></i>${n}</button>`}).join('')}<label class="chip">Custom&nbsp;<input type="color" id="accC" value="${esc(ST.accent||'#9370db')}" style="width:30px;height:22px;padding:0;border:0;background:none;cursor:pointer" aria-label="Custom accent colour"></label></div></div>
  ${notifCard()}
  ${pomoSettingsCard()}
  <div class="card"><h2>Daily rhythm</h2><p class="small muted">Starting values. Tap meals, routines or commutes in the calendar to record what really happened, and Cadence adjusts.</p><div class="fg">${f('wake','Wake up','time')}${f('bed','Lights out','time')}${f('morning','Getting ready (min)')}${f('breakfast','Breakfast (min)')}${f('lunch','Lunch around','time')}${f('lunchDur','Lunch (min)')}${f('dinner','Dinner around','time')}${f('dinnerDur','Dinner (min)')}${f('windDown','Wind-down before bed (min)')}${f('commute','Commute one way (min)')}</div></div>
  <div class="card"><h2>Scheduling</h2><div class="fg">${f('focusMax','Longest study block (min)')}${f('breakMin','Break between blocks (min)')}${f('dailyCap','Max study per day (min)')}${f('homeAuto','Go home automatically if the gap leaves at least (min at home, 0 = never)')}</div><p class="small dimt">For shorter gaps you get a "Go home?" button in the calendar, for one day or every week.</p></div>
  <div class="card"><h2>Location &amp; commute tracking</h2>${['gps','manual','off'].map(v=>`<label class="opt"><input type="radio" name="loc" data-set="loc" value="${v}"${ST.loc===v?' checked':''}><span><b>${v==='gps'?'GPS (while the app is open)':v==='manual'?'Check-in buttons':'Off'}</b><br><span class="small muted">${v==='gps'?'Detects leaving home and arriving at campus and times the trip. Phones only allow this while Cadence is open.':v==='manual'?'Tap "Leaving now" and "Arrived" in the top bar.':'Commute times only change when you edit them.'}</span></span></label>`).join('')}
  ${ST.loc==='gps'?`<div class="kv"><span>Home</span><span>${pl.home?'Saved':'Not set'} <button class="btn sm" data-act="setplace" data-p="home">Set to current location</button></span></div><div class="kv"><span>Campus</span><span>${pl.campus?'Saved':'Not set'} <button class="btn sm" data-act="setplace" data-p="campus">Set to current location</button></span></div><p class="small dimt">${GEO.err?esc(GEO.err):GEO.last?'Location active.':'Waiting for location…'} Coordinates are stored only in your private repo.</p>`:''}</div>
  <div class="card"><h2>What Cadence has learned</h2><p class="small muted">A small adaptive estimator running on this device: each time you record a real duration it updates a running average. After about 3 consistent changes it fully applies, like a 30-minute commute that keeps taking 15.</p>
  ${keys.length?keys.map(k=>`<div class="kv"><span>${esc(keyLabel(k))} <span class="small muted">· ${lf[k].n} observation${lf[k].n>1?'s':''}</span></span><span>${Math.round(factor([k])*100)}% of plan <button class="btn sm g" data-act="unlearn" data-k="${esc(k)}">Reset</button></span></div>`).join(''):'<p class="small dimt">Nothing yet. Finish tasks and adjust blocks in the calendar to start.</p>'}</div>
  <div class="card"><h2>App version</h2><p class="small muted">You're running <b style="color:var(--ink)">${APP_VERSION}</b>. Cadence checks for a newer version every time it opens or comes back to the screen, and offers a Reload.</p><div class="acts" style="justify-content:flex-start"><button class="btn sm" data-act="checkupdate">Check for updates</button><button class="btn sm g" data-act="hardreload">Force reload</button></div><p class="small dimt">Force reload clears this device's copy of the app (not your data) and loads it fresh.</p></div>
  <div class="card"><h2>Install on your devices</h2><p class="small muted"><b>PC / laptop:</b> in Chrome or Edge, use the install icon in the address bar (or menu → Install Cadence). It opens in its own window.<br><b>iPhone:</b> open this page in Safari → Share → Add to Home Screen.<br>Then connect sync on each device with the same repo and token.</p></div>
  <div class="card"><h2>Data</h2><div class="acts" style="justify-content:flex-start"><button class="btn" data-act="export">Download backup</button><label class="btn">Import file<input type="file" accept="application/json,.json" id="impf" hidden></label><span class="sp"></span><button class="btn d" data-act="reset">Erase everything</button></div><p class="small dimt">Every sync is also a commit in your repo, so its history doubles as a backup.</p></div></div>`};
function notifCard(){
  if(!('Notification' in window))return`<div class="card"><h2>Notifications</h2><p class="small muted">This browser can't show notifications. On your PC or laptop, use the app installed from Chrome or Edge.</p></div>`;
  const perm=Notification.permission,on=NP.on&&perm==='granted';
  const tg=(k,l)=>`<label class="chk" style="grid-template-columns:auto 1fr"><input type="checkbox" data-np="${k}"${NP[k]?' checked':''}${on?'':' disabled'}><span>${l}</span></label>`;
  return`<div class="card"><h2>Notifications</h2><p class="small muted">Reminders like "Start your SEP lab report" or "Get ready to leave". They appear while Cadence is open or minimized on this computer; close the app and they stop. These settings apply to this device only.</p>
  ${perm==='denied'?`<p class="small" style="color:var(--due)">Notifications are blocked for this site. Allow them in the browser's site settings, then reload.</p>`:`<label class="chk" style="grid-template-columns:auto 1fr"><input type="checkbox" data-np="on"${on?' checked':''}><span><b>Enable on this device</b></span></label>`}
  ${tg('focus','Focus mode: while a timer runs, mute every other reminder')}
  ${tg('study','Study sessions: "Start your … report"')}${tg('leave','Leaving: "Get ready to leave" before each trip to campus, and "Time to leave"')}
  <label class="chk" style="grid-template-columns:auto 1fr"><span class="small muted" style="grid-column:1/-1;display:flex;align-items:center;gap:8px">Warn before leaving by <input type="number" data-np="lead" value="${+NP.lead||10}" min="0" max="60" style="width:76px;padding:5px 8px"${on?'':' disabled'}> min</span></label>
  ${tg('cls','Classes: 5 minutes before the start')}${tg('wind','Wind-down: "Time to get ready for bed"')}${tg('due','Morning summary of today\'s deadlines')}
  <div class="acts" style="justify-content:flex-start"><button class="btn sm" data-act="testnotif"${on?'':' disabled'}>Send a test</button></div></div>`}
function syncForm(p){return`<div class="fg"><label class="f">GitHub username<input id="${p}o" autocomplete="username" value="${esc(CFG?.owner||'')}" placeholder="your-username"></label><label class="f">Private data repo<input id="${p}r" value="${esc(CFG?.repo||'cadence-data')}"></label><label class="f">Fine-grained token<input id="${p}t" type="password" autocomplete="off" placeholder="github_pat_…"></label></div><div class="acts"><span class="small muted sp" id="${p}msg"></span><button class="btn p" data-act="connect" data-p="${p}">Connect</button></div>`}

/* Odd/even per week, with single days overridable. Click a day to switch it; "Swap week" switches the whole week. */
function parityCard(){const st=monday(parseD(ST.semStart)),en=parseD(ST.semEnd),cur=+monday(new Date()),rows=[];
  for(let m=st;m<=en;m=addD(m,7)){const ds=[0,1,2,3,4,5,6].map(i=>addD(m,i)),own=ds.some(d=>live(dparId(d)));
    rows.push(`<div class="prow${+m===cur?' cur':''}"><span class="pw"><b>Week ${weekNo(m)}</b><span class="small muted">${m.getDate()} ${MON[m.getMonth()]} · ${weekParity(m)}</span></span>
    ${ds.slice(0,6).map(d=>{const o=live(dparId(d)),p=parity(d),out=!inSem(d);return`<button class="pc ${p}${o?' ov':''}${out||inBreak(d)||isOff(d)?' dim':''}" data-act="dpar" data-k="${dkey(d)}" title="${DAYL[dow(d)]} ${dkey(d)}: ${p}${o?' (changed)':''}"${out?' disabled':''}><span>${DAYS[dow(d)]}</span>${p==='odd'?'odd':'even'}</button>`}).join('')}
    <button class="btn sm g" data-act="dparw" data-k="${dkey(m)}">${own?'Reset':'Swap week'}</button></div>`)}
  return`<div class="card"><div class="ph"><div><h3>Odd and even weeks</h3><p class="small muted" style="margin:2px 0 0">Follows "Week 1 is" unless you change it. Tap a day to switch it to the other parity, e.g. when the university calendar says Monday follows the odd timetable and Thursday the even one. Changed days are highlighted.</p></div></div>
  <div class="pgrid">${rows.join('')}</div></div>`}
