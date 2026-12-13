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
