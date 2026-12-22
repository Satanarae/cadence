/* Cadence · insights.js · Work history and insights.
   Each day gets one record (w_YYYYMMDD in data.json):
     s: work sessions you actually did   [{i:task id, t:title, j:subject, a:start min, b:end min, h:how}]
     p: the study plan for that day, as it stood before the day began   [[start, end, task id, title, subject], …]
   Comparing the two shows when you work best and where plans didn't work out. All local math. */
'use strict';
/* Storage (safe across devices: nothing here is ever rewritten by another device's plan):
     ws_<date>_<start>_<end>_<task>   one record per finished work session
     wp_<date>                        that day's study plan, as it stood before the day began */
const k8=k=>k.replace(/-/g,'');
const h32=s=>{let h=5381;for(const c of String(s))h=((h<<5)+h+c.charCodeAt(0))|0;return(h>>>0).toString(36)};
const wsId=(k,a,b,i)=>`ws_${k8(k)}_${a}_${b}_${h32(i)}`,wpId=k=>'wp_'+k8(k);
let WSC=null;
function wsDay(k){if(!WSC){WSC={};for(const x of items('ws'))(WSC[x.date]=WSC[x.date]||[]).push(x);for(const d in WSC)WSC[d].sort((a,b)=>a.a-b.a)}return WSC[k]||[]}
const wpDay=k=>live(wpId(k));
const ov=(a,b,c,d)=>Math.max(0,Math.min(b,d)-Math.max(a,c));
/* One-time move from the old one-record-per-day format (w_YYYYMMDD). Ids are deterministic, so two devices migrating
   the same day produce the same records instead of duplicates. */
function migrateWork(){const plans=Object.keys(S.items).filter(id=>id.startsWith('wp_')&&S.items[id]&&!S.items[id].del);
  if(plans.length){QUIET=true;plans.forEach(del);QUIET=false}  // daily plan snapshots are no longer used (missed time isn't tracked)
  const old=Object.entries(S.items).filter(([id,v])=>id.startsWith('w_')&&v&&!v.del&&v.kind==='work');if(!old.length)return;
  QUIET=true;for(const[id,r]of old){const k=r.date;for(const x of r.s||[])put(wsId(k,x.a,x.b,x.i),{kind:'ws',date:k,i:x.i,t:x.t,j:x.j,a:x.a,b:x.b,h:x.h});
    del(id)}QUIET=false;WSC=null}

/* ---------- recording ---------- */
function recordWork(t,startMs,endMs,how){
  let a=new Date(startMs);const e=new Date(endMs);if(!t||e-a<60000)return;
  while(a<e){const k=dkey(a),next=addD(sod(a),1),b=e<next?e:next,A=dm(a),B=b<next?dm(b):1440;
    put(wsId(k,A,B,t.id),{kind:'ws',date:k,i:t.id,t:String(t.title).slice(0,60),j:t.subject||'',a:A,b:B,h:how});a=b}
  WSC=null}
/* Keep tomorrow's planned blocks, as they stand the evening before, so a missed plan can be seen afterwards. */
function snapPlans(){
  if(!ST.onboarded)return;const t0=sod(new Date()),today=dkey(t0),tom=dkey(addD(t0,1)),now=Date.now(),w=[];
  const pl=k=>{const P=PLAN.get(k);return P?P.study.map(b=>[b.s,b.e,b.task.id,String(b.task.title).slice(0,40),b.task.subject||'']):[]};
  const r1=wpDay(tom),p1=pl(tom);if((!r1||JSON.stringify(r1.p)!==JSON.stringify(p1))&&(!r1||!r1.pt||now-r1.pt>30*60000))w.push([tom,p1]);
  if(!wpDay(today))w.push([today,pl(today)]);
  if(w.length)setTimeout(()=>{QUIET=true;for(const[k,p]of w)put(wpId(k),{kind:'wplan',date:k,p,pt:now});QUIET=false},0);
}
/* Calendar: finished work and missed plans on past days (and earlier today) */
function workBlocks(k){
  return wsDay(k).map(x=>({t:'work',wsid:x.id,s:x.a,e:Math.max(x.b,x.a+10),task:{id:x.i,title:x.t,subject:x.j},how:x.h}));
}

/* ---------- analysis ---------- */
function analyse(days){
  const t0=sod(new Date()),Z=()=>[...Array(7)].map(()=>Array(24).fill(0));
  const res={days:[],heat:Z(),wsp:Z(),subj:{},done:0,inws:0,dowDone:Array(7).fill(0),dowN:Array(7).fill(0)};
  let first=days-1;const has=k=>wsDay(k).length||presDay(k).length;while(first>0&&!has(dkey(addD(t0,-first))))first--;
  for(let i=first;i>=0;i--){const d=addD(t0,-i),k=dkey(d),w=dow(d),S=wsDay(k),P=presDay(k);let done=0,inws=0;
    for(const x of S){done+=x.b-x.a;res.subj[x.j||'Personal']=(res.subj[x.j||'Personal']||0)+(x.b-x.a);for(let h=Math.floor(x.a/60);h*60<x.b&&h<24;h++)res.heat[w][h]+=ov(h*60,h*60+60,x.a,x.b)}
    for(const p of P){inws+=p.b-p.a;for(let h=Math.floor(p.a/60);h*60<p.b&&h<24;h++)res.wsp[w][h]+=ov(h*60,h*60+60,p.a,p.b)}
    res.days.push({d,k,done,inws});res.done+=done;res.inws+=inws;res.dowDone[w]+=done;res.dowN[w]++}
  return res;
}
function heatHtml(m,kind,maxv){
  const H=[...Array(18)].map((_,i)=>i+6);
  return`<div class="heat"><span></span>${H.map(h=>`<span class="hh">${h%3===0?h:''}</span>`).join('')}
  ${DAYS.map((dn,w)=>`<span class="hd">${dn}</span>`+H.map(h=>{const v=m[w][h],a=maxv?Math.round(100*v/maxv):0;
    return`<span class="hc ${kind}" style="--a:${a}%" title="${DAYL[w]} ${pad(h)}:00 · ${fmtDur(v)}${kind==='wsp'?' in the workspace':' of work'}"></span>`}).join('')).join('')}</div>`}

VIEWS.insights=()=>{
  const N=UI.irange||28,A=analyse(N),mode=UI.imode==='wsp'?'wsp':'done',m=mode==='done'?A.heat:A.wsp,maxv=Math.max(1,...m.flat());
  const any=A.done>0||A.inws>0,nd=Math.max(1,A.days.length);
  const avgDow=A.dowDone.map((v,i)=>A.dowN[i]?v/A.dowN[i]:0),best=avgDow.indexOf(Math.max(...avgDow));
  const cells=[];A.heat.forEach((r,w)=>r.forEach((v,h)=>v&&cells.push([v,w,h])));cells.sort((a,b)=>b[0]-a[0]);
  const hours=[...Array(24)].map((_,h)=>A.heat.reduce((a,r)=>a+r[h],0)),bh=hours.indexOf(Math.max(...hours));
  const wh=[...Array(24)].map((_,h)=>A.wsp.reduce((a,r)=>a+r[h],0)),pw=wh.indexOf(Math.max(...wh));
  const share=A.inws?Math.min(1,A.done/A.inws):null;
  const dmax=Math.max(60,...A.days.map(x=>Math.max(x.done,x.inws)));
  const now=new Date(),from=dkey(addD(sod(now),-N+1));
  const overdue=TASKS.filter(t=>!t.done&&t.due&&t.due<now&&!t.skipped&&!t.routine&&!t.pace),late=TASKS.filter(t=>t.done&&!t.skipped&&!t.caughtUp&&t.due&&t.doneAt&&t.doneAt>dkey(t.due)&&t.doneAt>=from);
  const skipped=TASKS.filter(t=>t.skipped&&t.doneAt>=from),slow=(L().log||[]).filter(x=>x.d>=from&&x.p>0&&x.a/x.p>=1.5).slice(0,8);
  const subj=Object.entries(A.subj).sort((a,b)=>b[1]-a[1]),smax=Math.max(1,...subj.map(x=>x[1]));
  const lst=(arr,f)=>arr.length?arr.map(f).join(''):'';
  return`<div class="pg"><div class="ph"><div><h1>Insights</h1><p class="muted small">When you actually get work done, compared with the time you spend in the workspace. Built from your Start/End timers, logged sessions and visits.</p></div>
  <div class="seg">${[[14,'2 weeks'],[28,'4 weeks'],[56,'8 weeks'],[120,'Semester']].map(([n,l])=>`<button data-act="irange" data-n="${n}" class="${N===n?'on':''}">${l}</button>`).join('')}</div></div>
  ${!any?`<div class="card"><h2>Nothing recorded yet</h2><p class="muted">Use <b>Start</b> and <b>End</b> on tasks, Focus, or log sessions from calendar blocks. Time in the workspace is recorded whenever Cadence is open.</p></div>`:`
  <div class="kpis"><div class="kpi"><span class="small muted">Work done</span><b>${fmtDur(A.done)}</b><span class="small dimt">${fmtDur(A.done/nd)} a day over ${A.days.length} day${A.days.length>1?'s':''}</span></div>
   <div class="kpi"><span class="small muted">In the workspace</span><b>${fmtDur(A.inws)}</b><span class="small dimt">${share==null?'no visits yet':pct(share)+' of it was tracked work'}</span></div>
   <div class="kpi"><span class="small muted">Best day</span><b>${avgDow[best]?DAYL[best]:'—'}</b><span class="small dimt">${avgDow[best]?fmtDur(avgDow[best])+' on average':''}</span></div>
   <div class="kpi"><span class="small muted">Best hour</span><b>${hours[bh]?pad(bh)+':00':'—'}</b><span class="small dimt">${hours[bh]?fmtDur(hours[bh])+' total':''}</span></div></div>
  <div class="card"><div class="ph"><div><h2>${mode==='done'?'When you work':'When you\'re in the workspace'}</h2><p class="small muted" style="margin:2px 0 0">${mode==='done'?(cells.length?`Your strongest times: ${cells.slice(0,3).map(c=>`${DAYS[c[1]]} ${pad(c[2])}:00`).join(', ')}.`:'No tracked work yet.'):(wh[pw]?`You're in Cadence most around <b style="color:var(--ink)">${pad(pw)}:00</b>. Compare with "Work done" to see where open time turns into real work.`:'No visits yet.')}</p></div>
   <div class="seg"><button data-act="imode" data-m="done" class="${mode==='done'?'on':''}">Work done</button><button data-act="imode" data-m="wsp" class="${mode==='wsp'?'on':''}">In the workspace</button></div></div>
   <div class="scroll">${heatHtml(m,mode,maxv)}</div><div class="legend"><span>Less</span>${[10,35,65,100].map(a=>`<span class="hc ${mode}" style="--a:${a}%;width:14px;height:14px;display:inline-block"></span>`).join('')}<span>More</span></div></div>
  <div class="card"><h2>Day by day</h2><p class="small muted">Filled: work done. Outline: time in the workspace. Tap a day to open it.</p>
   <div class="scroll"><div class="dbars" style="--n:${A.days.length}">${A.days.map(x=>`<button class="dbar" data-act="goday" data-k="${x.k}" title="${x.k}: ${fmtDur(x.done)} work · ${fmtDur(x.inws)} in the workspace"><span class="bp" style="height:${100*x.inws/dmax}%"></span><span class="bd" style="height:${100*x.done/dmax}%"></span><span class="bl">${x.d.getDate()===1||A.days.length<=14||dow(x.d)===0?x.d.getDate():''}</span></button>`).join('')}</div></div></div>
  <div class="cols2"><div class="card"><h2>Where the time went</h2>${subj.map(([s,v])=>`<div class="hbar"><span>${esc(s)}</span><span class="hbt"><i style="width:${100*v/smax}%"></i></span><b>${fmtDur(v)}</b></div>`).join('')||'<p class="small dimt">No sessions yet.</p>'}</div>
  <div class="card"><h2>What didn't work</h2>
   ${overdue.length?`<div class="grp"><span>Overdue now</span><span>${overdue.length}</span></div>${lst(overdue.slice(0,6),t=>`<button class="irow" data-act="task" data-id="${esc(t.id)}"><span>${esc(t.title)}</span><span class="small muted">${esc(t.subject||'Personal')} · ${relDue(t.due)}</span></button>`)}`:''}
   ${late.length?`<div class="grp"><span>Finished after the deadline</span><span>${late.length}</span></div>${lst(late.slice(0,6),t=>`<div class="irow"><span>${esc(t.title)}</span><span class="small muted">${esc(t.subject||'Personal')} · due ${dkey(t.due).slice(5)}, done ${esc(t.doneAt.slice(5))}</span></div>`)}`:''}
   ${slow.length?`<div class="grp"><span>Took much longer than planned</span><span>${slow.length}</span></div>${lst(slow,x=>`<div class="irow"><span>${esc(x.l||keyLabel(x.k))}</span><span class="small muted">${esc(x.s||'')} · ${fmtDur(x.p)} planned → ${fmtDur(x.a)}</span></div>`)}`:''}
   ${skipped.length?`<div class="grp"><span>Skipped</span><span>${skipped.length}</span></div>${lst(skipped.slice(0,6),t=>`<div class="irow"><span>${esc(t.title)}</span><span class="small muted">${esc(t.subject||'')} · ${esc(t.doneAt.slice(5))}</span></div>`)}`:''}
   ${!overdue.length&&!late.length&&!slow.length&&!skipped.length?'<p class="small dimt">Nothing to flag in this period.</p>':''}</div></div>
  ${presCard(N)}`}</div>`;
};

/* ---------- dialogs + actions ---------- */
function workModal(k,b){const d=parseD(k),dl=`${DAYL[dow(d)]}, ${d.getDate()} ${MON[d.getMonth()]}`,t=b.task;
  if(b.t==='work'){openModal(`<h2>${esc(t.title)}</h2><p class="muted">${esc(t.subject||'Personal')} · ${dl}<br>Done ${fmtT(b.s)}–${fmtT(b.e)} (${fmtDur(b.e-b.s)})${b.how==='timer'?' · timed':b.how==='log'?' · logged':''}</p>
    <div class="acts"><button class="btn d" data-act="rmwork" data-id="${b.wsid}">Remove from history</button><span class="sp"></span>${TMAP[t.id]?`<button class="btn" data-act="task" data-id="${esc(t.id)}">Open task</button>`:''}<button class="btn p" data-act="close">OK</button></div>
    <p class="small dimt">Removing it only changes the history and insights, not the time logged on the task.</p>`);return}
  openModal(`<h2>Planned, not done</h2><p class="muted">${esc(t.title)} · ${esc(t.subject||'Personal')}<br>${dl} · ${fmtT(b.s)}–${fmtT(b.e)} (${fmtDur(b.e-b.s)})</p>
  <p class="small muted">If you did it but didn't track it, record it so your insights stay right.</p>
  <div class="acts"><button class="btn g" data-act="rmmiss" data-k="${k}" data-i="${b.pi}">Hide from history</button><span class="sp"></span><button class="btn" data-act="close">Close</button><button class="btn p" data-act="didmiss" data-k="${k}" data-s="${b.s}" data-e="${b.e}" data-id="${esc(t.id)}" data-t="${esc(t.title)}" data-j="${esc(t.subject||'')}">I did it</button></div>`)}
Object.assign(ACT,{
  irange:b=>{UI.irange=+b.dataset.n;render()},
  imode:b=>{UI.imode=b.dataset.m;render()},
  rmwork:b=>{del(b.dataset.id);WSC=null;closeModal()},
  rmmiss:b=>{const k=b.dataset.k,r=clone(wpDay(k)||{kind:'wplan',date:k,p:[]});(r.p||[]).splice(+b.dataset.i,1);put(wpId(k),r);closeModal()},
  didmiss:b=>{const k=b.dataset.k,s=+b.dataset.s,e=+b.dataset.e,d=parseD(k),t=TMAP[b.dataset.id]||{id:b.dataset.id,title:b.dataset.t,subject:b.dataset.j};
    closeModal();QUIET=true;if(TMAP[t.id]&&!TMAP[t.id].done)setTask(t.id,{logged:TMAP[t.id].logged+(e-s)});
    recordWork(t,+d+s*60000,+d+e*60000,'log');QUIET=false;refresh();toast('Recorded '+fmtDur(e-s)+' on '+t.title+'.')},
});
