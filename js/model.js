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
function isOff(d){const k=dkey(d);return items('brk').find(b=>b.off&&k>=b.from&&k<=b.to)}
function inBreak(d){const k=dkey(d);return items('brk').find(b=>k>=b.from&&k<=b.to)}
function inSem(d){return d>=parseD(ST.semStart)&&d<=parseD(ST.semEnd)}
function weekNo(d){return Math.round((monday(d)-monday(parseD(ST.semStart)))/864e5/7)+1}
function weekParity(d){const w=weekNo(d);return ((((w%2)+2)%2)===1)===!!ST.firstOdd?'odd':'even'}
/* Single days can follow the other parity (e.g. the university calendar says Monday odd, Thursday even in week 15). */
const dparId=d=>'dp_'+dkey(d).replace(/-/g,'');
function parity(d){const o=live(dparId(d));return o&&o.p?o.p:weekParity(d)}
function weekLabel(d){const m=monday(d),ps=new Set([0,1,2,3,4].map(i=>parity(addD(m,i))));return ps.size>1?'mixed':[...ps][0]}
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
  for(const t of items('task')){const cat=t.subject&&!isProj(t.subject)?'academic':'personal';
    out.push({id:t.id,src:'task',title:t.title||'Untitled',subject:t.subject||'',cat,due:t.dueDate?dueAt(t.dueDate,t.dueTime):null,est:+t.est||30,logged:+t.logged||0,run:+t.startedAt||0,done:!!t.done,caughtUp:!!t.caughtUp,doneAt:t.doneAt||'',pri:+t.pri||2,
      fixed:t.fixedDate&&t.fixedStart?{k:t.fixedDate,s:toMin(t.fixedStart)}:null,keys:t.subject?['st:'+t.subject+'|task','subj:'+t.subject]:['cat:personal'],note:t.note||''})}
  for(const r of items('req'))for(const i of instances(r)){const st=live(i.id)||{},mk=i.before?dkey(i.due):i.from&&i.from.k,mt=mk&&matFor(r.subject,mk);
    out.push({id:i.id,src:'inst',req:r.id,title:r.title,topic:mt?mt.title:'',subject:r.subject,cat:'academic',due:i.due,from:i.from,est:+(st.est||r.est)||60,logged:+st.logged||0,run:+st.startedAt||0,done:!!st.done,caughtUp:!!st.caughtUp,skipped:!!st.skipped,doneAt:st.doneAt||'',pri:2,fixed:null,
      keys:['req:'+r.id,'st:'+r.subject+'|'+(r.type||'other'),'subj:'+r.subject]})}
  /* Daily routines: one task per scheduled day. Anchored ones (morning / evening / set time) sit at a fixed spot;
     "any time" ones float within their day like other work. Nothing is generated on days off. */
  {const t0=sod(now),tk=dkey(t0);for(const r of items('rtn')){const days=(r.days&&r.days.length?r.days:[0,1,2,3,4,5,6]).map(Number),anc=r.anchor||'morning',sj=r.subject||'';
    for(let i=-7;i<=20;i++){const d=addD(t0,i),k=dkey(d),id='rt_'+r.id+'_'+k.replace(/-/g,''),st=live(id)||{},tm=toMin(r.time||'08:00');
      // Unplanned days (other weekdays, days off) only get an instance once you log or start the routine there.
      const planned=days.includes(dow(d))&&!(r.from&&k<r.from)&&!isOff(d);if(!planned&&!st.extra)continue;
      out.push({id,src:'inst',routine:r.id,rday:k,title:r.title,subject:sj,cat:sj&&!isProj(sj)?'academic':'personal',due:dueAt(k,anc==='time'?fmtT(Math.min(1439,tm+(+r.dur||30))):'23:59'),
        extra:!planned,from:anc==='any'||anc==='morning'?{k,end:0}:null,first:anc==='morning'&&planned,est:+(st.est||r.dur)||30,logged:+st.logged||0,run:+st.startedAt||0,done:!!st.done,skipped:!!st.skipped,doneAt:st.doneAt||'',pri:2,
        fixed:!planned||anc==='any'||anc==='morning'?null:{k,s:anc==='time'?tm:null,anchor:anc},hideDue:true,keys:['rt:'+r.id,...(sj?['subj:'+sj]:['cat:personal'])]})}}}
  for(const g of items('grade')){if(!g.date||!(+g.prep>0))continue;const id='p_'+g.id,st=live(id)||{},due=dueAt(g.date,g.time||'09:00');
    out.push({id,src:'inst',grade:g.id,title:'Prep: '+g.title,subject:g.subject,cat:'academic',due,from:null,est:+(st.est||g.prep)||120,logged:+st.logged||0,run:+st.startedAt||0,
      done:!!st.done||due<now,skipped:!!st.skipped,doneAt:st.doneAt||'',pri:3,fixed:null,hideDue:true,keys:['st:'+g.subject+'|exam','subj:'+g.subject]})}
  for(const t of out){t.pred=Math.max(5,Math.round(t.est*factor(t.keys)/5)*5);t.left=Math.max(0,t.pred-t.logged)}
  addPaceTasks(out);
  return out;
}
function dayFixed(d){
  const k=dkey(d);if(FC.has(k))return FC.get(k);
  const B=[];
  for(const c of classesOn(d))B.push({t:'class',c,s:toMin(c.start),e:toMin(c.end),campus:c.campus!==false});
  for(const ev of eventsOn(d))B.push({t:'event',ev,s:toMin(ev.start),e:Math.max(toMin(ev.end),toMin(ev.start)+15),campus:!!ev.campus});
  for(const t of TASKS)if(t.fixed&&t.fixed.k===k&&t.fixed.s!=null)B.push({t:'ptask',task:t,s:t.fixed.s,e:t.fixed.s+t.pred,campus:false,fixed:true});
  const mR=TASKS.filter(t=>t.fixed&&t.fixed.k===k&&t.fixed.anchor==='morning'),mDur=mR.reduce((a,t)=>a+t.pred,0),eR=TASKS.filter(t=>t.fixed&&t.fixed.k===k&&t.fixed.anchor==='evening');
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
  if(first<wake+mor+mDur+bf){wake=Math.max(0,first-mor-mDur-bf);early=true}
  let bed=toMin(ST.bed);if(bed<=toMin(ST.wake))bed+=1440;
  const windS=Math.min(bed-wd,1440),late=B.some(b=>b.e>windS);
  B.push({t:'routine',key:'morning',s:wake,e:wake+mor,label:'Get ready'});
  {let mt=wake+mor;for(const t of mR){B.push({t:'ptask',task:t,s:mt,e:mt+t.pred,campus:false,fixed:true,rt:true});mt+=t.pred}
   let et=windS;for(const t of[...eR].reverse()){et-=t.pred;B.push({t:'ptask',task:t,s:et,e:et+t.pred,campus:false,fixed:true,rt:true})}}
  if(windS<1440)B.push({t:'routine',key:'winddown',s:windS,e:Math.min(bed,1440),label:'Wind down'});
  const readyEnd=wake+mor+mDur+bf,isToday=k===dkey(new Date()),n=nowMin();
  /* Meals float: until you log one ("Just ate"), an uneaten meal whose planned time has passed moves to the next free slot,
     as long as its window is open. A logged meal stays where you ate it. */
  const free=(t,q)=>!B.some(b=>b.s<t+q&&b.e>t);
  const near=(lo,hi,q,p)=>{let best=null;for(let t=lo;t+q<=hi;t+=5){if(!free(t,q))continue;const sc=Math.abs(t-p);if(!best||sc<best.sc)best={t,sc}}return best&&best.t};
  const firstFree=(lo,hi,q)=>{for(let t=lo;t+q<=hi;t+=5)if(free(t,q))return t;return null};
  const meal=(key,pref,dd,label,wlo,whi)=>{
    const ate=live(ateId(k,key));
    if(ate){if(!ate.skip){const e=+ate.at;B.push({t:'meal',key,s:Math.max(0,e-(+ate.dur||dd)),e,label,eaten:true,wlo,whi})}return}
    const p=mealPref(key,pref),lo=Math.max(wlo,0),hi=Math.min(whi,windS);
    let t=near(lo,hi,dd,p),q=dd,lab=label;
    if(t==null){for(const qq of[Math.min(dd,20),10]){t=near(lo,hi,qq,p);if(t!=null){q=qq;lab='Quick '+label.toLowerCase();break}}}
    if(isToday&&n>lo&&n<hi&&(t==null||t+q<=n)){const f0=Math.ceil(n/5)*5;let ft=firstFree(f0,hi,dd),fq=dd;
      if(ft==null){ft=firstFree(f0,hi,Math.min(dd,20));fq=Math.min(dd,20)}
      B.push(ft!=null?{t:'meal',key,s:ft,e:ft+fq,label,floating:true,wlo,whi}:{t:'meal',key,s:f0,e:f0+15,label,clash:true,floating:true,wlo,whi});return}
    if(t!=null)B.push({t:'meal',key,s:t,e:t+q,label:lab,quick:q<dd,wlo,whi});else B.push({t:'meal',key,s:p,e:p+15,label,clash:true,wlo,whi})};
  meal('breakfast',fmtT(wake+mor+mDur),bf,'Breakfast',wake+mor+mDur,wake+mor+mDur+180);
  const lp=toMin(ST.lunch),dp=toMin(ST.dinner);
  meal('lunch',ST.lunch,dur('lunch',ST.lunchDur,k),'Lunch',Math.max(readyEnd,lp-90),lp+180);
  meal('dinner',ST.dinner,dur('dinner',ST.dinnerDur,k),'Dinner',Math.max(readyEnd,dp-90),dp+180);
  const sleep=[{s:0,e:wake}];if(bed<1440)sleep.push({s:bed,e:1440});
  const res={k,B,sleep,wake,readyEnd,windS,early,late,cm,gaps,off:isOff(d)};FC.set(k,res);return res;
}
/* Meals you've logged, and when you usually eat (learned, used to shift the planned time) */
const ateId=(k,key)=>'ate_'+k.replace(/-/g,'')+'_'+key;
const MEALS={breakfast:'Breakfast',lunch:'Lunch',dinner:'Dinner'};
function mealPref(key,pref){const p=toMin(pref),m=(L().mt||{})[key];return m&&m.n?Math.round((p+(m.t-p)*Math.min(1,m.n/4))/5)*5:p}
function logMeal(k,key,at,skip){const F=FC.get(k),b=F&&F.B.find(x=>x.t==='meal'&&x.key===key),d=b?b.e-b.s:dur(key,key==='breakfast'?ST.breakfast:key==='lunch'?ST.lunchDur:ST.dinnerDur,k);
  QUIET=true;put(ateId(k,key),skip?{kind:'ate',skip:true}:{kind:'ate',at,dur:d});
  if(!skip){const l=clone(L());l.mt=l.mt||{};const m=l.mt[key]||{t:at-d,n:0};m.t=m.n?Math.round(m.t*.7+(at-d)*.3):at-d;m.n++;l.mt[key]=m;l.kind='learn';put('learn',l)}
  QUIET=false;refresh()}
/* Which meal "Just ate" means right now: an uneaten one whose window is open and whose time is close */
function mealNow(){const k=dkey(new Date()),n=nowMin(),F=dayFixed(sod(new Date()));
  return F.B.filter(b=>b.t==='meal'&&!b.eaten&&n>=b.s-45&&n<=b.whi).sort((a,b)=>a.s-b.s)[0]||null}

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
  for(let i=0;i<H;i++){const d=addD(t0,i),F=dayFixed(d);days.push({d,k:F.k,free:isOff(d)?[]:freeSlots(F,i===0?Math.ceil((nowMin()+5)/5)*5:0),used:0,study:[]})}
  const end=addD(t0,H),n0=nowMin(),d0=days[0],pinned={},prev=PLAN.get(d0.k);
  const pins=[];
  for(const t of TASKS)if(t.run&&!t.done&&dkey(new Date(t.run))===d0.k){const s=dm(new Date(t.run));const pe=s+Math.min(ST.focusMax,Math.max(t.left,15));pins.push({t,s,e:Math.max(n0+5,pe),pe})}
  if(prev)for(const b of prev.study){const t=TMAP[b.task.id];if(t&&!t.done&&!t.run&&b.s<=n0+10&&b.e>n0&&!pins.some(p=>p.t.id===t.id))pins.push({t,s:b.s,e:b.e})}
  for(const p of pins){d0.study.push({t:p.t.cat==='academic'?'study':'ptask',task:p.t,s:p.s,e:p.e,pe:p.pe,run:!!p.t.run});pinned[p.t.id]=(pinned[p.t.id]||0)+(p.e-Math.max(p.s,n0));if(p.t.cat==='academic')d0.used+=p.e-p.s;
    const be=p.e+ST.breakMin,nf=[];for(const x of d0.free){if(be<=x.s||p.s>=x.e){nf.push(x);continue}if(p.s>x.s)nf.push({s:x.s,e:p.s});if(be<x.e)nf.push({s:be,e:x.e})}d0.free=nf.filter(x=>x.e-x.s>=20)}
  const open=TASKS.filter(t=>!t.done&&!t.fixed&&!t.extra&&t.left>=5&&!(t.routine&&t.rday<d0.k)).map(t=>({t,eff:!t.due?end:t.due<now?addD(t0,2):t.due})).map(x=>({...x,key:x.t.first?+parseD(x.t.rday):+x.eff})).sort((a,b)=>a.key-b.key||b.t.pri-a.t.pri);
  // "First thing" routines sort to the very start of their own day, so they take that day's first free slot and float on from there.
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
  ST={...DEF,...(live('settings')||{})};FC.clear();OC.clear();PROJS=new Set(items('proj').map(p=>p.name));WSC=null;RWC=null;migrateWork();
  TASKS=collect();TMAP={};DUE={};
  for(const t of TASKS){TMAP[t.id]=t;if(t.due&&!t.hideDue){const k=dkey(t.due);(DUE[k]=DUE[k]||[]).push(t)}}
  for(const g of items('grade')){if(!g.date)continue;const due=dueAt(g.date,g.time||'09:00'),k=g.date;
    (DUE[k]=DUE[k]||[]).push({id:'g:'+g.id,test:true,title:(GTYPES[g.type]||'Test')+': '+g.title,subject:g.subject,due,done:g.score!==''&&g.score!=null})}
  for(const k in DUE)DUE[k].sort((a,b)=>a.due-b.due);
  allocate();applyTheme();render();geoStart();
  clearTimeout(refresh.rw);refresh.rw=setTimeout(()=>{try{rwCheck()}catch(e){console.warn(e)}},600);
}
const dueOn=k=>(DUE[k]||[]).filter(t=>!t.skipped);
