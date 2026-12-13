/* Cadence · subjects.js · Subject pages: time predictions, requirements, tests & grades, and uploaded lists.
   Lists and grades are saved to subjects/<subject>.json in your data repo (see sync.js). */
'use strict';

/* ---------- data helpers ---------- */
const hasScore=g=>g.score!==''&&g.score!=null&&!isNaN(+g.score);
function gradeStats(s){
  const all=items('grade').filter(x=>x.subject===s).sort((a,b)=>String(a.date||'9').localeCompare(String(b.date||'9')));
  const sc=all.filter(x=>hasScore(x)&&+x.max>0);let w=0,sum=0;
  for(const x of sc){const wt=+x.weight||1;w+=wt;sum+=wt*(+x.score/+x.max)}
  const now=new Date(),next=all.find(x=>x.date&&dueAt(x.date,x.time||'09:00')>=now&&!hasScore(x));
  const missing=all.filter(x=>x.date&&dueAt(x.date,x.time||'09:00')<now&&!hasScore(x));
  return{all,scored:sc,avg:w?sum/w:null,next,missing};
}
const pct=v=>v==null?'—':Math.round(v*100)+'%';
function subjKeys(s,type){return['st:'+s+'|'+type,'subj:'+s]}
function avgActual(key){const l=(L().log||[]).filter(x=>x.k===key);return l.length?l.reduce((a,x)=>a+x.a,0)/l.length:null}

/* ---------- list parsing: CSV / TSV / plain lines / JSON ---------- */
function splitCSV(line,d){const out=[];let cur='',q=false;
  for(let i=0;i<line.length;i++){const c=line[i];if(q){if(c==='"'){if(line[i+1]==='"'){cur+='"';i++}else q=false}else cur+=c}else if(c==='"')q=true;else if(c===d){out.push(cur);cur=''}else cur+=c}
  out.push(cur);return out.map(x=>x.trim())}
function yearFor(mm){const s=parseD(ST.semStart),sy=s.getFullYear(),sm=s.getMonth()+1;return mm>=sm-1?sy:sy+1}
function findDate(str){
  let m=str.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);if(m)return{d:`${m[1]}-${pad(+m[2])}-${pad(+m[3])}`,raw:m[0]};
  m=str.match(/\b(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?\b/);
  if(m&&(m[3]||m[1].length===2||m[2].length===2)){const dd=+m[1],mm=+m[2];if(mm<1||mm>12||dd<1||dd>31)return null;
    let y=m[3]?+m[3]:yearFor(mm);if(y<100)y+=2000;return{d:`${y}-${pad(mm)}-${pad(dd)}`,raw:m[0]}}
  return null}
function normDate(v){if(!v)return'';const f=findDate(String(v));return f?f.d:''}
function parseList(txt){
  txt=String(txt||'').replace(/^﻿/,'').trim();if(!txt)return[];
  if(/^[\[{]/.test(txt)){try{let j=JSON.parse(txt);if(!Array.isArray(j))j=j.items||j.list||[];
    return j.map(x=>typeof x==='string'?{title:x}:{title:x.title||x.name||x.topic||x.temat||'',date:normDate(x.date||x.data||x.due),notes:x.notes||x.note||x.opis||'',link:x.link||x.url||''}).filter(x=>x.title)}catch(e){}}
  const lines=txt.split(/\r?\n/).filter(l=>l.trim());
  const first=lines[0],delim=[',',';','\t'].map(d=>[d,first.split(d).length]).sort((a,b)=>b[1]-a[1])[0];
  const H={title:/^(title|name|topic|temat|nazwa|tytu[lł]|zadanie|task|item|lab|exercise|ćwiczenie)$/i,date:/^(date|data|termin|deadline|due|day|dzie[nń])$/i,notes:/^(notes?|uwagi|opis|description|comment)$/i,link:/^(link|url)$/i};
  if(delim[1]>1){const hd=splitCSV(first,delim[0]),idx={};hd.forEach((h,i)=>{for(const k in H)if(H[k].test(h.trim())&&idx[k]==null)idx[k]=i});
    if(idx.title!=null||idx.date!=null){const ti=idx.title!=null?idx.title:hd.findIndex((_,i)=>i!==idx.date);
      return lines.slice(1).map(l=>{const c=splitCSV(l,delim[0]);return{title:c[ti]||'',date:normDate(c[idx.date]),notes:idx.notes!=null?c[idx.notes]||'':'',link:idx.link!=null?c[idx.link]||'':''}}).filter(x=>x.title)}}
  return lines.map((l,i)=>{let s=l.replace(/^\s*(?:[-*•–]|\d+[.)]|\(\d+\))\s+/,'');const link=(s.match(/https?:\/\/\S+/)||[''])[0];if(link)s=s.replace(link,'');
    const dt=findDate(s);if(dt)s=s.replace(dt.raw,'');s=s.replace(/^[\s\-–—:;,|]+|[\s\-–—:;,|()]+$/g,'').replace(/\s{2,}/g,' ');
    return{title:s||'Item '+(i+1),date:dt?dt.d:'',notes:'',link}});
}

/* ---------- pages ---------- */
VIEWS.subjects=()=>{
  if(UI.subj&&subjects().includes(UI.subj))return subjDetail(UI.subj);
  return`<div class="pg"><div class="ph"><div><h1>Subjects</h1><p class="muted small">Open a subject for its requirements, time predictions, tests and grades, and the lists you've uploaded.</p></div><div class="acts" style="margin:0"><button class="btn" data-act="newgrade">+ Test</button></div></div>
  <div class="sgrid">${subjects().map(subjCard).join('')||'<div class="card muted">Add classes in Monthly plan first.</div>'}</div></div>`};
function subjCard(s){
  const gs=gradeStats(s),open=TASKS.filter(t=>t.subject===s&&!t.done&&!t.skipped&&t.due&&t.due<addD(sod(new Date()),15)).length,f=L().f['subj:'+s],lists=new Set(items('mat').filter(m=>m.subject===s).map(m=>m.list)).size;
  const cls=items('class').filter(c=>c.subject===s);
  return`<button class="card scard" data-act="opensubj" data-s="${esc(s)}"><span class="scard-h"><b>${esc(s)}</b>${gs.avg!=null?`<span class="pill">${pct(gs.avg)}</span>`:''}</span>
  <span class="small muted">${cls.map(c=>`${TYPES[c.type]||c.type} ${DAYS[c.day]}`).join(' · ')||'No classes'}</span>
  <span class="scard-s">${gs.next?`<span>Next: <b>${esc(gs.next.title)}</b> · ${esc(gs.next.date)}</span>`:''}${gs.missing.length?`<span style="color:var(--warn)">${gs.missing.length} result${gs.missing.length>1?'s':''} to add</span>`:''}
  <span>${open} open task${open===1?'':'s'} in 2 weeks</span>${f&&f.n?`<span>Work takes ~${Math.round(factor(['subj:'+s])*100)}% of your estimates</span>`:''}${lists?`<span>${lists} list${lists>1?'s':''}</span>`:''}</span></button>`}
function prefText(r){if(!(r.prefDays&&r.prefDays.length)&&(!r.prefTime||r.prefTime==='any'))return'';
  return' · <span style="color:var(--acc2)">prefers '+[(r.prefDays||[]).map(d=>DAYS[d]).join(', '),r.prefTime&&r.prefTime!=='any'?r.prefTime+'s':''].filter(Boolean).join(', ')+(r.prefStrict?' only':'')+'</span>'}
function subjDetail(s){
  const cls=items('class').filter(c=>c.subject===s),rq=items('req').filter(r=>r.subject===s),gs=gradeStats(s),mats=items('mat').filter(m=>m.subject===s);
  const lf=L().f||{},lab=cls.some(c=>c.type==='L');
  // time predictions
  const rows=rq.map(r=>{const keys=['req:'+r.id,...subjKeys(s,r.type||'other')],pr=Math.max(5,Math.round(r.est*factor(keys)/5)*5),e=lf['req:'+r.id],av=avgActual('req:'+r.id);
    return`<tr><td>${esc(r.title)}</td><td class="num">${fmtDur(r.est)}</td><td class="num"><b>${fmtDur(pr)}</b></td><td class="num hm">${av?fmtDur(av):'—'}</td><td class="num">${e?e.n:0}</td></tr>`});
  for(const[ty,lab2]of[['task','Own deadlines'],['exam','Test prep']]){const e=lf['st:'+s+'|'+ty];if(e)rows.push(`<tr><td>${lab2}</td><td class="num">—</td><td class="num"><b>${Math.round(factor(['st:'+s+'|'+ty])*100)}%</b> of estimate</td><td class="num hm">—</td><td class="num">${e.n}</td></tr>`)}
  const recent=(L().log||[]).filter(x=>x.s===s).slice(0,6);
  // lists
  const byList={};for(const m of mats.sort((a,b)=>(a.ord||0)-(b.ord||0)))(byList[m.list||'List']=byList[m.list||'List']||[]).push(m);
  return`<div class="pg"><div><button class="btn sm g" data-act="subjback">‹ All subjects</button></div>
  <div class="ph"><div><h1>${esc(s)}</h1><div class="small muted">${cls.map(c=>`${TYPES[c.type]||c.type} ${DAYS[c.day]} ${esc(c.start)}${c.parity!=='all'?' ('+c.parity+')':''}`).join(' · ')||'No classes'}</div></div>
  <div class="acts" style="margin:0"><button class="btn sm" data-act="newtask" data-s="${esc(s)}">+ Deadline</button><button class="btn sm" data-act="newgrade" data-s="${esc(s)}">+ Test</button><button class="btn sm" data-act="upload" data-s="${esc(s)}">Upload list</button></div></div>

  <div class="card"><h2>Time predictions</h2><p class="small muted">Learned only from your own work in this subject, so a slow subject never inflates the others. Each finished task updates them.</p>
  ${rows.length?`<div class="scroll"><table class="tbl"><thead><tr><th>Work</th><th class="num">You estimate</th><th class="num">Planned now</th><th class="num hm">Avg real</th><th class="num">Done</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`:'<p class="small dimt">No requirements yet.</p>'}
  ${recent.length?`<p class="small muted" style="margin-top:12px">Recent: ${recent.map(x=>`${esc(x.d.slice(5))} ${esc(x.l||'')} <span class="dimt">${fmtDur(x.p)} → ${fmtDur(x.a)}</span>`).join(' · ')}</p>`:''}</div>

  <div class="card"><div class="ph"><h2>Requirements</h2><div class="acts" style="margin:0">${lab&&!rq.some(r=>r.rec==='before')?`<button class="btn sm" data-act="addpre" data-s="${esc(s)}">+ Pre-report</button>`:''}<button class="btn sm p" data-act="addreq" data-s="${esc(s)}">+ Requirement</button></div></div>
  ${rq.length?rq.map(r=>`<div class="row rq"><div><span class="pill">${RTYPES[r.type]||'Other'}</span> <b>${esc(r.title)}</b><div class="small muted">${reqDesc(r)} · est. ${fmtDur(r.est)}${prefText(r)}</div></div><button class="btn sm g" data-act="editreq" data-id="${r.id}">Edit</button></div>`).join(''):'<p class="small dimt">None yet. Requirements turn into tasks with deadlines automatically.</p>'}</div>

  <div class="card"><div class="ph"><div><h2>Tests &amp; grades</h2><p class="small muted" style="margin:2px 0 0">${gs.scored.length?`Weighted average <b style="color:var(--acc2)">${pct(gs.avg)}</b> from ${gs.scored.length} result${gs.scored.length>1?'s':''}`:'Add tests, colloquia and exams. Upcoming ones show on the calendar and get prep time scheduled.'}</p></div><button class="btn sm p" data-act="newgrade" data-s="${esc(s)}">+ Test</button></div>
  ${gs.all.length?`<div class="scroll"><table class="tbl"><thead><tr><th>Date</th><th>What</th><th class="num">Score</th><th class="num hm">%</th><th class="num hm">Weight</th><th></th></tr></thead><tbody>${gs.all.map(g=>{const sc=hasScore(g),past=g.date&&dueAt(g.date,g.time||'09:00')<new Date();
    return`<tr><td class="tm2">${esc(g.date||'—')}${g.time?' '+esc(g.time):''}</td><td><b>${esc(g.title)}</b> <span class="small muted">${GTYPES[g.type]||''}${+g.prep>0&&!past?' · prep '+fmtDur(+g.prep):''}</span></td><td class="num">${sc?`${+g.score} / ${+g.max}`:past?'<span style="color:var(--warn)">add result</span>':'<span class="dimt">upcoming</span>'}</td><td class="num hm">${sc&&+g.max>0?pct(+g.score/+g.max):'—'}</td><td class="num hm">${+g.weight||1}</td><td class="num"><button class="btn sm g" data-act="editgrade" data-id="${g.id}">Edit</button></td></tr>`}).join('')}</tbody></table></div>`:''}</div>

  <div class="card"><div class="ph"><div><h2>Lists</h2><p class="small muted" style="margin:2px 0 0">Lab lists, exercise sheets, topics. Upload a file or paste; each item can be ticked off. If an item's date matches a class, the matching report or pre-report shows its topic.</p></div><button class="btn sm p" data-act="upload" data-s="${esc(s)}">Upload list</button></div>
  ${Object.keys(byList).length?Object.entries(byList).map(([n,l])=>`<div class="lhead"><h3>${esc(n)}</h3><span class="small muted">${l.filter(m=>m.done).length}/${l.length} done</span><span class="sp"></span><button class="btn sm g" data-act="addmat" data-s="${esc(s)}" data-l="${esc(n)}">+ Item</button><button class="btn sm g d" data-act="dellist" data-s="${esc(s)}" data-l="${esc(n)}">Delete list</button></div>
    ${l.map(m=>`<label class="chk mrow"><input type="checkbox" data-mat="${m.id}"${m.done?' checked':''}><span><span class="${m.done?'dimt':''}">${esc(m.title)}</span>${m.notes?`<br><span class="small muted">${esc(m.notes)}</span>`:''}${/^https:\/\//.test(m.link||'')?` <a class="small" href="${esc(m.link)}" target="_blank" rel="noopener noreferrer">link</a>`:''}</span><span class="small muted mside">${m.date?esc(m.date):''} <button class="btn sm g" data-act="editmat" data-id="${m.id}">Edit</button></span></label>`).join('')}`).join(''):'<p class="small dimt">No lists yet.</p>'}</div></div>`;
}

/* ---------- dialogs ---------- */
function gradeModal(id,subj){
  const g=id?live(id):{subject:subj||'',type:'colloquium',date:dkey(addD(new Date(),7)),time:'09:15',max:100,score:'',weight:1,prep:180};
  if(!g)return;const past=g.date&&dueAt(g.date,g.time||'09:00')<new Date();
  openModal(`<h2>${id?'Edit':'New'} test</h2><div class="fg">
  <label class="f" style="grid-column:1/-1">Name<input id="gT" value="${esc(g.title||'')}" placeholder="e.g. Colloquium 1, Final exam" autofocus></label>
  <label class="f">Subject<select id="gS">${subjects().map(x=>`<option${x===g.subject?' selected':''}>${esc(x)}</option>`).join('')}</select></label>
  <label class="f">Type<select id="gK">${Object.entries(GTYPES).map(([k,n])=>`<option value="${k}"${g.type===k?' selected':''}>${n}</option>`).join('')}</select></label>
  <label class="f">Date<input id="gD" type="date" value="${esc(g.date||'')}"></label><label class="f">Time<input id="gH" type="time" value="${esc(g.time||'')}"></label>
  <label class="f">Score${past&&!hasScore(g)?' <span style="color:var(--warn)">(add it)</span>':''}<input id="gV" type="number" step="any" value="${esc(g.score??'')}" placeholder="blank until you know"></label>
  <label class="f">Out of<input id="gM" type="number" step="any" min="0" value="${esc(g.max??100)}"></label>
  <label class="f">Weight<input id="gW" type="number" step="any" min="0" value="${esc(g.weight??1)}"></label>
  <label class="f">Prep time to schedule (min)<input id="gP" type="number" min="0" step="15" value="${esc(g.prep??0)}"></label>
  <label class="f" style="grid-column:1/-1">Notes<input id="gN" value="${esc(g.notes||'')}" placeholder="Topics, room, allowed materials…"></label></div>
  <p class="small dimt">With prep time, Cadence schedules study sessions before the test. It learns how long test prep really takes you in this subject.</p>
  <div class="acts">${id?`<button class="btn d" data-act="delgrade" data-id="${id}">Delete</button>`:''}<span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn p" data-act="savegrade" data-id="${id||''}">Save</button></div>`)}
function uploadModal(s,list){
  const names=[...new Set(items('mat').filter(m=>m.subject===s).map(m=>m.list))];
  openModal(`<h2>Upload a list · ${esc(s)}</h2><p class="small muted">A CSV/TSV with a header (title, date, notes, link), a plain text file with one item per line, or JSON. Dates like 2026-10-14 or 14.10 are picked up automatically.</p>
  <div class="fg"><label class="f" style="grid-column:1/-1">List name<input id="luN" list="luNames" value="${esc(list||'')}" placeholder="e.g. Labs, Exercise sheets, Exam topics"><datalist id="luNames">${names.map(n=>`<option value="${esc(n)}">`).join('')}</datalist></label>
  <label class="f" style="grid-column:1/-1">File<input id="luF" type="file" accept=".csv,.tsv,.txt,.md,.json,text/plain,text/csv,application/json"></label>
  <label class="f" style="grid-column:1/-1">…or paste<textarea id="luT" rows="6" placeholder="Lab 1 Diode characteristics 14.10&#10;Lab 2 Transistor amplifier 28.10&#10;Lab 3 Op-amps 2026-11-11"></textarea></label></div>
  <div id="luP" class="small muted" style="margin-top:10px"></div>
  <div class="acts"><button class="btn" data-act="close">Cancel</button><button class="btn p" data-act="savelist" data-s="${esc(s)}" disabled id="luSave">Add items</button></div>`);
  UPL={s,items:[]};
}
let UPL=null;
function uplPreview(){if(!UPL)return;const it=parseList($('#luT')?.value||'');UPL.items=it;const p=$('#luP'),b=$('#luSave');
  if(!p)return;b.disabled=!it.length;
  p.innerHTML=it.length?`<b style="color:var(--ink)">${it.length} item${it.length>1?'s':''}</b> found: `+it.slice(0,6).map(x=>esc(x.title)+(x.date?' <span class="dimt">('+esc(x.date)+')</span>':'')).join(' · ')+(it.length>6?' …':''):'Nothing to add yet.'}
function matModal(id,s,list){const m=id?live(id):{subject:s,list,title:'',date:'',notes:'',link:''};if(!m)return;
  openModal(`<h2>${id?'Edit item':'New item'} · ${esc(m.list)}</h2><div class="fg"><label class="f" style="grid-column:1/-1">Title<input id="mmT" value="${esc(m.title)}" autofocus></label>
  <label class="f">Date<input id="mmD" type="date" value="${esc(m.date||'')}"></label><label class="f">Link (https)<input id="mmL" value="${esc(m.link||'')}"></label>
  <label class="f" style="grid-column:1/-1">Notes<input id="mmN" value="${esc(m.notes||'')}"></label></div>
  <div class="acts">${id?`<button class="btn d" data-act="delmat" data-id="${id}">Delete</button>`:''}<span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn p" data-act="savemat" data-id="${id||''}" data-s="${esc(m.subject)}" data-l="${esc(m.list)}">Save</button></div>`)}
function resultsHtml(){const miss=items('grade').filter(g=>g.date&&dueAt(g.date,g.time||'09:00')<new Date()&&!hasScore(g));
  return miss.length?`<div class="grp"><span>Results to add</span></div>`+miss.map(g=>`<div class="chk" style="grid-template-columns:1fr auto"><span>${esc(g.title)} <span class="small muted">· ${esc(short(g.subject))} · ${esc(g.date)}</span></span><button class="btn sm" data-act="editgrade" data-id="${g.id}">Add score</button></div>`).join(''):''}

/* ---------- actions ---------- */
Object.assign(ACT,{
  opensubj:b=>{UI.subj=b.dataset.s;render();window.scrollTo(0,0)},
  subjback:()=>{UI.subj=null;render();window.scrollTo(0,0)},
  newgrade:b=>gradeModal(null,b.dataset.s||UI.subj||subjects()[0]),
  editgrade:b=>gradeModal(b.dataset.id),
  savegrade:b=>{const t=val('gT');if(!t){$('#gT').focus();return}const id=b.dataset.id||'g'+uid(),old=live(id)||{};
    const sc=val('gV');put(id,{...old,kind:'grade',title:t,subject:val('gS'),type:val('gK'),date:val('gD'),time:val('gH'),score:sc===''?'':+sc,max:+val('gM')||100,weight:val('gW')===''?1:+val('gW'),prep:Math.max(0,+val('gP')||0),notes:val('gN')});closeModal()},
  delgrade:b=>{del(b.dataset.id);closeModal()},
  upload:b=>uploadModal(b.dataset.s),
  savelist:b=>{if(!UPL||!UPL.items.length)return;const s=b.dataset.s,list=val('luN')||'List',base=Math.max(0,...items('mat').filter(m=>m.subject===s&&m.list===list).map(m=>+m.ord||0));
    batch(()=>UPL.items.forEach((x,i)=>put('m'+uid(),{kind:'mat',subject:s,list,title:x.title,date:x.date||'',notes:x.notes||'',link:/^https:\/\//.test(x.link||'')?x.link:'',done:false,ord:base+i+1})));
    toast(UPL.items.length+' items added to '+list+'.');UPL=null;closeModal()},
  addmat:b=>matModal(null,b.dataset.s,b.dataset.l),editmat:b=>matModal(b.dataset.id),
  savemat:b=>{const t=val('mmT');if(!t){$('#mmT').focus();return}const id=b.dataset.id||'m'+uid(),old=live(id)||{kind:'mat',subject:b.dataset.s,list:b.dataset.l,done:false,ord:Date.now()};
    const ln=val('mmL');put(id,{...old,title:t,date:val('mmD'),notes:val('mmN'),link:/^https:\/\//.test(ln)?ln:''});closeModal()},
  delmat:b=>{del(b.dataset.id);closeModal()},
  dellist:b=>{if(!b.dataset.armed){b.dataset.armed='1';b.textContent='Tap again to delete';setTimeout(()=>{b.dataset.armed='';b.textContent='Delete list'},4000);return}
    batch(()=>items('mat').filter(m=>m.subject===b.dataset.s&&m.list===b.dataset.l).forEach(m=>del(m.id)))},
});
document.addEventListener('input',e=>{if(e.target.id==='luT')uplPreview()});
document.addEventListener('change',e=>{const el=e.target;
  if(el.id==='luF'&&el.files[0]){el.files[0].text().then(t=>{const ta=$('#luT');if(ta)ta.value=t;if(!val('luN'))$('#luN').value=el.files[0].name.replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ');uplPreview()})}
  if(el.dataset.mat){const m=live(el.dataset.mat);if(m)put(el.dataset.mat,{...m,done:el.checked})}
});
