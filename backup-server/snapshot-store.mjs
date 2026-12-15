// Server-only adapter for the installed SCSTDB-V2 snapshot RPC.
// Caller MUST verify the current SCS session, club manager role, and parent grant.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function readSnapshot({env,identity,authorize,fetcher=fetch}){
 if(typeof authorize!=='function'||!uuid.test(identity?.clubId||'')||!uuid.test(identity?.tournamentId||'')||!uuid.test(identity?.actorId||''))throw Error('Invalid backup identity');
 if(await authorize(identity)!==true)throw Error('Tournament manager authorization required');
 const base=new URL(env.TOURNAMENT_DB_URL),key=env.TOURNAMENT_DB_SERVICE_ROLE_KEY;
 if(base.protocol!=='https:'||base.username||base.password||base.pathname!=='/'||base.search||base.hash||!key)throw Error('Tournament DB configuration unavailable');
 const response=await fetcher(new URL('/rest/v1/rpc/scs_drive_snapshot',base),{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},redirect:'error',body:JSON.stringify({p_club:identity.clubId,p_tournament:identity.tournamentId})});
 if(!response.ok)throw Error('Tournament snapshot unavailable');
 const snapshot=await response.json();
 if(!snapshot||snapshot.schemaVersion!==2||snapshot.clubId!==identity.clubId||snapshot.tournamentId!==identity.tournamentId||!Array.isArray(snapshot.rows)||!snapshot.rows.length||snapshot.rows.length>5000||!Array.isArray(snapshot.liveMatches)||snapshot.liveMatches.length>100000)throw Error('Snapshot identity mismatch');
 const ids=new Set();let parentCount=0;
 for(const row of snapshot.rows){if(!uuid.test(row.id)||ids.has(row.id)||row.club_id!==identity.clubId||!row.state||typeof row.state!=='object'||!['group','team','knockout'].includes(row.format))throw Error('Invalid snapshot rows');ids.add(row.id);if(row.state._scsMainTournament){if(row.id!==identity.tournamentId)throw Error('Invalid parent tournament');parentCount++;}}
 if(parentCount!==1||snapshot.liveMatches.some(m=>m.club_id!==identity.clubId||!ids.has(m.tournament_id)))throw Error('Snapshot family mismatch');
 if(await authorize(identity)!==true)throw Error('Tournament manager authorization expired');
 return snapshot;
}
