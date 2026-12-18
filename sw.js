// SCS_BUILD_50_MYHUB_EMBEDDED_CLUBS_REPORT
/* Sports Club Scheduler service worker — complete installed-app updates. */
const APP_BASE = new URL('./', self.location.href);
const CACHE_PREFIX = 'scs-repo-cache-' + encodeURIComponent(APP_BASE.pathname) + '-';
const RELEASE = 'Rev2-20261219-UpdateBusy-075';
const CACHE_NAME = CACHE_PREFIX + RELEASE;
const APP_SHELL = './index.html?v=' + RELEASE;

const REQUIRED = [
  "./HomeScreen.js?v=Rev2-20261219-UpdateBusy-075",
  "./account-status.js?v=Rev2-20261219-UpdateBusy-075",
  "./app-update.js?v=Rev2-20261219-UpdateBusy-075",
  "./app.css?v=Rev2-20261219-UpdateBusy-075",
  "./auth.js?v=Rev2-20261219-UpdateBusy-075",
  "./authUI.js?v=Rev2-20261219-UpdateBusy-075",
  "./badminton/index.html?v=Rev2-20261219-UpdateBusy-075",
  "./club-sport.js?v=Rev2-20261219-UpdateBusy-075",
  "./court-center.js?v=Rev2-20261219-UpdateBusy-075",
  "./dashboard.js?v=Rev2-20261219-UpdateBusy-075",
  "./engjap.js?v=Rev2-20261219-UpdateBusy-075",
  "./event-court-pool.js?v=Rev2-20261219-UpdateBusy-075",
  "./full-schedule.js?v=Rev2-20261219-UpdateBusy-075",
  "./games.js?v=Rev2-20261219-UpdateBusy-075",
  "./group-tournament.js?v=Rev2-20261219-UpdateBusy-075",
  "./help.js?v=Rev2-20261219-UpdateBusy-075",
  "./importPlayers.js?v=Rev2-20261219-UpdateBusy-075",
  "./index.html?v=Rev2-20261219-UpdateBusy-075",
  "./knockout-walkthrough.js?v=Rev2-20261219-UpdateBusy-075",
  "./main.js?v=Rev2-20261219-UpdateBusy-075",
  "./mbm.js?v=Rev2-20261219-UpdateBusy-075",
  "./member-home-empty.js?v=Rev2-20261219-UpdateBusy-075",
  "./notifications.js?v=Rev2-20261219-UpdateBusy-075",
  "./offline-db.js?v=Rev2-20261219-UpdateBusy-075",
  "./offline-rounds.js?v=Rev2-20261219-UpdateBusy-075",
  "./pickleball-scoring.js?v=Rev2-20261219-UpdateBusy-075",
  "./pickleball/index.html?v=Rev2-20261219-UpdateBusy-075",
  "./players.js?v=Rev2-20261219-UpdateBusy-075",
  "./profile.js?v=Rev2-20261219-UpdateBusy-075",
  "./qrcode-generator.js?v=Rev2-20261219-UpdateBusy-075",
  "./report.js?v=Rev2-20261219-UpdateBusy-075",
  "./role-workspaces.js?v=Rev2-20261219-UpdateBusy-075",
  "./round-assistant.js?v=Rev2-20261219-UpdateBusy-075",
  "./round-storage.js?v=Rev2-20261219-UpdateBusy-075",
  "./round-walkthrough.js?v=Rev2-20261219-UpdateBusy-075",
  "./rounds.js?v=Rev2-20261219-UpdateBusy-075",
  "./scoreboard-app.js?v=Rev2-20261219-UpdateBusy-075",
  "./scoreboard-guest.js?v=Rev2-20261219-UpdateBusy-075",
  "./scoreboard-reference.css?v=Rev2-20261219-UpdateBusy-075",
  "./scoreboard-walkthrough.js?v=Rev2-20261219-UpdateBusy-075",
  "./scoreboard/index.html?v=Rev2-20261219-UpdateBusy-075",
  "./scoring.js?v=Rev2-20261219-UpdateBusy-075",
  "./scs-api.js?v=Rev2-20261219-UpdateBusy-075",
  "./settings.js?v=Rev2-20261219-UpdateBusy-075",
  "./shared-court-popup.js?v=Rev2-20261219-UpdateBusy-075",
  "./shared-match-center.js?v=Rev2-20261219-UpdateBusy-075",
  "./single-login.js?v=Rev2-20261219-UpdateBusy-075",
  "./slot-options.js?v=Rev2-20261219-UpdateBusy-075",
  "./slots.js?v=Rev2-20261219-UpdateBusy-075",
  "./snapshot.js?v=Rev2-20261219-UpdateBusy-075",
  "./sport-context.js?v=Rev2-20261219-UpdateBusy-075",
  "./sport-pwa.js?v=Rev2-20261219-UpdateBusy-075",
  "./sport-theme.js?v=Rev2-20261219-UpdateBusy-075",
  "./standalone-scoring.js?v=Rev2-20261219-UpdateBusy-075",
  "./subscription.js?v=Rev2-20261219-UpdateBusy-075",
  "./summary.js?v=Rev2-20261219-UpdateBusy-075",
  "./supabase.js?v=Rev2-20261219-UpdateBusy-075",
  "./team-tournament.js?v=Rev2-20261219-UpdateBusy-075",
  "./tournament-assignment-order.js?v=Rev2-20261219-UpdateBusy-075",
  "./tournament-bracket.js?v=Rev2-20261219-UpdateBusy-075",
  "./tournament-courts.js?v=Rev2-20261219-UpdateBusy-075",
  "./tournament-drive-backup.js?v=Rev2-20261219-UpdateBusy-075",
  "./tournament-engine.js?v=Rev2-20261219-UpdateBusy-075",
  "./tournament-entry.js?v=Rev2-20261219-UpdateBusy-075",
  "./tournament-local.js?v=Rev2-20261219-UpdateBusy-075",
  "./tournament-player-level.js?v=Rev2-20261219-UpdateBusy-075",
  "./tournament-players-page.js?v=Rev2-20261219-UpdateBusy-075",
  "./tournament-rev1.css?v=Rev2-20261219-UpdateBusy-075",
  "./tournament-score-sync.js?v=Rev2-20261219-UpdateBusy-075",
  "./tournament-team-picker.js?v=Rev2-20261219-UpdateBusy-075",
  "./tournaments/index.html?v=Rev2-20261219-UpdateBusy-075",
  "./unfinished-rounds.js?v=Rev2-20261219-UpdateBusy-075",
  "./v2-session.js?v=Rev2-20261219-UpdateBusy-075",
  "./viewer.js?v=Rev2-20261219-UpdateBusy-075",
  "./workspace-bounds.js?v=Rev2-20261219-UpdateBusy-075",
  "./workspace-help.js?v=Rev2-20261219-UpdateBusy-075"
];

const ASSETS = [
  './v2-session.js?v=Rev2-20261219-UpdateBusy-075','./qrcode-generator.js?v=Rev2-20261219-UpdateBusy-075',
  './tournament-entry.js?v=Rev2-20261219-UpdateBusy-075',
  './scoreboard-guest.js?v=Rev2-20261219-UpdateBusy-075',
  './app-update.js?v=Rev2-20261219-UpdateBusy-075',
  './scoreboard-reference.css?v=Rev2-20261219-UpdateBusy-075',
  './scoreboard-app.js?v=Rev2-20261219-UpdateBusy-075',
  './tournament-assignment-order.js?v=Rev2-20261219-UpdateBusy-075', './tournament-rev1.css?v=Rev2-20261219-UpdateBusy-075',
  './tournament-local.js?v=Rev2-20261219-UpdateBusy-075',
  './workspace-bounds.js?v=Rev2-20261219-UpdateBusy-075', './tournament-score-sync.js?v=Rev2-20261219-UpdateBusy-075', './tournament-drive-backup.js?v=Rev2-20261219-UpdateBusy-075', './tournament-courts.js?v=Rev2-20261219-UpdateBusy-075', './event-court-pool.js?v=Rev2-20261219-UpdateBusy-075',
  './sport-context.js?v=Rev2-20261219-UpdateBusy-075', './single-login.js?v=Rev2-20261219-UpdateBusy-075', './scoreboard-app.js?v=Rev2-20261219-UpdateBusy-075', './sport-pwa.js?v=Rev2-20261219-UpdateBusy-075', './slot-options.js?v=Rev2-20261219-UpdateBusy-075',
  './badminton/index.html?v=Rev2-20261219-UpdateBusy-075', './pickleball/index.html?v=Rev2-20261219-UpdateBusy-075', './scoreboard/index.html?v=Rev2-20261219-UpdateBusy-075', './tournaments/index.html?v=Rev2-20261219-UpdateBusy-075',
  './badminton/manifest.json?v=V939', './pickleball/manifest.json?v=V939', './scoreboard/manifest.json?v=V965-R3', './tournaments/manifest.json?v=V965-R3',
  ...['badminton','pickleball','scoreboard','tournaments'].flatMap(sport=>['180','192','512','maskable-512'].map(size=>'./'+sport+'/icon-'+size+'.png?v='+(sport==='scoreboard'||sport==='tournaments'?'V965-R3':'V939'))),
  './club-sport.js?v=Rev2-20261219-UpdateBusy-075',
  './app.css?v=Rev2-20261219-UpdateBusy-075', './round-storage.js?v=Rev2-20261219-UpdateBusy-075',
  './scs-icon-180.png?v=V921', './scs-icon-192.png?v=V921', './scs-icon-512.png?v=V921', './scs-icon-maskable-512.png?v=V921',
  './sport-theme.js?v=Rev2-20261219-UpdateBusy-075',
  APP_SHELL,
  './shared-court-popup.js?v=Rev2-20261219-UpdateBusy-075', './scs-api.js?v=Rev2-20261219-UpdateBusy-075', './tournament-engine.js?v=Rev2-20261219-UpdateBusy-075', './team-tournament.js?v=Rev2-20261219-UpdateBusy-075', './shared-match-center.js?v=Rev2-20261219-UpdateBusy-075', './group-tournament.js?v=Rev2-20261219-UpdateBusy-075', './tournament-team-picker.js?v=Rev2-20261219-UpdateBusy-075', './tournament-players-page.js?v=Rev2-20261219-UpdateBusy-075', './tournament-bracket.js?v=Rev2-20261219-UpdateBusy-075', './pickleball-scoring.js?v=Rev2-20261219-UpdateBusy-075', './scoring.js?v=Rev2-20261219-UpdateBusy-075', './standalone-scoring.js?v=Rev2-20261219-UpdateBusy-075', './court-center.js?v=Rev2-20261219-UpdateBusy-075', './offline-db.js?v=Rev2-20261219-UpdateBusy-075', './full-schedule.js?v=Rev2-20261219-UpdateBusy-075', './snapshot.js?v=Rev2-20261219-UpdateBusy-075', './unfinished-rounds.js?v=Rev2-20261219-UpdateBusy-075', './supabase.js?v=Rev2-20261219-UpdateBusy-075', './auth.js?v=Rev2-20261219-UpdateBusy-075',
  './authUI.js?v=Rev2-20261219-UpdateBusy-075', './subscription.js?v=Rev2-20261219-UpdateBusy-075', './HomeScreen.js?v=Rev2-20261219-UpdateBusy-075', './role-workspaces.js?v=Rev2-20261219-UpdateBusy-075', './round-walkthrough.js?v=Rev2-20261219-UpdateBusy-075', './scoreboard-walkthrough.js?v=Rev2-20261219-UpdateBusy-075', './knockout-walkthrough.js?v=Rev2-20261219-UpdateBusy-075', './workspace-help.js?v=Rev2-20261219-UpdateBusy-075', './member-home-empty.js?v=Rev2-20261219-UpdateBusy-075',
  './engjap.js?v=Rev2-20261219-UpdateBusy-075', './main.js?v=Rev2-20261219-UpdateBusy-075', './games.js?v=Rev2-20261219-UpdateBusy-075',
  './round-assistant.js?v=Rev2-20261219-UpdateBusy-075', './offline-rounds.js?v=Rev2-20261219-UpdateBusy-075', './rounds.js?v=Rev2-20261219-UpdateBusy-075', './mbm.js?v=Rev2-20261219-UpdateBusy-075', './players.js?v=Rev2-20261219-UpdateBusy-075',
  './importPlayers.js?v=Rev2-20261219-UpdateBusy-075', './settings.js?v=Rev2-20261219-UpdateBusy-075', './summary.js?v=Rev2-20261219-UpdateBusy-075',
  './help.js?v=Rev2-20261219-UpdateBusy-075', './profile.js?v=Rev2-20261219-UpdateBusy-075', './account-status.js?v=Rev2-20261219-UpdateBusy-075', './dashboard.js?v=Rev2-20261219-UpdateBusy-075',
  './slots.js?v=Rev2-20261219-UpdateBusy-075', './notifications.js?v=Rev2-20261219-UpdateBusy-075', './viewer.js?v=Rev2-20261219-UpdateBusy-075',
  './report.js?v=Rev2-20261219-UpdateBusy-075', './manifest.json?v=V921',
  './male.png?v=V149', './female.png?v=V149', './win-cup.png?v=V149',
  './welcome-default-myhub.png?v=V149', './welcome-default-round-manager.png?v=V149', './welcome-default-slot-manager.png?v=V149',
  './lock.png?v=V149', './unlock.png?v=V149', './icon-192.png?v=V921',
  './icon-512.png?v=V921', './clubs-brand.png?v=V149', './google-g.svg?v=V149', './help_en.json?v=V149', './help_jp.json?v=V149',
  './help_kr.json?v=V149', './help_zh.json?v=V149', './help_vi.json?v=V149'
];

// Limit parallel downloads on mobile and retry transient network/CDN errors.
// A failed download never activates a partial release or touches local data.
const DOWNLOAD_PARALLEL = 6;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
function isReleaseShell(url) {
  return url.includes('/index.html?');
}
async function downloadAsset(cache, url, required) {
  const attempts = required ? 3 : 1;
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (attempt) await sleep(700 * Math.pow(2, attempt - 1));
    const address = new URL(url, APP_BASE);
    // A retry uses a fresh URL to avoid a stale intermediary response.
    if (attempt) address.searchParams.set('_scs_retry', Date.now() + '-' + attempt);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), required ? 20000 : 8000);
    try {
      const response = await fetch(new Request(address.href, {cache:'reload', signal:controller.signal}));
      if (!response.ok) throw Error('HTTP ' + response.status);
      if (required && isReleaseShell(url)) {
        const html = await response.clone().text();
        if (!html.includes('name="scs-release" content="' + RELEASE + '"')) throw Error('Release not yet available');
      } else if (required && /\.(?:js|css)\?/i.test(url) && /text\/html/i.test(response.headers.get('content-type') || '')) {
        throw Error('Received a page instead of an app file');
      }
      // Cache under the canonical release URL, not the retry URL.
      await cache.put(url, response);
      return;
    } catch (error) {
      lastError = error;
      if (attempt + 1 < attempts) console.warn('Retrying SCS app asset:', url, error.message);
    } finally { clearTimeout(timeout); }
  }
  if (required) throw Error('Required app asset unavailable: ' + url + ' (' + (lastError?.message || 'network error') + ')');
}
async function downloadBatch(cache, urls, required) {
  let next = 0, failure;
  await Promise.all(Array.from({length: Math.min(DOWNLOAD_PARALLEL, urls.length)}, async () => {
    while (!failure && next < urls.length) {
      const url = urls[next++];
      try { await downloadAsset(cache, url, required); }
      catch (error) { failure = error; }
    }
  }));
  if (failure) throw failure;
}
self.addEventListener('install', function(event) {
  event.waitUntil((async function(){
    const cache = await caches.open(CACHE_NAME);
    const required = [...new Set(REQUIRED)];
    // Confirm all published shells before downloading code. During a Pages
    // rollout, a stale shell causes a retry rather than a mixed installation.
    try {
      await downloadBatch(cache, required.filter(isReleaseShell), true);
      await downloadBatch(cache, required.filter(url => !isReleaseShell(url)), true);
      await downloadBatch(cache, [...new Set(ASSETS)].filter(url => !required.includes(url)), false);
    } catch (error) {
      console.error('SCS update incomplete; retaining the active release:', error.message);
      throw error;
    }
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
