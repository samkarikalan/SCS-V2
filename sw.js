// SCS_BUILD_50_MYHUB_EMBEDDED_CLUBS_REPORT
/* Sports Club Scheduler service worker — complete installed-app updates. */
const APP_BASE = new URL('./', self.location.href);
const CACHE_PREFIX = 'scs-repo-cache-' + encodeURIComponent(APP_BASE.pathname) + '-';
const RELEASE = 'Rev2-20261223-FlatCardSurfaces-125';
const CACHE_NAME = CACHE_PREFIX + RELEASE;
const APP_SHELL = './index.html?v=' + RELEASE;

const REQUIRED = [
  "./HomeScreen.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./account-status.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./app-update.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./app.css?v=Rev2-20261223-FlatCardSurfaces-125",
  "./auth.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./authUI.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./badminton/index.html?v=Rev2-20261223-FlatCardSurfaces-125",
  "./club-sport.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./court-center.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./dashboard.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./engjap.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./event-court-pool.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./full-schedule.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./games.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./group-tournament.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./help.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./importPlayers.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./index.html?v=Rev2-20261223-FlatCardSurfaces-125",
  "./knockout-walkthrough.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./main.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./mbm.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./member-home-empty.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./notifications.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./offline-db.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./offline-rounds.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./pickleball-scoring.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./pickleball/index.html?v=Rev2-20261223-FlatCardSurfaces-125",
  "./players.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./profile.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./qrcode-generator.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./report.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./role-workspaces.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./round-assistant.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./round-storage.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./round-walkthrough.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./rounds.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./scoreboard-app.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./scoreboard-guest.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./scoreboard-reference.css?v=Rev2-20261223-FlatCardSurfaces-125",
  "./scoreboard-walkthrough.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./scoreboard/index.html?v=Rev2-20261223-FlatCardSurfaces-125",
  "./scoring.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./scs-api.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./settings.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./shared-court-popup.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./shared-match-center.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./single-login.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./slot-options.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./slots.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./snapshot.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./sport-context.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./sport-pwa.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./sport-theme.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./standalone-scoring.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./subscription.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./summary.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./supabase.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./team-tournament.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./tournament-assignment-order.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./tournament-bracket.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./tournament-courts.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./tournament-drive-backup.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./tournament-engine.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./tournament-entry.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./tournament-local.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./tournament-player-level.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./tournament-players-page.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./tournament-rev1.css?v=Rev2-20261223-FlatCardSurfaces-125",
  "./tournament-score-sync.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./tournament-team-picker.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./tournaments/index.html?v=Rev2-20261223-FlatCardSurfaces-125",
  "./unfinished-rounds.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./v2-session.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./viewer.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./workspace-bounds.js?v=Rev2-20261223-FlatCardSurfaces-125",
  "./workspace-help.js?v=Rev2-20261223-FlatCardSurfaces-125"
];

const ASSETS = [
  './v2-session.js?v=Rev2-20261223-FlatCardSurfaces-125','./qrcode-generator.js?v=Rev2-20261223-FlatCardSurfaces-125',
  './tournament-entry.js?v=Rev2-20261223-FlatCardSurfaces-125',
  './scoreboard-guest.js?v=Rev2-20261223-FlatCardSurfaces-125',
  './app-update.js?v=Rev2-20261223-FlatCardSurfaces-125',
  './scoreboard-reference.css?v=Rev2-20261223-FlatCardSurfaces-125',
  './scoreboard-app.js?v=Rev2-20261223-FlatCardSurfaces-125',
  './tournament-assignment-order.js?v=Rev2-20261223-FlatCardSurfaces-125', './tournament-rev1.css?v=Rev2-20261223-FlatCardSurfaces-125',
  './tournament-local.js?v=Rev2-20261223-FlatCardSurfaces-125',
  './workspace-bounds.js?v=Rev2-20261223-FlatCardSurfaces-125', './tournament-score-sync.js?v=Rev2-20261223-FlatCardSurfaces-125', './tournament-drive-backup.js?v=Rev2-20261223-FlatCardSurfaces-125', './tournament-courts.js?v=Rev2-20261223-FlatCardSurfaces-125', './event-court-pool.js?v=Rev2-20261223-FlatCardSurfaces-125',
  './sport-context.js?v=Rev2-20261223-FlatCardSurfaces-125', './single-login.js?v=Rev2-20261223-FlatCardSurfaces-125', './scoreboard-app.js?v=Rev2-20261223-FlatCardSurfaces-125', './sport-pwa.js?v=Rev2-20261223-FlatCardSurfaces-125', './slot-options.js?v=Rev2-20261223-FlatCardSurfaces-125',
  './badminton/index.html?v=Rev2-20261223-FlatCardSurfaces-125', './pickleball/index.html?v=Rev2-20261223-FlatCardSurfaces-125', './scoreboard/index.html?v=Rev2-20261223-FlatCardSurfaces-125', './tournaments/index.html?v=Rev2-20261223-FlatCardSurfaces-125',
  './badminton/manifest.json?v=V939', './pickleball/manifest.json?v=V939', './scoreboard/manifest.json?v=V965-R3', './tournaments/manifest.json?v=V965-R3',
  ...['badminton','pickleball','scoreboard','tournaments'].flatMap(sport=>['180','192','512','maskable-512'].map(size=>'./'+sport+'/icon-'+size+'.png?v='+(sport==='scoreboard'||sport==='tournaments'?'V965-R3':'V939'))),
  './club-sport.js?v=Rev2-20261223-FlatCardSurfaces-125',
  './app.css?v=Rev2-20261223-FlatCardSurfaces-125', './round-storage.js?v=Rev2-20261223-FlatCardSurfaces-125',
  './scs-icon-180.png?v=V921', './scs-icon-192.png?v=V921', './scs-icon-512.png?v=V921', './scs-icon-maskable-512.png?v=V921',
  './sport-theme.js?v=Rev2-20261223-FlatCardSurfaces-125',
  APP_SHELL,
  './shared-court-popup.js?v=Rev2-20261223-FlatCardSurfaces-125', './scs-api.js?v=Rev2-20261223-FlatCardSurfaces-125', './tournament-engine.js?v=Rev2-20261223-FlatCardSurfaces-125', './team-tournament.js?v=Rev2-20261223-FlatCardSurfaces-125', './shared-match-center.js?v=Rev2-20261223-FlatCardSurfaces-125', './group-tournament.js?v=Rev2-20261223-FlatCardSurfaces-125', './tournament-team-picker.js?v=Rev2-20261223-FlatCardSurfaces-125', './tournament-players-page.js?v=Rev2-20261223-FlatCardSurfaces-125', './tournament-bracket.js?v=Rev2-20261223-FlatCardSurfaces-125', './pickleball-scoring.js?v=Rev2-20261223-FlatCardSurfaces-125', './scoring.js?v=Rev2-20261223-FlatCardSurfaces-125', './standalone-scoring.js?v=Rev2-20261223-FlatCardSurfaces-125', './court-center.js?v=Rev2-20261223-FlatCardSurfaces-125', './offline-db.js?v=Rev2-20261223-FlatCardSurfaces-125', './full-schedule.js?v=Rev2-20261223-FlatCardSurfaces-125', './snapshot.js?v=Rev2-20261223-FlatCardSurfaces-125', './unfinished-rounds.js?v=Rev2-20261223-FlatCardSurfaces-125', './supabase.js?v=Rev2-20261223-FlatCardSurfaces-125', './auth.js?v=Rev2-20261223-FlatCardSurfaces-125',
  './authUI.js?v=Rev2-20261223-FlatCardSurfaces-125', './subscription.js?v=Rev2-20261223-FlatCardSurfaces-125', './HomeScreen.js?v=Rev2-20261223-FlatCardSurfaces-125', './role-workspaces.js?v=Rev2-20261223-FlatCardSurfaces-125', './round-walkthrough.js?v=Rev2-20261223-FlatCardSurfaces-125', './scoreboard-walkthrough.js?v=Rev2-20261223-FlatCardSurfaces-125', './knockout-walkthrough.js?v=Rev2-20261223-FlatCardSurfaces-125', './workspace-help.js?v=Rev2-20261223-FlatCardSurfaces-125', './member-home-empty.js?v=Rev2-20261223-FlatCardSurfaces-125',
  './engjap.js?v=Rev2-20261223-FlatCardSurfaces-125', './main.js?v=Rev2-20261223-FlatCardSurfaces-125', './games.js?v=Rev2-20261223-FlatCardSurfaces-125',
  './round-assistant.js?v=Rev2-20261223-FlatCardSurfaces-125', './offline-rounds.js?v=Rev2-20261223-FlatCardSurfaces-125', './rounds.js?v=Rev2-20261223-FlatCardSurfaces-125', './mbm.js?v=Rev2-20261223-FlatCardSurfaces-125', './players.js?v=Rev2-20261223-FlatCardSurfaces-125',
  './importPlayers.js?v=Rev2-20261223-FlatCardSurfaces-125', './settings.js?v=Rev2-20261223-FlatCardSurfaces-125', './summary.js?v=Rev2-20261223-FlatCardSurfaces-125',
  './help.js?v=Rev2-20261223-FlatCardSurfaces-125', './profile.js?v=Rev2-20261223-FlatCardSurfaces-125', './account-status.js?v=Rev2-20261223-FlatCardSurfaces-125', './dashboard.js?v=Rev2-20261223-FlatCardSurfaces-125',
  './slots.js?v=Rev2-20261223-FlatCardSurfaces-125', './notifications.js?v=Rev2-20261223-FlatCardSurfaces-125', './viewer.js?v=Rev2-20261223-FlatCardSurfaces-125',
  './report.js?v=Rev2-20261223-FlatCardSurfaces-125', './manifest.json?v=V921',
  './male.png?v=V149', './female.png?v=V149', './win-cup.png?v=V149',
  './welcome-default-myhub.png?v=V149', './welcome-default-round-manager.png?v=V149', './welcome-default-slot-manager.png?v=V149',
  './lock.png?v=V149', './unlock.png?v=V149', './icon-192.png?v=V921',
  './icon-512.png?v=V921', './clubs-brand.png?v=V149', './google-g.svg?v=V149', './help_en.json?v=V149', './help_jp.json?v=V149',
  './help_kr.json?v=V149', './help_zh.json?v=V149', './help_vi.json?v=V149'
];

self.addEventListener('install', function(event) {
  event.waitUntil((async function(){
    const cache=await caches.open(CACHE_NAME);
    const required=new Set(REQUIRED);
    // Install a complete release or leave the current active release in place.
    await Promise.all([...required].map(async function(url){
      const response=await fetch(new Request(url,{cache:'reload'}));
      if(!response.ok)throw Error('Required app asset HTTP '+response.status+': '+url);
      if(url.includes('/index.html?')||url.startsWith('./index.html?')){
        const text=await response.clone().text();
        if(!text.includes('name="scs-release" content="'+RELEASE+'"'))throw Error('Incomplete app release: '+url);
      }
      await cache.put(url,response);
    }));
    await Promise.all([...new Set(ASSETS)].filter(url=>!required.has(url)).map(async function(url){
      try{const response=await fetch(new Request(url,{cache:'reload'}));if(response.ok)await cache.put(url,response);}catch(_){}
    }));
  })());
});

self.addEventListener('message', function(event) {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(keys.filter(function(key) { return (key.startsWith(CACHE_PREFIX) || (APP_BASE.pathname==='/' && /^scs-cache-/.test(key))) && key !== CACHE_NAME; })
        .map(function(key) { return caches.delete(key); }));
    }).then(function() { return self.clients.claim(); })
  );
});

function sportShell(address){const path=new URL(address).pathname;if(!path.startsWith(APP_BASE.pathname))return null;const tail=path.slice(APP_BASE.pathname.length);if(tail===''||tail==='index.html')return APP_SHELL;const match=tail.match(/^(badminton|pickleball|scoreboard|tournaments)(?:\/(?:index\.html)?)?$/);return match?'./'+match[1]+'/index.html?v='+RELEASE:null;}

function isApiRequest(url) {
  return url.includes('supabase.co') || url.includes('workers.dev') ||
    url.includes('/db/') || url.includes('/auth/') || url.includes('/sub/') ||
    url.includes('/generate-round') || url.includes('/tournament/');
}

self.addEventListener('fetch', function(event) {
  const address=new URL(event.request.url);
  if (event.request.method !== 'GET' || address.origin!==APP_BASE.origin || !address.pathname.startsWith(APP_BASE.pathname) || isApiRequest(event.request.url)) return;
  const isNavigation = event.request.mode === 'navigate';

  event.respondWith((async function() {
    const cache=await caches.open(CACHE_NAME);
    const shell=isNavigation?sportShell(event.request.url):null;
    const code=/\.(?:js|css)$/i.test(address.pathname);
    // Keep the installed shell and its code together until the user accepts an update.
    if(shell){const saved=await cache.match(shell);if(saved)return saved;}
    if(code&&address.searchParams.get('v')===RELEASE){const saved=await cache.match(event.request);if(saved)return saved;}
    try {
      const response=await fetch(event.request,{cache:'no-store'});
      if(response&&response.ok&&response.type==='basic'){
        if(!isNavigation||shell)await cache.put(shell||event.request,response.clone());
      }
      return response;
    } catch(error) {
      if(isNavigation)return shell?(await cache.match(shell))||Response.error():Response.error();
      const exact=await cache.match(event.request);if(exact)return exact;
      // Never fall back to a different JS/CSS release. Images and other media can use old query keys.
      return code?Response.error():(await cache.match(event.request,{ignoreSearch:true}))||Response.error();
    }
  })());
});
