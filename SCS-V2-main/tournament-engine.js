/* Authenticated client for authoritative Tournament Manager computations. */
(function () {
  'use strict';

  const memory=new Map(),pending=new Map(),failed=new Map(),flights=new Map();
  const MAX_ENTRIES=32,MAX_BYTES=8*1024*1024;let cacheBytes=0;
  function remember(k,data){const size=2*(k.length+JSON.stringify(data).length),old=memory.get(k);if(old){cacheBytes-=old.size;memory.delete(k);}memory.set(k,{data,size});cacheBytes+=size;while(memory.size>MAX_ENTRIES||(cacheBytes>MAX_BYTES&&memory.size>1)){const first=memory.keys().next().value;cacheBytes-=memory.get(first).size;memory.delete(first);}}
  function rememberFailure(k){failed.delete(k);failed.set(k,Date.now());while(failed.size>MAX_ENTRIES)failed.delete(failed.keys().next().value);}

  const key=(action,payload)=>JSON.stringify(['ranking-points-before-head-v1',action,payload||{}]);
  function cached(action,payload){const k=key(action,payload);if(memory.has(k)){const entry=memory.get(k);memory.delete(k);memory.set(k,entry);return entry.data;}try{const v=JSON.parse(localStorage.getItem('scs_official_'+action)||'null');if(v&&v.key===k){remember(k,v.data);return v.data;}}catch(_){}return null;}
  function ensure(action,payload,onReady){const old=cached(action,payload);if(old)return old;const k=key(action,payload);if(!pending.has(k)&&Date.now()-(failed.get(k)||0)>15000){pending.set(k,run(action,payload).then(()=>{if(onReady)onReady();}).catch(error=>{rememberFailure(k);console.warn('Official tournament results:',error.message);}).finally(()=>pending.delete(k)));}return null;}
  function run(action,payload){const k=key(action,payload||{});if(flights.has(k))return flights.get(k);const request=compute(action,payload).finally(()=>{if(flights.get(k)===request)flights.delete(k);});flights.set(k,request);return request;}
  async function compute(action, payload) {
    const responseKey=key(action,payload||{});
    if (navigator.onLine === false) throw new Error('Tournament engine requires a connection.');
    var user = typeof authGetUser === 'function' ? authGetUser() : null;
    var token = typeof _getLocalToken === 'function' ? _getLocalToken() : null;
    if (!user || !user.id || !token) throw new Error('Sign in again to use the tournament engine.');
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
    try{
    var response = await fetch(WORKER_URL + '/tournament/engine', {
      method: 'POST',signal:controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: action,
        payload: payload || {},
        eventId: payload?._displayEventId || null,
        clubId: typeof getMyClub === "function" ? getMyClub()?.id || null : null,
        userAccountId: user.id,
        sessionToken: token
      })
    });
    var data = await response.json().catch(function () { return {}; });
    if (!response.ok) {
      var error = new Error(data.error || ('Tournament engine failed (' + response.status + ')'));
      error.status = response.status;
      throw error;
    }
    const k=responseKey;remember(k,data);failed.delete(k);
    if(['group-standings','team-standings','group-qualifiers'].includes(action)){try{localStorage.setItem('scs_official_'+action,JSON.stringify({key:k,data}));}catch(_){}}
    return data;
    }catch(error){if(error.name==='AbortError')throw Error('Tournament service timed out. Your saved setup is retained. Please retry.');throw error;}finally{clearTimeout(timeout);}
  }

  window.SCSTournamentEngine = Object.freeze({ cacheStats:()=>({entries:memory.size,bytes:cacheBytes,limitEntries:MAX_ENTRIES,limitBytes:Math.max(MAX_BYTES,...Array.from(memory.values(),entry=>entry.size)),budgetBytes:MAX_BYTES,pending:pending.size,inflight:flights.size,failures:failed.size}),run: run, cached:cached, ensure:ensure });
})();
