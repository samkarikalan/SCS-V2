/* V962: event court counts refer to exclusive physical courts in the parent pool. */
(function(){'use strict';
const contexts=new Set();
function current(c){return c.active&&c.root.isConnected&&c.root._scsEventCourtPool===c;}
function dispose(root){const c=root?._scsEventCourtPool;if(c){c.active=false;contexts.delete(c);}}

function allocationOwner(){return String(typeof authGetUser==='function'?authGetUser()?.id||'':'')+'|'+String(typeof getMyClub==='function'?getMyClub()?.id||'':'');}
function schedulingOptions(options){
 const aliases=[options.id,...(options.aliases||[])].filter(Boolean).map(String),allocations={...(options.courtAllocations||{})};let changed=false;
 for(const c of contexts){if(!current(c)||!c.ready||c.owner!==allocationOwner())continue;const p=c.options.parent?.();if(!p||![p.id,p._scsClientTournamentId,p._scsCloudTournamentId].filter(Boolean).some(id=>aliases.includes(String(id))))continue;allocations[c.event]=c.numbers.slice();changed=true;}
 return changed?{...options,courtAllocations:allocations}:options;
}
function ids(s){if(Array.isArray(s?.courtNumbers))return s.courtNumbers.slice();return Array.from({length:Math.max(0,Number(s?.courtCount??s?.numCourts)||0)},(_,i)=>i+1);}
function localAllocation(body,preferredParent){
 let parent=preferredParent;for(const context of contexts){const value=context.options.parent?.();if(!parent&&value&&[value.id,value._scsClientTournamentId,value._scsCloudTournamentId].includes(body.parentId)){parent=value;break;}}
 if(!parent)return null;if(body.action==='set-total'&&window.SCSTournamentLocal?.isPublishedTournament?.(parent))return null;if(window.SCSTournamentLocal?.isPublishedTournament?.(parent)&&window.SCSTournamentLocal?.canPlanEventCourts?.(parent,body.eventId)!==true)return null;
 let total=Math.max(1,Number(parent.courtCount)||1),allocations=JSON.parse(JSON.stringify(parent.courtAllocations||{})),event=String(body.eventId||'');
 if(body.action==='set-total'){const count=Number(body.count);if(!Number.isInteger(count)||count<1||count>64)throw Error('Choose 1–64 courts.');if(Object.values(allocations).some(numbers=>numbers.some(n=>n>count)))throw Error('Release event courts before reducing the tournament court count.');total=count;}
 else if(body.action!=='get'){
  const count=Number(body.count);if(!Number.isInteger(count)||count<0||count>64)throw Error('Choose 0–64 event courts.');
  let numbers=(allocations[event]||[]).slice();if(body.action!=='ensure'||!Object.hasOwn(allocations,event)){
   const others=new Set(Object.entries(allocations).filter(([key])=>key!==event).flatMap(([,values])=>values));
   const active=(window.SCSLiveMatches?.values?.()||[]).filter(m=>['assigned','playing','submitted'].includes(m.status)&&[parent.id,parent._scsClientTournamentId,parent._scsCloudTournamentId].includes(m.parent_key));
   const occupied=new Set(active.map(m=>Number(m.court)));for(const context of contexts){const st=context.options.state?.();if(context.options.parent?.()!==parent)continue;const games=st?.encounters?st.encounters.flatMap(e=>e.matches||[]):st?.matches||[];for(const g of games)if(g.court&&g.status!=='approved')occupied.add(Number(g.court));}
   while(numbers.length>count){const index=numbers.findLastIndex(n=>!occupied.has(n));if(index<0)throw Error('An occupied court cannot be released before approval.');numbers.splice(index,1);}
   for(let n=1;n<=total&&numbers.length<count;n++)if(!others.has(n)&&!numbers.includes(n)&&!active.some(m=>Number(m.court)===n&&m.event?._scsGroupEventId!==event&&m.event?._scsClientTournamentId!==event&&m.event?._scsKoEventId!==event))numbers.push(n);
   if(numbers.length<count)throw Error('No free tournament courts are available. Increase tournament courts or release another event’s courts.');
  }allocations[event]=numbers;
 }
 parent.courtCount=total;parent.courtAllocations=allocations;parent.courtPoolVersion=1;return {total,allocations,courtNumbers:allocations[event]||[]};
}
async function call(body,parent){const local=localAllocation(body,parent);if(local)return local;const action=body.action==='get'||!window.SCSTournamentLocal?null:await SCSTournamentLocal.recordCourtAction(body);const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);try{if(action&&!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(String(body.parentId)))await SCSTournamentLocal.sync({parentsOnly:true});const user=typeof authGetUser==='function'?authGetUser():null;const res=await fetch(WORKER_URL+'/tournament/courts',{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,editorGrant:action?.editorGrant,userAccountId:user?.id,sessionToken:typeof _getLocalToken==='function'?_getLocalToken():null})});const data=await res.json().catch(()=>({}));if(data.code==='55P03')data.code='EDIT_LOCK_LOST';if(!res.ok){const error=Error(data.error||'Could not allocate courts');error.status=res.status;error.code=data.code;if(String(error.code||'').startsWith('EDIT_LOCK'))window.SCSEventEditor?.lost(action?.editorGrant,error.message);throw error;}if(action)await SCSTournamentLocal.finishCourtAction(action,data);return data;}catch(error){if(error.name==='AbortError')error=Error('Court allocation timed out. Saved setup is retained. Refresh courts and retry.');if(action)await SCSTournamentLocal.failCourtAction(action,error);throw error;}finally{clearTimeout(timeout);}}

function reconcile(state,parent,event){if(!state)return state;event=String(event||state._scsCourtPoolEventId||state._scsGroupEventId||state._scsKoEventId||state._scsClientTournamentId||'');const ref=state._scsParentTournamentId||state._scsKoMainId||state._scsTeamMainId||parent?._scsClientTournamentId||parent?.id;let owner;for(const key of ['scs_group_multi_event_v1','scs_knockout_multi_event_v1','scs_team_main_tournament_v1']){try{const saved=JSON.parse(localStorage.getItem(key)||'null');if(saved&&ref&&[saved.id,saved._scsClientTournamentId,saved._scsCloudTournamentId].includes(ref)&&Array.isArray(saved.courtAllocations?.[event])){owner=saved;break;}}catch(_){}}owner=Array.isArray(parent?.courtAllocations?.[event])?parent:owner||parent;const numbers=owner?.courtAllocations?.[event];if(!Array.isArray(numbers))return state;if(parent&&owner!==parent){parent.courtAllocations=owner.courtAllocations;parent.eventCourtLimits=owner.eventCourtLimits;parent.courtCount=owner.courtCount;}state.courtNumbers=numbers.slice();if(state.assignments||state.encounters)state.courtCount=numbers.length;else state.numCourts=numbers.length;return state;}
function applyAllocation(parent,event,data,readOnly=false){
 parent.courtCount=data.total;parent.courtAllocations=data.allocations;parent.courtPoolVersion=1;parent.eventCourtLimits={...parent.eventCourtLimits,[event]:data.courtNumbers.length};
 const aliases=[parent.id,parent._scsClientTournamentId,parent._scsCloudTournamentId].filter(Boolean);
 for(const key of ['scs_group_multi_event_v1','scs_knockout_multi_event_v1','scs_team_main_tournament_v1']){let saved;try{saved=JSON.parse(localStorage.getItem(key)||'null')}catch(_){}if(saved&&aliases.some(id=>[saved.id,saved._scsClientTournamentId,saved._scsCloudTournamentId].includes(id))){saved.courtCount=data.total;saved.courtAllocations=data.allocations;saved.courtPoolVersion=1;saved.eventCourtLimits={...saved.eventCourtLimits,[event]:data.courtNumbers.length};if(readOnly&&window.SCSTournamentLocal?.cacheLegacyState)SCSTournamentLocal.cacheLegacyState(key,saved);else localStorage.setItem(key,JSON.stringify(saved));}}
 for(const key of ['scs_group_event_'+event,'scs_knockout_event_'+event,'scs_team_event_'+event,'scs_group_knockout_'+event+'_0','scs_group_knockout_'+event+'_1']){let saved;try{saved=JSON.parse(localStorage.getItem(key)||'null')}catch(_){}if(!saved)continue;const owner=saved._scsParentTournamentId||saved._scsKoMainId||saved._scsTeamMainId;if(owner&&!aliases.includes(owner))continue;saved.courtNumbers=data.courtNumbers.slice();if(saved.assignments||saved.encounters)saved.courtCount=data.courtNumbers.length;else saved.numCourts=data.courtNumbers.length;if(readOnly&&window.SCSTournamentLocal?.cacheLegacyState)SCSTournamentLocal.cacheLegacyState(key,saved);else localStorage.setItem(key,JSON.stringify(saved));}
}
async function resizeEvent(parent,event,count,format){const ref=parent._scsCloudTournamentId||parent._scsClientTournamentId||parent.id;const data=await call({parentId:ref,eventId:String(event),action:'resize',count},parent);applyAllocation(parent,String(event),data);if(Array.isArray(parent.events)&&!window.SCSTournamentLocal?.isPublishedTournament?.(parent))await SCSTournamentStore.save(format||parent._scsTournamentFormat||'group',parent);return data;}
const sessionReads=new Map();
function readCourtSessions(c,force){const club=typeof getMyClub==='function'?getMyClub()?.id:null;if(!club||typeof sbGet!=='function')return;const account=typeof authGetUser==='function'?authGetUser()?.id:'',scope=account+':'+club;let cache=sessionReads.get(scope);if(cache?.flight||!force&&cache&&Date.now()-cache.time<300000){if(cache?.rows)c.sessions=cache.rows;return cache?.flight;}cache=cache||{rows:[],time:0};sessionReads.set(scope,cache);cache.flight=sbGet('sessions','club_id=eq.'+club+'&status=in.(live,completed)&started_by=eq.__SCS_TOURNAMENT_COURT_CENTER__&select=id,status,club_id,rounds_data,updated_at').then(rows=>{if(getMyClub()?.id!==club||(typeof authGetUser==='function'?authGetUser()?.id:'')!==account)return;cache.rows=rows||[];cache.time=Date.now();for(const context of contexts)if(current(context)){context.sessions=cache.rows;renderCourtOverview(context);}}).catch(()=>{}).finally(()=>cache.flight=null);return cache.flight;}
function renderCourtOverview(c){
 const heading=c.root.querySelector('.scs-tm-live-center-head');if(!heading||!window.SCSTournamentCourts)return;
 let box=c.root.querySelector('[data-event-court-overview]');if(!box){box=document.createElement('section');box.dataset.eventCourtOverview='';box.className='scs-event-court-overview';}if(box.previousElementSibling!==heading)heading.after(box);
 const parent=c.options.parent(),state=c.options.state(),event={id:c.event,title:parent.events?.find(e=>String(e.id)===c.event)?.title||state?.title||'Event'},events=[...(parent.events||[])],snapshots=[],aliases=[parent.id,parent._scsClientTournamentId,parent._scsCloudTournamentId].filter(Boolean);
 if(!events.some(e=>String(e.id)===c.event))events.push(event);
 for(const item of events)for(const key of ['scs_group_event_'+item.id,'scs_knockout_event_'+item.id,'scs_team_event_'+item.id,'scs_group_knockout_'+item.id+'_0','scs_group_knockout_'+item.id+'_1']){try{const value=JSON.parse(localStorage.getItem(key)||'null'),owner=value?._scsParentTournamentId||value?._scsKoMainId||value?._scsTeamMainId;if(value&&(!owner||aliases.includes(owner)))snapshots.push({event:item,state:value});}catch(_){}}
 if(state?.matches||state?.encounters)snapshots.push({event,state});
 const live=window.SCSCourtCenter?.liveState?.(),local=window.SCSCourtCenter?.localSession?.(),rows=[...(c.sessions||[]),...(local?[local]:[])];if(live?.tournament)rows.push({id:'current-live-courts',updated_at:new Date().toISOString(),rounds_data:[{tournament:live.tournament,games:live.games||[]}]});
 const model=SCSTournamentCourts.model({events,aliases,courtCount:parent.courtCount,courtAllocations:parent.courtAllocations},snapshots,rows);
 const reference=SCSTournamentCourts.courtReferenceModel({events,aliases,courtCount:parent.courtCount,courtAllocations:parent.courtAllocations},snapshots,rows);
 let summary=heading.parentElement.querySelector('[data-court-reference]');if(!summary){summary=document.createElement('section');summary.dataset.courtReference='';summary.className='scs-court-reference';heading.after(summary);}const referenceHtml=SCSTournamentCourts.courtReferenceMarkup(reference,c.event);if(summary._scsMarkup!==referenceHtml){summary._scsMarkup=referenceHtml;summary.innerHTML=referenceHtml;}
 function standardCourt(n,m){if(!m)return SCSSharedMatchCenter.court({number:n});const pair=m.pairs||[[],[]],score=m.score,sets=score?.completedSets||[],scoreText=typeof score==='string'?score:sets.length?sets.map(x=>(x.score||[]).join('–')).join(' | '):Array.isArray(score?.currentScore)?score.currentScore.join('–'):'';const ko=c.options.knockoutCards===true,own=ko&&String(m.key).startsWith(String(state?._scsCloudTournamentId)+':'),key=own?String(m.key).slice(String(state._scsCloudTournamentId).length+1):null;return SCSSharedMatchCenter.court({number:n,matchCards:ko,playerRenderer:own&&c.options.playerRenderer?c.options.playerRenderer:name=>SCSSharedMatchCenter.playerIdentity(name,(m.details||[]).find(p=>String(p.name||p.player||'')===String(name))||{}),match:{management:own&&!c.options.readOnly?{tournamentId:state._scsCloudTournamentId,matchKey:key,courtNumbers:c.numbers,occupiedCourts:[...model.byCourt.keys()],originCourt:n}:null,koPasswordKey:own&&!c.options.readOnly&&!m.ready&&!m.playing?key:null,action:own&&!c.options.readOnly&&/^\d+$/.test(key)?'onclick="SCSTournament.'+(m.ready?'approveLive':m.playing?'openCourtScore':'startCourtMatch')+'('+Number(key)+')"':'',scoreboardAction:own&&m.ready&&SCSSharedMatchCenter.hasDetailedScore(score)&&/^\d+$/.test(key)?'onclick="SCSTournament.openMatchScore('+Number(key)+',false)"':'',status:m.ready?'AWAITING APPROVAL':m.playing?'IN PROGRESS':'ASSIGNED (Not Started)',label:m.event+' · MATCH '+m.match,left:pair[0],right:pair[1],scoreData:score,score:scoreText,ready:m.ready,started:m.playing||m.ready,winner:m.winner==='L'?'left':m.winner==='R'?'right':null}});}
 const unified=c.root.querySelector('[data-unified-event-courts]');
 if(unified){box.remove();for(const slot of unified.querySelectorAll('[data-unified-court]')){
  if(slot.dataset.currentMatch==='true')continue;
  const n=Number(slot.dataset.unifiedCourt),match=(model.byCourt.get(n)||[])[0];
  if(match){const html=standardCourt(n,match);if(slot._scsOtherHtml!==html){slot._scsOtherHtml=html;slot.innerHTML=html;}}
  else if(slot._scsOtherHtml){slot._scsOtherHtml='';slot.innerHTML=SCSSharedMatchCenter.court({number:n});}
 }
 // The shared court overview may discover assignments absent from the stage's local session.
 // Reconcile only the pending disclosure, using the same full match labels as the court model.
 const assignedLabels=new Set([...model.byCourt.values()].flat().filter(m=>String(m.eventId)===c.event).map(m=>String(m.match)));
 for(const disclosure of c.root.querySelectorAll('.scs-assignment-disclosure')){
  const pending=[...disclosure.querySelectorAll('[data-pending-match-number]')];
  if(!pending.length)continue;
  for(const row of pending){const assigned=assignedLabels.has(row.dataset.pendingMatchNumber);row.hidden=assigned;if(assigned)row.style.setProperty('display','none','important');else row.style.removeProperty('display');}
  const count=pending.filter(row=>!row.hidden).length,counter=disclosure.querySelector('summary > b');if(counter)counter.textContent=String(count);
  const body=disclosure.querySelector('.scs-assignment-disclosure-body');let empty=body?.querySelector('[data-pending-reconciled-empty]');if(!count&&body&&!empty){empty=document.createElement('p');empty.className='scs-tm-live-empty';empty.dataset.pendingReconciledEmpty='';empty.textContent='No matches in this category.';body.append(empty);}if(empty)empty.hidden=!!count;
 }
 if(c.options.knockoutCards)c.options.hydratePasswords?.();return;}
 const html='<h3>Live court status</h3>'+c.numbers.map(n=>standardCourt(n,(model.byCourt.get(n)||[])[0])).join('');if(box._scsHtml!==html){box._scsHtml=html;box.innerHTML=html;}
}
function connect(root,options){const parent=options.parent?.(),event=String(options.eventId||'');if(!root||!parent||!event||options.viewOnly)return;const ref=parent._scsCloudTournamentId||parent._scsClientTournamentId||parent.id;if(!ref)return;const key=allocationOwner()+'|'+String(ref)+':'+event;let c=root._scsEventCourtPool;
 if(c?.key===key&&c.active){c.options=options;if(c.ready&&!c.busy&&JSON.stringify(options.state()?.courtNumbers)!==JSON.stringify(c.numbers))queueMicrotask(()=>{if(current(c))c.options.onChange(c.numbers,{readOnly:true}).catch(error=>{c.error=error.message;notice(c);});});notice(c);return;}
 if(c){c.active=false;contexts.delete(c);}
 c={owner:allocationOwner(),root,key,parentRef:ref,event,options,active:true,ready:false,busy:false,numbers:ids(options.state()),error:''};root._scsEventCourtPool=c;contexts.add(c);
 c.requestedCount=null;c.resizeFlight=false;c.resizeTimer=null;
 c.flushResize=async()=>{if(!current(c)||c.busy||c.resizeFlight||c.requestedCount===null)return;if(!c.ready){c.resizeFlight=true;try{await ensure(c);}finally{c.resizeFlight=false;}if(!c.ready){c.requestedCount=null;notice(c);return;}return c.flushResize();}const target=c.requestedCount;if(target===c.numbers.length){c.requestedCount=null;notice(c);return;}c.resizeFlight=true;try{await update(c,'resize',target);}finally{c.resizeFlight=false;if(c.requestedCount===target)c.requestedCount=null;notice(c);if(c.requestedCount!==null)c.flushResize();}};
 c.resize=delta=>{if(c.root.querySelector('[data-start][aria-busy=true],[data-event-start][aria-busy=true]'))return;const startStatus=c.root.querySelector('.scs-prestart-actions [data-event-start-status]');if(startStatus)startStatus.textContent='';const parent=c.options.parent(),other=new Set(Object.entries(parent.courtAllocations||{}).filter(([id])=>id!==c.event).flatMap(([,numbers])=>numbers)),maximum=Number(parent.courtCount)>0?Number(parent.courtCount)-other.size:64,currentTarget=c.requestedCount??c.numbers.length;c.requestedCount=Math.max(0,Math.min(Math.max(c.numbers.length,maximum),currentTarget+Number(delta)));c.error='';notice(c);clearTimeout(c.resizeTimer);c.resizeTimer=setTimeout(c.flushResize,120);};
 if(!root._scsEventCourtCapture){root._scsEventCourtCapture=true;root.addEventListener('click',e=>{const current=root._scsEventCourtPool;if(!current?.active)return;const b=e.target.closest('button');if(!b)return;let delta;
  if(b.hasAttribute('data-courts'))delta=b.dataset.courts;
  else if(b.hasAttribute('data-event-courts'))delta=b.dataset.eventCourts;
  else {const text=b.getAttribute('onclick')||'',m=text.match(/(?:setTournamentCourts|changeLiveCourts)\(\s*(-?\d+)/);if(m)delta=m[1];}
  if(delta!=null){e.preventDefault();e.stopImmediatePropagation();current.resize(delta);}
 },true);}
 c.loading=ensure(c).catch(error=>{c.ready=false;c.error=error.message||String(error);notice(c);});
}
function startPicker(count){
 return '<div class="scs-start-court-row"><strong>Number of courts</strong><div class="scs-tm-court-picker" data-event-court-picker data-start-court-picker><button type="button" data-event-courts="-1" aria-label="Fewer courts" disabled>−</button><b aria-live="polite">'+Math.max(0,Number(count)||0)+'</b><button type="button" data-event-courts="1" aria-label="More courts" disabled>+</button></div></div>';
}
function refreshControls(root){const c=root?._scsEventCourtPool;if(c&&current(c))notice(c);}
async function prepareStart(root){
 const c=root?._scsEventCourtPool;
 if(!c||!current(c)){
  if(root?.querySelector('[data-start-court-picker]'))throw Error('Court allocation is not loaded. Refresh the event and retry.');
  return;
 }
 // A quick tap on Start after +/- must wait for the existing allocation write.
 clearTimeout(c.resizeTimer);const deadline=Date.now()+40000;
 while(current(c)&&!root.hidden){
  if(Date.now()>deadline)throw Error('Still waiting for court allocation. Retry when the court count is confirmed.');
  if(c.busy||c.resizeFlight){await new Promise(resolve=>setTimeout(resolve,50));continue;}
  if(c.requestedCount!==null){await c.flushResize();continue;}
  if(c.error||!c.ready||!c.numbers.length)throw Error(courtExplanation(c));
  return c.numbers.slice();
 }
 throw Error('The event changed before court allocation was confirmed.');
}
function courtExplanation(c){
 const parent=c.options.parent?.(),total=Number(parent?.courtCount)||0,other=new Set(Object.entries(parent?.courtAllocations||{}).filter(([id])=>id!==c.event).flatMap(([,numbers])=>numbers)),maximum=total?Math.max(0,total-other.size):64;
 if(c.error||!c.ready)return c.error?'Court allocation could not be loaded: '+c.error+' Use Retry courts below.':'Loading court allocation. Please wait before assigning matches.';
 if(c.requestedCount!==null||c.busy&&c.action!=='get')return 'Saving court allocation. Wait for confirmation before assigning matches.';
 if(!c.numbers.length)return maximum<1?'No free tournament courts are available. In Home → Tournament Manager → Settings, increase Tournament courts or release courts from another event.':'This event has no courts. Use + to allocate at least one court.';
 return c.numbers.length+' court'+(c.numbers.length===1?' is':'s are')+' ready for this event.'+(c.numbers.length>=maximum?' Tournament limit: '+total+' courts'+(other.size?' · '+other.size+' allocated to other events':'')+'. To add more, open Home → Tournament Manager → Settings.':' '+Math.max(0,maximum-c.numbers.length)+' more available from the tournament.');
}
function notice(c){try{noticeRun(c);}catch(error){c.error=error.message||String(error);const n=c.root.querySelector('[data-event-court-pool-status]');if(n){n.hidden=false;n.textContent="Court data unavailable: "+c.error;}}}
function noticeRun(c){if(!c.active||!c.root.isConnected)return;let n=c.root.querySelector('[data-event-court-pool-status]');if(!n){n=document.createElement('p');n.dataset.eventCourtPoolStatus='';n.setAttribute('role','status');n.className='scs-event-court-pool-status';const host=c.root.querySelector('[data-scs-workspace-content]')||c.root.querySelector('.scs-gt-sheet')||c.root;host.prepend(n);}
 n.hidden=!!c.root.querySelector('.scs-prestart-actions [data-start-court-picker]')||!!(c.ready&&!c.error&&c.numbers.length);
 const requested=c.requestedCount,displayCount=requested??c.numbers.length;
 c.root.querySelectorAll('.scs-tm-court-picker b,[data-event-court-count]').forEach(counter=>{if(counter.textContent!==String(displayCount))counter.textContent=displayCount;counter.classList.toggle('scs-court-count-pending',requested!==null);counter.setAttribute('aria-label',displayCount+' courts'+(requested!==null?', awaiting confirmation':''));});
 const parent=c.options.parent?.(),other=new Set(Object.entries(parent?.courtAllocations||{}).filter(([id])=>id!==c.event).flatMap(([,numbers])=>numbers)),maximum=Number(parent?.courtCount)>0?Math.max(0,Number(parent.courtCount)-other.size):64;
 c.root.querySelectorAll('.scs-tm-court-picker,[data-event-court-picker]').forEach((picker,index)=>{
  let guide=picker.nextElementSibling;if(!guide?.hasAttribute('data-court-guidance')){guide=document.createElement('div');guide.dataset.courtGuidance='';guide.className='scs-court-guidance';guide.id=(c.root.id||'event')+'-court-guidance-'+index;guide.setAttribute('role','status');picker.after(guide);}
  guide.hidden=!!(c.ready&&!c.error&&(!picker.hasAttribute('data-start-court-picker')||displayCount>0&&requested===null&&!c.busy));
  const text=courtExplanation(c);let message=guide.querySelector('p');if(!message){message=document.createElement('p');guide.append(message);}if(message.textContent!==text){const height=guide.getBoundingClientRect().height;if(height)guide.style.minHeight=Math.max(height,parseFloat(guide.style.minHeight)||0)+'px';message.textContent=text;}
  let retry=guide.querySelector('button');if(c.error&&!retry){retry=document.createElement('button');retry.type='button';retry.textContent='Retry courts';retry.onclick=()=>ensure(c);guide.append(retry);}if(retry){retry.hidden=!c.error;retry.disabled=c.busy;}
  picker.querySelectorAll('button').forEach(button=>{const raw=button.dataset.eventCourts??button.dataset.courts??button.getAttribute('onclick')?.match(/(?:setTournamentCourts|changeLiveCourts)\(\s*(-?\d+)/)?.[1],delta=Number(raw);if(!Number.isFinite(delta))return;button.disabled=(picker.hasAttribute('data-start-court-picker')&&(!c.ready||!!c.error||!!c.root.querySelector('[data-start][aria-busy=true],[data-event-start][aria-busy=true]')))||(delta>0?displayCount>=Math.max(c.numbers.length,maximum):displayCount<=0);button.title=delta>0&&button.disabled?'Tournament court limit reached. Increase Tournament courts in Settings.':delta>0?'Add a free tournament court':'Release one event court';});
  if(picker.hasAttribute('data-start-court-picker')||!c.root.querySelector('[data-start-court-picker]'))c.root.querySelectorAll('[data-start],[data-event-start],.scs-tm-start-live').forEach(button=>button.setAttribute('aria-describedby',guide.id));
 });
 renderCourtOverview(c);readCourtSessions(c);
 window.SCSTournamentCourts?.compactEventControls?.(c.root);
 n.textContent=c.error||(!c.ready?'Loading tournament court allocation…':c.numbers.length?c.numbers.length+' courts available to this event':'No courts allocated. Use + to add a free tournament court.');
 if(c.error){const retry=document.createElement('button');retry.type='button';retry.textContent='Retry courts';retry.disabled=c.busy;retry.onclick=()=>update(c,'get',c.numbers.length);n.append(' ',retry);}
}
async function update(c,action,count){if(!current(c)||c.busy)return;const currentParent=c.options.parent?.();c.parentRef=currentParent?._scsCloudTournamentId||currentParent?._scsClientTournamentId||currentParent?.id||c.parentRef;c.busy=true;c.action=action;c.error='';try{notice(c);let data;try{data=await call({parentId:c.parentRef,eventId:c.event,action,count});}catch(error){if(error.status!==404||action==='get')throw error;if(!current(c))return;const parent=c.options.parent();await SCSTournamentStore.save(c.options.format||'group',parent);c.parentRef=parent._scsCloudTournamentId||c.parentRef;data=await call({parentId:c.parentRef,eventId:c.event,action,count});}if(!current(c))return;if(!data||!data.allocations||typeof data.allocations!=='object'||Array.isArray(data.allocations)||!Array.isArray(data.courtNumbers)||new Set(data.courtNumbers).size!==data.courtNumbers.length||!Number.isInteger(data.total)||data.courtNumbers.some(n=>!Number.isInteger(n)||n<1||n>data.total))throw Error('Court service returned an invalid allocation. Update the Worker and retry.');const changed=!c.ready||JSON.stringify(c.numbers)!==JSON.stringify(data.courtNumbers);c.numbers=data.courtNumbers;c.ready=true;const parent=c.options.parent();if(action==='get')window.SCSTournamentLocal?.cacheCourtReceipt?.(parent,c.event,data);applyAllocation(parent,c.event,data,action==='get');if(action!=='get'&&Array.isArray(parent.events)&&!window.SCSTournamentLocal?.isPublishedTournament?.(parent))SCSTournamentStore.queue(c.options.format||'group',parent);if(changed||action!=='get')await c.options.onChange(c.numbers,{...data,readOnly:action==='get'});notice(c);if(changed)window.dispatchEvent(new CustomEvent('scs-court-allocation-confirmed'));}catch(error){if(c.active){c.ready=false;c.error=error.message||String(error);notice(c);}}finally{c.busy=false;notice(c);if(c.requestedCount!==null&&!c.resizeFlight)c.flushResize();}}
async function ensure(c){const parent=c.options.parent?.(),known=Object.prototype.hasOwnProperty.call(parent?.courtAllocations||{},c.event);await update(c,known?'get':'ensure',Math.max(0,Number(c.options.state()?.courtCount??c.options.state()?.numCourts)||0));}
function ready(root){const c=root?._scsEventCourtPool;if(!c)return true;if(c.error||!c.ready||c.requestedCount!==null||c.busy&&c.action!=='get'||!c.numbers.length){alert(courtExplanation(c));return false;}return true;}
async function setTotal(parent,count){const ref=parent._scsCloudTournamentId||parent._scsClientTournamentId||parent.id;const data=await call({parentId:ref,action:'set-total',count},parent);for(const [event,numbers] of Object.entries(data.allocations||{}))applyAllocation(parent,event,{...data,courtNumbers:numbers});return data;}
setInterval(()=>{for(const c of contexts){if(!c.active||!c.root.isConnected){contexts.delete(c);continue;}if(c.ready&&!c.busy&&!c.root.hidden&&!document.hidden)update(c,'get',c.numbers.length);}},300000);
async function verifyAssignment(root,court){
 const c=root?._scsEventCourtPool;
 if(!c||!current(c))throw Error('Open the event and load its court allocation first.');
 if(c.busy||c.requestedCount!==null)throw Error('Wait for the court allocation to finish saving.');
 if(window.SCSTournamentLocal?.isPublishedTournament?.(c.options.parent?.()))await update(c,'get',c.numbers.length);
 if(!current(c)||c.error||!c.ready)throw Error(c.error||'Could not confirm the event courts. Try again.');
 if(!c.numbers.includes(Number(court)))throw Error('Court '+court+' is no longer allocated to this event. The court list has been updated; choose an available court.');
 return true;
}
async function whenReady(root){
 // Knockout builds its navigation/court controller on the next animation frame.
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 const c=root?._scsEventCourtPool;
 if(!c?.active)throw Error('Open the event and load its court allocation first.');
 await c.loading;
 if(!c.active||c.error||!c.ready||!c.numbers.length)throw Error(c.error||'Allocate a free tournament court to this event first.');
 return c.numbers.slice();
}
window.addEventListener('scs-live-match-state',()=>{for(const c of contexts)if(c.active&&c.owner===allocationOwner()&&current(c)&&c.root.isConnected&&!c.root.hidden)renderCourtOverview(c);});
window.SCSEventCourtPool={startPicker,prepareStart,refreshControls,activate(root,parentState){const c=root?._scsEventCourtPool;if(c&&c.owner===allocationOwner()){if(parentState)c.options={...c.options,parent:()=>parentState};c.active=true;contexts.add(c);}},pause(root){const c=root?._scsEventCourtPool;if(c){c.active=false;contexts.delete(c);}},async resume(root,parentState){const c=root?._scsEventCourtPool;if(c&&c.owner===allocationOwner()){if(parentState)c.options={...c.options,parent:()=>parentState};c.active=true;contexts.add(c);const parent=c.options.parent?.(),numbers=parent?.courtAllocations?.[c.event];if(Array.isArray(numbers)&&JSON.stringify(numbers)!==JSON.stringify(c.numbers)){c.numbers=numbers.slice();c.ready=true;await c.options.onChange(c.numbers,{readOnly:true});}if(c.ready)notice(c);}},schedulingOptions,verifyAssignment,explain(root){const c=root?._scsEventCourtPool;return c?courtExplanation(c):'';},connect,dispose,ids,ready,setTotal,whenReady,resizeEvent,reconcile,async refresh(root){const c=root?._scsEventCourtPool;if(c&&current(c)){if(!c.busy)await update(c,'get',c.numbers.length);await readCourtSessions(c,true);if(c.error)throw Error(c.error);}},refreshView(root){const c=root?._scsEventCourtPool;if(c&&current(c))renderCourtOverview(c);}};
})();
