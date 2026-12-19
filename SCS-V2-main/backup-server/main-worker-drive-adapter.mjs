// Source fragment deployed into the existing scs-app-v2 Worker. NOT a standalone Worker.
import { WorkerEntrypoint as ScsBackupEntrypoint } from 'cloudflare:workers';
const scsDriveUuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function scsDriveIdentity(i){return !!i&&['clubId','tournamentId','actorId'].every(k=>typeof i[k]==='string'&&scsDriveUuid.test(i[k]));}
function scsDriveSettings(s){return s&&typeof s.enabled==='boolean'&&['auto','manual'].includes(s.mode)&&Number.isSafeInteger(s.interval)&&s.interval>=1&&s.interval<=1440&&Number.isSafeInteger(s.retention)&&s.retention>=1&&s.retention<=10000;}
async function scsDriveDb(env,rpc,body){const t=scsTdbEnv(env);const r=await fetch(t.SUPABASE_URL+'/rest/v1/rpc/'+rpc,{method:'POST',headers:{...sbHeaders(t),'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error'});if(!r.ok)throw Error('Backup store unavailable');return r.json();}
function scsDriveKeys(i){return {p_club:i.clubId,p_tournament:i.tournamentId,p_actor:i.actorId};}
async function scsDriveAuthorize(env,i){
 if(!scsDriveIdentity(i)||!SCS_V2_TOKEN.test(i.sessionToken||'')||typeof i.device!=='string'||i.device.length<16||i.device.length>180||typeof i.accessToken!=='string'||!i.accessToken||i.accessToken.length>256)return false;
 const check=await scsV2Pilot(new Request('https://scs-private.invalid/v2/session/check',{method:'POST',headers:{'Content-Type':'application/json','X-SCS-App':'tournaments'},body:JSON.stringify({accountId:i.actorId,sessionToken:i.sessionToken})}),env,'/v2/session/check');
 if(!check.ok||(await check.json()).valid!==true||!await scsCanManageMatchPasswords(env,i.clubId,i.actorId))return false;
 const t=scsTdbEnv(env),rows=await sbGet(t,'scs_current_tournaments','id=eq.'+i.tournamentId+'&club_id=eq.'+i.clubId+'&select=id,club_id,format,state&limit=1'),row=rows[0];
 if(!row||String(row.state?._scsMainTournament)!=='true')return false;
 const family=await scsDriveDb(env,'scs_setup_family_key',{p_club:i.clubId,p_format:row.format,p_state:row.state});
 if(typeof family!=='string'||!family)return false;
 const p=await scsAccessProof(scsEditorEnv(env,{userAccountId:i.actorId,sessionToken:i.sessionToken,clubId:i.clubId}),{device:i.device,accessToken:i.accessToken});
 return await scsDriveDb(env,'scs_access_valid',{p_club:i.clubId,p_scope:'parent:'+family,p_actor:i.actorId,p_proof:p})===true;
}
async function scsDriveStatus(env,i){
 const t=scsTdbEnv(env),rows=await sbGet(t,'scs_drive_connections','club_id=eq.'+i.clubId+'&tournament_id=eq.'+i.tournamentId+'&select=actor_id,mode,interval_minutes,retention,last_success_at&limit=1'),c=rows[0];
 return {connected:!!c,accountLabel:c?(c.actor_id===i.actorId?'Authorized Google Drive account':'Connected by another tournament administrator'):'',settings:{enabled:false,mode:c?.mode||'auto',interval:c?.interval_minutes||1,retention:c?.retention||10},backupReady:false,schedulerReady:false,lastSuccessAt:c?.last_success_at||null};
}
async function scsDriveRoute(request,env,b){
 try {
 if(scsRequestApp(request)!=='tournaments')return scsV2Response({error:'Tournament Manager required'},403);
 const i={clubId:b.currentClub,tournamentId:b.tournamentId,actorId:b.userAccountId,sessionToken:b.sessionToken,device:b.editorProof?.device,accessToken:b.editorProof?.accessToken};
 if(!await scsDriveAuthorize(env,i))return scsV2Response({error:'Tournament administrator access required'},403);
 if(b.op==='status')return scsV2Response(await scsDriveStatus(env,i));
 if(b.op==='connect'){if(!env.BACKUP_OAUTH||env.SCS_DRIVE_CONNECT_ENABLED!=='true')return scsV2Response({error:'Drive connection not enabled'},503);if(!scsDriveSettings(b.args?.settings))return scsV2Response({error:'Invalid backup settings'},400);return scsV2Response(await env.BACKUP_OAUTH.begin(i,b.args.settings));}
 if(b.op==='disconnect'){if(await scsDriveDb(env,'scs_drive_disconnect',scsDriveKeys(i))!==true)return scsV2Response({error:'Only the connected administrator may disconnect'},403);return scsV2Response(await scsDriveStatus(env,i));}
 return scsV2Response({error:'Backup execution and recovery not enabled'},503);
 }catch(_){return scsV2Response({error:'Backup service unavailable'},503);}
}
export class ScsBackupData extends ScsBackupEntrypoint {
 async fetch(request){
 const env=this.env;
 try{
 if(request.method!=='POST')return Response.json({error:'Method not allowed'},{status:405});
 const b=await request.json(),path=new URL(request.url).pathname;
 if(path==='/oauth/state/take'){
 if(!/^[A-Za-z0-9_-]{43}$/.test(b.key||''))return Response.json({error:'Invalid state'},{status:400});
 const r=await scsDriveDb(env,'scs_drive_claim_state',{p_hash:b.key});
 return Response.json({record:r?{identity:{clubId:r.club_id,tournamentId:r.tournament_id,actorId:r.actor_id},expiresAt:Date.parse(r.expires_at),encrypted:r.encrypted}:null});
 }
 const i=b.identity;if(!await scsDriveAuthorize(env,i))return Response.json({error:'Unauthorized'},{status:403});
 if(path==='/oauth/authorize')return Response.json({authorized:true});
 if(path==='/oauth/state/insert'){
 const inserted=await scsDriveDb(env,'scs_drive_start_state',{...scsDriveKeys(i),p_hash:b.key,p_encrypted:b.encrypted,p_expires:new Date(b.expiresAt).toISOString()});return Response.json({inserted:inserted===true});
 }
 if(path==='/oauth/connect'){
 if(!scsDriveSettings(b.settings))return Response.json({error:'Invalid settings'},{status:400});
 const connected=await scsDriveDb(env,'scs_drive_finish_state',{...scsDriveKeys(i),p_hash:b.key,p_folder:b.folderId,p_cipher:b.refreshCipher,p_mode:b.settings.mode,p_interval:b.settings.interval,p_retention:b.settings.retention});
 return Response.json({connected:connected===true});
 }
 return Response.json({error:'Not enabled'},{status:404});
 }catch(_){return Response.json({error:'Backup adapter unavailable'},{status:503});}
 }
}
