/* SCS installed-app updates: activate only when the user chooses to reload. */
(function () {
  'use strict';
  if (!('serviceWorker' in navigator)) return;
  var reloadRequested = false;
  var reloading = false;
  var banner;
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (!reloadRequested || reloading) return;
    reloading = true;
    window.location.reload();
  });
  function ready(registration) {
    if (!navigator.serviceWorker.controller || !registration.waiting || banner) return;
    banner = document.createElement('aside');
    banner.id = 'scsAppUpdate';
    banner.setAttribute('role', 'status');
    banner.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:2147483647;padding:14px;border:1px solid #8fcaef;border-radius:14px;background:#102e4b;color:#fff;box-shadow:0 4px 24px #0008;font:14px system-ui;display:flex;align-items:center;gap:12px;flex-wrap:wrap';
    var text = document.createElement('span');
    text.style.flex = '1 1 180px';
    text.textContent = 'App update ready. Finish your current step, then reload to update.';
    var button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Update & reload';
    button.style.cssText = 'border:1px solid #8fcaef;border-radius:9px;background:#185f9b;color:#fff;padding:10px 14px;font:600 14px system-ui';
    button.onclick = function () {
      if (!registration.waiting) { window.location.reload(); return; }
      reloadRequested = true;
      button.disabled = true;
      button.textContent = 'Updating…';
      registration.waiting.postMessage({ type: 'SKIP_WAITING' });
    };
    banner.append(text, button);
    document.body.append(banner);
  }
  function start() {
    navigator.serviceWorker.register(new URL('sw.js?v=repo-paths-1', document.baseURI).href, {
      scope: new URL('./', document.baseURI).pathname,
      updateViaCache: 'none'
    }).then(function (registration) {
      ready(registration);
      registration.addEventListener('updatefound', function () {
        var worker = registration.installing;
        if (!worker) return;
        worker.addEventListener('statechange', function () {
          if (worker.state === 'installed') ready(registration);
        });
      });
      // One check on opening. Never reload a live session or clear local data.
      registration.update().catch(function () {});
    }).catch(function (error) { console.log('App update check unavailable:', error); });
  }
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
})();


/* SCS 048: cold-start navigation recovery, never reload on foreground. */
(function(){
 'use strict';
 const key='scs_app_resume_048',ttl=12*60*60*1000;
 let booting=true,pending=null,restoring=false;
 const visible=n=>!!n&&!n.hidden&&n.isConnected&&getComputedStyle(n).display!=='none'&&n.getClientRects().length>0;
 const context=()=>({account:String(window.authGetUser?.()?.id||''),club:String(window.getMyClub?.()?.id||''),module:window.SCSSportContext?.appModule||'shared',sport:localStorage.getItem('scsPreferredSport')||''});
 const installed=()=>navigator.standalone===true||window.matchMedia?.('(display-mode: standalone)').matches;
 const erase=()=>{try{localStorage.removeItem(key);}catch(_){}};
 function valid(r){const c=context();return !!r&&!!c.account&&r.account===c.account&&r.club===c.club&&r.module===c.module&&r.sport===c.sport&&Number.isFinite(r.at)&&Date.now()-r.at>=0&&Date.now()-r.at<ttl;}
 function read(){try{const r=JSON.parse(localStorage.getItem(key)||'null');return valid(r)?r:null;}catch(_){return null;}}
 function save(){
  if(booting||restoring||!installed())return;
  try{
   const c=context();if(!c.account||window.authGetUser?.()?.guest){erase();return;}
   if(visible(document.getElementById('authOverlay'))||visible(document.getElementById('scsRoleWorkspaceChooser'))||visible(document.getElementById('scsTournamentAccessChoice'))||document.querySelector('[data-access-dialog]')){erase();return;}
   let r=null;
   if(c.module==='scoreboard'){
    const score=window.SCSScoring?.resumeRoute?.();if(score)r={kind:'scoreboard',score};
    else if(visible(document.getElementById('scsScoreboardAppHome')))r={kind:'scoreboard-home'};
   }else{
    const root=[...document.querySelectorAll('#scsGroupTournament,#scsTeamTournament,#scsTournamentOverlay')].find(n=>visible(n)&&n._scsSwipeContext?.parent);
    const parent=root?._scsSwipeContext?.parent,entry=parent&&window.SCSTournamentEntry?.forParent?.(parent);
    const id=String(parent?._scsCloudTournamentId||'');
    if(c.club&&id&&entry&&['admin','event'].includes(entry.role)){
     const active=[...root.querySelectorAll('nav [aria-selected="true"],nav [aria-current="page"],nav button.active,nav button.is-active')].find(n=>visible(n)&&['groupNav','teamNav','koNav','tmNav','rev1Open'].some(k=>n.dataset[k]));
     const attr=['groupNav','teamNav','koNav','tmNav','rev1Open'].find(k=>active?.dataset[k]);
     r={kind:'tournament',id,format:parent._scsTournamentFormat||root._scsSwipeContext?.options?.courtDashboard?.format||'group',role:entry.role,destination:entry.destination,eventId:entry.eventId,page:String(root._scsPageKey||'organizer'),stage:String(root.dataset.swipeStage||''),nav:attr?{attr,value:active.dataset[attr]}:null};
    }else if(c.club&&visible(document.getElementById('scsTournamentContinue')))r={kind:'tournament-list'};
    else if(c.club&&visible(document.getElementById('scsTournamentManager')))r={kind:'tournament-home'};
   }
   if(r)localStorage.setItem(key,JSON.stringify({...r,...c,at:Date.now()}));else erase();
  }catch(_){}
 }
 function peek(){return installed()&&(pending||read());}
 function take(){const r=peek();pending=null;erase();return valid(r)?r:null;}
 function finish(){booting=false;restoring=false;}
 // Only a cold launch consumes the checkpoint. A normal visibility change preserves the DOM.
 try{pending=installed()?read():null;}catch(_){}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)save();else if(!booting&&!restoring)erase();});
 window.addEventListener('pagehide',save);
 window.addEventListener('pageshow',e=>{if(e.persisted&&!booting&&!restoring)erase();});
 document.addEventListener('click',e=>{if(booting&&e.isTrusted){pending=null;erase();}},true);
 function restoreTournamentPage(r){
  // The existing event entry and retained-page engine own navigation. Wait only for that entry to settle.
  const until=Date.now()+8000;
  function tryPage(){
   if(!valid(r)||Date.now()>until)return;
   const root=[...document.querySelectorAll('#scsGroupTournament,#scsTeamTournament,#scsTournamentOverlay')].find(n=>visible(n)&&String(n._scsSwipeContext?.parent?._scsCloudTournamentId||'')===r.id);
   if(!root){setTimeout(tryPage,100);return;}
   const c=root._scsSwipeContext;
   if(c.busy||c.pending){setTimeout(tryPage,100);return;}
   if(String(root._scsPageKey)!==r.page){
    if(r.page!=='organizer'&&c.current==='organizer'&&c.events?.some(e=>String(e.id)===r.page)&&r.role==='admin'){
     const nodes=[...root.querySelectorAll('[data-open-event],[data-ko-open-event],[data-open-event-stage]')];const n=nodes.find(n=>String(n.dataset.stageEventId||n.dataset.openEvent||n.dataset.koOpenEvent||'')===r.page&&n.dataset.openEventStage===r.stage&&!n.disabled&&visible(n))||nodes.find(n=>String(n.dataset.openEvent||n.dataset.koOpenEvent||'')===r.page&&!n.disabled&&visible(n));
     if(n){n.click();setTimeout(tryPage,150);}
    }
    return;
   }
   if(r.nav&&['groupNav','teamNav','koNav','tmNav','rev1Open'].includes(r.nav.attr)){
    const n=[...root.querySelectorAll('nav button')].find(n=>n.dataset[r.nav.attr]===r.nav.value&&!n.disabled&&visible(n));
    // Never replay an action button or a destructive operation.
    if(n&&n.getAttribute('aria-selected')!=='true'&&n.getAttribute('aria-current')!=='page'&&!n.classList.contains('active')&&!n.classList.contains('is-active')&&!['home','back','close','exit'].includes(r.nav.value))n.click();
   }
  }
  setTimeout(tryPage,100);
 }
 window.SCSAppResume=Object.freeze({peek,take,finish,begin(){restoring=true;},valid,restoreTournamentPage});
})();
