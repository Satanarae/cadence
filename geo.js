/* Cadence · geo.js · Optional location-based commute timing (runs only in your browser). */
'use strict';
/* ============ location (runs only in your browser) ============ */
const GEO={watch:null,last:null,err:'',offered:false};
function dist(a,b){const R=6371e3,r=Math.PI/180,dl=(b.lat-a.lat)*r,dn=(b.lng-a.lng)*r,x=Math.sin(dl/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dn/2)**2;return 2*R*Math.asin(Math.sqrt(x))}
function placeOf(p){const pl=ST.places||{};if(pl.home&&dist(p,pl.home)<250)return'home';if(pl.campus&&dist(p,pl.campus)<900)return'campus';return'away'}
function geoStart(force){if(ST.loc!=='gps'||!navigator.geolocation||GEO.watch!=null)return;if(!force&&!ST.onboarded)return;
  GEO.watch=navigator.geolocation.watchPosition(onPos,e=>{GEO.err=e.code===1?'Location permission denied. Allow it in your browser settings, or switch to check-in buttons.':'Location unavailable right now.';},{enableHighAccuracy:false,maximumAge:60000,timeout:30000})}
function recordCommute(mins,how){const k=dkey(new Date());put('o_'+k.replace(/-/g,'')+'_commute',{kind:'ovr',min:mins});observe(['commute'],ST.commute,mins,how);toast('Commute logged: '+mins+' min ('+how+'). Plans now use your real times.')}
function onPos(pos){GEO.err='';const p={lat:pos.coords.latitude,lng:pos.coords.longitude},t=pos.timestamp||Date.now();GEO.last=p;
  const here=placeOf(p),tr=lsGet(LST)||{};
  if(here==='home'||here==='campus'){
    if(tr.in&&tr.in!==here){const from=tr.leftAt||tr.seen,mins=Math.round((t-from)/60000),pred=dur('commute',ST.commute,dkey(new Date()));
      if(mins>=3&&mins<=150&&(tr.leftAt||mins<=2*pred))recordCommute(mins,'GPS')}
    lsSet(LST,{...tr,in:here,seen:t,leftAt:null});
  }else if(tr.in&&!tr.leftAt)lsSet(LST,{...tr,leftAt:tr.seen||t});
  const pl=ST.places||{};
  if(!pl.campus&&here==='away'&&!GEO.offered){const F=dayFixed(sod(new Date())),n=nowMin();if(F.B.some(b=>b.t==='class'&&b.s-10<=n&&b.e>=n)){GEO.offered=true;toast('Looks like you\'re at class. Save this spot as Campus?',{label:'Save campus',fn:()=>setSettings({places:{...pl,campus:p}})})}}
}
function setPlace(which){if(!navigator.geolocation){toast('Location isn\'t available in this browser.');return}
  navigator.geolocation.getCurrentPosition(pos=>{const p={lat:pos.coords.latitude,lng:pos.coords.longitude};setSettings({places:{...(ST.places||{}),[which]:p}});lsSet(LST,{in:which,seen:Date.now()});toast((which==='home'?'Home':'Campus')+' saved.');geoStart(true)},e=>toast(e.code===1?'Location permission was denied.':'Couldn\'t get your location.'),{timeout:20000})}
