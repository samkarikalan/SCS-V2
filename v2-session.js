// The V2 pilot supports module-scoped sign-in.
(() => {
 const moduleName=window.SCSSportContext?.appModule || 'shared';
 const nativeFetch=window.fetch.bind(window);
 // Protected Worker routes return HTTP 402; retain authentication for renewal/logout.
 const originalFetch=async(input,options)=>{
  const response=await nativeFetch(input,options);
  if(response.status===402&&new URL(input.url||input,document.baseURI).origin===WORKER_URL){
   const data=await response.clone().json().catch(()=>null);
   if(data?.code==='LICENSE_REQUIRED'&&typeof scsBlockExpiredLicense==='function')scsBlockExpiredLicense(data.reason);
  }
  return response;
 };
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
  if(url.origin===WORKER_URL && !/^\/(health|v2\/password\/(login|signup|send|reset|provider)|v2\/schedule\/manage|v2\/roster|v2\/clubs\/(search|create|join|verify)|v2\/sub\/(verify|purchase-request|purchase-status|purchase-cancel)|auth\/(google|line)\/(start|device|handoff\/(create|status))|v2\/session\/(login|check|logout))$/.test(url.pathname)){
   return Promise.resolve(Response.json({error:'This feature is unavailable in V2 staging.'},{status:503}));
  }
  return originalFetch(input,options);
 };
 async function post(path,body){
  const response=await fetch(WORKER_URL+path,{method:'POST',headers:{'Content-Type':'application/json','X-SCS-App':moduleName},body:JSON.stringify(body),keepalive:path.endsWith('/logout'),signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw Object.assign(new Error('V2 request failed'),{status:response.status});
  return response.json();
 }
 if(moduleName==='tournaments'){
  // Separate backup API; remains unavailable until the server adapter is configured.
  window.scsTournamentBackupV2=async(op,parent,args={},onProgress)=>{
   const userAccountId=authGetUser()?.id,currentClub=getMyClub()?.id,sessionToken=_getLocalToken(),tournamentId=parent?._scsCloudTournamentId;
   if(!userAccountId||!currentClub||!sessionToken||!tournamentId||window.SCSTournamentEntry?.forParent?.(parent)?.role!=='admin')throw Error('Tournament admin access required.');
   const editorProof=window.SCSEventEditor?.proofFor?.(parent);if(!editorProof)throw Error('Confirm Tournament Manager access first.');
   let response;
   try{response=await originalFetch(WORKER_URL+'/v2/tournament/backup',{method:'POST',headers:{'Content-Type':'application/json','X-SCS-App':'tournaments'},body:JSON.stringify({userAccountId,currentClub,sessionToken,tournamentId,editorProof,op,args}),signal:AbortSignal.timeout(['now','download','restore'].includes(op)?120000:20000)});}catch(e){const timed=e?.name==='TimeoutError'||e?.name==='AbortError';throw Object.assign(Error(timed?'Backup server timed out (DRIVE_TIMEOUT).':'Unable to reach backup server (DRIVE_NETWORK).'),{code:timed?'DRIVE_TIMEOUT':'DRIVE_NETWORK'});}
   if(authGetUser()?.id!==userAccountId||getMyClub()?.id!==currentClub||_getLocalToken()!==sessionToken||window.SCSTournamentEntry?.forParent?.(parent)?.role!=='admin')throw Error('Tournament or account changed.');
   let result;
   if(op==='download'&&response.ok&&typeof onProgress==='function'&&response.body?.getReader){
    const reader=response.body.getReader(),decoder=new TextDecoder();let received=0,content='';
    try{for(;;){const {done,value}=await reader.read();if(done)break;received+=value.length;if(received>6*1024*1024){await reader.cancel();throw Error('Downloaded response exceeds safe size.');}content+=decoder.decode(value,{stream:true});onProgress({phase:'receiving',received});}content+=decoder.decode();result=JSON.parse(content);}catch(e){throw Error('Unable to read verified backup response. '+(e?.message||''));}finally{reader.releaseLock();}
   }else result=await response.json().catch(()=>null);
   if(authGetUser()?.id!==userAccountId||getMyClub()?.id!==currentClub||_getLocalToken()!==sessionToken||window.SCSTournamentEntry?.forParent?.(parent)?.role!=='admin')throw Error('Tournament or account changed.');
   if(!response.ok||!result||result.error){
    const messages={DRIVE_WORKER_LINK:'Backup Worker connection failed',DRIVE_OAUTH_DISABLED:'Google authorization is disabled',DRIVE_CONFIG_INVALID:'Google OAuth configuration or backup settings are invalid',DRIVE_STATE_ENCRYPTION_FAILED:'Unable to encrypt OAuth state',DRIVE_PREPARE_FAILED:'Unable to prepare Google authorization',DRIVE_STATE_STORE:'Unable to save OAuth state',DRIVE_STATE_REJECTED:'Google connection request rejected; check connection first',DRIVE_AUTH_CHECK:'Unable to verify tournament administrator',DRIVE_STATUS_STORE:'Unable to read backup status',DRIVE_ADMIN_ACCESS:'Tournament administrator access required',DRIVE_BACKUP_DISABLED:'Backup execution is not enabled',DRIVE_MANUAL_NOT_READY:'Enable backup or wait for the current backup to finish',DRIVE_SETTINGS_REJECTED:'Settings cannot be changed by this administrator or during a backup',DRIVE_SNAPSHOT_FAILED:'Unable to obtain the published tournament snapshot',DRIVE_MANUAL_FAILED:'Manual backup could not be completed',DRIVE_BACKUP_NETWORK:'Google Drive request timed out or failed',DRIVE_BACKUP_TOO_LARGE:'Backup exceeds the current 4 MiB upload limit',DRIVE_BACKUP_HASH_MISMATCH:'Backup failed checksum verification',DRIVE_BACKUP_METADATA_MISMATCH:'Uploaded file metadata could not be verified',DRIVE_BACKUP_FOLDER_MISMATCH:'The connected Drive folder could not be verified',DRIVE_BACKUP_TOKEN_DECRYPT:'Unable to read the encrypted Drive credentials',DRIVE_TOKEN_INVALID_GRANT:'Google authorization expired or was revoked; reconnect Drive',DRIVE_TOKEN_INVALID_CLIENT:'Google OAuth credentials are not accepted',DRIVE_DRIVE_PERMISSION_MISSING:'Google Drive permission is missing',DRIVE_HISTORY_COMMIT_FAILED:'File uploaded but backup history could not be recorded',DRIVE_BACKUP_RESULT_INVALID:'The backup server returned an invalid result',DRIVE_RESTORE_DISABLED:'Tournament restore is not enabled',DRIVE_RESTORE_INVALID:'Invalid selected backup',DRIVE_RESTORE_INCOMPATIBLE:'Backup event identities differ or legacy court sessions are present; no partial restore was applied',DRIVE_RESTORE_FAILED:'Server restore could not be confirmed; retry the same recovery',DRIVE_RECOVERY_DISABLED:'Recovery is not enabled',DRIVE_RECOVERY_NOT_FOUND:'Verified backup not found for this connection',DRIVE_RECOVERY_FAILED:'Recovery download could not be completed',DRIVE_RECOVERY_RECORD_INVALID:'Backup history record is invalid',DRIVE_RECOVERY_TOKEN_DECRYPT:'Unable to read the encrypted Drive credentials',DRIVE_RECOVERY_METADATA_MISMATCH:'Drive file metadata does not match the backup history',DRIVE_RECOVERY_HASH_MISMATCH:'Downloaded backup checksum does not match',DRIVE_RECOVERY_JSON_INVALID:'Backup file is not valid JSON',DRIVE_RECOVERY_SNAPSHOT_MISMATCH:'Backup does not match this tournament'};
    const code=typeof result?.code==='string'&&/^(?:DRIVE_DB_[A-Z0-9_]{1,40}|DRIVE_(?:BACKUP|TOKEN)_HTTP_[0-9]{3})$/.test(result.code)?result.code:typeof result?.code==='string'&&Object.hasOwn(messages,result.code)?result.code:null;
    const known={ 'Drive connection not enabled':'Google Drive connection is disabled', 'Invalid backup settings':'Invalid backup settings', 'Backup service unavailable':'Backup server could not complete the request', 'Unsupported tournament operation':'Backup endpoint is not deployed', 'V2 configuration required':'Main Worker configuration is incomplete', 'Backup execution and recovery not enabled':'Backup execution is not enabled', 'Separate tournament database required':'Tournament database is not configured' };
    const fallback=response.status===401?'Sign in again':response.status===403?'Tournament administrator access required':response.status===404?'Backup endpoint not found':response.status===503?'Backup server could not complete the request':'Backup request failed';
    const message=code?(messages[code]||'Backup server request failed'):typeof result?.error==='string'&&Object.hasOwn(known,result.error)?known[result.error]:fallback;
    throw Object.assign(Error(message+' ('+(code||'HTTP '+response.status)+'). Existing backups are unaffected.'),{code,status:response.status});
   }
   return result;
  };
  const roster=window.scsTournamentRosterV2=async(op,args={})=>{
   const userAccountId=authGetUser()?.id,currentClub=getMyClub()?.id,sessionToken=_getLocalToken();
   if(!userAccountId||!sessionToken||!currentClub)throw Error('Sign in and select a club first.');
   const response=await originalFetch(WORKER_URL+'/v2/tournament/roster',{
    method:'POST',headers:{'Content-Type':'application/json','X-SCS-App':'tournaments'},
    body:JSON.stringify({userAccountId,currentClub,sessionToken,op,args}),signal:AbortSignal.timeout(20000)
   });
   const result=await response.json().catch(()=>null);
   if(authGetUser()?.id!==userAccountId||getMyClub()?.id!==currentClub||_getLocalToken()!==sessionToken)throw Error('Club or account changed. Reopen Players Manager.');
   if(!response.ok||!result||result.error)throw Error(response.status===401?'Sign in again.':result?.error||'Roster unavailable. Please retry.');
   return result;
  };
  let directory;
  window.scsResolveOrganizerClub=async()=>{
   const data=await roster('list');
   directory={data,user:authGetUser()?.id,current:getMyClub()?.id,at:Date.now()};
   return data.parent;
  };
  window.dbGetSubClubs=async parentId=>{
   const cached=directory;directory=null;
   if(cached?.data.parent.id===parentId&&cached.user===authGetUser()?.id&&cached.current===getMyClub()?.id&&Date.now()-cached.at<5000)return cached.data.clubs;
   return (await roster('list',{parentId})).clubs;
  };
  window.dbAddSubClub=async(parentId,name,password)=>{
   directory=null;
   return roster('create',{parentId,name,password});
  };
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
 // Display only. Never use this count for permissions.
 window.scsV2ClubCount=()=>clubsCache && clubsCache.accountId===authGetUser()?.id &&
   clubsCache.sessionToken===_getLocalToken()
   ? new Set(clubsCache.snap.clubs.map(c=>c.id).filter(Boolean)).size : undefined;
 let pendingClubs;
 window.scsV2MyClubs=async function(accountId){
  const sessionToken=_getLocalToken();
  const current=()=>sessionToken && _getLocalToken()===sessionToken && authGetUser()?.id===accountId;
  if(!current())throw Object.assign(Error(),{status:401});
  const cached=clubsCache?.accountId===accountId&&clubsCache.sessionToken===sessionToken&&Number.isFinite(clubsCache.revision);
  // Share only concurrent reads for the same signed-in session.
  if(pendingClubs?.accountId!==accountId||pendingClubs.sessionToken!==sessionToken){
   pendingClubs={accountId,sessionToken,request:session('check',{accountId,sessionToken,includeClubs:!cached,revision:cached?clubsCache.revision:undefined})};
  }
  const flight=pendingClubs;
  let result;
  try{result=await flight.request;}finally{if(pendingClubs===flight)pendingClubs=null;}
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
  if(authGetUser()?.guest||!uid||!['clubs','memberships','user_club_roles','club_organizers','club_join_requests','user_accounts'].includes(table))return null;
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
  let rows=({clubs:snap.clubs,memberships:snap.memberships,user_club_roles:snap.managerGrants,club_organizers:snap.organizers||[],club_join_requests:snap.pending,user_accounts:[snap.profile]})[table].map(r=>({...r}));
  if(table==='clubs'&&sportScope())rows=rows.filter(r=>r.sport===sportScope());
  for(const r of rows){
   if(['memberships','user_club_roles','club_organizers','club_join_requests'].includes(table))r.user_account_id=uid;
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
 async function login(ticket,issued){
  try {
   const data=issued||await session('login',{ticket});
   if(!data.accountId||!data.sessionToken||!(data.expiresAt>Date.now()))throw Error();
   clubsCache=null;
   rememberClubs(data,data.accountId,data.sessionToken);
   const user={id:data.accountId,nickname:data.snapshot?.profile?.nickname||'SCS Member',gender:data.snapshot?.profile?.gender,membershipCount:data.membershipCount,v2Expires:data.expiresAt};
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
 const welcome=document.querySelector('#authWelcome .auth-welcome-btns');
 const info=document.createElement('small');
 info.id='v2-info';
 info.setAttribute('role','status');
 info.style.textAlign='center';
 const showInfo=message=>{ info.textContent=message; if(!info.isConnected)welcome.prepend(info); };
 const field=id=>document.getElementById(id);
 async function passwordApi(action,body){
  try{
   const res=await fetch(WORKER_URL+'/v2/password/'+action,{method:'POST',headers:{'Content-Type':'application/json','X-SCS-App':moduleName},body:JSON.stringify(body),signal:AbortSignal.timeout(25000)});
   const data=await res.json();
   return res.ok?data:{error:data.error||'Unable to complete sign-in.'};
  }catch{return {error:'Connection unavailable. Please retry.'};}
 }
 authLogin=async(id,password)=>{
  const data=await passwordApi('login',{id,password});
  if(data.error)return data;
  field('loginPassword').value='';
  return login(null,data);
 };
 authSignUp=async(id,password,nickname,gender,code)=>{
  const result=await passwordApi('signup',{id,password,nickname,gender,code});
  if(result.ok)for(const key of ['signupPassword','signupConfirm','signupRecoveryWord'])field(key).value='';
  return result;
 };
 let verifiedTicket=null;
 authResetPassword=async(id,code,password)=>{
  const result=verifiedTicket?await passwordApi('provider',{ticket:verifiedTicket,password}):await passwordApi('reset',{id,code,password});
  verifiedTicket=null;
  field('verifiedAccount').textContent='';
  if(result.ok){
   field('loginEmail').value=id;
   for(const key of ['forgotNewPw','forgotConfirmPw','forgotRecoveryWord'])field(key).value='';
  }
  return result;
 };
 const line=welcome.querySelector('.auth-btn-line');
 for(const attr of ['hidden','aria-hidden','tabindex','style'])line.removeAttribute(attr);
 const loginForm=field('authLogin').querySelector('.auth-form');
 const choices=document.createElement('div');
 choices.style.cssText='display:grid;gap:8px';
 for(const provider of ['google','line']){
  const button=welcome.querySelector('.auth-btn-'+provider).cloneNode(true);
  button.removeAttribute('onclick');
  button.onclick=()=>{authShowScreen('welcome');start(provider)};
  choices.append(button);
 }
 loginForm.prepend(choices);
 const note=document.createElement('small');
 note.textContent='Existing users can sign in with their original password.';
 loginForm.append(note);
 field('loginPassword').onkeydown=e=>{if(e.key==='Enter'&&!loginForm.querySelector('.auth-btn-primary').disabled)authDoLogin()};
 function button(label,fn){
  const b=document.createElement('button');b.type='button';b.className='auth-btn-secondary';b.textContent=label;b.onclick=fn;return b;
 }
 function label(input,caption){
  const el=input.closest('.auth-field').querySelector('label');
  el.removeAttribute('data-i18n');el.textContent=caption;
 }
 for(const prefix of ['signup','forgot']){
  const signup=prefix==='signup',id=field(prefix+'Email'),code=field(prefix+'RecoveryWord');
  id.type='text';id.autocapitalize='none';id.placeholder='Email or user name';
  label(id,'Email or User Name');
  code.autocomplete='one-time-code';code.spellcheck=false;
  const status=document.createElement('small');
  status.setAttribute('role','status');
  const send=button('Send email code',async()=>{
   send.disabled=true;
   const result=await passwordApi('send',{id:id.value});
   status.textContent=result.error||'Check your email for a one-time code.';
   send.disabled=false;
  });
  const wrap=code.closest('.auth-field');
  wrap.before(send);wrap.after(status);
  const update=()=>{
   const mail=id.value.includes('@');
   send.style.display=mail?'':'none';
   code.value='';code.readOnly=signup&&!mail;
   if(mail){
    label(code,'Email verification code');code.placeholder='Enter the emailed code';
    status.textContent='Request a code to verify this email.';
   }else if(signup){
    label(code,'V2 recovery code');code.value=crypto.randomUUID();
    status.textContent='Save this private code before creating your username. You need it to reset your password.';
   }else{
    label(code,'V2 recovery code');code.placeholder='Enter your saved code';
    status.textContent='Older usernames without email require administrator verification.';
   }
  };
  id.addEventListener('input',()=>{verifiedTicket=null;field('verifiedAccount').textContent='';update()});
  update();
 }
 for(const id of ['signupPassword','forgotNewPw']){
  field(id).placeholder='At least 8 characters';label(field(id),id==='signupPassword'?'Password':'New password');
 }
 const verified=document.createElement('small');verified.id='verifiedAccount';verified.setAttribute('role','status');
 const forgot=field('authForgot').querySelector('.auth-form');
 const providers=document.createElement('div');
 providers.style.cssText='display:flex;gap:8px;flex-wrap:wrap';
 for(const provider of ['Google','LINE']){
  providers.append(button('Verify with '+provider,()=>start(provider.toLowerCase(),true)));
 }
 const hint=document.createElement('small');
 hint.textContent='Verify a linked account below or use an email or recovery code.';
 forgot.prepend(hint,providers,verified);
 const showScreen=authShowScreen;
 authShowScreen=function(screen){
  verifiedTicket=null;verified.textContent='';
  if(screen==='forgot'){
   field('forgotEmail').value=field('loginEmail').value;
   field('forgotEmail').dispatchEvent(new Event('input'));
  }
  if(screen==='signup')field('signupEmail').dispatchEvent(new Event('input'));
  if(screen==='claim'){showScreen('login');authShowError('loginError','Ask your club manager to verify an existing player account.');return;}
  return showScreen(screen);
 };
 let active=false;
 async function start(provider,setup=false){
  if(active)return;
  if(setup){verifiedTicket=null;verified.textContent='Complete verification in the new tab.';}else showInfo('Starting sign-in…');
  const popup=window.open('about:blank','_blank');
  if(!popup){(setup?verified:info).textContent='Allow pop-ups for sign-in and try again.';return}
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
     if(setup){
      if(field('authForgot').style.display!=='none'){verifiedTicket=r.ticket;verified.textContent='Verified. Enter and confirm a new password now. Leave the email and code fields unchanged.';}
      return;
     }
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
   (setup?verified:info).textContent='Sign-in expired or cancelled. Try again.';
  }catch{(setup?verified:info).textContent='Sign-in could not finish. Please try again.'}
  finally{active=false;if(!popup.closed)popup.close()}
 }
 authStartGoogleLogin=()=>start('google');
 authStartLineLogin=()=>start('line');
})();
