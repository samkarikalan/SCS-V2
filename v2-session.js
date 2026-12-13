// The V2 pilot supports module-scoped OAuth sessions only.
(() => {
 const moduleName=window.SCSSportContext?.appModule || 'shared';
 const originalFetch=window.fetch.bind(window);
 window.fetch=(input,options)=>{
  const url=new URL(input.url || input,document.baseURI);
  if(url.origin===WORKER_URL && !/^\/(health|v2\/clubs\/search|v2\/sub\/(verify|purchase-request|purchase-status|purchase-cancel)|auth\/(google|line)\/(start|device|handoff\/(create|status))|v2\/session\/(login|check|logout))$/.test(url.pathname)){
   return Promise.resolve(Response.json({error:'This feature is unavailable in V2 staging.'},{status:503}));
  }
  return originalFetch(input,options);
 };
 async function post(path,body){
  const response=await fetch(WORKER_URL+path,{method:'POST',headers:{'Content-Type':'application/json','X-SCS-App':moduleName},body:JSON.stringify(body),keepalive:path.endsWith('/logout'),signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw Object.assign(new Error('V2 request failed'),{status:response.status});
  return response.json();
 }
 window.scsV2SearchClubs=async query=>{
  const accountId=authGetUser()?.id,sessionToken=_getLocalToken();
  if(!accountId||!sessionToken)throw Object.assign(Error(),{status:401});
  const sport=window.SCSClubSport?.current()||window.SCSSportContext?.sport;
  const result=await post('/v2/clubs/search',{accountId,sessionToken,query,sport});
  if(authGetUser()?.id!==accountId||sessionToken!==_getLocalToken())throw Object.assign(Error(),{status:401});
  return result.clubs;
 };
 const session=(op,body)=>post('/v2/session/'+op,body);
 // Snapshots are display-only and stay in memory, scoped to one session.
 let clubsCache=null;
 function rememberClubs(data,accountId,sessionToken){
  const snap=data.snapshot;
  if(snap?.profile?.id!==accountId || !['clubs','memberships','managerGrants','pending'].every(k=>Array.isArray(snap[k])))return;
  clubsCache={accountId,sessionToken,snap};
 }
 window.scsV2MyClubs=async function(accountId){
  const sessionToken=_getLocalToken();
  const current=()=>sessionToken && _getLocalToken()===sessionToken && authGetUser()?.id===accountId;
  if(!current())throw Object.assign(Error(),{status:401});
  const cached=clubsCache?.accountId===accountId && clubsCache.sessionToken===sessionToken;
  const result=await session('check',{accountId,sessionToken,includeClubs:!cached});
  if(!current() || !result.valid || !(result.expiresAt>Date.now()))throw Object.assign(Error(),{status:401});
  if(!cached)rememberClubs(result,accountId,sessionToken);
  if(clubsCache?.accountId!==accountId||clubsCache.sessionToken!==sessionToken)throw Object.assign(Error(),{status:409});
  return clubsCache.snap;
 };
 async function login(ticket){
  try {
   const data=await session('login',{ticket});
   if(!data.accountId||!data.sessionToken||!(data.expiresAt>Date.now()))throw Error();
   clubsCache=null;
   rememberClubs(data,data.accountId,data.sessionToken);
   const user={id:data.accountId,nickname:'SCS Member',membershipCount:data.membershipCount,v2Expires:data.expiresAt};
   clearSubscription();
   _setLocalToken(data.sessionToken);
   _authUser=user;
   localStorage.setItem('auth_user',JSON.stringify(user));
   return {user};
  }catch{return {error:'Unable to start the V2 session. Please sign in again.'}}
 }
 authCompleteGoogleLogin=authCompleteLineLogin=login;
 _readServerToken=async accountId=>{
  const sessionToken=_getLocalToken();
  if(!sessionToken||!(authGetUser()?.v2Expires>Date.now()))return {noRow:true};
  try {
   const data=await session('check',{accountId,sessionToken});
   return data.valid&&data.expiresAt>Date.now()?{token:sessionToken}:{noRow:true};
  } catch(e){return e.status===401?{noRow:true}:{networkError:true}}
 };
 _deleteServerSession=async accountId=>{
  clubsCache=null;
  const sessionToken=_getLocalToken();
  if(sessionToken)await session('logout',{accountId,sessionToken});
 };
 // Complete the handoff in the original window. No credentials in the URL.
 // Keep the original welcome screen. Never collect passwords while the
 // pilot supports only provider-issued tickets.
 const welcome=document.querySelector('#authWelcome .auth-welcome-btns');
 const info=document.createElement('small');
 info.id='v2-info';
 info.setAttribute('role','status');
 info.style.textAlign='center';
 const showInfo=message=>{ info.textContent=message; if(!info.isConnected)welcome.prepend(info); };
 for(const id of ['authLogin','authSignup','authForgot','authClaim']){
  const form=document.querySelector('#'+id+' .auth-form');
  if(!form)continue;
  form.querySelectorAll('input,select,textarea,button').forEach(control=>control.disabled=true);
  const notice=document.createElement('div');
  notice.setAttribute('role','status');
  notice.textContent='Password accounts are unavailable in V2. Continue with Google or LINE to sign in or create an account.';
  const choices=document.createElement('div');
  choices.style.cssText='display:grid;gap:8px;margin-top:10px';
  for(const provider of ['google','line']){
   const button=welcome.querySelector('.auth-btn-'+provider).cloneNode(true);
   for(const attr of ['hidden','aria-hidden','tabindex','style','onclick'])button.removeAttribute(attr);
   button.onclick=()=>{authShowScreen('welcome');start(provider)};
   choices.append(button);
  }
  notice.append(choices);
  form.prepend(notice);
 }
 let active=false;
 async function start(provider){
  if(active)return;
  showInfo('Starting sign-in…');
  const popup=window.open('about:blank','_blank');
  if(!popup){info.textContent='Allow pop-ups for sign-in and try again.';return}
  popup.opener=null;
  active=true;
  const h=authCreateLineHandoff(),base='/auth/'+provider+'/handoff/';
  info.textContent='Finish sign-in in the new tab, then return here.';
  let closedAt=0;
  try {
   await post(base+'create',{id:h.id,verifier:h.verifier,deviceCode:h.deviceCode});
   popup.location.replace(WORKER_URL+'/auth/'+provider+'/start?handoff_id='+encodeURIComponent(h.id));
   while(Date.now()<h.expiresAt){
    await new Promise(resolve=>setTimeout(resolve,1800));
    if(document.hidden)continue;
    const r=await post(base+'status',{id:h.id,verifier:h.verifier});
    if(r.status==='complete'&&r.ticket){
     popup.close();
     const result=await login(r.ticket);
     if(result.error)throw Error();
     info.textContent='Signed in';
     updateProfileBtn();
     await authAfterLogin(result.user);
     return;
    }
    if(r.status!=='pending')break;
    if(popup.closed){closedAt ||= Date.now();if(Date.now()-closedAt>15000)break}
   }
   info.textContent='Sign-in expired or cancelled. Try again.';
  }catch{info.textContent='Sign-in could not finish. Please try again.'}
  finally{active=false;if(!popup.closed)popup.close()}
 }
 authStartGoogleLogin=()=>start('google');
 authStartLineLogin=()=>start('line');
})();
