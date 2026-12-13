/* Cadence · app.js · Start-up. */
'use strict';
/* ============ start ============ */
UI.tab=TABS.some(t=>t[0]===location.hash.slice(1))?location.hash.slice(1):'calendar';
refresh();
if(CFG?.token)syncNow();else maybePrompt();
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
