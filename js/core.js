/* Cadence · core.js · Helpers, constants, themes and local state. */
'use strict';
const APP_VERSION='2027.01.02-1';
/* ============ helpers ============ */
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const toMin=t=>{if(!t)return 0;const[h,m]=String(t).split(':').map(Number);return(h||0)*60+(m||0)};
const fmtT=m=>{m=Math.round(m);m=((m%1440)+1440)%1440;return pad(Math.floor(m/60))+':'+pad(m%60)};
const fmtDur=m=>{m=Math.max(0,Math.round(m));const h=Math.floor(m/60),r=m%60;return h?(r?h+'h '+r+'m':h+'h'):r+'m'};
const dkey=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parseD=k=>{const[y,m,d]=String(k).split('-').map(Number);return new Date(y,(m||1)-1,d||1)};
const sod=d=>new Date(d.getFullYear(),d.getMonth(),d.getDate());
const addD=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);
const dow=d=>(d.getDay()+6)%7;
const monday=d=>addD(d,-dow(d));
const uid=()=>Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-5);
const clone=o=>JSON.parse(JSON.stringify(o));
const nowMin=()=>{const n=new Date();return n.getHours()*60+n.getMinutes()};
const dueAt=(k,t)=>{const d=parseD(k),m=toMin(t||'23:59');d.setHours(Math.floor(m/60),m%60,0,0);return d};
const dm=d=>d.getHours()*60+d.getMinutes();
const DAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],DAYL=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MONL=['January','February','March','April','May','June','July','August','September','October','November','December'];
const TYPES={W:'Lecture',C:'Class',L:'Lab',O:'Other'};
const GTYPES={test:'Test',colloquium:'Colloquium',exam:'Exam',quiz:'Quiz',lab:'Lab grade',project:'Project',other:'Other'};
const RTYPES={report:'Lab report',prereport:'Pre-report',homework:'Homework',reading:'Review',project:'Project',exam:'Exam prep',other:'Other'};
const THEMES={
  black:{name:'Black',bg:'#07070a',s1:'#0e0e12',s2:'#141419',s3:'#1c1c23',ln:'#23232b',ln2:'#32323c',ink:'#ececf2',mute:'#8d8d99',dim:'#5c5c68',duet:'#f7a3b7'},
  graphite:{name:'Graphite',bg:'#151518',s1:'#1b1b1f',s2:'#222227',s3:'#2a2a31',ln:'#303038',ln2:'#3e3e48',ink:'#eeeef2',mute:'#9b9ba7',dim:'#6b6b77',duet:'#f7a3b7'},
  midnight:{name:'Midnight',bg:'#05070f',s1:'#0a0f1d',s2:'#101728',s3:'#172033',ln:'#1d2740',ln2:'#2a3654',ink:'#e8ecf6',mute:'#8b95ac',dim:'#5a6480',duet:'#f7a3b7'},
  forest:{name:'Forest',lock:1,bg:'#060b08',s1:'#0b120e',s2:'#111a15',s3:'#18241d',ln:'#1d2b23',ln2:'#2a3c31',ink:'#e8f1ec',mute:'#8ba396',dim:'#5a7165',duet:'#f7a3b7'},
  ember:{name:'Ember',lock:1,bg:'#0c0705',s1:'#140d0a',s2:'#1c130f',s3:'#261a14',ln:'#2e2019',ln2:'#402d23',ink:'#f5ece7',mute:'#a8958b',dim:'#76655c',duet:'#f7a3b7'},
  aurora:{name:'Aurora',lock:1,bg:'#04080c',s1:'#081018',s2:'#0d1822',s3:'#13222e',ln:'#182a38',ln2:'#233b4d',ink:'#e6f3f5',mute:'#86a2ab',dim:'#56707a',duet:'#f7a3b7'},
  light:{name:'Light',scheme:'light',bg:'#f5f5f7',s1:'#ffffff',s2:'#f1f1f4',s3:'#e7e7ed',ln:'#e2e2e8',ln2:'#cfcfd9',ink:'#15151b',mute:'#5f5f6b',dim:'#9a9aa6',duet:'#b3325a'}};
const ACCENTS=[['Medium purple','#9370db'],['Lavender','#b39dfa'],['Violet','#7c4dff'],['Orchid','#c77dce'],['Blue','#5b8def'],['Teal','#2bb3a3'],['Rose','#e86a92'],['Amber','#e0a040'],['Mint','#3ecf8e'],['Ember','#ff7a45'],['Ice','#7fd4f0'],['Gold','#d4af37']];
function lum(h){const n=parseInt(h.slice(1),16),c=[n>>16,(n>>8)&255,n&255].map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*c[0]+.7152*c[1]+.0722*c[2]}
function applyTheme(){
  const th=THEMES[ST.theme]||THEMES.black,a=/^#[0-9a-f]{6}$/i.test(ST.accent||'')?ST.accent:'#9370db',r=document.documentElement.style,lt=th.scheme==='light';
  for(const[k,v]of Object.entries(th))if(k!=='name'&&k!=='scheme'&&k!=='lock')r.setProperty('--'+k,v);
  const mix=(p,c)=>`color-mix(in srgb,${a} ${p}%,${c})`;
  r.setProperty('--acc',a);r.setProperty('--acc2',lt?mix(78,'#000'):mix(62,'#fff'));r.setProperty('--accbg',mix(lt?13:16,'transparent'));
  r.setProperty('--accd',mix(lt?9:13,th.s1));r.setProperty('--cls',mix(lt?9:11,th.s1));r.setProperty('--clsb',mix(lt?30:25,th.s1));r.setProperty('--pt',mix(lt?32:45,'#fff'));
  r.setProperty('--on',lum(a)<.16?'#ffffff':'#0c0716');r.colorScheme=lt?'light':'dark';
  const m=document.querySelector('meta[name=theme-color]');if(m)m.content=th.bg;
}
const curMonth=()=>dkey(new Date()).slice(0,7);
const curWeek=()=>dkey(monday(new Date()));

/* ============ state + local storage ============ */
const LS='cadence.state.v1',LSC='cadence.sync.v1',LST='cadence.trip.v1';
const DEF={kind:'settings',onboarded:false,wake:'07:00',bed:'23:30',morning:40,breakfast:20,lunch:'13:30',lunchDur:35,dinner:'19:00',dinnerDur:35,windDown:30,commute:30,focusMax:90,breakMin:10,dailyCap:300,homeAuto:120,goal:60,semStart:'2026-10-01',semEnd:'2027-02-01',firstOdd:true,loc:null,places:{},lastMonth:'',lastWeek:''};
let S={items:{},preset:null};
let PROJS=new Set();const isProj=n=>!!n&&PROJS.has(n);
let ST={...DEF},TASKS=[],TMAP={},DUE={},PLAN=new Map(),REG={},MATD={};
const FC=new Map(),OC=new Map();
const UI={tab:'calendar',view:innerWidth<760?'day':'week',anchor:sod(new Date()),filter:'all',tfilter:'open'};
function lsGet(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}}
function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
function persist(){lsSet(LS,S)}
{const j=lsGet(LS);if(j&&j.items)S={items:j.items,preset:j.preset||null}}
const items=kind=>Object.entries(S.items).filter(([,v])=>v&&!v.del&&v.kind===kind).map(([id,v])=>({...v,id}));
const live=id=>{const v=S.items[id];return v&&!v.del?v:null};
let QUIET=false;
function put(id,obj){const o={...obj};delete o.id;o.u=Date.now();S.items[id]=o;persist();markDirty();if(!QUIET)refresh()}
function del(id){const prev=S.items[id];if(!prev)return;S.items[id]={del:true,u:Date.now(),f:fileOf(prev)};persist();markDirty();if(!QUIET)refresh()}
function batch(fn){QUIET=true;try{fn()}finally{QUIET=false}refresh()}
function setSettings(p){put('settings',{...ST,...p,kind:'settings'})}
const L=()=>live('learn')||{kind:'learn',f:{},log:[]};
