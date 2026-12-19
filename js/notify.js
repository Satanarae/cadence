/* Cadence · notify.js · Desktop notifications, computed on this device from your plan. */
'use strict';
/* ---- desktop notifications (local only; computed from your plan on this device) ---- */
const LSN='cadence.notify.v1',LSNS='cadence.notified.v1';
let NP={on:false,focus:true,study:true,leave:true,lead:10,cls:false,wind:true,due:true,...(lsGet(LSN)||{})};
async function notify(title,body,tag,data){
  try{const reg=navigator.serviceWorker&&await navigator.serviceWorker.getRegistration();
    if(reg&&reg.showNotification){await reg.showNotification(title,{body,tag,icon:'icon-192.png',badge:'icon-192.png',data:data||{},actions:data&&data.task?[{action:'start',title:'Start timer'}]:[]});return}}catch(e){}
  try{const n=new Notification(title,{body,tag,icon:'icon-192.png'});n.onclick=()=>{window.focus();if(data&&data.task)startTimer(data.task)}}catch(e){}
}
function checkNotify(){
  if(!NP.on||!('Notification' in window)||Notification.permission!=='granted')return;
  const now=new Date(),k=dkey(now),n=nowMin(),sent=lsGet(LSNS)||{};if(sent.d!==k){sent.d=k;sent.ids=[]}
  const run=TASKS.find(t=>t.run&&!t.done),muted=NP.focus&&(!!run||!!(PM&&PM.phase==='focus'&&!PM.pausedLeft));
  // Focus mode: while a timer runs, other reminders are swallowed (marked as handled so they don't pop up later).
  const fire=(id,at,title,body,data)=>{if(n>=at&&n<at+6&&!sent.ids.includes(id)){sent.ids.push(id);if(!muted)notify(title,body,id,data)}};
  if(run){const P0=PLAN.get(k),b=P0&&P0.study.find(x=>x.run);if(b&&b.pe&&n>=b.pe&&n<b.pe+6&&!sent.ids.includes('fe'+run.run)){sent.ids.push('fe'+run.run);notify('Planned block finished',`${run.title}: ${fmtDur((Date.now()-run.run)/60000)} so far. Keep going or end the timer.`,'fe'+run.run)}}
  const F=dayFixed(sod(now)),P=PLAN.get(k);
  const what=b=>b?(b.t==='class'?`${short(b.c.subject)} ${(TYPES[b.c.type]||'').toLowerCase()} at ${fmtT(b.s)}${b.c.room?', '+b.c.room:''}`:`${b.ev.title} at ${fmtT(b.s)}`):'';
  if(NP.leave)for(const b of F.B)if(b.t==='commute'&&b.dir==='to campus'){const nx=F.B.filter(x=>(x.t==='class'||x.t==='event')&&x.s>=b.e).sort((a,c)=>a.s-c.s)[0];
    fire('lv'+b.s,b.s-(+NP.lead||10),'Get ready to leave',`Leave at ${fmtT(b.s)} (${fmtDur(b.e-b.s)} commute) for ${what(nx)}.`);
    fire('go'+b.s,b.s,'Time to leave',`Head out now for ${what(nx)}.`)}
  if(NP.cls)for(const b of F.B)if(b.t==='class')fire('c'+b.s+b.c.id,b.s-5,`${short(b.c.subject)} starts in 5 min`,`${TYPES[b.c.type]||''} · ${b.c.room||''}`);
  if(NP.study&&P)for(const b of P.study){const t=b.task;if(t.run)continue;fire('s'+b.s+t.id,b.s,`Start your ${t.subject?short(t.subject)+' ':''}${t.title.toLowerCase()}`,`${fmtDur(b.e-b.s)} block until ${fmtT(b.e)}. Due: ${relDue(t.due)}.`,{task:t.id})}
  if(NP.study)for(const b of F.B)if(b.t==='ptask')fire('p'+b.s+b.task.id,b.s,`Time for: ${b.task.title}`,`${fmtDur(b.e-b.s)} until ${fmtT(b.e)}.`,{task:b.task.id});
  if(NP.wind){const w=F.B.find(b=>b.key==='winddown');if(w)fire('wd',w.s,'Time to get ready for bed',`Lights out at ${fmtT(w.e)}.`)}
  if(NP.due){const d=dueOn(k).filter(t=>!t.done);if(d.length)fire('due',Math.max(F.readyEnd,480),`${d.length} deadline${d.length>1?'s':''} today`,d.map(t=>`${fmtT(dm(t.due))} ${t.title}${t.subject?' · '+short(t.subject):''}`).join('\n'))}
  lsSet(LSNS,sent);
}
setInterval(checkNotify,30000);
if(navigator.serviceWorker)navigator.serviceWorker.addEventListener('message',e=>{if(e.data&&e.data.type==='start'&&e.data.task)startTimer(e.data.task)});
