// The V2 pilot supports module-scoped OAuth sessions only.
(() => {
 const moduleName=window.SCSSportContext?.appModule || 'shared';
 const originalFetch=window.fetch.bind(window);
 window.fetch=(input,options)=>{
  const url=new URL(input.url || input,document.baseURI);
  if(url.origin===WORKER_URL && !/^\/(health|auth\/(google|line)\/(start|device|handoff\/(create|status))|v2\/session\/(login|check|logout))$/.test(url.pathname)){
   return Promise.resolve(Response.json({error:'This feature is unavailable in V2 staging.'},{status:503}));
  }
  return originalFetch(input,options);
 };
 async function post(path,body){
  const response=await fetch(WORKER_URL+path,{method:'POST',headers:{'Content-Type':'application/json','X-SCS-App':moduleName},body:JSON.stringify(body),keepalive:path.endsWith('/logout'),signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw Object.assign(new Error('V2 request failed'),{status:response.status});
  return response.json();
 }
 const session=(op,body)=>post('/v2/session/'+op,body);
 async function login(ticket){
  try {
   const data=await session('login',{ticket});
   if(!data.accountId||!data.sessionToken||!(data.expiresAt>Date.now()))throw Error();
   const user={id:data.accountId,nickname:'SCS Member',membershipCount:data.membershipCount,v2Expires:data.expiresAt};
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
  const sessionToken=_getLocalToken();
  if(sessionToken)await session('logout',{accountId,sessionToken});
 };
 // Complete the handoff in the original window. No credentials in the URL.
 let active=false;
 async function start(provider){
  if(active)return;
  const info=document.getElementById('v2-info');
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
