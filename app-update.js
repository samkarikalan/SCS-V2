/* SCS 059: check on foreground; wait for durable local saves before activation and reload. */
(function () {
  'use strict';
  if (!('serviceWorker' in navigator)) return;
  var registration, banner, message, button, pendingCheck, lastCheck = 0;
  var reloadRequested = false, reloading = false, preparing = false, retryTimer, readyTimer;
  var observed = new WeakSet();
  var retryUsed = false;
  var failedAsset = '';
  function downloadFailedText() { return 'App update download incomplete.' + (failedAsset ? ' File: ' + failedAsset + '.' : '') + ' Your current app is unchanged.'; }
  var hadController = !!navigator.serviceWorker.controller;
  var visible = function () { return document.visibilityState !== 'hidden'; };
  async function prepareLocalSaves() {
    var api = window.SCSTournamentLocal;
    if (api && typeof api.prepareAppReload === 'function') await api.prepareAppReload();
    else if (api && typeof api.settled === 'function') await api.settled();
    // Do not clear storage, change the service-worker scope, or sign out.
  }
  function saveBlocked(error, retry) {
    reloadRequested = false;
    show('Update postponed. Finish saving your current work before updating. ' + (error && error.message || ''), 'Retry update', retry);
  }
  async function reload() {
    if (reloading || preparing) return;
    preparing = true;
    if (button) { button.disabled = true; button.textContent = 'Checking local saves…'; }
    try {
      await prepareLocalSaves();
      reloading = true;
      window.location.reload();
    } catch (error) { reloading = false; saveBlocked(error, reload); }
    finally { preparing = false; }
  }
  navigator.serviceWorker.addEventListener('message', function (event) {
    var data = event.data;
    if (!data || data.type !== 'SCS_UPDATE_FAILED' || !registration || !navigator.serviceWorker.controller || reloadRequested || preparing || reloading || ready()) return;
    failedAsset = typeof data.asset === 'string' ? data.asset : '';
    show(downloadFailedText(), 'Retry update', retryUpdate);
  });
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (reloadRequested) { reload(); return; }
    // A different open app module may have accepted the new worker.
    // Never reload this page automatically.
    if (hadController) show('App update active. Finish your current step, then reload to update.', 'Reload to update', reload);
    hadController = !!navigator.serviceWorker.controller;
  });
  function show(text, caption, action) {
    if (!document.body) return;
    if (!banner) {
      banner = document.createElement('aside');
      banner.id = 'scsAppUpdate';
      banner.setAttribute('role', 'status');
      banner.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:2147483647;padding:14px;border:1px solid #8fcaef;border-radius:14px;background:#102e4b;color:#fff;box-shadow:0 4px 24px #0008;font:14px system-ui;display:flex;align-items:center;gap:12px;flex-wrap:wrap';
      message = document.createElement('span');
      message.style.flex = '1 1 180px';
      button = document.createElement('button');
      button.type = 'button';
      button.style.cssText = 'border:1px solid #8fcaef;border-radius:9px;background:#185f9b;color:#fff;padding:10px 14px;font:600 14px system-ui';
      banner.append(message, button);
      document.body.append(banner);
    }
    message.textContent = text;
    button.textContent = caption;
    button.disabled = false;
    button.onclick = action;
  }
  function ready() {
    if (!registration || !navigator.serviceWorker.controller || !registration.waiting || reloadRequested || preparing || reloading) return false;
    clearTimeout(retryTimer); retryTimer = null; failedAsset = '';
    show('App update ready. Finish your current step, then reload to update.', 'Update & reload', async function accept() {
      if (preparing || reloading || reloadRequested) return;
      preparing = true;
      button.disabled = true;
      button.textContent = 'Checking local saves…';
      try { await prepareLocalSaves(); }
      catch (error) { saveBlocked(error, accept); return; }
      finally { preparing = false; }
      if (!registration.waiting) { reload(); return; }
      reloadRequested = true;
      button.disabled = true;
      button.textContent = 'Updating…';
      try { registration.waiting.postMessage({ type: 'SKIP_WAITING' }); }
      catch (_) { reloadRequested = false; ready(); return; }
      // Recover the button if activation is delayed; do not force a reload.
      setTimeout(function () {
        if (!reloading && reloadRequested) {
          reloadRequested = false;
          if (!ready()) show('Update activation is taking longer. Reload after finishing your current step.', 'Reload to update', reload);
        }
      }, 15000);
    });
    return true;
  }
  function watch(worker) {
    if (!worker || observed.has(worker)) return;
    observed.add(worker);
    function changed() {
      if (worker.state === 'installed') {
        // Some browsers expose waiting after delivering the state change.
        if (!ready()) { clearTimeout(readyTimer); readyTimer = setTimeout(ready, 250); }
      } else if (worker.state === 'redundant' && navigator.serviceWorker.controller && !reloadRequested && (!registration.installing || registration.installing===worker) && !ready()) {
        show(downloadFailedText(), 'Retry update', retryUpdate);
        if (!retryUsed && !retryTimer) {
          retryUsed = true;
          retryTimer = setTimeout(function () { retryTimer = null; if (visible()) check(true); }, 30000);
        }
      }
    }
    worker.addEventListener('statechange', changed);
    changed();
  }
  async function retryUpdate() {
    if (preparing || reloading || reloadRequested) return;
    if (ready()) return;
    failedAsset = '';
    show('Checking for an app update…', 'Checking…', retryUpdate);
    button.disabled = true;
    if (pendingCheck) await pendingCheck;
    if (ready()) return;
    await check(true);
    if (ready()) return;
    if (registration && registration.installing && registration.installing.state !== 'redundant') {
      show('Downloading app update…', 'Downloading…', retryUpdate);
      button.disabled = true;
      watch(registration.installing);
    } else {
      show(failedAsset ? downloadFailedText() : 'App update not ready. Your current app is unchanged.', 'Retry update', retryUpdate);
    }
  }
  function check(force) {
    if (!registration || !visible() || reloadRequested || preparing || reloading || ready() || pendingCheck) return;
    if (!force && lastCheck && Date.now() - lastCheck < 10000) return;
    lastCheck = Date.now();
    watch(registration.installing);
    pendingCheck = Promise.resolve().then(function () { return registration.update(); }).then(function () {
      watch(registration.installing); ready();
    }).catch(function (error) {
      console.log('App update check unavailable:', error);
    }).finally(function () { pendingCheck = null; });
    return pendingCheck;
  }
  function warmOffline() {
    var release = document.querySelector('meta[name="scs-release"]')?.content;
    if (!release) return;
    navigator.serviceWorker.ready.then(function (r) {
      var active = navigator.serviceWorker.controller || r.active;
      active?.postMessage({type:'WARM_RELEASE',release:release});
    }).catch(function () {});
  }
  function start() {
    // Keep the original registration URL/scope so existing installations upgrade normally.
    navigator.serviceWorker.register(new URL('sw.js?v=repo-paths-1', document.baseURI).href, {
      scope: new URL('./', document.baseURI).pathname, updateViaCache: 'none'
    }).then(function (r) {
      registration = r;
      r.addEventListener('updatefound', function () { watch(r.installing); ready(); });
      watch(r.installing); ready(); check(true);
      if (document.readyState === "complete") setTimeout(warmOffline, 1500);
      else window.addEventListener("load", function(){setTimeout(warmOffline,1500);},{once:true});
      document.addEventListener('visibilitychange', function () {
        if (visible()) { retryUsed = false; check(false); }
        else { clearTimeout(retryTimer); retryTimer = null; }
      });
      window.addEventListener('pageshow', function () { check(false); });
      window.addEventListener('focus', function () { check(false); });
      window.addEventListener('online', function () { check(true); });
    }).catch(function (error) { console.log('App update registration unavailable:', error); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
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
 async function restoreTournamentPage(r){
  // The existing event entry and retained-page engine own navigation. Wait only for that entry to settle.
  const until=Date.now()+8000;
  async function tryPage(){
   if(!valid(r)||Date.now()>until)return;
   const root=[...document.querySelectorAll('#scsGroupTournament,#scsTeamTournament,#scsTournamentOverlay')].find(n=>visible(n)&&String(n._scsSwipeContext?.parent?._scsCloudTournamentId||'')===r.id);
   if(!root){await new Promise(resolve=>setTimeout(resolve,100));return tryPage();}
   const c=root._scsSwipeContext;
   if(c.busy||c.pending){await new Promise(resolve=>setTimeout(resolve,100));return tryPage();}
   if(String(root._scsPageKey)!==r.page){
    if(r.page!=='organizer'&&c.current==='organizer'&&c.events?.some(e=>String(e.id)===r.page)&&r.role==='admin'){
     const nodes=[...root.querySelectorAll('[data-open-event],[data-ko-open-event],[data-open-event-stage]')];const n=nodes.find(n=>String(n.dataset.stageEventId||n.dataset.openEvent||n.dataset.koOpenEvent||'')===r.page&&n.dataset.openEventStage===r.stage&&!n.disabled&&visible(n))||nodes.find(n=>String(n.dataset.openEvent||n.dataset.koOpenEvent||'')===r.page&&!n.disabled&&visible(n));
     if(n){n.click();await new Promise(resolve=>setTimeout(resolve,150));return tryPage();}
    }
    return;
   }
   if(r.nav&&['groupNav','teamNav','koNav','tmNav','rev1Open'].includes(r.nav.attr)){
    const n=[...root.querySelectorAll('nav button')].find(n=>n.dataset[r.nav.attr]===r.nav.value&&!n.disabled&&visible(n));
    // Never replay an action button or a destructive operation.
    if(n&&n.getAttribute('aria-selected')!=='true'&&n.getAttribute('aria-current')!=='page'&&!n.classList.contains('active')&&!n.classList.contains('is-active')&&!['home','back','close','exit'].includes(r.nav.value))n.click();
   }
  }
  await new Promise(resolve=>setTimeout(resolve,100));
  await tryPage();
  // Allow the retained page renderer to settle before revealing the app.
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 }
 window.SCSAppResume=Object.freeze({peek,take,finish,begin(){restoring=true;},valid,restoreTournamentPage});
})();

