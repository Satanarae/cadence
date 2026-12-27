/* Cadence · actions.js · Click/change handlers, timers and routing. */
'use strict';
/* ============ actions ============ */
function setTask(id,patch){const t=TMAP[id];if(!t)return;
  if(t.src==='task')put(id,{...live(id),...patch});else put(id,{kind:'inst',...(live(id)||{}),...patch})}
function navTo(tab){location.hash=tab}
/* Polish public holidays (14 a year; 24 Dec since 2025). Easter by the Gregorian computus; movable feasts follow it. */
function easter(y){const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),da=((h+l-7*m+114)%31)+1;return new Date(y,mo-1,da)}
function plHolidays(y){const E=easter(y),f=(m,d)=>`${y}-${pad(m)}-${pad(d)}`;
  return[[f(1,1),'New Year'],[f(1,6),'Epiphany'],[dkey(E),'Easter Sunday'],[dkey(addD(E,1)),'Easter Monday'],[f(5,1),'Labour Day'],[f(5,3),'Constitution Day'],[dkey(addD(E,49)),'Pentecost'],[dkey(addD(E,60)),'Corpus Christi'],[f(8,15),'Assumption Day'],[f(11,1),'All Saints'],[f(11,11),'Independence Day'],[f(12,24),'Christmas Eve'],[f(12,25),'Christmas Day'],[f(12,26),'Second Day of Christmas']]}
function startTimer(id,close){const t=TMAP[id];if(!t||t.done)return;if(close)closeModal();if(typeof PM!=='undefined'&&PM&&pomoSwitch(id))return;QUIET=true;for(const o of TASKS)if(o.run&&o.id!==id)endTimer(o.id,true);setTask(id,{startedAt:Date.now()});QUIET=false;refresh();toast('Timer started: '+t.title+'.')}
function endTimer(id,silent){const t=TMAP[id];if(!t||!t.run)return;const m=Math.max(0,Math.round((Date.now()-t.run)/60000));QUIET=true;setTask(id,{startedAt:0,logged:t.logged+(m>=1?m:0)});if(m>=1)recordWork(t,t.run,Date.now(),'timer');if(m>=10)noteHabit(t,new Date(t.run));QUIET=false;refresh();
  if(!silent)toast(m>=1?'Logged '+fmtDur(m)+' on '+t.title+'. Finished it?':'Timer stopped (under a minute, not logged).',m>=1?{label:'Mark done',fn:()=>doneModal(id)}:null)}
setInterval(()=>{document.querySelectorAll('[data-run]').forEach(e=>e.textContent=fmtDur((Date.now()-+e.dataset.run)/60000))},15000);
const ACT={
  close:()=>closeModal(),
  discard:()=>closeModal(),
  prev:()=>{const v=UI.view,a=UI.anchor;UI.anchor=v==='month'?new Date(a.getFullYear(),a.getMonth()-1,1):addD(a,v==='week'?-7:-1);render()},
  next:()=>{const v=UI.view,a=UI.anchor;UI.anchor=v==='month'?new Date(a.getFullYear(),a.getMonth()+1,1):addD(a,v==='week'?7:1);render()},
  today:()=>{UI.anchor=sod(new Date());render()},
  view:b=>{UI.view=b.dataset.v;render()},
  goday:b=>{UI.anchor=parseD(b.dataset.k);UI.view='day';if(UI.tab!=='calendar')navTo('calendar');else render()},
  filter:b=>{UI.filter=b.dataset.f;render()},
  tfilter:b=>{UI.tfilter=b.dataset.f;render()},
  tsort:b=>{lsSet('cadence.tsort',b.dataset.s);render()},
  newtask:b=>taskModal(null,b.dataset.s),
  task:b=>taskModal(b.dataset.id),
  blk:b=>blockModal(b.dataset.k,+b.dataset.i),
  setv:b=>{const el=document.getElementById(b.dataset.t);if(el)el.value=b.dataset.v;b.parentNode.querySelectorAll('.chip').forEach(c=>c.classList.toggle('on',c===b))},
  log:b=>{const t=TMAP[b.dataset.id];if(!t)return;const m=+b.dataset.m;QUIET=true;setTask(t.id,{logged:t.logged+m});noteHabit(t);
    if(b.dataset.k){const d0=parseD(b.dataset.k);recordWork(t,+d0+(+b.dataset.s)*60000,+d0+(+b.dataset.s+m)*60000,'log')}else recordWork(t,Date.now()-m*60000,Date.now(),'log');QUIET=false;refresh();toast('Logged '+fmtDur(m)+' on '+t.title+'.');if(b.dataset.close)closeModal()},
  done:b=>doneModal(b.dataset.id),
  tstart:b=>startTimer(b.dataset.id,b.dataset.close),
  tend:b=>{endTimer(b.dataset.id);if(b.dataset.close)closeModal()},
  confirmdone:b=>{const t=TMAP[b.dataset.id];if(!t)return;const v=Math.max(0,+val('dV')||0);closeModal();QUIET=true;const now=Date.now(),rm=t.run?Math.max(0,Math.round((now-t.run)/60000)):0;if(t.run&&rm>=1)recordWork(t,t.run,now,'timer');const extra=v-t.logged-rm;if(extra>=5)recordWork(t,now-extra*60000,now,'done');setTask(t.id,{done:true,skipped:false,doneAt:dkey(new Date()),logged:v,startedAt:0});if(v>0)observe(t.keys,t.est,v,t.title);QUIET=false;refresh()},
  reopen:b=>setTask(b.dataset.id,{done:false,skipped:false,doneAt:''}),
  skip:b=>{setTask(b.dataset.id,{done:true,skipped:true,doneAt:dkey(new Date())});closeModal();toast('Skipped. It won\'t be scheduled.')},
  saveinst:b=>{const t=TMAP[b.dataset.id];setTask(t.id,{est:Math.max(5,+val('mEst')||t.est),logged:Math.max(0,+val('mLog')||0)});closeModal()},
  savetask:b=>{const title=val('mT');if(!title){$('#mT').focus();return}
    const id=b.dataset.id||'t'+uid(),old=live(id)||{};
    put(id,{...old,kind:'task',title,subject:val('mS'),pri:+val('mP')||2,dueDate:val('mD'),dueTime:val('mDt')||'23:59',est:Math.max(5,+val('mE')||60),logged:Math.max(0,+val('mL')||0),fixedDate:val('mFs')?val('mFd'):'',fixedStart:val('mFd')?val('mFs'):'',done:!!old.done,doneAt:old.doneAt||''});closeModal()},
  deltask:b=>{del(b.dataset.id);closeModal()},
  addclass:()=>classModal(),editclass:b=>classModal(b.dataset.id),
  saveclass:b=>{const s=val('cS');if(!s){$('#cS').focus();return}put(b.dataset.id||'c'+uid(),{kind:'class',subject:s,type:val('cT'),day:+val('cD'),start:val('cA'),end:val('cB'),room:val('cR'),parity:val('cP'),campus:chk('cC')});closeModal()},
  delclass:b=>{del(b.dataset.id);closeModal()},
  addreq:b=>reqModal(null,b.dataset.s),addpre:b=>reqModal(null,b.dataset.s,'pre'),editreq:b=>reqModal(b.dataset.id),
  savereq:b=>{const id=b.dataset.id||'r'+uid(),old=live(id)||{created:dkey(new Date()),createdTs:Date.now()};
    const pdays=[...document.querySelectorAll('.daychip.on')].map(x=>+x.dataset.d);
    put(id,{...old,kind:'req',prefDays:pdays,prefTime:val('rPT')||'any',prefStrict:chk('rPS')&&pdays.length>0,subject:b.dataset.s,title:val('rT')||'Requirement',type:val('rK'),est:Math.max(5,+val('rE')||60),rec:val('rR'),classType:val('rC'),dueMode:val('rM'),dueDays:+val('rN')||7,weekday:+val('rW'),date:val('rD'),dueTime:val('rH')||'23:59'});closeModal()},
  delreq:b=>{del(b.dataset.id);closeModal()},
  addbrk:b=>openModal(`<h2>${b.dataset.off?'Add days off':'Add a break'}</h2><p class="small muted">${b.dataset.off?'Nothing gets planned on these days: no classes, no study sessions, no routines. Deadlines still show.':'Classes are cancelled; study sessions can still be planned.'}</p><div class="fg"><label class="f" style="grid-column:1/-1">Name<input id="kT" value="${b.dataset.off?'Christmas':'Winter break'}" autofocus></label><label class="f">From<input id="kF" type="date" value="${new Date().getFullYear()}-12-${b.dataset.off?'24':'22'}"></label><label class="f">To (inclusive)<input id="kU" type="date" value="${b.dataset.off?new Date().getFullYear()+'-12-26':(new Date().getFullYear()+1)+'-01-06'}"></label></div><label class="chk" style="grid-template-columns:auto 1fr;margin-top:8px"><input type="checkbox" id="kO"${b.dataset.off?' checked':''}><span>Day off: plan nothing on these days</span></label><div class="acts"><button class="btn" data-act="close">Cancel</button><button class="btn p" data-act="savebrk">Save</button></div>`),
  savebrk:()=>{const f=val('kF'),t=val('kU');if(!f||!t||t<f){$('#kU').focus();return}put('b'+uid(),{kind:'brk',title:val('kT')||'Break',from:f,to:t,off:chk('kO')});closeModal()},
  plhol:()=>{const y0=new Date().getFullYear(),today=dkey(new Date()),have=new Set(items('brk').filter(b=>b.off).map(b=>b.from));let n=0;
    batch(()=>{for(const y of[y0,y0+1])for(const[d,name]of plHolidays(y))if(d>=today&&!have.has(d)){put('b'+uid(),{kind:'brk',title:name,from:d,to:d,off:true,auto:'pl'});n++}});
    toast(n?n+' public holidays added as days off.':'All upcoming public holidays are already in.')},
  delbrk:b=>del(b.dataset.id),
  theme:b=>setSettings({theme:b.dataset.v}),
  accent:b=>setSettings({accent:b.dataset.v}),
  testnotif:()=>notify('Start your SEP lab report','This is how reminders will look. 1h 30m block until 17:50.','test'),
  tgday:b=>b.classList.toggle('on'),
  gap:b=>gapModal(b.dataset.k,b.dataset.s),
  setgap:b=>{const k=b.dataset.k,s=+b.dataset.s,d=parseD(k);QUIET=true;
    if(b.dataset.go==='reset'){del(gk(k,s));del(gw(d,s))}
    else{const go=b.dataset.go==='1';if(b.dataset.w==='1'){put(gw(d,s),{kind:'homegap',go});del(gk(k,s))}else put(gk(k,s),{kind:'homegap',go,date:k})}
    QUIET=false;closeModal();refresh()},
  gofocus:()=>{if(PM)return fsOpen();const t=TASKS.find(x=>x.run&&!x.done);if(!t)return;openModal(`<h2>Focusing</h2><p class="muted">${esc(t.title)}${t.subject?' · '+esc(t.subject):''}<br>Running for <b style="color:var(--ink)" data-run="${t.run}">${fmtDur((Date.now()-t.run)/60000)}</b>.${NP.focus&&NP.on?' Other reminders are muted.':''}</p><div class="acts"><button class="btn" data-act="tend" data-id="${esc(t.id)}" data-close="1">End timer</button><span class="sp"></span><button class="btn" data-act="close">Keep going</button><button class="btn p" data-act="pomo" data-id="${esc(t.id)}">Pomodoro on it</button></div>`)},
  justate:()=>{const m=mealNow(),k=dkey(new Date());
    if(m){logMeal(k,m.key,nowMin());toast(MEALS[m.key]+' logged at '+fmtT(nowMin())+'.',{label:'Undo',fn:()=>del(ateId(k,m.key))});return}
    const left=Object.keys(MEALS).filter(x=>!live(ateId(k,x)));
    openModal(`<h2>Just ate</h2><p class="muted small">Which meal was it?</p><div class="acts" style="justify-content:flex-start">${left.map(x=>`<button class="btn" data-act="ate" data-k="${k}" data-key="${x}">${MEALS[x]}</button>`).join('')||'<span class="small muted">All of today\'s meals are already logged.</span>'}</div>`)},
  ate:b=>{MSNAP=null;closeModal();logMeal(b.dataset.k,b.dataset.key,nowMin());toast(MEALS[b.dataset.key]+' logged at '+fmtT(nowMin())+'.')},
  ateat:b=>{const t=toMin(val('aT'));MSNAP=null;closeModal();logMeal(b.dataset.k,b.dataset.key,t);toast(MEALS[b.dataset.key]+' logged at '+fmtT(t)+'.')},
  ateskip:b=>{MSNAP=null;closeModal();logMeal(b.dataset.k,b.dataset.key,0,true);toast(MEALS[b.dataset.key]+' skipped today.')},
  unate:b=>{del(ateId(b.dataset.k,b.dataset.key));closeModal()},
  addevent:()=>eventModal(),editevent:b=>eventModal(b.dataset.id),
  saveevent:b=>{const t=val('eT');if(!t){$('#eT').focus();return}put(b.dataset.id||'e'+uid(),{kind:'event',title:t,date:val('eD')||dkey(new Date()),start:val('eA'),end:val('eB'),until:val('eU'),repeat:chk('eR'),campus:chk('eC')});closeModal()},
  delevent:b=>{del(b.dataset.id);closeModal()},
  exc:b=>{const id=xid(b.dataset.ref,b.dataset.k);if(live(id))del(id);else put(id,{kind:'exc',ref:b.dataset.ref,date:b.dataset.k});closeModal()},
  unexc:b=>del(b.dataset.id),
  saveovr:b=>{const k=b.dataset.k,key=b.dataset.key,v=Math.max(1,Math.round(+val('bV')||0));closeModal();QUIET=true;put('o_'+k.replace(/-/g,'')+'_'+key,{kind:'ovr',min:v});observe([key],ROUTINE_BASE()[key],v,k);QUIET=false;refresh()},
  unovr:b=>{del('o_'+b.dataset.k.replace(/-/g,'')+'_'+b.dataset.key);closeModal()},
  weekly:()=>weeklyModal(),
  weekok:()=>{setSettings({lastWeek:curWeek()});closeModal()},
  monthok:b=>{setSettings({lastMonth:curMonth()});closeModal();if(b.dataset.go)navTo('timetable')},
  reimport:()=>{const ex=items('class');let n=0;batch(()=>{for(const p of S.preset||[]){if(ex.some(c=>c.subject===p[0]&&c.type===p[1]&&+c.day===p[2]&&c.start===p[3]))continue;put('c'+uid(),{kind:'class',subject:p[0],type:p[1],day:p[2],start:p[3],end:p[4],room:p[5],parity:p[6]||'all',campus:true});n++}});toast(n?n+' classes added back.':'All classes from the file are already in your plan.')},
  unlearn:b=>{const l=clone(L());delete l.f[b.dataset.k];put('learn',l)},
  trip:()=>{const tr=lsGet(LST)||{};if(tr.manual){const m=Math.round((Date.now()-tr.manual)/60000);lsSet(LST,{...tr,manual:null});if(m>=2&&m<=180)recordCommute(m,'check-in');else toast('That trip was '+m+' min, so it wasn\'t counted.');renderTop()}else{lsSet(LST,{...tr,manual:Date.now()});renderTop();toast('Trip started. Tap "Arrived" when you get there.')}},
  gosync:()=>{navTo('prefs');setTimeout(()=>$('#syncCard')?.scrollIntoView({behavior:'smooth'}),60)},
  connect:async b=>{const p=b.dataset.p,o=val(p+'o'),r=val(p+'r'),t=val(p+'t'),msg=document.getElementById(p+'msg');
    if(!o||!r||!t){msg.textContent='Fill in all three fields.';return}
    b.disabled=true;msg.textContent='Connecting…';CFG={owner:o,repo:r,token:t,path:'data.json'};lsSet(LSC,CFG);SY.first=true;
    await syncNow();b.disabled=false;
    if(SY.state==='ok'){if(p==='ob'){refresh();if(ST.onboarded){MLOCK=false;closeModal();toast('Connected. Your plan is synced to this device.')}else{OB.step=1;obRender()}}else{toast('Connected and synced.');render()}}
    else{msg.textContent=SY.err;msg.style.color='var(--due)'}},
  disconnect:()=>{CFG=null;try{localStorage.removeItem(LSC)}catch(e){}setSync('local');render()},
  syncnow:()=>syncNow(),
  setplace:b=>setPlace(b.dataset.p),
  obnext:()=>{obCollect();if(OB.step===2&&OB.s.loc==='gps'&&!(ST.places||{}).home){const g=$('#obgeo');if(g&&!g.dataset.asked){g.dataset.asked='1';g.innerHTML=`<div class="acts" style="justify-content:flex-start"><button class="btn p" data-act="obhome">I'm home now: set Home</button><span class="small muted">or press Next to do it later in Settings</span></div>`;return}}
    if(OB.step===4){obFinish();return}OB.step++;if(OB.step===3&&!S.preset)OB.sel=new Set();obRender()},
  obback:()=>{obCollect();OB.step=Math.max(0,OB.step-1);obRender()},
  obhome:b=>{b.disabled=true;navigator.geolocation?navigator.geolocation.getCurrentPosition(pos=>{OB.s.places={...(ST.places||{}),home:{lat:pos.coords.latitude,lng:pos.coords.longitude}};lsSet(LST,{in:'home',seen:Date.now()});b.textContent='Home saved';},()=>{b.textContent='Permission denied';b.disabled=false},{timeout:20000}):(b.textContent='Not available')},
  export:()=>{const blob=new Blob([JSON.stringify({v:1,app:'cadence',saved:new Date().toISOString(),preset:S.preset,items:S.items},null,1)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='cadence-backup-'+dkey(new Date())+'.json';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)},
  reset:b=>{if(!b.dataset.armed){b.dataset.armed='1';b.textContent='Tap again to erase all data';setTimeout(()=>{b.dataset.armed='';b.textContent='Erase everything'},4000);return}
    batch(()=>{for(const id of Object.keys(S.items))if(!S.items[id].del)del(id)});PROMPTED=false;setTimeout(maybePrompt,100)},
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;const f=ACT[b.dataset.act];if(f){e.preventDefault();f(b,e)}});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('.mc,.dh')){e.preventDefault();ACT.goday(e.target)}});
document.addEventListener('change',e=>{const el=e.target;
  if(el.dataset.set){let v=el.type==='number'?Math.max(0,+el.value||0):el.value;if(el.dataset.bool)v=el.value==='true';setSettings({[el.dataset.set]:v});return}
  if(el.id==='accC'){setSettings({accent:el.value});return}
  if(el.dataset.np){const k=el.dataset.np;
    if(k==='on'&&el.checked){Notification.requestPermission().then(r=>{NP.on=r==='granted';lsSet(LSN,NP);render();if(r==='granted')toast('Notifications on for this device.')});return}
    NP[k]=k==='lead'?Math.max(0,Math.min(60,+el.value||10)):el.checked;lsSet(LSN,NP);render();return}
  if(el.dataset.x){const id=xid(el.dataset.x,el.dataset.k);if(el.checked)del(id);else put(id,{kind:'exc',ref:el.dataset.x,date:el.dataset.k});return}
  if(el.id==='impf'||el.id==='obf'){const f=el.files[0];if(!f)return;f.text().then(txt=>{let j;try{j=JSON.parse(txt)}catch(err){toast('That file isn\'t valid JSON.');return}
    if(j.preset)S.preset=j.preset;S.items=mergeItems(S.items,j.items||{});persist();markDirty();refresh();toast('Imported.');if(el.id==='obf'){if(ST.onboarded){MLOCK=false;closeModal()}else{OB.step=1;obRender()}}})}
});
function route(){const h=location.hash.slice(1);UI.tab=TABS.some(t=>t[0]===h)?h:'calendar';if(UI.tab==='subjects')UI.subj=null;render();window.scrollTo(0,0)}
window.addEventListener('hashchange',route);
let RZ=null;window.addEventListener('resize',()=>{clearTimeout(RZ);RZ=setTimeout(()=>{if(UI.tab==='calendar')render()},120)});
setInterval(()=>{if(document.visibilityState!=='visible')return;if(UI.tab==='calendar'&&$('#modal').hidden)refresh();else renderTop();if(ST.lastWeek!==curWeek()||ST.lastMonth!==curMonth())maybePrompt()},60000);

/* Odd/even overrides (card on the Timetable page) */
Object.assign(ACT,{
  dpar:b=>{const d=parseD(b.dataset.k),id=dparId(d);if(live(id))del(id);else put(id,{kind:'dpar',date:b.dataset.k,p:weekParity(d)==='odd'?'even':'odd'})},
  dparw:b=>{const m=parseD(b.dataset.k),ds=[0,1,2,3,4,5,6].map(i=>addD(m,i)),own=ds.filter(d=>live(dparId(d)));QUIET=true;
    if(own.length)own.forEach(d=>del(dparId(d)));else ds.forEach(d=>inSem(d)&&put(dparId(d),{kind:'dpar',date:dkey(d),p:weekParity(d)==='odd'?'even':'odd'}));QUIET=false;refresh()}
});
