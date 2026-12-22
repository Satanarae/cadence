/* Cadence · presence.js · "Entered the workspace" / "Left the workspace".
   You're in the workspace while a Cadence window is open on a device (minimised counts); closing the window
   completely leaves it. Each visit is saved as pr_<id> {s: start ms, e: end ms, dev}. The end time is kept on this
   device every minute, so a visit closes correctly even when the window is killed, or the device sleeps. */
'use strict';
const LSW='cadence.ws.v1';
const DEV=(()=>{const u=navigator.userAgent;const os=/iPhone/.test(u)?'iPhone':/iPad/.test(u)?'iPad':/Android/.test(u)?'Android':/Mac/.test(u)?'Mac':/Win/.test(u)?'Windows':'Linux';
  let app=false;try{app=matchMedia('(display-mode: standalone)').matches||navigator.standalone}catch(e){}return os+(app?' app':' browser')})();
let WS=lsGet(LSW);              // this device's current visit: {id, s, beat, saved, closed}
const PR_GAP=10*60000,PR_RELOAD=3*60000;
function prSave(v){if(!v||v.beat-v.s<60000)return;QUIET=true;put('pr_'+v.id,{kind:'pres',date:dkey(new Date(v.s)),s:v.s,e:v.beat,dev:DEV});QUIET=false;v.saved=Date.now()}
/* Start or continue a visit. A reload or quick reopen (within 3 min) continues the same visit. */
function prEnter(){
  if(!ST.onboarded)return;const now=Date.now();
  if(WS&&now-WS.beat<PR_RELOAD){WS.beat=now;WS.closed=false;lsSet(LSW,WS);return}
  const prev=WS;if(prev)prSave(prev);
  WS={id:uid(),s:now,beat:now,saved:0,closed:false};lsSet(LSW,WS);prSave({...WS,beat:now+60000});
  const last=prev&&prev.beat-prev.s>=60000?` Last visit ${fmtT(dm(new Date(prev.s)))}–${fmtT(dm(new Date(prev.beat)))} (${fmtDur((prev.beat-prev.s)/60000)}).`:'';
  toast(`Entered the workspace · ${fmtT(nowMin())}.${last}`);refresh()}
function prBeat(){
  if(!ST.onboarded)return;if(!WS){prEnter();return}const now=Date.now();
  if(now-WS.beat>PR_GAP){prSave(WS);WS=null;prEnter();return}  // device slept: that visit ended at its last heartbeat
  WS.beat=now;lsSet(LSW,WS);if(now-(WS.saved||0)>PR_GAP){prSave(WS);lsSet(LSW,WS)}}
setInterval(prBeat,60000);
/* Closing the window: remember the exact time; it's saved with the next sync or the next visit. */
addEventListener('pagehide',e=>{if(!WS||e.persisted)return;WS.beat=Date.now();WS.closed=true;lsSet(LSW,WS);try{const v={...WS};prSave(v)}catch(err){}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&WS&&Date.now()-WS.beat>PR_GAP)prBeat()});

/* All visits (every device) overlapping a day, as [start min, end min] on that day */
function presDay(k){const d0=+parseD(k),d1=+addD(parseD(k),1),out=[],seen=new Set();
  const all=items('pres').map(p=>({...p}));if(WS&&!WS.closed){const cur=all.find(p=>p.id==='pr_'+WS.id);if(cur)cur.e=Math.max(cur.e,WS.beat);else all.push({id:'pr_'+WS.id,s:WS.s,e:WS.beat,dev:DEV})}
  for(const p of all){if(p.e<=d0||p.s>=d1||seen.has(p.id))continue;seen.add(p.id);out.push({a:Math.round((Math.max(p.s,d0)-d0)/60000),b:Math.round((Math.min(p.e,d1)-d0)/60000),dev:p.dev,s:p.s,e:p.e})}
  return out.sort((x,y)=>x.a-y.a)}
function presMins(k){return presDay(k).reduce((a,p)=>a+Math.max(0,p.b-p.a),0)}
function presLine(){if(!WS||WS.closed)return'';const m=(Date.now()-WS.s)/60000;return`<div class="small muted pres-line"><i></i>In the workspace since ${fmtT(dm(new Date(WS.s)))} · ${fmtDur(m)}</div>`}
function presCard(days){const t0=sod(new Date());let tot=0,work=0;const rows=[];
  for(let i=0;i<days;i++){const k=dkey(addD(t0,-i));tot+=presMins(k);work+=wsDay(k).reduce((a,x)=>a+x.b-x.a,0)}
  const vis=items('pres').filter(p=>p.s>=+addD(t0,-days+1)).sort((a,b)=>b.s-a.s).slice(0,10);
  if(!tot&&!vis.length)return'';
  return`<div class="card"><div class="ph"><div><h2>Workspace</h2><p class="small muted" style="margin:2px 0 0">Time with Cadence open, and how much of it turned into tracked work.</p></div></div>
  <div class="kpis" style="margin-top:10px"><div class="kpi"><span class="small muted">In the workspace</span><b>${fmtDur(tot)}</b></div><div class="kpi"><span class="small muted">Of it, tracked work</span><b>${tot?Math.min(100,Math.round(100*work/tot))+'%':'—'}</b></div></div>
  ${vis.length?`<div class="grp"><span>Recent visits</span></div>${vis.map(p=>{const a=new Date(p.s),b=new Date(p.e);return`<div class="irow"><span>${DAYS[dow(a)]} ${a.getDate()} ${MON[a.getMonth()]} · entered ${fmtT(dm(a))}, left ${fmtT(dm(b))}</span><span class="small muted">${fmtDur((p.e-p.s)/60000)} · ${esc(p.dev||'')}</span></div>`}).join('')}`:''}</div>`}
