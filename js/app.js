/* Cadence · app.js · Start-up and updates. */
'use strict';
UI.tab=TABS.some(t=>t[0]===location.hash.slice(1))?location.hash.slice(1):'calendar';
refresh();
if(CFG?.token)syncNow();else maybePrompt();
setTimeout(prEnter,900);

/* Updates: check on start and whenever the app comes back to the screen (phones resume apps instead of reloading them).
   When a new version has taken over, offer a one-tap reload. */
let SWREG=null;
async function checkUpdate(){try{if(SWREG)await SWREG.update()}catch(e){}
  try{const r=await fetch('sw.js',{cache:'no-store'}),t=await r.text(),m=t.match(/const V = '([^']+)'/);return m&&m[1]!==APP_VERSION?m[1]:null}catch(e){return null}}
async function hardReload(){try{for(const k of await caches.keys())if(k.startsWith('cadence-')&&k!=='cadence-files')await caches.delete(k)}catch(e){}
  try{const rs=await navigator.serviceWorker.getRegistrations();for(const r of rs)await r.unregister()}catch(e){}
  location.reload()}
function offerUpdate(v){toast('A new version of Cadence is ready'+(v?' ('+v+')':'')+'.',{label:'Reload',fn:hardReload})}
if('serviceWorker' in navigator&&location.protocol==='https:'){
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{SWREG=r}).catch(()=>{});
  let had=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had)offerUpdate();had=true});
}
checkUpdate().then(v=>{if(v)offerUpdate(v)});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')checkUpdate().then(v=>{if(v)offerUpdate(v)})});
Object.assign(ACT,{
  checkupdate:async b=>{b.disabled=true;b.textContent='Checking…';const v=await checkUpdate();b.disabled=false;b.textContent='Check for updates';
    if(v)offerUpdate(v);else toast('You have the latest version ('+APP_VERSION+').')},
  hardreload:()=>hardReload(),
});
