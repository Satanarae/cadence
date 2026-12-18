/* Cadence · model.js · Learning (time estimates) and the calendar model + scheduler. Plain local math, no AI. */
'use strict';
/* ============ learning: adapts estimates from what really happened (local math, no AI) ============ */
function factor(keys){const f=L().f||{};for(const k of keys){const e=f[k];if(e&&e.n>0)return 1+(e.f-1)*Math.min(1,e.n/3)}return 1}
function keyLabel(k){const m={commute:'Commute',morning:'Getting ready',breakfast:'Breakfast',lunch:'Lunch',dinner:'Dinner',winddown:'Wind-down',all:'All tasks','cat:academic':'Coursework','cat:personal':'Personal tasks'};
  if(m[k])return m[k];if(k.startsWith('subj:'))return k.slice(5)+' (all work)';
  if(k.startsWith('st:')){const[sj,ty]=k.slice(3).split('|');return (ty==='task'?'Own deadlines':ty==='exam'?'Test prep':RTYPES[ty]||ty)+' · '+sj}if(k.startsWith('type:'))return (RTYPES[k.slice(5)]||k.slice(5))+'s (all subjects)';
  if(k.startsWith('req:')){const r=live(k.slice(4));return r?r.title+' · '+r.subject:'Removed requirement'}return k}
function observe(keys,planned,actual,label){
  if(!(planned>0)||!(actual>0))return;
  const r=Math.max(.2,Math.min(4,actual/planned)),l=clone(L());l.f=l.f||{};let spot=null;
  for(const k of keys){const e=l.f[k]||{f:1,n:0};e.f=e.n===0?+r.toFixed(3):+(e.f*.6+r*.4).toFixed(3);e.n++;l.f[k]=e;if(e.n===3&&Math.abs(e.f-1)>=.15&&!spot)spot=k}
  const sj=(keys.find(k=>k.startsWith('subj:'))||'').slice(5);
  l.log=[{k:keys[0],s:sj,p:Math.round(planned),a:Math.round(actual),d:dkey(new Date()),l:label||''},...(l.log||[])].slice(0,250);
  l.kind='learn';put('learn',l);
  if(spot){const e=l.f[spot];toast(keyLabel(spot)+' consistently takes about '+Math.round(e.f*100)+'% of what was planned. Future plans now use that.')}
}

/* Habits: when you actually work on a requirement (timer or logged session), remember the weekday and time of day.
   After a few sessions with a clear pattern, offer to make it a preference. */
const TOD=m=>m<720?0:m<1020?1:2,TODN=['morning','afternoon','evening'];
function noteHabit(t,at){if(!t||!t.req)return;const r=live(t.req);if(!r)return;const d=at||new Date(),l=clone(L());l.pref=l.pref||{};
  const h=l.pref['req:'+t.req]||{d:[0,0,0,0,0,0,0],t:[0,0,0],n:0};h.d[dow(d)]++;h.t[TOD(dm(d))]++;h.n++;l.pref['req:'+t.req]=h;l.kind='learn';put('learn',l);
  if(h.n>=4&&!(r.prefDays&&r.prefDays.length)&&!r.prefAsked){const top=h.d.indexOf(Math.max(...h.d));
    if(h.d[top]/h.n>=.6){const tt=h.t.indexOf(Math.max(...h.t)),tsure=h.t[tt]/h.n>=.6;
      toast(`You usually do ${r.title} (${short(r.subject)}) on ${DAYL[top]}s${tsure?' in the '+TODN[tt]:''}. Plan it then from now on?`,{label:'Yes, prefer '+DAYS[top],fn:()=>put(t.req,{...live(t.req),prefDays:[top],prefTime:tsure?TODN[tt]:(r.prefTime||'any'),prefAsked:true})});
      put(t.req,{...r,prefAsked:true})}}}

/* ============ calendar model ============ */
function inBreak(d){const k=dkey(d);return items('brk').find(b=>k>=b.from&&k<=b.to)}
function inSem(d){return d>=parseD(ST.semStart)&&d<=parseD(ST.semEnd)}
function weekNo(d){return Math.round((monday(d)-monday(parseD(ST.semStart)))/864e5/7)+1}
function parity(d){const w=weekNo(d);return ((((w%2)+2)%2)===1)===!!ST.firstOdd?'odd':'even'}
const xid=(id,k)=>'x_'+id+'_'+k.replace(/-/g,'');
function classesOn(d,all){const k=dkey(d),ck=k+(all?'a':'');if(OC.has(ck))return OC.get(ck);
  let r=[];if(inSem(d)&&!inBreak(d)){const w=dow(d),p=parity(d);r=items('class').filter(c=>+c.day===w&&(c.parity==='all'||c.parity===p)&&(all||!live(xid(c.id,k))))}
  r.sort((a,b)=>toMin(a.start)-toMin(b.start));OC.set(ck,r);return r}
function eventsOn(d){const k=dkey(d);return items('event').filter(e=>(e.repeat?(dow(parseD(e.date))===dow(d)&&k>=e.date&&(!e.until||k<=e.until)):e.date===k)&&!live(xid(e.id,k)))}
function dur(key,base,k){const o=live('o_'+k.replace(/-/g,'')+'_'+key);if(o)return +o.min;return Math.max(5,Math.round(base*factor([key])/5)*5)}
function instances(r){
  const t0=sod(new Date()),created=r.created?parseD(r.created):addD(t0,-7),out=[];
  const idd=d=>'i_'+r.id+'_'+dkey(d).replace(/-/g,'');
  if(r.rec==='once'){if(r.date)out.push({id:'i_'+r.id+'_once',due:dueAt(r.date,r.dueTime),from:null});return out}
  let d=addD(t0,-21);if(created>d)d=sod(created);
  for(;d<=addD(t0,42);d=addD(d,1)){
    if(r.rec==='weekly'){if(dow(d)===+r.weekday&&inSem(d))out.push({id:idd(d),due:dueAt(dkey(d),r.dueTime),from:null});continue}
    if(r.rec==='before'){const c=classesOn(d).find(c=>c.subject===r.subject&&(!r.classType||r.classType==='any'||c.type===r.classType));if(!c)continue;
      const lead=Math.max(1,+r.dueDays||7);let from=null;
      for(let j=1;j<=lead;j++){const pd=addD(d,-j),c2=classesOn(pd).find(x=>x.subject===c.subject&&x.type===c.type);if(c2){from={k:dkey(pd),end:toMin(c2.end)};break}}
      out.push({id:idd(d),due:dueAt(dkey(d),c.start),from:from||{k:dkey(addD(d,-lead)),end:0},before:true});continue}
    const c=classesOn(d).find(c=>c.subject===r.subject&&(!r.classType||r.classType==='any'||c.type===r.classType));if(!c)continue;
    let due=null;
    if(r.dueMode!=='days')for(let j=1;j<=28;j++){const n=addD(d,j),c2=classesOn(n).find(x=>x.subject===c.subject&&x.type===c.type);if(c2){due=dueAt(dkey(n),c2.start);break}}
    if(!due)due=dueAt(dkey(addD(d,+r.dueDays||7)),r.dueTime);
    out.push({id:idd(d),due,from:{k:dkey(d),end:toMin(c.end)}});
  }
  const cs=r.createdTs?new Date(+r.createdTs):sod(created);return out.filter(i=>i.due>=cs);
}
function collect(){
  const out=[],now=new Date();MATD={};
  for(const m of items('mat'))if(m.date)MATD[m.subject+'|'+m.date]=m;
  const matFor=(sj,k)=>MATD[sj+'|'+k];
  for(const t of items('task')){const cat=t.subject?'academic':'personal';
    out.push({id:t.id,src:'task',title:t.title||'Untitled',subject:t.subject||'',cat,due:t.dueDate?dueAt(t.dueDate,t.dueTime):null,est:+t.est||30,logged:+t.logged||0,run:+t.startedAt||0,done:!!t.done,doneAt:t.doneAt||'',pri:+t.pri||2,
      fixed:t.fixedDate&&t.fixedStart?{k:t.fixedDate,s:toMin(t.fixedStart)}:null,keys:t.subject?['st:'+t.subject+'|task','subj:'+t.subject]:['cat:personal'],note:t.note||''})}
  for(const r of items('req'))for(const i of instances(r)){const st=live(i.id)||{},mk=i.before?dkey(i.due):i.from&&i.from.k,mt=mk&&matFor(r.subject,mk);
    out.push({id:i.id,src:'inst',req:r.id,title:r.title,topic:mt?mt.title:'',subject:r.subject,cat:'academic',due:i.due,from:i.from,est:+(st.est||r.est)||60,logged:+st.logged||0,run:+st.startedAt||0,done:!!st.done,skipped:!!st.skipped,doneAt:st.doneAt||'',pri:2,fixed:null,
      keys:['req:'+r.id,'st:'+r.subject+'|'+(r.type||'other'),'subj:'+r.subject]})}
  for(const g of items('grade')){if(!g.date||!(+g.prep>0))continue;const id='p_'+g.id,st=live(id)||{},due=dueAt(g.date,g.time||'09:00');
    out.push({id,src:'inst',grade:g.id,title:'Prep: '+g.title,subject:g.subject,cat:'academic',due,from:null,est:+(st.est||g.prep)||120,logged:+st.logged||0,run:+st.startedAt||0,
      done:!!st.done||due<now,skipped:!!st.skipped,doneAt:st.doneAt||'',pri:3,fixed:null,hideDue:true,keys:['st:'+g.subject+'|exam','subj:'+g.subject]})}
  for(const t of out){t.pred=Math.max(5,Math.round(t.est*factor(t.keys)/5)*5);t.left=Math.max(0,t.pred-t.logged)}
  return out;
}
function dayFixed(d){
  const k=dkey(d);if(FC.has(k))return FC.get(k);
  const B=[];
  for(const c of classesOn(d))B.push({t:'class',c,s:toMin(c.start),e:toMin(c.end),campus:c.campus!==false});
  for(const ev of eventsOn(d))B.push({t:'event',ev,s:toMin(ev.start),e:Math.max(toMin(ev.end),toMin(ev.start)+15),campus:!!ev.campus});
  for(const t of TASKS)if(t.fixed&&t.fixed.k===k)B.push({t:'ptask',task:t,s:t.fixed.s,e:t.fixed.s+t.pred,campus:false,fixed:true});
  const camp=B.filter(b=>b.campus).sort((a,b)=>a.s-b.s),cm=dur('commute',ST.commute,k),gaps=[];
  if(camp.length){
    B.push({t:'commute',key:'commute',s:camp[0].s-cm,e:camp[0].s,dir:'to campus'});let end=camp[0].e;
    for(let i=1;i<camp.length;i++){const g=camp[i].s-end;
      if(g>=2*cm+20){const go=homeGo(k,d,end,g,cm);gaps.push({s:end,e:camp[i].s,go,cm});
        if(go)B.push({t:'commute',key:'commute',s:end,e:end+cm,dir:'home',gap:end},{t:'commute',key:'commute',s:camp[i].s-cm,e:camp[i].s,dir:'to campus',gap:end})}
      end=Math.max(end,camp[i].e)}
    B.push({t:'commute',key:'commute',s:end,e:end+cm,dir:'home'});
  }
  const mor=dur('morning',ST.morning,k),bf=dur('breakfast',ST.breakfast,k),wd=dur('winddown',ST.windDown,k);
  let wake=toMin(ST.wake),early=false;const first=Math.min(Infinity,...B.map(b=>b.s));
  if(first<wake+mor+bf){wake=Math.max(0,first-mor-bf);early=true}
  let bed=toMin(ST.bed);if(bed<=toMin(ST.wake))bed+=1440;
  const windS=Math.min(bed-wd,1440),late=B.some(b=>b.e>windS);
  B.push({t:'routine',key:'morning',s:wake,e:wake+mor,label:'Get ready'},{t:'meal',key:'breakfast',s:wake+mor,e:wake+mor+bf,label:'Breakfast'});
  if(windS<1440)B.push({t:'routine',key:'winddown',s:windS,e:Math.min(bed,1440),label:'Wind down'});
  const readyEnd=wake+mor+bf;
  const meal=(key,pref,dd,label)=>{const p=toMin(pref),lo=Math.max(readyEnd,p-90),hi=Math.min(windS,p+180);let best=null;
    for(let t=lo;t+dd<=hi;t+=5){if(B.some(b=>b.s<t+dd&&b.e>t))continue;const sc=Math.abs(t-p);if(!best||sc<best.sc)best={t,sc}}
    if(best){B.push({t:'meal',key,s:best.t,e:best.t+dd,label});return}
    for(const q of [Math.min(dd,20),10]){for(let t=lo;t+q<=hi;t+=5){if(B.some(b=>b.s<t+q&&b.e>t))continue;const sc=Math.abs(t-p);if(!best||sc<best.sc)best={t,sc}}if(best){B.push({t:'meal',key,s:best.t,e:best.t+q,label:'Quick '+label.toLowerCase(),quick:true});return}}
    B.push({t:'meal',key,s:p,e:p+15,label,clash:true})};
  meal('lunch',ST.lunch,dur('lunch',ST.lunchDur,k),'Lunch');meal('dinner',ST.dinner,dur('dinner',ST.dinnerDur,k),'Dinner');
  const sleep=[{s:0,e:wake}];if(bed<1440)sleep.push({s:bed,e:1440});
  const res={k,B,sleep,wake,readyEnd,windS,early,late,cm,gaps};FC.set(k,res);return res;
}
/* Going home between classes: a choice for this date beats a weekly rule, which beats the automatic threshold in Settings. */
const gk=(k,s)=>'hd_'+k.replace(/-/g,'')+'_'+s,gw=(d,s)=>'hw_'+dow(d)+'_'+s;
function homeGo(k,d,s,g,cm){const a=live(gk(k,s));if(a)return!!a.go;const w=live(gw(d,s));if(w)return!!w.go;const t=+ST.homeAuto;return t>0&&g-2*cm>=t}
function freeSlots(F,from){
  let sl=[{s:Math.max(F.readyEnd,from),e:F.windS}];
  for(const b of F.B){const pd=(b.t==='class'||b.t==='event')?5:0,bs=b.s-pd,be=b.e+pd,n=[];
    for(const x of sl){if(be<=x.s||bs>=x.e){n.push(x);continue}if(bs>x.s)n.push({s:x.s,e:bs});if(be<x.e)n.push({s:be,e:x.e})}sl=n}
  return sl.filter(x=>x.e-x.s>=20);
}
function allocate(){
  const now=new Date(),t0=sod(now),H=21,days=[];
  for(let i=0;i<H;i++){const d=addD(t0,i),F=dayFixed(d);days.push({d,k:F.k,free:freeSlots(F,i===0?Math.ceil((nowMin()+5)/5)*5:0),used:0,study:[]})}
  const end=addD(t0,H),n0=nowMin(),d0=days[0],pinned={},prev=PLAN.get(d0.k);
  const pins=[];
  for(const t of TASKS)if(t.run&&!t.done&&dkey(new Date(t.run))===d0.k){const s=dm(new Date(t.run));const pe=s+Math.min(ST.focusMax,Math.max(t.left,15));pins.push({t,s,e:Math.max(n0+5,pe),pe})}
  if(prev)for(const b of prev.study){const t=TMAP[b.task.id];if(t&&!t.done&&!t.run&&b.s<=n0+10&&b.e>n0&&!pins.some(p=>p.t.id===t.id))pins.push({t,s:b.s,e:b.e})}
  for(const p of pins){d0.study.push({t:p.t.cat==='academic'?'study':'ptask',task:p.t,s:p.s,e:p.e,pe:p.pe,run:!!p.t.run});pinned[p.t.id]=(pinned[p.t.id]||0)+(p.e-Math.max(p.s,n0));if(p.t.cat==='academic')d0.used+=p.e-p.s;
    const be=p.e+ST.breakMin,nf=[];for(const x of d0.free){if(be<=x.s||p.s>=x.e){nf.push(x);continue}if(p.s>x.s)nf.push({s:x.s,e:p.s});if(be<x.e)nf.push({s:be,e:x.e})}d0.free=nf.filter(x=>x.e-x.s>=20)}
  const open=TASKS.filter(t=>!t.done&&!t.fixed&&t.left>=5).map(t=>({t,eff:!t.due?end:t.due<now?addD(t0,2):t.due})).sort((a,b)=>a.eff-b.eff||b.t.pri-a.t.pri);
  const WIN={morning:[0,720],afternoon:[720,1020],evening:[1020,1440]};
  for(const x of open){const t=x.t;let rem=Math.max(0,Math.ceil(t.left/5)*5-(pinned[t.id]||0));const effK=dkey(x.eff),effD=sod(x.eff);
    const rq=t.req?live(t.req):null,pd=rq&&rq.prefDays&&rq.prefDays.length?new Set(rq.prefDays.map(Number)):null,strict=!!(pd&&rq.prefStrict),win=rq&&WIN[rq.prefTime];
    const order=pd?[...days.filter(y=>pd.has(dow(y.d))),...(strict||x.eff>=end?[]:days.filter(y=>!pd.has(dow(y.d))))]:days;
    const fill=(day,wl,wh)=>{const lim=Math.min(effK===day.k?dm(x.eff):1440,wh),lo=Math.max(t.from&&day.k===t.from.k?t.from.end+15:0,wl);
      for(const sl of day.free){while(rem>=5){const s0=Math.max(sl.s,lo),e0=Math.min(sl.e,lim);let len=Math.min(rem,ST.focusMax,e0-s0);
        if(t.cat==='academic')len=Math.min(len,ST.dailyCap-day.used);len=len>=rem?rem:Math.floor(len/5)*5;if(len<Math.min(25,rem))break;
        if(s0>sl.s)day.free.push({s:sl.s,e:s0});
        day.study.push({t:t.cat==='academic'?'study':'ptask',task:t,s:s0,e:s0+len});sl.s=s0+len+ST.breakMin;rem-=len;if(t.cat==='academic')day.used+=len}}
      day.free=day.free.filter(z=>z.e-z.s>=20).sort((a,b)=>a.s-b.s)};
    for(const day of order){if(rem<5)break;if(day.d>effD)continue;if(t.from&&day.k<t.from.k)continue;
      if(win){fill(day,win[0],win[1]);if(rem>=5&&!strict)fill(day,0,1440)}else fill(day,0,1440)}
    // A preferred day that's still ahead (past this 3-week window) is better than falling back early.
    if(pd&&rem>=5&&!strict&&x.eff<end)for(const day of days){if(rem<5)break;if(day.d>effD)break;if(t.from&&day.k<t.from.k)continue;fill(day,0,1440)}
    t.short=rem>=5&&x.eff<end?rem:0;t.sched=Math.ceil(t.left/5)*5-rem;
  }
  PLAN=new Map(days.map(x=>[x.k,x]));
}
function refresh(){
  ST={...DEF,...(live('settings')||{})};FC.clear();OC.clear();
  TASKS=collect();TMAP={};DUE={};
  for(const t of TASKS){TMAP[t.id]=t;if(t.due&&!t.hideDue){const k=dkey(t.due);(DUE[k]=DUE[k]||[]).push(t)}}
  for(const g of items('grade')){if(!g.date)continue;const due=dueAt(g.date,g.time||'09:00'),k=g.date;
    (DUE[k]=DUE[k]||[]).push({id:'g:'+g.id,test:true,title:(GTYPES[g.type]||'Test')+': '+g.title,subject:g.subject,due,done:g.score!==''&&g.score!=null})}
  for(const k in DUE)DUE[k].sort((a,b)=>a.due-b.due);
  allocate();applyTheme();render();geoStart();snapPlans();
}
const dueOn=k=>(DUE[k]||[]).filter(t=>!t.skipped);
