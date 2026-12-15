// Offline source patch utility. Never deploys or accesses credentials.
// Usage: node apply-drive-bridge.mjs <previous-main-worker.mjs> <previous-backup-worker.js> <output-directory>
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
function replaceOnce(s,a,b){if(s.split(a).length!==2)throw Error('Source does not match the pre-bridge baseline: '+a.slice(0,70));return s.replace(a,b);}
export function patchMain(source,fragment){
 if(source.includes('export class ScsBackupData'))throw Error('Already applied');
 const imp="import { WorkerEntrypoint as ScsBackupEntrypoint } from 'cloudflare:workers';";
 const anchor="const action=path.slice('/v2/tournament/'.length);";
 const body=replaceOnce(fragment,imp,'');
 return imp+'\n'+replaceOnce(source,anchor,anchor+"\n  if(action==='backup')return scsDriveRoute(request,scoped,b);")+'\n'+body;
}
export function patchBackup(source){
 const replacements=[
 ["{verifier,settings:prefs},identity,'oauth-state'","{verifier,settings:prefs,authorization:{sessionToken:identity.sessionToken,device:identity.device,accessToken:identity.accessToken}},identity,'oauth-state'"],
 ["const {record}=await adapter(env,'/oauth/state/take',{key:await oauthHash(state)});","const stateKey=await oauthHash(state);const {record}=await adapter(env,'/oauth/state/take',{key:stateKey});"],
 ["const identity=record.identity;if(error||typeof code!=='string'||!code||code.length>4096)throw Error('Authorization cancelled');await oauthAuthorize(env,identity);const {verifier,settings}=await oauthUnseal(env,record.encrypted,identity,'oauth-state');","if(error||typeof code!=='string'||!code||code.length>4096)throw Error('Authorization cancelled');const {verifier,settings,authorization}=await oauthUnseal(env,record.encrypted,record.identity,'oauth-state');const identity={...record.identity,sessionToken:authorization?.sessionToken,device:authorization?.device,accessToken:authorization?.accessToken};await oauthAuthorize(env,identity);"],
 ["adapter(env,'/oauth/connect',{identity,settings,folderId:folder.id,refreshCipher:","adapter(env,'/oauth/connect',{key:stateKey,identity,settings,folderId:folder.id,refreshCipher:"]
 ];
 for(const [a,b] of replacements)source=replaceOnce(source,a,b);return source;
}
if(process.argv.length===5){
 const [main,backup,out]=process.argv.slice(2);const frag=readFileSync(new URL('./main-worker-drive-adapter.mjs',import.meta.url),'utf8');
 const m=patchMain(readFileSync(main,'utf8'),frag),b=patchBackup(readFileSync(backup,'utf8'));
 mkdirSync(out,{recursive:true});writeFileSync(join(out,'worker.mjs'),m,{flag:'wx'});writeFileSync(join(out,'backup-worker.mjs'),b,{flag:'wx'});
}
