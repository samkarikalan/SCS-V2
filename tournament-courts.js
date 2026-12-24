/* Tournament-wide courts and assignment; native event workflows own mutations. */
(function(){
'use strict';
const assignmentStatusFilters=new Map(),assignmentFilters=new Map(),assignmentScroll=new Map(),openTabs=new Map(),dashboardReadTimes=new Map(),dashboardViews=new Map(),mounted=new Set();let serial=0;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function containPopupFocus(overlay){overlay.addEventListener('keydown',e=>{if(e.key!=='Tab')return;const buttons=[...overlay.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),[tabindex="0"]')].filter(n=>n.getClientRects().length);if(!buttons.length)return;const first=buttons[0],last=buttons[buttons.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}});}
const courtAllocationEditors=new Map(),assignmentSettingsOpen=new Map(),assignmentControlSaves=new Map();
const automaticAssignments=new Map();let automaticRunner=null;
function autoOwner(){return [typeof authGetUser==='function'?authGetUser()?.id:'',typeof getMyClub==='function'?getMyClub()?.id:''].join('|');}
function autoMessage(a,text){a.status=text;window.dispatchEvent(new CustomEvent('scs-iassign-status'));}
function projectAutomatic(a){let data=a.provider();if(!a.eventId){const seed=data.rows.find(x=>x.state?._scsCloudTournamentId)?.state,fresh=seed&&window.SCSTournamentLocal?.automaticEventContext?.(seed,true);if(fresh?.parent?._scsCloudTournamentId===a.parentId)data=fresh;}const live=window.SCSLiveMatches?.values?.()||[];return {...data,options:{...data.options,rankingEventId:a.eventId||null},rows:data.rows.map(({event,state})=>({event,state:state?SCSLiveMatches.overlay('tournaments',{id:state._scsCloudTournamentId,format:state.assignments?'group':state.encounters?'team':'knockout',state},live).state:null})),sessions:data.sessions.map(row=>SCSLiveMatches.overlay('sessions',row,live))};}
function iAssignCanSend(owner,parent,eventId=null,origin='master'){return !document.hidden&&navigator.onLine!==false&&[...automaticAssignments.values()].some(a=>a.enabled&&a.owner===owner&&a.owner===autoOwner()&&a.parentId===parent&&(origin==='event'?String(a.eventId)===String(eventId):!a.eventId));}
function scheduleAutomatic(a){if(!a.enabled||a.scheduled||a.checkingServer)return;if(a.busy){a.rerun=true;return;}a.scheduled=true;queueMicrotask(()=>{a.scheduled=false;runAutomatic(a);});}
async function runAutomatic(a){if(automaticRunner&&automaticRunner!==a){a.waiting=true;return;}if(!a.enabled||a.busy||document.hidden||navigator.onLine===false||a.owner!==autoOwner()||window.SCSSportContext?.appModule!=='tournaments'||document.querySelector('.scs-court-popup-overlay,[data-access-dialog]'))return;a.busy=true;a.rerun=false;automaticRunner=a;try{const skipped=new Set();a.blockedUntil=a.blockedUntil||new Map();a.transientEvents=a.transientEvents||new Set();for(const [id,until] of a.blockedUntil)if(until<=Date.now())a.blockedUntil.delete(id);let masterChecked=false;if(!a.eventId){const preview=projectAutomatic(a),ready=assignmentModel(preview.options,preview.rows,preview.sessions).items.some(m=>!m.reason&&m.freeCourts?.length&&(a.blockedUntil.get(String(m.event.id))||0)<=Date.now());if(ready){a.checkingServer=true;autoMessage(a,'Checking shared tournament state…');try{await SCSTournamentLocal.pullShared({id:a.parentId});await SCSLiveMatches.refresh(true);masterChecked=true;}finally{a.checkingServer=false;}}}for(let n=0;n<64;n++){if(!iAssignCanSend(a.owner,a.parentId,a.eventId,a.eventId?'event':'master'))break;const data=projectAutomatic(a),policy=window.SCSEventEditor?.assignmentInfo(a.eventId?a.state:data.parent);if(policy?.mode!==(a.eventId?'events':'master')){a.enabled=false;autoMessage(a,'Stopped · Assignment control changed.');break;}const ranked=assignmentModel(data.options,data.rows,data.sessions).items,item=ranked.find(m=>(!a.eventId||String(m.event.id)===String(a.eventId))&&!m.reason&&!skipped.has(String(m.event.id))&&(a.blockedUntil.get(String(m.event.id))||0)<=Date.now()&&m.freeCourts?.length);if(!item){const readyIds=new Set(ranked.filter(m=>!m.reason&&(!a.eventId||String(m.event.id)===String(a.eventId))).map(m=>String(m.event.id)));for(const id of a.transientEvents)if(!readyIds.has(id))a.transientEvents.delete(id);autoMessage(a,a.transientEvents.size?'Waiting · '+(a.lastBlockReason||'Local changes are still saving.'):a.blockedUntil.size?'Waiting · '+(a.lastBlockReason||'Editing access is held by another manager.'):'Waiting · '+(ranked.find(m=>(!a.eventId||String(m.event.id)===String(a.eventId))&&m.reason)?.reason||'No upcoming matches are ready.'));break;}autoMessage(a,'Assigning '+(item.event.title||'Event')+' · '+item.matchId+'…');try{await SCSTournamentLocal.assignAutomatically(data.parent,item,Number(item.freeCourts[0]),()=>iAssignCanSend(a.owner,a.parentId,a.eventId,a.eventId?'event':'master'),a.eventId?'event':'master',masterChecked);a.transientEvents.delete(String(item.event.id));a.assigned=(a.assigned||0)+1;autoMessage(a,'Assigned '+a.assigned+' match'+(a.assigned===1?'':'es')+' · Server confirmed.');}catch(e){if(['IASSIGN_EVENT_SAVING','IASSIGN_EVENT_CHECKING'].includes(e.code)){skipped.add(String(item.event.id));a.transientEvents.add(String(item.event.id));a.lastBlockReason=(item.event.title||'Event')+' · '+e.message;continue;}if(e.code==='IASSIGN_EVENT_BUSY'){a.transientEvents.delete(String(item.event.id));a.lastBlockReason=(item.event.title||'Event')+' · '+e.message;skipped.add(String(item.event.id));a.blockedUntil.set(String(item.event.id),Date.now()+300000);continue;}a.enabled=false;autoMessage(a,'Paused · '+e.message);break;}}}catch(e){a.enabled=false;autoMessage(a,'Paused · '+e.message);}finally{a.busy=false;automaticRunner=null;window.dispatchEvent(new CustomEvent('scs-iassign-status'));for(const other of automaticAssignments.values())if(other!==a&&other.waiting){other.waiting=false;scheduleAutomatic(other);}if(a.rerun){a.rerun=false;scheduleAutomatic(a);}}}
window.addEventListener('scs-tournament-sync-status',()=>{for(const a of automaticAssignments.values())if(a.enabled&&a.transientEvents?.size)scheduleAutomatic(a);});
window.addEventListener('scs-editor-idle',()=>{for(const a of automaticAssignments.values())if(a.enabled&&a.transientEvents?.size)scheduleAutomatic(a);});
window.addEventListener('scs-local-match-approved',event=>{for(const a of automaticAssignments.values()){if(!a.enabled||a.owner!==event.detail?.owner)continue;let data;try{data=a.provider();}catch(_){continue;}const row=data.rows.find(x=>x.state?._scsCloudTournamentId===event.detail.tournamentId);if(!row||a.eventId&&String(row.event.id)!==String(a.eventId))continue;a.blockedUntil?.delete(String(row.event.id));a.transientEvents?.delete(String(row.event.id));scheduleAutomatic(a);}});
window.addEventListener('scs-court-allocation-confirmed',()=>{for(const a of automaticAssignments.values())scheduleAutomatic(a);});
window.addEventListener('scs-live-match-state',()=>{for(const a of automaticAssignments.values())scheduleAutomatic(a);});
function watchAutomaticDialogs(){if(!document.body)return;new MutationObserver(changes=>{if(changes.some(change=>[...change.removedNodes].some(node=>node.nodeType===1&&(node.matches?.('.scs-court-popup-overlay,[data-access-dialog]')||node.querySelector?.('.scs-court-popup-overlay,[data-access-dialog]')))))for(const a of automaticAssignments.values())scheduleAutomatic(a);}).observe(document.body,{childList:true});}if(document.body)watchAutomaticDialogs();else document.addEventListener('DOMContentLoaded',watchAutomaticDialogs,{once:true});
window.addEventListener('scs-assignment-control',()=>{for(const a of automaticAssignments.values()){if(a.owner!==autoOwner())a.enabled=false;else if(a.enabled&&window.SCSEventEditor?.assignmentInfo(a.eventId?a.state:a.provider().parent).mode!==(a.eventId?'events':'master')){a.enabled=false;autoMessage(a,'Stopped · Assignment control changed.');}}});
const eventAutoHosts=new Map();
function eventLogicalId(state){return String(state?._scsCourtPoolEventId||state?._scsGroupEventId||state?._scsKoEventId||state?._scsClientTournamentId||'');}
function pauseForRecovery(parentId){for(const a of automaticAssignments.values())if(a.parentId===parentId&&a.owner===autoOwner()){a.enabled=false;a.starting=false;a.startSequence=(a.startSequence||0)+1;autoMessage(a,'iAssign OFF · tournament recovery.');}window.dispatchEvent(new CustomEvent('scs-iassign-status'));}
function iAssignOwnsEvent(owner,state){const id=eventLogicalId(state),parent=state?._scsParentTournamentId||state?._scsKoMainId||state?._scsTeamMainId;return !!parent&&[...automaticAssignments.values()].some(a=>a.enabled&&a.owner===owner&&String(a.eventId)===id&&[a.parentId,a.state?._scsParentTournamentId,a.state?._scsKoMainId,a.state?._scsTeamMainId].includes(parent));}
function updateEventAutoHosts(){for(const [root,entry] of eventAutoHosts){if(!entry.host.isConnected){if(!root._scsPageCached)eventAutoHosts.delete(root);continue;}entry.update();}}
window.addEventListener('scs-iassign-status',updateEventAutoHosts);window.addEventListener('scs-assignment-control',updateEventAutoHosts);
async function showEventPasswords(state,trigger){
 document.getElementById('scsEventAutoPasswords')?.remove();const overlay=document.createElement('div');overlay.id='scsEventAutoPasswords';overlay.className='scs-court-popup-overlay';
 const dialog=document.createElement('section');dialog.className='scs-court-popup scs-status-review-dialog scs-scoreboard-access-dialog';dialog.dataset.masterAssignmentControls='';dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label','Scoreboard access');
 const icon=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">'+(name==='copy'?'<rect x="8" y="7" width="12" height="14" rx="2"/><path d="M16 7V3H4v14h4"/>':'<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>')+'</svg>';
 const header=document.createElement('header'),title=document.createElement('h3'),close=document.createElement('button');title.textContent='Scoreboard access';close.type='button';close.dataset.closeScoreboardAccess='';close.textContent='×';close.setAttribute('aria-label','Close scoreboard access');
 const done=()=>{overlay.remove();if(trigger?.isConnected)trigger.focus();};close.onclick=done;header.append(title,close);
 const codeHost=document.createElement('div'),status=document.createElement('p'),hint=document.createElement('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.className='scs-secret-status';status.textContent='Checking scoreboard access…';hint.className='scs-secret-hint';hint.textContent='Use the scoreboard code to enter the Scoreboard app. Court PINs are shown on each court.';dialog.append(header,codeHost,status,hint);overlay.append(dialog);overlay.onclick=e=>{if(e.target===overlay)done();};overlay.onkeydown=e=>{if(e.key==='Escape')done();};containPopupFocus(overlay);document.body.append(overlay);close.focus();
 function secretRow(host,{label,detail,digits,load,kind}){
  const row=document.createElement('section');row.className='scs-secret-row';row.dataset.secretKind=kind;const text=document.createElement('div'),name=document.createElement('strong'),sub=document.createElement('small'),value=document.createElement('span'),show=document.createElement('button'),copy=document.createElement('button');name.textContent=label;sub.textContent=detail;text.append(name,sub);value.className='scs-secret-value';value.textContent='•'.repeat(digits);show.type=copy.type='button';show.innerHTML=icon('eye');copy.innerHTML=icon('copy');show.setAttribute('aria-label','Show '+label);show.setAttribute('aria-pressed','false');copy.setAttribute('aria-label','Copy '+label);show.dataset.secretReveal='';copy.dataset.secretCopy='';row.append(text,value,show,copy);host.append(row);
  let revealed=false,flight=null;
  const read=()=>flight||(flight=Promise.resolve().then(load).then(result=>{const code=String(result||'');if(!code)throw Error(label+' is not set.');return code;}).finally(()=>{flight=null;}));
  show.onclick=async()=>{if(revealed){revealed=false;value.textContent='•'.repeat(digits);show.setAttribute('aria-pressed','false');show.setAttribute('aria-label','Show '+label);return;}show.disabled=true;try{const code=await read();if(!row.isConnected)return;value.textContent=code;revealed=true;show.setAttribute('aria-pressed','true');show.setAttribute('aria-label','Hide '+label);status.textContent='';}catch(error){if(status.isConnected)status.textContent=error.message;}finally{if(show.isConnected)show.disabled=false;}};
  copy.onclick=async()=>{copy.disabled=true;try{const code=await read();if(!row.isConnected)return;if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(code);else{const input=document.createElement('textarea');input.value=code;input.style.cssText='position:fixed;opacity:0';dialog.append(input);input.select();let copied;try{copied=document.execCommand('copy');}finally{input.remove();}if(!copied)throw Error('Reveal the code, then press and hold it to copy.');}if(status.isConnected)status.textContent=label+' copied.';}catch(error){if(status.isConnected)status.textContent=error.message||'Reveal the code, then press and hold it to copy.';}finally{if(copy.isConnected)copy.disabled=false;}};
 }
 try{
  const proof=await SCSEventEditor.eventMatchPasswordProof(state);if(!overlay.isConnected)return;
  secretRow(codeHost,{label:'Scoreboard code',detail:'Set by tournament manager',digits:6,kind:'scoreboard',load:()=>{if(!window.SCSGuest?.revealCode)throw Error('Update the app to view the scoreboard code.');return SCSGuest.revealCode(state,proof);}});
  status.textContent='';
 }catch(error){if(status.isConnected)status.textContent=error.message;}
}
const compactEventCards=new Map();
function compactEventControls(root){
 for(const card of root.querySelectorAll('.scs-event-iassign-control,.scs-assignment-control-card')){
  if(card.classList.contains('scs-assignment-control-card')){card.querySelectorAll('.scs-assignment-refresh,hr').forEach(n=>n.remove());card.querySelector('.scs-tm-live-center-head h3')?.parentElement.querySelector('p')?.remove();for(const button of card.querySelectorAll('button'))if(/^(?:[↻⟳]\s*)?Refresh$/.test(button.textContent.trim()))button.remove();}
  if(card.querySelector('[data-compact-toggle]'))continue;
  const automatic=card.classList.contains('scs-event-iassign-control'),pool=root._scsEventCourtPool;
  const key=(card.dataset.compactKey||[autoOwner(),pool?.parentRef,pool?.event].join('|'))+'|'+(automatic?'auto':'courts');
  const heading=automatic?document.createElement('div'):card.querySelector('.scs-tm-live-center-head');if(!heading)continue;
  if(automatic){const intro=card.firstElementChild,title=intro?.querySelector('strong'),info=intro?.querySelector('[data-event-auto-info]'),switcher=card.querySelector('[data-event-iassign]');if(!title||!switcher)continue;heading.append(title,switcher);card.prepend(heading);if(info)heading.after(info);intro.remove();}
  heading.classList.add('scs-compact-card-heading');card.classList.add('scs-compact-event-card');
  const title=heading.querySelector('strong,h3');if(title){const icon=document.createElement('span');icon.className='scs-compact-card-icon';icon.setAttribute('aria-hidden','true');icon.textContent=automatic?'▱':'⊞';title.prepend(icon);}
  const toggle=document.createElement('button');toggle.type='button';toggle.dataset.compactToggle='';toggle.className='scs-compact-card-toggle';toggle.setAttribute('aria-label',automatic?'Expand or collapse iAssign':'Expand or collapse Event Courts');
  const apply=()=>{const collapsed=compactEventCards.get(key)===true;card.classList.toggle('scs-compact-collapsed',collapsed);toggle.setAttribute('aria-expanded',String(!collapsed));toggle.textContent=collapsed?'⌄':'⌃';};
  toggle.onclick=()=>{compactEventCards.set(key,!card.classList.contains('scs-compact-collapsed'));apply();};heading.append(toggle);apply();
 }
}
function mountEventIassign(root,state){const active=root?.querySelector('nav [aria-current="page"]');const assign=active&&['data-group-nav','data-team-nav','data-tm-nav','data-ko-nav'].some(name=>active.getAttribute(name)==='match');if(!assign||root?.dataset.assistOnly==='true'){root.querySelectorAll('.scs-event-iassign-control').forEach(n=>n.remove());return;}if(!root?.isConnected||state?._scsMainTournament||!state?._scsCloudTournamentId||window.SCSSportContext?.appModule!=='tournaments')return;const context=window.SCSTournamentLocal?.automaticEventContext?.(state);if(!context)return;const key=autoOwner()+'|'+context.parent._scsCloudTournamentId+'|event:'+context.eventId;let a=automaticAssignments.get(key);if(!a){a={owner:autoOwner(),parentId:context.parent._scsCloudTournamentId,eventId:context.eventId,state,enabled:false,busy:false,status:'Open app only · Five-minute checks and immediate Refresh.'};automaticAssignments.set(key,a);}a.state=state;a.provider=()=>{const fresh=SCSTournamentLocal.automaticEventContext(a.state);if(!fresh)throw Error('This event is no longer available.');return fresh;};const previous=eventAutoHosts.get(root);if(previous?.host.isConnected&&previous.key===key){previous.update();return;}previous?.host.remove();const host=document.createElement('section');host.className='scs-master-assignment-control scs-event-iassign-control';host.dataset.masterAssignmentControls='';host.innerHTML='<div><strong>iAssign · '+esc(context.options.events.find(e=>String(e.id)===a.eventId)?.title||state.title||'Event')+'</strong><p data-event-auto-info></p></div><button type="button" role="switch" aria-label="Event iAssign" aria-checked="false" data-event-iassign>OFF</button><p role="status" data-event-auto-status></p><div class="scs-event-iassign-actions"><button type="button" data-event-auto-refresh>Refresh</button><button type="button" data-event-auto-passwords>Scoreboard code</button></div>';const update=()=>{const policy=SCSEventEditor.assignmentInfo(a.state),switcher=host.querySelector('[data-event-iassign]'),master=policy.mode==='master';switcher.disabled=!policy.eventAutoSupported||policy.unknown||master;switcher.setAttribute('aria-busy',String(!!a.starting));switcher.setAttribute('aria-checked',String(!!a.starting||a.enabled));switcher.textContent=a.starting||a.enabled?'ON':'OFF';host.querySelector('[data-event-auto-info]').textContent=master?'Controlled by tournament manager.':!policy.eventAutoSupported?'Worker and event iAssign update required.':'';host.querySelector('[data-event-auto-info]').hidden=!host.querySelector('[data-event-auto-info]').textContent;host.querySelector('[data-event-auto-status]').textContent=a.status+(a.assigned?' · '+a.assigned+' assigned.':'');};host.querySelector('[data-event-iassign]').onclick=async()=>{if(a.enabled||a.starting){a.startSequence=(a.startSequence||0)+1;a.starting=false;a.enabled=false;autoMessage(a,'Event iAssign OFF. An already-sent request may finish.');return;}const sequence=a.startSequence=(a.startSequence||0)+1;a.starting=true;autoMessage(a,'Enabling iAssign…');update();try{await SCSEventEditor.authorizeEventAutomatic(a.state);if(sequence!==a.startSequence)return;a.starting=false;a.enabled=true;a.blockedUntil?.clear();autoMessage(a,'Checking this event’s ready matches…');scheduleAutomatic(a);}catch(e){if(sequence===a.startSequence){a.starting=false;autoMessage(a,e.message);}}finally{if(sequence===a.startSequence){a.starting=false;update();}}};host.querySelector('[data-event-auto-refresh]').onclick=async e=>{const button=e.currentTarget;button.disabled=true;try{await SCSTournamentLocal.refreshFromServer(state._scsCloudTournamentId);await SCSLiveMatches.refresh(true);a.blockedUntil?.clear();scheduleAutomatic(a);}catch(error){autoMessage(a,error.message);}finally{button.disabled=false;}};host.querySelector('[data-event-auto-passwords]').onclick=e=>showEventPasswords(a.state,e.currentTarget);const banner=root.querySelector('[data-event-editor-banner]'),pane=root.querySelector('[data-scs-workspace-content],.scs-gt-sheet,.scs-tm-panel')||root;if(banner)banner.after(host);else pane.prepend(host);host.dataset.compactKey=key;eventAutoHosts.set(root,{host,key,update});update();compactEventControls(root);}
function eventCourtColor(event){if(!event)return '#244760';if(window.ScsApi?.tournamentTheme?.eventColor)return ScsApi.tournamentTheme.eventColor(event);const title=String(event.title||'').toLowerCase();if(title==='gold')return '#765218';if(title==='silver')return '#4a627b';let hash=2166136261;for(const c of String(event.id||event.title))hash=Math.imul(hash^c.charCodeAt(0),16777619);return 'hsl('+((hash>>>0)%360)+' 47% 29%)';}
function positive(n){return Number.isInteger(Number(n))&&Number(n)>0?Number(n):0;}
function eventId(s){return s?._scsKoEventId||s?._scsGroupEventId||s?._scsClientTournamentId||s?.id;}
function sameEvent(s,events,aliases){return events.find(e=>String(e.cloudId||'')!==''&&String(e.cloudId)===String(s?._scsCloudTournamentId))||events.find(e=>String(e.id)===String(eventId(s)))||(aliases.some(id=>id&&[s?._scsParentTournamentId,s?._scsKoMainId,s?._scsTeamMainId].includes(id))?events.find(e=>String(e.id)===String(s?._scsEventId)):null);}
function liveCourtSessions(options,states,sessions){const live=window.SCSLiveMatches?.values?.()||[],rows=(sessions||[]).map(row=>window.SCSLiveMatches?.overlay?SCSLiveMatches.overlay('sessions',row,live):row);if(!window.SCSLiveMatches?.overlay)return rows;for(const {state:s} of states||[]){if(!s||s.assignments||s.encounters||s._scsMainTournament||!live.some(m=>m.tournament_id===s._scsCloudTournamentId)||rows.some(row=>(row.rounds_data||[]).some(r=>r.tournament?._scsCloudTournamentId===s._scsCloudTournamentId)))continue;rows.push(SCSLiveMatches.overlay('sessions',{id:'live-matches:'+s._scsCloudTournamentId,rounds_data:[{round:1,tournament:s,numCourts:Number(s.numCourts||s.courtCount)||0,games:[]}]},live));}return rows;}
function currentMatchStates(states){const live=window.SCSLiveMatches?.values?.()||[];return (states||[]).map(row=>row.state?._scsCloudTournamentId&&window.SCSLiveMatches?.overlay?{...row,state:SCSLiveMatches.overlay('tournaments',{id:row.state._scsCloudTournamentId,format:row.state.assignments?'group':row.state.encounters?'team':'knockout',state:row.state},live).state}:row);}
function model(options,states,sessions){
 states=currentMatchStates(states);
 sessions=liveCourtSessions(options,states,sessions);
 sessions=window.SCSCourtCenter?.tournamentSessionViews?SCSCourtCenter.tournamentSessionViews(sessions):sessions;
 const events=options.events||[],aliases=options.aliases||[],byCourt=new Map();let total=positive(options.courtCount);const configured=total>0;
 const add=(event,s,m,key,pairs,kind)=>{const court=positive(m.court);if(!court||m.status==='approved'||m.court_center_status==='approved')return;total=Math.max(total,court);const list=byCourt.get(court)||[];const tag=String(s._scsCloudTournamentId||event.id)+':'+String(key);const ready=m.status==='score_ready'||m.score_status==='scored',playing=m.status==='playing'||!!m.started_at||m.score_status==='scoring';const item={key:tag,eventId:String(event.id),event:event.title||s.title||'Event',match:window.ScsApi?.matchNumbers?.label(s,key)||String(key),status:ready?'Awaiting approval':playing?'In progress':'Assigned · Not started',playing,ready,pairs,score:m.score||null,details:s.selectedPlayerDetails||[],winner:m.winner,kind};const i=list.findIndex(x=>x.key===tag);if(i>=0)list[i]=item;else list.push(item);byCourt.set(court,list);};
 for(const {event,state:s} of states){if(!s||s._scsMainTournament)continue;if(!configured)total=Math.max(total,positive(s.courtCount||s.numCourts));if(s.completed||s.status==='completed')continue;
  if(event.format==='team'||Array.isArray(s.encounters)){for(const e of s.encounters||[])for(const m of e.matches||[])if(['assigned','playing','score_ready'].includes(m.status))add(event,s,m,m.id,m.pairs||[[],[]],'team');}
  else if(s.assignments){for(const m of s.matches||[])if(['assigned','playing','score_ready'].includes(m.status))add(event,s,m,m.id,[s.assignments[m.a]||[],s.assignments[m.b]||[]],'group');}
 }
 for(const session of sessions||[])for(const r of session.rounds_data||[]){const s=r.tournament;if(!s)continue;const event=sameEvent(s,events,aliases)||states.find(x=>s._scsCloudTournamentId&&x.state?._scsCloudTournamentId===s._scsCloudTournamentId)?.event;if(!event)continue;if(!configured)total=Math.max(total,positive(r.numCourts||s.numCourts));for(const m of r.games||[])if(m.tournament_match!=null)add(event,s,m,m.tournament_match,[m.pair1||[],m.pair2||[]],'knockout');}
 const owners=new Map();for(const [id,numbers] of Object.entries(options.courtAllocations||{})){const name=events.find(e=>String(e.id)===id)?.title||'Event';for(const n of numbers)owners.set(n,name);}return {total,byCourt,owners};
}
// Read-only allocation/occupancy projection shared by Event and Tournament Manager.
function courtReferenceModel(options,states=[],sessions=[]){
 const events=[...(options.events||[])],allocations=options.courtAllocations||{},aliases=(options.aliases||[]).filter(Boolean).map(String),occupied=new Map();
 for(const id of Object.keys(allocations))if(!events.some(e=>String(e.id)===id))events.push({id,title:'Other event'});
 const data=model({...options,events},states,sessions);
 for(const [court,matches] of data.byCourt)for(const m of matches)occupied.set(String(m.eventId)+'|'+m.match,{court:Number(court),eventId:String(m.eventId)});
 for(const m of window.SCSLiveMatches?.values?.()||[]){
  const state=states.find(x=>x.state?._scsCloudTournamentId===m.tournament_id),sameParent=aliases.includes(String(m.parent_key||'')),logical=[m.event?._scsCourtPoolEventId,m.event?._scsGroupEventId,m.event?._scsKoEventId,m.event?._scsClientTournamentId,m.event?._scsEventId,m.event?.id].filter(Boolean).map(String),event=state?.event||(sameParent?events.find(e=>logical.includes(String(e.id))):null);
  if(!event&&!sameParent)continue;
  const key=String(event?.id||'')+'|'+String(m.match_key);occupied.delete(key);
  if(m.deleted||!['assigned','playing','submitted'].includes(m.status)||!positive(m.court))continue;
  const owner=event||events.find(e=>(allocations[e.id]||[]).map(Number).includes(Number(m.court)));
  if(owner)occupied.set(String(owner.id)+'|'+String(m.match_key),{court:Number(m.court),eventId:String(owner.id)});
 }
 const rows=events.map(e=>{const numbers=[...new Set((allocations[e.id]||[]).map(Number).filter(n=>positive(n)))],courts=[...new Set([...occupied.values()].filter(m=>m.eventId===String(e.id)).map(m=>m.court))];return {id:String(e.id),name:e.title||'Event',numbers,allocated:numbers.length,occupied:courts.length,courts};});
 const total=positive(options.courtCount),allocated=new Set(rows.flatMap(e=>e.numbers)).size;
 return {total,allocated,unallocated:Math.max(0,total-allocated),occupied:new Set([...occupied.values()].map(m=>m.court)).size,highestOccupied:Math.max(0,...[...occupied.values()].map(m=>m.court)),events:rows};
}
function courtReferenceMetrics(data,totalLabel='Tournament total'){return '<div class="scs-court-reference-metrics"><span><b>'+data.total+'</b><small>'+esc(totalLabel)+'</small></span><span><b>'+data.allocated+'</b><small>Allocated</small></span><span><b>'+data.unallocated+'</b><small>Unallocated</small></span></div>';}
function courtReferenceMarkup(data,current=''){return courtReferenceMetrics(data)+'<table class="scs-court-reference-table"><thead><tr><th scope="col">Event</th><th scope="col">Allocated</th><th scope="col">Occupied</th></tr></thead><tbody>'+data.events.map(e=>'<tr'+(e.id===String(current)?' class="is-current-event"':'')+'><th scope="row">'+esc(e.name)+(e.id===String(current)?'<small>This event</small>':'')+'</th><td>'+e.allocated+'</td><td>'+e.occupied+' / '+e.allocated+'</td></tr>').join('')+'</tbody></table><small class="scs-court-reference-note">Occupied courts are included in allocated courts.</small>';}
function scoreText(score){if(typeof score==='string')return score;const sets=score?.completedSets||[];return sets.length?sets.map(s=>(s.score||[]).join('–')).join(' | '):Array.isArray(score?.currentScore)?score.currentScore.join('–'):'';}
function markup(data,approvalScope=[]){const active=[...data.byCourt.values()].flat(),running=active.filter(m=>m.playing&&!m.ready).length,ready=active.filter(m=>m.ready).length;
 let html='<p class="scs-tournament-court-total">'+data.total+' courts · '+running+' in progress · '+ready+' awaiting approval</p>';
 if(!data.total)return html+'<p>No courts configured yet. Set the courts in an event to show them here.</p>';
 for(let n=1;n<=data.total;n++){const matches=data.byCourt.get(n)||[];html+='<section class="scs-tournament-court" data-tournament-court="'+n+'" data-scs-approval-scope="'+esc(SCSSharedMatchCenter.approvalScope(approvalScope))+'" data-scs-approval-court="'+n+'"><h3>Court '+n+'</h3>';
 if(!matches.length)html+='<p class="scs-tournament-court-free">'+(data.owners?.has(n)?'Idle · allocated to '+esc(data.owners.get(n)):'Free · not allocated')+'</p>';
 if(matches.length>1)html+='<p>'+matches.length+' matches assigned to this court</p>';
 for(const m of matches){const pair=m.pairs||[[],[]];html+=SCSSharedMatchCenter.court({number:n,playerRenderer:name=>{const d=m.details.find(p=>String(p.name||p.player||'')===String(name))||{};return SCSSharedMatchCenter.playerIdentity(name,d);},match:{status:m.status,label:m.match.startsWith(m.event+'-')?m.match:m.event+' · '+m.match,left:pair[0],right:pair[1],ready:m.ready,started:m.playing||m.ready,score:scoreText(m.score),winner:m.winner==='L'?'left':m.winner==='R'?'right':null}});}
 html+='</section>';}return html;
}
// Presentation only: fixtures and advancement remain owned by the event engine.
function assignmentModel(options,states,sessions){
 options=window.SCSEventCourtPool?.schedulingOptions?.(options)||options;
 states=currentMatchStates(states);
 sessions=liveCourtSessions(options,states,sessions);
 sessions=window.SCSCourtCenter?.tournamentSessionViews?SCSCourtCenter.tournamentSessionViews(sessions):sessions;
 const courts=model(options,states,sessions),items=[],busyNames=new Map();
 const names=pairs=>(pairs||[]).flat().map(n=>String(n).trim().toLowerCase()).filter(Boolean);
 for(const [court,matches] of courts.byCourt)for(const m of matches)names(m.pairs).forEach(n=>{const list=busyNames.get(n)||[];list.push({m,court});busyNames.set(n,list);});
 const add=(event,state,m,pairs,kind,extra={})=>{
  const stage=state._scsGroupKnockoutStage;
  const numbers=options.courtAllocations?.[event.id]||state.courtNumbers||Array.from({length:Number(state.courtCount||state.numCourts)||0},(_,i)=>i+1);
  const free=numbers.filter(n=>!(courts.byCourt.get(Number(n))||[]).length);
  const players=names(pairs),valid=pairs.length===2&&pairs.every(p=>Array.isArray(p)&&p.length===(state.playersPerEntry===1?1:2)&&p.every(n=>String(n||'').trim()))&&new Set(players).size===(state.playersPerEntry===1?2:4);
  const started=kind==='knockout'?state.live===true:kind==='group'?state.started===true:true;
  let reason=!started?'Start event first':!valid?'Select players first':players.some(n=>busyNames.has(n))?'Players unavailable: '+[...new Set(players.flatMap(n=>busyNames.get(n)||[]).map(({m,court})=>{const matching=(m.pairs||[]).flat().filter(n=>players.includes(String(n).trim().toLowerCase()));return matching.join(' / ')+' — '+m.event+' · '+m.match+' · Court '+court+' · '+(m.ready?'Awaiting approval (assignment retained)':m.status);}))].join('; '):!numbers.length?'Allocate courts first':!free.length?'No free event courts':'';
  if(extra.unresolved)reason='Waiting for earlier results';
  items.push({key:JSON.stringify([event.id,kind,stage??null,m.id]),event,state,matchId:m.id,kind,pairs,details:state.selectedPlayerDetails||state.clubs?.flatMap(c=>c.selectedPlayerDetails||[])||[],stage,heading:extra.heading||'',reason,freeCourts:free});
 };
 const seen=new Set();
 for(const {event,state:s} of states){
  if(!s||s._scsMainTournament||s.completed||s.status==='completed')continue;
  const kind=Array.isArray(s.encounters)?'team':s.assignments?'group':'knockout',identity=JSON.stringify([event.id,kind,s._scsGroupKnockoutStage??null]);
  if(seen.has(identity))continue;seen.add(identity);
  if(kind==='group'){
   const active=(s.matches||[]).filter(m=>['assigned','playing','score_ready'].includes(m.status));
   for(const m of s.matches||[])if(m.status==='pending'&&!m.court){
    add(event,s,m,[s.assignments[m.a]||[],s.assignments[m.b]||[]],kind,{heading:'Group '+String.fromCharCode(65+(Number(m.group)||0))});
    const item=items[items.length-1];if(!item.reason){const blockers=active.filter(x=>[m.a,m.b].some(team=>x.a===team||x.b===team));if(blockers.length)item.reason='Team unavailable: '+blockers.map(x=>{const matching=[x.a,x.b].filter(t=>[m.a,m.b].includes(t)).flatMap(t=>s.assignments[t]||[]);return matching.join(' / ')+' — '+(event.title||s.title||'Event')+' · '+(window.ScsApi?.matchNumbers?.label(s,x.id)||String(x.id))+(x.court?' · Court '+x.court:' · Court not recorded')+' · '+(x.status==='score_ready'?'Awaiting approval (assignment retained)':x.status==='playing'?'Playing':'Assigned · Not started');}).join('; ');}
   }
  }else if(kind==='team'){
   for(const e of s.encounters||[])for(const m of e.matches||[])if(m.status==='pending'&&!m.court)add(event,s,m,m.pairs||[[],[]],kind,{heading:(s.clubs?.[e.a]?.name||'Club')+' vs '+(s.clubs?.[e.b]?.name||'Club')});
  }else{
   const rounds=(sessions||[]).flatMap(x=>x.rounds_data||[]).filter(r=>{const t=r.tournament;if(!t)return false;const owner=sameEvent(t,options.events||[],options.aliases||[]);return owner&&String(owner.id)===String(event.id)&&String(t._scsGroupKnockoutStage??'')===String(s._scsGroupKnockoutStage??'');});
   const games=rounds.flatMap(r=>r.games||[]),assigned=new Set(games.filter(g=>g.tournament_match!=null).map(g=>String(g.tournament_match)));
   const resolve=src=>{if(src==null)return null;if(typeof src==='number')return (s.entries||[]).find(e=>e.id===src)?.name||null;const r=s.results?.[String(src).slice(1)];return r?(String(src)[0]==='L'?r.loser:r.winner):null;};
   for(const m of s.matches||[]){if(s.results?.[m.id]||assigned.has(String(m.id)))continue;const a=resolve(m.a),b=resolve(m.b);if(m.a==null||m.b==null)continue;
    add(event,s,m,[a?a.split(' / '):[],b?b.split(' / '):[]],kind,{unresolved:!a||!b,heading:s._scsGroupKnockoutStage!=null?'Knockout '+(Number(s._scsGroupKnockoutStage)+1):'Knockout'});
   }

  }
 }
 const candidates=options.rankingEventId?items.filter(item=>String(item.event.id)===String(options.rankingEventId)):items;
 return {items:window.SCSTournamentOrder?SCSTournamentOrder.order({...options,sessions,eventCourtLimits:options.parentState?.()?.eventCourtLimits||options.eventCourtLimits},states,candidates):candidates,courts};
}
function matchList(options,states,sessions,ranked,schedule=false){
 sessions=liveCourtSessions(options,states,sessions);
 sessions=window.SCSCourtCenter?.tournamentSessionViews?SCSCourtCenter.tournamentSessionViews(sessions):sessions;
 const pending=new Map(ranked.map(item=>[item.key,item])),seen=new Set(),cards=[];
 const add=(event,s,m,pairs,kind,heading,game,result,labels)=>{const stage=s._scsGroupKnockoutStage,key=JSON.stringify([event.id,kind,stage??null,m.id]);if(seen.has(key))return;seen.add(key);const p=pending.get(key),raw=game||m,done=m.status==='approved'||raw.court_center_status==='approved'||!!result,submitted=m.status==='score_ready'||raw.score_status==='scored',playing=m.status==='playing'||raw.score_status==='scoring'||!!raw.started_at,assigned=!!raw.court&&!done;
 const status=done?'finished':submitted?'approval':playing?'playing':assigned?'ready':p&&!p.reason?'ready':'waiting',score=raw.score||s.matchScores?.[m.id]||m.scoreboard||result?.score||result?.scoreboard||null,w=result?.winner||raw.winner,winner=w&&(w==='L'||w==='left'||w===pairs[0]?.join(' / '))?'left':w&&(w==='R'||w==='right'||w===pairs[1]?.join(' / '))?'right':null;
 cards.push({...p,...(schedule?{fixture:m,sequence:cards.length}:{}),key,event,state:s,matchId:m.id,kind,stage,heading,pairs,labels,score,winner,status,court:raw.court||m.completedCourt||null,reason:p?.reason||(!assigned&&status==='waiting'?'Waiting for earlier results':''),assigned,order:p?.order??null,details:s.selectedPlayerDetails||[]});};
 for(const {event,state:s} of states){if(!s||s._scsMainTournament)continue;const kind=Array.isArray(s.encounters)?'team':s.assignments?'group':'knockout';
  if(kind==='group')for(const m of s.matches||[])add(event,s,m,[s.assignments[m.a]||[],s.assignments[m.b]||[]],kind,'Group '+String.fromCharCode(65+(Number(m.group)||0)));
  else if(kind==='team')for(const e of s.encounters||[])for(const m of e.matches||[])add(event,s,m,m.pairs||[[],[]],kind,(s.clubs?.[e.a]?.name||'Club')+' vs '+(s.clubs?.[e.b]?.name||'Club')+' · Doubles '+(Number(m.index||0)+1));
  else {const rounds=(sessions||[]).flatMap(x=>x.rounds_data||[]).filter(r=>{const t=r.tournament;if(!t||String(t._scsGroupKnockoutStage??'')!==String(s._scsGroupKnockoutStage??''))return false;return s._scsCloudTournamentId&&s._scsCloudTournamentId===t._scsCloudTournamentId||String(eventId(t))===String(eventId(s));});const games=rounds.flatMap(r=>r.games||[]);
   const resolve=src=>{if(src==null)return null;if(typeof src==='number'||/^\d+$/.test(String(src)))return (s.entries||[]).find(e=>String(e.id)===String(src))?.name||null;const r=s.results?.[String(src).slice(1)];return r?(String(src)[0]==='L'?r.loser:r.winner):null;};
   const placeholder=src=>/^W/.test(String(src))?'Winner of '+(window.ScsApi?.matchNumbers?.knockout(s,String(src).slice(1))||String(src).slice(1)):/^L/.test(String(src))?'Loser of '+(window.ScsApi?.matchNumbers?.knockout(s,String(src).slice(1))||String(src).slice(1)):'To be confirmed';
   for(const m of s.matches||[]){if(m.a==null||m.b==null)continue;const game=games.find(g=>String(g.tournament_match)===String(m.id)),a=resolve(m.a),b=resolve(m.b),pairs=[game?.pair1|| (a?a.split(' / '):[]),game?.pair2||(b?b.split(' / '):[])];let heading=s.unseeded?'Knockout':SCSSharedMatchCenter.knockoutStage(s.matches,m);if(stageName(s))heading=stageName(s)+' · '+heading;add(event,s,m,pairs,kind,heading,game,s.results?.[m.id],[pairs[0]?.length?pairs[0].join(' / '):a||placeholder(m.a),pairs[1]?.length?pairs[1].join(' / '):b||placeholder(m.b)]);}
  }
 }
 if(schedule)return cards;
 const priority={ready:0,approval:1,playing:2,waiting:3,finished:4};return cards.sort((a,b)=>priority[a.status]-priority[b.status]||(a.order??999999)-(b.order??999999));
}
function stageName(s){return s._scsGroupKnockoutStage!=null?'Knockout '+(Number(s._scsGroupKnockoutStage)+1):'';}
function matchTitle(m){return [window.ScsApi?.matchNumbers?.label({...m.state,title:m.kind==='group'?m.event.title:m.state.title},m.matchId)||String(m.matchId),m.heading].filter(Boolean).join(' · ');}
function compactMatch(m){const labels={ready:'Ready',waiting:'Not ready',playing:'In progress',approval:'Awaiting approval',finished:'Finished'};return '<button type="button" class="scs-compact-match" data-tournament-match-action="'+esc(m.key)+'" data-assignment-key="'+esc(m.key)+'" data-match-state="'+m.status+'"><span class="scs-compact-match-copy"><strong>'+esc(matchTitle(m))+'</strong><small>'+esc((m.pairs[0]?.join(' / ')||m.labels?.[0]||'To be confirmed')+' vs '+(m.pairs[1]?.join(' / ')||m.labels?.[1]||'To be confirmed'))+'</small>'+(m.reason?'<small class="scs-compact-reason">'+esc(m.reason)+'</small>':'')+'</span><span class="scs-compact-badge">'+labels[m.status]+'</span><span aria-hidden="true">›</span></button>';}
function assignmentMarkup(cards,events,selected,viewOnly,statusFilter){
 const scoped=cards.filter(m=>!selected||String(m.event.id)===selected),items=scoped.filter(m=>!statusFilter||statusFilter==='all'||m.status===statusFilter),counts=scoped.reduce((n,m)=>(n[m.status]=(n[m.status]||0)+1,n),{}),names={ready:'ready',waiting:'not ready',playing:'in progress',approval:'awaiting approval',finished:'finished'};
 const upcoming=items.filter(m=>!m.assigned&&m.status!=='finished'),other=items.filter(m=>m.assigned||m.status==='finished');
 return '<p class="scs-tournament-assignment-summary">'+Object.entries(names).map(([s,n])=>(counts[s]||0)+' '+n).join(' · ')+'</p><h3>Upcoming matches</h3><div class="scs-compact-match-list">'+(upcoming.map(compactMatch).join('')||'<p>No upcoming matches for this filter.</p>')+'</div>'+(other.length?'<details class="scs-other-matches"><summary>Current & finished matches · '+other.length+'</summary><div class="scs-compact-match-list">'+other.map(compactMatch).join('')+'</div></details>':'');
}

// Read-only progress projection. Normalized match receipts override device snapshots.
function progressModel(options,states,sessions,live=[]){
 const cards=matchList(options,states,sessions,[]),events=options.events||[];
 const summary=(list,expected=0)=>{const n={total:Math.max(list.length,expected),approved:0,playing:0,approval:0,remaining:Math.max(0,expected-list.length),planned:Math.max(0,expected-list.length)};for(const c of list)n[c.status==='finished'?'approved':c.status==='playing'?'playing':c.status==='approval'?'approval':'remaining']++;n.percent=n.total?Math.round(n.approved/n.total*100):0;return n;};
 for(const c of cards){const exact=live.find(m=>!m.deleted&&m.status!=='removed'&&m.tournament_id===c.state._scsCloudTournamentId&&String(m.match_key)===String(c.matchId));if(exact)c.status=exact.status==='approved'?'finished':exact.status==='submitted'?'approval':exact.status==='playing'?'playing':exact.status==='assigned'?'ready':'waiting';}
 const hasActivity=x=>!!(x.approved||x.playing||x.approval);
 const result=events.map(event=>{const rows=states.filter(x=>String(x.event.id)===String(event.id)&&x.state),own=cards.filter(c=>String(c.event.id)===String(event.id)),group=rows.find(x=>x.state.assignments)?.state;
 const groups=group?Array.from({length:Math.max(positive(group.config?.groups),...((group.matches||[]).map(m=>Number(m.group||0)+1)),0)},(_,i)=>({name:'Group '+String.fromCharCode(65+i),...summary(own.filter(c=>c.kind==='group'&&c.heading==='Group '+String.fromCharCode(65+i)),positive(group.config?.groupSizes?.[i]??group.config?.per)*Math.max(0,positive(group.config?.groupSizes?.[i]??group.config?.per)-1)/2)})):[];
 const koRows=rows.filter(x=>!x.state.assignments&&!Array.isArray(x.state.encounters));const count=group?Math.max(0,Math.min(2,Number(group.config?.knockouts)||0)):koRows.length?1:0;
 const knockouts=Array.from({length:Math.max(count,...koRows.map(x=>x.state._scsGroupKnockoutStage!=null?Number(x.state._scsGroupKnockoutStage)+1:1),0)},(_,i)=>{
  const selected=own.filter(c=>c.kind==='knockout'&&(c.stage==null?i===0:Number(c.stage)===i)),st=koRows.find(x=>(x.state._scsGroupKnockoutStage==null?i===0:Number(x.state._scsGroupKnockoutStage)===i))?.state;
  const entrants=group?(group.config?.qualificationMode==='overall'?1:positive(group.config?.groups))*positive(i===0?group.config?.top:group.config?.bottom):positive(st?.entries?.length),expected=selected.length?selected.length:Math.max(0,entrants-1)+(st?.third===true&&entrants>=4?1:0);
  return {started:!!(st?.live||st?.started||st?.status==='completed'||selected.some(c=>['finished','playing','approval'].includes(c.status))),finalists:overviewFinal(st,live,selected),name:count===1?'Knockout':'Knockout '+(i+1),...summary(selected,expected),generated:!!selected.length,waiting:group?'Awaiting group results':'Not generated',round:selected.find(c=>c.status==='playing')?.heading||selected.find(c=>c.status!=='finished')?.heading|| (selected.length?'Completed':'')};
 });
 const teams=group?Object.values(group.assignments||{}).filter(a=>Array.isArray(a)&&a.some(Boolean)).length:positive(event.teams)||Math.max(0,...rows.map(x=>x.state.entries?.length||x.state.clubs?.length||0));
 const team=rows.find(x=>Array.isArray(x.state.encounters))?.state,teamExpected=team?positive(team.clubs?.length)*Math.max(0,positive(team.clubs?.length)-1)/2*positive(team.matchesPerEncounter):0;const stats=summary(own,groups.reduce((n,g)=>n+g.total,0)+knockouts.reduce((n,k)=>n+k.total,0)+teamExpected);return {started:!!(rows.some(r=>r.state.started||r.state.live||r.state.status==='completed')||event.status==='completed'||hasActivity(stats)),groupStarted:!!(group?.started||group?.live||group?.status==='completed'||groups.some(hasActivity)),id:event.id,hasGroup:!!group,name:event.title||group?.title||'Event',teams,groups,knockouts,...stats};});
 return {...summary(cards,result.reduce((n,e)=>n+e.total,0)),events:result,teams:result.reduce((n,e)=>n+e.teams,0)};
}
const progressColors=['#f9c34d','#22cce8','#ab83ef','#ff8392','#42ce99','#79aff3','#e48fd6','#c9cc64'];
function stageKey(card){if(card.kind!=='knockout')return card.kind==='team'?'team':'group';const ms=(card.state.matches||[]).filter(m=>!m.third&&m.a!=null&&m.b!=null),match=ms.find(m=>String(m.id)===String(card.matchId)),final=ms.find(m=>m.final)||ms.filter(m=>!ms.some(next=>[next.a,next.b].some(src=>String(src)==='W'+m.id))).sort((a,b)=>Number(b.round||0)-Number(a.round||0)||Number(b.id)-Number(a.id))[0];return (card.stage==null?'ko':('ko'+card.stage))+(match&&match===final?':final':'');}
function ruleSignature(r){return JSON.stringify([Number(r?.matchSets)||3,(r?.setRules||[{win:15,max:21},{win:15,max:21},{win:11,max:11}]).map(x=>[Number(x.win)||15,Number(x.max)||Number(x.win)||21])]);}
function durationMinutes(score){const t=score?.timing;if(!t||t.incomplete||t.interrupted||score.manualResult||score.completedSets?.some(x=>x.manuallyCorrected))return null;const start=Number(t.startedAt),end=Number(t.finishedAt),n=(end-start)/60000;return score.finished&&Number.isFinite(n)&&n>=2&&n<=180?n:null;}
function durationSetting(settings,stage,sets){const group=stage==='group'||stage==='team',bucket=group?'group':'knockout';const current=settings?.[bucket];const value=current&&typeof current==='object'?Number(current[String(sets)]):Number(group?(settings?.[stage]??settings?.group??settings?.team):(settings?.ko0??settings?.ko??settings?.ko1??settings?.['ko0:final']??settings?.['ko:final']??settings?.['ko1:final']));return Number.isFinite(value)&&value>=1&&value<=240?value:null;}

function workloadModel(options,states,sessions,live=[],now=Date.now()){
 const data=progressModel(options,states,sessions,live),cards=matchList(options,states,sessions,[]);const busy=new Set(),parent=options.parentState?.()||{},alloc=parent.courtAllocations||options.courtAllocations||{};
 for(const c of cards){c.remote=live.find(m=>!m.deleted&&m.status!=='removed'&&m.tournament_id===c.state._scsCloudTournamentId&&String(m.match_key)===String(c.matchId));if(c.remote){c.status=({approved:'finished',submitted:'approval',playing:'playing',assigned:'ready',pending:'waiting'})[c.remote.status]||c.status;c.score=c.remote.data?.score||c.score;c.court=c.remote.court;c.pairs=[c.remote.data?.pair1||c.pairs[0],c.remote.data?.pair2||c.pairs[1]];}if(c.court&&c.status!=='finished'&&c.status!=='waiting')for(const n of c.pairs.flat())busy.add(String(n).trim().toLowerCase());}
 for(const e of data.events){const own=cards.filter(c=>String(c.event.id)===String(e.id)),rows=states.filter(x=>String(x.event.id)===String(e.id)&&x.state),group=rows.find(x=>x.state.assignments)?.state,settings=parent.eventDurationEstimates?.[e.id]||{},buckets=new Map();
 const addStage=(key,name,total,state)=>{if(!buckets.has(key))buckets.set(key,{key,name,total,cards:[],state:state||group||rows[0]?.state||{}});return buckets.get(key);};
 if(group)addStage('group','Group',e.groups.reduce((n,g)=>n+g.total,0),group);
 if(rows.some(x=>Array.isArray(x.state.encounters)))addStage('team','Team matches',e.total,rows[0]?.state);
 e.knockouts.forEach((k,i)=>{const st=rows.find(x=>!x.state.assignments&&!Array.isArray(x.state.encounters)&&(x.state._scsGroupKnockoutStage==null?i===0:Number(x.state._scsGroupKnockoutStage)===i))?.state;const key=group?'ko'+i:'ko';const total=k.total;addStage(key,k.name,Math.max(0,total-Number(total>0)),st);if(total)addStage(key+':final',k.name+' · Final',1,st);});
 for(const c of own){const key=stageKey(c);addStage(key,key==='group'?'Group':key==='team'?'Team matches':key,0,c.state).cards.push(c);}
 e.stages=[...buckets.values()].filter(b=>b.total||b.cards.length).map(b=>{b.total=Math.max(b.total,b.cards.length);const learned=new Map();const defaults=b.state.scoringRules||group?.scoringRules||{};
 const estimate=(rules)=>{const sig=ruleSignature(rules);if(learned.has(sig))return learned.get(sig);const samples=b.cards.filter(c=>ruleSignature(c.score||c.remote?.event?.scoringRules||c.state.scoringRules||defaults)===sig).map(c=>durationMinutes(c.score)).filter(n=>n!=null).sort((a,b)=>a-b);const sets=Number(rules?.matchSets)===1?1:3,setting=durationSetting(settings,b.key,sets);const value=samples.length>=3?{minutes:(samples[Math.floor((samples.length-1)/2)]+samples[Math.ceil((samples.length-1)/2)])/2,source:'This event · '+samples.length+' timed matches'}:{minutes:setting>=1&&setting<=240?setting:sets===1?15:30,source:setting>=1&&setting<=240?'Event Settings':'Default estimate'};learned.set(sig,value);return value;};
 const base=estimate(defaults);let minutes=Math.max(0,b.total-b.cards.length)*base.minutes;for(const c of b.cards){if(c.status==='finished'||c.status==='approval')continue;const score=c.score||{},rules=score.matchSets?score:c.remote?.event?.scoringRules||c.state.scoringRules||defaults,est=estimate(rules);let fraction=1;if(c.status==='playing'){const count=Number(rules.matchSets)||3,expectedSets=count===1?1:2.5,finished=score.completedSets?.length||0,current=score.currentScore||[0,0],target=Number(rules.setRules?.[Math.min(finished,count-1)]?.win)||15,partial=Math.min(.95,Math.max(...current)/target),progress=Math.min(.95,(finished+partial)/expectedSets);fraction=1-progress;const started=Number(score.timing?.startedAt)||Date.parse(c.remote?.data?.started_at||'');if(Number.isFinite(started)&&started>0){const elapsed=Math.max(0,(now-started)/60000);fraction=Math.min(fraction,Math.max(.1,1-elapsed/est.minutes));}}minutes+=est.minutes*fraction;}
 return {key:b.key,name:b.name,total:b.total,minutes,estimate:base.minutes,source:base.source,format:(Number(defaults.matchSets)||3)===1?'1 set':'Best of 3'};});
 e.minutes=e.stages.reduce((n,b)=>n+b.minutes,0);const allocated=(alloc[e.id]||[]).map(Number),occupied=new Set(own.filter(c=>c.court&&c.status!=='finished'&&c.status!=='waiting').map(c=>Number(c.court)));e.allocated=allocated.length;e.occupied=occupied.size;e.idle=Math.max(0,allocated.filter(n=>!occupied.has(n)).length);
 const candidates=own.filter(c=>!c.court&&!['playing','finished','approval'].includes(c.status)&&(c.kind==='group'?c.state.started===true:c.kind==='knockout'?c.state.live===true:true));const used=new Set(busy);let simultaneous=0;for(const c of candidates){const names=c.pairs.flat().map(n=>String(n).trim().toLowerCase());if(names.length!==(c.state.playersPerEntry===1?2:4)||new Set(names).size!==names.length||names.some(n=>!n||used.has(n)))continue;names.forEach(n=>used.add(n));simultaneous++;}e.extra=Math.max(0,simultaneous-e.idle);e.ready=simultaneous;
 }
 data.minutes=data.events.reduce((n,e)=>n+e.minutes,0);data.courts=positive(options.courtCount||parent.courtCount);data.occupied=new Set(cards.filter(c=>c.court&&c.status!=='finished'&&c.status!=='waiting').map(c=>Number(c.court))).size;data.free=Math.max(0,data.courts-data.occupied);return data;
}
function managerProgress(x,label='Match progress'){
 const total=Math.max(0,Number(x.total)||0),approved=Math.min(total,Number(x.approved)||0),playing=Math.min(total-approved,Number(x.playing)||0),remaining=Math.max(0,total-approved-playing-(Number(x.approval)||0)),width=n=>total?n/total*100:0;
 return '<div class="scs-manager-progress"><strong>'+esc(label)+'</strong><div class="scs-progress-track scs-progress-stacked" role="progressbar" aria-label="'+esc(label)+'" aria-valuemin="0" aria-valuemax="'+Math.max(1,total)+'" aria-valuenow="'+approved+'" aria-valuetext="'+approved+' approved, '+playing+' playing, '+total+' total"><span class="scs-progress-approved" style="width:'+width(approved)+'%"></span><span class="scs-progress-playing" style="width:'+width(playing)+'%"></span></div><div class="scs-progress-bar-legend"><span><i class="scs-progress-approved"></i>Approved '+approved+'</span><span><i class="scs-progress-playing"></i>Playing '+playing+'</span><span><i class="scs-progress-remaining"></i>Remaining '+remaining+'</span></div>'+(x.approval?'<small>'+x.approval+' awaiting approval</small>':'')+(x.planned?'<small>'+x.planned+' not generated yet</small>':'')+'</div>';
}
function managerEventFilter(landing,panel,events,data,loadState){
 const host=landing.querySelector('.scs-manager-tournament');
 const cards=[...panel.querySelectorAll('[data-event-card-id]')];
 if(!host||!cards.length)return;
 const groups=['Ongoing','Completed','Draft'];
 const rows=cards.map(card=>{
  const id=card.dataset.eventCardId,event=events.find(x=>String(x.id)===id)||{},metrics=data.events.find(x=>String(x.id)===id)||{};
  let saved;try{saved=loadState?.(event)}catch(_){}
  const done=event.status==='completed'||saved?.status==='completed'||(metrics.total>0&&metrics.approved===metrics.total);
  const active=saved?.live||saved?.started||saved?.encounters?.some(x=>x.matches?.some(m=>m.status&&m.status!=='pending'))||metrics.playing||metrics.approved||metrics.approval||['live','ongoing','in_progress'].includes(event.status);
  return {card,id,title:event.title||card.querySelector('h3')?.textContent||'Event',group:done?1:active?0:2};
 }).sort((a,b)=>a.group-b.group||events.findIndex(e=>String(e.id)===a.id)-events.findIndex(e=>String(e.id)===b.id));
 const signature=JSON.stringify(rows.map(r=>[r.id,r.title,r.group]));
 if(host._filterKey===signature&&rows.every(r=>r.card.closest('[data-status-list]')))return;
 host._filterKey=signature;
 const filter=host.querySelector('.scs-card-filter')||document.createElement('div');
 filter.className='scs-card-filter';filter.dataset.progressViewControls='';
 if(!filter.parentNode){host.append(filter);filter.addEventListener('click',e=>e.stopPropagation());}
 const ids=rows.map(r=>r.id);
 let chosen=new Set(ids.filter(id=>!host._chosen||host._chosen.has(id)));
 if(!chosen.size)chosen=new Set(ids);
 const wasOpen=!!filter.querySelector('[data-pick][aria-expanded=true]');
 filter.innerHTML='<div class="scs-filter-bar"><button type="button" data-all>All events</button><button type="button" data-pick aria-expanded="false">Select events</button></div><div data-choices hidden></div>';
 const all=filter.querySelector('[data-all]'),pick=filter.querySelector('[data-pick]'),choices=filter.querySelector('[data-choices]');
 let list=panel.querySelector('[data-status-list]');
 if(!list){
  list=document.createElement('div');list.dataset.statusList='';
  const anchor=cards[0].closest('.scs-team-event-section')||cards[0].parentNode;
  if(anchor===panel)cards[0].before(list);else anchor.before(list);
 }
 const headers=[];
 const fragment=document.createDocumentFragment();
 groups.forEach((name,i)=>{
  const header=document.createElement('h2');header.dataset.phase=String(i);headers.push(header);fragment.append(header);
  for(const r of rows.filter(x=>x.group===i)){
   const label=document.createElement('label'),input=document.createElement('input'),text=document.createElement('span'),tag=document.createElement('small');
   input.type='checkbox';input.value=r.id;text.textContent=r.title;tag.textContent=name;tag.dataset.phase=String(i);
   label.append(input,text,tag);choices.append(label);
   input.onchange=()=>{if(input.checked)chosen.add(r.id);else chosen.delete(r.id);paint();};
   r.input=input;fragment.append(r.card);
  }
 });
 list.replaceChildren(fragment);list.classList.add('scs-event-card-list');
 for(const section of panel.querySelectorAll('.scs-team-event-section'))if(!section.querySelector('button,[data-event-card-id],input,select'))section.style.setProperty('display','none','important');
 function toggle(open){if(!open&&!chosen.size){chosen=new Set(ids);paint();}choices.hidden=!open;pick.setAttribute('aria-expanded',String(open));}
 function paint(){
  const full=chosen.size===rows.length;
  host._chosen=full?null:new Set(chosen);
  all.setAttribute('aria-pressed',String(full));pick.setAttribute('aria-pressed',String(!full));
  pick.textContent=full?'Select events':chosen.size+' selected';
  for(const r of rows){r.input.checked=chosen.has(r.id);r.card.toggleAttribute('data-filtered-out',!r.input.checked);}
  headers.forEach((h,i)=>{
   const count=rows.filter(r=>r.group===i&&r.input.checked).length;
   h.hidden=!count;h.textContent=groups[i]+' · '+count;
  });
  done.disabled=!chosen.size;done.textContent=chosen.size?'Show '+chosen.size+(chosen.size===1?' event':' events'):'Select an event';
 }
 const done=document.createElement('button');done.type='button';done.onclick=()=>{toggle(false);pick.focus({preventScroll:true});};choices.append(done);
 const clear=document.createElement('button');clear.type='button';clear.textContent='Clear selection';clear.onclick=()=>{chosen.clear();paint();};choices.prepend(clear);
 if(wasOpen)toggle(true);
 pick.onclick=()=>toggle(choices.hidden);all.onclick=()=>{chosen=new Set(ids);paint();toggle(false);};
 paint();
}
function managerHome(root,landing,data,title,events,loadState,eventPanel){
 const target=landing.querySelector('[data-manager-tournament-data]');
 const anyStarted=events.some(e=>{let state;try{state=loadState?.(e)}catch(_){}return state?.started||state?.live||state?.status==='completed'||e.status==='completed';});
 const status=data.total&&data.approved===data.total?'Completed':data.approved||data.playing||data.approval||anyStarted?'In progress':'Not started';
 const markup='<div class="scs-manager-title"><strong>'+esc(title)+'</strong><span class="scs-event-card-status">'+status+'</span></div><div class="scs-manager-stats"><span><b>'+data.events.length+'</b><small>'+ (data.events.length===1?'Event':'Events')+'</small></span><span><b>'+data.teams+'</b><small>Teams</small></span><span><b>'+data.courts+'</b><small>Courts</small></span></div>'+managerProgress(data);
 if(target&&target._markup!==markup){target._markup=markup;target.innerHTML=markup;}
 for(const e of data.events){const card=[...root.querySelectorAll('[data-event-card-id]')].find(c=>c.dataset.eventCardId===String(e.id));if(!card)continue;
  let stats=card.querySelector('.scs-event-flow-stats,.scs-event-card-meta');if(!stats){stats=document.createElement('div');card.querySelector('.scs-event-card-top').after(stats);}stats.className='scs-event-flow-stats scs-manager-stats';
  let saved;try{saved=loadState?.(events.find(event=>String(event.id)===String(e.id)))}catch(_){}const draft=saved?!saved.started&&!saved.live&&saved.status!=='completed':card.dataset.managerDraft==='true';card.dataset.managerDraft=String(draft);const ready=!!saved?.created;const setupStatus=card.querySelector('[data-event-setup-assist] .scs-event-stage-status');const setupText=ready?'Setup complete · Review or start event':'Complete setup to go live';if(setupStatus&&setupStatus.textContent!==setupText)setupStatus.textContent=setupText;const statsMarkup='<span><b>'+e.teams+'</b><small>Teams</small></span><span><b>'+(draft?(ready?'Ready':'Setup'):e.approved+' / '+e.total)+'</b><small>'+(draft?(ready?'Setup complete':'Not live yet'):'Approved')+'</small></span>';
  if(stats._markup!==statsMarkup){stats._markup=statsMarkup;stats.innerHTML=statsMarkup;}
  if(draft)continue;
  const badge=card.querySelector('.scs-event-card-status');const badgeText=e.total&&e.approved===e.total?'Completed':'In progress';if(badge&&badge.textContent!==badgeText)badge.textContent=badgeText;
  for(const node of card.querySelectorAll('.scs-manager-ko')){const k=e.knockouts[Number(node.dataset.openEventStage)];if(!k)continue;const stats=node.querySelector('.scs-event-stage-stats');const stageText=k.approved+' / '+k.total+' approved';if(stats&&stats.textContent!==stageText)stats.textContent=stageText;const status=node.querySelector('.scs-event-stage-status');if(status&&node.disabled&&status.textContent!==k.waiting)status.textContent=k.waiting;}
  let box=card.querySelector('.scs-manager-event-data');if(!box){box=document.createElement('div');box.className='scs-manager-event-data';stats.after(box);}
  const html=managerProgress(e,e.hasGroup?'Event progress':'Match progress');if(box._markup!==html){box._markup=html;box.innerHTML=html;}
 }
 managerEventFilter(landing,eventPanel,events,data,loadState);
}
function timeLabel(minutes){const n=Math.max(0,Math.round(minutes));return n>=60?Math.floor(n/60)+'h'+(n%60?' '+n%60+'m':''):n+'m';}
function modeMarkup(data,mode='matches',event='',fixedEvent=false){
 const selected=data.events.find(e=>String(e.id)===String(event)),view=selected||data;let segments,center,label,note;
 if(mode==='workload'){segments=(selected?selected.stages:data.events).map((e,i)=>({name:e.name,value:e.minutes,text:timeLabel(e.minutes),color:selected?progressColors[i%progressColors.length]:eventCourtColor({id:e.id,title:e.name}),note:selected?e.source:e.stages.some(s=>s.source.startsWith('This event'))?'Event timings + estimates':'Stage estimates'}));center=timeLabel(view.minutes);label='Court-work left';note='Estimated · Includes future stages · '+(selected?'Timings from this event only':'Select an event for stage detail');}
 else if(mode==='courts'){segments=selected?[{name:'Occupied',value:selected.occupied,text:selected.occupied+' courts',color:'#23a9f6'},{name:'Idle allocated',value:selected.idle,text:selected.idle+' courts',color:'#537b9e'}]:data.events.map((e,i)=>({name:e.name,value:Math.max(e.allocated,e.occupied),text:e.occupied+' occupied · '+e.idle+' idle',color:eventCourtColor({id:e.id,title:e.name}),note:e.extra?'Can use '+e.extra+' more courts now':e.idle?'Spare capacity':'No extra playable match now'}));if(!selected)segments.push({name:'Unallocated',value:Math.max(0,data.courts-data.events.reduce((n,e)=>n+Math.max(e.allocated,e.occupied),0)),text:'Free pool',color:'#537b9e'});center=selected?selected.occupied+' / '+Math.max(selected.allocated,selected.occupied):data.occupied+' / '+data.courts;label='Courts occupied';note=selected?(selected.extra?'Can use '+selected.extra+' more courts now':selected.idle?'Idle courts available for this event':'Waiting on players, results or fixtures'):'Court suggestions check players available together; '+data.free+' courts free overall.';}
 else {segments=[['Approved','approved','#38d66b'],['Playing','playing','#23a9f6'],['Awaiting approval','approval','#ffd056'],['Remaining','remaining','#537b9e']].map(([name,key,color])=>({name,value:view[key],text:String(view[key]),color}));center=view.approved+' / '+view.total;label='Approved';note='Includes all configured stages';}
 const sum=segments.reduce((n,e)=>n+e.value,0);let angle=0;const gradient=segments.filter(e=>e.value>0).map(e=>{const start=angle;angle+=e.value/sum*100;return e.color+' '+start+'% '+angle+'%';}).join(',');
 return (fixedEvent?'':'<div data-progress-view-controls class="scs-progress-view-controls"><div class="scs-progress-modes" role="group" aria-label="Progress view">'+['matches','workload','courts'].map(m=>'<button type="button" data-progress-mode="'+m+'" aria-pressed="'+(mode===m)+'">'+m[0].toUpperCase()+m.slice(1)+'</button>').join('')+'</div><label><span class="sr-only">Event</span><select data-progress-event-select aria-label="Progress event"><option value="">All events</option>'+data.events.map(e=>'<option value="'+esc(e.id)+'" '+(selected===e?'selected':'')+'>'+esc(e.name)+'</option>').join('')+'</select></label></div>')+'<div class="scs-progress-donut" role="img" aria-label="'+esc(mode==='matches'?view.approved+' of '+view.total+' matches approved':center+' '+label)+'" style="background:conic-gradient('+(gradient||'#537b9e 0% 100%')+')"><div><strong>'+esc(center)+'</strong><span>'+label+'</span></div></div><p class="scs-progress-detail">'+esc(note)+'</p><div class="scs-progress-legend">'+segments.map(e=>'<span><i style="background:'+e.color+'"></i><span>'+esc(e.name)+' <b>'+esc(e.text)+'</b>'+(e.note?'<small>'+esc(e.note)+'</small>':'')+'</span></span>').join('')+'</div>';
}

function overviewFinal(st,live,selected){
 const matches=st?.matches?.filter(m=>!m.third)||[];
 const final=matches.find(m=>m.final)||matches.at(-1),result=final&&st.results?.[final.id];
 const runner=result?.loser||st?.runnerUp;
 if(!result?.winner||!runner)return null;
 const row=st._scsCloudTournamentId&&live.find(m=>!m.deleted&&m.status==='approved'&&m.tournament_id===st._scsCloudTournamentId&&String(m.match_key)===String(final.id));
 const name=v=>Array.isArray(v)?v.join(' / '):String(v||'');
 const key=v=>name(v).split(' / ').map(x=>x.trim()).sort().join(' / ');
 let scores=['',''];
 for(const score of [row?.data?.score,result.score,st.matchScores?.[final.id],final.scoreboard,selected.find(c=>String(c.matchId)===String(final.id))?.score]){
  if(!Array.isArray(score?.completedSets)||!score.completedSets.length||!Array.isArray(score.names)||![2,4].includes(score.names.length))continue;
  const sides=[key(score.names.slice(0,score.names.length/2)),key(score.names.slice(score.names.length/2))],index=sides.indexOf(key(result.winner));
  const sets=score.completedSets.map(x=>x?.score??[x?.a,x?.b]);
  if(index<0||sides[1-index]!==key(runner)||!sets.every(x=>Array.isArray(x)&&x.length===2&&x.every(n=>/^\d+$/.test(String(n)))))continue;
  scores=[index,1-index].map(i=>sets.map(x=>Number(x[i])).join(' | '));break;
 }
 return [result.winner,runner].map((v,i)=>({name:name(v),score:scores[i]}));
}
function overviewPodium(k){
 return '<div class="scs-overview-podium">'+k.finalists.map(({name,score},i)=>'<div class="scs-ko-final-team scs-ko-final-'+(i?'runner':'winner')+'"><div class="scs-ko-final-detail"><small>'+(i?'🥈 RUNNER-UP':'🏆 CHAMPION')+'</small><strong>'+esc(name)+'</strong></div><div class="scs-ko-final-scores">'+esc(score)+'</div></div>').join('')+'</div>';
}
function spotlight(e,content){
 if(!e.total||e.approved!==e.total||!e.knockouts.length||!e.knockouts.every(k=>k.finalists))return '';
 const colour=eventCourtColor(e);
 const rows=e.knockouts.map(k=>(e.knockouts.length>1?'<h4>'+esc(k.name)+'</h4>':'')+k.finalists.map(({name,score},i)=>
  '<div class="scs-podium-row"><span aria-hidden="true">'+(i?'🥈':'🏆')+'</span><div><small>'+(i?'Runner-up':'Winner')+'</small><b>'+esc(name)+'</b></div><strong>'+esc(score)+'</strong></div>').join('')).join('');
 return '<article class="scs-progress-event scs-spotlight" data-progress-event="'+esc(e.id)+'" style="background:linear-gradient(115deg,#0003,#0008),'+esc(colour)+' !important;color:white!important"><div class="scs-result-title"><b>'+esc(e.name)+'</b><span>✓ Completed</span></div>'+rows+'<details><summary><span>'+e.teams+' teams · '+e.approved+'/'+e.total+' approved</span><b>Details</b></summary>'+content+'</details></article>';
}
// Overview-only disclosures. A generated draw is not a started stage.
function overviewEventCard(e,bar,eventLegend,detail){
 const done=x=>x.total>0&&x.approved===x.total;
 const disclosure=(key,label,summary,body)=>'<details class="scs-overview-disclosure" data-overview-disclosure="'+esc(JSON.stringify([e.id,key]))+'"><summary><strong>'+esc(label)+'</strong><span>'+esc(summary)+'</span></summary><div>'+body+'</div></details>';
 const groupTotal=e.groups.reduce((n,g)=>n+g.total,0),groupApproved=e.groups.reduce((n,g)=>n+g.approved,0);
 const groupBody=e.groups.map(g=>'<div class="scs-progress-group">'+(done(g)?disclosure(g.name,g.name,'Completed · '+g.approved+'/'+g.total,bar(g,g.name,true)):bar(g,g.name,true))+'</div>').join('');
 const groupStage=e.groupStarted&&e.groups.length?'<section class="scs-progress-stage">'+(groupTotal>0&&groupApproved===groupTotal?disclosure('group-completed','Group completed',groupApproved+'/'+groupTotal+' approved',groupBody):'<h4>Group progress</h4>'+groupBody)+'</section>':'';
 const kos=e.knockouts.filter(k=>k.started).map(k=>'<div class="scs-progress-group">'+(done(k)?disclosure('completed-'+k.name,k.name,'Completed · '+k.approved+'/'+k.total,k.finalists?overviewPodium(k):bar(k,'Completed')+detail(k)):'<h5>'+esc(k.name)+'</h5>'+bar(k,k.round||'Knockout matches')+detail(k))+'</div>').join('');
 const content=bar(e,'Event progress')+eventLegend(e)+groupStage+(kos?'<section class="scs-progress-stage is-knockout"><h4>Knockout progress</h4>'+kos+'</section>':'');
 const planned='<div class="scs-progress-line"><span>Total planned matches</span><strong>'+e.total+'</strong></div>'+(e.hasGroup?'<div class="scs-progress-line"><span>Group matches</span><strong>'+groupTotal+'</strong></div>':'')+e.knockouts.map(k=>'<div class="scs-progress-line"><span>'+esc(k.name)+'</span><strong>'+k.total+'</strong></div>').join('');
 const header='<header><h3>'+esc(e.name)+'</h3><span>'+e.teams+' teams</span></header>';
 const body=!e.started&&!done(e)?disclosure('not-started','Event not started','Details',planned):done(e)?disclosure('event-completed','Event completed',e.approved+'/'+e.total+' approved',content):content;
 return spotlight(e,content)||'<article class="scs-progress-event" data-progress-event="'+esc(e.id)+'">'+header+body+'</article>';
}
function progressMarkup(data,title,updated,mode='matches',event='',embedded=false,scope=''){
 const selected=data.events.find(e=>String(e.id)===String(event)),view=selected||data,visibleEvents=selected?[selected]:data.events;
 const courts=selected?Math.max(selected.allocated,selected.occupied):data.courts,free=selected?selected.idle:data.free;
 const bar=(x,label,showPlaying=false)=>{const total=Math.max(0,Number(x.total)||0),approved=Math.min(total,Math.max(0,Number(x.approved)||0)),playing=Math.min(total-approved,Math.max(0,Number(x.playing)||0)),width=n=>total?n/total*100:0;return '<div class="scs-progress-line"><span>'+esc(label)+'</span><strong>'+(showPlaying?approved+' approved · '+playing+' playing / '+total:approved+' / '+total+' approved')+'</strong></div><div class="scs-progress-track scs-progress-stacked" role="progressbar" aria-label="'+esc(label)+'" aria-valuemin="0" aria-valuemax="'+Math.max(1,total)+'" aria-valuenow="'+approved+'" aria-valuetext="'+approved+' approved, '+playing+' playing, '+total+' total"><span class="scs-progress-approved" style="width:'+width(approved)+'%"></span><span class="scs-progress-playing" style="width:'+width(playing)+'%"></span></div>';};
 const eventLegend=x=>'<div class="scs-progress-bar-legend"><span><i class="scs-progress-approved"></i>Approved '+x.approved+'</span><span><i class="scs-progress-playing"></i>Playing '+x.playing+'</span><span><i class="scs-progress-remaining"></i>Remaining '+x.remaining+'</span></div><p class="scs-progress-detail">'+x.approval+' awaiting approval'+(x.planned?' · '+x.planned+' not generated yet':'')+'</p>';
 const detail=x=>'<p class="scs-progress-detail">'+x.playing+' playing · '+x.approval+' awaiting approval · '+x.remaining+' remaining'+(x.planned?' · '+x.planned+' not generated yet':'')+'</p>';
 // V206: Event, Group and Knockout already have separate workspaces.
 // Use the same read-only projection, but show only this page's progress.
 if(embedded&&scope){
  const label=scope==='group'?'Group matches':scope==='knockout'?'Knockout matches':'Event matches';
  const compactBar=(x,name,showPlaying=false)=>{const total=Math.max(0,Number(x.total)||0),approved=Math.min(total,Math.max(0,Number(x.approved)||0)),playing=Math.min(total-approved,Math.max(0,Number(x.playing)||0)),approval=Math.min(total-approved-playing,Math.max(0,Number(x.approval)||0)),width=n=>total?n/total*100:0;return (name?'<div class="scs-progress-line"><span>'+esc(name)+'</span><strong>'+approved+' / '+total+(showPlaying&&playing?' · '+playing+' playing':'')+'</strong></div>':'')+'<div class="scs-progress-track scs-progress-stacked" role="progressbar" aria-label="'+esc(name||label)+'" aria-valuemin="0" aria-valuemax="'+Math.max(1,total)+'" aria-valuenow="'+approved+'" aria-valuetext="'+approved+' approved, '+playing+' playing, '+approval+' awaiting approval, '+total+' total"><span class="scs-progress-approved" style="width:'+width(approved)+'%"></span><span class="scs-progress-playing" style="width:'+width(playing)+'%"></span><span class="scs-progress-awaiting" style="width:'+width(approval)+'%"></span></div>';};
  const legend='<div class="scs-progress-bar-legend scs-page-progress-legend">'+[['approved','Approved','approved'],['playing','Playing','playing'],['approval','Awaiting approval','awaiting'],['remaining','Remaining','remaining']].map(([key,name,cls])=>'<span><i class="scs-progress-'+cls+'"></i>'+name+' <b>'+Number(view[key]||0)+'</b></span>').join('')+'</div>';
  const groups=scope==='group'&&selected?.groups?.length?'<section class="scs-page-progress-groups">'+selected.groups.map(g=>'<div class="scs-page-progress-row">'+compactBar(g,g.name,true)+'</div>').join('')+'</section>':'';
  return '<article class="scs-progress-event scs-page-progress" data-progress-event="'+esc(selected?.id||event)+'">'+compactBar(view,'')+legend+(view.planned?'<p class="scs-progress-detail">'+view.planned+' matches not generated yet</p>':'')+groups+'</article>';
 }
 const segment=[['approved','#38d66b'],['playing','#23a9f6'],['approval','#ffd056'],['remaining','#537b9e']];let angle=0;const stops=segment.map(([k,color])=>{const start=angle;angle+=data.total?data[k]/data.total*100:0;return color+' '+start+'% '+angle+'%';});
 return (embedded?'<section class="scs-progress-summary">'+modeMarkup(data,'matches',event,true)+'</section>':'<header class="scs-progress-heading"><p>'+esc(title)+'</p><small data-progress-updated>'+esc(updated)+'</small></header><section class="scs-progress-summary"><h3>Tournament progress</h3>'+modeMarkup(data,mode,event)+'<div class="scs-progress-metrics"><span><b>'+visibleEvents.length+'</b>Events</span><span><b>'+(mode==='matches'?view.teams:courts)+'</b>'+(mode==='matches'?'Teams':'Courts')+'</span><span><b>'+(mode==='matches'?view.percent+'%':free)+'</b>'+(mode==='matches'?'Approved':'Free')+'</span></div>'+(view.total?'':'<p>Match fixtures have not been generated yet.</p>')+'</section><h3 class="scs-progress-events-title">Events</h3>')+visibleEvents.map(e=>{if(!embedded)return overviewEventCard(e,bar,eventLegend,detail);const content=bar(e,'Event progress')+eventLegend(e)+(embedded&&!e.hasGroup?'':'<section class="scs-progress-stage"><h4>Group progress</h4>'+(e.groups.length?e.groups.map(g=>'<div class="scs-progress-group">'+bar(g,g.name,true)+'</div>').join(''):'<p>'+(e.hasGroup?'Group fixtures not generated yet.':'Not applicable to this event format.')+'</p>')+'</section>')+(embedded&&!e.knockouts.length?'':'<section class="scs-progress-stage is-knockout"><h4>Knockout progress</h4>'+(e.knockouts.length?e.knockouts.map(k=>'<div class="scs-progress-group"><h5>'+esc(k.name)+'</h5>'+(k.generated?bar(k,k.percent===100?'Completed':k.round||'Knockout matches')+detail(k):bar(k,'Planned knockout matches')+'<p>'+esc(k.waiting)+'</p>')+'</div>').join(''):'<p>No knockout stage configured.</p>')+'</section>');return (!embedded&&spotlight(e,content))||'<article class="scs-progress-event" data-progress-event="'+esc(e.id)+'">'+(embedded?'':'<header><h3>'+esc(e.name)+'</h3><span>'+e.teams+' teams</span></header>')+content+'</article>';}).join('')+(visibleEvents.length?'':'<p>No events added yet.</p>');
}


// The overview has delegated handlers. Keep its existing graphics and controls
// mounted, updating only attributes/text or genuinely changed structure.
function patchProgressMarkup(host,html){
 const template=document.createElement('template');template.innerHTML=html;
 const openDetails=new Set(Array.from(host.querySelectorAll('details[data-overview-disclosure][open]'),d=>d.dataset.overviewDisclosure));
 template.content.querySelectorAll('details[data-overview-disclosure]').forEach(d=>{d.open=openDetails.has(d.dataset.overviewDisclosure);});
 function patchChildren(target,source){
  const next=Array.from(source.childNodes);
  for(let i=0;i<next.length;i++){
   const desired=next[i],current=target.childNodes[i];
   if(!current){target.append(desired.cloneNode(true));continue;}
   if(current.nodeType!==desired.nodeType||current.nodeName!==desired.nodeName){current.replaceWith(desired.cloneNode(true));continue;}
   if(current.nodeType!==1){if(current.nodeValue!==desired.nodeValue)current.nodeValue=desired.nodeValue;continue;}
   if(current.tagName==='DETAILS'&&current.open&&target.closest('.scs-spotlight')&&target.dataset.progressEvent===desired.parentElement.dataset.progressEvent)desired.open=true;
   if(current.matches('.scs-spotlight')&&current.dataset.progressEvent!==desired.dataset.progressEvent)current.querySelector('details')?.removeAttribute('open');
   for(const attr of Array.from(current.attributes))if(!desired.hasAttribute(attr.name))current.removeAttribute(attr.name);
   for(const attr of Array.from(desired.attributes))if(current.getAttribute(attr.name)!==attr.value)current.setAttribute(attr.name,attr.value);
   patchChildren(current,desired);
   if(current.tagName==='SELECT'&&current.value!==desired.value)current.value=desired.value;
  }
  while(target.childNodes.length>next.length)target.lastChild.remove();
 }
 patchChildren(host,template.content);
}

// Finance is intentionally device-only. Never attach these values to tournament state.
function financeStorageKey(parent){
 const account=typeof authGetUser==='function'?authGetUser()?.id:null,club=typeof getMyClub==='function'?getMyClub()?.id:null,id=parent?._scsClientTournamentId||parent?.id||parent?._scsCloudTournamentId;
 if(!account||!club||!id)throw Error('Open your tournament as Tournament Manager to configure fees.');
 return 'scs_tournament_finance_v1|'+JSON.stringify([String(account),String(club),String(id)]);
}
function financeEvents(parent){
 const seen=new Set();return (Array.isArray(parent?.events)?parent.events:[]).filter(e=>e?.id!=null&&String(e.id)&&!seen.has(String(e.id))&&seen.add(String(e.id))).map(e=>({...e,id:String(e.id),title:String(e.title||'Event')}));
}
function financeAmount(value){
 const raw=String(value??'').trim();if(raw==='')return null;
 if(!/^\d+$/.test(raw)||!Number.isSafeInteger(Number(raw)))throw Error('Enter a non-negative whole yen amount, or leave the fee blank.');
 return Number(raw);
}
function financeRead(key){
 const raw=localStorage.getItem(key);if(raw===null)return {version:1,fees:{},discount:null};
 const value=JSON.parse(raw);if(value?.version!==1||!value.fees||typeof value.fees!=='object'||Array.isArray(value.fees))throw Error('Saved fee settings could not be read. Nothing has been overwritten.');
 return value;
}
function financeSave(key,eventIds,values,discount){
 const previous=financeRead(key),fees=Object.assign(Object.create(null),previous.fees);
 for(const id of eventIds){if(!values.has(id))throw Error('The event list changed. Reopen Finance and try again.');const amount=financeAmount(values.get(id));if(amount===null)delete fees[id];else fees[id]=amount;}
 const record={version:1,fees,discount:financeAmount(discount),updatedAt:new Date().toISOString()};
 localStorage.setItem(key,JSON.stringify(record));return record;
}
function mountFinanceSettings(panel,config){
 const parent=config.parentState?.(),access=window.SCSTournamentEntry?.forParent?.(parent);
 panel.replaceChildren();
 if(access?.role!=='admin'||access.destination!=='overview')return;
 let key,record;try{key=financeStorageKey(parent);record=financeRead(key);}catch(error){panel.textContent=error.message||'Fee settings unavailable.';return;}
 const events=financeEvents(parent);
 panel.innerHTML='<form class="scs-finance-form"><section class="scs-finance-card"><h3>Event Fees</h3><p>Fee per player (¥) · Enter 0 for free; blank means not configured.</p><div data-finance-fees></div></section><section class="scs-finance-card"><h3>Two-stream discount</h3><label class="scs-finance-row"><span>Discount per player</span><span class="scs-finance-amount">¥ <input data-finance-discount type="number" min="0" step="1" inputmode="numeric" placeholder="0" aria-label="Two-stream discount"></span></label><p>Applied to the second paid event in tournament order, up to its fee.</p></section><button type="submit" class="scs-gt-primary">Save Fee Settings</button><p data-finance-status role="status" aria-live="polite">Local only · Not synced or backed up to the server.</p></form>';
 const form=panel.querySelector('form'),list=panel.querySelector('[data-finance-fees]'),discount=form.querySelector('[data-finance-discount]'),status=form.querySelector('[data-finance-status]');discount.value=record.discount??'';
 const inputs=new Map();
 for(const event of events){
  const row=document.createElement('label');row.className='scs-finance-row';const title=document.createElement('span');title.textContent=event.title;const amount=document.createElement('span');amount.className='scs-finance-amount';const free=document.createElement('small');free.className='scs-finance-free';free.textContent='Free';const input=document.createElement('input');input.type='number';input.min='0';input.step='1';input.inputMode='numeric';input.placeholder='Fee';input.setAttribute('aria-label','Fee per player for '+event.title);input.value=Object.prototype.hasOwnProperty.call(record.fees,event.id)?record.fees[event.id]:'';const updateFree=()=>{free.hidden=input.value.trim()===''||Number(input.value)!==0;};updateFree();input.addEventListener('input',updateFree);amount.append(free,document.createTextNode('¥ '),input);row.append(title,amount);list.append(row);inputs.set(event.id,input);
 }
 if(!events.length)list.textContent='Add an event in Tournament Manager first.';
 form.addEventListener('input',()=>{status.textContent='Unsaved changes.';});
 form.addEventListener('submit',event=>{event.preventDefault();try{
  const latest=config.parentState?.(),currentAccess=window.SCSTournamentEntry?.forParent?.(latest);
  if(currentAccess?.role!=='admin'||currentAccess.destination!=='overview'||financeStorageKey(latest)!==key)throw Error('Tournament access changed. Reopen Finance.');
  const currentIds=financeEvents(latest).map(e=>e.id);
  if(currentIds.length!==inputs.size||!currentIds.every(id=>inputs.has(id)))throw Error('The event list changed. Reopen Finance and try again.');
  financeSave(key,currentIds,new Map([...inputs].map(([id,input])=>[id,input.value])),discount.value);
  status.textContent='Fee settings saved on this device.';
 }catch(error){status.textContent=error.message||'Could not save locally. Try again.';}});
}
// Participant projection uses only saved event entries, never the club or selection pool.
function financeName(value){return String(typeof value==='object'&&value!==null?value.player||value.name||'':value??'').trim();}
function financeNameKey(value){return financeName(value).toLocaleLowerCase();}
function financePlayerId(record){return String(record?.playerId||record?.player_id||'').trim();}
function financeEventParticipants(event,state){
 if(!state||state._scsMainTournament||state._scsGroupKnockoutStage!=null)return [];
 const size=Number(state.playersPerEntry??event.playersPerEntry)===1?1:2,roster=Array.isArray(state.selectedPlayerDetails)?state.selectedPlayerDetails:[],result=[];
 function addTeam(team,details=[],expected=size){
  if(!Array.isArray(team)||team.length!==expected)return;
  const names=team.map(financeName);
  if(names.some(n=>!n||/^(?:Entry\s+\d+|BYE)$/i.test(n))||new Set(names.map(financeNameKey)).size!==expected)return;
  for(let i=0;i<names.length;i++){
   const name=names[i],k=financeNameKey(name),direct=[team[i],...details].filter(p=>typeof p==='object'&&p&&financeNameKey(p)===k&&financePlayerId(p));
   const matches=(direct.length?direct:roster.filter(p=>financeNameKey(p)===k)).filter(p=>financePlayerId(p));
   const ids=[...new Set(matches.map(financePlayerId))],rec=ids.length===1?matches.find(p=>financePlayerId(p)===ids[0]):null;
   result.push({name,playerId:rec?ids[0]:'',gender:rec?.gender||'',identityIssue:ids.length>1?'Conflicting player identities':'Player ID unavailable'});
  }
 }
 if(Array.isArray(state.entries)){
  const fixed=!!(state.knockoutFixturesGenerated||state.live||state.started||Object.keys(state.results||{}).length);
  const activeIds=new Set((state.matches||[]).flatMap(m=>[m.a,m.b]).concat(state.leftByeIds||[],state.rightByeIds||[]).map(String));
  for(const e of state.entries){
   if(!e||e._scsPendingTeam||fixed&&activeIds.size&&!activeIds.has(String(e.id)))continue;
   const raw=String(e.name||'').trim(),parts=raw.replace(/\s*[（(][^（）()]+[）)]\s*$/,'').split(/\s*(?:\/|／|・|･|·|•)\s*/);
   // A registered singles name may legitimately contain parentheses.
   const names=size===1&&roster.concat(e.playerDetails||[]).some(p=>financeNameKey(p)===financeNameKey(raw))?[raw]:parts;
   addTeam(names,Array.isArray(e.playerDetails)?e.playerDetails:[]);
  }
 }else if(Array.isArray(state.teamDrafts)||state.assignments){
  const assigned=Object.values(state.assignments||{}),teams=state.started||!Array.isArray(state.teamDrafts)?assigned:state.teamDrafts;
  for(const team of teams)addTeam(team);
 }else if(Array.isArray(state.encounters)){
  // Club-v-club: only actual selected match pairs, not reserve club rosters.
  for(const encounter of state.encounters)for(const match of encounter.matches||[])for(let side=0;side<2;side++){
   const club=state.clubs?.[side===0?encounter.a:encounter.b];
   addTeam(match.pairs?.[side],club?.selectedPlayerDetails||[],2);
  }
 }
 return result;
}
function financePaymentRead(key){
 const raw=localStorage.getItem(key+'|payments');if(raw===null)return {version:2,records:{}};
 const value=JSON.parse(raw);if(![1,2].includes(value?.version)||!value.records||typeof value.records!=='object'||Array.isArray(value.records))throw Error('Saved payments could not be read. Nothing has been overwritten.');
 const valid=r=>r&&r.paid_at&&Number.isSafeInteger(r.amount)&&r.amount>=0;
 for(const record of Object.values(value.records)){
  if(!valid(record)||record.events&&(!Object.values(record.events).every(valid)||Object.values(record.events).reduce((a,r)=>a+r.amount,0)!==record.amount))throw Error('Saved payment record needs review. Nothing has been overwritten.');
 }
 return value;
}
function financeReceipt(events){
 const receipts=Object.values(events);if(!receipts.length)return null;
 return {paid_at:receipts.map(r=>r.paid_at).sort().pop(),amount:receipts.reduce((a,r)=>a+r.amount,0),events};
}
function financeModel(events,load,fees,payments){
 const players=new Map(),missing=[],migrations=Object.create(null);
 for(const event of events){
  let state;try{state=load(event);}catch(_){missing.push(event.title);continue;}
  if(!state){if(Number(event.teams)>0||Number(event.matches)>0||Number(event.completed)>0||['live','completed'].includes(event.status))missing.push(event.title);continue;}
  for(const item of financeEventParticipants(event,state)){
   const key=item.playerId?'player:'+item.playerId:'unresolved:'+JSON.stringify([event.id,financeNameKey(item.name)]);
   let p=players.get(key);if(!p){p={...item,key,events:new Map()};players.set(key,p);}
   p.events.set(event.id,event);
  }
 }
 let retained=0;
 const rows=[...players.values()].map(p=>{
  const events=[...p.events.values()],amounts=events.map(e=>Object.prototype.hasOwnProperty.call(fees.fees,e.id)?fees.fees[e.id]:null);
  const configured=amounts.every(n=>Number.isSafeInteger(n)&&n>=0),validCount=events.length<=2;
  const discount=configured&&validCount&&amounts.filter(n=>n>0).length===2?Math.min(amounts[1],Math.max(0,Number(fees.discount)||0)):0;
  const subtotal=configured?amounts.reduce((a,b)=>a+b,0):null,due=configured&&validCount&&Number.isSafeInteger(subtotal)?subtotal-discount:null;
  const charges=events.map((e,i)=>Number.isSafeInteger(amounts[i])&&amounts[i]>=0?amounts[i]-(i===1?discount:0):null);
  let record=Object.prototype.hasOwnProperty.call(payments.records,p.key)?payments.records[p.key]:null;
  // V132 stored a single fully-paid total. Allocate it once when the current full fee agrees.
  if(record&&!record.events&&p.playerId&&due!==null&&due>0&&record.amount===due&&!missing.length){
   const allocation=Object.create(null);events.forEach((e,i)=>{if(charges[i]>0)allocation[e.id]={paid_at:record.paid_at,amount:charges[i]};});
   record=migrations[p.key]=financeReceipt(allocation);
  }
  const legacy=record&&!record.events?record:null,receipts=record?.events||{};
  retained+=Object.keys(receipts).filter(id=>!p.events.has(id)).length;
  const eventRows=events.map((e,i)=>{
   const charge=charges[i],saved=Object.prototype.hasOwnProperty.call(receipts,e.id)?receipts[e.id]:null;
   const issue=!p.playerId?p.identityIssue:charge===null?'Fee not configured':legacy&&charge>0?'Previous tournament payment needs review':saved&&saved.amount!==charge?'Fee changed since payment':'';
   const status=issue?'review':charge===0?'free':saved?'paid':'unpaid';
   return {...p,events:[e],eventId:e.id,discount:i===1?discount:0,due:charge,saved,status,issue,canMark:!!p.playerId&&charge!==null&&(charge>0||!!saved)&&!legacy&&!missing.length};
  });
  const active=Object.create(null);for(const e of eventRows)if(e.saved)active[e.eventId]=e.saved;
  const saved=legacy||financeReceipt(active);
  const issue=!p.playerId?p.identityIssue:!validCount?'More than two events':due===null?'Fee not configured':legacy?'Previous tournament payment needs review':eventRows.find(e=>e.issue)?.issue||'';
  const status=issue?'review':due===0?'free':eventRows.every(e=>e.status==='paid'||e.status==='free')?'paid':'unpaid';
  return {...p,events,eventRows,discount,due,saved,status,issue,canMark:!!p.playerId&&due!==null&&(due>0||!!saved)&&validCount&&!missing.length};
 }).sort((a,b)=>a.name.localeCompare(b.name)||a.key.localeCompare(b.key));
 return {rows,missing,migrations,removed:Object.keys(payments.records).filter(k=>!players.has(k)).length,retained};
}
function financeRowsForEvent(model,id){return id?model.rows.flatMap(p=>p.eventRows.filter(e=>e.eventId===id)):model.rows;}
function financeSetPayment(key,p,markPaid){
 const previous=financePaymentRead(key),records=Object.assign(Object.create(null),previous.records);
 if(!p.canMark||markPaid&&(p.due<=0||p.status==='review'))throw Error('Resolve the participant or fee first.');
 const record=records[p.key];
 if(record&&!record.events){
  if(p.eventId||markPaid)throw Error('Review the previous payment in All Events first.');
  delete records[p.key];
 }else{
  const allocations=Object.assign(Object.create(null),record?.events),targets=p.eventId?[p]:p.eventRows;
  for(const e of targets){
   if(markPaid){if(e.due>0&&!allocations[e.eventId])allocations[e.eventId]={paid_at:new Date().toISOString(),amount:e.due};}
   else if(p.status!=='review'||e.status==='review')delete allocations[e.eventId];
  }
  const next=financeReceipt(allocations);if(next)records[p.key]=next;else delete records[p.key];
 }
 localStorage.setItem(key+'|payments',JSON.stringify({version:2,records,updatedAt:new Date().toISOString()}));
}
function financeTotals(rows){
 const counts={paid:0,unpaid:0,free:0,review:0};let payable=0,collected=0,outstanding=0;
 for(const p of rows){counts[p.status]++;if(!p.playerId)continue;const paid=p.saved?.amount||0;collected+=paid;if(p.due!==null){payable+=p.due;outstanding+=p.eventRows&&(!p.saved||p.saved.events)?p.eventRows.reduce((sum,e)=>sum+Math.max(0,(e.due??0)-(e.saved?.amount||0)),0):Math.max(0,p.due-paid);}}
 return {counts,payable,collected,outstanding,total:rows.length};
}
const financeStatuses=[['paid','Paid','#35b99a'],['unpaid','Unpaid','#ed8b68'],['free','Free','#9185c9'],['review','Review','#e5b951']];
const financeYen=n=>'¥'+Number(n).toLocaleString('ja-JP');
function financeDonut(totals){
 const {counts,total}=totals;let angle=0;const stops=financeStatuses.filter(([k])=>counts[k]).map(([k,label,color])=>{const start=angle;angle+=counts[k]/total*100;return color+' '+start+'% '+angle+'%';});
 return '<div class="scs-finance-donut" role="img" aria-label="'+esc(financeStatuses.map(([k,label])=>counts[k]+' '+label).join(', '))+'" style="background:'+(total?'conic-gradient('+stops.join(',')+')':'var(--scs-ui-border,var(--border))')+'"><div><strong>'+total+'</strong><small>Players</small></div></div><div class="scs-finance-legend">'+financeStatuses.filter(([k])=>k!=='review'||counts.review).map(([k,label,color])=>'<span><b style="color:'+color+'">'+counts[k]+'</b>'+label+'</span>').join('')+'</div>';
}
function financePaymentCards(rows){
 return rows.map(p=>{
  const avatar=p.gender&&typeof _mcsGenderIcon==='function'?_mcsGenderIcon({player:{gender:p.gender,name:p.name}}):'<span aria-hidden="true">'+esc(p.name.charAt(0).toUpperCase())+'</span>';
  const cls=p.status==='paid'?'mc-slot-paid-badge':p.status==='unpaid'?'mc-slot-unpaid-badge':'scs-finance-'+p.status;
  const label=financeStatuses.find(([k])=>k===p.status)[1];
  const toggle=p.canMark&&(p.status==='paid'||p.status==='unpaid'||p.status==='review'&&p.saved&&(!p.eventRows||!p.saved.events||p.eventRows.some(e=>e.status==='review'&&e.saved)));
  return '<article class="mc-slot-player-row scs-finance-player-row"><span class="mc-slot-avatar mc-slot-gender-avatar">'+avatar+'</span><div class="mc-slot-player-content"><strong class="mc-slot-player-name">'+esc(p.name)+'</strong><div class="scs-finance-event-badges">'+p.events.map(e=>'<span style="--finance-event-color:'+esc(eventCourtColor(e))+'">'+esc(e.title)+'</span>').join('')+'</div><strong>'+ (p.due===null?'Fee pending':financeYen(p.due))+'</strong>'+(p.discount?'<small>Discount −'+financeYen(p.discount)+'</small>':'')+(p.status==='unpaid'&&p.saved?'<small>Collected '+financeYen(p.saved.amount)+'</small>':'')+(p.issue?'<small class="scs-finance-issue">'+esc(p.issue)+(p.saved?' · Previously paid '+financeYen(p.saved.amount):'')+'</small>':'')+'</div>'+(toggle?'<button type="button" class="vs-payment-toggle '+cls+'" data-finance-player="'+esc(p.key)+'" aria-label="'+esc(label+' · '+p.name)+'" aria-pressed="'+String(p.status==='paid')+'">'+label+'</button>':'<span class="'+cls+'">'+label+'</span>')+'</article>';
 }).join('');
}
function mountFinancePayments(panel,config){
 const parent=config.parentState?.(),access=window.SCSTournamentEntry?.forParent?.(parent);
 panel.replaceChildren();if(access?.role!=='admin'||access.destination!=='overview')return;
 let key;try{key=financeStorageKey(parent);}catch(error){panel.textContent=error.message;return;}
 panel.innerHTML='<label class="scs-finance-filter">Event<select data-finance-event aria-label="Event"></select></label><section class="scs-finance-card" data-finance-chart></section><section class="scs-finance-card" data-finance-event-chart></section><label class="scs-finance-filter">Payment status<select data-finance-filter><option value="all">All</option><option value="paid">Paid</option><option value="unpaid">Unpaid</option><option value="free">Free</option><option value="review">Needs review</option></select></label><input class="scs-finance-search" data-finance-search type="search" placeholder="Search player name" aria-label="Search player name"><p data-finance-payment-status role="status" aria-live="polite"></p><div data-finance-player-list></div><p class="scs-finance-local-note">Saved on this device only.</p>';
 const q=selector=>panel.querySelector(selector),eventSelect=q('[data-finance-event]'),filter=q('[data-finance-filter]'),search=q('[data-finance-search]'),status=q('[data-finance-payment-status]'),list=q('[data-finance-player-list]'),charts=q('[data-finance-event-chart]');
 let current=null,events=[];
 const checkAccess=()=>{const latest=config.parentState?.(),role=window.SCSTournamentEntry?.forParent?.(latest);if(role?.role!=='admin'||role.destination!=='overview'||financeStorageKey(latest)!==key)throw Error('Tournament access changed. Reopen Finance.');return latest;};
 function reload(){
  const latest=checkAccess();events=financeEvents(latest);
  const selected=eventSelect.value;eventSelect.innerHTML='<option value="">All Events</option>'+events.map(e=>'<option value="'+esc(e.id)+'">'+esc(e.title)+'</option>').join('');eventSelect.value=events.some(e=>e.id===selected)?selected:'';
  const paymentData=financePaymentRead(key);
  current=financeModel(events,e=>config.loadEventState(e),financeRead(key),paymentData);
  if(Object.keys(current.migrations).length)localStorage.setItem(key+'|payments',JSON.stringify({version:2,records:{...paymentData.records,...current.migrations},updatedAt:new Date().toISOString()}));
 }
 function paint(){
  const selected=eventSelect.value,rows=financeRowsForEvent(current,selected),totals=financeTotals(rows);
  q('[data-finance-chart]').innerHTML='<h3>Payment Overview</h3>'+financeDonut(totals)+'<div class="scs-finance-total"><span>Total payable</span><strong>'+financeYen(totals.payable)+'</strong></div><div class="scs-finance-total"><span>Collected</span><strong>'+financeYen(totals.collected)+'</strong></div><div class="scs-finance-total"><span>Outstanding</span><strong>'+financeYen(totals.outstanding)+'</strong></div>'+(totals.counts.review?'<p>Review unresolved identities and fees. Their unverified amounts are excluded from payable totals.</p>':'');
  charts.hidden=!!selected;charts.innerHTML=selected?'':'<h3>Event-wise Payments</h3>'+events.map(e=>{
   const t=financeTotals(financeRowsForEvent(current,e.id));
   return '<button class="scs-finance-event-progress" type="button" data-finance-event-link="'+esc(e.id)+'"><span><strong>'+esc(e.title)+'</strong><small>'+t.counts.paid+' paid · '+t.counts.unpaid+' unpaid · '+t.counts.free+' free'+(t.counts.review?' · '+t.counts.review+' review':'')+'</small></span><span class="scs-finance-progress-track">'+financeStatuses.map(([k,label,color])=>'<i style="background:'+color+';width:'+(t.total?t.counts[k]/t.total*100:0)+'%"></i>').join('')+'</span></button>';
  }).join('');
  const text=search.value.trim().toLocaleLowerCase(),filtered=rows.filter(p=>(filter.value==='all'||filter.value===p.status)&&(!text||p.name.toLocaleLowerCase().includes(text)));
  list.innerHTML='<p class="scs-finance-count">'+filtered.length+' player'+(filtered.length===1?'':'s')+'</p>'+financePaymentCards(filtered)+(filtered.length?'':'<p>No matching participants.</p>');
 }
 function render(){try{reload();paint();status.textContent=(current.missing.length?'Local participants unavailable for '+current.missing.join(', ')+'. Payment edits paused. ':'')+(!eventSelect.value&&(current.removed||current.retained)?'Payments for removed participants or events retained locally.':'');}catch(error){current=null;status.textContent=error.message||'Could not load payments.';list.replaceChildren();q('[data-finance-chart]').replaceChildren();charts.replaceChildren();}}
 eventSelect.onchange=()=>render();filter.onchange=search.oninput=()=>{if(current)paint();};
 charts.onclick=e=>{const b=e.target.closest('[data-finance-event-link]');if(b&&current){eventSelect.value=b.dataset.financeEventLink;render();}};
 list.onclick=e=>{const button=e.target.closest('[data-finance-player]');if(!button||!current)return;const selected=eventSelect.value,previous=financeRowsForEvent(current,selected).find(p=>p.key===button.dataset.financePlayer);if(!previous)return;try{
  reload();const p=financeRowsForEvent(current,selected).find(row=>row.key===previous.key);if(!p||!p.canMark||p.due!==previous.due||p.status!==previous.status||JSON.stringify(p.saved)!==JSON.stringify(previous.saved)||JSON.stringify(p.events.map(e=>e.id))!==JSON.stringify(previous.events.map(e=>e.id)))throw Error('Participant or payment changed. Check the updated list.');
  if(p.status==='review'&&p.saved){if(!confirm('Clear the payment needing review only if it has been reversed or refunded. Continue?'))return;financeSetPayment(key,p,false);}
  else financeSetPayment(key,p,p.status!=='paid');
  render();status.textContent='Payment saved locally.'+(status.textContent?' '+status.textContent:'');
 }catch(error){render();status.textContent=error.message||'Could not save payment.';}};
 render();return render;
}
function mountFinanceHome(panel,config){
 panel.replaceChildren();const settings=document.createElement('section'),payments=document.createElement('section'),nav=document.createElement('div');
 settings.className=payments.className='scs-finance-subpage';payments.hidden=true;
 nav.className='scs-finance-nav';nav.setAttribute('role','group');nav.setAttribute('aria-label','Finance');
 nav.innerHTML='<button type="button" aria-pressed="true">Fee Settings</button><button type="button" aria-pressed="false">Player Payments</button>';
 panel.append(nav,settings,payments);mountFinanceSettings(settings,config);
 if(!settings.querySelector('form')){nav.hidden=true;return;}
 const [feeTab,payTab]=nav.querySelectorAll('button');let refreshPayments=null;
 function select(showPayments){
  settings.hidden=showPayments;payments.hidden=!showPayments;
  feeTab.setAttribute('aria-pressed',String(!showPayments));payTab.setAttribute('aria-pressed',String(showPayments));
  if(showPayments){if(refreshPayments)refreshPayments();else refreshPayments=mountFinancePayments(payments,config);}
 }
 feeTab.onclick=()=>select(false);payTab.onclick=()=>select(true);
 panel._scsFinanceRefresh=()=>{if(!payments.hidden)refreshPayments?.();};
}

function mount(root,options){const config=options.courtDashboard;if(!config)return;const selectedAccess=window.SCSTournamentEntry?.forParent?.(config.parentState?.());const preparation=selectedAccess?.destination==='overview',readOverview=selectedAccess?.destination==='landing',financeAllowed=preparation&&selectedAccess?.role==='admin'&&!options.viewOnly;const home=root.querySelector('.scs-team-event-home');if(!home||root.querySelector('[data-tournament-home-tabs]'))return;
 root._scsCourtDashboard?.dispose();
 home.querySelector(':scope > h1')?.remove();
 home.querySelector(':scope > .scs-team-event-summary')?.remove();
 const key=[typeof authGetUser==='function'?authGetUser()?.id:'',typeof getMyClub==='function'?getMyClub()?.id:'',root.id,config.id||options.title].join('|'),id='scs-courts-'+(++serial);const events=options.events||[];
 const tabs=document.createElement('div');tabs.dataset.tournamentHomeTabs='';tabs.className='scs-tournament-home-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Tournament dashboard');
 const eventPanel=document.createElement('section'),courtPanel=document.createElement('section'),assignPanel=document.createElement('section');eventPanel.id=id+'-events';courtPanel.id=id+'-courts';assignPanel.id=id+'-assign';assignPanel.className='scs-compact-assignment-page';for(const panel of [eventPanel,courtPanel,assignPanel])panel.setAttribute('role','tabpanel');
 // Leave the tournament name and summary above the tabs, keeping every existing action node/handler.
 for(const node of Array.from(home.children))if(!node.matches('h1,.scs-team-event-summary'))eventPanel.append(node);
 tabs.innerHTML='<button type="button" role="tab" id="'+id+'-events-tab" aria-controls="'+eventPanel.id+'">Events</button><button type="button" role="tab" id="'+id+'-courts-tab" aria-controls="'+courtPanel.id+'">Settings</button><button type="button" role="tab" id="'+id+'-assign-tab" aria-controls="'+assignPanel.id+'">Assign matches</button>';
 eventPanel.setAttribute('aria-labelledby',id+'-events-tab');courtPanel.setAttribute('aria-labelledby',id+'-courts-tab');assignPanel.setAttribute('aria-labelledby',id+'-assign-tab');
 courtPanel.innerHTML='<div class="scs-tournament-courts-heading"><h2>Tournament settings</h2><button type="button" data-courts-refresh aria-label="Refresh tournament courts">↻ Refresh</button></div>'+(!options.viewOnly&&config.storeCourtCount?'<div class="scs-tournament-court-settings"><label>Total courts<input type="number" min="1" max="64" step="1" inputmode="numeric" data-tournament-court-count></label><button type="button" data-save-tournament-courts>Save courts</button></div>':'')+'<p role="status" data-courts-status></p><div data-courts-body></div><section data-password-settings></section>';
 assignPanel.innerHTML='<div class="scs-tournament-courts-heading"><h2>Matches</h2><button type="button" data-assign-refresh aria-label="Refresh tournament matches">↻ Refresh</button></div><p>Choose a match from any event. Only courts allocated to that event can be used.</p><label class="scs-tournament-assignment-filter">Event<select data-assignment-event><option value="">All events</option>'+events.map(e=>'<option value="'+esc(e.id)+'">'+esc(e.title||'Event')+'</option>').join('')+'</select></label><p role="status" data-assign-status></p><div data-assign-body></div>';
 const autoKey=autoOwner()+'|'+(config.parentState?.()?._scsCloudTournamentId||config.id);let auto=automaticAssignments.get(autoKey);if(!auto){auto={owner:autoOwner(),parentId:config.parentState?.()?._scsCloudTournamentId,enabled:false,busy:false,status:'Open app only · Checks every 5 minutes or on Refresh.'};automaticAssignments.set(autoKey,auto);}
 const control=document.createElement('section');control.dataset.masterAssignmentControls='';control.className='scs-master-assignment-control';control.innerHTML='<div><strong>Master assignment</strong><p data-master-mode-info></p></div><button type="button" role="switch" aria-label="Master assignment" aria-checked="false" data-master-assignment-toggle>OFF</button><p role="status" data-master-save-status></p>';const assignmentSettings=document.createElement('details');assignmentSettings.className='scs-assignment-settings';assignmentSettings.open=assignmentSettingsOpen.get(key)!==false;const assignmentHeading=document.createElement('summary');assignmentHeading.innerHTML='Assignment Settings<span aria-hidden="true" class="scs-assignment-settings-chevron">⌃</span>';const assignmentSettingsBody=document.createElement('div');assignmentSettingsBody.className='scs-assignment-settings-body';assignmentSettingsBody.append(control);assignmentSettings.append(assignmentHeading,assignmentSettingsBody);assignmentSettings.ontoggle=()=>assignmentSettingsOpen.set(key,assignmentSettings.open);assignPanel.prepend(assignmentSettings);if(preparation){auto.enabled=false;auto.starting=false;auto.startSequence=(auto.startSequence||0)+1;}const autoControl=document.createElement('div');autoControl.className='scs-iassign-control';autoControl.innerHTML='<div><strong>iAssign</strong><p>Auto-assign ready matches.</p></div><button type="button" role="switch" aria-label="iAssign" aria-checked="false" data-iassign-toggle>OFF</button><p role="status" data-iassign-status></p>';control.append(autoControl);let controlSave=assignmentControlSaves.get(key);if(!controlSave){controlSave={saving:false,desired:null,message:''};assignmentControlSaves.set(key,controlSave);}
 function drawControl(){const policy=window.SCSEventEditor?.assignmentInfo?.(config.parentState?.())||{supported:false},button=control.querySelector('button'),on=controlSave.saving?controlSave.desired:policy.mode==='master';button.setAttribute('aria-checked',String(on));button.textContent=preparation?'Release to Event Managers':on?'ON':'OFF';if(preparation){control.hidden=!on;control.style.setProperty('display',on?'':'none',on?'':'important');button.setAttribute('aria-label','Release existing master assignment');}button.setAttribute('aria-busy',String(controlSave.saving));button.disabled=controlSave.saving||options.viewOnly||!policy.supported||!!policy.unknown||preparation&&!on;control.querySelector('[data-master-mode-info]').textContent=!policy.supported?'Worker and SQL update required to use assignment control.':policy.unknown?'Checking assignment control…':on?'Tournament-level assignment.':'Events control assignment.';const autoButton=autoControl.querySelector('button');autoButton.disabled=options.viewOnly||controlSave.saving||!policy.autoSupported||!on||!!policy.unknown;control.querySelector('[data-master-save-status]').textContent=controlSave.message;autoButton.setAttribute('aria-busy',String(!!auto.starting));autoButton.setAttribute('aria-checked',String(!!auto.starting||auto.enabled));autoButton.textContent=auto.starting||auto.enabled?'ON':'OFF';const autoStatus=autoControl.querySelector('[data-iassign-status]');autoStatus.textContent=auto.status+(/5 minutes|Five-minute/i.test(auto.status)?'':' · Checks every 5 minutes or on Refresh.')+(auto.assigned?' · '+auto.assigned+' assigned.':'');}
 control.querySelector('button').onclick=async()=>{if(controlSave.saving||preparation&&SCSEventEditor.assignmentInfo(config.parentState()).mode!=='master')return;controlSave.desired=SCSEventEditor.assignmentInfo(config.parentState()).mode!=='master';controlSave.saving=true;controlSave.message='Saving…';if(!controlSave.desired){auto.enabled=false;auto.starting=false;auto.startSequence=(auto.startSequence||0)+1;auto.status='iAssign OFF.';}drawControl();try{await SCSEventEditor.setMasterAssignment(config.parentState(),controlSave.desired,config.format);controlSave.message='Assignment control saved on server.';}catch(e){controlSave.message='Couldn’t save assignment control. '+e.message;}finally{controlSave.saving=false;controlSave.desired=null;window.dispatchEvent(new CustomEvent('scs-iassign-status'));}};
 autoControl.querySelector('button').onclick=async()=>{if(auto.enabled||auto.starting){auto.startSequence=(auto.startSequence||0)+1;auto.starting=false;auto.enabled=false;autoMessage(auto,'iAssign OFF. An already-sent assignment may finish.');drawControl();return;}const sequence=auto.startSequence=(auto.startSequence||0)+1;auto.starting=true;autoMessage(auto,'Enabling iAssign…');drawControl();try{await SCSEventEditor.authorizeAutomaticAssignments(config.parentState());if(sequence!==auto.startSequence)return;for(const other of automaticAssignments.values())if(other!==auto)other.enabled=false;auto.starting=false;auto.enabled=true;auto.status='Checking ready matches…';auto.blockedUntil?.clear();drawControl();scheduleAutomatic(auto);}catch(e){if(sequence===auto.startSequence){auto.starting=false;autoMessage(auto,e.message);drawControl();}}finally{if(sequence===auto.startSequence){auto.starting=false;drawControl();}}};window.addEventListener('scs-iassign-status',drawControl);window.addEventListener('scs-assignment-control',drawControl);drawControl();
 const landing=document.createElement('div');landing.className='scs-rev1-landing';landing.innerHTML='<div class="scs-manager-card scs-manager-tournament"><div data-rev1-open="overview" aria-label="Tournament Manager"><small class="scs-manager-eyebrow">Tournament Manager</small><div data-manager-tournament-data></div></div></div>';
 const back=document.createElement('button');back.className='scs-rev1-back';back.type='button';back.textContent='‹ Overview';back.onclick=()=>activate('landing');
 const overview=document.createElement('section');overview.className='scs-rev1-overview';overview.innerHTML='';let progressUpdated='Showing available data · Checking server…',lastProgressMarkup='',progressMode=dashboardViews.get(key)?.mode||'matches',progressEvent=dashboardViews.get(key)?.event||'';let navigationRevision=0;
 overview.addEventListener('click',e=>{const button=e.target.closest('[data-progress-mode]');if(button){progressMode=button.dataset.progressMode;dashboardViews.set(key,{mode:progressMode,event:progressEvent});draw();overview.querySelector('[data-progress-mode="'+progressMode+'"]')?.focus({preventScroll:true});}});overview.addEventListener('change',e=>{if(e.target.matches('[data-progress-event-select]')){progressEvent=e.target.value;dashboardViews.set(key,{mode:progressMode,event:progressEvent});draw();}});
 const complete=eventPanel.querySelector('.scs-ko-main-complete');
 tabs.innerHTML='<button type="button" role="tab">Overview</button><button type="button" role="tab">Settings</button><button type="button" role="tab">Assign matches</button>';
 const financePanel=document.createElement('section');financePanel.id=id+'-finance';financePanel.className='scs-finance-panel';financePanel.hidden=true;financePanel.setAttribute('role','tabpanel');financePanel.setAttribute('aria-labelledby',id+'-finance-tab');
 const tabViews=preparation?(financeAllowed?['overview','courts','finance']:['overview','courts']):['overview','courts','assign'];
 home.append(back,tabs,overview,landing,eventPanel,courtPanel,assignPanel,financePanel);if(preparation){tabs.lastElementChild.remove();tabs.firstElementChild.textContent='Events';if(financeAllowed){const button=document.createElement('button');button.type='button';button.setAttribute('role','tab');button.textContent='Finance';tabs.append(button);}tabs.style.gridTemplateColumns='repeat('+tabViews.length+',minmax(0,1fr))';}
 const assignmentCourts=document.createElement('section');assignmentCourts.className='scs-event-court-overview';assignPanel.querySelector('[data-assign-body]').before(assignmentCourts);
 const statusLabel=document.createElement('label');statusLabel.className='scs-tournament-assignment-filter';statusLabel.innerHTML='Status<select data-match-status-filter><option value="all">All statuses</option><option value="ready">Ready</option><option value="waiting">Not ready</option><option value="playing">In progress</option><option value="approval">Under approval</option><option value="finished">Finished</option></select>';assignPanel.querySelector('[data-assignment-event]').closest('label').after(statusLabel);const matchStatusFilter=statusLabel.querySelector('select');matchStatusFilter.value=assignmentStatusFilters.get(key)||'all';matchStatusFilter.onchange=()=>{assignmentStatusFilters.set(key,matchStatusFilter.value);draw();};const body=courtPanel.querySelector('[data-courts-body]'),status=courtPanel.querySelector('[data-courts-status]'),refreshButton=courtPanel.querySelector('[data-courts-refresh]');let alive=true,busy=false,refreshFlight=null,saving=false,pendingCount=false,serverStates=[],sessions=[];const countInput=courtPanel.querySelector('[data-tournament-court-count]'),saveCountButton=courtPanel.querySelector('[data-save-tournament-courts]');
 courtPanel.querySelector('.scs-tournament-courts-heading')?.remove();
 const assignBody=assignPanel.querySelector('[data-assign-body]'),assignStatus=assignPanel.querySelector('[data-assign-status]'),filter=assignPanel.querySelector('[data-assignment-event]'),assignRefresh=assignPanel.querySelector('[data-assign-refresh]');let opening=false;assignRefresh.remove();filter.value=assignmentFilters.get(key)||'';filter.onchange=()=>{assignmentFilters.set(key,filter.value);draw();};
 const local=()=>{const rows=events.map(event=>{try{return {event,state:config.loadEventState(event)}}catch(_){return {event,state:null}}});for(const event of events)for(const stage of [0,1]){try{const state=JSON.parse(localStorage.getItem('scs_group_knockout_'+event.id+'_'+stage)||'null');if(state)rows.push({event,state});}catch(_){}}return rows;};
 function combined(){
  const rows=local(),stage=s=>s?._scsGroupKnockoutStage!=null?'knockout-'+s._scsGroupKnockoutStage:s?.assignments?'group':Array.isArray(s?.encounters)?'team':'knockout';
  const merge=remote=>{const index=rows.findIndex(x=>String(x.event.id)===String(remote.event.id)&&(!x.state||stage(x.state)===stage(remote.state)));if(index>=0)rows[index]=remote;else rows.push(remote);};
  for(const remote of serverStates)merge(remote);
  for(const session of sessions)for(const round of session.rounds_data||[]){const s=round.tournament,event=sameEvent(s,events,config.aliases||[]);if(s&&event&&!s.assignments&&!s.encounters&&!rows.some(x=>x.event.id===event.id&&stage(x.state)===stage(s)))merge({event,state:s});}
  try{const club=typeof getMyClub==='function'?getMyClub():null,box=JSON.parse(localStorage.getItem('scs_tournament_sync_outbox_v406')||'{}');for(const [id,item] of Object.entries(box)){if(!club?.id||!id.startsWith(club.id+':'))continue;const event=sameEvent(item.state,events,config.aliases||[]);if(event&&!item.state?._scsMainTournament)merge({event,state:item.state});}}catch(_){}
  const live=window.SCSLiveMatches?.values?.()||[];return window.SCSLiveMatches?.overlay?rows.map(({event,state})=>({event,state:state?SCSLiveMatches.overlay('tournaments',{id:state._scsCloudTournamentId,format:state.assignments?'group':state.encounters?'team':'knockout',state},live).state:null})):rows;
 }

 const scheduleCard=options.viewOnly?null:mountPlayerLink(courtPanel,config,async()=>{
  if(!navigator.onLine)throw Error('Connect to publish a player schedule.');
  await refresh(true);
  if(!alive||!progressUpdated.startsWith('Server checked'))throw Error('Could not verify the latest scores. Refresh and retry.');
  return playerScheduleSnapshot(config.parentState(),combined(),sessions);
 });
 auto.provider=()=>({parent:config.parentState(),options:{...config,events,courtAllocations:config.parentState()?.courtAllocations},rows:combined(),sessions});
 let lastCourtMarkup='',lastAssignmentMarkup='';
 function draw(){// Native scrolling owns the manager and overview; do not restore scrollTop over momentum.
  if(['overview','landing'].includes(root.dataset.rev1HomeView))return drawContent();
  return window.ScsApi?.events?.preserveViewport?ScsApi.events.preserveViewport(root,drawContent):drawContent();}
 function drawContent(){if(root.dataset.rev1HomeView==='finance'){financePanel._scsFinanceRefresh?.();return;}const opts={...config,courtAllocations:config.parentState?.()?.courtAllocations,events},rows=combined();
 // Render only the active dashboard. Hidden court/assignment DOM is prepared on tab entry.
 const view=root.dataset.rev1HomeView;
 if(view==='overview'||view==='landing'){
  const live=window.SCSLiveMatches?.values?.()||[];const homeData=view==='landing'&&progressMode==='matches'?progressModel(opts,rows,sessions,live):workloadModel(opts,rows,sessions,live);
  if(view==='overview'){managerHome(root,landing,homeData,config.parentState?.()?.title||options.title||'Tournament',events,config.loadEventState,eventPanel);return;}
  const progress=progressMarkup(homeData,config.parentState?.()?.title||options.title||'Tournament','',progressMode,progressEvent);
  if(progress!==lastProgressMarkup){lastProgressMarkup=progress;patchProgressMarkup(overview,progress);}
  const updated=overview.querySelector('[data-progress-updated]');if(updated&&updated.textContent!==progressUpdated)updated.textContent=progressUpdated;return;
 }
 const approvalScope=[config.parentState?.()?._scsCloudTournamentId,config.parentState?.()?.id];const current=model(opts,rows,sessions),assignments=assignmentModel(opts,rows,sessions),list=matchList(opts,rows,sessions,assignments.items);const courtSummary='<h3>Courts · '+current.total+'</h3><div class="scs-compact-court-list">'+Array.from({length:current.total},(_,i)=>{const n=i+1,m=(current.byCourt.get(n)||[])[0],card=list.find(x=>Number(x.court)===n&&x.assigned),state=!m?'free':m.ready?'approval':m.playing?'playing':'assigned';const owner=card?.event||events.find(e=>String(e.title)===String(m?.event))||events.find(e=>(opts.courtAllocations?.[e.id]||[]).map(Number).includes(n));return '<button type="button" class="scs-compact-court scs-event-colored-court" style="--court-event-color:'+eventCourtColor(owner)+'" data-court-event="'+esc(owner?.id||'')+'" data-court-number="'+n+'" data-scs-approval-scope="'+esc(SCSSharedMatchCenter.approvalScope(approvalScope))+'" data-scs-approval-court="'+n+'" data-court-state="'+state+'" aria-label="Court '+n+' · '+esc(m?m.status:'Free')+' · View details"><span class="scs-compact-court-title"><strong>Court '+n+'</strong><span class="scs-compact-badge">'+(!m?'Free':m.ready?'Approval':m.playing?'In progress':'Ready')+'</span></span><span class="scs-compact-match-copy"><strong>'+esc(card?matchTitle(card):m?m.event+' · '+m.match:owner?'Allocated to '+owner.title:'No match assigned')+'</strong>'+(m?'<small>'+esc((m.pairs?.[0]||[]).join(' / ')+' vs '+(m.pairs?.[1]||[]).join(' / '))+'</small>':'')+'</span></button>' ;}).join('')+'</div>';if(assignmentCourts._scsMarkup!==courtSummary){assignmentCourts._scsMarkup=courtSummary;assignmentCourts.innerHTML=courtSummary;}
 const courtHtml=body.isConnected?markup(current,approvalScope):'';if(body.isConnected&&courtHtml!==lastCourtMarkup){lastCourtMarkup=courtHtml;body.innerHTML=courtHtml;}const homeData=workloadModel(opts,rows,sessions,window.SCSLiveMatches?.values?.()||[]);updateFinish(homeData);const cards=list;const assignmentHtml=assignmentMarkup(cards,events,filter.value,options.viewOnly,matchStatusFilter.value);if(assignmentHtml!==lastAssignmentMarkup){lastAssignmentMarkup=assignmentHtml;assignBody.innerHTML=assignmentHtml;}
 if(window.SCSTournamentPlayerLevel){
  assignBody.querySelectorAll('[data-assignment-key]').forEach(article=>{const item=assignments.items.find(m=>m.key===article.dataset.assignmentKey);SCSTournamentPlayerLevel.setRoster(article,(item?.details||[]).map(d=>({...d,player:d.player||d.name})));SCSTournamentPlayerLevel.hydrate(article);});
  body.querySelectorAll('[data-tournament-court]').forEach(section=>{const matches=current.byCourt.get(Number(section.dataset.tournamentCourt))||[];section.querySelectorAll('.scs-tm-court-card').forEach((card,i)=>{SCSTournamentPlayerLevel.setRoster(card,(matches[i]?.details||[]).map(d=>({...d,player:d.player||d.name})));SCSTournamentPlayerLevel.hydrate(card);});});
 }
 syncAllocationEditors();
 const settingsCourtSummary=courtPanel.querySelector('[data-setting-kind="courts"] summary small');if(settingsCourtSummary)settingsCourtSummary.textContent=current.total+' courts · '+events.length+' events';
 if(countInput&&!countInput.dataset.dirty)countInput.value=current.total||1;}
 let loadedOnce=dashboardReadTimes.has(key),lastRefreshAt=dashboardReadTimes.get(key)?.time||0;if(loadedOnce){status.textContent=dashboardReadTimes.get(key).status||'';assignStatus.textContent=status.textContent;}
 function refresh(showLoading=false){if(refreshFlight)return refreshFlight;const flight=performRefresh(showLoading);refreshFlight=flight;return flight.finally(()=>{if(refreshFlight===flight)refreshFlight=null;});}
 async function performRefresh(showLoading=false){if(!alive||busy||(courtPanel.hidden&&assignPanel.hidden&&overview.hidden&&landing.hidden))return;const club=typeof getMyClub==='function'?getMyClub():null;if(!club?.id||typeof sbGet!=='function'){draw();status.textContent='Showing saved data on this device.';assignStatus.textContent=status.textContent;return;}busy=true;if(auto.blockedUntil)auto.blockedUntil.clear();const endPageLoading=!loadedOnce&&!combined().length?window.ScsApi?.loading?.begin(root):null,endNotice=showLoading?window.ScsApi?.loading?.indicator?.('Loading Tournament Manager…'):null,endLoading=()=>{endPageLoading?.();endNotice?.();};refreshButton.disabled=true;assignRefresh.disabled=true;status.textContent='Refreshing courts…';assignStatus.textContent='Refreshing matches…';const scope=club.id;try{let liveChecked=true;try{await window.SCSLiveMatches?.refresh?.(true);}catch(_){liveChecked=false;}const results=await Promise.allSettled([sbGet('tournaments','club_id=eq.'+encodeURIComponent(scope)+'&status=in.(draft,live,completed)&select=id,format,state,updated_at'),sbGet('sessions','club_id=eq.'+encodeURIComponent(scope)+'&status=in.(live,completed)&started_by=eq.__SCS_TOURNAMENT_COURT_CENTER__&order=updated_at.desc&select=id,status,club_id,started_by,rounds_data,updated_at')]);if(!alive||getMyClub()?.id!==scope)return;
 const snapshots=local();if(results[0].status==='fulfilled'){const next=[];for(const row of results[0].value||[]){const s=row.state;if(!s)continue;if(s._scsMainTournament){const ours=[config.id,...(config.aliases||[])].filter(Boolean).some(id=>[row.id,s.id,s._scsClientTournamentId].includes(id));const n=positive(s.courtCount||s.numCourts);if(ours&&n&&!saving&&(!pendingCount||n===config.courtCount)){pendingCount=false;config.courtCount=n;const parent=config.parentState?.();if(parent&&s.courtAllocations)parent.courtAllocations=s.courtAllocations;if(parent)parent.eventDurationEstimates=s.eventDurationEstimates||{};for(const input of courtPanel.querySelectorAll('[data-duration-event]')){const value=durationSetting(s.eventDurationEstimates?.[input.dataset.durationEvent]||{},input.dataset.durationStage==='knockout'?'ko':'group',Number(input.dataset.durationSets))??(Number(input.dataset.durationSets)===1?15:30);if(!input.dataset.dirty||Number(input.value)===Number(value)){input.value=String(value);delete input.dataset.dirty;}}config.storeCourtCount?.(n,true);}continue;}s._scsCloudTournamentId=row.id;const event=events.find(e=>snapshots.some(x=>x.event.id===e.id&&x.state?._scsCloudTournamentId===row.id))||sameEvent(s,events,config.aliases||[]);if(event)next.push({event,state:s});}serverStates=next;}
 if(results[1].status==='fulfilled')sessions=results[1].value||[];
 progressUpdated=!liveChecked||results.some(r=>r.status==='rejected')?'Server check incomplete · Showing available data':'Server checked '+new Date().toLocaleTimeString();status.textContent=results.some(r=>r.status==='rejected')?'Some court data could not be refreshed. Showing available saved data.':'Last checked '+new Date().toLocaleTimeString();draw();
 }catch(error){progressUpdated='Server unavailable · Showing available data';draw();status.textContent='Could not refresh courts. Showing saved data.';}finally{loadedOnce=true;lastRefreshAt=Date.now();dashboardReadTimes.set(key,{time:lastRefreshAt,status:status.textContent});endLoading?.();busy=false;if(alive){refreshButton.disabled=false;assignRefresh.disabled=false;assignStatus.textContent=status.textContent;}scheduleAutomatic(auto);}}
 async function activate(which,initial=false,restoring=false){const revision=++navigationRevision;if(readOverview)which='landing';else if(preparation&&which==='assign')which='overview';if(which==='finance'&&(!financeAllowed||window.SCSTournamentEntry?.forParent?.(config.parentState?.())?.role!=='admin'))which='overview';if(which!=='finance'&&which!=='landing'&&which!=='events'&&(await window.SCSEventEditor?.enterOverview?.(config.parentState?.()))===false)which='landing';if(!alive||revision!==navigationRevision)return;if(which==='events')which='landing';if(!['landing','events',...tabViews].includes(which))which='landing';if(!initial)openTabs.set(key,which);landing.hidden=which!=='overview';back.hidden=which==='landing';tabs.hidden=!tabViews.includes(which);overview.hidden=which!=='landing';eventPanel.hidden=which!=='overview';courtPanel.hidden=which!=='courts';assignPanel.hidden=which!=='assign';financePanel.hidden=which!=='finance';root.dataset.rev1HomeView=which;if(which==='finance'){if(!financePanel.firstChild)mountFinanceHome(financePanel,config);else financePanel._scsFinanceRefresh?.();}if(which==='courts')drive?._scsCheckStatus?.();const scrollPane=root.querySelector('[data-scs-workspace-content]');if(scrollPane&&!initial&&!restoring)scrollPane.scrollTop=0;
  for(const node of [landing,back,tabs,overview,eventPanel,courtPanel,assignPanel,financePanel]){if(node.hidden)node.style.setProperty('display','none','important');else node.style.removeProperty('display');}
  root.querySelectorAll('nav.scs-tm-bottom-nav,nav.scs-tmgr-bottom-nav').forEach(nav=>{if(which==='landing')nav.style.removeProperty('display');else nav.style.setProperty('display','none','important');});
  Array.from(tabs.children).forEach((button,i)=>{const active=which===tabViews[i];button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;button.setAttribute('aria-controls',({overview:id+'-manager-overview',courts:courtPanel.id,assign:assignPanel.id,finance:financePanel.id})[tabViews[i]]);});overview.id=id+'-overview';landing.id=id+'-manager-overview';eventPanel.removeAttribute('role');eventPanel.removeAttribute('aria-labelledby');Array.from(tabs.children).forEach((button,i)=>button.id=id+'-'+tabViews[i]+'-tab');overview.removeAttribute('role');overview.removeAttribute('aria-labelledby');landing.setAttribute('role','tabpanel');landing.setAttribute('aria-labelledby',id+'-overview-tab');if(which==='landing'||which==='overview'||which==='courts'||which==='assign'){draw();if(!loadedOnce||Date.now()-lastRefreshAt>=300000)refresh(which!=='landing'&&!initial);}window.SCSWorkspaceBounds?.commit();if(!initial)root._scsViewportRestorePending=false;if(restoring)window.ScsApi?.events?.restoreViewport?.(root);}
 Array.from(tabs.children).forEach((button,i)=>{button.onclick=()=>activate(tabViews[i]);button.onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const length=tabs.children.length,next=e.key==='Home'?0:e.key==='End'?length-1:(i+(e.key==='ArrowLeft'?length-1:1))%length;activate(tabViews[next]);tabs.children[next].focus();}}});refreshButton.onclick=refresh;assignRefresh.onclick=refresh;
 function showMatchDetails(item,trigger){
  document.getElementById('scsTournamentMatchDetails')?.remove();const overlay=document.createElement('div');overlay.id='scsTournamentMatchDetails';overlay.className='scs-court-popup-overlay';const dialog=document.createElement('section');dialog.className='scs-court-popup scs-status-review-dialog';dialog.dataset.editorEventId=item.event.id;dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',item.status==='approval'?'Review submitted result':'Match score');
  const close=()=>{overlay.remove();if(trigger?.isConnected)trigger.focus();};const head=document.createElement('div');head.className='scs-court-popup-head';const heading=document.createElement('h3');heading.textContent=(item.court?'Court '+item.court+' · ':'')+(item.status==='approval'?'Submitted result':'Match details');const done=document.createElement('button');done.type='button';done.textContent='×';done.setAttribute('aria-label','Close match details');done.onclick=close;head.append(heading,done);dialog.append(head);
  const body=document.createElement('div');body.innerHTML=SCSSharedMatchCenter.matchCard({status:item.status,title:matchTitle(item),pairs:item.pairs,leftLabel:item.labels?.[0],rightLabel:item.labels?.[1],score:item.score,winner:item.winner,court:item.court,note:item.reason});dialog.append(body);
  if(!preparation&&!readOverview&&item.status==='ready'&&!item.assigned&&!options.viewOnly&&(!window.SCSEventEditor?.assignmentInfo?.(config.parentState?.())?.supported||SCSEventEditor.assignmentInfo(config.parentState?.()).mode==='master')){const assign=document.createElement('button');assign.type='button';assign.className='scs-court-popup-cancel scs-popup-assign';assign.textContent='Assign + Start';assign.dataset.masterAssignmentAction='';assign.dataset.tournamentAssign=item.key;assign.dataset.editorEventId=item.event.id;assign.onclick=event=>{overlay.remove();assignBody.onclick(event);};dialog.append(assign);}
  if(!preparation&&!readOverview&&item.assigned&&item.status!=='finished'&&!options.viewOnly&&window.SCSEventEditor?.assignmentInfo?.(config.parentState?.()).mode==='master'&&window.SCSMatchActions){const manage=document.createElement('button');manage.type='button';manage.className='scs-court-popup-cancel';manage.dataset.masterAssignmentAction='';manage.textContent='Manage assignment';manage.onclick=async()=>{manage.disabled=true;try{await SCSEventEditor.prepareMasterAssignment(config.parentState(),item.state);overlay.remove();await SCSMatchActions.open({tournamentId:item.state._scsCloudTournamentId,matchKey:String(item.matchId),courtNumbers:item.state.courtNumbers||[],originCourt:Number(item.court),editorEventId:item.event.id},trigger);}catch(e){manage.disabled=false;alert(e.message);}};dialog.append(manage);}
  if(!preparation&&!readOverview&&item.assigned&&item.status!=='finished'&&!options.viewOnly){const passwords=document.createElement('section');passwords.dataset.masterAssignmentControls='';passwords.className='scs-popup-scoring-password';const load=document.createElement('button');load.type='button';load.className='scs-court-popup-cancel';load.textContent='Scoring password';load.onclick=async()=>{load.disabled=true;try{const grant=await SCSEventEditor.matchPasswordProof(config.parentState(),item.state),result=await SCSLiveMatches.password('get',item.state._scsCloudTournamentId,String(item.matchId),undefined,grant);if(!passwords.isConnected)return;if(!result.password){load.textContent='No scoring password is set';return;}passwords.replaceChildren();const label=document.createElement('label');label.textContent='Match scoring password';const input=document.createElement('input');input.type='password';input.readOnly=true;input.autocomplete='off';input.setAttribute('aria-label','Match scoring password');input.value=result.password;label.append(input);const show=document.createElement('button');show.type='button';show.textContent='Show';show.onclick=()=>{input.type=input.type==='password'?'text':'password';show.textContent=input.type==='password'?'Show':'Hide';};const copy=document.createElement('button');copy.type='button';copy.textContent='Copy';const info=document.createElement('small');info.setAttribute('role','status');copy.onclick=async()=>{try{await navigator.clipboard.writeText(input.value);info.textContent='Copied';}catch(_){input.type='text';show.textContent='Hide';input.focus();input.select();info.textContent='Select and copy the password.';}};passwords.append(label,show,copy,info);}catch(e){load.textContent=e.message;load.disabled=false;}};passwords.append(load);dialog.append(passwords);}
  if(item.status==='waiting'){const info=document.createElement('p');info.textContent=item.reason||'Waiting for earlier results';dialog.append(info);}
  if(SCSSharedMatchCenter.hasDetailedScore(item.score)&&window.SCSScoring?.openCompleted){const scoreButton=document.createElement('button');scoreButton.type='button';scoreButton.className='scs-court-popup-cancel';scoreButton.textContent='View scoreboard';scoreButton.onclick=()=>{overlay.remove();root.hidden=true;try{SCSScoring.openCompleted(item.score,()=>{root.hidden=false;showMatchDetails(item,trigger);});}catch(error){root.hidden=false;showMatchDetails(item,trigger);alert(error.message||'Could not open saved scoreboard.');}};dialog.append(scoreButton);}
  if((item.status==='approval'||item.status==='ready'&&item.assigned)&&!options.viewOnly&&config.openMatchCenter){const text=document.createElement('p');text.textContent=item.status==='approval'?"Approve the submitted result using this event’s Assign & Approve.":'Start this assigned match in its event Assign & Approve.';dialog.append(text);const open=document.createElement('button');open.type='button';open.className='scs-court-popup-cancel';open.textContent='Open event Assign & Approve';open.onclick=async()=>{open.disabled=true;try{const clubId=typeof getMyClub==='function'?getMyClub()?.id:null;await refresh();if(typeof getMyClub==='function'&&getMyClub()?.id!==clubId)throw Error('The selected club changed. Open the event again.');const rows=combined(),pending=assignmentModel({...config,events,courtAllocations:config.parentState?.()?.courtAllocations},rows,sessions);const latest=matchList(config,rows,sessions,pending.items).find(x=>x.key===item.key);if(!latest)throw Error('This match is no longer available. Refresh and retry.');item=latest;if(item.stage!=null)localStorage.setItem('scs_group_knockout_'+item.event.id+'_'+item.stage,JSON.stringify(item.state));else config.storeEventState?.(item.event,item.state);close();root._scsCourtDashboard?.dispose();await config.openMatchCenter(item.event.id,item.stage);}catch(error){root.hidden=false;config.returnHome?.();alert(error.message||'Could not open the event.');}};dialog.append(open);}
  const closeButton=document.createElement('button');closeButton.type='button';closeButton.className='scs-court-popup-cancel';closeButton.textContent='Done';closeButton.onclick=close;dialog.append(closeButton);overlay.append(dialog);overlay.addEventListener('click',event=>{if(event.target===overlay)close();});overlay.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();close();}});containPopupFocus(overlay);document.body.append(overlay);done.focus();
 }
 assignmentCourts.onclick=e=>{const trigger=e.target.closest('[data-court-number]');if(!trigger)return;const n=Number(trigger.dataset.courtNumber),opts={...config,events,courtAllocations:config.parentState?.()?.courtAllocations},rows=combined(),ranked=assignmentModel(opts,rows,sessions),card=matchList(opts,rows,sessions,ranked.items).find(x=>Number(x.court)===n&&x.assigned);if(card){showMatchDetails(card,trigger);return;}const current=model(opts,rows,sessions),matches=current.byCourt.get(n)||[];document.getElementById('scsTournamentMatchDetails')?.remove();const overlay=document.createElement('div');overlay.id='scsTournamentMatchDetails';overlay.className='scs-court-popup-overlay';overlay.innerHTML='<section class="scs-court-popup scs-status-review-dialog" role="dialog" aria-modal="true" aria-label="Court '+n+' details"><div class="scs-court-popup-head"><h3>Court '+n+'</h3><button type="button" aria-label="Close court details">×</button></div>'+(matches.length?markup({...current,total:1,byCourt:new Map([[1,matches]] )}).replaceAll('Court 1','Court '+n):'<p class="scs-court-empty-status">Free</p><p>'+(current.owners.has(n)?'Allocated to '+esc(current.owners.get(n)):'Not allocated to an event')+'</p><p>Choose a ready match from Upcoming matches to assign it to an allocated court.</p>')+'</section>';const close=()=>{overlay.remove();if(trigger.isConnected)trigger.focus();};overlay.querySelector('button').onclick=close;overlay.onclick=event=>{if(event.target===overlay)close();};overlay.onkeydown=event=>{if(event.key==='Escape')close();};containPopupFocus(overlay);document.body.append(overlay);overlay.querySelector('button').focus();};
 assignBody.onclick=async e=>{
  const detail=e.target.closest('[data-tournament-match-action]');if(detail){const latest=assignmentModel({...config,courtAllocations:config.parentState?.()?.courtAllocations,events},combined(),sessions),cards=matchList(config,combined(),sessions,latest.items),item=cards.find(x=>x.key===detail.dataset.tournamentMatchAction);if(item)showMatchDetails(item,detail);return;}

  const button=e.target.closest('[data-tournament-assign]');if(!button||button.disabled||opening||options.viewOnly||!config.returnHome)return;
  opening=true;button.disabled=true;assignStatus.textContent='Checking match availability…';
  const selectedKey=button.dataset.tournamentAssign;
  try{
   if(busy){assignStatus.textContent='Refresh is in progress. Please try again when it finishes.';return;}
   await refresh();if(!alive||!assignPanel.isConnected)return;
   const item=assignmentModel({...config,courtAllocations:config.parentState?.()?.courtAllocations,events},combined(),sessions).items.find(m=>m.key===selectedKey);
   if(!item||item.reason){assignStatus.textContent=item?.reason||'This match has already been assigned or completed.';return;}
   await window.SCSEventEditor?.prepareMasterAssignment?.(config.parentState(),item.state);const pane=root.querySelector('[data-scs-workspace-content]');assignmentScroll.set(key,pane?.scrollTop||0);
   const parent=config.parentState(),clubId=typeof getMyClub==='function'?getMyClub()?.id:null;
   const back=()=>{window.SCSEventEditor?.endMasterAssignment?.();if(typeof getMyClub==='function'&&getMyClub()?.id!==clubId)return;root.hidden=false;config.returnHome();};
   const persist=state=>{if(item.stage!=null)localStorage.setItem('scs_group_knockout_'+item.event.id+'_'+item.stage,JSON.stringify(state));else config.storeEventState?.(item.event,state);};
   root._scsCourtDashboard?.dispose();
   if(root._scsEventCourtPool)root._scsEventCourtPool.active=false;
   if(item.kind==='group'){
    if(root.id!=='scsGroupTournament')root.hidden=true;
    await SCSGroupTournament.assignFromDashboard(parent,item,persist,back);
   }else if(item.kind==='team')await SCSTeamTournament.assignFromDashboard(item,back);
   else{
    if(root.id!=='scsTournamentOverlay')root.hidden=true;
    await SCSTournament.assignFromDashboard(parent,item,persist,back);
   }
  }catch(error){const message=error.message||'Could not open match assignment.';assignStatus.textContent=message;alert(message);root.hidden=false;config.returnHome?.();}
  finally{opening=false;if(button.isConnected)button.disabled=false;}
 };

 if(countInput){countInput.oninput=()=>{if(Number(countInput.value)===allocationTotal())delete countInput.dataset.dirty;else countInput.dataset.dirty='1';allocationState.message='Court changes not saved.';status.textContent=allocationState.message;syncAllocationEditors();};saveCountButton.onclick=async()=>{
 const n=Number(countInput.value);if(!Number.isInteger(n)||n<1||n>64){status.textContent='Enter a whole number of courts from 1 to 64.';return;}
 const current=model({...config,courtAllocations:config.parentState?.()?.courtAllocations,events},combined(),sessions),occupied=Math.max(0,...current.byCourt.keys());if(n<occupied){status.textContent='Court '+occupied+' has an active match. Finish or move it before reducing the court count.';return;}
 saving=true;pendingCount=true;saveCountButton.disabled=true;
 try{status.textContent='Saving courts…';const parent=config.parentState?.();let result;try{result=await SCSEventCourtPool.setTotal(parent,n);}catch(error){if(error.status!==404)throw error;parent.courtCount=n;await SCSTournamentStore.save(config.format,parent);result=await SCSEventCourtPool.setTotal(parent,n);}parent.courtAllocations=result.allocations;parent.courtPoolVersion=1;config.courtCount=n;config.storeCourtCount(n,true);delete countInput.dataset.dirty;draw();pendingCount=false;status.textContent='Courts saved to tournament.';}catch(error){pendingCount=false;status.textContent=error.message||'Could not update tournament courts. Please retry.';}finally{saving=false;if(alive)saveCountButton.disabled=false;}
 };}
 let allocationState=courtAllocationEditors.get(key);if(!allocationState){allocationState={drafts:new Map(),saving:false,message:''};courtAllocationEditors.set(key,allocationState);}const allocationEditors=[];
 const allocationTotal=()=>Math.max(1,Number(config.parentState?.()?.courtCount||config.courtCount)||1);
 const allocatedCount=event=>{const parent=config.parentState?.();if(parent?.courtPoolVersion===1&&parent.courtAllocations)return (parent.courtAllocations[event.id]||[]).length;try{return Number(parent?.courtAllocations?.[event.id]?.length??parent?.eventCourtLimits?.[event.id]??config.loadEventState?.(event)?.courtNumbers?.length??0);}catch(_){return 0;}};
 function allocationValue(event){return allocationState.drafts.has(String(event.id))?allocationState.drafts.get(String(event.id)):String(allocatedCount(event));}
 function courtReference(){return courtReferenceModel({...config,events,courtCount:allocationTotal(),courtAllocations:config.parentState?.()?.courtAllocations},combined(),sessions);}
 function requestedTotal(){return countInput?.dataset.dirty&&Number.isInteger(Number(countInput.value))&&Number(countInput.value)>0?Number(countInput.value):allocationTotal();}
 function syncAllocationEditors(){const total=requestedTotal(),reference=courtReference(),values=events.map(e=>Number(allocationValue(e))),known=new Set(events.map(e=>String(e.id))),reserved=reference.events.filter(e=>!known.has(e.id)).reduce((n,e)=>n+e.allocated,0),sum=reserved+values.reduce((n,v)=>n+(Number.isInteger(v)?v:0),0);
  for(const editor of allocationEditors){editor.querySelector('[data-allocation-total]').textContent='';editor.querySelector('[data-allocation-status]').textContent=allocationState.message;editor.querySelector('[data-court-reference-metrics]').innerHTML=courtReferenceMetrics({total,allocated:sum,unallocated:Math.max(0,total-sum)},'Total');
   for(const event of events){const row=[...editor.querySelectorAll('[data-court-event-row]')].find(n=>n.dataset.courtEventRow===String(event.id)),input=row.querySelector('input'),value=allocationValue(event),n=Number(value),occupied=reference.events.find(e=>e.id===String(event.id))?.occupied||0;
    if(input!==document.activeElement&&input.value!==value)input.value=value;input.min=String(occupied);input.max=String(total);input.disabled=!!options.viewOnly||allocationState.saving||saving;row.querySelector('[data-court-occupied]').textContent=occupied+' / '+(Number.isInteger(n)?n:allocatedCount(event));row.querySelector('[data-court-step="-1"]').disabled=!!options.viewOnly||allocationState.saving||saving||!Number.isInteger(n)||n<=occupied;row.querySelector('[data-court-step="1"]').disabled=!!options.viewOnly||allocationState.saving||saving||!Number.isInteger(n)||sum>=total;row.classList.toggle('has-unsaved-courts',allocationState.drafts.has(String(event.id)));
   }
   for(const e of reference.events.filter(e=>!known.has(e.id))){let row=[...editor.querySelectorAll('[data-court-other-row]')].find(row=>row.dataset.courtOtherRow===e.id);if(!row){row=document.createElement('tr');row.dataset.courtOtherRow=e.id;editor.querySelector('tbody').append(row);}row.innerHTML='<th scope="row">'+esc(e.name)+'</th><td>'+e.allocated+'</td><td>'+e.occupied+' / '+e.allocated+'</td>';}
   editor.querySelector('[data-save-event-limits]').disabled=!!options.viewOnly||allocationState.saving||saving;
  }
  if(countInput){countInput.disabled=!!options.viewOnly||saving||allocationState.saving;for(const b of courtPanel.querySelectorAll('[data-total-court-step]'))b.disabled=!!options.viewOnly||saving||allocationState.saving||Number(countInput.value)+Number(b.dataset.totalCourtStep)<1||Number(countInput.value)+Number(b.dataset.totalCourtStep)>64;}
 }

 function allocationChanged(event,value){allocationState.drafts.set(String(event),String(value));allocationState.message='Court changes not saved.';status.textContent=allocationState.message;window.dispatchEvent(new CustomEvent('scs-court-allocation-view',{detail:{key}}));}
 async function saveAllocationEditors(){if(options.viewOnly||allocationState.saving)return;const parent=config.parentState?.();let completed=[];allocationState.saving=true;allocationState.message='Saving event courts…';window.dispatchEvent(new CustomEvent('scs-court-allocation-view',{detail:{key}}));try{const total=allocationTotal(),values=events.map(event=>({event,count:Number(allocationValue(event)),before:allocatedCount(event)}));if(values.some(x=>!String(allocationValue(x.event)).trim()||!Number.isInteger(x.count)||x.count<0||x.count>total))throw Error('Enter whole court counts from 0 to '+total+'.');if(values.reduce((n,x)=>n+x.count,0)>total)throw Error('Event court counts exceed the tournament’s '+total+' courts.');const changes=values.filter(x=>x.count!==x.before).sort((a,b)=>(a.count-a.before)-(b.count-b.before));for(const {event,count} of changes){if(window.SCSTournamentLocal?.isPublishedTournament?.(parent)&&window.SCSEventEditor&&await SCSEventEditor.enabled()){const state=config.loadEventState(event);if(!state?._scsCloudTournamentId)throw Error('Publish '+(event.title||'the event')+' before changing its court allocation.');try{await SCSEventEditor.ensure(state);}catch(error){if(error.code!=='EDIT_LOCKED')throw error;await SCSEventEditor.choose({state},true);await SCSEventEditor.ensure(state);}}await SCSEventCourtPool.resizeEvent(config.parentState?.()||parent,event.id,count,config.format);completed.push(event.title||String(event.id));allocationState.drafts.delete(String(event.id));}for(const {event} of values)if(String(allocationValue(event))===String(allocatedCount(event)))allocationState.drafts.delete(String(event.id));allocationState.message='Event courts saved.';if(alive)draw();}catch(error){allocationState.message=(completed.length?'Saved '+completed.join(', ')+'. ':'')+(error.message||'Court allocation could not be saved.');}finally{allocationState.saving=false;window.dispatchEvent(new CustomEvent('scs-court-allocation-view',{detail:{key}}));}}
 function createAllocationEditor(location){const editor=document.createElement('section');editor.className='scs-court-allocation-editor scs-court-reference';editor.dataset.allocationEditor=location;editor.dataset.masterAssignmentControls='';editor.innerHTML='<div class="scs-court-allocation-heading">'+(location==='assignment'?'<h3>Tournament courts</h3>':'')+'<small data-allocation-total></small></div><div data-court-reference-metrics></div><table class="scs-court-reference-table"><thead><tr><th scope="col">Event</th><th scope="col">Allocated</th><th scope="col">Occupied</th></tr></thead><tbody>'+events.map(event=>'<tr data-court-event-row="'+esc(event.id)+'"><th scope="row"><label class="scs-court-event-name" for="'+id+'-'+location+'-'+esc(event.id)+'">'+esc(event.title||'Event')+'</label></th><td><div class="scs-court-count-stepper"><button type="button" data-court-step="-1" aria-label="Decrease courts for '+esc(event.title||'Event')+'">−</button><input id="'+id+'-'+location+'-'+esc(event.id)+'" type="number" min="0" step="1" inputmode="numeric" data-event-limit="'+esc(event.id)+'" aria-label="Courts for '+esc(event.title||'Event')+'" value="'+esc(allocationValue(event))+'"><button type="button" data-court-step="1" aria-label="Increase courts for '+esc(event.title||'Event')+'">+</button></div></td><td data-court-occupied></td></tr>').join('')+'</tbody></table><small class="scs-court-reference-note">Occupied courts are included in allocated courts.</small><button type="button" class="scs-save-event-courts" data-save-event-limits>Save event courts</button><p role="status" data-allocation-status></p>';for(const input of editor.querySelectorAll('input'))for(const [name,value] of Object.entries({background:'transparent',color:'#fff',border:'0',width:'48px',padding:'0',margin:'0','font-size':'17px','font-weight':'750','text-align':'center','box-shadow':'none'}))input.style.setProperty(name,value,'important');for(const label of editor.querySelectorAll('.scs-court-event-name'))label.style.setProperty('font-size','14px','important');editor.querySelector('[data-save-event-limits]').style.setProperty('font-size','19px','important');editor.addEventListener('input',e=>{if(e.target.matches('[data-event-limit]'))allocationChanged(e.target.dataset.eventLimit,e.target.value);});editor.addEventListener('click',e=>{const button=e.target.closest('[data-court-step]');if(!button||button.disabled)return;const input=button.closest('[data-court-event-row]').querySelector('input');allocationChanged(input.dataset.eventLimit,Number(input.value)+Number(button.dataset.courtStep));});editor.querySelector('[data-save-event-limits]').onclick=saveAllocationEditors;allocationEditors.push(editor);return editor;}
 const limits=createAllocationEditor('settings');courtPanel.insertBefore(limits,body);assignmentSettingsBody.append(createAllocationEditor('assignment'));const onAllocationView=event=>{if(event.detail?.key===key)syncAllocationEditors();};window.addEventListener('scs-court-allocation-view',onAllocationView);syncAllocationEditors();
 const settingsCard=(title,description,tone,nodes)=>{const card=document.createElement('section');card.className='scs-tournament-setting-card is-'+tone;const heading=document.createElement('h3');heading.textContent=title;const text=document.createElement('p');text.textContent=description;card.append(heading,...(description?[text]:[]),...nodes.filter(Boolean));courtPanel.append(card);return card;};
 courtPanel.classList.add('scs-tournament-settings-page');
 courtPanel.classList.add('scs-settings-compact');
 const settingsIcon={courts:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 3v18M3 12h18"/>',duration:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',colours:'<path d="M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1-4 2 2 0 0 1 1-4h3a3 3 0 0 0 3-3c0-4-4-7-9-7Z"/><path d="M7 10h.01M10 6h.01M15 7h.01" stroke-width="3"/>',password:'<path d="m12 3 8 4v5c0 5-4 8-8 10-4-2-8-5-8-10V7l8-4Z"/><path d="m9 12 2 2 4-4"/>',backup:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v12c0 2 4 3 8 3m-8-9c0 2 4 3 8 3m8-9v5m-4 8 2 2 4-4"/>'};
 const iconMarkup=kind=>'<svg class="scs-setting-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+settingsIcon[kind]+'</svg>';
 const compactCards=scheduleCard?[scheduleCard.box]:[];
 function summaryFor(kind,title,description){const summary=document.createElement('summary');summary.className='scs-compact-setting-summary';summary.innerHTML=iconMarkup(kind)+'<span class="scs-compact-setting-copy"><strong></strong><small></small></span><svg class="scs-compact-setting-chevron" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg>';summary.querySelector('strong').textContent=title;summary.querySelector('small').textContent=description;return summary;}
 function compactSetting(card,kind,title,description){const details=document.createElement('details');details.className=card.className+' scs-compact-setting';details.dataset.settingKind=kind;const summary=summaryFor(kind,title,description);details.append(summary);card.before(details);while(card.firstChild)details.append(card.firstChild);card.remove();compactCards.push(details);return details;}
 function bindAccordion(card){card.addEventListener('toggle',()=>{if(!card.open)return;for(const other of compactCards)if(other!==card&&other.open)other.open=false;});}
 const totalControl=courtPanel.querySelector('.scs-tournament-court-settings');
 const courtCard=settingsCard('Tournament courts','','blue',[totalControl,limits,status]);courtCard.classList.add('scs-court-reference-card');courtCard.querySelector(':scope>p')?.remove();
 if(preparation)limits.style.setProperty('display','none','important');const eventSave=limits.querySelector('[data-save-event-limits]');eventSave.hidden=true;limits.querySelector('[data-allocation-status]').hidden=true;
 if(countInput){const picker=document.createElement('div');picker.className='scs-court-count-stepper';countInput.before(picker);const change=delta=>{const button=document.createElement('button');button.type='button';button.dataset.totalCourtStep=String(delta);button.textContent=delta<0?'−':'+';button.setAttribute('aria-label',delta<0?'Decrease tournament courts':'Increase tournament courts');button.onclick=()=>{countInput.value=String(Math.max(1,Math.min(64,Number(countInput.value)+delta)));countInput.oninput();};return button;};picker.append(change(-1),countInput,change(1));saveCountButton.textContent='Save courts';saveCountButton.setAttribute('aria-label','Save court settings');courtCard.append(saveCountButton,status);saveCountButton.onclick=saveCourtSettings;const heading=document.createElement('div');heading.className='scs-court-card-header';const title=courtCard.querySelector(':scope>h3');courtCard.prepend(heading);heading.append(title,picker);countInput.setAttribute('aria-label','Total tournament courts');countInput.style.setProperty('background','transparent','important');totalControl.remove();}
 const courtTitle=courtCard.querySelector('h3');if(courtTitle){if(countInput)courtTitle.textContent='Total courts';else courtTitle.remove();}
 const courtDetails=compactSetting(courtCard,'courts','Courts',String(config.parentState?.()?.courtCount||config.courtCount||'—')+' courts · '+events.length+' events');
 const tidyCourtStatus=()=>{status.hidden=/^(Last checked|Showing saved data|Server checked)/i.test(status.textContent);};new MutationObserver(tidyCourtStatus).observe(status,{childList:true,characterData:true,subtree:true});tidyCourtStatus();
 async function saveCourtSettings(){if(options.viewOnly||saving||allocationState.saving)return;const parent=config.parentState?.(),n=Number(countInput.value),reference=courtReference(),values=events.map(event=>({event,count:preparation?allocatedCount(event):Number(allocationValue(event)),before:allocatedCount(event)})),completed=[];
  try{if(!Number.isInteger(n)||n<1||n>64)throw Error('Enter a whole number of courts from 1 to 64.');
   if(values.some(x=>(!preparation&&!String(allocationValue(x.event)).trim())||!Number.isInteger(x.count)||x.count<0))throw Error('Enter whole event court counts of 0 or more.');
   const known=new Set(events.map(e=>String(e.id))),reserved=reference.events.filter(e=>!known.has(e.id)).reduce((sum,e)=>sum+e.allocated,0);if(reserved+values.reduce((sum,x)=>sum+x.count,0)>n)throw Error('Event allocations exceed the tournament total. Reduce an allocation or increase total courts.');
   if(n<reference.highestOccupied)throw Error('Court '+reference.highestOccupied+' is occupied. Finish and approve its match before reducing the total.');
   for(const e of reference.events)if(!known.has(e.id)&&e.numbers.some(c=>c>n))throw Error('Release courts allocated to '+e.name+' before reducing the total.');
   for(const x of values){const active=reference.events.find(e=>e.id===String(x.event.id));if(x.count<(active?.occupied||0))throw Error((x.event.title||'Event')+' has '+active.occupied+' occupied courts. Only idle courts can be released.');const numbers=(parent.courtAllocations?.[x.event.id]||[]).slice();while(numbers.length>x.count){const index=numbers.findLastIndex(c=>!active?.courts.includes(Number(c)));if(index<0)throw Error('Only idle courts can be released.');numbers.splice(index,1);}if(numbers.some(c=>Number(c)>n))throw Error('Release the high-numbered courts allocated to '+(x.event.title||'this event')+' before reducing the total.');}
   saving=true;allocationState.saving=true;saveCountButton.disabled=true;status.textContent='Saving court settings…';syncAllocationEditors();
   const changes=preparation?[]:values.filter(x=>x.count!==x.before);for(const x of changes){if(window.SCSTournamentLocal?.isPublishedTournament?.(parent)&&window.SCSEventEditor&&await SCSEventEditor.enabled()){const state=config.loadEventState(x.event);if(!state?._scsCloudTournamentId)throw Error('Publish '+(x.event.title||'the event')+' before changing its court allocation.');await SCSEventEditor.ensure(state);}}
   const apply=async x=>{await SCSEventCourtPool.resizeEvent(parent,x.event.id,x.count,config.format);allocationState.drafts.delete(String(x.event.id));completed.push(x.event.title||'Event');};
   for(const x of changes.filter(x=>x.count<x.before))await apply(x);
   if(n!==allocationTotal()){const result=await SCSEventCourtPool.setTotal(parent,n);parent.courtCount=result.total;parent.courtAllocations=result.allocations;parent.courtPoolVersion=1;config.courtCount=n;config.storeCourtCount(n,true);completed.push('Tournament total');}
   for(const x of changes.filter(x=>x.count>x.before))await apply(x);
   if(!window.SCSTournamentLocal?.isPublishedTournament?.(parent))await SCSTournamentStore.save(config.format,parent);
   delete countInput.dataset.dirty;allocationState.message=window.SCSTournamentLocal?.isPublishedTournament?.(parent)?'Court settings saved.':'Court settings saved on this device.';status.textContent=allocationState.message;draw();
  }catch(error){allocationState.message=(completed.length?'Saved '+completed.join(', ')+'. ':'')+(error.message||'Could not save court settings.');status.textContent=allocationState.message;}
  finally{saving=false;allocationState.saving=false;if(alive){saveCountButton.disabled=!!options.viewOnly;syncAllocationEditors();}}
 }


 const durations=document.createElement('form');durations.className='scs-duration-settings';durations.addEventListener('input',e=>{if(e.target.matches('[data-duration-event]'))e.target.dataset.dirty='1';});
 const durationData=workloadModel({...config,events},combined(),sessions,window.SCSLiveMatches?.values?.()||[]);
 for(const e of durationData.events){const field=document.createElement('fieldset');field.className='scs-duration-event-card';const legend=document.createElement('legend');legend.textContent=e.name;field.append(legend);const settings=config.parentState?.()?.eventDurationEstimates?.[e.id]||{},table=document.createElement('table');table.className='scs-duration-table';table.innerHTML='<thead><tr><th scope="col">Stage</th><th scope="col">1 set</th><th scope="col">Best of 3</th></tr></thead>';const body=document.createElement('tbody');
  for(const [key,name] of [['group','Group'],['knockout','Knockout']]){const row=document.createElement('tr'),title=document.createElement('th');title.scope='row';title.textContent=name;row.append(title);for(const sets of [1,3]){const cell=document.createElement('td'),input=document.createElement('input');input.type='number';input.min='1';input.max='240';input.step='1';input.required=true;input.inputMode='numeric';input.dataset.durationEvent=e.id;input.dataset.durationStage=key;input.dataset.durationSets=String(sets);input.value=String(durationSetting(settings,key==='knockout'?'ko':key,sets)??(sets===1?15:30));input.setAttribute('aria-label',e.name+' '+name+' '+(sets===1?'1 set':'Best of 3')+' minutes per match');input.disabled=!!options.viewOnly;cell.append(input);row.append(cell);}body.append(row);}table.append(body);field.append(table);durations.append(field);}

 const durationFields=Array.from(durations.querySelectorAll('fieldset'));if(durationFields.length>1){const label=document.createElement('label');label.className='scs-duration-select';label.textContent='Event';const select=document.createElement('select');select.setAttribute('aria-label','Event duration settings');durationData.events.forEach((event,i)=>{const option=document.createElement('option');option.value=String(i);option.textContent=event.name;select.append(option);});label.append(select);durations.prepend(label);const choose=()=>durationFields.forEach((field,i)=>{field.hidden=String(i)!==select.value;});select.onchange=choose;durations.addEventListener('invalid',e=>{const field=e.target.closest('fieldset');if(field&&field.hidden){select.value=String(durationFields.indexOf(field));choose();}},true);choose();}
 const durationSave=document.createElement('button');durationSave.type='submit';durationSave.textContent='Save duration';durationSave.disabled=!!options.viewOnly||!events.length;const durationStatus=document.createElement('p');durationStatus.setAttribute('role','status');durations.append(durationSave,durationStatus);durations.onsubmit=async e=>{e.preventDefault();durationSave.disabled=true;try{const parent=config.parentState?.();if(!parent)throw Error('Open a tournament first.');await window.SCSEventEditor?.ensure?.(parent);const estimates=JSON.parse(JSON.stringify(parent.eventDurationEstimates||{}));for(const input of durations.querySelectorAll('[data-duration-event]')){const n=Number(input.value);if(!Number.isInteger(n)||n<1||n>240)throw Error('Enter whole minutes from 1 to 240.');const event=input.dataset.durationEvent,stage=input.dataset.durationStage;estimates[event]||={};if(typeof estimates[event][stage]!=='object'||estimates[event][stage]===null)estimates[event][stage]={};estimates[event][stage][input.dataset.durationSets]=n;}await SCSTournamentStore.save(config.format,{...parent,eventDurationEstimates:estimates});parent.eventDurationEstimates=estimates;durationStatus.textContent='Saved on this device · Syncing estimates to the server.';draw();try{await window.SCSTournamentLocal?.sync?.({background:true});durationStatus.textContent=window.SCSTournamentLocal?.editorSaveStatus?.(parent)||'Saved on this device · Check Sync for server confirmation.';}catch(_){durationStatus.textContent='Saved on this device · Waiting to sync.';}}catch(error){durationStatus.textContent=error.message;}finally{durationSave.disabled=!!options.viewOnly;}};
 if(preparation){autoControl.style.setProperty('display','none','important');courtDetails.append(control);}
 const durationCard=settingsCard('Match duration','','blue',[durations]);durationCard.classList.add('scs-settings-duration');durationCard.querySelector('h3').remove();compactSetting(durationCard,'duration','Match duration','Group & knockout · minutes');
 if(window.ScsApi?.tournamentTheme){const colours=settingsCard('Colours','','blue',[ScsApi.tournamentTheme.controls({parent:config.parentState?.(),events})]);colours.classList.add('scs-settings-colours');colours.querySelector('h3').remove();compactSetting(colours,'colours','Colours','Tournament & event colours');}
 root._backupParent=()=>config.parentState?.();
 const passwordCard=document.createElement('details');passwordCard.className='scs-tournament-setting-card scs-settings-passwords scs-compact-setting';passwordCard.dataset.settingKind='password';passwordCard._scsGuestParent=()=>config.parentState?.();passwordCard._scsGuestViewOnly=()=>!!options.viewOnly;passwordCard.append(summaryFor('password','Passwords','Administrator & event access'));const passwordHost=courtPanel.querySelector('[data-password-settings]');passwordHost.innerHTML='<p role="status">Loading password settings…</p>';passwordCard.append(passwordHost);courtPanel.append(passwordCard);compactCards.push(passwordCard);
 let backupDetails=null,drive=null;
 if(!options.viewOnly){drive=window.SCSDriveBackup?.create?.(()=>config.parentState?.());if(drive||window.SCSTournamentLocal?.openBackups){const local=document.createElement('div');local.className='scs-backup-local-info';local.innerHTML='<strong>Local backup</strong><small>Every 5 minutes on this device · Latest 10</small>';const history=document.createElement('button');history.type='button';history.className='scs-backup-history-action';history.textContent='View backups & recover';history.onclick=()=>window.SCSTournamentLocal.openBackups(config.parentState?.());if(drive)drive.insertBefore(history,drive.querySelector('.scs-drive-preferences'));const card=settingsCard('Backup & Recovery','','blue',[local,drive,drive?null:history]);card.classList.add('scs-settings-drive-backup');card.querySelector('h3').remove();backupDetails=compactSetting(card,'backup','Backup & Recovery','');const copy=backupDetails.querySelector('.scs-compact-setting-copy');copy.querySelector('small').remove();const info=document.createElement('span');info.className='scs-backup-summary';info.innerHTML='<span class="scs-backup-summary-row"><span>Local backup</span><small>Up to 10</small></span>';if(drive?._scsBackupSummary)info.append(drive._scsBackupSummary);copy.append(info);backupDetails.addEventListener('toggle',()=>{if(backupDetails.open)drive?._scsCheckStatus?.();});}}
 for(const card of compactCards)bindAccordion(card);
 body.remove();
 const finishButton=complete||document.createElement('button');finishButton.type='button';finishButton.textContent=config.parentState?.()?.status==='completed'?'Tournament finished':'Finish tournament';const finishStatus=document.createElement('p');finishStatus.dataset.finishStatus='';finishStatus.setAttribute('role','status');const finishCard=settingsCard('Tournament finish','','amber',[finishStatus,finishButton]);finishCard.classList.add('scs-settings-finish');
 function updateFinish(data){const done=config.parentState?.()?.status==='completed',pending=Math.max(0,data.total-data.approved),ready=!!data.events.length&&data.total>0&&pending===0&&!data.planned;
  const message=done?'Tournament finished':!data.events.length?'No events yet':pending?'Matches pending: '+pending:ready?(complete?.disabled?'Review event completion':'Ready to finish'):'Setup pending';if(finishStatus.textContent!==message)finishStatus.textContent=message;if(!complete)finishButton.disabled=!!options.viewOnly||done||!ready;}
 if(!complete)finishButton.onclick=async()=>{if(options.viewOnly||finishButton.disabled)return;const current=workloadModel({...config,events},combined(),sessions,window.SCSLiveMatches?.values?.()||[]);if(!current.total||current.approved!==current.total||current.planned)return;if(!confirm('Finish this tournament?'))return;finishButton.disabled=true;try{const parent=config.parentState?.();await window.SCSEventEditor?.ensure?.(parent);const next={...parent,status:'completed',completedAt:new Date().toISOString()};await SCSTournamentStore.save(config.format,next);Object.assign(parent,next);const key={group:'scs_group_multi_event_v1',team:'scs_team_main_tournament_v1',knockout:'scs_knockout_multi_event_v1'}[config.format];if(key)localStorage.setItem(key,JSON.stringify(parent));config.returnHome?.();finishButton.textContent='Tournament finished';updateFinish(current);}catch(error){finishStatus.textContent=error.message;finishButton.disabled=false;}};
 let themeFrame=0;const onThemeProgress=()=>{if(!themeFrame)themeFrame=requestAnimationFrame(()=>{themeFrame=0;if(alive&&root.isConnected)draw();});};const onLiveProgress=onThemeProgress;window.addEventListener('scs-live-match-state',onLiveProgress);window.addEventListener('scs-tournament-theme-change',onThemeProgress);
 const instance={root,rebuildHome:()=>config.returnHome?.(),openView:which=>activate(which,false,true),refreshLocal:draw,refreshPage:async()=>{if(root.dataset.rev1HomeView==='finance'){financePanel._scsFinanceRefresh?.();return;}await refresh(true);if(!/^Last checked/.test(status.textContent)||progressUpdated.startsWith('Server check incomplete'))throw Error(status.textContent.startsWith('Last checked')?'Some data could not be refreshed. Showing available data.':status.textContent);},visible:()=>alive&&root.isConnected&&!root.hidden&&(!landing.hidden&&landing.isConnected||!overview.hidden&&overview.isConnected||!courtPanel.hidden&&courtPanel.isConnected||!assignPanel.hidden&&assignPanel.isConnected),refresh,dispose(){alive=false;navigationRevision++;window.removeEventListener('scs-court-allocation-view',onAllocationView);window.removeEventListener('scs-iassign-status',drawControl);window.removeEventListener('scs-assignment-control',drawControl);window.removeEventListener('scs-live-match-state',onLiveProgress);window.removeEventListener('scs-tournament-theme-change',onThemeProgress);if(themeFrame)cancelAnimationFrame(themeFrame);mounted.delete(instance);}};root._scsCourtDashboard=instance;mounted.add(instance);const entry=window.SCSTournamentEntry?.forParent?.(config.parentState?.());const explicit=entry?.role==='admin'&&!entry.initialViewOpened?(entry.initialView||entry.destination):null;if(explicit)entry.initialViewOpened=true;const rememberedTab=explicit||openTabs.get(key)||'landing';if(explicit)openTabs.set(key,explicit);activate('landing',true);if(rememberedTab!=='landing')activate(rememberedTab,false,true);else root._scsViewportRestorePending=false;if(openTabs.get(key)==='assign')requestAnimationFrame(()=>{const pane=root.querySelector('[data-scs-workspace-content]');if(pane)pane.scrollTop=assignmentScroll.get(key)||0;});
}
setInterval(()=>{for(const item of mounted){if(!item.root.isConnected){if(!item.root._scsPageCached)item.dispose();continue;}if(!document.hidden&&item.visible())item.refresh();}},300000);

// Same local progress model and graphics as Tournament Overview, scoped to one event.
const eventProgressOpen=new Map();
function rememberEventProgress(node){if(node.isConnected)eventProgressOpen.set(node.dataset.eventProgressKey,node.open);}
function eventProgressMarkup(state,eventIdHint,extraStates=[],scope='event'){
 if(!state)return '';
 const context=window.SCSTournamentLocal?.automaticEventContext?.(state),id=String(eventIdHint||context?.eventId||eventId(state)||state.title||'event');
 const event=context?.options.events.find(e=>String(e.id)===id)||{id,title:state.title||'Event'};
 const stage=s=>s._scsGroupKnockoutStage==null?'main':String(s._scsGroupKnockoutStage);
 const rows=new Map((context?.rows||[]).filter(r=>String(r.event.id)===id).map(r=>[stage(r.state),r]));
 for(const st of extraStates)if(st&&!rows.has(stage(st)))rows.set(stage(st),{event,state:st});
 rows.set(stage(state),{event,state});
 const scopedRows=[...rows.values()].filter(r=>scope==='group'?!!r.state.assignments:scope==='knockout'?(!r.state.assignments&&!Array.isArray(r.state.encounters)&&stage(r.state)===stage(state)): true).map(r=>scope==='group'?{...r,state:{...r.state,config:{...r.state.config,knockouts:0}}}:r);
 const data=progressModel({...context?.options,events:[event]},scopedRows,context?.sessions||[],window.SCSLiveMatches?.values?.()||[]);
 if(scope==='knockout')for(const e of data.events){e.knockouts=e.knockouts.filter((_,i)=>i===Number(state._scsGroupKnockoutStage||0));if(e.knockouts[0])e.knockouts[0].name=state._scsGroupKnockoutStage!=null?'KO '+(Number(state._scsGroupKnockoutStage)+1):'Knockout';}
 const label=scope==='group'?'Group progress':scope==='knockout'?(state._scsGroupKnockoutStage==null?'Knockout progress':'KO '+(Number(state._scsGroupKnockoutStage)+1)+' progress'):'Event progress';
 const content=progressMarkup(data,'','','matches',id,true,Array.isArray(state.encounters)?'':scope);
 const key=JSON.stringify([state._scsParentTournamentId||state._scsKoMainId||state._scsTeamMainId||state._scsCloudTournamentId||'',id,scope,state._scsGroupKnockoutStage??null]);
 return '<details class="scs-event-progress-disclosure scs-em-card" data-event-progress-key="'+esc(key)+'" '+(eventProgressOpen.get(key)===false?'':'open')+' ontoggle="SCSTournamentCourts.rememberEventProgress(this)"><summary><strong>'+label+'</strong><span>'+data.approved+' / '+data.total+' approved · '+data.percent+'%</span></summary><div class="scs-rev1-overview scs-event-progress-content">'+content+'</div></details>';
}

// Project the saved draw without starting, assigning or approving any match.
function scheduleRows(parent,rows,sessions,viewerStates){
 const events=parent.events||[],aliases=[parent.id,parent._scsClientTournamentId,parent._scsCloudTournamentId].filter(Boolean);
 const options={events,aliases,courtCount:parent.courtCount,courtAllocations:parent.courtAllocations,parentState:()=>parent};
 const found=new Map();
 for(const row of rows){
  const s=row.state;if(!s||s._scsMainTournament||s.groupKnockoutResetPending)continue;
  const ref=s._scsParentTournamentId||s._scsKoMainId||s._scsTeamMainId;
  if(ref&&!aliases.includes(ref))continue;
  const event=sameEvent(s,events,aliases);if(!event)continue;
  const key=JSON.stringify([event.id,s._scsGroupKnockoutStage??'base']);
  const prior=found.get(key);
  if(prior&&Date.parse(prior.updated_at)>Date.parse(row.updated_at))continue;
  found.set(key,{event,updated_at:row.updated_at,state:{...s,_scsCloudTournamentId:row.id||s._scsCloudTournamentId}});
 }
 const states=currentMatchStates([...found.values()]);
 const projected=[];
 for(const {event,state:s} of states){
  if(!s.assignments)continue;
  const cfg=s.config||{},groups=positive(cfg.groups);
  if(!viewerStates&&!s.matches?.length&&groups&&groups<=64){
   const matches=[];
   for(let g=0;g<groups;g++){
    const n=Math.min(64,positive(cfg.groupSizes?.[g]??cfg.per));
    for(let a=0;a<n;a++)for(let b=a+1;b<n;b++)matches.push({id:'G'+(g+1)+'-M'+(matches.length+1),group:g,a:g+':'+a,b:g+':'+b,status:'pending'});
   }
   s.matches=matches;s.schedulePreview=true;
  }
  for(let i=0;i<Math.min(2,positive(cfg.knockouts));i++){
   if(states.some(x=>x.event===event&&x.state._scsGroupKnockoutStage!=null&&Number(x.state._scsGroupKnockoutStage)===i&&x.state.matches?.length))continue;
   const chart=s.knockoutLayoutApproval?.charts?.[i];
   if(chart?.matches?.length){
    projected.push({event,state:{...chart,title:event.title,_scsGroupKnockoutStage:i,_scsGroupKnockoutCount:cfg.knockouts,results:{},live:false,schedulePreview:true}});continue;
   }
   // The shared viewer includes only charts that already exist.
   if(viewerStates)continue;
   const n=(cfg.qualificationMode==='overall'?1:groups)*positive(i?cfg.bottom:cfg.top);
   if(n<2||n>256)continue;
   // No bracket yet. Show counts per round without inventing seed pairings.
   const matches=[];let remaining=n;
   while(remaining>1){
    const size=2**Math.ceil(Math.log2(remaining));
    for(let k=0;k<remaining-size/2;k++)matches.push({id:matches.length+1,a:0,b:0,roundSize:size});
    remaining=size/2;
   }
   projected.push({event,state:{title:event.title,_scsGroupKnockoutStage:i,_scsGroupKnockoutCount:cfg.knockouts,matches,entries:[],schedulePreview:true,unseeded:true}});
  }
 }
 if(viewerStates)viewerStates.push(...states,...projected);
 const actual=states.filter(x=>!x.state.schedulePreview);
 const ranked=assignmentModel(options,actual,sessions).items;
 const cards=matchList(options,states.concat(projected),sessions,ranked,true);
 const live=window.SCSLiveMatches?.values?.()||[];
 for(const c of cards){
  const m=c.fixture,st=c.state;
  c.scheduleColor=window.ScsApi?.tournamentTheme?.eventColor(c.event,parent)||eventCourtColor(c.event);
  const remote=live.find(r=>!r.deleted&&r.tournament_id&&r.tournament_id===st._scsCloudTournamentId&&String(r.match_key)===String(c.matchId));
  if(remote&&!st.schedulePreview&&c.status!=='finished'){
   c.status=({approved:'finished',submitted:'approval',playing:'playing',assigned:'ready'})[remote.status]||c.status;
  }
  if(st.schedulePreview)c.status='planned';
  if(st.unseeded){
   c.heading=stageName(st)+' · '+({2:'Final',4:'Semifinal',8:'Quarterfinal'}[m.roundSize]||'Round of '+m.roundSize);
   c.labels=['Qualifier pending','Qualifier pending'];
  }
  c.names=[0,1].map(i=>c.labels?.[i]||c.pairs[i]?.filter(Boolean).join(' / ')||'To be confirmed');
  c.label=st.unseeded?c.event.title+' · '+c.heading+' · #'+c.matchId:matchTitle(c);
  if(c.kind==='team')c.label=c.event.title+' · '+c.heading;
  c.phase=c.kind==='knockout'?1:0;
  c.position=positive(m.assignedOrder)||positive(m.completedOrder)||c.sequence+1;
  c.played=c.assigned||['finished','playing','approval'].includes(c.status);
 }
 cards.sort((a,b)=>a.phase-b.phase||Number(b.played)-Number(a.played)||(a.played?a.position-b.position:(a.order??Infinity)-(b.order??Infinity))||a.sequence-b.sequence);
 return cards;
}
function scheduleCard(c,next){
 const score=c.score,sets=Array.isArray(score)?[score]:SCSSharedMatchCenter.cardScore(score);
 const status=c===next?'next':c.status;
 const label={finished:'Completed',approval:'Awaiting approval',playing:'Live',next:'Next',planned:'Planned',ready:c.assigned?'Assigned':'Upcoming',waiting:'Upcoming'}[status];
 const color=c.scheduleColor;
 const sides=c.names.map((name,i)=>{
  const won=c.status==='finished'&&c.winner===(i?'right':'left');
  return '<div class="ts-side"><span>'+esc(name)+(won?' <b aria-label="Winner">✓</b>':'')+'</span><strong>'+sets.map(s=>esc(s?.[i]??'–')).join(' · ')+'</strong></div>';
 }).join('');
 return '<article class="ts-match" data-phase="'+status+'" style="--event:'+esc(CSS.supports('color',color)?color:'#275684')+'"><div class="ts-meta"><span>'+esc(c.label)+(c.court?' · Court '+esc(c.court):'')+'</span><b>'+label+'</b></div>'+sides+'</article>';
}
// Only display fields enter the public snapshot; never serialize tournament state,
// account IDs, event passwords, player ratings or access grants.
function playerScheduleSnapshot(parent,states,sessions){
 const rows=states.filter(x=>x.state).map(({event,state})=>({id:state._scsCloudTournamentId,state:{...state,_scsEventId:event.id,_scsParentTournamentId:state._scsParentTournamentId||parent._scsClientTournamentId||parent.id}}));
 const viewerStates=[],cards=scheduleRows(parent,rows,sessions,viewerStates);
 const next=cards.find(c=>c.status==='ready'&&!c.reason);
 const events=(parent.events||[]).map(event=>{
  const own=viewerStates.filter(x=>String(x.event.id)===String(event.id)),base=own.find(x=>x.state._scsGroupKnockoutStage==null)?.state;
  const info={name:event.title||'Event',groups:[],knockouts:[],teams:[],sourceId:base?._scsCloudTournamentId||null};
  if(base?.assignments){
   const cfg=base.config||{},n=Number(cfg.groups),per=Number(cfg.per);
   if(Number.isInteger(n)&&n>=1&&n<=64&&Number.isInteger(per)&&per>=2&&per<=64){
    const sizes=Array.isArray(cfg.groupSizes)?cfg.groupSizes:Array(n).fill(per);
    if(sizes.length===n&&sizes.every(x=>Number.isInteger(x)&&x>=2&&x<=per)&&Math.max(...sizes)===per&&per-Math.min(...sizes)<=1){
     info.groups=sizes.map((size,g)=>Array.from({length:size},(_,i)=>(base.assignments[g+':'+i]||[]).filter(Boolean).join(' / ')||null));
     info.qualification={mode:cfg.qualificationMode==='overall'?'overall':'group',count:Math.max(0,Math.min(2,Number(cfg.knockouts)||0)),top:Number(cfg.top)||0,bottom:Number(cfg.bottom)||0};
    }
   }
  }else if(Array.isArray(base?.encounters))info.teams=(base.clubs||[]).map(c=>String(c.name||'').trim()).filter(Boolean);
  const ko=new Map();for(const {state:st} of own){if(st.assignments||Array.isArray(st.encounters)||!st.matches?.length)continue;const key='ko'+(Number(st._scsGroupKnockoutStage??0)+1);if(!ko.has(key)||ko.get(key).provisional)ko.set(key,{key,provisional:st.schedulePreview===true||(st._scsGroupKnockoutStage==null&&st.live!==true&&!Object.keys(st.results||{}).length),formed:!st.unseeded,chart:(()=>{try{return window.SCSTournament?.publicChart?.(st,cards.filter(c=>c.state===st))||null;}catch(_){return null;}})(),champion:typeof st.champion==='string'&&st.champion.trim()?st.champion:null,runnerUp:typeof st.runnerUp==='string'&&st.runnerUp.trim()?st.runnerUp:null});}
  info.knockouts=[...ko.values()].sort((a,b)=>a.key.localeCompare(b.key));return info;
 });
 const matches=cards.map(c=>{
  const st=c.state,m=c.fixture;
  const view={kind:c.kind==='group'?'group':c.kind==='team'?'team':'ko'+(Number(st._scsGroupKnockoutStage??0)+1)};
  if(c.kind==='group'){
   const slots=[m.a,m.b].map(a=>/^\d+:\d+$/.test(String(a))?String(a).split(':').map(Number):null);
   if(slots.every(Boolean)&&slots[0][0]===slots[1][0]){view.group=slots[0][0];view.slots=slots.map(a=>a[1]);}
  }else if(c.kind==='knockout'&&!st.unseeded){
   view.node=String(m.id);view.round=SCSSharedMatchCenter.knockoutStage(st.matches,m);
   view.sources=[m.a,m.b].map(a=>/^[WL]/.test(String(a))?{node:String(a).slice(1),outcome:String(a)[0]==='W'?'winner':'loser'}:null);
   view.final=view.round==='Final'&&!m.third;
  }
  return {stage:c.kind==='knockout'?'Knockout':c.kind==='team'?'Team matches':'Group stage',
   event:c.event.title||'Event',label:c.label,names:c.names,sets:Array.isArray(c.score)?[c.score]:SCSSharedMatchCenter.cardScore(c.score),
   court:Number(c.court)||null,winner:c.winner==='left'?0:c.winner==='right'?1:null,color:c.scheduleColor,
   status:c===next?'next':c.status==='ready'&&!c.assigned?'waiting':c.status,view,
   ...(!st.schedulePreview&&st._scsCloudTournamentId?{sourceId:st._scsCloudTournamentId,sourceMatch:String(c.matchId)}:{})};
 });
 return {matches,events};
}
// One publishing session per shared tournament. Only public match fields leave the app.
const sharingPrefix='scs_schedule_publish_v30:',sharingJobs=new Set();
function sharingKey(id){return sharingPrefix+autoOwner()+'|'+id;}
function sharingGet(key){try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}}
function sharingSave(key,link){
 if(link)localStorage.setItem(key,JSON.stringify(link));else localStorage.removeItem(key);
 window.dispatchEvent(new CustomEvent('scs-player-link',{detail:key}));
}
const viewerURL=token=>'https://scs-app.com/Viewer/#'+token;
// Reuse the publisher's existing link; never publish or fetch a new token from a live card.
function playerViewerLink(id){
 if(!id||!authGetUser()?.id||!getMyClub()?.id)return '';
 const link=sharingGet(sharingKey(id));
 return link&&String(link.id)===String(id)&&link.expires>Date.now()&&link.publisher&&/^[a-f0-9]{64}\.[a-f0-9]{64}$/.test(link.token||'')?viewerURL(link.token):'';
}

const scheduleDone=p=>p.status==='completed'||p.completed===true;
async function sharingDigest(value){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
async function syncPlayerLink(key){
 if(sharingJobs.has(key))return;
 const state=sharingGet(key);
 if(!state||state.expires<=Date.now()||key!==sharingKey(state.id)||!state.publisher)return;
 sharingJobs.add(key);
 const current=()=>key===sharingKey(state.id)&&sharingGet(key)?.revision===state.revision;
 try{
  if(!navigator.onLine)throw Error('Offline. Updates will resume when connected.');
  await SCSTournamentLocal.ready();
  if(!current())return;
  const context=SCSTournamentLocal.automaticEventContext({_scsParentTournamentId:state.id,_scsClientTournamentId:'schedule'},true);
  if(!context||context.parent._scsCloudTournamentId!==state.id)return;
  const {parent,rows,sessions}=context;
  if(!parent.events?.length)return;
  if(parent.events.some(e=>!rows.some(x=>x.event.id===e.id&&x.state._scsGroupKnockoutStage==null))){
   const warning='Waiting for all events to sync. Players still see the last shared schedule.';
   if(state.warning!==warning)sharingSave(key,{...state,warning});
   return;
  }
  const snapshot=playerScheduleSnapshot(parent,rows,sessions);
  if(!snapshot.matches.length)return;
  const body={title:parent.title,completed:scheduleDone(parent),...snapshot};
  const digest=await sharingDigest(body);
  if(!current())return;
  if(digest===state.digest){if(state.warning)sharingSave(key,{...state,warning:''});return;}
  const response=await fetch(WORKER_URL+'/v2/schedule/manage',{method:'POST',headers:{'Content-Type':'application/json','X-SCS-App':'tournaments'},signal:AbortSignal.timeout(15000),
   body:JSON.stringify({...body,action:'sync',clubId:getMyClub().id,userAccountId:authGetUser().id,sessionToken:_getLocalToken(),tournamentId:state.id,publisher:state.publisher,revision:state.revision})});
  const result=await response.json();
  if(!current())return;
  if([410,409,403,401].includes(response.status)){sharingSave(key,{...state,publisher:null,warning:'Sharing paused on this device. Publish again to reconnect.'});return;}
  if(!response.ok||!result.revision)throw Error('Update pending. Check your connection.');
  sharingSave(key,{...state,digest,retries:0,revision:result.revision,expires:result.expires,time:result.time,warning:''});
 }catch(error){
  if(current()){
   const retries=(state.retries||0)+1;
   sharingSave(key,{...state,retries,warning:'Schedule update pending. Check your connection.'});
   if(retries<=4&&navigator.onLine)setTimeout(queuePlayerUpdates,3000*2**retries);
  }
 }finally{sharingJobs.delete(key);}
}
let shareTimer=0;
function queuePlayerUpdates(){
 if(shareTimer||document.hidden)return;
 shareTimer=setTimeout(()=>{
  shareTimer=0;
  const prefix=sharingPrefix+autoOwner()+'|';
  for(let i=0;i<localStorage.length;i++){
   const key=localStorage.key(i);
   if(!key?.startsWith(prefix))continue;
   if(sharingGet(key)?.expires<=Date.now()){sharingSave(key,null);continue;}
   if(sharingJobs.has(key)){queuePlayerUpdates();continue;}
   if(navigator.locks)navigator.locks.request(key,{ifAvailable:true},lock=>lock&&syncPlayerLink(key));
   else syncPlayerLink(key);
  }
 },1800);
}
for(const name of ['online','scs-live-match-state','scs-local-match-approved','scs-tournament-sync-status','pageshow'])window.addEventListener(name,queuePlayerUpdates);
document.addEventListener('visibilitychange',queuePlayerUpdates);
function mountPlayerLink(host,config,prepare,expanded=false){
 const box=document.createElement('details');box.className='ts-publish'+(expanded?'':' scs-tournament-setting-card scs-compact-setting');box.open=expanded;
 box.innerHTML='<summary class="ts-link-head scs-compact-setting-summary"><svg class="scs-setting-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 14h2m4 0h2m-8 3h2"/></svg><span class="scs-compact-setting-copy"><strong>Tournament Schedule</strong></span><svg class="scs-compact-setting-chevron" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></summary><div class="ts-link-body"><button type="button">Publish Schedule</button><div class="ts-link-actions" hidden><input readonly aria-label="Tournament schedule link"><button type="button">Copy link</button><button type="button">Share</button></div><button type="button">Stop sharing</button><p role="status"></p></div>';
 host.append(box);
 const [publish,copy,share,revoke]=box.querySelectorAll('button'),input=box.querySelector('input'),note=box.querySelector('[role=status]');
 const source=config.parentState(),key=sharingKey(source?._scsCloudTournamentId||source?.id);
 function show(){
  const link=sharingGet(key),active=!!playerViewerLink(source?._scsCloudTournamentId||source?.id);
  input.value=active?viewerURL(link.token):'';input.parentElement.hidden=!active;revoke.hidden=!active;
  publish.textContent=active?'Update now':'Publish Schedule';
  note.textContent=link?.warning||(active?'Last sent '+new Date(link.time).toLocaleTimeString()+' · Expires '+new Date(link.expires).toLocaleDateString():link?'Link expired. Publish to create a new link.':'Link valid for 7 days after the last update.');
 }
 show();
 const repaint=e=>{if(!box.isConnected){window.removeEventListener('scs-player-link',repaint);return;}if(e.detail===key)show();};
 window.addEventListener('scs-player-link',repaint);
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(input.value);note.textContent='Link copied.';}catch{input.focus();input.select();note.textContent='Select and copy the link above.';}};
 share.hidden=!navigator.share;
 share.onclick=()=>navigator.share({title:'Tournament Schedule',url:input.value}).catch(error=>{if(error.name!=='AbortError')note.textContent='Use Copy link to share.';});
 async function send(action){
  const parent=config.parentState(),clubId=getMyClub()?.id,userAccountId=authGetUser()?.id,tournamentId=parent?._scsCloudTournamentId||parent?.id;
  if(!tournamentId||!clubId||!userAccountId||key!==sharingKey(tournamentId))return;
  if(action==='revoke'&&!confirm('Stop sharing? The current link will stop working.'))return;
  publish.disabled=revoke.disabled=true;note.textContent='Please wait…';
  try{
   let snapshot={};
   if(action==='publish'){
    snapshot=await prepare();
    if(!snapshot.matches.length)throw Error('No matches to share yet.');
    if(!confirm('Share '+snapshot.matches.length+' matches, draws and approved results from '+parent.title+' and future updates, including planned fixtures and player names, with anyone who has the link?')){note.textContent='Publication cancelled.';return;}
   }
   const current=config.parentState();
   if(!box.isConnected||clubId!==getMyClub()?.id||userAccountId!==authGetUser()?.id||tournamentId!==(current?._scsCloudTournamentId||current?.id))throw Error('Tournament changed. Reopen Settings.');
   const editorGrant=window.SCSEventEditor?.proofFor?.(current);
   const body={title:current.title,completed:scheduleDone(current),...snapshot};
   const response=await fetch(WORKER_URL+'/v2/schedule/manage',{method:'POST',headers:{'Content-Type':'application/json','X-SCS-App':'tournaments'},signal:AbortSignal.timeout(20000),body:JSON.stringify({action,clubId,userAccountId,tournamentId,editorGrant,sessionToken:_getLocalToken(),...body})});
   const data=await response.json();
   if(!response.ok)throw Error(data.error||'Could not change schedule sharing.');
   if(action==='revoke'){sharingSave(key,null);show();note.textContent='Sharing stopped.';return;}
   if(!data.token||!data.publisher||!data.revision)throw Error('Install the V2 schedule Worker first.');
   sharingSave(key,{id:tournamentId,token:data.token,publisher:data.publisher,revision:data.revision,time:data.time,expires:data.expires,digest:await sharingDigest(body)});
   show();queuePlayerUpdates();
  }catch(error){note.textContent=error.message;}
  finally{publish.disabled=revoke.disabled=false;}
 }
 publish.onclick=()=>send('publish');revoke.onclick=()=>send('revoke');
 return {box,dispose:()=>window.removeEventListener('scs-player-link',repaint)};
}
// Open the same publishing card from the live tournament tile without adopting
// another tournament into the editing workspace or navigating to Settings.
let playerLinkOpening=false;
async function openPlayerLinkPopup(id,trigger){
 if(playerLinkOpening||document.getElementById('scsPlayerLinkPopup'))return;
 const account=authGetUser()?.id,club=getMyClub()?.id,token=_getLocalToken();
 const current=()=>!!account&&!!club&&!!token&&authGetUser()?.id===account&&getMyClub()?.id===club&&_getLocalToken()===token;
 if(!current()||!id)return;
 playerLinkOpening=true;
 const end=window.ScsApi?.loading?.indicator?.('Checking player schedule…')||(()=>{});
 let parent;
 async function confirmed(){
  if(!current()||navigator.onLine===false)throw Error('Connect and sign in to publish the player schedule.');
  await SCSTournamentLocal.ready();
  if(!await SCSTournamentLocal.pullShared({id}))throw Error('Could not refresh the tournament. Please retry.');
  await SCSLiveMatches.refresh(true);
  if(!current())throw Error('Account or club changed. Reopen Live Viewer.');
  const context=SCSTournamentLocal.automaticEventContext({_scsParentTournamentId:id,_scsClientTournamentId:'schedule'},true);
  if(!context?.parent?._scsMainTournament||String(context.parent._scsCloudTournamentId)!==String(id))throw Error('The published tournament is not available. Refresh and retry.');
  return context;
 }
 try{
  const context=await confirmed();parent=context.parent;
  end();
  // Reuse the existing tournament admin authorization, including the PIN only
  // when no valid access grant is already available. The Worker also checks it.
  if(!await window.SCSEventEditor?.enterOverview?.(parent)||!current())return;
  const home=document.getElementById('scsTournamentManager');
  if(!home||home.hidden||!home.getClientRects().length)return;
  const overlay=document.createElement('div');overlay.id='scsPlayerLinkPopup';overlay.className='scs-court-popup-overlay';
  const dialog=document.createElement('section');dialog.className='scs-court-popup';dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label','Tournament schedule sharing');
  dialog.style.background='var(--scs-ui-surface,#192e42)';dialog.style.color='var(--scs-ui-text,#f5f7ff)';
  const mounted=mountPlayerLink(dialog,{parentState:()=>parent},async()=>{
   const fresh=await confirmed();
   if(!overlay.isConnected||!current())throw Error('Reopen Live Viewer to publish.');
   parent=fresh.parent;
   if(!parent.events?.length||parent.events.some(e=>!fresh.rows.some(r=>String(r.event.id)===String(e.id)&&r.state._scsGroupKnockoutStage==null)))throw Error('Waiting for all events to sync. Please retry.');
   return playerScheduleSnapshot(parent,fresh.rows,fresh.sessions);
  },true);
  mounted.box.style.margin='0 0 12px';
  const done=document.createElement('button');done.type='button';done.className='scs-court-popup-cancel';done.textContent='Done';
  const close=()=>{if(mounted.box.querySelector('button')?.disabled)return;mounted.dispose();overlay.remove();if(trigger?.isConnected)trigger.focus();};
  done.onclick=close;dialog.append(done);overlay.append(dialog);containPopupFocus(overlay);
  overlay.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close();}});
  document.body.append(overlay);mounted.box.querySelector('button')?.focus();
 }catch(error){if(current())alert(error.message||'Could not open player schedule sharing.');}
 finally{playerLinkOpening=false;end();}
}
function openSchedule(overlay,form,parent,trigger){
 const account=()=>JSON.stringify([authGetUser()?.id,getMyClub()?.id]),owner=account(),top=overlay.scrollTop;
 const page=document.createElement('section');page.className='ts-page';
 page.innerHTML='<header class="ts-bar"><button aria-label="Back" type="button">‹</button><strong>Tournament Schedule</strong><button aria-label="Refresh schedule" type="button">↻</button></header><h2>'+esc(parent.title)+'</h2><div class="ts-filters"><select aria-label="Event"></select><select aria-label="Court"></select><input type="search" aria-label="Search players" placeholder="Search players"></div><div class="ts-tabs">'+['All','Live','Upcoming','Completed'].map(x=>'<button type="button">'+x+'</button>').join('')+'</div><p role="status">Loading matches…</p><div class="ts-results"></div>';
 form.hidden=true;overlay.append(page);overlay.scrollTop=0;
 const [back,refresh]=page.querySelectorAll('header button'),[event,court]=page.querySelectorAll('select'),search=page.querySelector('input'),tabs=[...page.querySelectorAll('.ts-tabs button')],notice=page.querySelector('p'),out=page.querySelector('.ts-results');
 let mode=0,rows=[],sessions=[],cards=[],pending=false,initial=true,frame=0;
 const active=()=>page.isConnected&&owner===account();
 function close(){
  clearInterval(timer);cancelAnimationFrame(frame);window.removeEventListener('scs-live-match-state',update);window.removeEventListener('scs-tournament-theme-change',update);page.removeEventListener('keydown',escape);
  page.remove();form.hidden=false;overlay.scrollTop=top;trigger.focus({preventScroll:true});
 }
 function escape(e){if(e.key==='Escape'){e.stopPropagation();close();}}
 function choices(select,title,values){
  const old=select.value;select.replaceChildren(new Option(title,''));
  for(const [value,text] of values)select.add(new Option(text,value));
  if([...select.options].some(o=>o.value===old))select.value=old;
 }
 function paint(){
  tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===mode)));
  const q=search.value.trim().toLowerCase();
  const all=cards.filter(c=>(!event.value||String(c.event.id)===event.value)&&(!court.value||String(c.court)===court.value)&&(!q||c.names.join(' ').toLowerCase().includes(q)));
  const done=all.filter(c=>c.status==='finished').length;
  const visible=all.filter(c=>!mode||(mode===1?c.status==='playing':mode===3?c.status==='finished':!['playing','finished','approval'].includes(c.status)));
  const next=cards.find(c=>c.status==='ready'&&!c.reason);
  let html='<div class="ts-count">'+done+' of '+all.length+' matches completed<progress max="'+(all.length||1)+'" value="'+done+'"></progress></div>';
  for(const phase of [0,1]){
   const part=visible.filter(c=>c.phase===phase);if(!part.length)continue;
   html+='<h3>'+(phase?'Knockout':part.every(c=>c.kind==='team')?'Team matches':'Group stage')+'</h3>'+part.map(c=>scheduleCard(c,next)).join('');
  }
  if(!visible.length)html+='<p>'+(cards.length?'No matches match these filters.':'No matches scheduled yet.')+'</p>';
  out.innerHTML=html;
  if(initial&&visible.length){
   initial=false;const target=out.querySelector('[data-phase=playing]')||out.querySelector('[data-phase=next]');
   if(target&&target.getBoundingClientRect().bottom>overlay.getBoundingClientRect().bottom)overlay.scrollTop+=target.getBoundingClientRect().top-overlay.getBoundingClientRect().top-100;
  }
 }
 function rebuild(){
  if(!active())return;
  cards=scheduleRows(parent,rows,sessions);
  const numbers=new Set(cards.map(c=>Number(c.court)).filter(Boolean));
  for(let i=1;i<=Math.min(256,positive(parent.courtCount));i++)numbers.add(i);
  choices(court,'All courts',[...numbers].sort((a,b)=>a-b).map(n=>[n,'Court '+n]));
  paint();
 }
 function update(){
  if(frame||pending||!active())return;
  frame=requestAnimationFrame(()=>{
   frame=0;if(!active()||pending)return;
   const prior=new Set(cards.filter(c=>c.status==='finished').map(c=>c.key));
   rebuild();
   // A newly approved result may unlock the next round or form a new bracket.
   if(cards.some(c=>c.status==='finished'&&!prior.has(c.key)))load();
  });
 }
 async function load(){
  if(pending||!active())return;
  pending=true;refresh.disabled=true;
  try{
   const club='club_id=eq.'+encodeURIComponent(getMyClub().id);
   const [a,b]=await Promise.allSettled([sbGet('tournaments',club+'&status=in.(draft,live,completed)&select=id,format,state,updated_at'),sbGet('sessions',club+'&status=in.(live,completed)&started_by=eq.__SCS_TOURNAMENT_COURT_CENTER__&order=updated_at.desc&select=id,status,club_id,started_by,rounds_data,updated_at')]);
   if(!active())return;
   if(a.status==='rejected')throw a.reason;
   rows=a.value||[];if(b.status==='fulfilled')sessions=b.value||[];
   const latest=rows.find(r=>r.state?._scsMainTournament&&[r.id,r.state.id,r.state._scsClientTournamentId].some(id=>id&&[parent.id,parent._scsClientTournamentId,parent._scsCloudTournamentId].includes(id)));
   if(latest?.state.events)parent={...parent,...latest.state};
   choices(event,'All events',(parent.events||[]).map(e=>[e.id,e.title]));
   rebuild();notice.textContent=!navigator.onLine||b.status==='rejected'?'Showing saved data. Live updates may be delayed.':'';
  }catch(error){console.warn('Tournament Schedule',error);notice.textContent='Could not refresh the schedule. Tap ↻ to retry.';}
  finally{pending=false;refresh.disabled=false;}
 }
 const timer=setInterval(()=>{if(!active()){close();return;}if(!document.hidden&&navigator.onLine)window.SCSLiveMatches?.refresh?.()?.catch(()=>{notice.textContent='Live updates delayed. Tap ↻ to retry.';});},20000);
 window.addEventListener('scs-live-match-state',update);window.addEventListener('scs-tournament-theme-change',update);
 page.addEventListener('keydown',escape);back.onclick=close;refresh.onclick=load;
 event.onchange=court.onchange=search.oninput=()=>{initial=false;paint();};
 tabs.forEach((b,i)=>b.onclick=()=>{mode=i;initial=false;paint();});
 back.focus({preventScroll:true});load();
}

window.SCSTournamentCourts={playerViewerLink,openPlayerLinkPopup,openSchedule,eventProgressMarkup,rememberEventProgress,courtReferenceModel,courtReferenceMarkup,compactEventControls,mountEventIassign,iAssignOwnsEvent,iAssignCanSend,pauseForRecovery,eventCourtColor,mount,model,assignmentModel,matchList,progressModel,progressMarkup,workloadModel,modeMarkup,durationMinutes,ruleSignature,durationSetting};
})();
