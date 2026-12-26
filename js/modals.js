/* Cadence · modals.js · Dialogs, weekly/monthly prompts and first-run setup. */
'use strict';
/* ============ modals ============ */
let MLOCK=false;
/* Unsaved changes: clicking outside or pressing Escape shakes the dialog instead of throwing your edits away.
   Cancel (or Discard) still closes it. */
let MSNAP=null;
function formSnap(){const s=$('#sheet');return[...s.querySelectorAll('input,select,textarea')].map(e=>e.type==='checkbox'||e.type==='radio'?e.checked:e.type==='file'?e.files.length:e.value).join('\u0001')+'|'+[...s.querySelectorAll('.chip.on')].map(c=>c.dataset.d||c.dataset.v||'').join(',')}
function shake(msg){const s=$('#sheet');s.classList.remove('shake');void s.offsetWidth;s.classList.add('shake');
  let u=s.querySelector('.unsaved');if(!u){u=document.createElement('div');u.className='unsaved';s.appendChild(u)}
  u.innerHTML=msg?`<span>${esc(msg)}</span>`:`<span>Careful, you have unsaved changes.</span><button class="btn sm g" data-act="discard">Discard</button>`;u.scrollIntoView({block:'nearest'})}
function tryClose(){if(MLOCK){shake('Finish setup first. You can change everything later.');return}if(MSNAP!=null&&formSnap()!==MSNAP){shake();return}closeModal()}
function openModal(html,wide){const s=$('#sheet');s.className='sheet'+(wide?' wide':'');s.innerHTML=html;$('#modal').hidden=false;MSNAP=formSnap();setTimeout(()=>{const x=s.querySelector('[autofocus]');x&&x.focus()},40)}
function closeModal(){if(MLOCK)return;$('#modal').hidden=true;$('#sheet').innerHTML='';if(!UI.scrolled&&UI.tab==='calendar')render();setTimeout(maybePrompt,50)}
// Only a click that starts AND ends on the backdrop counts: selecting text and letting go outside the window doesn't close it.
let MDOWN=false;$('#modal').addEventListener('pointerdown',e=>{MDOWN=e.target.id==='modal'});
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal'&&MDOWN)tryClose();MDOWN=false});
$('#sheet').addEventListener('animationend',()=>$('#sheet').classList.remove('shake'));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#modal').hidden)tryClose()});
/* Enter = the window's main button (Save, Log it, Mark done…). In a multi-line note, Ctrl/Cmd+Enter does it instead;
   a focused button or link keeps its own Enter. */
$('#sheet').addEventListener('keydown',e=>{if(e.key!=='Enter'||e.isComposing||e.shiftKey||e.altKey||$('#modal').hidden)return;
  const el=e.target,tag=el.tagName;if(tag==='BUTTON'||tag==='A'||el.isContentEditable)return;
  if(tag==='TEXTAREA'&&!(e.ctrlKey||e.metaKey))return;
  const btns=[...$('#sheet').querySelectorAll('.acts .btn.p')].filter(b=>!b.disabled&&b.offsetParent!==null);const b=btns[btns.length-1];if(!b)return;
  e.preventDefault();if(el.blur&&tag!=='TEXTAREA')el.dispatchEvent(new Event('change',{bubbles:true}));b.click()});
const val=id=>{const el=document.getElementById(id);return el?el.value.trim():''};
const chk=id=>!!document.getElementById(id)?.checked;
let TT=null;
function toast(msg,action){const t=$('#toast');t.innerHTML=`<span>${esc(msg)}</span>${action?`<button class="btn sm p" id="tact">${esc(action.label)}</button>`:''}`;t.classList.add('on');if(action)$('#tact').onclick=()=>{t.classList.remove('on');action.fn()};clearTimeout(TT);TT=setTimeout(()=>t.classList.remove('on'),action?9000:5200)}
const subjOpts=sel=>`<option value="">Personal (no subject)</option><optgroup label="Subjects">`+subjects().map(s=>`<option${s===sel?' selected':''}>${esc(s)}</option>`).join('')+`</optgroup>`+(projects().length?`<optgroup label="Projects">${projects().map(p=>`<option${p.name===sel?' selected':''}>${esc(p.name)}</option>`).join('')}</optgroup>`:'');

function taskModal(id,presetSubj){
  if(id&&id.startsWith('g:'))return gradeModal(id.slice(2));
  const t=id?TMAP[id]:null;
  if(t&&t.src==='inst'){const r=live(t.req);
    openModal(`<h2>${esc(t.title)}</h2><p class="muted small">${esc(t.subject||'Personal')} · ${t.routine?'daily routine, '+esc(t.rday):'from '+esc(r?reqDesc(r):'')}<br>Due ${t.due.toLocaleString([], {weekday:'long',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</p>
    <div class="fg"><label class="f">Estimate for this one (min)<input id="mEst" type="number" min="5" step="5" value="${t.est}"></label><label class="f">Time spent so far (min)<input id="mLog" type="number" min="0" step="5" value="${t.logged}"></label></div>
    <p class="small muted">Planned with history: ~${fmtDur(t.pred)}. ${t.short?`<span style="color:var(--warn)">${fmtDur(t.short)} won't fit before the deadline.</span>`:''}</p>
    <div class="acts"><button class="btn g" data-act="skip" data-id="${esc(t.id)}">Not needed this time</button><span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn p" data-act="saveinst" data-id="${esc(t.id)}">Save</button></div>`);return}
  const v=t?live(t.id):{};const tod=dkey(addD(new Date(),1));
  openModal(`<h2>${t?'Edit task':'New task'}</h2>
  <div class="fg"><label class="f" style="grid-column:1/-1">What<input id="mT" value="${esc(v.title||'')}" placeholder="e.g. Pay rent, colloquium prep" autofocus></label>
  <label class="f">Subject<select id="mS">${subjOpts(v.subject||presetSubj||'')}</select></label>
  <label class="f">Priority<select id="mP">${[[1,'Low'],[2,'Normal'],[3,'High']].map(([k,n])=>`<option value="${k}"${(+v.pri||2)===k?' selected':''}>${n}</option>`).join('')}</select></label>
  <label class="f">Due date<input id="mD" type="date" value="${esc(v.dueDate||(t?'':tod))}"></label><label class="f">Due time<input id="mDt" type="time" value="${esc(v.dueTime||'23:59')}"></label>
  <label class="f">How long will it take (min)<input id="mE" type="number" min="5" step="5" value="${+v.est||60}"></label><label class="f">Already spent (min)<input id="mL" type="number" min="0" step="5" value="${+v.logged||0}"></label></div>
  <details style="margin-top:14px"${v.fixedDate?' open':''}><summary class="small muted" style="cursor:pointer">Do it at a fixed time instead of auto-scheduling</summary><div class="fg"><label class="f">Date<input id="mFd" type="date" value="${esc(v.fixedDate||'')}"></label><label class="f">Start<input id="mFs" type="time" value="${esc(v.fixedStart||'')}"></label></div></details>
  <div class="acts">${t?`<button class="btn d" data-act="deltask" data-id="${esc(t.id)}">Delete</button>`:''}<span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn p" data-act="savetask" data-id="${t?esc(t.id):''}">Save</button></div>`);
}
function doneModal(id){const t0=TMAP[id];if(!t0)return;const t={...t0,logged:t0.logged+(t0.run?Math.max(0,Math.round((Date.now()-t0.run)/60000)):0)};
  openModal(`<h2>Nice. How long did it take in total?</h2><p class="muted small">${esc(t.title)}. You estimated ${fmtDur(t.est)}. Your answer teaches Cadence how long work like this really takes you.</p>
  <div class="chips">${[...new Set([t.logged,t.pred,t.est].filter(x=>x>0))].map(m=>`<button class="chip" data-act="setv" data-t="dV" data-v="${m}">${fmtDur(m)}</button>`).join('')}</div>
  <div class="fg"><label class="f">Total minutes<input id="dV" type="number" min="0" step="5" value="${Math.max(t.logged,0)||t.pred}" autofocus></label></div>
  <div class="acts"><button class="btn" data-act="close">Cancel</button><button class="btn p" data-act="confirmdone" data-id="${esc(id)}">Mark done</button></div>`)}
function classModal(id){const c=id?live(id):{type:'C',day:0,start:'09:15',end:'11:00',parity:'all',campus:true};
  openModal(`<h2>${id?'Edit class':'Add class'}</h2><div class="fg">
  <label class="f" style="grid-column:1/-1">Subject<input id="cS" list="subjl" value="${esc(c.subject||'')}" autofocus><datalist id="subjl">${subjects().map(s=>`<option value="${esc(s)}">`).join('')}</datalist></label>
  <label class="f">Type<select id="cT">${Object.entries(TYPES).map(([k,n])=>`<option value="${k}"${c.type===k?' selected':''}>${n} (${k})</option>`).join('')}</select></label>
  <label class="f">Day<select id="cD">${DAYL.map((n,i)=>`<option value="${i}"${+c.day===i?' selected':''}>${n}</option>`).join('')}</select></label>
  <label class="f">Start<input id="cA" type="time" value="${esc(c.start)}"></label><label class="f">End<input id="cB" type="time" value="${esc(c.end)}"></label>
  <label class="f">Room<input id="cR" value="${esc(c.room||'')}"></label>
  <label class="f">Weeks<select id="cP">${[['all','Every week'],['odd','Odd · nieparzyste'],['even','Even · parzyste']].map(([k,n])=>`<option value="${k}"${c.parity===k?' selected':''}>${n}</option>`).join('')}</select></label></div>
  <label class="chk" style="margin-top:8px;grid-template-columns:auto 1fr"><input type="checkbox" id="cC"${c.campus!==false?' checked':''}><span>On campus (plan a commute)</span></label>
  <div class="acts">${id?`<button class="btn d" data-act="delclass" data-id="${id}">Delete</button>`:''}<span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn p" data-act="saveclass" data-id="${id||''}">Save</button></div>`)}
function reqModal(id,subj,kind){const r=id?live(id):kind==='pre'?{subject:subj,title:'Pre-report',type:'prereport',rec:'before',classType:'L',dueMode:'next',dueDays:7,dueTime:'23:59',weekday:4,est:60}:{subject:subj,title:'Lab report',type:'report',rec:'after',classType:'L',dueMode:'next',dueDays:7,dueTime:'23:59',weekday:4,est:120};
  openModal(`<h2>${id?'Edit requirement':'New requirement'} · ${esc(r.subject)}</h2><p class="small muted">Recurring work this subject expects. Each one becomes a task with its own deadline.</p><div class="fg">
  <label class="f" style="grid-column:1/-1">Name<input id="rT" value="${esc(r.title)}" autofocus></label>
  <label class="f">Kind<select id="rK">${Object.entries(RTYPES).map(([k,n])=>`<option value="${k}"${r.type===k?' selected':''}>${n}</option>`).join('')}</select></label>
  <label class="f">Estimated time (min)<input id="rE" type="number" min="5" step="5" value="${+r.est||60}"></label>
  <label class="f">Repeats<select id="rR">${[['after','After each class of a type'],['before','Before each class of a type (pre-report / prep)'],['weekly','Every week on a day'],['once','Once (single deadline)']].map(([k,n])=>`<option value="${k}"${r.rec===k?' selected':''}>${n}</option>`).join('')}</select></label>
  <label class="f">Class type<select id="rC">${[['L','Lab'],['C','Class'],['W','Lecture'],['any','Any']].map(([k,n])=>`<option value="${k}"${r.classType===k?' selected':''}>${n}</option>`).join('')}</select></label>
  <label class="f">Deadline<select id="rM">${[['next','Before the next one'],['days','N days later']].map(([k,n])=>`<option value="${k}"${r.dueMode===k?' selected':''}>${n}</option>`).join('')}</select></label>
  <label class="f">N days (after / ahead)<input id="rN" type="number" min="0" value="${+r.dueDays||7}"></label>
  <label class="f">Weekday<select id="rW">${DAYL.map((n,i)=>`<option value="${i}"${+r.weekday===i?' selected':''}>${n}</option>`).join('')}</select></label>
  <label class="f">Date (once)<input id="rD" type="date" value="${esc(r.date||'')}"></label>
  <label class="f">Due time<input id="rH" type="time" value="${esc(r.dueTime||'23:59')}"></label></div>
  <h3 style="margin-top:16px">When do you like to do it?</h3>
  <div class="chips">${DAYS.map((n,i)=>`<button type="button" class="chip daychip${(r.prefDays||[]).map(Number).includes(i)?' on':''}" data-act="tgday" data-d="${i}">${n}</button>`).join('')}</div>
  <div class="fg"><label class="f">Time of day<select id="rPT">${[['any','Any time'],['morning','Mornings'],['afternoon','Afternoons'],['evening','Evenings']].map(([k,n])=>`<option value="${k}"${(r.prefTime||'any')===k?' selected':''}>${n}</option>`).join('')}</select></label>
  <label class="chk" style="grid-template-columns:auto 1fr;align-self:end"><input type="checkbox" id="rPS"${r.prefStrict?' checked':''}><span>Only on these days</span></label></div>
  <p class="small dimt">Preferred days come first when Cadence plans this work; other days are a fallback unless you pick "Only on these days". Cadence also notices when you usually work on it and offers to set this for you.</p>
  <p class="small dimt">"After each class" uses Class type, Deadline and N days. "Before each class" is due when the class starts; N days says how early you can start it. "Every week" uses Weekday. "Once" uses Date.</p>
  <div class="acts">${id?`<button class="btn d" data-act="delreq" data-id="${id}">Delete</button>`:''}<span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn p" data-act="savereq" data-id="${id||''}" data-s="${esc(r.subject)}">Save</button></div>`)}
function eventModal(id){const e=id?live(id):{title:'',date:dkey(new Date()),start:'18:00',end:'19:00',repeat:false,campus:false};
  openModal(`<h2>${id?'Edit event':'New fixed event'}</h2><div class="fg"><label class="f" style="grid-column:1/-1">Title<input id="eT" value="${esc(e.title)}" placeholder="Gym, work shift, meeting" autofocus></label>
  <label class="f">Date (first)<input id="eD" type="date" value="${esc(e.date)}"></label><label class="f">Start<input id="eA" type="time" value="${esc(e.start)}"></label><label class="f">End<input id="eB" type="time" value="${esc(e.end)}"></label><label class="f">Repeat until (optional)<input id="eU" type="date" value="${esc(e.until||'')}"></label></div>
  <label class="chk" style="grid-template-columns:auto 1fr;margin-top:8px"><input type="checkbox" id="eR"${e.repeat?' checked':''}><span>Repeat every week</span></label>
  <label class="chk" style="grid-template-columns:auto 1fr"><input type="checkbox" id="eC"${e.campus?' checked':''}><span>On campus / away from home (plan a commute)</span></label>
  <div class="acts">${id?`<button class="btn d" data-act="delevent" data-id="${id}">Delete</button>`:''}<span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn p" data-act="saveevent" data-id="${id||''}">Save</button></div>`)}
const ROUTINE_BASE=()=>({commute:ST.commute,morning:ST.morning,breakfast:ST.breakfast,lunch:ST.lunchDur,dinner:ST.dinnerDur,winddown:ST.windDown});
function blockModal(k,i){const b=REG[k]?.[i];if(!b)return;if(b.t==='work'||b.t==='miss')return workModal(k,b);const d=parseD(k),dl=`${DAYL[dow(d)]}, ${d.getDate()} ${MON[d.getMonth()]}`;
  if(b.t==='commute'||b.t==='meal'||b.t==='routine'){const base=ROUTINE_BASE()[b.key],cur=b.e-b.s,ov=live('o_'+k.replace(/-/g,'')+'_'+b.key);
    const stay=b.gap!=null?`<div class="card" style="margin-top:14px;padding:12px"><b>Trip home between classes</b><div class="acts" style="justify-content:flex-start;margin-top:8px"><button class="btn sm" data-act="setgap" data-k="${k}" data-s="${b.gap}" data-go="0" data-w="0">Stay on campus this day</button><button class="btn sm" data-act="setgap" data-k="${k}" data-s="${b.gap}" data-go="0" data-w="1">Stay every ${DAYL[dow(d)]}</button></div></div>`:'';
    const name=b.t==='commute'?'Commute '+b.dir:b.label;
    const isT=k===dkey(new Date()),ate=b.t==='meal'?live(ateId(k,b.key)):null;
    const mealBox=b.t==='meal'&&k<=dkey(new Date())?`<div class="card" style="margin-top:14px;padding:12px">${ate&&!ate.skip?`<b>Eaten</b> <span class="small muted">· logged as finished at ${fmtT(+ate.at)}</span><div class="acts" style="justify-content:flex-start;margin-top:8px"><button class="btn sm g" data-act="unate" data-k="${k}" data-key="${b.key}">Undo</button></div>`
      :`<b>Did you eat?</b> <span class="small muted">${b.floating?'It keeps moving forward until you log it or its window ends.':'Log it and the plan adjusts around it.'}</span>
      <div class="acts" style="justify-content:flex-start;margin-top:8px;align-items:center">${isT?`<button class="btn sm p" data-act="ate" data-k="${k}" data-key="${b.key}">Just ate</button>`:''}<input id="aT" type="time" value="${fmtT(isT?Math.min(nowMin(),b.e):b.e)}" style="width:auto;min-height:30px;padding:4px 8px;font-size:14px" aria-label="Finished eating at"><button class="btn sm" data-act="ateat" data-k="${k}" data-key="${b.key}">Ate then</button><button class="btn sm g" data-act="ateskip" data-k="${k}" data-key="${b.key}">Skipped</button></div>`}</div>`:'';
    openModal(`<h2>${esc(name)}</h2><p class="muted small">${dl} · ${fmtT(b.s)}–${fmtT(b.e)}<br>Your setting: ${fmtDur(base)} · planned now: ${fmtDur(cur)}${ov?' (edited for this day)':factor([b.key])!==1?' (learned)':''}</p>
    <p style="margin-top:14px">How long ${b.t==='commute'?'does this trip':'does this'} actually take?${b.t==='commute'?' <span class="small muted">Applies to every trip that day.</span>':''}</p>
    <div class="chips">${[5,10,15,20,25,30,40,45,60,75,90].map(m=>`<button class="chip${m===cur?' on':''}" data-act="setv" data-t="bV" data-v="${m}">${fmtDur(m)}</button>`).join('')}</div>
    <div class="fg"><label class="f">Minutes<input id="bV" type="number" min="1" value="${cur}"></label></div>
    ${stay}${mealBox}<div class="acts">${ov?`<button class="btn g" data-act="unovr" data-k="${k}" data-key="${b.key}">Back to prediction</button>`:''}<span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn p" data-act="saveovr" data-k="${k}" data-key="${b.key}">Save &amp; learn</button></div>`);return}
  if(b.t==='class'){const c=b.c,x=live(xid(c.id,k));
    openModal(`<h2>${esc(c.subject)}</h2><p class="muted">${TYPES[c.type]||c.type} · ${esc(c.room||'')}<br>${dl} · ${esc(c.start)}–${esc(c.end)}${c.parity!=='all'?' · '+c.parity+' weeks':''}</p>
    <div class="acts"><button class="btn" data-act="editclass" data-id="${c.id}">Edit class</button><span class="sp"></span><button class="btn d" data-act="exc" data-ref="${c.id}" data-k="${k}">${x?'Restore':'Cancelled this time'}</button></div>`);return}
  if(b.t==='event'){const e=b.ev;openModal(`<h2>${esc(e.title)}</h2><p class="muted">${dl} · ${esc(e.start)}–${esc(e.end)}${e.repeat?' · weekly':''}</p><div class="acts"><button class="btn" data-act="editevent" data-id="${e.id}">Edit</button><span class="sp"></span>${e.repeat?`<button class="btn d" data-act="exc" data-ref="${e.id}" data-k="${k}">Skip this date</button>`:''}</div>`);return}
  const t=b.task,len=b.e-b.s;
  openModal(`<h2>${esc(t.title)}</h2><p class="muted small">${esc(t.subject||'Personal')} · ${dl} · ${fmtT(b.s)}–${fmtT(b.e)}<br>Due ${t.due?relDue(t.due):'whenever'} · ${fmtDur(t.logged)} of ~${fmtDur(t.pred)} done</p>
  ${b.fixed?'':`<p class="small dimt">This session was placed automatically in your free time before the deadline.</p>`}
  <div class="acts"><button class="btn" data-act="task" data-id="${esc(t.id)}">Open task</button><span class="sp"></span>${t.run?`<button class="btn p" data-act="tend" data-id="${esc(t.id)}" data-close="1">End timer</button>`:`<button class="btn" data-act="pomo" data-id="${esc(t.id)}">Pomodoro</button><button class="btn p" data-act="tstart" data-id="${esc(t.id)}" data-close="1">Start now</button>`}<button class="btn" data-act="log" data-m="${len}" data-id="${esc(t.id)}" data-k="${k}" data-s="${b.s}" data-close="1">Already did it (+${fmtDur(len)})</button><button class="btn" data-act="done" data-id="${esc(t.id)}">Finished whole task</button></div>`)}

/* ---- weekly / monthly prompts ---- */
function gapModal(k,s){const d=parseD(k),F=dayFixed(d),g=(F.gaps||[]).find(x=>x.s===+s);if(!g)return;const home=g.e-g.s-2*g.cm,wk=live(gw(d,g.s)),dy=live(gk(k,g.s));
  openModal(`<h2>Go home between classes?</h2><p class="muted">${DAYL[dow(d)]} ${d.getDate()} ${MON[d.getMonth()]} · free ${fmtT(g.s)}–${fmtT(g.e)} (${fmtDur(g.e-g.s)})<br>Two ${fmtDur(g.cm)} trips leave you <b style="color:var(--ink)">${fmtDur(home)}</b> at home.</p>
  <div class="acts" style="justify-content:flex-start"><button class="btn p" data-act="setgap" data-k="${k}" data-s="${g.s}" data-go="1" data-w="0">Go home this day</button><button class="btn" data-act="setgap" data-k="${k}" data-s="${g.s}" data-go="1" data-w="1">Every ${DAYL[dow(d)]}</button>${wk||dy?`<button class="btn g" data-act="setgap" data-k="${k}" data-s="${g.s}" data-go="reset">Back to automatic</button>`:''}</div>
  <p class="small dimt">Weekly choices follow this gap in your timetable. Change the automatic rule in Settings → Scheduling.</p>`)}
function weeklyModal(){const m=monday(new Date());let rows='';
  for(let i=0;i<7;i++){const d=addD(m,i),k=dkey(d),cl=classesOn(d,true),ev=eventsOn(d);if(!cl.length)continue;
    rows+=`<div class="grp"><span>${DAYL[i]} ${d.getDate()} ${MON[d.getMonth()]}</span></div>`+cl.map(c=>`<label class="chk"><input type="checkbox" data-x="${c.id}" data-k="${k}"${live(xid(c.id,k))?'':' checked'}><span>${esc(c.subject)} <span class="small muted">· ${TYPES[c.type]} ${esc(c.start)}</span></span><span class="small dimt">${esc(c.room||'')}</span></label>`).join('')}
  openModal(`<h2>Any changes this week?</h2><p class="muted small">Week ${weekNo(m)} (${weekLabel(m)}). Untick classes that are cancelled. Add new deadlines or events if something came up.</p><div class="lst">${rows||'<p class="empty">No classes this week.</p>'}${resultsHtml()}</div>
  <div class="acts"><button class="btn" data-act="newtask">+ Deadline</button><button class="btn" data-act="addevent">+ Event</button><span class="sp"></span><button class="btn p" data-act="weekok">Done</button></div>`,true)}
function monthlyModal(){const n=items('class').length;
  openModal(`<h2>New month: ${MONL[new Date().getMonth()]}</h2><p class="muted">Is your plan still right? You have ${n} weekly class slot${n===1?'':'s'}. Semester runs ${esc(ST.semStart)} → ${esc(ST.semEnd)}.</p><p class="small muted">Review the timetable, add breaks and holidays, add new subject requirements (exams, projects) and check the dates.</p>
  <div class="acts"><button class="btn" data-act="monthok" data-go="1">Review the plan</button><button class="btn p" data-act="monthok">Everything's the same</button></div>`)}
let PROMPTED=false;
function maybePrompt(){if(!$('#modal').hidden)return;if(CFG?.token&&!SY.first)return;
  if(!ST.onboarded){if(!PROMPTED){PROMPTED=true;startOnboarding()}return}
  if(ST.lastMonth!==curMonth())monthlyModal();else if(ST.lastWeek!==curWeek())weeklyModal()}

/* ---- onboarding ---- */
const OB={step:0,sel:null,reqs:null};
function startOnboarding(){OB.step=CFG?.token&&SY.state==='ok'?1:0;MLOCK=true;obRender()}
function presetSubjects(){const m=new Map();(S.preset||[]).forEach((p,i)=>{if(OB.sel.has(i)){if(!m.has(p[0]))m.set(p[0],new Set());m.get(p[0]).add(p[1])}});return m}
function suggest(){const out=[];for(const[s,ty]of presetSubjects()){if(/karate|w-?f\b|sport/i.test(s))continue;const eng=/angiel|english/i.test(s);
  if(ty.has('L'))out.push({s,title:'Lab report',type:'report',classType:'L',est:120,on:true},{s,title:'Pre-report',type:'prereport',rec:'before',classType:'L',est:60,on:false});
  if(eng)out.push({s,title:'Homework',type:'homework',classType:'C',est:30,on:false});else if(ty.has('C'))out.push({s,title:'Exercise prep',type:'homework',classType:'C',est:45,on:false});
  if(ty.has('W'))out.push({s,title:'Lecture review',type:'reading',classType:'W',est:30,on:false})}return out}
function obRender(){const s=OB.step,N=5;
  const steps=`<div class="steps">${[...Array(N)].map((_,i)=>`<i class="${i<=s?'on':''}"></i>`).join('')}</div>`;let h='';
  if(s===0)h=`<h2>Welcome to Cadence</h2><p class="muted">Your calendar, deadlines and an automatic study schedule. Everything runs on your devices; no AI service, no tracking.</p>
  <h3 style="margin-top:16px">Connect your private data repo</h3><p class="small muted">This keeps your PC, laptop and iPhone in sync. You can also skip this and connect later in Settings.</p>${syncForm('ob')}
  <div class="acts"><label class="btn g">Import a data file<input type="file" accept=".json,application/json" id="obf" hidden></label><span class="sp"></span><button class="btn" data-act="obnext">Skip for now</button></div>`;
  if(s===1){const f=(id,l,t='number')=>`<label class="f">${l}<input id="ob_${id}" type="${t}" value="${esc(ST[id])}"></label>`;
    h=`<h2>Your daily rhythm</h2><p class="muted small">Rough guesses are fine. Cadence learns your real times as you correct them.</p><div class="fg">${f('wake','Wake up','time')}${f('bed','Lights out','time')}${f('morning','Getting ready (min)')}${f('breakfast','Breakfast (min)')}${f('lunch','Lunch around','time')}${f('lunchDur','Lunch (min)')}${f('dinner','Dinner around','time')}${f('dinnerDur','Dinner (min)')}${f('windDown','Wind-down before bed (min)')}${f('commute','Commute one way (min)')}</div>`}
  if(s===2)h=`<h2>Commute &amp; location tracking</h2><p class="muted small">Cadence can measure your real commute and use it for future plans. Location is used only on this device, and saved places go only to your private repo.</p>
  ${[['gps','Use GPS while the app is open','Detects when you leave home and reach campus and times the trip. iPhone and browsers only allow this while Cadence is open.'],['manual','Check-in buttons only','Tap "Leaving now" and "Arrived" in the top bar.'],['off','No tracking','You can still correct commute times by hand.']].map(([v,t,d])=>`<label class="opt"><input type="radio" name="obloc" value="${v}"${(ST.loc||'manual')===v?' checked':''}><span><b>${t}</b><br><span class="small muted">${d}</span></span></label>`).join('')}
  <p class="small dimt">With GPS on, your browser asks for permission next. Then press "Set Home" while at home. Campus gets saved automatically the first time you're at a class.</p><div id="obgeo"></div>`;
  if(s===3){if(!OB.sel)OB.sel=new Set((S.preset||[]).map((_,i)=>i));
    h=`<h2>Your timetable</h2><p class="muted small">${S.preset?'Read from your data file. End times are estimated from the picture, so check them. Untick anything that\'s wrong; you can edit all of it later in Monthly plan.':'No timetable found in your data file. Finish setup, then add classes in Monthly plan.'}</p>
    <div class="fg"><label class="f">Semester starts<input type="date" id="ob_semStart" value="${esc(ST.semStart)}"></label><label class="f">Semester ends<input type="date" id="ob_semEnd" value="${esc(ST.semEnd)}"></label><label class="f">Week 1 is<select id="ob_firstOdd"><option value="true"${ST.firstOdd?' selected':''}>odd</option><option value="false"${!ST.firstOdd?' selected':''}>even</option></select></label></div>
    ${S.preset?`<div class="lst">${S.preset.map((p,i)=>`<label class="chk"><input type="checkbox" data-ob="${i}"${OB.sel.has(i)?' checked':''}><span>${esc(p[0])} <span class="small muted">· ${TYPES[p[1]]||p[1]} · ${DAYS[p[2]]} ${esc(p[3])}–${esc(p[4])}</span></span><span class="small dimt">${p[6]!=='all'?esc(p[6])+' · ':''}${esc(p[5])}</span></label>`).join('')}</div>`:''}`}
  if(s===4){if(!OB.reqs)OB.reqs=suggest();
    h=`<h2>What does each subject require?</h2><p class="muted small">Pick the recurring work. A lab report, for example, is due before the next lab of that subject. Exams and projects can be added per subject later.</p>
    <div class="lst">${OB.reqs.map((r,i)=>`<label class="chk"><input type="checkbox" data-obr="${i}"${r.on?' checked':''}><span>${esc(r.s)} <span class="small muted">· ${esc(r.title)} ${r.rec==='before'?'before':'after'} each ${TYPES[r.classType].toLowerCase()}</span></span><input type="number" data-obe="${i}" value="${r.est}" min="5" step="5" style="width:84px;padding:5px 8px;font-size:14px" aria-label="Minutes"></label>`).join('')||'<p class="empty">No subjects selected.</p>'}</div><p class="small dimt">Numbers are your estimate in minutes; Cadence adjusts them from your real times.</p>`}
  const nav=s===0?'':`<div class="acts"><button class="btn g" data-act="obback">Back</button><span class="sp"></span><button class="btn p" data-act="obnext">${s===4?'Finish & build my schedule':'Next'}</button></div>`;
  openModal(steps+h+nav,s>=3);
}
function obCollect(){const s=OB.step;
  if(s===1){const p={};['wake','bed','lunch','dinner'].forEach(k=>p[k]=val('ob_'+k)||DEF[k]);['morning','breakfast','lunchDur','dinnerDur','windDown','commute'].forEach(k=>p[k]=Math.max(0,+val('ob_'+k)||DEF[k]));OB.s={...(OB.s||{}),...p}}
  if(s===2){const v=document.querySelector('input[name=obloc]:checked')?.value||'off';OB.s={...(OB.s||{}),loc:v}}
  if(s===3){OB.s={...(OB.s||{}),semStart:val('ob_semStart')||DEF.semStart,semEnd:val('ob_semEnd')||DEF.semEnd,firstOdd:val('ob_firstOdd')!=='false'};document.querySelectorAll('[data-ob]').forEach(x=>x.checked?OB.sel.add(+x.dataset.ob):OB.sel.delete(+x.dataset.ob));OB.reqs=null}
  if(s===4){document.querySelectorAll('[data-obr]').forEach(x=>{const r=OB.reqs[+x.dataset.obr];r.on=x.checked;r.est=Math.max(5,+document.querySelector(`[data-obe="${x.dataset.obr}"]`).value||r.est)})}}
function obFinish(){const today=dkey(new Date());
  batch(()=>{
    setSettings({...(OB.s||{}),onboarded:true,lastMonth:curMonth(),lastWeek:curWeek()});
    const ex=items('class');
    for(const i of OB.sel||[]){const p=S.preset[i];if(ex.some(c=>c.subject===p[0]&&c.type===p[1]&&+c.day===p[2]&&c.start===p[3]))continue;
      put('c'+uid(),{kind:'class',subject:p[0],type:p[1],day:p[2],start:p[3],end:p[4],room:p[5],parity:p[6]||'all',campus:true})}
    for(const r of OB.reqs||[])if(r.on)put('r'+uid(),{kind:'req',subject:r.s,title:r.title,type:r.type,rec:r.rec||'after',classType:r.classType,dueMode:'next',dueDays:7,dueTime:'23:59',est:r.est,created:today,createdTs:Date.now()});
  });
  MLOCK=false;closeModal();if(ST.loc==='gps')geoStart(true);
  toast('Your schedule is ready. Tap any block to adjust it.');setTimeout(prEnter,4000);
}
