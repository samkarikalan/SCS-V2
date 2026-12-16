/* ============================================================
   SUBSCRIPTION MODULE v4 — Proxied via Cloudflare Worker
   No Supabase URL or keys in this file.
   All license/purchase calls go to WORKER_URL/sub/*
============================================================ */

// WORKER_URL is defined in supabase.js — loaded before this file

/* ── Storage keys ── */
const SK_TRIAL  = 'sub_first_install';
const SK_PLAN   = 'scs_license_plan';
const SK_EXPIRY = 'scs_license_expiry';
const SK_ACTIVATED = 'scs_license_activated';
const SK_EMAIL  = 'scs_sub_email';
const SK_ACCOUNT = 'scs_sub_account_id';
const SK_KEY    = 'scs_license_key';
const SK_SID    = 'scs_session_id';
const SK_DENY_REASON = 'scs_access_deny_reason';
const SK_DENY_UNTIL  = 'scs_access_deny_until';
const SK_VERIFIED_ACCOUNT = 'scs_license_verified_account';
var _licenseCheckInFlight = null, _licenseLastCheck = 0, _upgradeBuilding = null;
const TRIAL_DAYS = 1;

function _subT(key, fallback, values) {
  var value = (typeof t === 'function') ? t(key) : key;
  if (!value || value === key) value = fallback || key;
  return String(value).replace(/\{(\w+)\}/g, function(_, name) {
    return values && values[name] != null ? String(values[name]) : '';
  });
}

/* ── Worker helpers (subscription routes) ── */
async function _wPost(path, body) {
  if(navigator.onLine===false || window.SCSRoundStorage?.networkPaused())return null;
  await window.SCSRoundStorage?.waitForNetwork();
  try {
    if (!['/sub/verify','/sub/purchase-request','/sub/purchase-status','/sub/purchase-cancel'].includes(path))return null;
    const {accountId,sessionToken,plan,duration_months}=body;
    if(!accountId||!sessionToken)return null;
    const res = await fetch(WORKER_URL + '/v2' + path, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({accountId,sessionToken,plan,duration_months,deviceId:getDeviceId()}),signal:AbortSignal.timeout(12000)
    });
    if (!res.ok) {
      if(path==='/sub/purchase-request')return {success:false,error:res.status===401?'Sign in again before requesting Pro.':'Pro requests are temporarily unavailable. Please retry.'};
      return null;
    }
    if(accountId!==authGetUser()?.id || sessionToken!==_getLocalToken())return null;
    return await res.json();
  } catch(e) { return null; }
}

/* ── Clear all subscription data ── */
function clearSubscription() {
  clearServerDeny();_accessToken=null;_accessAllowed=false;_accessExpiry=0;_accessPlan=null;_licenseLastCheck=0;
  localStorage.removeItem(SK_VERIFIED_ACCOUNT);
  if (_planTimer) {clearInterval(_planTimer);_planTimer=null;}
  if (_sessionTimer) {clearInterval(_sessionTimer);_sessionTimer=null;}
  localStorage.removeItem('scs_sub_email');
  localStorage.removeItem('scs_sub_account_id');
  localStorage.removeItem('scs_license_plan');
  localStorage.removeItem('scs_license_expiry');
  localStorage.removeItem('scs_license_activated');
  localStorage.removeItem('scs_license_key');
  localStorage.removeItem('scs_session_id');
  localStorage.removeItem('scs_access_deny_reason');
  localStorage.removeItem('scs_access_deny_until');
  localStorage.removeItem('sub_first_install');
  if (typeof scsRefreshAccountPlanPill === 'function') scsRefreshAccountPlanPill();
}

/* ── Single license check ── */
function _subscriptionIdentity(userOrEmail) {
  var current = (typeof authGetUser === 'function') ? authGetUser() : null;
  var user = (userOrEmail && typeof userOrEmail === 'object') ? userOrEmail : current;
  var legacyEmail = typeof userOrEmail === 'string' ? userOrEmail : '';
  var accountId = user && user.id != null ? String(user.id) : (localStorage.getItem(SK_ACCOUNT) || '');
  var email = (user && user.email) || legacyEmail || localStorage.getItem(SK_EMAIL) || '';
  email = String(email || '').trim().toLowerCase();
  var displayName = String((user && (user.nickname || user.displayName)) || '').trim();
  var authProvider = String((user && user.authProvider) || (email ? 'email' : 'line')).trim();
  var sessionToken = (typeof _getLocalToken === 'function') ? (_getLocalToken() || '') : '';

  if (accountId && localStorage.getItem(SK_ACCOUNT)!==accountId) {clearSubscription();localStorage.setItem(SK_ACCOUNT, accountId);}
  if (email) localStorage.setItem(SK_EMAIL, email);
  return { accountId: accountId, userAccountId: accountId, email: email || null,
    displayName: displayName, authProvider: authProvider, sessionToken: sessionToken };
}

function _hasSubscriptionIdentity(identity) {
  return !!(identity && (identity.accountId || identity.email));
}

async function checkLicense(userOrEmail) {
  var identity = _subscriptionIdentity(userOrEmail);
  if (!_hasSubscriptionIdentity(identity)) return;
  _initTrial();
  const allowed=await restorePlanByIdentity(identity);
  subShowTrialBanner();
  return allowed;
}

/* ── Trial ── */
function _initTrial() {
  if (!localStorage.getItem(SK_TRIAL)) {
    localStorage.setItem(SK_TRIAL, Date.now().toString());
  }
}

/* Single subscription-date source: last server-verified record cached locally.
   Do not restart a trial based on this device's installation timestamp. */
function _scsSubscriptionDate(value) {
  if (!value) return NaN;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : NaN;
}
function _scsCacheSubscriptionDates(data) {
  if (!data || !data.plan) return;
  localStorage.setItem(SK_PLAN, data.plan);
  // Only replace dates when supplied; a response omitting a field is not a deletion.
  if (data.expires_at != null) {
    if (data.expires_at) localStorage.setItem(SK_EXPIRY, data.expires_at);
    else localStorage.removeItem(SK_EXPIRY);
  }
  if (data.activated_at != null) {
    if (data.activated_at) localStorage.setItem(SK_ACTIVATED, data.activated_at);
    else localStorage.removeItem(SK_ACTIVATED);
  }
}
function getLicenseActivated() { return localStorage.getItem(SK_ACTIVATED) || null; }
function isTrialActive() {
  if (!scsVerifiedLocalOwner() || isServerAccessDenied() || getLicensePlan() !== 'trial') return false;
  const expiry = _scsSubscriptionDate(getLicenseExpiry());
  return Number.isFinite(expiry) && expiry > Date.now();
}
function getTrialDaysLeft() {
  if (getLicensePlan() !== 'trial') return null;
  const expiry = _scsSubscriptionDate(getLicenseExpiry());
  return Number.isFinite(expiry) ? Math.max(0, Math.ceil((expiry - Date.now()) / 86400000)) : null;
}

/* ── Plan ── */
function getLicensePlan()   { return localStorage.getItem(SK_PLAN)   || null; }
function getLicenseExpiry() { return localStorage.getItem(SK_EXPIRY) || null; }

function isLicenseValid() {
  if(!scsVerifiedLocalOwner()||isServerAccessDenied())return false;
  const plan   = getLicensePlan();
  const expiry = getLicenseExpiry();
  if (!plan || plan === 'trial') return false;
  if (expiry && new Date(expiry) < new Date()) return false;
  return true;
}

function isPro()   { return isLicenseValid() && getLicensePlan() === 'pro'; }
function isBasic() { return isLicenseValid() && getLicensePlan() === 'basic'; }
function scsVerifiedLocalOwner() {const user=typeof authGetUser==='function'?authGetUser():null;return !!user?.id&&localStorage.getItem(SK_VERIFIED_ACCOUNT)===String(user.id);}
function hasLocalFullAccess() { return scsVerifiedLocalOwner() && (isTrialActive() || isPro()); }
function hasLocalAnyAccess()  { return scsVerifiedLocalOwner() && (isTrialActive() || isLicenseValid()); }
function hasFullAccess() {
  if (isServerAccessDenied()) return false;
  if (_accessToken && Date.now() < _accessExpiry) {
    return _accessAllowed && (_accessPlan === 'pro' || _accessPlan === 'trial');
  }
  return hasLocalFullAccess();
}
function hasAnyAccess()  {
  if (isServerAccessDenied()) return false;
  if (_accessToken && Date.now() < _accessExpiry) return _accessAllowed;
  return hasLocalAnyAccess();
}

/* ── Server-issued access token (in-memory only — cannot be faked) ── */
var _accessToken     = null;   // token string from server
var _accessPlan      = null;   // 'pro' | 'basic' | 'trial'
var _accessExpiry    = 0;      // token expiry timestamp (ms)
var _accessAllowed   = false;  // server said allowed
var _accessDenyReason = localStorage.getItem(SK_DENY_REASON) || null;
var _accessDenyUntil  = parseInt(localStorage.getItem(SK_DENY_UNTIL) || '0', 10) || 0;

function isServerAccessDenied() {
  if (!_accessDenyReason) {
    _accessDenyReason = null;
    _accessDenyUntil = 0;
    localStorage.removeItem(SK_DENY_REASON);
    localStorage.removeItem(SK_DENY_UNTIL);
    return false;
  }
  return true;
}

function rememberServerDeny(reason) {
  _accessDenyReason = reason || 'denied';
  _accessDenyUntil = Date.now() + 2 * 60 * 60 * 1000;
  localStorage.setItem(SK_DENY_REASON, _accessDenyReason);
  localStorage.setItem(SK_DENY_UNTIL, String(_accessDenyUntil));
}

function clearServerDeny() {
  _accessDenyReason = null;
  _accessDenyUntil = 0;
  localStorage.removeItem(SK_DENY_REASON);
  localStorage.removeItem(SK_DENY_UNTIL);
}

function getDeviceId() {
  let id = localStorage.getItem('scs_device_id');
  if (!id) {
    id = 'dev_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    localStorage.setItem('scs_device_id', id);
  }
  return id;
}

/* Call once on login and once on every session start */
async function verifyAccessWithServer(userOrIdentity) {
  try {
    const identity = (userOrIdentity && userOrIdentity.accountId !== undefined)
      ? userOrIdentity : _subscriptionIdentity(userOrIdentity);
    if (!_hasSubscriptionIdentity(identity)) return false;
    const deviceId = getDeviceId();
    if (navigator.onLine===false || window.SCSRoundStorage?.networkPaused()) return !isServerAccessDenied()&&hasLocalAnyAccess();
    const data = await _wPost('/sub/verify', Object.assign({}, identity, { deviceId: deviceId }));
    if (String(authGetUser()?.id||'')!==identity.accountId || _getLocalToken()!==identity.sessionToken) return false;
    if (!data) return !isServerAccessDenied()&&hasLocalAnyAccess();
    _licenseLastCheck=Date.now();
    if (data.plan) localStorage.setItem(SK_VERIFIED_ACCOUNT,identity.accountId);

    if (data.plan) {
      localStorage.removeItem(SK_EXPIRY);
      localStorage.removeItem(SK_ACTIVATED);
      _scsCacheSubscriptionDates(data);
    }
    if (data.allowed) {
      clearServerDeny();
      _accessAllowed = true;
      _accessPlan    = data.plan || 'trial';
      _accessToken   = data.token || null;
      _accessExpiry  = Date.now() + 2 * 60 * 60 * 1000; // 2 hours

      // Mirror to localStorage for UI display only (not used for gating)
      _scsCacheSubscriptionDates(data);
    } else {
      _accessAllowed = false;
      _accessPlan    = null;
      _accessToken   = null;
      _accessExpiry  = 0;
      rememberServerDeny(data.reason);
      if (data.reason === 'expired') {
        _subToast('⚠️ Your subscription has expired');
      } else if (data.reason === 'wrong_device') {
        _subToast('⚠️ This account is active on another device');
      }
    }
    scsRefreshAccountPlanPill();
    return _accessAllowed;
  } catch (e) {
    // Network error — fall back to local check so offline still works
    console.warn('verifyAccessWithServer failed, falling back to local:', e);
    if (isServerAccessDenied()) {
      _accessAllowed = false;
      _accessPlan    = null;
      return false;
    }
    _accessAllowed = hasLocalAnyAccess();
    _accessPlan    = getLicensePlan() || (isTrialActive() ? 'trial' : null);
    scsRefreshAccountPlanPill();
    return _accessAllowed;
  }
}

/* Account menu plan: only a server-verified plan may be displayed.
   Uses /sub/verify, which reads Supabase user_plans through the existing Worker. */
/* Hide renewal only for server-verified Pro with more than 30 days remaining. */
function scsShouldHideSubscriptionMenu() {
  var verified = !!(hasLocalAnyAccess() && Date.now() < _accessExpiry && _accessAllowed && !isServerAccessDenied());
  if (!verified || String(_accessPlan || '').toLowerCase() !== 'pro') return false;
  var expiry = getLicenseExpiry();
  var expiresAt = expiry ? Date.parse(expiry) : NaN;
  // A verified Pro without an expiry is treated as non-expiring.
  return !Number.isFinite(expiresAt) || expiresAt - Date.now() > 30 * 24 * 60 * 60 * 1000;
}
function scsUpdateSubscriptionMenuVisibility() {
  document.querySelectorAll('[data-scs-subscription-menu]').forEach(function (item) {
    var role = document.body.dataset.scsRoleWorkspace || 'member';
    var roles = String(item.getAttribute('data-scs-roles') || '').split(/\s+/);
    item.hidden = roles.indexOf(role) < 0 || scsShouldHideSubscriptionMenu();
  });
}
function scsRefreshAccountPlanPill() {
  scsUpdateSubscriptionMenuVisibility();
  var pill = document.getElementById('scsAccountPlanPill');
  if (!pill) return;
  var verified = hasLocalAnyAccess() && Date.now() < _accessExpiry && _accessAllowed && !isServerAccessDenied();
  var plan = verified ? String(_accessPlan || '').toLowerCase() : '';
  if (plan !== 'pro' && plan !== 'trial') {
    pill.hidden = true;
    pill.textContent = '';
    pill.removeAttribute('data-plan');
    return;
  }
  pill.textContent = plan === 'pro' ? 'Pro' : 'Trial';
  pill.dataset.plan = plan;
  pill.hidden = false;
}

/* Token refresh — called if token is older than 1.5 hours */
async function _refreshTokenIfNeeded(userOrIdentity) {
  const identity = _subscriptionIdentity(userOrIdentity);
  if (!_hasSubscriptionIdentity(identity)) return;
  const remainingMs = _accessExpiry - Date.now();
  if (remainingMs > 30 * 60 * 1000) return; // still > 30 min, no need
  await verifyAccessWithServer(identity);
}

function canAccessMode(mode) {
  if (isServerAccessDenied()) return false;
  // Server token overrides everything if present and valid
  if (_accessToken && Date.now() < _accessExpiry) {
    if (!_accessAllowed) return false;
    if (mode === 'viewer') return true;   // viewer is always free
    return _accessPlan === 'pro' || _accessPlan === 'trial';
  }
  // Fallback to local (offline or before first verify)
  if (isPro()) return true;
  if (isTrialActive() && !isBasic()) return true;
  if (mode === 'viewer') return hasAnyAccess();
  return false;
}

function showModeUpgradePrompt(mode) {
  showUpgradeScreen(_subT('proRequiredForMode', 'Pro required for {mode} mode', { mode: mode }));
}

/* ── Restore plan by email from Worker ── */
async function restorePlanByIdentity(userOrIdentity) {
  const identity = (userOrIdentity && userOrIdentity.accountId !== undefined)
    ? userOrIdentity : _subscriptionIdentity(userOrIdentity);
  if (!_hasSubscriptionIdentity(identity)) return false;
  return verifyAccessWithServer(identity);

}

async function restorePlanByEmail(email) {
  return restorePlanByIdentity(_subscriptionIdentity(email));
}

/* ── On login ── */
async function onUserLogin(userOrEmail) {
  const identity = _subscriptionIdentity(userOrEmail);
  if (!_hasSubscriptionIdentity(identity)) return;
  _initTrial();
  const allowed=await scsCheckAccountLicense(true);
  startPlanWatch();
  subShowTrialBanner();
  return allowed;
}

/* ── Validate key ── */
async function validateLicenseKey(key) {
  key = key.trim().toUpperCase();
  const data = await _wPost('/sub/activate', { key });
  if (!data) return { valid: false, error: _subT('networkTryAgain', 'Network error — please try again') };
  if (!data.valid) return { valid: false, error: data.error || _subT('invalidLicenseKey', 'Invalid key') };
  return { valid: true, plan: data.plan, expiry: data.expiry };
}

/* ── Activate key ── */
async function activateLicenseKey(key) {
  key = key.trim().toUpperCase();
  const identity = _subscriptionIdentity();
  if (!_hasSubscriptionIdentity(identity)) return { valid: false, error: _subT('pleaseLoginFirst', 'Please log in first') };
  const data = await _wPost('/sub/activate', Object.assign({ key: key }, identity));
  if (!data || !data.valid) return { valid: false, error: (data && data.error) || _subT('invalidLicenseKey', 'Invalid key') };

  localStorage.setItem(SK_PLAN, data.plan);
  localStorage.setItem(SK_KEY,  key);
  if (data.expiry) localStorage.setItem(SK_EXPIRY, data.expiry);
  else localStorage.removeItem(SK_EXPIRY);

  return { valid: true, plan: data.plan, expiry: data.expiry };
}

/* ── QC: re-validate plan every 5 mins ── */
var _planTimer = null;
function startPlanWatch() {
  if (_planTimer) clearInterval(_planTimer);
  _planTimer = setInterval(async function() {
    if (document.hidden || window.SCSRoundStorage?.networkPaused() || !authGetUser()?.id || authGetUser()?.guest) return;
    await scsRequireAccountLicense(true);
    subShowTrialBanner();
  }, 5 * 60 * 1000);
}

/* ── Session management ── */
async function registerSession(userOrIdentity) {
  const identity = (userOrIdentity && userOrIdentity.accountId !== undefined)
    ? userOrIdentity : _subscriptionIdentity(userOrIdentity);
  if (!_hasSubscriptionIdentity(identity)) return;
  const deviceId = getDeviceId();
  localStorage.setItem(SK_SID, deviceId);
  await _wPost('/sub/register-session', Object.assign({}, identity, { deviceId: deviceId }));
}

async function validateSession(userOrIdentity) {
  const identity = (userOrIdentity && userOrIdentity.accountId !== undefined)
    ? userOrIdentity : _subscriptionIdentity(userOrIdentity);
  if (!_hasSubscriptionIdentity(identity)) return true;
  const deviceId = localStorage.getItem(SK_SID) || getDeviceId();
  localStorage.setItem(SK_SID, deviceId);
  const data = await _wPost('/sub/validate-session', Object.assign({}, identity, { deviceId: deviceId }));
  if (!data) return true;
  return data.valid;
}

var _sessionTimer = null;
function startSessionWatch(userOrIdentity) {
  const identity = (userOrIdentity && userOrIdentity.accountId !== undefined)
    ? userOrIdentity : _subscriptionIdentity(userOrIdentity);
  if (_sessionTimer) clearInterval(_sessionTimer);
  _sessionTimer = setInterval(async function() {
    if (window.SCSRoundStorage?.networkPaused()) return;
    const valid = await validateSession(identity);
    if (!valid) {
      clearInterval(_sessionTimer);
      localStorage.removeItem(SK_SID);
      alert(_subT('loggedInAnotherDevice', 'You have been logged in on another device. Please login again.'));
      location.reload();
    }
  }, 60000);
}

/* ── Purchase requests ── */
async function createPurchaseRequest(plan, durationMonths) {
  const identity = _subscriptionIdentity();
  if (!_hasSubscriptionIdentity(identity)) return { success: false, error: _subT('pleaseLoginFirst', 'Please log in first') };
  return await _wPost('/sub/purchase-request', Object.assign({ plan: plan, duration_months: durationMonths || null }, identity)) || { success: false, error: _subT('networkError', 'Network error') };
}

async function getPurchaseRequestStatus() {
  const identity = _subscriptionIdentity();
  if (!_hasSubscriptionIdentity(identity)) return null;
  const data = await _wPost('/sub/purchase-status', identity);
  if (!data || !data.found) return null;
  return data;
}

async function cancelPurchaseRequest() {
  const identity = _subscriptionIdentity();
  if (!_hasSubscriptionIdentity(identity)) return;
  return (await _wPost('/sub/purchase-cancel', identity))?.ok;
}

/* ── App config (payment details) ── */
async function _getAppConfig() {
  try {
    const data = await _wPost('/sub/app-config', {});
    return data || {};
  } catch(e) { return {}; }
}

/* ── Activate from settings ── */
async function settingsActivateKey() {
  const input = document.getElementById('settingsKeyInput');
  const errEl = document.getElementById('settingsKeyError');
  const key   = input ? input.value.trim() : '';
  if (!key) { if (errEl) errEl.textContent = _subT('enterLicenseKey', 'Please enter a license key'); return; }
  if (errEl) errEl.textContent = '⏳ ' + _subT('validating', 'Validating...');
  const result = await activateLicenseKey(key);
  if (!result.valid) { if (errEl) errEl.textContent = '❌ ' + result.error; return; }
  if (errEl) errEl.textContent = '';
  if (input) input.value = '';
  subShowTrialBanner();
  _subToast('✅ ' + _subT('planActivated', '{plan} plan activated!', { plan: result.plan.toUpperCase() }));
  setTimeout(function() { location.reload(); }, 1500);
}

/* ── Activate from upgrade screen ── */
async function upgradeActivateKey() {
  const input = document.getElementById('upgradeKeyInput');
  const errEl = document.getElementById('upgradeKeyError');
  const key   = input ? input.value.trim() : '';
  if (!key) { if (errEl) errEl.textContent = _subT('enterLicenseKey', 'Please enter a license key'); return; }
  if (errEl) errEl.textContent = '⏳ ' + _subT('validating', 'Validating...');
  const result = await activateLicenseKey(key);
  if (!result.valid) { if (errEl) errEl.textContent = '❌ ' + result.error; return; }
  hideUpgradeScreen();
  subShowTrialBanner();
  _subToast('✅ ' + _subT('planActivated', '{plan} plan activated!', { plan: result.plan.toUpperCase() }));
  setTimeout(function() { location.reload(); }, 1500);
}

/* Use the existing purchase request endpoint for the selected Pro period. */
var scsSelectedProPeriod = 0;
function scsSelectProPeriod(months) {
  scsSelectedProPeriod = months;
  document.querySelectorAll('.scs-subscription-option').forEach(function(btn) {
    var chosen = Number(btn.dataset.months) === months;
    btn.classList.toggle('is-selected', chosen);
    btn.setAttribute('aria-pressed', String(chosen));
  });
  var cta = document.querySelector('#settingsSubActions .scs-subscription-cta');
  if (cta) cta.textContent = 'Request ' + (months === 12 ? '1 Year' : months + ' Months') + ' Pro';
}
async function scsRequestSelectedProPeriod() {
  if (!scsSelectedProPeriod) { alert('Please select a Pro period.'); return; }
  if (![3, 6, 12].includes(scsSelectedProPeriod)) return;
  var btn = document.querySelector('#settingsSubActions .scs-subscription-cta');
  if (btn) btn.disabled = true;
  try {
    var result = await createPurchaseRequest('pro', scsSelectedProPeriod);
    if (!result || !result.success) { alert(result && result.error || 'Request failed. Please try again.'); return; }
    alert('Pro request submitted for ' + scsSelectedProPeriod + ' months. Awaiting approval.');
  } finally { if (btn) btn.disabled = false; }
}
function scsUpdateSubscriptionDetails() {
  var planEl = document.getElementById('settingsTrialLabel');
  var statusEl = document.getElementById('scsSubStatus');
  var activeEl = document.getElementById('scsSubActivated');
  var expiryEl = document.getElementById('scsSubExpires');
  if (!planEl) return;
  var verified = !!(hasLocalAnyAccess() && Date.now() < _accessExpiry && _accessAllowed && !isServerAccessDenied());
  var plan = verified ? String(_accessPlan || '').toLowerCase() : String(getLicensePlan() || '').toLowerCase();
  if (statusEl) statusEl.textContent = verified ? 'Verified' : 'Not verified';
  if (activeEl) {
    var activated = getLicenseActivated();
    activeEl.textContent = Number.isFinite(_scsSubscriptionDate(activated)) ? new Date(activated).toLocaleDateString() : 'Not available';
  }
  if (expiryEl) {
    var expiry = getLicenseExpiry();
    if (expiry && !Number.isNaN(Date.parse(expiry))) expiryEl.textContent = new Date(expiry).toLocaleDateString();
    else expiryEl.textContent = 'Not available';
  }
  if (verified && (plan === 'trial' || plan === 'pro')) planEl.textContent = 'SCS ' + (plan === 'pro' ? 'Pro' : 'Trial');
}

/* ── Settings banner ── */
function subShowTrialBanner() {
  _initTrial();
  const labelEl   = document.getElementById('settingsTrialLabel');
  const valueEl   = document.getElementById('settingsTrialValue');
  const actionsEl = document.getElementById('settingsSubActions');
  if (isServerAccessDenied()) {
    if (actionsEl) actionsEl.style.display = 'block';
    if (labelEl) labelEl.textContent = _accessDenyReason === 'wrong_device' ? _subT('deviceLocked', 'Device Locked') : _subT('trialExpired', 'Trial Expired');
    if (valueEl) { valueEl.textContent = _accessDenyReason === 'wrong_device' ? _subT('activeAnotherDevice', 'Active on another device') : _subT('subscribeToContinue', 'Subscribe to continue'); valueEl.style.color = '#e63757'; }
  } else if (isPro()) {
    const expiry = getLicenseExpiry();
    if (labelEl) labelEl.textContent = '⭐ ' + _subT('proPlan', 'Pro Plan');
    if (valueEl) { valueEl.textContent = expiry ? _subT('activeExpires', 'Active · expires {date}', { date: new Date(expiry).toLocaleDateString() }) : _subT('active', 'Active'); valueEl.style.color = '#2dce89'; }
    if (actionsEl) actionsEl.style.display = 'block';
  } else if (isBasic()) {
    if (actionsEl) actionsEl.style.display = 'block';
    const expiry = getLicenseExpiry();
    if (labelEl) labelEl.textContent = '📱 ' + _subT('basicPlan', 'Basic Plan');
    if (valueEl) { valueEl.textContent = _subT('playerOnly', 'Player only') + (expiry ? ' · ' + _subT('expiresDate', 'expires {date}', { date: new Date(expiry).toLocaleDateString() }) : ''); valueEl.style.color = '#6c63ff'; }
  } else if (isTrialActive()) {
    if (actionsEl) actionsEl.style.display = 'block';
    const days = getTrialDaysLeft();
    if (labelEl) labelEl.textContent = '🎉 ' + _subT('freeTrial', 'Free Trial');
    if (valueEl) { valueEl.textContent = days === null ? 'Trial expiry not available' : _subT('daysRemainingCount', '{days} days remaining', { days: days }); valueEl.style.color = days !== null && days < 10 ? '#e63757' : '#2dce89'; }
  } else {
    if (actionsEl) actionsEl.style.display = 'block';
    if (labelEl) labelEl.textContent = getLicenseExpiry() && Date.parse(getLicenseExpiry())<=Date.now() ? 'Plan expired' : 'Plan unavailable';
    if (valueEl) { valueEl.textContent = _subT('subscribeToContinue', 'Subscribe to continue'); valueEl.style.color = '#e63757'; }
  }
  scsUpdateSubscriptionDetails();
}

/* One account license for all workspaces. Keep login/renewal reachable. */
async function scsCheckAccountLicense(force=false) {
  const user=authGetUser();if(!user?.id||user.guest)return true;
  const token=_getLocalToken(), key=String(user.id)+'|'+token;
  if(!token)return false;
  if(!force&&_licenseLastCheck&&Date.now()-_licenseLastCheck<60000)return hasAnyAccess();
  if(_licenseCheckInFlight?.key===key)return _licenseCheckInFlight.promise;
  const promise=verifyAccessWithServer(user).catch(()=>false);
  _licenseCheckInFlight={key,promise};
  try{return await promise;}finally{if(_licenseCheckInFlight?.promise===promise)_licenseCheckInFlight=null;}
}
async function scsRequireAccountLicense(force=false) {
  const user=authGetUser();if(!user?.id||user.guest)return true;
  const allowed=await scsCheckAccountLicense(force);
  if(String(authGetUser()?.id||'')!==String(user.id))return false;
  if(!allowed){await showUpgradeScreen();return false;}
  const screen=document.getElementById('upgradeScreen');if(screen?.dataset.required==='1'){screen.remove();location.reload();return false;}
  return true;
}
function scsBlockExpiredLicense(reason) {
  if(!authGetUser()?.id||authGetUser()?.guest)return;
  rememberServerDeny(reason||'expired');_accessAllowed=false;_accessToken=null;_accessExpiry=0;
  showUpgradeScreen().catch(()=>{});
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&authGetUser()?.id&&!authGetUser()?.guest&&(!hasAnyAccess()||Date.now()-_licenseLastCheck>60000))scsRequireAccountLicense(true).catch(()=>{});});
async function scsUpgradeCheckStatus(){
 const msg=document.getElementById('upgradeRequestMsg'),button=document.getElementById('scsUpgradeCheck');
 if(button)button.disabled=true;if(msg)msg.textContent='Checking license status…';
 try{if(await scsCheckAccountLicense(true)){document.getElementById('upgradeScreen')?.remove();location.reload();return;}
 const req=await getPurchaseRequestStatus();if(req)await _showUpgradeRequestStatus(req);
 if(msg)msg.textContent=navigator.onLine===false?'Connect to the internet to check your license.':'License not active yet. Please retry after administrator activation.';
 }finally{if(button)button.disabled=false;}
}
async function scsUpgradeLogout(){
 const user=authGetUser(),button=document.getElementById('scsUpgradeLogout'),msg=document.getElementById('upgradeRequestMsg');
 if(!user?.id){document.getElementById('upgradeScreen')?.remove();authShowScreen('welcome');return;}
 if(button)button.disabled=true;
 try{
  // Atomically archive private practice stores before the existing logout clears credentials.
  if(window.SCSOfflineDB?.archivePrivateData)await SCSOfflineDB.archivePrivateData(String(user.id));
  else throw Error('Local data protection is unavailable');
  if(String(authGetUser()?.id||'')!==String(user.id))return;
  authLogout({privateDataArchived:true});
  document.getElementById('upgradeScreen')?.remove();
  location.reload();
 }catch(e){if(msg)msg.textContent='Could not safely save local work. Logout cancelled. Please retry.';if(button)button.disabled=false;}
}
/* ── Upgrade screen ── */
async function showUpgradeScreen(reason) {
  const required=!!authGetUser()?.id&&!authGetUser()?.guest&&!hasAnyAccess();
  const existing=document.getElementById('upgradeScreen');
  if(existing&&existing.dataset.required===String(Number(required))){existing.style.display='flex';return;}
  if(existing)existing.remove();
  if(_upgradeBuilding){await _upgradeBuilding;const built=document.getElementById("upgradeScreen");if(built?.dataset.required===String(Number(required)))return;return showUpgradeScreen(reason);}
  const promise=_buildUpgradeScreen(reason,required);_upgradeBuilding=promise;
  try{return await promise;}finally{if(_upgradeBuilding===promise)_upgradeBuilding=null;}
}
async function _buildUpgradeScreen(reason,required) {
  const owner=String(authGetUser()?.id||'');

  const daysLeft  = getTrialDaysLeft();
  const isExpired = _accessDenyReason==='expired'||(getLicenseExpiry() && Date.parse(getLicenseExpiry())<=Date.now());
  const unknown = !isExpired && !hasAnyAccess();
  const isBasic_  = isBasic();

  var paypal = '', paypay = '', priceBasic = '200', pricePro = '1000';
  try {
    const cfg = await _getAppConfig();
    if (cfg.paypal)      paypal     = cfg.paypal;
    if (cfg.paypay)      paypay     = cfg.paypay;
    if (cfg.price_basic) priceBasic = cfg.price_basic;
    if (cfg.price_pro)   pricePro   = cfg.price_pro;
  } catch(e) {}

  if(owner!==String(authGetUser()?.id||''))return;
  const screen = document.createElement('dialog');
  screen.id = 'upgradeScreen';screen.dataset.required=String(Number(required));screen.setAttribute('role','dialog');screen.setAttribute('aria-modal','true');
  screen.style.cssText = 'position:fixed;inset:0;background:var(--bg,#0f0f1a);z-index:2147483646;display:flex;flex-direction:column;align-items:center;overflow-y:auto;padding:calc(24px + env(safe-area-inset-top)) 20px calc(24px + env(safe-area-inset-bottom));box-sizing:border-box;margin:0;border:0;width:100%;height:100%;max-width:none;max-height:none;color:var(--text,#fff);';

  screen.innerHTML =
    '<div style="width:100%;max-width:400px;">' +
    '<div style="text-align:right;margin-bottom:8px;">' +
      (required?'':'<button class="subscription-close-x" type="button" aria-label="Close" onclick="hideUpgradeScreen()">✕</button>') +
    '</div>' +
    '<div style="text-align:center;margin-bottom:28px;">' +
      '<div style="font-size:2.5rem;margin-bottom:10px;">' + (isExpired ? '⏰' : isBasic_ ? '⬆️' : '🏸') + '</div>' +
      '<div style="font-size:1.3rem;font-weight:800;color:var(--text,#fff);margin-bottom:6px;">' +
        (unknown ? (_accessDenyReason==='wrong_device'?'Device Locked':'Plan unavailable') : isExpired ? (getLicensePlan()==='trial'?'Trial Expired':'Plan expired') : isBasic_ ? _subT('upgradeToPro', 'Upgrade to Pro') : reason || _subT('subscribe', 'Subscribe')) +
      '</div>' +
      '<div style="font-size:0.82rem;color:var(--muted,#888);">' +
        (unknown ? 'Check your connection and sign in again.' : isExpired ? 'Your access period has ended.' : isBasic_ ? _subT('unlockAllFeatures', 'Unlock all features') : (daysLeft === null ? 'Trial expiry not available' : _subT('daysLeftTrial', '{days} days left in trial', { days: daysLeft }))) +
      '</div>' +
    '</div>' +
    '<div style="background:linear-gradient(135deg,rgba(108,99,255,0.15),rgba(0,212,255,0.08));border:1.5px solid rgba(108,99,255,0.4);border-radius:16px;padding:18px;margin-bottom:20px;position:relative;">' +
      '<div style="position:absolute;top:-10px;right:16px;background:#6c63ff;color:#fff;font-size:0.65rem;font-weight:700;padding:3px 10px;border-radius:20px;">' + _subT('recommended', 'RECOMMENDED') + '</div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<div style="font-weight:700;color:var(--text,#fff);">Pro</div>' +
        '<div style="font-size:1.1rem;font-weight:800;color:#6c63ff;">¥' + pricePro + '<span style="font-size:0.72rem;font-weight:400;color:var(--muted,#888)">/' + _subT('year', 'year') + '</span></div>' +
      '</div>' +
      '<div style="font-size:0.75rem;color:var(--muted,#888);margin-bottom:12px;">🏆 ' + _subT('allModesPlan', 'All modes · Organiser · Vault · Reports') + '</div>' +
      '<button id="reqProBtn" data-plan="pro" style="width:100%;padding:10px;border-radius:10px;border:none;background:linear-gradient(135deg,#7c3aed,#6c63ff);color:#fff;font-size:0.82rem;font-weight:700;cursor:pointer;font-family:inherit;">' + _subT('requestProPlan', 'Request Pro Plan') + '</button>' +
    '</div>' +
    '<div id="upgradeRequestStatus" style="margin-bottom:12px;"></div>' +
    '<div id="upgradeRequestMsg" style="color:#e63757;font-size:0.78rem;text-align:center;min-height:16px;margin-bottom:12px;"></div>' +
    (!required && !isExpired ? '<button onclick="hideUpgradeScreen()" style="width:100%;padding:12px;border-radius:10px;border:1px solid var(--border,#2a2a4a);background:transparent;color:var(--muted,#888);font-size:0.82rem;cursor:pointer;font-family:inherit;">' + (daysLeft === null ? 'Continue with Trial' : _subT('continueTrialDays', 'Continue with Trial ({days} days left)', { days: daysLeft })) + '</button>' : '') +
    '<button type="button" id="scsUpgradeCheck" style="width:100%;padding:13px;margin-top:10px;border-radius:10px;border:1px solid var(--border,#2a2a4a);background:transparent;color:var(--text,#fff);font:inherit;">Check License Status</button>' +
    '<button type="button" id="scsUpgradeLogout" style="width:100%;padding:13px;margin-top:10px;border-radius:10px;border:1px solid var(--border,#2a2a4a);background:transparent;color:#f39797;font:inherit;">Logout / Switch Account</button>' +
    '</div>';

  document.body.appendChild(screen);
  screen.addEventListener('cancel',event=>{event.preventDefault();if(!required)hideUpgradeScreen();});
  if(typeof screen.showModal==='function')screen.showModal();else screen.setAttribute('open','');
  screen.querySelector('#scsUpgradeCheck').onclick=scsUpgradeCheckStatus;
  screen.querySelector('#scsUpgradeLogout').onclick=scsUpgradeLogout;

  var basicBtn = document.getElementById('reqBasicBtn');
  var proBtn   = document.getElementById('reqProBtn');
  if (basicBtn) basicBtn.addEventListener('click', function() { submitRequest('basic'); });
  if (proBtn)   proBtn.addEventListener('click',   function() { submitRequest('pro'); });

  // Render the locked page before checking pending status, even on slow connections.
  if(proBtn)proBtn.disabled=true;
  getPurchaseRequestStatus().then(async req=>{if(!screen.isConnected||owner!==String(authGetUser()?.id||''))return;if(req?.status==='pending'&&req.hrsLeft>0)await _showUpgradeRequestStatus(req);else if(proBtn)proBtn.disabled=false;}).catch(()=>{if(proBtn&&screen.isConnected)proBtn.disabled=false;});
}

async function _showUpgradeRequestStatus(req) {
  var el = document.getElementById('upgradeRequestStatus');
  if (!el) return;
  const cfg    = await _getAppConfig();
  var paypal = cfg.paypal || '', paypay = cfg.paypay || '';
  var contact = '';
  if (paypal) contact += 'PayPal: ' + paypal + '\n';
  if (paypay) contact += 'PayPay: ' + paypay;
  const requestButton=document.getElementById('reqProBtn');if(requestButton){requestButton.disabled=true;requestButton.textContent='Pro Request Pending';}
  el.innerHTML =
    '<div style="background:rgba(0,230,118,0.08);border:1px solid rgba(0,230,118,0.2);border-radius:12px;padding:14px;">' +
      '<div style="color:#2dce89;font-weight:700;margin-bottom:6px;">⏳ ' + _subT('requestPendingHours', 'Request Pending — {hours}hrs left', { hours: req.hrsLeft }) + '</div>' +
      '<div style="font-size:0.78rem;color:var(--muted,#888);margin-bottom:8px;">' + _subT('planRequested', '{plan} plan requested', { plan: req.plan.toUpperCase() }) + '</div>' +
      (contact ? '<div style="font-size:0.78rem;color:var(--text,#fff);background:var(--surface,#1e1e2e);border-radius:8px;padding:10px;margin-bottom:8px;">💳 ' + _subT('paymentDetails', 'Payment details') + ': ' + contact + '</div>' : '<div style="font-size:0.78rem;color:var(--muted,#888);margin-bottom:8px;">' + _subT('paymentDetailsAfterAdmin', 'Payment details will appear after admin activates your request.') + '</div>') +
      '<button onclick="cancelAndRequest()" style="width:100%;padding:8px;border-radius:8px;border:1px solid var(--border,#2a2a4a);background:transparent;color:var(--muted,#888);font-size:0.75rem;cursor:pointer;font-family:inherit;">' + _subT('cancelRequestAgain', 'Cancel & Request Again') + '</button>' +
    '</div>';
}

async function submitRequest(plan) {
  var msgEl = document.getElementById('upgradeRequestMsg');
  if (msgEl) msgEl.textContent = '⏳ ' + _subT('submitting', 'Submitting...');
  const button=document.getElementById('reqProBtn');
  if(button)button.disabled=true;
  var result = await createPurchaseRequest(plan);
  if(button)button.disabled=false;
  if (!result || !result.success) { if (msgEl) msgEl.textContent = '❌ ' + (result?.error || _subT('failed', 'Failed')); return; }
  if (msgEl) msgEl.textContent = '';
  var req = await getPurchaseRequestStatus();
  if (req) await _showUpgradeRequestStatus(req);
  else if(msgEl)msgEl.textContent='Pro request saved. Use Check License Status to refresh.';
  _subToast(result.pending?'A Pro request is already pending.':'Pro request saved for review.');
}

async function cancelAndRequest() {
  if(!await cancelPurchaseRequest())return _subToast('Unable to cancel. Please retry.');
  var el = document.getElementById('upgradeRequestStatus');
  if (el) el.innerHTML = '';
  const requestButton=document.getElementById('reqProBtn');if(requestButton){requestButton.disabled=false;requestButton.textContent=_subT('requestProPlan','Request Pro Plan');}
  _subToast('✅ ' + _subT('requestCancelledNew', 'Cancelled. You can now submit a new request.'));
}

function hideUpgradeScreen() {
  var s = document.getElementById('upgradeScreen');
  if (s && (!authGetUser()?.id || authGetUser()?.guest || hasAnyAccess())) s.remove();
}

function subPayWith(method, id, price, plan) {
  var url  = '';
  var note = encodeURIComponent('SCS ' + plan.toUpperCase() + ' plan - ¥' + price + '/year');
  if (method === 'paypal') url = 'https://' + id + '/' + price + 'JPY?note=' + note;
  if (method === 'paypay') url = 'https://qr.paypay.ne.jp/' + id;
  if (url) window.open(url, '_blank');
  setTimeout(function() { alert(_subT('afterPaymentLicenseKey', 'After payment, you will receive a license key. Enter it in the Activate box to unlock your plan.')); }, 1000);
}

function _subToast(msg) {
  if (typeof _qcToast === 'function') { _qcToast(msg); return; }
  var el = document.getElementById('subToast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'subToast';
    el.style.cssText = 'position:fixed;bottom:80px;left:50%;transform:translateX(-50%);background:var(--surface,#1e1e2e);color:var(--text,#fff);padding:10px 18px;border-radius:20px;font-size:0.78rem;z-index:9999;box-shadow:0 4px 20px rgba(0,0,0,0.4);max-width:90vw;text-align:center;border:1px solid var(--border,#2a2a4a);display:none;';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.style.display = 'block';
  setTimeout(function() { el.style.display = 'none'; }, 4000);
}

function licenseCheck() { return !authGetUser()?.id||authGetUser()?.guest||hasAnyAccess(); }
function showLicenseScreen() { return showUpgradeScreen(); }
