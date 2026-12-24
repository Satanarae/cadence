/* Cadence · subjects.js · Subject pages: time predictions, requirements, tests & grades per part (lecture / class / lab),
   and materials (files you upload, web links, checklists). Everything is saved to subjects/<subject>.json in your data repo;
   uploaded files go to subjects/<subject>/files/. */
'use strict';
const GENERAL='_general';
const subjName=s=>s===GENERAL?'General':s;
const PART_OF={exam:'W',colloquium:'C',test:'C',quiz:'C',lab:'L',project:'L',other:'O'};
const MAXFILE=25*1024*1024;

/* ---------- data helpers ---------- */
const hasScore=g=>g.score!==''&&g.score!=null&&!isNaN(+g.score);
function wavg(list){let w=0,sum=0;for(const x of list){const wt=+x.weight||1;w+=wt;sum+=wt*(+x.score/+x.max)}return w?sum/w:null}
function partsOf(s){const p=[...new Set(items('class').filter(c=>c.subject===s).map(c=>c.type))].filter(t=>TYPES[t]&&t!=='O');return['W','C','L'].filter(t=>p.includes(t))}
function partFor(g,s){if(g.part)return g.part;const ps=partsOf(s||g.subject),d=PART_OF[g.type]||'O';return ps.includes(d)||!ps.length?d:ps[0]}
function gradeStats(s){
  const all=items('grade').filter(x=>x.subject===s).sort((a,b)=>String(a.date||'9').localeCompare(String(b.date||'9')));
  const sc=all.filter(x=>hasScore(x)&&+x.max>0),now=new Date(),byPart={};
  for(const g of all){const p=partFor(g,s);(byPart[p]=byPart[p]||[]).push(g)}
  const partAvg={};for(const p in byPart)partAvg[p]=wavg(byPart[p].filter(x=>hasScore(x)&&+x.max>0));
  return{all,scored:sc,avg:wavg(sc),byPart,partAvg,next:all.find(x=>x.date&&dueAt(x.date,x.time||'09:00')>=now&&!hasScore(x)),missing:all.filter(x=>x.date&&dueAt(x.date,x.time||'09:00')<now&&!hasScore(x))};
}
const pct=v=>v==null?'—':Math.round(v*100)+'%';
function subjKeys(s,type){return['st:'+s+'|'+type,'subj:'+s]}
function avgActual(key){const l=(L().log||[]).filter(x=>x.k===key);return l.length?l.reduce((a,x)=>a+x.a,0)/l.length:null}
const fsize=n=>!n?'':n<1024?n+' B':n<1048576?Math.round(n/1024)+' KB':(n/1048576).toFixed(1)+' MB';
const ext=m=>{const t=(m.mtype==='file'?(m.path||m.title):'').split('.').pop();return m.mtype==='link'?'LINK':m.mtype==='file'?(t&&t.length<=5?t.toUpperCase():'FILE'):'TODO'};
const host=u=>{try{return new URL(u).hostname.replace(/^www\./,'')}catch(e){return''}};
const okUrl=u=>/^https?:\/\/[^\s]+$/i.test(u||'');

/* ---------- parsing pasted links / checklists (CSV, lines, JSON) ---------- */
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
    return j.map(x=>typeof x==='string'?{title:x}:{title:x.title||x.name||x.topic||'',date:normDate(x.date||x.data||x.due),notes:x.notes||x.note||'',link:x.link||x.url||''}).filter(x=>x.title||x.link)}catch(e){}}
  const lines=txt.split(/\r?\n/).filter(l=>l.trim());
  const first=lines[0],delim=[',',';','\t'].map(d=>[d,first.split(d).length]).sort((a,b)=>b[1]-a[1])[0];
  const H={title:/^(title|name|topic|temat|nazwa|tytu[lł]|zadanie|task|item)$/i,date:/^(date|data|termin|deadline|due)$/i,notes:/^(notes?|uwagi|opis|description)$/i,link:/^(link|url|www|page)$/i};
  if(delim[1]>1){const hd=splitCSV(first,delim[0]),idx={};hd.forEach((h,i)=>{for(const k in H)if(H[k].test(h.trim())&&idx[k]==null)idx[k]=i});
    if(idx.title!=null||idx.link!=null){return lines.slice(1).map(l=>{const c=splitCSV(l,delim[0]);return{title:idx.title!=null?c[idx.title]||'':'',date:normDate(c[idx.date]),notes:idx.notes!=null?c[idx.notes]||'':'',link:idx.link!=null?c[idx.link]||'':''}}).filter(x=>x.title||x.link)}}
  return lines.map((l,i)=>{let s=l.replace(/^\s*(?:[-*•–]|\d+[.)]|\(\d+\))\s+/,'');const link=(s.match(/https?:\/\/\S+/)||[''])[0];if(link)s=s.replace(link,'');
    const dt=findDate(s);if(dt)s=s.replace(dt.raw,'');s=s.replace(/^[\s\-–—:;,|]+|[\s\-–—:;,|()]+$/g,'').replace(/\s{2,}/g,' ');
    return{title:s,date:dt?dt.d:'',notes:'',link}});
}

/* ---------- pages ---------- */
VIEWS.subjects=()=>{
  if(UI.subj&&isProj(UI.subj))return projDetail(UI.subj);
  if(UI.subj&&(subjects().includes(UI.subj)||UI.subj===GENERAL))return subjDetail(UI.subj);
  const gen=items('mat').filter(m=>m.subject===GENERAL);
  return`<div class="pg"><div class="ph"><div><h1>Subjects</h1><p class="muted small">Everything for each course in one place: requirements, time predictions, tests and grades, files and links.</p></div><div class="acts" style="margin:0"><button class="btn" data-act="newgrade">+ Test</button></div></div>
  <div class="card"><div class="ph"><div><h2>Find a file or link</h2></div></div><input id="msrch" type="search" placeholder="Search every subject's files and links…" autocomplete="off" value="${esc(UI.msq||'')}"><div id="msres">${searchHtml(UI.msq||'')}</div></div>
  <button class="card scard" data-act="opensubj" data-s="${GENERAL}"><span class="scard-h"><b>General</b><span class="pill">${gen.length} item${gen.length===1?'':'s'}</span></span><span class="small muted">Links and files not tied to one subject: USOS, e-portal, timetable, email…</span></button>
  <div class="ph" style="margin-top:6px"><h2>Projects</h2><button class="btn sm p" data-act="newproj">+ Project</button></div>
  <div class="sgrid">${projects().map(projCard).join('')||'<div class="card small muted">Your own projects: a home for their files, notes, deadlines and daily routines, split into pillars.</div>'}</div>
  <div class="ph" style="margin-top:6px"><h2>Courses</h2></div>
  <div class="sgrid">${subjects().map(subjCard).join('')||'<div class="card muted">Add classes in Monthly plan first.</div>'}</div></div>`};
function searchHtml(q){q=q.trim().toLowerCase();if(!q)return'';
  const r=items('mat').filter(m=>[m.title,m.notes,m.list,m.link,subjName(m.subject)].join(' ').toLowerCase().includes(q)).slice(0,30);
  return r.length?`<div class="mlist" style="margin-top:8px">${r.map(m=>matRow(m,true)).join('')}</div>`:'<p class="small dimt" style="margin-top:8px">Nothing found.</p>'}
function subjCard(s){
  const gs=gradeStats(s),open=TASKS.filter(t=>t.subject===s&&!t.done&&!t.skipped&&t.due&&t.due<addD(sod(new Date()),15)).length,f=L().f['subj:'+s];
  const mats=items('mat').filter(m=>m.subject===s),nf=mats.filter(m=>m.mtype==='file').length,nl=mats.filter(m=>m.mtype==='link').length;
  const cls=items('class').filter(c=>c.subject===s);
  return`<button class="card scard" data-act="opensubj" data-s="${esc(s)}"><span class="scard-h"><b>${esc(s)}</b>${gs.avg!=null?`<span class="pill">${pct(gs.avg)}</span>`:''}</span>
  <span class="small muted">${cls.map(c=>`${TYPES[c.type]||c.type} ${DAYS[c.day]}`).join(' · ')||'No classes'}</span>
  <span class="scard-s">${Object.keys(gs.partAvg).filter(p=>gs.partAvg[p]!=null).length?`<span>${Object.entries(gs.partAvg).filter(([,v])=>v!=null).map(([p,v])=>`${TYPES[p]} <b>${pct(v)}</b>`).join(' · ')}</span>`:''}
  ${gs.next?`<span>Next: <b>${esc(gs.next.title)}</b> · ${esc(gs.next.date)}</span>`:''}${gs.missing.length?`<span style="color:var(--warn)">${gs.missing.length} result${gs.missing.length>1?'s':''} to add</span>`:''}
  ${paceOf(s)&&paceOf(s).on?`<span>Pace <b>${fmtDur(paceOf(s).weekly)}</b> a week · ${fmtDur(doneThisWeek(s))} so far</span>`:''}<span>${open} open task${open===1?'':'s'} in 2 weeks</span>${f&&f.n?`<span>Work takes ~${Math.round(factor(['subj:'+s])*100)}% of your estimates</span>`:''}${nf||nl?`<span>${[nf?nf+' file'+(nf>1?'s':''):'',nl?nl+' link'+(nl>1?'s':''):''].filter(Boolean).join(' · ')}</span>`:''}</span></button>`}
function prefText(r){if(!(r.prefDays&&r.prefDays.length)&&(!r.prefTime||r.prefTime==='any'))return'';
  return' · <span style="color:var(--acc2)">prefers '+[(r.prefDays||[]).map(d=>DAYS[d]).join(', '),r.prefTime&&r.prefTime!=='any'?r.prefTime+'s':''].filter(Boolean).join(', ')+(r.prefStrict?' only':'')+'</span>'}
function matRow(m,showSubj){
  const sub=[showSubj?esc(subjName(m.subject))+' · '+esc(m.list||''):'',m.mtype==='link'?esc(host(m.link)):'',m.mtype==='file'?fsize(m.size):'',m.date?esc(m.date):'',m.notes?esc(m.notes):''].filter(Boolean).join(' · ');
  const open=m.mtype==='link'&&okUrl(m.link)?`<a class="btn sm" href="${esc(m.link)}" target="_blank" rel="noopener noreferrer">Open</a>`:m.mtype==='file'?`<button class="btn sm" data-act="openfile" data-id="${m.id}">Open</button>`:'';
  const lead=m.mtype==='item'||!m.mtype?`<input type="checkbox" data-mat="${m.id}"${m.done?' checked':''} aria-label="Done">`:`<span class="mt mt-${m.mtype}">${esc(ext(m))}</span>`;
  return`<div class="mrow2">${lead}<div class="mtx"><span class="${m.done?'dimt':''}">${esc(m.title||host(m.link)||'Untitled')}</span>${sub?`<span class="small muted">${sub}</span>`:''}</div><div class="mside">${open}<button class="btn sm g" data-act="editmat" data-id="${m.id}">Edit</button></div></div>`}
function subjDetail(s){
  const gen=s===GENERAL,cls=items('class').filter(c=>c.subject===s),rq=items('req').filter(r=>r.subject===s),gs=gradeStats(s),mats=items('mat').filter(m=>m.subject===s);
  const lf=L().f||{},lab=cls.some(c=>c.type==='L');
  const byF={};for(const m of mats.sort((a,b)=>(a.ord||0)-(b.ord||0)))(byF[m.list||'Materials']=byF[m.list||'Materials']||[]).push(m);
  const matsCard=`<div class="card"><div class="ph"><div><h2>Materials</h2><p class="small muted" style="margin:2px 0 0">${CFG?.token?'PDFs, slides, notes and web pages. Files are stored in your private data repo and open on every device.':'Links work now. To store files, connect sync in Settings, because files are kept in your private data repo.'}</p></div>
    <div class="acts" style="margin:0"><button class="btn sm" data-act="addlink" data-s="${esc(s)}">+ Link</button><button class="btn sm p" data-act="addfiles" data-s="${esc(s)}"${CFG?.token?'':' disabled'}>+ Files</button></div></div>
    ${Object.keys(byF).length?Object.entries(byF).map(([n,l])=>`<div class="lhead"><h3>${esc(n)}</h3><span class="small muted">${l.length}</span></div><div class="mlist">${l.map(m=>matRow(m)).join('')}</div>`).join(''):'<p class="small dimt">Nothing yet. Add lecture slides, lab instructions, the course page, the e-learning link…</p>'}</div>`;
  if(gen)return`<div class="pg"><div><button class="btn sm g" data-act="subjback">‹ All subjects</button></div><div class="ph"><div><h1>General</h1><div class="small muted">Links and files that aren't tied to one subject.</div></div></div>${matsCard}</div>`;
  const rows=rq.map(r=>{const keys=['req:'+r.id,...subjKeys(s,r.type||'other')],pr=Math.max(5,Math.round(r.est*factor(keys)/5)*5),e=lf['req:'+r.id],av=avgActual('req:'+r.id);
    return`<tr><td>${esc(r.title)}</td><td class="num">${fmtDur(r.est)}</td><td class="num"><b>${fmtDur(pr)}</b></td><td class="num hm">${av?fmtDur(av):'—'}</td><td class="num">${e?e.n:0}</td></tr>`});
  for(const[ty,lab2]of[['task','Own deadlines'],['exam','Test prep']]){const e=lf['st:'+s+'|'+ty];if(e)rows.push(`<tr><td>${lab2}</td><td class="num">—</td><td class="num"><b>${Math.round(factor(['st:'+s+'|'+ty])*100)}%</b></td><td class="num hm">—</td><td class="num">${e.n}</td></tr>`)}
  const recent=(L().log||[]).filter(x=>x.s===s).slice(0,6);
  const own=partsOf(s),partOrder=['W','C','L','O'].filter(p=>gs.byPart[p]||own.includes(p));for(const p of partOrder)gs.byPart[p]=gs.byPart[p]||[];
  const gradeTable=list=>`<div class="scroll"><table class="tbl"><thead><tr><th>Date</th><th>What</th><th class="num">Score</th><th class="num hm">%</th><th class="num hm">Weight</th><th></th></tr></thead><tbody>${list.map(g=>{const sc=hasScore(g),past=g.date&&dueAt(g.date,g.time||'09:00')<new Date();
    return`<tr><td class="tm2">${esc(g.date||'—')}${g.time?' '+esc(g.time):''}</td><td><b>${esc(g.title)}</b> <span class="small muted">${GTYPES[g.type]||''}${+g.prep>0&&!past?' · prep '+fmtDur(+g.prep):''}</span></td><td class="num">${sc?`${+g.score} / ${+g.max}`:past?'<span style="color:var(--warn)">add result</span>':'<span class="dimt">upcoming</span>'}</td><td class="num hm">${sc&&+g.max>0?pct(+g.score/+g.max):'—'}</td><td class="num hm">${+g.weight||1}</td><td class="num"><button class="btn sm g" data-act="editgrade" data-id="${g.id}">Edit</button></td></tr>`}).join('')}</tbody></table></div>`;
  return`<div class="pg"><div><button class="btn sm g" data-act="subjback">‹ All subjects</button></div>
  <div class="ph"><div><h1>${esc(s)}</h1><div class="small muted">${cls.map(c=>`${TYPES[c.type]||c.type} ${DAYS[c.day]} ${esc(c.start)}${c.parity!=='all'?' ('+c.parity+')':''}`).join(' · ')||'No classes'}</div></div>
  <div class="acts" style="margin:0"><button class="btn sm" data-act="newtask" data-s="${esc(s)}">+ Deadline</button><button class="btn sm" data-act="newgrade" data-s="${esc(s)}">+ Test</button><button class="btn sm" data-act="addfiles" data-s="${esc(s)}"${CFG?.token?'':' disabled'}>+ Files</button></div></div>

  ${paceCard(s)}
  <div class="card"><div class="ph"><div><h2>Tests &amp; grades</h2><p class="small muted" style="margin:2px 0 0">${gs.scored.length?`Overall <b style="color:var(--acc2)">${pct(gs.avg)}</b> from ${gs.scored.length} result${gs.scored.length>1?'s':''}. Each part is averaged separately below.`:'Add tests, colloquia, exams and lab grades. Upcoming ones show on the calendar and get prep time scheduled.'}</p></div><button class="btn sm p" data-act="newgrade" data-s="${esc(s)}">+ Test</button></div>
  ${partOrder.length?`<div class="parts">${partOrder.map(p=>`<div class="part"><span class="small muted">${TYPES[p]}</span><b>${pct(gs.partAvg[p])}</b><span class="small dimt">${gs.byPart[p].filter(hasScore).length}/${gs.byPart[p].length} graded</span></div>`).join('')}</div>`:''}
  ${partOrder.map(p=>`<div class="lhead"><h3>${TYPES[p]}</h3><span class="small muted">${gs.partAvg[p]!=null?'average '+pct(gs.partAvg[p]):'no results yet'}</span><span class="sp"></span><button class="btn sm g" data-act="newgrade" data-s="${esc(s)}" data-p="${p}">+ ${TYPES[p]} grade</button></div>${gs.byPart[p].length?gradeTable(gs.byPart[p]):'<p class="small dimt" style="margin:2px 0 8px">Nothing yet.</p>'}`).join('')}</div>

  ${matsCard}

  <div class="card"><div class="ph"><h2>Requirements</h2><div class="acts" style="margin:0">${lab&&!rq.some(r=>r.rec==='before')?`<button class="btn sm" data-act="addpre" data-s="${esc(s)}">+ Pre-report</button>`:''}<button class="btn sm p" data-act="addreq" data-s="${esc(s)}">+ Requirement</button></div></div>
  ${rq.length?rq.map(r=>`<div class="row rq"><div><span class="pill">${RTYPES[r.type]||'Other'}</span> <b>${esc(r.title)}</b><div class="small muted">${reqDesc(r)} · est. ${fmtDur(r.est)}${prefText(r)}</div></div><button class="btn sm g" data-act="editreq" data-id="${r.id}">Edit</button></div>`).join(''):'<p class="small dimt">None yet. Requirements turn into tasks with deadlines automatically.</p>'}</div>

  <div class="card"><h2>Time predictions</h2><p class="small muted">Learned only from your own work in this subject, so a slow subject never inflates the others.</p>
  ${rows.length?`<div class="scroll"><table class="tbl"><thead><tr><th>Work</th><th class="num">You estimate</th><th class="num">Planned now</th><th class="num hm">Avg real</th><th class="num">Done</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`:'<p class="small dimt">No requirements yet.</p>'}
  ${recent.length?`<p class="small muted" style="margin-top:12px">Recent: ${recent.map(x=>`${esc(x.d.slice(5))} ${esc(x.l||'')} <span class="dimt">${fmtDur(x.p)} → ${fmtDur(x.a)}</span>`).join(' · ')}</p>`:''}</div></div>`;
}

/* ---------- dialogs ---------- */
function gradeModal(id,subj,part){
  const s0=subj||subjects()[0]||'';
  const g=id?live(id):{subject:s0,type:part==='L'?'lab':part==='W'?'exam':'colloquium',date:dkey(addD(new Date(),7)),time:'09:15',max:100,score:'',weight:1,prep:part==='L'?0:180,part:part||''};
  if(!g)return;const past=g.date&&dueAt(g.date,g.time||'09:00')<new Date(),pt=partFor(g,g.subject);
  openModal(`<h2>${id?'Edit':'New'} test or grade</h2><div class="fg">
  <label class="f" style="grid-column:1/-1">Name<input id="gT" value="${esc(g.title||'')}" placeholder="e.g. Colloquium 1, Final exam, Lab 3 report grade" autofocus></label>
  <label class="f">Subject<select id="gS">${subjects().map(x=>`<option${x===g.subject?' selected':''}>${esc(x)}</option>`).join('')}</select></label>
  <label class="f">Part of the course<select id="gR">${['W','C','L','O'].map(p=>`<option value="${p}"${pt===p?' selected':''}>${TYPES[p]}</option>`).join('')}</select></label>
  <label class="f">Type<select id="gK">${Object.entries(GTYPES).map(([k,n])=>`<option value="${k}"${g.type===k?' selected':''}>${n}</option>`).join('')}</select></label>
  <label class="f">Date<input id="gD" type="date" value="${esc(g.date||'')}"></label><label class="f">Time<input id="gH" type="time" value="${esc(g.time||'')}"></label>
  <label class="f">Score${past&&!hasScore(g)?' <span style="color:var(--warn)">(add it)</span>':''}<input id="gV" type="number" step="any" value="${esc(g.score??'')}" placeholder="blank until you know"></label>
  <label class="f">Out of<input id="gM" type="number" step="any" min="0" value="${esc(g.max??100)}"></label>
  <label class="f">Weight<input id="gW" type="number" step="any" min="0" value="${esc(g.weight??1)}"></label>
  <label class="f">Prep time to schedule (min)<input id="gP" type="number" min="0" step="15" value="${esc(g.prep??0)}"></label>
  <label class="f" style="grid-column:1/-1">Notes<input id="gN" value="${esc(g.notes||'')}" placeholder="Topics, room, allowed materials…"></label></div>
  <p class="small dimt">The part decides which average it counts towards (lecture, class or lab). With prep time, Cadence schedules study sessions before the date.</p>
  <div class="acts">${id?`<button class="btn d" data-act="delgrade" data-id="${id}">Delete</button>`:''}<span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn p" data-act="savegrade" data-id="${id||''}">Save</button></div>`)}
const folders=s=>[...new Set(items('mat').filter(m=>m.subject===s).map(m=>m.list).filter(Boolean))];
const folderField=(s,v)=>isProj(s)?`<label class="f">Pillar<select id="mfF">${pillarsOf(s).map(p=>`<option${p===v?' selected':''}>${esc(p)}</option>`).join('')}</select></label>`:`<label class="f">Folder<input id="mfF" list="mfFl" value="${esc(v||'')}" placeholder="e.g. Lectures, Labs, Exam"><datalist id="mfFl">${['Lectures','Labs','Exercises','Exam','Course pages',...folders(s)].filter((x,i,a)=>a.indexOf(x)===i).map(n=>`<option value="${esc(n)}">`).join('')}</datalist></label>`;
function filesModal(s,f0){
  openModal(`<h2>Add files · ${esc(subjName(s))}</h2><p class="small muted">PDFs, slides, documents, images, up to 25 MB each. They're uploaded to your private data repo, under <code>subjects/${esc(slug(s))}/files/</code>.</p>
  <div class="fg">${folderField(s,f0||'')}<label class="f" style="grid-column:1/-1">Files<input id="mfX" type="file" multiple></label></div>
  <div id="mfP" class="small muted" style="margin-top:10px"></div>
  <div class="acts"><button class="btn" data-act="close">Cancel</button><button class="btn p" data-act="savefiles" data-s="${esc(s)}" id="mfGo" disabled>Upload</button></div>`)}
function linkModal(s,f0){
  openModal(`<h2>Add a link · ${esc(subjName(s))}</h2><div class="fg">
  <label class="f" style="grid-column:1/-1">Address<input id="mlU" type="url" placeholder="https://…" autofocus></label>
  <label class="f">Name<input id="mlT" placeholder="e.g. Course page, Lecture recordings"></label>${folderField(s,f0||'Course pages')}
  <label class="f" style="grid-column:1/-1">Notes<input id="mlN"></label></div>
  <details style="margin-top:12px"><summary class="small muted" style="cursor:pointer">Add several at once</summary><textarea id="mlB" rows="5" style="margin-top:8px" placeholder="Course page https://…&#10;Lab instructions https://…"></textarea><p class="small dimt">One per line: a name and an address. A CSV with title and link columns works too.</p></details>
  <div class="acts"><button class="btn" data-act="close">Cancel</button><button class="btn p" data-act="savelink" data-s="${esc(s)}">Add</button></div>`)}
function matModal(id){const m=live(id);if(!m)return;
  openModal(`<h2>Edit ${m.mtype==='file'?'file':m.mtype==='link'?'link':'item'}</h2><div class="fg"><label class="f" style="grid-column:1/-1">Name<input id="mmT" value="${esc(m.title)}" autofocus></label>
  ${m.mtype==='link'||!m.mtype||m.mtype==='item'?`<label class="f" style="grid-column:1/-1">Address<input id="mmL" value="${esc(m.link||'')}" placeholder="https://…"></label>`:`<p class="small muted" style="grid-column:1/-1">Stored as <code>${esc(m.path)}</code> · ${fsize(m.size)}</p>`}
  ${folderField(m.subject,m.list)}<label class="f">Date<input id="mmD" type="date" value="${esc(m.date||'')}"></label>
  <label class="f" style="grid-column:1/-1">Notes<input id="mmN" value="${esc(m.notes||'')}"></label></div>
  <div class="acts"><button class="btn d" data-act="delmat" data-id="${id}">${m.mtype==='file'?'Delete file':'Delete'}</button><span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn p" data-act="savemat" data-id="${id}">Save</button></div>`)}
let FURL=null;
async function openFile(id){const m=live(id);if(!m||!m.path)return;
  openModal(`<h2>${esc(m.title)}</h2><p class="small muted" id="ofS">Opening…</p><div id="ofV"></div>`,true);
  try{const blob=await getFileBlob(m.path,m.mime,m.sha);if(FURL)URL.revokeObjectURL(FURL);FURL=URL.createObjectURL(blob);
    const nm=m.path.split('/').pop(),pdf=/pdf/.test(blob.type),img=/^image\//.test(blob.type);
    $('#ofS').innerHTML=`${fsize(blob.size)} · saved on this device for offline use`;
    $('#ofV').innerHTML=(img?`<img src="${FURL}" alt="" style="max-width:100%;border-radius:10px;margin-top:10px">`:pdf&&innerWidth>700?`<iframe src="${FURL}" title="${esc(m.title)}" style="width:100%;height:70dvh;border:1px solid var(--ln);border-radius:10px;margin-top:10px;background:#fff"></iframe>`:'')+
      `<div class="acts"><a class="btn" href="${FURL}" download="${esc(nm)}">Download</a><a class="btn p" href="${FURL}" target="_blank" rel="noopener">Open in new tab</a></div>`}
  catch(e){const st=$('#ofS');if(st){st.textContent='Could not open: '+(e.message||e);st.style.color='var(--due)'}}}
function resultsHtml(){const miss=items('grade').filter(g=>g.date&&dueAt(g.date,g.time||'09:00')<new Date()&&!hasScore(g));
  return miss.length?`<div class="grp"><span>Results to add</span></div>`+miss.map(g=>`<div class="chk" style="grid-template-columns:1fr auto"><span>${esc(g.title)} <span class="small muted">· ${esc(short(g.subject))} · ${TYPES[partFor(g)]||''} · ${esc(g.date)}</span></span><button class="btn sm" data-act="editgrade" data-id="${g.id}">Add score</button></div>`).join(''):''}

/* ---------- actions ---------- */
function nextOrd(s,f){return Math.max(0,...items('mat').filter(m=>m.subject===s&&m.list===f).map(m=>+m.ord||0))+1}
Object.assign(ACT,{
  opensubj:b=>{UI.subj=b.dataset.s;render();window.scrollTo(0,0)},
  subjback:()=>{UI.subj=null;render();window.scrollTo(0,0)},
  newgrade:b=>gradeModal(null,b.dataset.s||(UI.subj!==GENERAL&&UI.subj)||subjects()[0],b.dataset.p),
  editgrade:b=>gradeModal(b.dataset.id),
  savegrade:b=>{const t=val('gT');if(!t){$('#gT').focus();return}const id=b.dataset.id||'g'+uid(),old=live(id)||{};
    const sc=val('gV');put(id,{...old,kind:'grade',title:t,subject:val('gS'),part:val('gR'),type:val('gK'),date:val('gD'),time:val('gH'),score:sc===''?'':+sc,max:+val('gM')||100,weight:val('gW')===''?1:+val('gW'),prep:Math.max(0,+val('gP')||0),notes:val('gN')});closeModal()},
  delgrade:b=>{del(b.dataset.id);closeModal()},
  addfiles:b=>filesModal(b.dataset.s,b.dataset.l),
  addlink:b=>linkModal(b.dataset.s,b.dataset.l),
  savelink:b=>{const s=b.dataset.s,f=val('mfF')||'Links',bulk=parseList(val('mlB')).filter(x=>okUrl(x.link));let list=[];
    const u=val('mlU');if(u){if(!okUrl(u)){$('#mlU').focus();toast('Use a full address starting with https://');return}list.push({title:val('mlT'),link:u,notes:val('mlN')})}
    list=list.concat(bulk);if(!list.length){$('#mlU').focus();return}let o=nextOrd(s,f);
    batch(()=>list.forEach(x=>put('m'+uid(),{kind:'mat',mtype:'link',subject:s,list:f,title:x.title||host(x.link),link:x.link,notes:x.notes||'',date:x.date||'',ord:o++})));
    toast(list.length>1?list.length+' links added.':'Link added.');closeModal()},
  savefiles:async b=>{const s=b.dataset.s,f=val('mfF')||'Files',fl=[...($('#mfX')?.files||[])];if(!fl.length)return;
    const big=fl.filter(x=>x.size>MAXFILE);if(big.length){$('#mfP').textContent=big.map(x=>x.name).join(', ')+' is over 25 MB. Add a link to it instead.';return}
    b.disabled=true;const p=$('#mfP');let o=nextOrd(s,f),done=0;
    for(const file of fl){p.textContent=`Uploading ${done+1} of ${fl.length}: ${file.name}…`;
      const safe=file.name.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w.\-]+/g,'_').replace(/_+/g,'_')||'file';
      try{const r=await putFile(`subjects/${slug(s)}/files/${safe}`,file);
        put('m'+uid(),{kind:'mat',mtype:'file',subject:s,list:f,title:file.name.replace(/\.[^.]+$/,''),path:r.path,sha:r.sha,size:file.size,mime:file.type||'',date:dkey(new Date()),notes:'',ord:o++});done++}
      catch(e){p.textContent=`${file.name}: ${e.message||e}`;p.style.color='var(--due)';b.disabled=false;return}}
    toast(done+' file'+(done>1?'s':'')+' uploaded.');closeModal()},
  openfile:b=>openFile(b.dataset.id),
  editmat:b=>matModal(b.dataset.id),
  savemat:b=>{const id=b.dataset.id,m=live(id);if(!m)return;const t=val('mmT');if(!t){$('#mmT').focus();return}
    const patch={title:t,list:val('mfF')||m.list,date:val('mmD'),notes:val('mmN')};
    if(m.mtype!=='file'){const ln=val('mmL');if(ln&&!okUrl(ln)){toast('Use a full address starting with https://');return}patch.link=ln;if(ln&&(!m.mtype||m.mtype==='item'))patch.mtype=m.mtype||'item'}
    put(id,{...m,...patch});closeModal()},
  delmat:async b=>{const id=b.dataset.id,m=live(id);if(!m)return;
    if(m.mtype==='file'&&m.path){if(!b.dataset.armed){b.dataset.armed='1';b.textContent='Tap again: delete from your repo';return}
      b.disabled=true;try{await delFile(m.path)}catch(e){toast('Could not delete the file: '+(e.message||e));b.disabled=false;return}}
    del(id);closeModal()},
});
document.addEventListener('input',e=>{if(e.target.id==='msrch'){UI.msq=e.target.value;const r=$('#msres');if(r)r.innerHTML=searchHtml(UI.msq)}});
document.addEventListener('change',e=>{const el=e.target;
  if(el.id==='gR'){const k=$('#gK'),p=$('#gP');if(k)k.value={L:'lab',W:'exam',C:'colloquium',O:'other'}[el.value];if(p&&el.value==='L'&&+p.value===180)p.value=0}
  if(el.id==='mfX'){const fl=[...el.files],p=$('#mfP'),g=$('#mfGo');if(p)p.textContent=fl.length?fl.map(f=>f.name+' ('+fsize(f.size)+')').join(' · '):'';if(g){g.disabled=!fl.length;g.textContent=fl.length>1?'Upload '+fl.length+' files':'Upload'}}
  if(el.dataset.mat){const m=live(el.dataset.mat);if(m)put(el.dataset.mat,{...m,done:el.checked})}
});

/* ================= projects (your own "subjects") ================= */
const pillarsOf=n=>{const p=items('proj').find(x=>x.name===n);return p&&p.pillars&&p.pillars.length?p.pillars:['Notes']};
const PILLAR_TEMPLATES=[['Signal & code','Foundation & paper','Build & log'],['Plan','Build','Review'],['Research','Write','Ship']];
const ANCHORS={morning:'First thing in the day (floats)',evening:'Last thing before wind-down',time:'At a set time',any:'Any time that day'};
function minsBy(subj,days){const t0=sod(new Date());let m=0;for(let i=0;i<days;i++)for(const x of wsDay(dkey(addD(t0,-i))))if(x.j===subj)m+=x.b-x.a;return m}
function streak(r){const t0=sod(new Date()),days=(r.days&&r.days.length?r.days:[0,1,2,3,4,5,6]).map(Number);let n=0;
  for(let i=0;i<90;i++){const d=addD(t0,-i),k=dkey(d);const st=live('rt_'+r.id+'_'+k8(k));if(!days.includes(dow(d))||isOff(d)||(r.from&&k<r.from)){if(st&&st.done&&!st.skipped)n++;continue}
    if(st&&st.done&&!st.skipped)n++;else if(i===0)continue;else break}
  return n}
const rtnInst=(r,k)=>'rt_'+r.id+'_'+k8(k),rtnGet=id=>{const r=live(id);return r&&{...r,id}};
function rtnDesc(r){const days=(r.days&&r.days.length?r.days:[0,1,2,3,4,5,6]).map(Number);
  return`${fmtDur(+r.dur||30)} · ${r.anchor==='time'?'at '+esc(r.time||'08:00'):(ANCHORS[r.anchor||'morning']||'').toLowerCase()} · ${days.length===7?'every day':days.length===5&&!days.includes(5)&&!days.includes(6)?'weekdays':days.map(d=>DAYS[d]).join(', ')}`}
function rtnRow(r){const st=streak(r);return`<div class="row rq"><div><b>${esc(r.title)}</b>${r.subject?` <span class="small muted">· ${esc(r.subject)}</span>`:''}<div class="small muted">${rtnDesc(r)}${st?` · <span style="color:var(--acc2)">${st}-day streak</span>`:''}</div></div><div class="acts" style="margin:0;gap:6px">${rtnToday(r)}<button class="btn sm" data-act="rtnlog" data-id="${r.id}" title="Log a session for any day, planned or not">Log</button><button class="btn sm g" data-act="editrtn" data-id="${r.id}">Edit</button></div></div>`}
function rtnToday(r){const t=TMAP[rtnInst(r,dkey(new Date()))];if(t&&t.run)return`<button class="btn sm" data-act="end" data-id="${t.id}">End</button>`;if(t&&t.done)return'';return`<button class="btn sm p" data-act="rtnstart" data-id="${r.id}" title="${t?'Start now':'Not planned today: start it anyway'}">Start</button>`}
/* Log a routine session on any of the last 7 days, even one where it wasn't planned (a day off, another weekday). */
function rtnLogModal(id){const r=live(id);if(!r)return;const now=new Date(),min=dkey(addD(sod(now),-7));
  openModal(`<h2>Log ${esc(r.title)}</h2><p class="small muted">Counts even on days it wasn't planned, like days off or weekdays it doesn't run.</p><div class="fg">
  <label class="f">Day<input id="rlD" type="date" min="${min}" max="${dkey(now)}" value="${dkey(now)}"></label>
  <label class="f">Finished at<input id="rlE" type="time" value="${fmtT(dm(now))}"></label>
  <label class="f">Minutes<input id="rlM" type="number" min="5" step="5" value="${+r.dur||30}" autofocus></label></div>
  <div class="chips">${[15,30,45,60].map(m=>`<button class="chip" data-act="setv" data-t="rlM" data-v="${m}">${fmtDur(m)}</button>`).join('')}</div>
  <div class="acts"><button class="btn" data-act="close">Cancel</button><button class="btn p" data-act="rtnsavelog" data-id="${esc(id)}">Log it</button></div>`)}
function rtnEnsure(r,k){const id=rtnInst(r,k);if(!TMAP[id]){QUIET=true;put(id,{kind:'inst',...(live(id)||{}),extra:true});QUIET=false;refresh()}return TMAP[id]}
Object.assign(ACT,{
  rtnlog:b=>rtnLogModal(b.dataset.id),
  rtnstart:b=>{const r=rtnGet(b.dataset.id);if(!r)return;const t=rtnEnsure(r,dkey(new Date()));if(t)startTimer(t.id)},
  rtnsavelog:b=>{const r=rtnGet(b.dataset.id);if(!r)return;const k=val('rlD'),v=Math.max(0,+val('rlM')||0),e=val('rlE')||'12:00',now=new Date();
    if(!k||k<dkey(addD(sod(now),-7))||k>dkey(now)){toast('Pick a day within the last week.');return}if(v<5){toast('Log at least 5 minutes.');return}
    closeModal();const t=rtnEnsure(r,k);if(!t)return;let end=+parseD(k)+toMin(e)*60000;if(end>+now)end=+now;
    QUIET=true;recordWork(t,end-v*60000,end,'done');setTask(t.id,{done:true,skipped:false,doneAt:t.doneAt||k,logged:t.logged+v});observe(t.keys,t.est,t.logged+v,t.title);QUIET=false;refresh();
    toast(`Logged ${fmtDur(v)} of ${r.title}${t.extra?' (an unplanned day)':''}.`)}
});
function routinesCard(){const rs=items('rtn');return`<div class="card"><div class="ph"><div><h2>Daily routines</h2><p class="small muted" style="margin:2px 0 0">Fixed daily work, e.g. a 30-minute project sprint first thing every morning. Skipped on days off.</p></div><button class="btn sm p" data-act="addrtn">+ Routine</button></div>${rs.map(rtnRow).join('')||'<p class="small dimt">None yet.</p>'}</div>`}
function projCard(p){const n=p.name,open=TASKS.filter(t=>t.subject===n&&!t.done&&!t.routine&&!t.skipped).sort(byDue),rs=items('rtn').filter(r=>r.subject===n),notes=items('note').filter(x=>x.subject===n).length,mats=items('mat').filter(x=>x.subject===n).length,wk=minsBy(n,7);
  return`<button class="card scard" data-act="opensubj" data-s="${esc(n)}"><span class="scard-h"><b>${esc(n)}</b>${wk?`<span class="pill">${fmtDur(wk)} this week</span>`:''}</span>${p.desc?`<span class="small muted">${esc(p.desc.slice(0,90))}</span>`:''}
  <span class="chips" style="margin:0">${(p.pillars||[]).map(x=>`<span class="pill" style="background:var(--s3);color:var(--mute)">${esc(x)}</span>`).join('')}</span>
  <span class="scard-s">${open[0]?`<span>Next: <b>${esc(open[0].title)}</b> · ${relDue(open[0].due)}</span>`:''}${rs.map(r=>`<span>${esc(r.title)} · ${rtnDesc(r)}</span>`).join('')}<span>${notes} note${notes===1?'':'s'} · ${mats} file${mats===1?'':'s'}/link${mats===1?'':'s'}</span></span></button>`}
function noteRow(n){const body=String(n.body||'').replace(/\s+/g,' ').trim();return`<button class="mrow2 nrow" data-act="editnote" data-id="${n.id}"><span class="mt mt-note">NOTE</span><span class="mtx"><span>${esc(n.title||'Untitled')}</span><span class="small muted">${esc(body.slice(0,110))}${body.length>110?'…':''}</span></span><span class="small dimt mside">${n.u?new Date(n.u).toLocaleDateString([], {day:'numeric',month:'short'}):''}</span></button>`}
function projDetail(n){const p=items('proj').find(x=>x.name===n)||{name:n,pillars:[]},pills=pillarsOf(n);
  const open=TASKS.filter(t=>t.subject===n&&!t.routine&&!t.skipped&&(!t.done||t.doneAt>=dkey(addD(new Date(),-7)))).sort(byDue),rs=items('rtn').filter(r=>r.subject===n);
  const notes=items('note').filter(x=>x.subject===n).sort((a,b)=>(b.u||0)-(a.u||0)),mats=items('mat').filter(x=>x.subject===n).sort((a,b)=>(a.ord||0)-(b.ord||0));
  const other=[...new Set([...notes,...mats].map(x=>x.list).filter(l=>l&&!pills.includes(l)))];
  const pill=(name,i)=>{const ns=notes.filter(x=>(x.list||pills[0])===name),ms=mats.filter(x=>(x.list||pills[0])===name);
    return`<div class="card pillar"><div class="ph"><div><span class="small muted">Pillar ${i+1}</span><h2>${esc(name)}</h2></div><div class="acts" style="margin:0"><button class="btn sm" data-act="addnote" data-s="${esc(n)}" data-l="${esc(name)}">+ Note</button><button class="btn sm" data-act="addlink" data-s="${esc(n)}" data-l="${esc(name)}">+ Link</button><button class="btn sm" data-act="addfiles" data-s="${esc(n)}" data-l="${esc(name)}"${CFG?.token?'':' disabled'}>+ Files</button></div></div>
    ${ns.length||ms.length?`<div class="mlist">${ns.map(noteRow).join('')}${ms.map(m=>matRow(m)).join('')}</div>`:'<p class="small dimt">Nothing here yet.</p>'}</div>`};
  return`<div class="pg"><div><button class="btn sm g" data-act="subjback">‹ All subjects &amp; projects</button></div>
  <div class="ph"><div><span class="small muted">Project</span><h1>${esc(n)}</h1>${p.desc?`<p class="muted small" style="max-width:640px">${esc(p.desc)}</p>`:''}</div>
  <div class="acts" style="margin:0">${okUrl(p.repo)?`<a class="btn sm" href="${esc(p.repo)}" target="_blank" rel="noopener noreferrer">Repository</a>`:''}<button class="btn sm" data-act="editproj" data-id="${p.id}">Edit project</button><button class="btn sm" data-act="newtask" data-s="${esc(n)}">+ Deadline</button><button class="btn sm p" data-act="addrtn" data-s="${esc(n)}">+ Routine</button></div></div>
  <div class="kpis"><div class="kpi"><span class="small muted">This week</span><b>${fmtDur(minsBy(n,7))}</b></div><div class="kpi"><span class="small muted">Last 4 weeks</span><b>${fmtDur(minsBy(n,28))}</b></div>${rs.map(r=>`<div class="kpi"><span class="small muted">${esc(r.title)}</span><b>${streak(r)} day${streak(r)===1?'':'s'}</b><span class="small dimt">current streak</span></div>`).join('')}</div>
  <div class="cols2"><div class="card"><div class="ph"><h2>Daily routines</h2><button class="btn sm" data-act="addrtn" data-s="${esc(n)}">+ Routine</button></div>${rs.map(rtnRow).join('')||'<p class="small dimt">E.g. a 30-minute sprint first thing every morning.</p>'}</div>
  <div class="card"><div class="ph"><h2>Deadlines</h2><button class="btn sm" data-act="newtask" data-s="${esc(n)}">+ Deadline</button></div>${open.length?open.map(t=>`<button class="irow" data-act="task" data-id="${esc(t.id)}"><span class="${t.done?'dimt':''}">${esc(t.title)}</span><span class="small muted">${t.done?'done':relDue(t.due)} · ${fmtDur(t.logged)} of ~${fmtDur(t.pred)}</span></button>`).join(''):'<p class="small dimt">No deadlines.</p>'}</div></div>
  ${pills.map(pill).join('')}${other.map((o,i)=>pill(o,pills.length+i)).join('')}</div>`}

function projModal(id){const p=id?live(id):{name:'',pillars:[],repo:'',desc:''};if(!p)return;
  openModal(`<h2>${id?'Edit project':'New project'}</h2><div class="fg">
  <label class="f" style="grid-column:1/-1">Name<input id="pjN" value="${esc(p.name)}" placeholder="e.g. Neuroengineering" autofocus></label>
  <label class="f" style="grid-column:1/-1">Pillars, one per line<textarea id="pjP" rows="4" placeholder="Signal &amp; code&#10;Foundation &amp; paper&#10;Build &amp; log">${esc((p.pillars||[]).join('\n'))}</textarea></label></div>
  <div class="chips">${PILLAR_TEMPLATES.map((t,i)=>`<button type="button" class="chip" data-act="pjtpl" data-i="${i}">${esc(t.join(' · '))}</button>`).join('')}</div>
  <div class="fg"><label class="f" style="grid-column:1/-1">Repository or main link (optional)<input id="pjR" value="${esc(p.repo||'')}" placeholder="https://github.com/you/project"></label>
  <label class="f" style="grid-column:1/-1">What it's about<input id="pjD" value="${esc(p.desc||'')}"></label></div>
  <p class="small dimt">Files you add live in your private data repo under <code>subjects/${esc(slug(p.name||'project'))}/files/</code>; notes and links in <code>subjects/${esc(slug(p.name||'project'))}.json</code>.</p>
  <div class="acts">${id?`<button class="btn d" data-act="delproj" data-id="${id}">Delete project</button>`:''}<span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn p" data-act="saveproj" data-id="${id||''}">Save</button></div>`)}
function noteModal(id,s,list){const n=id?live(id):{subject:s,list:list||pillarsOf(s)[0],title:'',body:''};if(!n)return;
  openModal(`<h2>${id?'Note':'New note'} · ${esc(n.subject)}</h2><div class="fg"><label class="f">Title<input id="ntT" value="${esc(n.title)}" autofocus placeholder="e.g. Filter design ideas"></label>
  <label class="f">Pillar<select id="ntP">${[...new Set([...pillarsOf(n.subject),n.list].filter(Boolean))].map(p=>`<option${p===n.list?' selected':''}>${esc(p)}</option>`).join('')}</select></label>
  <label class="f" style="grid-column:1/-1">Note<textarea id="ntB" rows="12" style="font-size:15px;line-height:1.5">${esc(n.body||'')}</textarea></label></div>
  <div class="acts">${id?`<button class="btn d" data-act="delnote" data-id="${id}">Delete</button>`:''}<span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn p" data-act="savenote" data-id="${id||''}" data-s="${esc(n.subject)}">Save</button></div>`,true)}
function rtnModal(id,s){const r=id?live(id):{title:isProj(s)?s+' sprint':'',subject:s||'',dur:30,anchor:'morning',time:'08:00',days:[0,1,2,3,4,5,6]};if(!r)return;const ds=(r.days&&r.days.length?r.days:[0,1,2,3,4,5,6]).map(Number);
  openModal(`<h2>${id?'Edit routine':'New daily routine'}</h2><div class="fg">
  <label class="f" style="grid-column:1/-1">What<input id="rtT" value="${esc(r.title)}" placeholder="e.g. Neuroengineering sprint" autofocus></label>
  <label class="f">Project or subject<select id="rtS">${subjOpts(r.subject)}</select></label><label class="f">How long (min)<input id="rtD" type="number" min="5" step="5" value="${+r.dur||30}"></label>
  <label class="f">When<select id="rtA">${Object.entries(ANCHORS).map(([k,v])=>`<option value="${k}"${(r.anchor||'morning')===k?' selected':''}>${v}</option>`).join('')}</select></label><label class="f">Time (for "at a set time")<input id="rtM" type="time" value="${esc(r.time||'08:00')}"></label></div>
  <h3 style="margin-top:14px">On these days</h3><div class="chips">${DAYS.map((d,i)=>`<button type="button" class="chip daychip${ds.includes(i)?' on':''}" data-act="tgday" data-d="${i}">${d}</button>`).join('')}</div>
  <p class="small dimt">"First thing in the day" takes the first free time of the day, and if you haven't done it yet it floats forward like other work until it's done. "Last thing" and "at a set time" stay put. It's skipped on days off, and you can start it, use Focus, or tick it off like any task.</p>
  <div class="acts">${id?`<button class="btn d" data-act="delrtn" data-id="${id}">Delete</button>`:''}<span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn p" data-act="savertn" data-id="${id||''}">Save</button></div>`)}
function renameSubject(from,to){if(!from||from===to)return;for(const[id,v]of Object.entries(S.items))if(v&&!v.del&&v.subject===from)put(id,{...v,subject:to})}
Object.assign(ACT,{
  newproj:()=>projModal(),editproj:b=>projModal(b.dataset.id),
  pjtpl:b=>{const t=$('#pjP');if(t)t.value=PILLAR_TEMPLATES[+b.dataset.i].join('\n')},
  saveproj:b=>{const name=val('pjN');if(!name){$('#pjN').focus();return}const id=b.dataset.id,old=id?live(id):null;
    if((!old||old.name!==name)&&(isProj(name)||subjects().includes(name))){toast('That name is already used.');return}
    const pillars=val('pjP').split(/\n/).map(x=>x.trim()).filter(Boolean).slice(0,8),repo=val('pjR');if(repo&&!okUrl(repo)){toast('Use a full address starting with https://');return}
    MSNAP=null;closeModal();batch(()=>{put(id||'pj'+uid(),{...(old||{}),kind:'proj',name,pillars,repo,desc:val('pjD'),created:old?.created||dkey(new Date())});if(old&&old.name!==name)renameSubject(old.name,name)});
    UI.subj=name;render()},
  delproj:b=>{if(!b.dataset.armed){b.dataset.armed='1';b.textContent='Tap again: delete project (keeps its files)';return}const p=live(b.dataset.id);del(b.dataset.id);UI.subj=null;closeModal();toast((p?.name||'Project')+' deleted. Its notes and files stay in your data repo.')},
  addnote:b=>noteModal(null,b.dataset.s,b.dataset.l),editnote:b=>noteModal(b.dataset.id),
  savenote:b=>{const id=b.dataset.id||'n'+uid(),old=live(id)||{kind:'note',subject:b.dataset.s};const t=val('ntT')||val('ntB').split('\n')[0].slice(0,60);if(!t){$('#ntB').focus();return}
    put(id,{...old,title:t,list:val('ntP'),body:$('#ntB').value});MSNAP=null;closeModal()},
  delnote:b=>{del(b.dataset.id);closeModal()},
  addrtn:b=>rtnModal(null,b.dataset.s||(UI.tab==='subjects'&&UI.subj)||''),editrtn:b=>rtnModal(b.dataset.id),
  savertn:b=>{const t=val('rtT');if(!t){$('#rtT').focus();return}const id=b.dataset.id||'rt'+uid(),old=live(id)||{from:dkey(new Date())};
    const days=[...document.querySelectorAll('.daychip.on')].map(x=>+x.dataset.d);put(id,{...old,kind:'rtn',title:t,subject:val('rtS'),dur:Math.max(5,+val('rtD')||30),anchor:val('rtA'),time:val('rtM')||'08:00',days:days.length?days:[0,1,2,3,4,5,6]});MSNAP=null;closeModal()},
  delrtn:b=>{del(b.dataset.id);closeModal()},
});
