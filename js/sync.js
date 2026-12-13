/* Cadence · sync.js · Sync with your private GitHub data repo (your own token; nothing else is contacted).
   Repo layout:
     data.json                 timetable, tasks, requirements, settings, learned times
     subjects/<subject>.json   that subject's uploaded lists and test/grade records (one readable file per subject) */
'use strict';
let CFG=lsGet(LSC);
const SY={state:CFG?.token?'busy':'local',dirty:false,busy:false,timer:null,last:0,err:'',first:false,files:{}};
const SUBJ_KINDS=new Set(['mat','grade']);
const MAIN=()=>CFG?.path||'data.json';
function slug(s){return String(s||'').replace(/ł/g,'l').replace(/Ł/g,'L').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')||'subject'}
function fileOf(v){if(v&&v.del)return v.f||MAIN();return v&&SUBJ_KINDS.has(v.kind)&&v.subject?'subjects/'+slug(v.subject)+'.json':MAIN()}
function b64e(str){const b=new TextEncoder().encode(str);let s='';for(let i=0;i<b.length;i+=0x8000)s+=String.fromCharCode.apply(null,b.subarray(i,i+0x8000));return btoa(s)}
function b64d(b){const s=atob(String(b).replace(/\s/g,''));const u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return new TextDecoder().decode(u)}
function ghReq(path,method,body){
  const url='https://api.github.com/repos/'+encodeURIComponent(CFG.owner)+'/'+encodeURIComponent(CFG.repo)+'/contents/'+String(path).split('/').map(encodeURIComponent).join('/');
  return fetch(url,{method,cache:'no-store',headers:{Authorization:'Bearer '+CFG.token,Accept:'application/vnd.github+json',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined})}
function ghError(st){return st===401?'Token rejected (401). Create a new token.':st===403?'No access (403). The token needs Contents: read & write on this repo.':'GitHub answered '+st}
async function getFile(path){const r=await ghReq(path,'GET');
  if(r.status===404)return null;if(!r.ok)throw new Error(ghError(r.status));
  const j=await r.json();try{return{sha:j.sha,data:JSON.parse(b64d(j.content))}}catch(e){throw new Error(path+' in your repo is not valid JSON')}}
function mergeItems(a,b){const out={},cut=Date.now()-60*864e5;for(const id of new Set([...Object.keys(a||{}),...Object.keys(b||{})])){const x=a?.[id],y=b?.[id];const w=!x?y:!y?x:((y.u||0)>(x.u||0)?y:x);if(w&&!(w.del&&(w.u||0)<cut))out[id]=w}return out}
const sameSet=(a,b)=>{const ka=Object.keys(a),kb=Object.keys(b);return ka.length===kb.length&&ka.every(k=>b[k]&&b[k].u===a[k].u)};
function markDirty(){SY.dirty=true;if(!CFG?.token)return;const now=Date.now();if(!SY.since)SY.since=now;clearTimeout(SY.timer);SY.timer=setTimeout(syncNow,now-SY.since>8000?0:2000)}
/* A human-readable digest written next to the items, so a subject file makes sense when opened on GitHub. The app only reads "items". */
function digest(items){const v=Object.values(items).filter(x=>!x.del),lists={},grades=[];
  for(const m of v.filter(x=>x.kind==='mat').sort((a,b)=>(a.ord||0)-(b.ord||0)))(lists[m.list||'List']=lists[m.list||'List']||[]).push((m.done?'[x] ':'[ ] ')+(m.date?m.date+' · ':'')+m.title);
  for(const g of v.filter(x=>x.kind==='grade').sort((a,b)=>String(a.date).localeCompare(String(b.date))))grades.push(`${g.date||'?'} · ${g.title} (${g.type||'test'})`+(g.score!==''&&g.score!=null?` · ${g.score}/${g.max}`:''));
  return{lists,grades}}
async function syncNow(){
  if(!CFG?.token)return;if(SY.busy){SY.dirty=true;return}
  SY.busy=true;SY.since=0;setSync('busy');
  try{
    for(let attempt=0;attempt<4;attempt++){
      const main=await getFile(MAIN());
      if(!main){const t=await fetch('https://api.github.com/repos/'+encodeURIComponent(CFG.owner)+'/'+encodeURIComponent(CFG.repo),{cache:'no-store',headers:{Authorization:'Bearer '+CFG.token}});if(!t.ok)throw new Error('Repo not found, or the token cannot see it.')}
      const remote={[MAIN()]:{sha:main?.sha||null,items:main?.data?.items||{}}};
      const lr=await ghReq('subjects','GET');
      if(lr.status===200){const ls=await lr.json().catch(()=>null);for(const f of (Array.isArray(ls)?ls:[]).filter(f=>f.type==='file'&&/\.json$/i.test(f.name))){
          const c=SY.files[f.path];if(c&&c.sha&&c.sha===f.sha){remote[f.path]=c;continue}
          const g=await getFile(f.path);if(g)remote[f.path]={sha:g.sha,items:g.data?.items||{}}}}
      else if(lr.status!==404)throw new Error(ghError(lr.status));
      SY.files={...remote};
      let all={};for(const p in remote)all=mergeItems(all,remote[p].items);
      const before=JSON.stringify(S.items),merged=mergeItems(S.items,all);
      if(main?.data?.preset&&!S.preset)S.preset=main.data.preset;
      S.items=merged;persist();if(JSON.stringify(merged)!==before)refresh();
      const want={};for(const[id,v]of Object.entries(merged))(want[fileOf(v)]=want[fileOf(v)]||{})[id]=v;
      SY.dirty=false;let conflict=false;const when=new Date().toISOString().slice(0,16).replace('T',' ');
      for(const p of new Set([...Object.keys(want),...Object.keys(remote)])){
        const w=want[p]||{};if(remote[p]&&sameSet(w,remote[p].items))continue;if(!remote[p]&&!Object.keys(w).length)continue;
        const isMain=p===MAIN(),subj=isMain?'':(Object.values(w).find(x=>x.subject)||{}).subject||p.replace(/^subjects\/|\.json$/g,'');
        const payload=isMain?{v:1,app:'cadence',saved:new Date().toISOString(),preset:main?.data?.preset||S.preset||null,items:w}
          :{v:1,app:'cadence',subject:subj,saved:new Date().toISOString(),readable:digest(w),items:w};
        const res=await ghReq(p,'PUT',{message:`Cadence sync · ${isMain?'plan':subj} · ${when}`,content:b64e(JSON.stringify(payload,null,1)),...(remote[p]?.sha?{sha:remote[p].sha}:{})});
        if(res.ok){const j=await res.json().catch(()=>null);SY.files[p]={sha:j?.content?.sha||null,items:w};continue}
        if(res.status===409||res.status===422){conflict=true;SY.dirty=true;break}
        if(res.status===403||res.status===404)throw new Error('Cannot write ('+res.status+'). The token needs Contents: read & write.');
        throw new Error('Saving failed ('+res.status+')');
      }
      if(!conflict)break;
    }
    SY.last=Date.now();SY.err='';setSync('ok');
  }catch(e){SY.err=String(e.message||e);setSync('err')}
  finally{SY.busy=false;const wasFirst=!SY.first;SY.first=true;if(wasFirst)maybePrompt();if(SY.dirty){clearTimeout(SY.timer);SY.timer=setTimeout(syncNow,3000)}}
}
function setSync(s){SY.state=s;renderTop()}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){syncNow();refresh()}});
setInterval(()=>{if(document.visibilityState==='visible'&&CFG?.token&&!SY.busy)syncNow()},90000);
