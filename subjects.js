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
  if(UI.subj&&(subjects().includes(UI.subj)||UI.subj===GENERAL))return subjDetail(UI.subj);
  const gen=items('mat').filter(m=>m.subject===GENERAL);
  return`<div class="pg"><div class="ph"><div><h1>Subjects</h1><p class="muted small">Everything for each course in one place: requirements, time predictions, tests and grades, files and links.</p></div><div class="acts" style="margin:0"><button class="btn" data-act="newgrade">+ Test</button></div></div>
  <div class="card"><div class="ph"><div><h2>Find a file or link</h2></div></div><input id="msrch" type="search" placeholder="Search every subject's files and links…" autocomplete="off" value="${esc(UI.msq||'')}"><div id="msres">${searchHtml(UI.msq||'')}</div></div>
  <button class="card scard" data-act="opensubj" data-s="${GENERAL}"><span class="scard-h"><b>General</b><span class="pill">${gen.length} item${gen.length===1?'':'s'}</span></span><span class="small muted">Links and files not tied to one subject: USOS, e-portal, timetable, email…</span></button>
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
  <span>${open} open task${open===1?'':'s'} in 2 weeks</span>${f&&f.n?`<span>Work takes ~${Math.round(factor(['subj:'+s])*100)}% of your estimates</span>`:''}${nf||nl?`<span>${[nf?nf+' file'+(nf>1?'s':''):'',nl?nl+' link'+(nl>1?'s':''):''].filter(Boolean).join(' · ')}</span>`:''}</span></button>`}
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
const folderField=(s,v)=>`<label class="f">Folder<input id="mfF" list="mfFl" value="${esc(v||'')}" placeholder="e.g. Lectures, Labs, Exam"><datalist id="mfFl">${['Lectures','Labs','Exercises','Exam','Course pages',...folders(s)].filter((x,i,a)=>a.indexOf(x)===i).map(n=>`<option value="${esc(n)}">`).join('')}</datalist></label>`;
function filesModal(s){
  openModal(`<h2>Add files · ${esc(subjName(s))}</h2><p class="small muted">PDFs, slides, documents, images, up to 25 MB each. They're uploaded to your private data repo, under <code>subjects/${esc(slug(s))}/files/</code>.</p>
  <div class="fg">${folderField(s,'')}<label class="f" style="grid-column:1/-1">Files<input id="mfX" type="file" multiple></label></div>
  <div id="mfP" class="small muted" style="margin-top:10px"></div>
  <div class="acts"><button class="btn" data-act="close">Cancel</button><button class="btn p" data-act="savefiles" data-s="${esc(s)}" id="mfGo" disabled>Upload</button></div>`)}
function linkModal(s){
  openModal(`<h2>Add a link · ${esc(subjName(s))}</h2><div class="fg">
  <label class="f" style="grid-column:1/-1">Address<input id="mlU" type="url" placeholder="https://…" autofocus></label>
  <label class="f">Name<input id="mlT" placeholder="e.g. Course page, Lecture recordings"></label>${folderField(s,'Course pages')}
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
  addfiles:b=>filesModal(b.dataset.s),
  addlink:b=>linkModal(b.dataset.s),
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
