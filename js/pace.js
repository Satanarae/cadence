/* Cadence · pace.js · "Caught up to date" and steady weekly pace per subject.
   Total time put into a subject since the semester began ÷ semester weeks so far (breaks and days off excluded)
   = the mean weekly time that would have got you to the same place without cramming.
   That pace is then planned every week: the subject's own requirement work counts towards it, and whatever is
   left becomes a "Keep up with …" session. All local math. */
'use strict';
const paceId=s=>'pace_'+slug(s);
const paceOf=s=>live(paceId(s));

/* Everything logged on a subject, from every kind of task, plus catch-up time you entered by hand. */
function subjInvest(s){
  const reqS={},gS={},rS={},sl=slug(s);items('req').forEach(r=>reqS[r.id]=r.subject);items('grade').forEach(g=>gS[g.id]=g.subject);items('rtn').forEach(r=>rS[r.id]=r.subject);
  let m=0;
  for(const[id,v]of Object.entries(S.items)){if(!v||v.del)continue;let sj=null;
    if(v.kind==='task')sj=v.subject;
    else if(v.kind==='inst'){if(id.startsWith('i_'))sj=reqS[id.split('_')[1]];else if(id.startsWith('p_'))sj=gS[id.slice(2)];else if(id.startsWith('rt_'))sj=rS[id.split('_')[1]];else if(id.startsWith('wk_')&&id.slice(3,id.lastIndexOf('_'))===sl)sj=s}
    if(sj===s)m+=+v.logged||0}
  for(const c of items('catchup'))if(c.subject===s)m+=+c.extra||0;
  return m}
/* Semester weeks so far, not counting breaks or days off */
function semWeeks(){const st=parseD(ST.semStart),t0=sod(new Date());let n=0;for(let d=st;d<=t0;d=addD(d,1))if(!inBreak(d))n++;return Math.max(1,n/7)}
const doneThisWeek=s=>{const m0=monday(new Date());let m=0;for(let i=0;i<7;i++)for(const x of wsDay(dkey(addD(m0,i))))if(x.j===s)m+=x.b-x.a;return m};

/* Weekly "Keep up" sessions for subjects with a pace (called at the end of collect) */
function addPaceTasks(out){
  const now=new Date(),t0=sod(now),m0=monday(now);
  for(const pc of items('pace')){if(!pc.on||!(+pc.weekly>0))continue;const s=pc.subject,sl=slug(s);
    for(let w=0;w<4;w++){const ms=addD(m0,7*w),me=addD(ms,6),k0=dkey(ms),k1=dkey(me);if(pc.since&&k1<pc.since)continue;
      const id='wk_'+sl+'_'+k0.replace(/-/g,''),st=live(id)||{};
      const other=out.filter(t=>t.subject===s&&!t.pace&&!t.skipped&&t.due&&dkey(t.due)>=k0&&dkey(t.due)<=k1).reduce((a,t)=>a+(t.done?t.logged:Math.max(t.pred,t.logged)),0);
      const extraDone=w===0?Math.max(0,doneThisWeek(s)-out.filter(t=>t.subject===s&&!t.pace&&t.due&&dkey(t.due)>=k0&&dkey(t.due)<=k1).reduce((a,t)=>a+t.logged,0)-(+st.logged||0)):0;
      const est=Math.round((+pc.weekly-other-extraDone)/5)*5;if(est<15&&!st.logged)continue;
      const t={id,src:'inst',pace:true,title:'Keep up with '+s,subject:s,cat:isProj(s)?'personal':'academic',due:dueAt(k1,'21:00'),from:{k:dkey(ms<t0?t0:ms),end:0},
        est:Math.max(15,est),logged:+st.logged||0,run:+st.startedAt||0,done:!!st.done,skipped:!!st.skipped,doneAt:st.doneAt||'',pri:1,fixed:null,hideDue:true,keys:['pace:'+s,'subj:'+s]};
      t.pred=t.est;t.left=Math.max(0,t.pred-t.logged);out.push(t)}}
}

/* ---------- subject page card ---------- */
function paceCard(s){
  const inv=subjInvest(s),wk=semWeeks(),mean=inv/wk,pc=paceOf(s),dw=doneThisWeek(s);
  return`<div class="card"><div class="ph"><div><h2>Pace</h2><p class="small muted" style="margin:2px 0 0">${fmtDur(inv)} put in since ${esc(ST.semStart)} over ${wk.toFixed(1)} teaching weeks: <b style="color:var(--ink)">${fmtDur(mean)} a week</b> on average.</p></div>
    <button class="btn sm p" data-act="catchup" data-s="${esc(s)}">Caught up to date</button></div>
  ${pc&&pc.on?`<div class="kpis" style="margin-top:12px"><div class="kpi"><span class="small muted">Planned pace</span><b>${fmtDur(pc.weekly)}</b><span class="small dimt">a week, since ${esc(pc.since)}</span></div>
    <div class="kpi"><span class="small muted">This week</span><b>${fmtDur(dw)}</b><span class="small dimt">${dw>=pc.weekly?'on pace':fmtDur(pc.weekly-dw)+' to go'}</span></div></div>
    <div class="bar" style="margin-top:10px"><i style="width:${Math.min(100,100*dw/Math.max(1,pc.weekly))}%"></i></div>
    <div class="acts" style="justify-content:flex-start"><button class="btn sm" data-act="catchup" data-s="${esc(s)}">Recalculate</button><button class="btn sm g" data-act="pacestop" data-s="${esc(s)}">Stop planning this pace</button></div>`
  :`<p class="small dimt">After catching up on a subject you'd neglected, tap the button: Cadence works out the steady weekly time that would have got you here, and plans it from now on.</p>`}</div>`}

/* ---------- catch-up dialog ---------- */
let CU=null;
function catchupModal(s){
  const inv=subjInvest(s),wk=semWeeks(),rec=minsBy(s,7),overdue=TASKS.filter(t=>t.subject===s&&!t.done&&!t.skipped&&t.due&&t.due<new Date());
  CU={s,inv,wk,rec};
  openModal(`<h2>Caught up: ${esc(s)}</h2><p class="small muted">Your time on this subject since the semester started is spread back over every teaching week, giving the steady pace that would have got you here.</p>
  <div class="fg"><label class="f">Time spent catching up (hours)<input id="cuH" type="number" min="0" step="0.5" value="${Math.round(rec/30)/2}"></label>
  <label class="f">Weekly pace from now on (minutes)<input id="cuW" type="number" min="0" step="5"></label></div>
  <p class="small dimt">Suggested from what you tracked on ${esc(s)} in the last 7 days (${fmtDur(rec)}). Add anything you did without a timer.</p>
  <div class="cuo" id="cuOut"></div>
  ${overdue.length?`<label class="chk" style="grid-template-columns:auto 1fr"><input type="checkbox" id="cuD" checked><span>Mark the ${overdue.length} overdue item${overdue.length>1?'s':''} as caught up <span class="small muted">(${overdue.slice(0,3).map(t=>esc(t.title)).join(', ')}${overdue.length>3?'…':''})</span></span></label>`:''}
  <label class="chk" style="grid-template-columns:auto 1fr"><input type="checkbox" id="cuP" checked><span>Plan this pace every week from now on</span></label>
  <div class="acts"><button class="btn" data-act="close">Cancel</button><button class="btn p" data-act="savecatchup" data-s="${esc(s)}">Save</button></div>`);
  cuCalc(true);MSNAP=formSnap()}
function cuCalc(setW){if(!CU)return;const h=Math.max(0,+val('cuH')||0)*60,extra=Math.max(0,h-CU.rec),total=CU.inv+extra,mean=total/CU.wk;
  if(setW){const w=$('#cuW');if(w)w.value=Math.ceil(mean/5)*5}
  const o=$('#cuOut');if(o)o.innerHTML=`<div class="kpis"><div class="kpi"><span class="small muted">Total put in</span><b>${fmtDur(total)}</b><span class="small dimt">${fmtDur(CU.inv)} logged${extra?` + ${fmtDur(extra)} untracked`:''}</span></div>
    <div class="kpi"><span class="small muted">Steady pace needed</span><b>${fmtDur(mean)}</b><span class="small dimt">a week over ${CU.wk.toFixed(1)} teaching weeks</span></div></div>`;
  CU.extra=extra;CU.mean=mean}
Object.assign(ACT,{
  catchup:b=>catchupModal(b.dataset.s),
  savecatchup:b=>{const s=b.dataset.s;cuCalc(false);const weekly=Math.round(Math.max(0,val('cuW')===''?Math.ceil(CU.mean/5)*5:+val('cuW'))/5)*5,plan=chk('cuP'),mark=chk('cuD'),today=dkey(new Date());
    const od=mark?TASKS.filter(t=>t.subject===s&&!t.done&&!t.skipped&&t.due&&t.due<new Date()):[];
    MSNAP=null;closeModal();
    batch(()=>{put('cu'+uid(),{kind:'catchup',subject:s,date:today,entered:Math.round((+val('cuH')||0)*60)||Math.round(CU.rec+CU.extra),recorded:CU.rec,extra:Math.round(CU.extra)});
      for(const t of od)setTask(t.id,{done:true,doneAt:today,caughtUp:true});
      put(paceId(s),{kind:'pace',subject:s,weekly,on:plan,since:today,mean:Math.round(CU.mean)})});
    toast(`${s}: steady pace is ${fmtDur(CU.mean)} a week.${plan?` Planning ${fmtDur(weekly)} a week from now on.`:''}`)},
  pacestop:b=>{const p=paceOf(b.dataset.s);if(p)put(paceId(b.dataset.s),{...p,on:false})},
});
document.addEventListener('input',e=>{if(e.target.id==='cuH')cuCalc(true)});
