// The V2 pilot supports module-scoped OAuth sessions only.
(() => {
 const moduleName=window.SCSSportContext?.appModule || 'shared';
 const originalFetch=window.fetch.bind(window);
 window.fetch=(input,options)=>{
  const url=new URL(input.url || input,document.baseURI);
  if(url.origin===WORKER_URL&&/^\/(scoreboard\/guest|offline-library\/(get|manifest|all|put))$/.test(url.pathname))return originalFetch(WORKER_URL+'/v2'+url.pathname,options);
  if(url.origin===WORKER_URL && options?.method==='POST' && typeof options.body==='string' && /^\/(tournament\/|db\/)/.test(url.pathname)){
   let b;
   try{b=JSON.parse(options.body);}catch{return Promise.resolve(Response.json({error:'Invalid request'},{status:400}));}
   if(moduleName==='scoreboard'&&String(b.sessionToken||'').startsWith('scsg_')&&/^\/db\/(get|patch)$/.test(url.pathname)){
    return originalFetch(WORKER_URL+'/v2/guest/'+url.pathname.split('/').pop(),options);
   }
   let dest=url.pathname;
   if(dest.startsWith('/db/')&&(b.table==='tournaments'||(b.table==='sessions'&&new URLSearchParams(b.query).get('started_by')==='eq.__SCS_TOURNAMENT_COURT_CENTER__')))dest='/tournament/store/'+dest.split('/').pop();
   if(/^\/db\/(get|post|patch|delete)$/.test(dest)&&['players','venues','sessions','matches','live_sessions','slots','slot_claims','memberships'].includes(b.table)){
    b.clubId=b.clubId||getMyClub()?.id;
    return originalFetch(WORKER_URL+'/v2/practice/'+dest.split('/').pop(),{...options,body:JSON.stringify(b)});
   }
   if(/^\/tournament\/(engine|live|courts|editor|access|store\/(get|post|patch|delete|changes|resolve|delta|purge))$/.test(dest)){
    if(dest==='/tournament/live'&&b.action==='capabilities'){b.userAccountId=authGetUser()?.id;b.sessionToken=_getLocalToken();}
    return originalFetch(WORKER_URL+'/v2'+dest,{...options,body:JSON.stringify(b)});
   }
  }
  if(url.origin===WORKER_URL && !/^\/(health|v2\/roster|v2\/clubs\/(search|create|join|verify)|v2\/sub\/(verify|purchase-request|purchase-status|purchase-cancel)|auth\/(google|line)\/(start|device|handoff\/(create|status))|v2\/session\/(login|check|logout))$/.test(url.pathname)){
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
  clubsCache={accountId,sessionToken,snap,revision:data.revision};
 }
 window.scsV2MyClubs=async function(accountId){
  const sessionToken=_getLocalToken();
  const current=()=>sessionToken && _getLocalToken()===sessionToken && authGetUser()?.id===accountId;
  if(!current())throw Object.assign(Error(),{status:401});
  const cached=clubsCache?.accountId===accountId&&clubsCache.sessionToken===sessionToken&&Number.isFinite(clubsCache.revision);
  const result=await session('check',{accountId,sessionToken,includeClubs:!cached,revision:cached?clubsCache.revision:undefined});
  if(!current() || !result.valid || !(result.expiresAt>Date.now()))throw Object.assign(Error(),{status:401});
  if(result.snapshot)rememberClubs(result,accountId,sessionToken);
  if(clubsCache?.accountId!==accountId||clubsCache.sessionToken!==sessionToken)throw Object.assign(Error(),{status:409});
  return clubsCache.snap;
 };
 const sportScope=()=>moduleName==='tournaments'?null:window.SCSSportContext?.sport||window.SCSClubSport?.current();
 window.scsV2ClubAction=async (op,details)=>{
  const accountId=authGetUser()?.id,sessionToken=_getLocalToken();
  if(!accountId||!sessionToken)throw Error('Please sign in again.');
  const response=await fetch(WORKER_URL+'/v2/clubs/'+op,{method:'POST',headers:{'Content-Type':'application/json','X-SCS-App':moduleName},body:JSON.stringify({...details,accountId,sessionToken,sport:sportScope()||(op==='create'?window.SCSClubSport?.current()||'badminton':null)}),signal:AbortSignal.timeout(25000)});
  const data=await response.json();
  if(accountId!==authGetUser()?.id||sessionToken!==_getLocalToken())throw Error('Account changed.');
  if(!response.ok)throw Error(data.error||'Club request failed');
  if(data.snapshot){
   rememberClubs(data,accountId,sessionToken);
   window.SCSClubSport?.remember(data.snapshot.clubs);
   if(details.mode==='vault')localStorage.removeItem('scs_club_admin_logout_'+accountId+'_'+data.club.id);
   localStorage.removeItem('kbrr_cache_club_id');
  }
  return data;
 };
 window.scsV2Roster=async(op,args={})=>{
  const accountId=authGetUser()?.id,sessionToken=_getLocalToken();
  if(!accountId||!sessionToken)throw Error('Please sign in again.');
  const r=await fetch(WORKER_URL+'/v2/roster',{method:'POST',headers:{'Content-Type':'application/json','X-SCS-App':moduleName},body:JSON.stringify({...args,accountId,sessionToken,op,sport:sportScope()}),signal:AbortSignal.timeout(25000)});
  const result=await r.json();
  if(authGetUser()?.id!==accountId||_getLocalToken()!==sessionToken)throw Error('Account changed');
  if(!r.ok)throw Error(result.error||'Roster request failed');
  if(result.snapshot)rememberClubs(result,accountId,sessionToken);
  return result;
 };
 const rosterResult=async(op,args)=>{try{return await window.scsV2Roster(op,args);}catch(e){return {error:e.message};}};
 authSearchClubs=async query=>{
  try{return {clubs:query.trim().length>=2||query==='*'?await window.scsV2SearchClubs(query):[]};}catch(e){return {error:e.message};}
 };
 authRequestJoin=async(clubId,nickname,rating)=>rosterResult('request',{clubId,nickname:nickname||(await window.scsV2MyClubs(authGetUser().id)).profile.nickname,rating});
 authGetJoinRequests=async clubId=>{
  const r=await rosterResult('list',{clubId});
  if(r.error)return r;
  return {requests:r.requests.map(j=>({requestId:j.id,requestedAt:j.requested_at,userAccountId:j.user_account_id,nickname:j.nickname,requestedRating:j.requested_rating,gender:j.gender}))};
 };
 authAcceptRequest=(requestId,clubId,uid,nickname,gender,rating)=>rosterResult('approve',{requestId,clubId,nickname,gender,rating});
 authRejectRequest=requestId=>rosterResult('reject',{requestId});
 window.scsV2ReadSnapshot=async(table,query)=>{
  const uid=authGetUser()?.id;
  if(authGetUser()?.guest||!uid||!['clubs','memberships','user_club_roles','club_join_requests','user_accounts'].includes(table))return null;
  const q=new URLSearchParams(query);
  const id=q.get('id')||'';
  if(table==='clubs'&&id.startsWith('eq.')&&(q.has('admin_password')||q.has('select_password'))){
   const admin=q.has('admin_password'),pw=q.get(admin?'admin_password':'select_password');
   if(!pw.startsWith('eq.'))return [];
   const res=await window.scsV2ClubAction('verify',{clubId:id.slice(3),password:pw.slice(3),mode:admin?'vault':'organiser'});
   return res.valid?[res.club]:[];
  }
  if(table==='clubs'&&!id&&!q.has('created_by')&&!q.has('parent_club_id')){
   const term=q.get('name')?.replace(/^ilike[.]%?/,'').replace(/%$/,'')||'*';
   return window.scsV2SearchClubs(term);
  }
  if(table==='club_join_requests'&&!q.has('user_account_id')){
   const cid=q.get('club_id')||'';
   const {requests}=await window.scsV2Roster('list',{clubId:cid.startsWith('eq.')?cid.slice(3):null});
   return requests.filter(j=>(!id||id==='eq.'+j.id)&&(!cid.startsWith('in.(')||cid.slice(4,-1).split(',').includes(j.club_id)));
  }
  if(table==='clubs'?(!id&&!q.has('created_by')):q.get(table==='user_accounts'?'id':'user_account_id')!=='eq.'+uid)return null;
  for(const [k,v] of q)if(!['select','order','limit'].includes(k)&&(!['id','club_id','user_account_id','created_by','sport','vault_verified','organiser_verified','status'].includes(k)||!(/^(eq\.|in\.\()/.test(v))))return null;
  const snap=await window.scsV2MyClubs(uid);
  let rows=({clubs:snap.clubs,memberships:snap.memberships,user_club_roles:snap.managerGrants,club_join_requests:snap.pending,user_accounts:[snap.profile]})[table].map(r=>({...r}));
  if(table==='clubs'&&sportScope())rows=rows.filter(r=>r.sport===sportScope());
  for(const r of rows){
   if(['memberships','user_club_roles','club_join_requests'].includes(table))r.user_account_id=uid;
   if(table==='club_join_requests')r.status='pending';
  }
  for(const [k,v] of q){
   if(['select','order','limit'].includes(k))continue;
   const values=v.startsWith('in.(')?v.slice(4,-1).split(','):[v.slice(3)];
   rows=rows.filter(r=>values.includes(String(r[k])));
  }
  if(q.get('order')==='name.asc')rows.sort((a,b)=>a.name.localeCompare(b.name));
  return q.has('limit')?rows.slice(0,Number(q.get('limit'))):rows;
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
