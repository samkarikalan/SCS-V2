/* V37: editable OCR entries and player/club parsing; input-driven knockout draw. OCR reads text; the organizer confirms teams and connections. */
window.SCSCreateKnockoutTournament=function(){'use strict';
var groupConfirmFn=null,groupConfirmBusy=false;var instanceDisposed=false;var layoutEditorContext=null,layoutEditorResizeObserver=null;var savedPatternEditing=false;var koRenderRevision=0;var viewerMode=false;var assistStep=0,assistSaved=false,draw=null,readonly=false,selected=null,saveFn=null,assignFn=null,clearFn=null,root=null,scanImage=null,scanText='',scanBusy=false,scanRecognition=null,zoom=1,panX=0,panY=0,gesture=null,byeSelection=null,lastLiveRenderSignature='',groupChildMode=false;
var LOCAL_TOURNAMENT_KEY='scs_knockout_tournament_v94';
/* V291: one parent knockout tournament with independent event draws. The original
   knockout generator, bracket and match center remain the event implementation. */
var mixedParentContext=null;
var KO_MAIN_KEY='scs_knockout_multi_event_v1',koMain=null,koActiveId=null,koHome=false;
function koId(){return 'ko-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9)}
function koReadMain(){try{return JSON.parse(localStorage.getItem(KO_MAIN_KEY)||'null')}catch(_){return null}}
function koSaveMain(localOnly=false){
 if(!koMain||readonly||koMain.status==='completed')return;if(mixedParentContext){if(!localOnly)mixedParentContext.onSaveParent(koMain);return;}
 koMain._scsMainTournament=true;koMain._scsTournamentFormat='knockout';
 koMain._scsClientTournamentId=koMain._scsClientTournamentId||koMain.id;
 localStorage.setItem(KO_MAIN_KEY,JSON.stringify(koMain));
 if(localOnly)return;
 if(window.SCSTournamentLocal?.isPublishedTournament?.(koMain)&&window.SCSEventEditor&&!SCSEventEditor.proofFor(koMain))return;
 if(typeof window.scsQueueTournamentCloudSave==='function')window.SCSTournamentStore.queue('knockout',koMain);
}
// Remembering the last opened event is optional navigation state. A local
// write failure must not prevent the selected event workspace from opening.
function koRememberOpenedEvent(parent,eventId){
 queueMicrotask(function(){if(koMain!==parent||koActiveId!==eventId)return;try{koSaveMain(true)}catch(error){console.warn('Could not remember the opened event:',error);}});
}
async function koOpenHomeEvent(id,section){
 const host=root,item=koMain?.events?.find(e=>String(e.id)===String(id));
 let status=host?.querySelector('[data-ko-open-status]');
 if(!status&&host){status=document.createElement('p');status.dataset.koOpenStatus='';status.setAttribute('role','alert');status.style.cssText='padding:12px;border:1px solid #c48d55;border-radius:8px;line-height:1.5;overflow-wrap:anywhere';const home=host.querySelector('.scs-team-event-home');(home||host).prepend(status);}
 if(status){status.hidden=false;status.textContent='Opening '+(item?.title||'event')+'…';}
 try{
  if(!item)throw Error('This event is no longer in the server tournament.');
  const serverEvent=await window.SCSTournamentLocal?.ensureEvent(koMain,{...item,format:item.format||'knockout'});if(serverEvent){window.scsCacheDownloadedTournament?scsCacheDownloadedTournament(koEventKey(item.id),serverEvent):localStorage.setItem(koEventKey(item.id),JSON.stringify(serverEvent));if(item.format==='group'){if(window.scsCacheDownloadedTournament)scsCacheDownloadedTournament('scs_group_event_'+item.id,serverEvent);else localStorage.setItem('scs_group_event_'+item.id,JSON.stringify(serverEvent));};}
  if(item.format==='group'&&typeof window.SCSGroupTournament?.openMixedEvent!=='function')throw Error('The Group event module has not loaded. Reload the app and retry.');
  if(item.format==='group'){const saved=koEventLoad(item.id),choice=await ScsApi.events.chooseEventStage(item,saved);if(choice===null){if(status)status.hidden=true;return;}SCSGroupTournament.setStageScope(choice,item.id);koOpenTournamentEvent(item.id,choice==='group'?(section||(saved?.started?'flowchart':'main')):'stage-shell');if(choice!=='group'){await SCSGroupTournament.openEventStage(choice,section==='match'?'match':'draw');if(section==='main')SCSTournament.switchTournamentTab('main');}}else koOpenTournamentEvent(item.id,section||(koEventLoad(item.id)?.live?'flowchart':'main'));
  if(status)status.hidden=true;
 }catch(error){
  if(host)host.hidden=false;
  const group=document.getElementById('scsGroupTournament');if(group&&!group.hidden){window.SCSEventCourtPool?.dispose(group);group.hidden=true;}
  koHome=true;
  if(status){status.hidden=false;status.textContent='Could not open '+(item?.title||'event')+': '+(error.message||String(error))+' · V965-R2';}
  window.ScsApi?.events?.swipeViews?.failed?.(host);console.error('Open tournament event failed:',error);
 }
}
function koIsGroup(id){return !!(koMain&&koMain.events.some(function(e){return e.id===id&&e.format==='group'}))}
function koOpenGroupEvent(id,tab){
 if(readonly||viewerMode||koMain.status==='completed'){if(root)root.hidden=true;SCSGroupTournament.openLive(koEventLoad(id)||{});SCSGroupTournament.openSection(tab==='match'?'match':tab==='flowchart'?'tournament':'event');return}
 var event=koMain.events.find(function(e){return e.id===id});koActiveId=id;koMain.activeEventId=id;const selectedParent=koMain;root.hidden=true;
 SCSGroupTournament.openMixedEvent(koMain,event,koEventLoad(id),function(state){
  state._scsParentTournamentId=koMain._scsClientTournamentId||koMain.id;state._scsParentTournamentTitle=koMain.title;state._scsEventFormat='group';state._scsParentFormat=mixedParentContext?'group':'knockout';
  localStorage.setItem(koEventKey(id),JSON.stringify(state));event.teams=(state.teamDrafts||[]).length;event.matches=(state.matches||[]).length;event.completed=(state.matches||[]).filter(function(m){return m.status==='approved'}).length;koSaveMain(true);
 },function(){koShowHome()},tab);
 koRememberOpenedEvent(selectedParent,id);
}
function koEventKey(id){return 'scs_knockout_event_'+id}
function koDraftKey(){return ASSIST_DRAFT_KEY+(koActiveId?'-'+koActiveId:'')}
// Preserve each team member's registered identity in the saved event state.
// Entry labels alone are insufficient to restore level, gender and sub-club.
function preserveTeamPlayerDetails(d){
 // Saved player metadata is authoritative: never rebuild it from team labels.
 if(!d||!Array.isArray(d.entries))return d;
 var roster=Array.isArray(d.selectedPlayerDetails)?d.selectedPlayerDetails.slice():[];
 var keyOf=function(p){return String(p&&(p.playerId||p.id)||'')+'|'+String(p&&(p.player||p.name)||'').trim().toLocaleLowerCase()+'|'+String(p&&(p.subClubId||p.subClub)||'')};
 var known=new Set(roster.map(keyOf));
 d.entries.forEach(function(entry){
  if(!Array.isArray(entry.playerDetails))return;
  entry.playerDetails.forEach(function(p){
   if(!p||typeof p!=='object'||!(p.level!=null||p.subClub||p.subClubId||p.playerId))return;
   var key=keyOf(p);
   if(!known.has(key)){roster.push(p);known.add(key)}
  });
 });
 if(roster.length)d.selectedPlayerDetails=roster;
 return d;
}
function koEventLoad(id){try{return preserveTeamPlayerDetails(JSON.parse(localStorage.getItem(koEventKey(id))||'null'))}catch(_){return null}}
function koSyncEvent(d){if(koIsGroup(koActiveId))return;preserveTeamPlayerDetails(d);if(!koMain||!koActiveId||readonly)return;var item=koMain.events.find(function(e){return e.id===koActiveId});if(!item)return;d._scsKoMainId=koMain.id;d._scsKoMainTitle=koMain.title;d._scsKoEventId=koActiveId;d._scsParentTournamentId=koMain._scsClientTournamentId||koMain.id;d._scsParentTournamentTitle=koMain.title;d._scsParentFormat=mixedParentContext?'group':'knockout';d._scsEventFormat='knockout';item.title=d.title||item.title;item.playersPerEntry=d.playersPerEntry===1?1:2;item.matches=(d.matches||[]).length;item.completed=Object.keys(d.results||{}).length;var finalResult=koCompletion(d);item.status=d.status==='completed'?'completed':'active';item.champion=finalResult?finalResult.winner:null;item.runnerUp=finalResult?koFinalStanding(d).runner:null;item.teams=(d.entries||[]).length;item.updatedAt=Date.now();koMain.activeEventId=koActiveId;koSaveMain(true);localStorage.setItem(koEventKey(koActiveId),JSON.stringify(d))}
function localTournamentLoad(){try{if(koMain&&koActiveId){var event=koEventLoad(koActiveId);if(event)return event}var x=JSON.parse(localStorage.getItem(LOCAL_TOURNAMENT_KEY)||'null');return x&&x.matches&&x.matches.length?preserveTeamPlayerDetails(x):null}catch(_){return null}}
function koCompletion(d){if(!d||!Array.isArray(d.matches))return null;var f=d.matches.find(function(m){return m.final&&!m.third})||d.matches.filter(function(m){return !m.third}).slice(-1)[0];var r=f&&d.results&&d.results[f.id];return r&&r.winner?{matchId:f.id,winner:r.winner}:null;}
function koFinalStanding(d){var c=koCompletion(d);if(!c)return null;var result=d.results&&d.results[c.matchId];return {winner:c.winner,runner:result&&result.loser||'Pending'};}
// Final approval determines standings; only the user may mark an event completed.
function koUpdateCompletion(d){var c=koFinalStanding(d);if(c){d.champion=c.winner;d.runnerUp=c.runner;}}
function koMarkTournamentCompleted(){
 if(readonly||!draw||draw.status==='completed'||(koMain&&koMain.status==='completed'))return;
 var f=koFinalStanding(draw);
 if(!f){alert('Approve the Final result before completing this event.');return;}
 if(!confirm('Mark this tournament event as completed?'))return;
 draw.status='completed';draw.completed=true;draw.champion=f.winner;draw.runnerUp=f.runner;draw.completedAt=new Date().toISOString();
 localTournamentSave(draw).then(function(){render()}).catch(function(e){alert(e&&e.message||'Unable to save completion');});
}
// Event home uses the saved roster, never guessed player details.
function koEventPlayerRows(state,team){
 var names=String(team||'').split(/\s*[\/／・·]\s*/).filter(Boolean);
 var roster=Array.isArray(state&&state.selectedPlayerDetails)?state.selectedPlayerDetails:[];
 return names.map(function(name){
  var rec=roster.find(function(p){return String(p.player||p.name||'').trim()===name.trim()})||{};
  var gender=String(rec.gender||'').toLowerCase(),female=/female|woman|lady|women|^f$/.test(gender);
  var level=Number(rec.level),levelText=level>=1&&level<=5?(female?'L':'M')+level:'—';
  return '<div class="scs-ko-home-player"><span class="scs-ko-home-gender">'+(gender?'<img src="'+(female?'female.png':'male.png')+'" class="gender-icon" alt="'+(female?'Female':'Male')+'">':'')+'</span><strong>'+esc(name)+'</strong><span class="scs-ko-home-level">'+esc(levelText)+'</span><small>'+esc(rec.subClub||'')+'</small></div>';
 }).join('');
}
function koEventHomeDetails(state){
 var standing=koFinalStanding(state),complete=state&&state.status==='completed';
 if(!complete||!standing)return '';
 return '<div class="scs-ko-home-standings"><div class="scs-ko-home-place"><span>🏆 Winner</span>'+koEventPlayerRows(state,standing.winner)+'</div><div class="scs-ko-home-place"><span>🥈 Runner-up</span>'+koEventPlayerRows(state,standing.runner)+'</div></div>';
}
async function koCompleteMainTournament(){
 if(readonly||!koMain||koMain.status==='completed')return;
 if(!koMain.events.length||!koMain.events.every(function(e){return koEventCompleted(e.id)}))return;
 if(!confirm('Mark the entire tournament as completed?'))return;
 var completed=Object.assign({},koMain,{status:'completed',completedAt:new Date().toISOString(),_scsMainTournament:true,_scsClientTournamentId:koMain._scsClientTournamentId||koMain.id});
 try{
  if(!window.SCSTournamentStore||typeof window.SCSTournamentStore.save!=='function')throw new Error('Tournament server save is unavailable.');
  await window.SCSTournamentStore.save('knockout',completed);
  koMain=completed;
  localStorage.setItem(KO_MAIN_KEY,JSON.stringify(koMain));
  koHomeRender();
 }catch(e){alert('Tournament completion could not be saved. '+(e&&e.message||''));}
}

function localTournamentSave(d){if(readonly)return Promise.resolve(d);try{koUpdateCompletion(d);preserveTeamPlayerDetails(d);if(d&&d._scsGroupEventId!=null&&d._scsGroupKnockoutStage!=null){localStorage.setItem('scs_group_knockout_'+d._scsGroupEventId+'_'+d._scsGroupKnockoutStage,JSON.stringify(d));return Promise.resolve(d)}if(readonly)return Promise.resolve(d);koSyncEvent(d);if(koMain){d._scsKoMainId=koMain.id;d._scsKoMainTitle=koMain.title;d._scsKoEventId=koActiveId;d._scsParentTournamentId=koMain._scsClientTournamentId||koMain.id;d._scsParentTournamentTitle=koMain.title;d._scsParentFormat=mixedParentContext?'group':'knockout';}if(!koMain)localStorage.setItem(LOCAL_TOURNAMENT_KEY,JSON.stringify(d));if(typeof window.scsQueueTournamentCloudSave==='function')window.SCSTournamentStore.queue('knockout',d);return Promise.resolve(d)}catch(e){return Promise.reject(e)}}
async function koSaveCloudNow(d,context){
 preserveTeamPlayerDetails(d);
 if(d&&d._scsGroupEventId!=null&&d._scsGroupKnockoutStage!=null)return 'group-child';
 if(typeof window.dbSaveTournamentState!=='function')return;
 const parent=context?context.parent:koMain,eventId=context?context.eventId:koActiveId;
 if(parent&&eventId){d._scsKoMainId=parent.id;d._scsKoMainTitle=parent.title;d._scsKoEventId=eventId;d._scsParentTournamentId=parent._scsClientTournamentId||parent.id;d._scsParentTournamentTitle=parent.title;}
 var id=await window.SCSTournamentStore.save('knockout',d);
 if(id&&koMain===parent&&koActiveId===eventId&&draw===d)koSyncEvent(d);
 return id;
}
let koManualSaveBusy=false;
async function koSaveProgressNow(){
 if(savedPatternEditing&&byeSelection)return confirmByeSelection();
 if(readonly||!draw||koManualSaveBusy)return;
 const target=draw,context={parent:koMain,eventId:koActiveId},targetGroupChild=groupChildMode;
 const button=root?.querySelector('[data-ko-save-progress]');
 const indicator=root?.querySelector('[data-ko-save-progress-status]');
 koManualSaveBusy=true;if(button)button.disabled=true;
 if(indicator)indicator.textContent=(typeof t === 'function' ? t('scsSaving') : "Saving…");
 try{
  if(window.SCSCourtCenter?.tournamentGame&&Array.isArray(draw.matches))draw.matches.forEach(m=>koCaptureMatchScore(m.id,SCSCourtCenter.tournamentGame(m.id,draw)));
  await localTournamentSave(target);
   const id=targetGroupChild?'group-child':await koSaveCloudNow(target,context);
  if(!id)throw Error('Server did not confirm save; local copy retained.');
  if(indicator)indicator.textContent=window.SCSTournamentLocal?SCSTournamentLocal.describe():'✓ Saved to server';return true;
 }catch(e){if(indicator)indicator.textContent='⚠ '+(e.message||'Server save failed; local copy retained.');return false;}
 finally{koManualSaveBusy=false;if(button)button.disabled=false;}
}
function koAdoptCloudEvent(state){
 preserveTeamPlayerDetails(state);
 if(!state||!state.matches)return false;
 koMainStart();
 var id=state._scsClientTournamentId||state._scsCloudTournamentId||koId();
 var event=koMain.events.find(function(e){return e.id===id});
 if(!event){event={id:id,title:state.title||'Knockout Event',teams:0,matches:0,completed:0};koMain.events.push(event)}
 koActiveId=id;koMain.activeEventId=id;koSaveMain();koSyncEvent(state);
 return true;
}
function koAdoptCloudMaster(state,eventStates){
 if(!state||!state._scsMainTournament)return false;
 koMain=JSON.parse(JSON.stringify(state));
 if(!Array.isArray(koMain.events))koMain.events=[];
 var allowed=new Set(koMain.events.map(function(event){return String(event.id)}));
 (Array.isArray(eventStates)?eventStates:[]).forEach(function(eventState){
  var id=String(eventState&&((eventState._scsKoEventId||eventState._scsGroupEventId||eventState._scsClientTournamentId))||'');
  if(id&&allowed.has(id))localStorage.setItem(koEventKey(id),JSON.stringify(preserveTeamPlayerDetails(eventState)));if(koMain.events.some(function(e){return String(e.id)===id&&e.format==='group'}))localStorage.setItem('scs_group_event_'+id,JSON.stringify(eventState));
 });
 localStorage.setItem(KO_MAIN_KEY,JSON.stringify(koMain));
 koActiveId=allowed.has(String(koMain.activeEventId||''))?koMain.activeEventId:(koMain.events[0]&&koMain.events[0].id)||null;
 koMain.activeEventId=koActiveId;
 return true;
}
function localTournamentClear(){try{if(koMain&&koActiveId)localStorage.removeItem(koEventKey(koActiveId));else localStorage.removeItem(LOCAL_TOURNAMENT_KEY)}catch(_){ }return Promise.resolve()}
function koEventCompleted(id){
 var data=koEventLoad(id);if(!data)return false;
 if(!koIsGroup(id))return data.status==='completed'&&!!koFinalStanding(data);
 if(!data.started||!data.matches||!data.matches.length||!data.matches.every(function(m){return m.status==='approved'}))return false;
 for(var stage=0;stage<Math.max(1,Math.min(2,Number(data.config&&data.config.knockouts)||1));stage++){
  var knockout=null;try{knockout=JSON.parse(localStorage.getItem('scs_group_knockout_'+id+'_'+stage)||'null')}catch(_){}
  if(!knockout||knockout.status!=='completed'||!koFinalStanding(knockout))return false;
 }return true;
}
function koMainStart(){koMain=koReadMain();if(!koMain){var legacy=null;try{legacy=JSON.parse(localStorage.getItem(LOCAL_TOURNAMENT_KEY)||'null')}catch(_){}koMain={id:koId(),title:legacy&&legacy.title||'Tournament',events:[],activeEventId:null};if(legacy&&legacy.matches&&legacy.matches.length){var id=preparedId||koId();koMain.events.push({id:id,title:legacy.title||'Knockout Event',matches:legacy.matches.length,completed:Object.keys(legacy.results||{}).length,teams:(legacy.entries||[]).length});koMain.activeEventId=id;localStorage.setItem(koEventKey(id),JSON.stringify(legacy))}koSaveMain()}if(!Array.isArray(koMain.events))koMain.events=[];koActiveId=koMain.events.some(function(e){return e.id===koMain.activeEventId})?koMain.activeEventId:(koMain.events[0]&&koMain.events[0].id)||null;koMain.activeEventId=koActiveId;koSaveMain()}
function koHomeRender(){if(root)root.dataset.assistOnly='false';
 if(koMain?.events?.length&&!koMain.events.some(e=>e.id===koActiveId)){koActiveId=koMain.events.some(e=>e.id===koMain.activeEventId)?koMain.activeEventId:koMain.events[0].id;koMain.activeEventId=koActiveId;}
 if(!root)return;
 if(!root._scsHomeEventDelegate){root._scsHomeEventDelegate=true;root.addEventListener('click',function(event){const button=event.target.closest('[data-ko-open-event]');if(!button||!koHome)return;event.preventDefault();event.stopImmediatePropagation();koOpenHomeEvent(button.dataset.koOpenEvent);},true);}
 ++koRenderRevision; // Cancel deferred event layout work when returning to the parent dashboard.
 const dashboardParent=koMain,dashboardContext=mixedParentContext;
 // The previous event may have been opened read-only. The parent status owns home permissions.
 if(viewerMode){close();return}readonly=!!(koMain&&koMain.status==='completed');
 koHome=true;tournamentActiveTab='main';if(root._scsEventCourtPool)root._scsEventCourtPool.active=false;
 var events=(koMain.events||[]).map(function(e){var saved=koEventLoad(e.id),finished=koCompletion(saved);return Object.assign({},e,saved&&e.format==='group'?{teams:Math.max((saved.teamDrafts||[]).length,Object.keys(saved.assignments||{}).length),matches:(saved.matches||[]).length,completed:(saved.matches||[]).filter(m=>m.status==='approved').length}:{},{status:koEventCompleted(e.id)?'completed':'active',champion:finished?finished.winner:e.champion,clubs:e.clubs||Array.from({length:Number(e.teams)||0},function(_,i){return 'Team '+(i+1)})})});
 window.ScsApi.events.mountHome(root,{onSelectEvent:id=>{koActiveId=id;koMain.activeEventId=id;},title:koMain.title||'Tournament',courtDashboard:{id:koMain._scsClientTournamentId||koMain.id,aliases:[koMain.id,koMain._scsClientTournamentId],courtCount:koMain.courtCount||koMain.numCourts,format:'knockout',parentState:()=>dashboardParent,storeCourtCount:(n,remote)=>{koMain.courtCount=n;if(remote)localStorage.setItem(KO_MAIN_KEY,JSON.stringify(koMain));else koSaveMain();},returnHome:()=>koShowHome(),openMatchCenter:async(id,stage)=>{await koOpenTournamentEvent(id,'match');if(stage!=null){await SCSGroupTournament.openKnockoutStage(stage);SCSTournament.switchTournamentTab('match');}},storeEventState:(e,s)=>{localStorage.setItem(koEventKey(e.id),JSON.stringify(s));if(e.format==='group')localStorage.setItem('scs_group_event_'+e.id,JSON.stringify(s));const item=dashboardParent.events.find(item=>item.id===e.id);if(item){item.teams=e.format==='group'?Math.max((s.teamDrafts||[]).length,Object.keys(s.assignments||{}).length):(s.entries||[]).length;item.matches=(s.matches||[]).length;item.completed=e.format==='group'?(s.matches||[]).filter(m=>m.status==='approved').length:Object.keys(s.results||{}).length;}if(dashboardContext)dashboardContext.onSaveParent(dashboardParent);else{localStorage.setItem(KO_MAIN_KEY,JSON.stringify(dashboardParent));/* Event summaries are derived locally; event edits do not write parent setup. */}},loadEventState:e=>koEventLoad(e.id)},events:events,activeEventId:koActiveId,viewOnly:readonly,navAttribute:'data-ko-nav',ariaLabel:'Knockout tournament sections'});
 root.querySelector('[data-close]').onclick=close;
 var home=root.querySelector('.scs-team-event-home');
 if(home){var title=document.createElement('h1');title.className='scs-ko-home-title';title.textContent=koMain.title||'Tournament';home.insertBefore(title,home.firstChild);}
 root.querySelectorAll('[data-open-event]').forEach(function(b,i){
  var id=b.dataset.openEvent,state=koEventLoad(id),item=events.find(function(e){return e.id===id})||{};
  var color=['#42bda6','#60a5fa','#a78bfa','#f59e7b','#e6b75d','#ee8fc3'][i%6];
  var holder=document.createElement('div');holder.className='scs-ko-home-event';holder.dataset.cardFormat=item.format||'knockout';holder.style.setProperty('--scs-event-accent',color);
  var summaryCard=document.createElement('div');summaryCard.className=b.className+' scs-ko-home-event-summary';while(b.firstChild)summaryCard.appendChild(b.firstChild);b.parentNode.insertBefore(holder,b);b.remove();holder.appendChild(summaryCard);
  var duplicateCode=summaryCard.querySelector('.scs-team-event-code');if(duplicateCode)duplicateCode.remove();
  var detail=summaryCard.querySelector('.scs-team-event-details');if(detail){
   var heading=detail.querySelector('strong');if(heading)heading.textContent=item.title||'Event';
   var summary=detail.querySelector('small');if(summary)summary.textContent=Number(item.teams||state&&state.entries&&state.entries.length||0)+' teams · '+Number(item.completed||0)+'/'+Number(item.matches||0)+' matches';
   var active=detail.querySelector('.scs-team-event-active-label');if(active)active.remove();
  }
  var status=document.createElement('span');status.className='scs-ko-home-status';status.textContent=koEventCompleted(id)?'Completed':koFinalStanding(state)?'Result pending':'In progress';
  summaryCard.appendChild(status);
  holder.insertAdjacentHTML('beforeend',item.format==='group'?'':koEventHomeDetails(state));summaryCard.insertAdjacentHTML('beforeend','<small class="scs-event-format-caption">'+(item.format==='group'?'Group Stage + Knockout':'Knockout')+'</small>');
  var actions=document.createElement('div');actions.className='scs-ko-event-actions scs-ko-home-card-actions';
  var openButton=document.createElement('button');openButton.type='button';openButton.className='scs-ko-event-open';openButton.textContent='Open';openButton.setAttribute('aria-label','Open '+(item.title||'event'));openButton.dataset.koOpenEvent=id;openButton.onclick=function(){koOpenHomeEvent(id)};actions.appendChild(openButton);
  if(!readonly&&koMain.status!=='completed'){
   var del=document.createElement('button');del.type='button';del.className='scs-ko-delete-button scs-ko-delete-event';
   del.textContent='Delete';del.dataset.koDeleteEvent=id;
   del.setAttribute('aria-label','Delete '+(item.title||'event'));
   del.onclick=function(ev){ev.preventDefault();ev.stopPropagation();koDeleteLeague(id)};
   actions.appendChild(del);
  }
  holder.appendChild(actions);
 });
 var add=root.querySelector('[data-add-event]');if(add){if(koMain.status==='completed')add.hidden=true;else add.onclick=koAddEvent;}
 var rename=root.querySelector('[data-ko-rename]');if(rename){if(koMain.status==='completed')rename.hidden=true;else rename.onclick=koRename;}
 var allDone=!!koMain.events.length&&koMain.events.every(function(e){return koEventCompleted(e.id)});
 var complete=document.createElement('button');complete.type='button';complete.className='scs-ko-main-complete';complete.textContent=koMain.status==='completed'?'✓ Tournament Completed':'Complete Tournament';complete.disabled=readonly||!allDone||koMain.status==='completed';complete.onclick=koCompleteMainTournament;
 if(home&&koMain.status!=='completed'){
  var addButton=home.querySelector('[data-add-event]'),primaryActions=document.createElement('div');primaryActions.className='scs-ko-home-primary-actions';
  if(addButton){home.insertBefore(primaryActions,addButton);primaryActions.appendChild(addButton);}else home.appendChild(primaryActions);
  primaryActions.appendChild(complete);
 }
 root.querySelectorAll('[data-ko-nav]').forEach(function(b){if(b.dataset.koNav==='clubs'){var label=b.querySelector('.scs-tm-nav-label');if(label)label.textContent='Teams';}b.onclick=function(){var t=b.dataset.koNav;if(t==='home')koShowHome();else if(koActiveId){var page=t==='event'?'main':t==='clubs'?'players':t==='match'?'match':'flowchart';if(koIsGroup(koActiveId))koOpenHomeEvent(koActiveId,page);else koOpenTournamentEvent(koActiveId,page);}else alert('Add an event first.')}});
}
// Assist is available only until this event starts; completed bracket setup is not a start.
function koAssistAvailable(id){return !!(!readonly&&koMain&&koMain.events.some(function(e){return e.id===id})&&!koAssistHasStarted(koEventLoad(id)));}
function koAssistHasStarted(state){
 if(!state)return false;
 if(state.live===true||state.started===true||Object.keys(state.results||{}).length)return true;
 if(Array.isArray(state.matchCenterQueue)&&state.matchCenterQueue.some(function(m){return !!(m.started_at||m.start_time||['scoring','scored','completed','complete','under_approval','approval'].includes(String(m.score_status||m.status||'').toLowerCase()))}))return true;
 if(window.SCSCourtCenter&&typeof window.SCSCourtCenter.tournamentGame==='function'&&Array.isArray(state.matches)){
  for(var m of state.matches){var game=window.SCSCourtCenter.tournamentGame(m.id,state);if(game&&(game.started_at||game.start_time||['scoring','scored','completed','complete'].includes(String(game.score_status||'').toLowerCase())))return true;}
 }
 return false;
}
function koOpenSavedAssist(id){
 if(window.SCSTournamentEntry?.active?.()?.role==='event'||!koAssistAvailable(id))return;
 var saved=koEventLoad(id);
 var locked=koAssistHasStarted(saved);
 koOpenEvent(id,'flowchart');
 if(locked){
  // Preserve played matches and bracket progression: view the saved pattern only.
  var note=document.createElement('div');note.className='scs-ko-assist-locked-note';note.setAttribute('role','status');
  note.textContent='Assist · View only — matches have started. Pattern and BYE positions are locked.';
  note.style.cssText='padding:12px 16px;margin:8px 12px;border:1px solid #7894ba;border-radius:12px;background:#203550;color:#e2efff';
  root.insertBefore(note,root.firstChild);
  return;
 }
 // Restore the saved event and reopen the wizard without rebuilding the bracket.
 assistSaved=false;assistStep=0;byeSelection=null;selected=null;swapEntryId=null;
 creationScreenPinned=false;assistIndex();ensureAssistHeader();
}
function koEventRows(events,gender){if(!events.length)return '<p class="scs-ko-empty">No events</p>';return events.map(function(e){var active=e.id===koActiveId;return '<button type="button" class="scs-ko-event-row'+(active?' active':'')+'" onclick="SCSTournament.selectKnockoutEvent(\''+esc(e.id)+'\')"><span class="scs-ko-event-code '+gender+'">'+esc(e.title)+'</span><span class="scs-ko-event-detail"><strong>'+esc(e.title)+'</strong><small>'+(e.teams||0)+' teams · '+(e.completed||0)+'/'+(e.matches||0)+' matches completed</small>'+(active?'<em>✓ Active Event</em>':'')+'</span><span>›</span></button>'}).join('')}
function koOpenEvent(id,tab,verifiedState){if(koIsGroup(id)){koOpenGroupEvent(id,tab);return}if(!koMain||!koMain.events.some(function(e){return e.id===id}))return;var saved=verifiedState||koEventLoad(id);var viewCompleted=viewerMode||koMain.status==='completed'||!!(saved&&saved.status==='completed');koActiveId=id;koMain.activeEventId=id;if(!viewCompleted&&window.SCSTournamentEntry?.forParent?.(koMain)?.role!=='event')koRememberOpenedEvent(koMain,id);koHome=false;window.ScsApi.events.leaveHome(root);tournamentActiveTab=tab||'flowchart';assistSaved=!!(saved&&koAssistHasStarted(saved));draw=saved||restoreAssistDraft()||init();draw.playersPerEntry=(saved?.playersPerEntry??koMain.events.find(e=>e.id===id)?.playersPerEntry??draw.playersPerEntry)===1?1:2;assistStep=!assistSaved&&draw&&draw.assistDraft?Math.max(0,Math.min(6,Number(draw.assistStep)||0)):0;assistAssignmentsConfirmed=!!(draw.assistAssignmentsConfirmed||assistAssignmentsConfirmed);draw.assistAssignmentsConfirmed=assistAssignmentsConfirmed;if(!draw.title)draw.title=koMain.events.find(function(e){return e.id===id}).title;creationScreenPinned=assistSaved&&(!saved||!saved.matches||!saved.matches.length);bracketViewInitialized=false;bracketScrollState=null;readonly=viewCompleted;saveFn=localTournamentSave;clearFn=localTournamentClear;selected=null;ensure();const access=window.SCSTournamentEntry?.forParent?.(koMain);if(access?.role==='admin'&&access.destination==='overview'){assistSaved=false;assistStep=0;creationScreenPinned=false;root.hidden=false;render();observeAssistHeader();return;}if(access?.role==='event'){if(!ScsApi.events.eventManagerReady(saved,'knockout')){alert('Event setup is not complete. Ask the Tournament Manager to finish it.');window.SCSTournamentEntry.exit();return;}assistSaved=true;assistStep=0;creationScreenPinned=false;byeSelection=null;savedPatternEditing=false;swapEntryId=null;tournamentActiveTab='main';}render();observeAssistHeader();if(saved&&koAssistHasStarted(saved)&&!viewCompleted)koResumeOpenedEvent(id,saved)}
function koOpenTournamentEvent(id,tab){
 if(koIsGroup(id)){koOpenGroupEvent(id,tab);return}
 koOpenEvent(id,tab||'flowchart');
 if(draw&&Array.isArray(draw.matches)&&draw.matches.length){
  var openedId=id,openedTab=tab||'flowchart';
  requestAnimationFrame(function(){
   if(koActiveId!==openedId||!draw||koHome||root?.hidden)return;
   assistSaved=true;assistStep=0;draw.livePage=true;draw.knockoutFixturesGenerated=true;
   root.classList.remove('scs-ko-pattern-step','scs-ko-assist-active');
   render();
  });
 }
}
async function koRename(){if(!koMain||readonly||koMain.status==='completed')return;var name=prompt('Tournament name',koMain.title||'Tournament');if(name===null)return;name=name.trim();if(!name)return;const target=koMain;try{await ScsApi.events.checkTournamentName(name,target)}catch(error){alert(error.message);return}
 if(target!==koMain||readonly||target.status==='completed')return;
 koMain.title=name;koSaveMain();koHomeRender()}
function koAddEvent(){if(!koMain)koMainStart();if(koMain.status==='completed')return;window.ScsApi.events.requestEvent({parentTitle:koMain.title,parentState:koMain,chooseFormat:true,onCreate:function(name,format,preparedId,playersPerEntry=2){if(koMain.events.some(function(e){return e.title.toLowerCase()===name.toLowerCase()})){alert('This event already exists.');return}var id=preparedId||koId();koMain.events.push({id:id,title:name,playersPerEntry,format:format||'knockout',teams:0,matches:0,completed:0});koSaveMain();if(format==='group')localStorage.setItem(koEventKey(id),JSON.stringify({title:name,playersPerEntry,_scsEventFormat:'group',created:false,assistMode:true,config:{groups:0,per:0,knockouts:1,top:2,bottom:1},pool:[],teamDrafts:[],assignments:{},matches:[],started:false}));koHomeRender();}})}
async function koDeleteCloudRecord(state){
 if(state?._scsMainTournament){if(!window.SCSTournamentLocal?.deleteResource)throw Error('Password verification is unavailable. Deletion was not started.');await SCSTournamentLocal.deleteResource('knockout',state);return;}
 if(state&&window.SCSTournamentLocal?.deleteResource&&await window.SCSEventEditor?.enabled?.()){await SCSTournamentLocal.deleteResource(state._scsEventFormat||state._scsTournamentFormat||'knockout',state);return;}
 var id=state&&state._scsCloudTournamentId;
 if(!id)return;
 if(typeof window.dbDeleteTournamentById!=='function')throw new Error('Server delete function unavailable. No local data was deleted.');
 var ok=await window.dbDeleteTournamentById(id);
 if(!ok)throw new Error('Server did not confirm deletion.');
}
async function koDeleteLeague(eventId){if(readonly)return false;
 if(readonly||!koMain)return;
 var item=koMain.events.find(function(e){return e.id===(eventId||koActiveId)});if(!item)return;
 if(!confirm('Delete league "'+item.title+'" and its matches? Other leagues will remain. This cannot be undone.'))return;
 var state=koEventLoad(item.id);
 try{await koDeleteCloudRecord(state)}catch(e){alert(e.message||'Server deletion failed.');return}
 localStorage.removeItem(koEventKey(item.id));localStorage.removeItem(ASSIST_DRAFT_KEY+'-'+item.id);
 koMain.events=koMain.events.filter(function(e){return e.id!==item.id});
 koActiveId=(koMain.events[0]&&koMain.events[0].id)||null;koMain.activeEventId=koActiveId;koSaveMain();koHomeRender();
}
async function koDeleteMain(){if(readonly)return false;
 if(readonly||!koMain)return;
 if(!confirm('Delete the entire tournament "'+koMain.title+'" and ALL its leagues? This cannot be undone.'))return;
 var items=koMain.events.slice();
 try{await koDeleteCloudRecord(koMain);}catch(e){alert('Deletion stopped: '+(e.message||'Server error')+'. Refresh before retrying.');return}
 items.forEach(function(item){localStorage.removeItem(koEventKey(item.id));localStorage.removeItem(ASSIST_DRAFT_KEY+'-'+item.id)});
 localStorage.removeItem(KO_MAIN_KEY);koMain=null;koActiveId=null;
 if(typeof window.scsReturnToTournamentParent==='function')window.scsReturnToTournamentParent();else close();
}
function knockoutHost(){let host=document.getElementById('scsTournamentOverlay');if(!host){host=document.createElement('div');host.id='scsTournamentOverlay';host.className='scs-tm-overlay';host.hidden=true;document.body.appendChild(host);}return host;}
function koShowHome(){if(mixedParentContext){var home=mixedParentContext.onHome;if(window.SCSTournamentEntry?.forParent?.(koMain)?.destination!=='overview')mixedParentContext=null;if(root)root.hidden=true;home();return;}if(viewerMode){close();return}if(!root?.isConnected)root=knockoutHost();if(!koMain)koMainStart();root.hidden=false;koHomeRender()}

function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function nextPow2(n){var p=1;while(p<n)p*=2;return p}
function prevPow2(n){var p=1;while(p*2<=n)p*=2;return p}
function firstRoundByeNeed(n){n=Number(n)||0;if(n<2)return 0;var lo=prevPow2(n),hi=nextPow2(n);return Math.max(0,Math.min(n-lo,hi-n))}
async function buildByePatterns(leftIds,rightIds){
 const data=await SCSTournamentEngine.run('bye-patterns',{leftIds,rightIds});
 if(!data.patterns||!data.patterns.left?.length||!data.patterns.right?.length)throw Error('Worker returned no valid patterns.');return data.patterns;
}
function byePatternCount(){
  if(!byeSelection)return 0;
  return byeSelection.patternMode==='right'?byeSelection.rightPatterns.length:byeSelection.leftPatterns.length;
}
function byePatternNumber(){
  if(!byeSelection)return 0;
  return byeSelection.patternMode==='right'?byeSelection.rightIndex+1:byeSelection.leftIndex+1;
}
function applyCurrentByePattern(){
  if(!byeSelection)return;
  var lp=byeSelection.leftPatterns[byeSelection.leftIndex]||{byes:[],cut:null},rp=byeSelection.rightPatterns[byeSelection.rightIndex]||{byes:[],cut:null};
  byeSelection.leftSelected=(lp.byes||[]).slice(); byeSelection.leftCut=lp.cut;
  byeSelection.rightSelected=(rp.byes||[]).slice(); byeSelection.rightCut=rp.cut;
  previewByeSelection().catch(function(error){alert(error.message||'Could not load Tournament Pattern.')});
}
function setByePatternMode(mode){
  if(!byeSelection||['left','right'].indexOf(mode)<0)return;
  byeSelection.patternMode=mode;render();
}
function nextByePattern(delta){
  if(!byeSelection||byeSelection.committing)return;
  delta=Number(delta||0);
  var ln=byeSelection.leftPatterns.length,rn=byeSelection.rightPatterns.length;
  if(byeSelection.patternMode==='right')byeSelection.rightIndex=(byeSelection.rightIndex+delta+rn)%rn;
  else byeSelection.leftIndex=(byeSelection.leftIndex+delta+ln)%ln;
  applyCurrentByePattern();
}
function byeSelectionSide(id){if(!byeSelection)return null;return Number(id)<=byeSelection.leftCount?'left':'right'}
function selectedByeIds(){return byeSelection?byeSelection.leftSelected.concat(byeSelection.rightSelected):[]}
async function previewByeSelection(){
  if(!byeSelection)return;
  var n=byeSelection.total,l=byeSelection.leftCount,leftIds=Array.from({length:l},function(_,i){return i+1}),rightIds=Array.from({length:n-l},function(_,i){return l+i+1});
  /* V94: slider patterns are already complete, validated BYE sets. Do NOT run
     them back through completeValidByeSet(), because that helper assumes the
     default ceil(top)/floor(bottom) split and rejects the mirrored odd-side
     floor(top)/ceil(bottom) orientation. That was why patterns 3/4 and 4/4
     could be counted but would not actually change the bracket. */
  var leftFull=(byeSelection.leftSelected||[]).map(Number).slice(),rightFull=(byeSelection.rightSelected||[]).map(Number).slice();
  if(leftFull.length!==byeSelection.needLeft||rightFull.length!==byeSelection.needRight)return false;
  var names=byeSelection.names;
  // Preview is not an identity edit. Preserve the original roster and each
  // team's complete player records before replacing the bracket geometry.
  var original=byeSelection.sourceDraw||draw;
  const selection=byeSelection,requestKey=JSON.stringify([n,l,leftFull,rightFull,selection.leftCut,selection.rightCut]);
 selection.requestKey=requestKey;
 selection.previewReadyKey=null;
 if(assistStep===2){var done=root?.querySelector('[data-ko-pattern-done]');if(done)done.disabled=true;}
 var next=await generateCustomTwoSided(n,l,leftFull,rightFull,byeSelection.title,names,byeSelection.leftCut,byeSelection.rightCut);
 if(byeSelection!==selection||selection.requestKey!==requestKey)return false;
  if(original){
    var originals=selection.swappedEntries|| (Array.isArray(original.entries)?original.entries:[]);
    next.entries=next.entries.map(function(entry,i){
      var prev=(!groupChildMode&&!savedPatternEditing&&assistStep===2)?originals[i]:originals.find(function(e){return Number(e.id)===Number(entry.id)})||originals[i];
      return prev?Object.assign({},prev,{id:entry.id}):entry;
    });
    ['playersPerEntry','selectedPlayerDetails','selectedClubIds','selectedClubs','clubId','mainClubId','playerPool','allPlayers'].forEach(function(k){
      if(original[k]!==undefined)next[k]=JSON.parse(JSON.stringify(original[k]));
    });
  }
  preserveTeamPlayerDetails(next);
  carryKoRosterApproval(original,next);
  if(savedPatternEditing&&original)next=Object.assign({},original,next);
  draw=next;
  draw.byePreview=true;draw.previewSelectedByeIds=selectedByeIds();draw.previewAutoByeIds=leftFull.concat(rightFull).filter(function(id){return draw.previewSelectedByeIds.indexOf(id)<0});
  selection.previewReadyKey=requestKey;
  render();return true;
}
function byePathMatchIds(){
  var ids=new Set(),front=[];selectedByeIds().forEach(function(entry){draw.matches.forEach(function(m){if(m.a===entry||m.b===entry){ids.add(Number(m.id));front.push(Number(m.id))}})});
  while(front.length){var x=front.shift();draw.matches.forEach(function(m){if(m.a==='W'+x||m.b==='W'+x){if(!ids.has(Number(m.id))){ids.add(Number(m.id));front.push(Number(m.id))}}})}
  return ids;
}
async function generate(names,title,third){const result=await SCSTournamentEngine.run('knockout-generate',{names:names.map(normalizeTeam),title,third});if(!result.draw?.matches)throw Error('Worker returned an invalid bracket.');return result.draw;}
function cleanOCR(text){return String(text||'').split(/\r?\n/).map(function(s){return s.trim()}).filter(function(s){return s&&!/^(?:Mix[-－]?\d+|Entry\s*\d+|\d+|\([^)]*\)|（[^）]*）)$/i.test(s)&&!/^(?:round|match|court)\s*\d+/i.test(s)}).map(function(s){return s.replace(/^\d+\s+(?=[^\d])/, '').trim()}).filter(Boolean)}
function splitTeam(text){var s=String(text||'').trim(),club='',m=s.match(/\s*[（(]([^（）()]*)[）)]\s*$/);if(m){club=m[1].trim();s=s.slice(0,m.index).trim()}var players=s.split(/\s*(?:\/|／|・|･|·|•)\s*/).map(function(x){return x.trim()}).filter(Boolean);return {players:players,club:club,raw:s}}
function normalizeTeam(text){var team=splitTeam(text);return team.players.join(' / ')+(team.club?' ('+team.club+')':'')}

function entrySize(){return draw?.playersPerEntry===1?1:2}
function init(){return {layout:'ltr',title:'',entries:[],matches:[],results:{}}}


/* V94: image recognition is intentionally narrow. It extracts only the four
   inputs already understood by the manual generator: Total, Left, Right and
   structural BYE positions. It does not build a second bracket topology. */
function analyzeBracketImage(src){
  return new Promise(function(resolve,reject){
    var img=new Image();
    img.onload=function(){
      try{
        var scale=Math.min(1,1200/img.naturalWidth),w=Math.max(1,Math.round(img.naturalWidth*scale)),h=Math.max(1,Math.round(img.naturalHeight*scale));
        var c=document.createElement('canvas');c.width=w;c.height=h;var ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,w,h);
        var d=ctx.getImageData(0,0,w,h).data,ink=new Uint8Array(w*h),x,y,i;
        for(y=0;y<h;y++)for(x=0;x<w;x++){i=(y*w+x)*4;var lum=(d[i]*299+d[i+1]*587+d[i+2]*114)/1000;ink[y*w+x]=(lum<105&&d[i+3]>100)?1:0}
        /* Locate the useful page/bracket area. Wide black phone bars and borders
           are rejected later because an entry line must be a finite horizontal run. */
        var minRun=Math.max(24,Math.round(w*.045)),maxRun=Math.round(w*.28),runs=[];
        for(y=Math.round(h*.06);y<Math.round(h*.91);y++){
          x=Math.round(w*.12);
          while(x<Math.round(w*.88)){
            while(x<w*.88&&!ink[y*w+x])x++;var a=x;
            while(x<w*.88&&ink[y*w+x])x++;var b=x-1,len=b-a+1;
            if(len>=minRun&&len<=maxRun)runs.push({y:y,a:a,b:b,len:len,mid:(a+b)/2});
          }
        }
        /* Merge the same printed line detected on adjacent pixel rows. */
        runs.sort(function(a,b){return a.y-b.y});var merged=[];
        runs.forEach(function(r){var q=merged[merged.length-1];if(q&&r.y-q.y<=3&&Math.abs(r.a-q.a)<8&&Math.abs(r.b-q.b)<8){q.y=(q.y+r.y)/2;q.a=(q.a+r.a)/2;q.b=(q.b+r.b)/2;q.len=Math.max(q.len,r.len);q.mid=(q.a+q.b)/2;q.rows=(q.rows||1)+1}else merged.push({y:r.y,a:r.a,b:r.b,len:r.len,mid:r.mid,rows:1})});
        merged=merged.filter(function(r){return r.rows>=1&&r.y<h*.86});
        /* Estimate the bracket centre from horizontal geometry rather than text. */
        var center=w/2;
        var left=merged.filter(function(r){return r.mid<center*.98&&r.b> w*.25&&r.b<center*.98});
        var right=merged.filter(function(r){return r.mid>center*1.02&&r.a<w*.75&&r.a>center*1.02});
        function terminalLines(list,side){
          if(!list.length)return [];
          /* Entry stubs are among the longest repeated horizontal runs on a side. */
          var lens=list.map(function(r){return r.len}).sort(function(a,b){return a-b}),cut=lens[Math.max(0,Math.floor(lens.length*.55))];
          var a=list.filter(function(r){return r.len>=Math.max(minRun,cut*.82)}).sort(function(x,y){return x.y-y.y});
          /* De-duplicate nearby y levels. */
          var out=[];a.forEach(function(r){var q=out[out.length-1];if(q&&Math.abs(r.y-q.y)<Math.max(7,h*.008)){if(r.len>q.len)out[out.length-1]=r}else out.push(r)});
          /* Reject isolated footer/third-place lines using the median side x endpoint. */
          if(out.length>2){var ep=out.map(function(r){return side==='left'?r.b:r.a}).sort(function(a,b){return a-b}),med=ep[Math.floor(ep.length/2)],tol=Math.max(18,w*.045);out=out.filter(function(r){return Math.abs((side==='left'?r.b:r.a)-med)<tol||r.y<h*.72})}
          return out;
        }
        left=terminalLines(left,'left');right=terminalLines(right,'right');
        if(left.length<2||right.length<2||left.length+right.length<4)throw Error('Could not confidently detect bracket entries.');
        function byePositions(lines,side,offset){
          var need=firstRoundByeNeed(lines.length);if(!need)return [];
          /* Round-1 opponents share the same inward vertical x. A source whose
             inward x is not shared by another entry line bypasses Round 1. */
          var tol=Math.max(7,w*.012),score=lines.map(function(r,idx){var ex=side==='left'?r.b:r.a,nearest=1e9;lines.forEach(function(o,j){if(j!==idx){var ox=side==='left'?o.b:o.a;nearest=Math.min(nearest,Math.abs(ex-ox))}});return {idx:idx,nearest:nearest,ex:ex}});
          score.sort(function(a,b){return b.nearest-a.nearest});
          var ids=score.slice(0,need).map(function(z){return offset+z.idx+1}).sort(function(a,b){return a-b});return ids;
        }
        var result={total:left.length+right.length,left:left.length,right:right.length,leftByeIds:byePositions(left,'left',0),rightByeIds:byePositions(right,'right',left.length)};
        resolve(result);
      }catch(e){reject(e)}
    };
    img.onerror=function(){reject(Error('Could not read the imported image.'))};img.src=src;
  });
}
function importedReferenceDraw(){
  /* V94: topology recognized from the current Mix-4 reference image.
     Player/club text is deliberately ignored. The image shows Entry 1 on the
     left and Entry 10 on the right bypassing Round 1, so those exact entry
     positions are recreated as structural BYEs in SCS. */
  return {layout:'template-center',templateTeams:10,sideCapacity:null,leftCount:5,
    leftByeIds:[1],rightByeIds:[10],title:'Tournament',
    entries:Array.from({length:10},function(_,i){return {id:i+1,name:'Entry '+(i+1)}}),
    matches:[
      {id:1,round:1,side:'left',a:2,b:3},
      {id:2,round:1,side:'right',a:8,b:9},
      {id:3,round:2,side:'left',a:1,b:'W1'},
      {id:4,round:1,side:'left',a:4,b:5},
      {id:5,round:1,side:'right',a:6,b:7},
      {id:6,round:2,side:'right',a:'W2',b:10},
      {id:7,round:3,side:'left',a:'W3',b:'W4'},
      {id:8,round:3,side:'right',a:'W5',b:'W6'},
      {id:9,round:4,side:'center',a:'W7',b:'W8',final:true}
    ],results:{},structureLocked:true,imageReference:true};
}

async function emptyBracket(count,title,third){count=Math.max(2,Math.min(256,Number(count)||2));return generate(Array.from({length:count},function(_,i){return 'Entry '+(i+1)}),title,third)}

async function generateCustomTwoSided(count,leftCount,leftByeIds,rightByeIds,title,names,leftCut,rightCut){return generateCustomTwoSidedFromWorker(count,leftCount,leftByeIds,rightByeIds,title,names,leftCut,rightCut);}
async function generateCustomTwoSidedFromWorker(count,leftCount,leftByeIds,rightByeIds,title,names,leftCut,rightCut){
  if(!window.SCSTournamentEngine)throw Error('Tournament engine is unavailable.');
  try{
    var result=await SCSTournamentEngine.run('knockout-generate-custom',{count:count,leftCount:leftCount,leftByeIds:leftByeIds,rightByeIds:rightByeIds,title:title,names:names,leftCut:leftCut,rightCut:rightCut});
    if(!result||!result.draw||!Array.isArray(result.draw.matches))throw Error('Worker returned an invalid bracket.');
    return result.draw;
  }catch(error){
    
    throw error;
  }
}
async function generateTwoSided(count,title){
  count=Number(count);if([4,8,16,32,64].indexOf(count)<0)throw Error('Choose 4, 8, 16, 32 or 64 teams.');
  return generateCustomTwoSided(count,count/2,[],[],title);
}
function currentTemplateDraw(){return draw;}
function templateGeometry(viewWidth,viewHeight,state){
  var draw=state||currentTemplateDraw();
  var teams=draw.entries.length,entryW=170,entryH=(viewWidth>0&&viewHeight>viewWidth)?180:112,dot=46,pad=42,rowGap=26,entryGap=44,matchGap=62,finalGap=60;
  var leftCount=draw.leftCount||teams/2,leftEntries=draw.entries.slice(0,leftCount),rightEntries=draw.entries.slice(leftCount),maxSide=Math.max(leftEntries.length,rightEntries.length),height=Math.max(520,maxSide*(entryH+rowGap)+pad*2),sideRounds=Math.max.apply(null,draw.matches.filter(function(m){return m.side!=='center'}).map(function(m){return m.round}).concat([1]));
  // Portrait full screen: keep card widths intact; allow taller cards and spread rows.
  if(viewWidth>0&&viewHeight>viewWidth){pad=12;entryGap=10;matchGap=54;finalGap=54;var compactWidth=2*(pad+entryW+entryGap+dot/2+Math.max(0,sideRounds-1)*matchGap+finalGap);var scale=Math.min(1,(viewWidth-12)/compactWidth);if(scale>0)height=Math.max(maxSide*(entryH+rowGap)+pad*2,Math.floor((viewHeight-12)/scale));}
  var cx=pad+entryW+entryGap+dot/2+Math.max(0,sideRounds-1)*matchGap+finalGap,width=cx*2,positions={},entryPos={};
  function placeEntries(list,side){var x=side==='left'?pad:width-pad-entryW;list.forEach(function(e,i){entryPos[e.id]={x:x,y:pad+i*(height-pad*2-entryH)/Math.max(1,list.length-1)}})}
  placeEntries(leftEntries,'left');placeEntries(rightEntries,'right');
  function sourcePoint(src){if(typeof src==='number'){var p=entryPos[src];return p?{x:p.x+entryW/2,y:p.y+entryH/2}:null}var p=positions[Number(String(src).slice(1))];return p?{x:p.x+dot/2,y:p.y+dot/2}:null}
  ['left','right'].forEach(function(side){for(var r=1;r<=sideRounds;r++){draw.matches.filter(function(m){return m.side===side&&m.round===r}).forEach(function(m){var a=sourcePoint(m.a),b=sourcePoint(m.b);if(!a||!b)return;positions[m.id]={x:side==='left'?pad+entryW+entryGap+(r-1)*matchGap:width-pad-entryW-entryGap-dot-(r-1)*matchGap,y:(a.y+b.y)/2-dot/2}})}});
  var final=draw.matches.find(function(m){return m.side==='center'||m.final});
  /* V94: keep the two side-final nodes and the center final on one horizontal axis. */
  var finalAxisY=height/2-dot/2;
  function matchIdFromSource(src){return typeof src==='string'&&String(src).charAt(0)==='W'?Number(String(src).slice(1)):null}
  var leftFinalId=matchIdFromSource(final&&final.a),rightFinalId=matchIdFromSource(final&&final.b);
  if(leftFinalId&&positions[leftFinalId])positions[leftFinalId].y=finalAxisY;
  if(rightFinalId&&positions[rightFinalId])positions[rightFinalId].y=finalAxisY;
  positions[final.id]={x:cx-dot/2,y:finalAxisY};
  return {width,height,positions,entryPos};
}
// Same chart geometry and wire routing as the interactive chart. This export is
// display data only: never invokes the draw generator, score or qualification engine.
function templateWireCoordinates(a,b,isEntry){var targetX=b.left+b.width/2,targetY=b.top+b.height/2,fromCenterX=a.left+a.width/2,fromY=a.top+a.height/2,forward=fromCenterX<targetX,fromX=isEntry?(forward?a.right:a.left):(fromCenterX+(forward?23:-23)),toX=targetX+(forward?-23:23);return [fromX,fromY,toX,targetY];}
function publicChart(state,matchCards){
 if(state?.layout!=='template-center'||!state.entries?.length||!state.matches?.length||state.unseeded||!state.matches.some(m=>m.side==='center'||m.final))return null;
 var g=templateGeometry(0,0,state),results=state.results||{},cards=new Map((matchCards||[]).map(c=>[String(c.matchId),c])),byes=new Set((state.leftByeIds||[]).concat(state.rightByeIds||[]));
 if(state.entries.some(e=>!g.entryPos[e.id])||state.matches.some(m=>!g.positions[m.id]))return null;
 var entries=state.entries.map(e=>{var p=g.entryPos[e.id],name=e.name||('Entry '+e.id);return {id:Number(e.id),x:p.x,y:p.y,name,players:splitTeam(name).players,flag:e.qualificationFlag||null,bye:byes.has(e.id),eliminated:Object.values(results).some(r=>r&&r.loser===name)};});
 var nodes=state.matches.map(m=>{var p=g.positions[m.id],c=cards.get(String(m.id)),r=results[m.id];return {id:Number(m.id),x:p.x,y:p.y,number:Number(displayTournamentMatchNumber(state,m.id)),final:!!m.final,status:r||c?.status==='finished'||c?.status==='approval'?'completed':c?.status==='playing'?'progress':c?.assigned?'assigned':'waiting'};});
 var wires=[];function box(p,w,h){return {left:p.x,top:p.y,width:w,height:h,right:p.x+w};}
 for(var m of state.matches){if(m.third)continue;for(var src of [m.a,m.b]){var entry=typeof src==='number',p=entry?g.entryPos[src]:typeof src==='string'&&src.charAt(0)==='W'?g.positions[Number(src.slice(1))]:null;if(!p)continue;var e=entry?state.entries.find(e=>e.id===src):null,advanced=entry?!!(results[m.id]&&e&&results[m.id].winner===(e.name||'Entry '+src)):!!results[src.slice(1)];wires.push({points:templateWireCoordinates(box(p,entry?170:46,entry?112:46),box(g.positions[m.id],46,46),entry),advanced});}}
 return {layout:'template-center',width:g.width,height:g.height,entries,nodes,wires};
}
function templateDiagram(){
  var {width,height,positions,entryPos}=templateGeometry(),canSwapPreview=previewSwapAllowed();
function qualificationRankStyle(flag){var rank=Number(String(flag).match(/\d+$/)?.[0])||1;var hue=[145,210,35,280,0,175][rank-1]??((rank-7)*137.508+75)%360;return 'background:hsl('+hue+' 55% 32%);color:#fff;border-radius:4px;padding:2px 5px;';}
  function entryCard(e){var name=e.name||('Entry '+e.id),tag=readonly?'div':'button',click=readonly?'':' onclick="SCSTournament.entryTap('+e.id+')"',eliminated=Object.keys(draw.results||{}).some(function(k){var r=draw.results[k];return r&&r.loser===name}),bye=(draw.leftByeIds||[]).concat(draw.rightByeIds||[]).indexOf(e.id)>=0,previewSelected=byeSelection&&selectedByeIds().indexOf(e.id)>=0,previewAuto=byeSelection&&draw.previewAutoByeIds&&draw.previewAutoByeIds.indexOf(e.id)>=0,valid=true;if(byeSelection&&!previewSelected){var side=byeSelectionSide(e.id),arr=side==='left'?byeSelection.leftSelected:byeSelection.rightSelected,need=side==='left'?byeSelection.needLeft:byeSelection.needRight,start=side==='left'?1:byeSelection.leftCount+1,count=side==='left'?byeSelection.leftCount:byeSelection.total-byeSelection.leftCount,ids=Array.from({length:count},function(_,i){return start+i});valid=arr.length<need&&(side==='left'?byeSelection.leftPatterns:byeSelection.rightPatterns).some(function(p){return arr.concat([e.id]).every(function(id){return p.byes.indexOf(Number(id))>=0})})}return '<'+tag+' type="button" class="scs-tm-template-entry '+(eliminated?'eliminated':'active')+(previewSelected?' bye bye-selected':previewAuto?' bye-preview':bye?' bye':'')+(byeSelection&&!valid&&!canSwapPreview?' bye-invalid':'')+'" data-entry-id="'+e.id+'" style="left:'+entryPos[e.id].x+'px;top:'+entryPos[e.id].y+'px'+(e.qualificationFlag?';padding-top:20px;padding-bottom:2px':'')+'"'+click+'><span class="scs-tm-bracket-entry-content">'+(e.qualificationFlag?'<small class="scs-tm-qualification-flag" style="'+qualificationRankStyle(e.qualificationFlag)+'position:absolute;top:0;left:0;right:0;box-sizing:border-box;height:18px;line-height:14px;text-align:left;border-radius:0;padding:2px 8px;'+'">'+esc(e.qualificationFlag)+'</small>':'')+(tournamentEntryPlayers(name,liveServingPlayerForEntry(name))||'<span>'+esc(name)+'</span>')+((byeSelection?previewSelected:bye)?' <small>BYE</small>':'')+'</span></'+tag+'>'}
  function junction(m){var p=positions[m.id];if(!p)return '';var number=matchDisplayNumber(m.id),r=draw.results[m.id],g=window.SCSCourtCenter&&window.SCSCourtCenter.tournamentGame&&window.SCSCourtCenter.tournamentGame(m.id,draw),st=r?'completed':g?(g.score_status==='scored'?'completed':g.score_status==='scoring'?'progress':'assigned'):'waiting';return '<button type="button" data-tm-id="'+m.id+'" aria-label="'+esc(matchDisplayLabel(m.id))+'" class="scs-tm-template-junction '+(m.final?'final ':'')+'status-'+st+' '+(selected===m.id?'selected':'')+'" style="left:'+p.x+'px;top:'+p.y+'px" onclick="SCSTournament.select('+m.id+')"><span>'+String(number).padStart(2,'0')+'</span></button>'}
  var currentPattern=byeSelection?(byeSelection.patternMode==='right'?(byeSelection.rightPatterns[byeSelection.rightIndex]||{}):(byeSelection.leftPatterns[byeSelection.leftIndex]||{})):null;
  var currentSideCount=byeSelection?(byeSelection.patternMode==='right'?byeSelection.total-byeSelection.leftCount:byeSelection.leftCount):0;
  var currentCut=currentPattern&&currentPattern.cut!=null?Number(currentPattern.cut):Math.ceil(currentSideCount/2);
  var patternSplit=byeSelection?'<small class="scs-tm-pattern-split">Top '+currentCut+' · Bottom '+Math.max(0,currentSideCount-currentCut)+'</small>':'';
  var swapHint=canSwapPreview?'<p class="scs-tm-hint" id="scsTmSwapStatus" role="status">'+(swapEntryId==null?'Tap a '+(entrySize()===1?'player':'team')+', then tap another to swap their positions.':esc(draw.entries.find(e=>e.id===swapEntryId)?.name||'')+' selected — tap another to swap.')+'</p>':'';
  return swapHint+'<div class="scs-tm-zoom-bar"><button type="button" onclick="SCSTournament.zoomBy(.8)">−</button><span id="scsTmZoomLabel">100%</span><button type="button" onclick="SCSTournament.zoomBy(1.25)">+</button><button type="button" onclick="SCSTournament.fit()">Fit</button>'+((canSwapPreview||assistStep===2&&!byeSelection&&!readonly)?'<button id="scsTmSwapUndo" class="scs-tm-swap-undo" type="button" onclick="SCSTournament.undoTeamSwap()"'+(swapUndo?'':' hidden')+'>Undo Swap</button>':'')+'<span class="scs-tm-gesture-hint">Swipe sideways to pan · Swipe up/down to scroll · Two fingers to zoom</span></div><div class="scs-tm-scroll" id="scsTmScroll"><div class="scs-tm-stage" id="scsTmStage"><div class="scs-tm-chart scs-tm-template-chart" id="scsTmChart" style="width:'+width+'px;height:'+height+'px;min-width:'+width+'px;min-height:'+height+'px"><svg class="scs-tm-wires" aria-hidden="true"></svg>'+draw.entries.map(entryCard).join('')+draw.matches.map(junction).join('')+'</div></div></div><div class="scs-tm-details">'+details()+'</div>';
}
function ensure(){if(!draw)draw=init();if(!Array.isArray(draw.matches))draw.matches=[];if(!Array.isArray(draw.entries))draw.entries=[];if(!draw.results)draw.results={}}
function getMatch(id){return draw.matches.find(function(m){return String(m.id)===String(id)})}
// Number stages from their distance to the final, including BYE-shortened branches.
// This orders presentation only; existing match IDs and result keys stay stable.
function stageOrderedMatches(tournament){
 var matches=(tournament&&tournament.matches||[]).slice(),byId=new Map(matches.map(function(m){return [String(m.id),m]})),next=new Map(),depthMemo=new Map(),positionMemo=new Map();
 matches.filter(function(m){return !m.third}).forEach(function(m){[m.a,m.b].forEach(function(src){if(typeof src==='string'&&/^W\d+$/.test(src)){var key=src.slice(1);if(!next.has(key))next.set(key,[]);next.get(key).push(m)}})});
 var final=matches.find(function(m){return m.final&&!m.third})||matches.filter(function(m){return !m.third&&!next.has(String(m.id))}).sort(function(a,b){return Number(b.round||0)-Number(a.round||0)||Number(b.id)-Number(a.id)})[0];
 function depth(m,seen){var id=String(m.id);if(depthMemo.has(id))return depthMemo.get(id);if(m===final)return 0;if(seen.has(id))return 0;var visited=new Set(seen);visited.add(id);var followers=next.get(id)||[],value=followers.length?1+Math.max.apply(null,followers.map(function(n){return depth(n,visited)})):0;depthMemo.set(id,value);return value}
 var entryPosition=new Map((tournament&&tournament.entries||[]).map(function(e,i){return [String(e.id),i]}));
 function position(m,seen){var id=String(m.id);if(positionMemo.has(id))return positionMemo.get(id);if(seen.has(id))return Number(m.id)||0;var visited=new Set(seen);visited.add(id);var positions=[m.a,m.b].map(function(src){var parent=typeof src==='string'&&/^[WL]\d+$/.test(src)?byId.get(src.slice(1)):null;return parent?position(parent,visited):entryPosition.has(String(src))?entryPosition.get(String(src)):Number(src)||0});var value=(positions[0]+positions[1])/2;positionMemo.set(id,value);return value}
 var sides={left:0,right:1,center:2};
 return matches.sort(function(a,b){var ar=a===final?2:a.third?1:0,br=b===final?2:b.third?1:0;return ar-br||depth(b,new Set())-depth(a,new Set())||(sides[a.side]??0)-(sides[b.side]??0)||position(a,new Set())-position(b,new Set())||Number(a.id)-Number(b.id)});
}
function displayTournamentMatchNumber(tournament,id){var list=stageOrderedMatches(tournament),index=list.findIndex(function(m){return String(m.id)===String(id)});return index<0?id:index+1}
function orderedMatches(){return stageOrderedMatches(draw)}
function matchDisplayLabel(id){return window.ScsApi?.matchNumbers?.knockout(draw,id)||String(matchDisplayNumber(id));}
function matchDisplayNumber(id){var list=orderedMatches(),index=list.findIndex(function(m){return String(m.id)===String(id)});return index<0?id:index+1}
function knockoutStageLabel(match){
 if(!match)return 'Match';
 if(match.third)return 'Third Place';
 if(match.final)return 'Final';
 var matches=(draw&&draw.matches||[]).filter(function(m){return !m.third}),finalMatch=matches.find(function(m){return m.final})||matches.slice().sort(function(a,b){return Number(b.round||0)-Number(a.round||0)})[0];
 var distance=0,current=match,seen={};
 while(current&&finalMatch&&String(current.id)!==String(finalMatch.id)&&!seen[current.id]){
  seen[current.id]=true;
  var source='W'+current.id;
  current=matches.find(function(m){return String(m.a)===source||String(m.b)===source});
  distance++;
 }
 if(!current||!finalMatch||String(current.id)!==String(finalMatch.id))distance=Math.max(0,(Number(finalMatch&&finalMatch.round)||1)-(Number(match.round)||1));
 if(distance===0)return 'Final';
 if(distance===1)return 'Semifinal';
 if(distance===2)return 'Quarterfinal';
 var size=Math.pow(2,distance+1);
 return 'Round of '+size;
}
function resolve(src){if(src==null)return 'BYE';if(typeof src==='number'){var e=draw.entries.find(function(e){return e.id===src});return e?(e.name||'Entry '+src):'Entry '+src}var type=String(src).charAt(0),id=String(src).slice(1),r=draw.results[id];return r?(type==='L'?r.loser:r.winner):(type==='L'?'Loser':'Winner')+' of '+matchDisplayLabel(id)}
function matchInfo(id){var m=getMatch(id);if(!m)return null;return {a:resolve(m.a),b:resolve(m.b),number:matchDisplayLabel(id)}}
function button(s,call){return '<button type="button" onclick="SCSTournament.'+call+'">'+s+'</button>'}
function card(m){var r=draw.results[m.id],info=matchInfo(m.id),g=window.SCSCourtCenter&&window.SCSCourtCenter.tournamentGame&&window.SCSCourtCenter.tournamentGame(m.id,draw),state=r?'Completed':g?(g.score_status==='scored'?'Awaiting approval':g.score_status==='scoring'?'Playing':'Assigned'):'Waiting';var label=function(src,value){return typeof src==='number'&&!draw.entries.some(function(e){return e.id===src&&e.name&&!/^Entry \d+$/.test(e.name)})?'Entry '+src+' · Empty':value};return '<button type="button" data-tm-id="'+m.id+'" class="scs-tm-node '+(r?'done ':'')+(selected===m.id?'selected':'')+'" onclick="SCSTournament.select('+m.id+')"><span class="scs-tm-number">MATCH '+esc(matchDisplayLabel(m.id))+(m.third?' · THIRD PLACE':'')+'</span><span class="scs-tm-team '+(r&&r.winner===info.a?'winner':'')+'">'+esc(label(m.a,info.a))+'</span><span class="scs-tm-team '+(r&&r.winner===info.b?'winner':'')+'">'+esc(label(m.b,info.b))+'</span><span class="scs-tm-status">'+esc(state)+(g&&g.court?' · Court '+esc(g.court):'')+'</span></button>'}
function isReferenceDraw(){var ids=draw.matches.map(function(m){return Number(m.id)}).sort(function(a,b){return a-b}).join(',');return draw.layout==='center'&&draw.entries.length===10&&ids==='1,2,3,4,5,6,7,8,10'}
function referenceDiagram(){
  var pos={1:[70,75],2:[70,195],3:[70,265],4:[70,455],5:[70,525],6:[930,75],7:[930,195],8:[930,355],9:[930,425],10:[930,545]};
  var j={1:[300,230],3:[405,145],4:[300,490],7:[455,315],5:[700,145],2:[700,390],6:[595,510],8:[545,315],10:[500,445]};
  function en(id){var e=draw.entries.find(function(x){return x.id===id}),name=e&&e.name?e.name:'Team '+id,x=pos[id][0],y=pos[id][1],right=id>=6;return '<g class="scs-tm-entry-card"><rect x="'+(right?x-125:x)+'" y="'+(y-22)+'" width="125" height="44" rx="9"></rect><text x="'+(right?x-62.5:x+62.5)+'" y="'+(y+5)+'" text-anchor="middle">'+esc(name)+'</text></g>'}
  function junction(id){var x=j[id][0],y=j[id][1];return '<g class="scs-tm-junction '+(selected===id?'selected':'')+'" data-ref-match="'+id+'" onclick="SCSTournament.select('+id+')"><circle cx="'+x+'" cy="'+y+'" r="18"></circle><text x="'+x+'" y="'+(y+5)+'" text-anchor="middle">'+matchDisplayNumber(id)+'</text></g>'}
  function red(id,d){return draw.results[id]?'<path class="scs-tm-progress" d="'+d+'"></path>':''}
  var lines=''
   +'<path d="M195 195 H255 V230 H282 M195 265 H255 V230"></path>'
   +'<path d="M195 75 H365 V149 H387 M318 230 H365 V149"></path>'
   +'<path d="M195 455 H255 V500 H282 M195 525 H255 V500"></path>'
   +'<path d="M423 145 H455 V315 H437 M318 490 H455 V315"></path>'
   +'<path d="M805 75 H745 V149 H718 M805 195 H745 V149"></path>'
   +'<path d="M805 355 H745 V390 H718 M805 425 H745 V390"></path>'
   +'<path d="M682 390 H640 V530 H613 M805 545 H640 V530"></path>'
   +'<path d="M682 145 H545 V315 H563 M577 510 H545 V315"></path>'
   +'<path d="M473 315 H500 V427 M527 315 H500 V427"></path>';
  var progress=red(1,'M318 230 H365 V149')+red(3,'M423 145 H455 V315')+red(4,'M318 490 H455 V315')+red(5,'M682 145 H545 V315')+red(2,'M682 390 H640 V530')+red(6,'M577 510 H545 V315')+red(7,'M473 315 H500 V427')+red(8,'M527 315 H500 V427');
  return '<div class="scs-tm-zoom-bar"><button type="button" onclick="SCSTournament.zoomBy(.8)">−</button><span id="scsTmZoomLabel">100%</span><button type="button" onclick="SCSTournament.zoomBy(1.25)">+</button><button type="button" onclick="SCSTournament.fit()">Fit</button><span class="scs-tm-gesture-hint">Swipe sideways to pan · Swipe up/down to scroll · Two fingers to zoom</span></div><div class="scs-tm-scroll" id="scsTmScroll"><div class="scs-tm-stage" id="scsTmStage"><div class="scs-tm-chart scs-tm-reference-chart" id="scsTmChart"><svg viewBox="0 0 1000 620" role="img" aria-label="Tournament flowchart"><g class="scs-tm-bracket-lines">'+lines+'</g><g class="scs-tm-progress-lines">'+progress+'</g>'+draw.entries.map(function(e){return en(e.id)}).join('')+draw.matches.map(function(m){return junction(m.id)}).join('')+'</svg></div></div></div><div class="scs-tm-details">'+details()+'</div>';
}
function diagram(){if(draw.layout==='template-center'&&draw.matches.length)return templateDiagram();if(!draw.matches.length)return '<div class="scs-tm-empty"><div class="scs-tm-empty-icon">◇</div><h3>Your tournament flowchart</h3><p>Upload a bracket photo and create an empty draw.</p>'+(readonly?'':button('Create empty flowchart','edit()'))+'</div>';var levels=Array.from(new Set(draw.matches.filter(function(m){return !m.third}).map(function(m){return m.round}))).sort(function(a,b){return a-b});var layout=draw.layout||'ltr',last=levels[levels.length-1];var cols=levels.map(function(level){return '<div class="scs-tm-column" data-round="'+level+'"><strong>ROUND '+level+'</strong>'+draw.matches.filter(function(m){return m.round===level&&!m.third}).map(card).join('')+'</div>'});if(layout==='rtl')cols.reverse();if(layout==='center'&&levels.length>1){var mid=cols.pop();var left=cols.filter(function(_,i){return i%2===0}),right=cols.filter(function(_,i){return i%2===1}).reverse();cols=left.concat([mid],right)}return '<div class="scs-tm-zoom-bar"><button type="button" onclick="SCSTournament.zoomBy(.8)" aria-label="Zoom out">−</button><span id="scsTmZoomLabel">100%</span><button type="button" onclick="SCSTournament.zoomBy(1.25)" aria-label="Zoom in">+</button><button type="button" onclick="SCSTournament.fit()">Fit to screen</button><span class="scs-tm-gesture-hint">Swipe sideways to pan · Swipe up/down to scroll · Two fingers to zoom</span></div><div class="scs-tm-scroll" id="scsTmScroll"><div class="scs-tm-stage" id="scsTmStage"><div class="scs-tm-chart scs-tm-dynamic" id="scsTmChart"><svg class="scs-tm-wires" aria-hidden="true"></svg>'+cols.join('')+'</div></div></div>'+(draw.matches.some(function(m){return m.third})?'<div class="scs-tm-third"><h3>Third place</h3>'+draw.matches.filter(function(m){return m.third}).map(card).join('')+'</div>':'')}
function wires(){var chart=root&&root.querySelector('#scsTmChart'),svg=chart&&chart.querySelector('svg');if(!svg)return;var previewPath=byeSelection?byePathMatchIds():new Set();var width=chart.scrollWidth,height=chart.scrollHeight;svg.setAttribute('viewBox','0 0 '+width+' '+height);svg.setAttribute('width',width);svg.setAttribute('height',height);svg.innerHTML='';draw.matches.filter(function(m){return !m.third}).forEach(function(m){var target=chart.querySelector('[data-tm-id="'+m.id+'"]');if(!target)return;var cr=chart.getBoundingClientRect(),scale=zoom||1;function chartBox(node){if(chart.classList.contains('scs-tm-template-chart')&&node.offsetParent===chart)return {left:node.offsetLeft,top:node.offsetTop,width:node.offsetWidth,height:node.offsetHeight,right:node.offsetLeft+node.offsetWidth};var box=node.getBoundingClientRect();return {left:(box.left-cr.left)/scale,top:(box.top-cr.top)/scale,width:box.width/scale,height:box.height/scale,right:(box.right-cr.left)/scale};}var b=chartBox(target),targetX=b.left+b.width/2,targetY=b.top+b.height/2;['a','b'].forEach(function(side){var src=m[side],from=null,isEntry=false;if(typeof src==='number'){from=chart.querySelector('[data-entry-id="'+src+'"]');isEntry=true}else if(typeof src==='string'&&src.charAt(0)==='W')from=chart.querySelector('[data-tm-id="'+src.slice(1)+'"]');if(!from)return;var a=chartBox(from),[fromX,fromY,toX,targetY]=templateWireCoordinates(a,b,isEntry);var path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','M'+fromX+' '+fromY+' H'+toX+' V'+targetY);path.setAttribute('fill','none');var advanced=false;if(typeof src==='number'){var mr=draw.results[m.id],entry=draw.entries.find(function(e){return e.id===src});advanced=!!(mr&&entry&&mr.winner===(entry.name||'Entry '+src));}else if(typeof src==='string'&&src.charAt(0)==='W'){var sourceId=src.slice(1),sourceResult=draw.results[sourceId],targetResult=draw.results[m.id];advanced=!!sourceResult;}path.setAttribute('stroke',advanced?'#22c55e':'#7f9bd1');path.setAttribute('stroke-width',advanced?'4':'2');if(byeSelection&&previewPath.has(Number(m.id))&&((typeof src==='number'&&selectedByeIds().indexOf(src)>=0)||(typeof src==='string'&&src.charAt(0)==='W'&&previewPath.has(Number(src.slice(1)))))){path.setAttribute('stroke-dasharray','8 7');path.setAttribute('stroke','#f2c15f');path.setAttribute('stroke-width','3')}svg.appendChild(path)})})}
function finalAnchor(chart){
 var anchor=chart&&chart.querySelector('.scs-tm-template-junction.final');
 if(anchor)return anchor;
 var matches=(draw&&draw.matches||[]).filter(function(m){return !m.third}),finalMatch=matches.find(function(m){return m.final});
 if(!finalMatch)finalMatch=matches.slice().sort(function(a,b){return Number(b.round||0)-Number(a.round||0)||Number(b.id||0)-Number(a.id||0)})[0];
 return finalMatch&&chart?chart.querySelector('[data-tm-id="'+finalMatch.id+'"], [data-ref-match="'+finalMatch.id+'"]'):null
}
function applyZoom(centerWinner){
 var chart=root&&root.querySelector('#scsTmChart'),stage=root&&root.querySelector('#scsTmStage'),scroll=root&&root.querySelector('#scsTmScroll'),label=root&&root.querySelector('#scsTmZoomLabel');if(!chart||!stage)return;
 var scaledWidth=chart.scrollWidth*zoom,scaledHeight=chart.scrollHeight*zoom,viewWidth=scroll?scroll.clientWidth:scaledWidth,viewHeight=scroll?scroll.clientHeight:scaledHeight;
 panX=Math.max(0,(viewWidth-scaledWidth)/2);panY=Math.max(0,(viewHeight-scaledHeight)/2);
 if(centerWinner&&scaledWidth<=viewWidth){var anchor=finalAnchor(chart);if(anchor){var winnerX=(anchor.offsetLeft+anchor.offsetWidth/2)*zoom;panX=Math.max(0,Math.min(viewWidth-scaledWidth,viewWidth/2-winnerX))}}
 chart.style.left=panX+'px';chart.style.top=panY+'px';chart.style.transform='scale('+zoom+')';
 stage.style.width=Math.max(viewWidth,scaledWidth+panX*2)+'px';stage.style.height=Math.max(viewHeight,scaledHeight+panY*2)+'px';
 if(label)label.textContent=Math.round(zoom*100)+'%'
}
function zoomBy(factor){setZoom(zoom*factor)}
function setZoom(value,cx,cy){var scroll=root&&root.querySelector('#scsTmScroll');if(!scroll)return;var old=zoom,oldPanX=panX||0,oldPanY=panY||0;if(cx==null){cx=scroll.clientWidth/2;cy=scroll.clientHeight/2}var contentX=(scroll.scrollLeft+cx-oldPanX)/old,contentY=(scroll.scrollTop+cy-oldPanY)/old;zoom=Math.max(.2,Math.min(4,value));applyZoom();scroll.scrollLeft=Math.max(0,panX+contentX*zoom-cx);scroll.scrollTop=Math.max(0,panY+contentY*zoom-cy)}
// Reposition the existing nodes using the same geometry as the normal chart.
function layoutEmbeddedPortraitChart(active){
 var chart=root?.querySelector('#scsTmChart'),scroll=root?.querySelector('#scsTmScroll');
 if(!chart?.classList.contains('scs-tm-template-chart')||!scroll)return;
 var portrait=active&&scroll.clientWidth>12&&scroll.clientHeight>scroll.clientWidth;
 var g=templateGeometry(portrait?scroll.clientWidth:0,portrait?scroll.clientHeight:0);
 chart.classList.toggle('scs-ko-portrait-spaced',portrait);
 for(var key of ['width','minWidth'])chart.style[key]=g.width+'px';
 for(var key of ['height','minHeight'])chart.style[key]=g.height+'px';
 var svg=chart.querySelector('svg.scs-tm-wires');if(svg){svg.setAttribute('width',g.width);svg.setAttribute('height',g.height);svg.setAttribute('viewBox','0 0 '+g.width+' '+g.height);}
 chart.querySelectorAll('[data-entry-id],[data-tm-id]').forEach(function(node){var p=node.hasAttribute('data-entry-id')?g.entryPos[node.dataset.entryId]:g.positions[node.dataset.tmId];if(p){node.style.left=p.x+'px';node.style.top=p.y+'px';}});
}
function fit(){var chart=root&&root.querySelector('#scsTmChart'),scroll=root&&root.querySelector('#scsTmScroll');if(!chart||!scroll)return;if(embeddedChartDialog)layoutEmbeddedPortraitChart(true);var heightScale=(scroll.clientHeight-12)/chart.scrollHeight;zoom=Math.max(.2,Math.min(1,(scroll.clientWidth-12)/chart.scrollWidth,heightScale));applyZoom(true);scroll.scrollLeft=0;scroll.scrollTop=0;if(embeddedChartDialog)wires();}
function finalizeBracketViewport(restoreScroll){
 if(!root||root.hidden)return;
 window.SCSWorkspaceBounds?.commit();
 var scroll=root.querySelector('#scsTmScroll');
 if(!scroll||!scroll.getClientRects().length||!scroll.clientWidth||!scroll.clientHeight)return;
 if(byeSelection)fit();
 else if(!bracketViewInitialized){fit(!!embeddedChartDialog);bracketViewInitialized=true;}
 else {applyZoom();if(restoreScroll&&bracketScrollState){scroll.scrollLeft=bracketScrollState.left;scroll.scrollTop=bracketScrollState.top;}}
 if(!isReferenceDraw())wires();
}
function bindGestures(){
 var scroll=root&&root.querySelector('#scsTmScroll');if(!scroll||scroll._scsGesturesBound)return;scroll._scsGesturesBound=true;
 // One finger pans horizontally; vertical gestures stay with native scrolling. Two fingers retain zoom/pan.
 function midpoint(e){var a=e.touches[0],b=e.touches[1];return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,d:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)}}
 scroll.addEventListener('touchstart',function(e){
  if(e.touches.length===1){var t=e.touches[0];gesture={mode:'single',x:t.clientX,y:t.clientY,left:scroll.scrollLeft,axis:null};return;}
  if(e.touches.length!==2){gesture=null;return}
  var m=midpoint(e),r=scroll.getBoundingClientRect();
  gesture={mode:'two-finger',distance:m.d,initial:zoom,cx:m.x-r.left,cy:m.y-r.top,x:m.x,y:m.y,left:scroll.scrollLeft,top:scroll.scrollTop};
  e.preventDefault();
 },{passive:false});
 var suppressClickUntil=0;
 scroll.addEventListener('click',function(e){if(Date.now()<suppressClickUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
 scroll.addEventListener('touchmove',function(e){
  if(e.touches.length===1&&gesture?.mode==='single'){
   var touch=e.touches[0],dx=touch.clientX-gesture.x,dy=touch.clientY-gesture.y;
   if(!gesture.axis){if(Math.max(Math.abs(dx),Math.abs(dy))<7)return;gesture.axis=Math.abs(dx)>Math.abs(dy)?'horizontal':'vertical';}
   if(gesture.axis==='horizontal'){scroll.scrollLeft=gesture.left-dx;suppressClickUntil=Date.now()+400;e.preventDefault();}
   return;
  }
  if(e.touches.length!==2||!gesture||gesture.mode!=='two-finger')return;
  var m=midpoint(e),scale=m.d/Math.max(1,gesture.distance);
  if(Math.abs(scale-1)>.015){setZoom(gesture.initial*scale,gesture.cx,gesture.cy)}
  scroll.scrollLeft+=gesture.x-m.x;
  scroll.scrollTop+=gesture.y-m.y;
  gesture.x=m.x;gesture.y=m.y;
  e.preventDefault();
 },{passive:false});
 scroll.addEventListener('touchend',function(e){if(e.touches.length!==2)gesture=null});
 scroll.addEventListener('touchcancel',function(){gesture=null});
}
// Share the existing Round Manager / Players Manager player pool.
// Do not depend on Court Center having been opened (its players array is loaded lazily).
function availablePlayerNames(){
  var names=[];
  function add(items){(Array.isArray(items)?items:[]).forEach(function(p){
    var n=typeof p==='string'?p:p&&p.name;
    if(n&&String(n).trim())names.push(String(n).trim());
  });}
  if(typeof schedulerState!=='undefined'&&schedulerState)add(schedulerState.allPlayers);
  try{add(JSON.parse(localStorage.getItem('schedulerPlayers')||'[]'));}catch(e){}
  if(window.SCSCourtCenter&&typeof SCSCourtCenter.playerNames==='function')add(SCSCourtCenter.playerNames());
  if(draw&&draw.entries)draw.entries.forEach(function(e){add(splitTeam(e.name||'').players)});
  return Array.from(new Map(names.map(function(n){return [n.toLocaleLowerCase(),n]})).values()).sort(function(a,b){return a.localeCompare(b)});
}
// Tournament-specific selection from the existing Players Manager registry.
// Saved tournaments can predate playerPool persistence. Derive a display-only
// fallback from their actual bracket entries, without touching the club registry.
function tournamentEntryPlayerNames(d){
 var seen=new Set(),names=[];
 (d&&Array.isArray(d.entries)?d.entries:[]).forEach(function(entry){
  var label=entry&&entry.name;
  if(typeof label!=='string'||/^Entry \d+$/.test(label))return;
  splitTeam(label).players.forEach(function(name){
   name=String(name||'').trim();var key=name.toLocaleLowerCase();
   if(name&&!seen.has(key)){seen.add(key);names.push(name)}
  });
 });
 return names;
}
function restoreTournamentPlayerPool(d){
 if(!d)return;
 var pool=Array.isArray(d.playerPool)?d.playerPool:[];
 var seen=new Set();
 d.playerPool=pool.concat(tournamentEntryPlayerNames(d)).map(function(player){
  return typeof player==='string'?player:player&&typeof player.name==='string'?player.name:'';
 }).map(function(name){return name.trim()}).filter(function(name){
  var key=name.toLocaleLowerCase();if(!name||seen.has(key))return false;
  seen.add(key);return true;
 });
}
function tournamentPool(){
 if(!draw)return [];
 if(draw.live===true||draw.livePage===true)restoreTournamentPlayerPool(draw);
 // Tournament player manager can contain players who have not yet been placed
 // in a bracket entry. Do not limit the picker to previously assigned teams.
 var names=[],seen=new Set();
 function add(value){var n=typeof value==='string'?value:value&&(value.player||value.name);n=String(n||'').trim();var key=n.toLocaleLowerCase();if(n&&!seen.has(key)){seen.add(key);names.push(n)}}
 (Array.isArray(draw.playerPool)?draw.playerPool:[]).forEach(add);
 (Array.isArray(draw.selectedPlayerDetails)?draw.selectedPlayerDetails:[]).forEach(add);
 (Array.isArray(draw.selectedClubs)?draw.selectedClubs:[]).forEach(function(c){(Array.isArray(c.players)?c.players:[]).forEach(add)});
 return names.length||entrySize()!==1?names:tournamentEntryPlayerNames(draw);
}
// Reuse Round Manager's existing createRatingRing; no player/round changes.
function tournamentPlayerRow(name){
 preserveTeamPlayerDetails(draw);
 var level='<span class="scs-tournament-gender-level">—</span>';
 var club=(draw&&Array.isArray(draw.selectedClubs)?draw.selectedClubs:[]).find(function(c){return Array.isArray(c.players)&&c.players.some(function(p){return String(p).toLocaleLowerCase()===String(name).toLocaleLowerCase()})});
 var subClub=club?String(club.clubName||'').trim():'';
 // Never invent a sub-club for manually imported or legacy players.
 if(window.ScsApi&&ScsApi.cards&&typeof ScsApi.cards.rosterPlayer==='function'){
  var matches=(draw&&Array.isArray(draw.selectedPlayerDetails)?draw.selectedPlayerDetails:[]).filter(function(p){return String(p.player||'').trim().toLowerCase()===String(name||'').trim().toLowerCase()});
  var record=matches.find(function(p){return subClub&&String(p.subClub||'')===subClub})||(matches.length===1?matches[0]:null);
  var displayClub=record&&record.subClub||subClub;
  var html=window.SCSSharedMatchCenter&&SCSSharedMatchCenter.playerIdentity
   ?SCSSharedMatchCenter.playerIdentity(name,{level:record&&record.level,gender:record&&record.gender,subClub:displayClub})
   :ScsApi.cards.rosterPlayer({name:name,levelMarkup:level,subClub:displayClub,level:record&&record.level,gender:record&&record.gender});
  if(record)html=html.replace('data-tm-player="'+esc(name)+'"','data-tm-player="'+esc(name)+'" data-tm-player-id="'+esc(record.playerId||'')+'" data-tm-subclub-id="'+esc(record.subClubId||'')+'" data-tm-gender="'+esc(record.gender||'')+'" data-tm-level="'+(record.level??'')+'"');
  return html;
 }
 return '<div class="scs-api-roster-row"><span class="scs-tm-shared-player"><span class="scs-tm-ring-slot" data-tm-player="'+esc(name)+'"></span><span class="scs-tm-shared-name">'+esc(name)+'</span>'+level+'</span></div>';
}
function hydrateTournamentPlayerCards(){if(window.SCSTournamentPlayerLevel)(window.SCSTournamentPlayerLevel.setRoster(root,draw&&draw.selectedPlayerDetails),window.SCSTournamentPlayerLevel.hydrate(root));if(window.SCSTeamPicker&&root){root.querySelectorAll('.scs-tm-mobile-picker,.scs-tm-teams-flat').forEach(function(el){SCSTeamPicker.decorate(el);el.querySelectorAll(".scs-team-level-pill").forEach(function(b){var n=(b.textContent||"").match(/[1-5]/);if(n)b.dataset.level=n[0]})})}}
var poolExpanded=false,teamsExpanded=false,rosterDetailsExpanded=false;
function togglePool(){poolExpanded=!poolExpanded;render();}
function rememberRosterExpanded(kind,expanded){if(kind==='players')poolExpanded=expanded;else if(kind==='teams')teamsExpanded=expanded;else if(kind==='manage')rosterDetailsExpanded=expanded}
function rosterDisclosure(markup,kind){return ScsApi.cards.expandableRoster(markup,kind,kind==='players'?poolExpanded:teamsExpanded,"SCSTournament.rememberRosterExpanded('"+kind+"',this.open)")}
function singlesRosterEditable(){return entrySize()===1&&!readonly&&!groupChildMode&&!assistSaved&&!koAssistHasStarted(draw)&&!(draw?.matches||[]).length&&!Object.keys(draw?.results||{}).length;}
function syncSinglesRoster(names,details){
 if(!singlesRosterEditable())return false;
 const helper=window.SCSTournamentPlayersPage;
 names=helper.singlesNames(names);
 if(names.length>64)throw Error('Maximum 64 players per event.');
 const next=helper.singlesEntries(names,draw.entries||[],details||draw.selectedPlayerDetails||[]);
 const changed=JSON.stringify((draw.entries||[]).map(e=>[e.id,e.name]))!==JSON.stringify(next.map(e=>[e.id,e.name]));
 draw.entries=next;
 if(changed){assistAssignmentsConfirmed=false;draw.assistAssignmentsConfirmed=false;draw.knockoutFixturesGenerated=false;draw.koAssistReviewed=false;}
 return changed;
}
function canRemovePoolPlayer(){return !!(draw&&root&&assistStep===1&&canAddRosterTeam()&&!assistSaved&&!koAssistHasStarted(draw)&&!tournamentStarted()&&!(draw.matches||[]).length&&!Object.keys(draw.results||{}).length&&(entrySize()!==1||singlesRosterEditable()));}
function knockoutPoolRow(name){
 const markup=tournamentPlayerRow(name);
 if(!canRemovePoolPlayer())return markup;
 const assigned=entrySize()!==1&&(draw.entries||[]).some(e=>splitTeam(e.name).players.some(n=>String(n).trim().toLowerCase()===String(name).trim().toLowerCase()));
 return window.SCSTournamentPlayersPage.rosterRemoveRow(name,markup,assigned);
}
function removeKnockoutPoolPlayer(name){
 if(!canRemovePoolPlayer())return;
 const before={entries:draw.entries,selectedPlayerDetails:draw.selectedPlayerDetails,playerPool:draw.playerPool,selectedClubs:draw.selectedClubs,assistAssignmentsConfirmed:draw.assistAssignmentsConfirmed,knockoutFixturesGenerated:draw.knockoutFixturesGenerated,koAssistReviewed:draw.koAssistReviewed},confirmed=assistAssignmentsConfirmed;
 try{
  const next=window.SCSTournamentPlayersPage.rosterWithoutPlayer(name,tournamentPool(),draw.selectedPlayerDetails,(draw.entries||[]).map(e=>splitTeam(e.name).players),entrySize());
  if(!next)return;
  if(entrySize()===1)syncSinglesRoster(next.names,next.details);
  draw.selectedPlayerDetails=next.details;
  draw.playerPool=next.names;
  draw.selectedClubs=(draw.selectedClubs||[]).map(c=>({...c,players:(c.players||[]).filter(p=>!next.same(p))})).filter(c=>c.players.length);
  saveAssistDraft(true);
 }catch(e){Object.assign(draw,before);assistAssignmentsConfirmed=confirmed;alert(e.message||'Unable to remove player');return;}
 localTournamentSave(draw).catch(e=>alert(e.message||'Unable to save player pool'));
 assistPlayersTeams();
}
function tournamentPoolCard(){
 if(!draw)return '';
 var pool=tournamentPool();
 return rosterDisclosure('<section class="scs-tm-pool scs-tm-player-pool"><div class="scs-tm-pool-heading"><div><small>TOURNAMENT PLAYERS</small><h3>Players ('+pool.length+')</h3></div><div class="scs-tm-pool-actions">'+(entrySize()===1&&!singlesRosterEditable()?'':'<button type="button" onclick="SCSTournament.openPlayersManager()">+ Players Manager</button>')+'</div></div>'+(entrySize()===1&&!singlesRosterEditable()&&!readonly&&!koAssistHasStarted(draw)?'<p>Clear the draft pattern before changing players.</p>':'')+(pool.length?'<div class="scs-tm-pool-chips">'+pool.map(knockoutPoolRow).join('')+'</div>':'<p>Select a registered club and its players using the Team Tournament selector.</p>')+'</section>','players');
}
function tournamentTeamsCard(){
 if(!draw)return '';
 var entries=Array.isArray(draw.entries)?draw.entries:[],byes=(draw.leftByeIds||[]).concat(draw.rightByeIds||[]);
 return rosterDisclosure('<section class="scs-tm-pool scs-tm-team-roster"><div class="scs-tm-pool-heading"><div><small>TOURNAMENT TEAMS</small><h3>Teams ('+entries.length+')</h3></div></div><div class="scs-tm-team-card-grid">'+entries.map(function(e,i){var players=splitTeam(e.name||'').players;return '<article class="scs-tm-roster-card"><span class="scs-tm-roster-number">'+(i+1)+'</span><div>'+(players.length?players.map(tournamentPlayerRow).join(''):'<span class="scs-tm-roster-empty">Team not assigned</span>')+'</div>'+(byes.indexOf(e.id)>=0?'<small>BYE</small>':'')+'</article>'}).join('')+'</div></section>','teams');
}
function openPlayersManager(){if(readonly)return false;
 if(!draw||!root||readonly||entrySize()===1&&!singlesRosterEditable())return;
 const origin=draw;const previous=Array.isArray(draw.selectedPlayerDetails)?draw.selectedPlayerDetails:[];
 window.SCSTournamentPlayersPage.open({host:root,editorState:{...draw,_scsEventFormat:'knockout',_scsKoEventId:koActiveId,_scsParentTournamentId:koMain?._scsClientTournamentId||koMain?.id},selected:previous,onDone:function(players){
  if(draw!==origin||readonly)return;
  if(entrySize()===1){if(!singlesRosterEditable())return;try{syncSinglesRoster(players,players);}catch(e){alert(e.message);return;}}
  draw.selectedPlayerDetails=players;
  preserveTeamPlayerDetails(draw);
  const byClub=new Map();players.forEach(p=>{if(!byClub.has(p.subClub))byClub.set(p.subClub,[]);byClub.get(p.subClub).push(p.player)});
  draw.selectedClubs=[...byClub].map(([clubName,names])=>({clubName,players:names}));
  draw.playerPool=[...new Set(players.map(p=>p.player))];
  localTournamentSave(draw).catch(console.error);
  if(assistStep===1)assistPlayersTeams();else render();
 }});
}
function playersManagerReturned(){
 if(!window.__scsTournamentPlayersReturn)return false;
 window.__scsTournamentPlayersReturn=false;
 if(!draw||!root)return true;
 var players=(typeof schedulerState!=='undefined'&&schedulerState&&Array.isArray(schedulerState.allPlayers))?schedulerState.allPlayers:[];
 draw.playerPool=Array.from(new Set(players.filter(function(p){return p&&p.active!==false}).map(function(p){return String(p.name||'').trim()}).filter(Boolean)));
 localTournamentSave(draw).catch(function(e){console.error('Tournament player pool save failed',e)});
 root.hidden=false;render();return true;
}
function filterPlayerPool(q){var box=root&&root.querySelector('.scs-tm-pool-options');if(!box)return;box.querySelectorAll('[data-pool-name]').forEach(function(el){el.hidden=!el.getAttribute('data-pool-name').includes(String(q||'').toLowerCase())})}
function setPoolPlayer(name,checked){if(readonly)return false;if(!draw)return;var pool=tournamentPool().slice();pool=pool.filter(function(n){return n.toLowerCase()!==name.toLowerCase()});if(checked)pool.push(name);draw.playerPool=pool;localTournamentSave(draw).catch(function(e){alert(e.message||'Unable to save player pool')});var h=root&&root.querySelector('.scs-tm-pool-heading h3');if(h)h.textContent='Players ('+pool.length+')';var chips=root&&root.querySelector('.scs-tm-pool-chips');if(chips)chips.innerHTML=pool.map(tournamentPlayerRow).join('')}
var swapEntryId=null;var swapRecentIds=[];var swapUndo=null;var swapRecentTimer=null;
function tournamentStarted(){if(layoutEditorContext)return !!(layoutEditorContext.isLocked?.()||layoutEditorContext.isBusy?.());if(draw&&draw.live===true)return true;if(Object.keys(draw.results||{}).length)return true;if(window.SCSCourtCenter&&window.SCSCourtCenter.tournamentGame){var active=typeof SCSCourtCenter.liveState==='function'?SCSCourtCenter.liveState():null;if(!active||!active.tournament||!sameSavedTournament(draw,active.tournament))return false;return draw.matches.some(function(m){var g=window.SCSCourtCenter.tournamentGame(m.id,draw);if(!g)return false;var st=String(g.score_status||'').toLowerCase();return st==='scoring'||st==='scored'||st==='completed'||st==='complete'||!!g.started_at||!!g.start_time})}return false}
function entryInStartedMatch(id){
 if(layoutEditorContext)return tournamentStarted();
  id=Number(id);
  if(!draw||!draw.matches)return false;
  var entry=draw.entries.find(function(e){return Number(e.id)===id});
  if(!entry)return false;
  var name=entry.name||('Entry '+id);
  return draw.matches.some(function(m){
    var info=matchInfo(m.id),r=draw.results&&draw.results[m.id],g=window.SCSCourtCenter&&window.SCSCourtCenter.tournamentGame&&window.SCSCourtCenter.tournamentGame(m.id,draw);
    var involved=info&&(info.a===name||info.b===name);
    if(!involved)return false;
    if(r)return true;
    if(!g)return false;
    var st=String(g.score_status||'').toLowerCase();
    return st==='scoring'||st==='scored'||st==='completed'||st==='complete'||!!g.started_at||!!g.start_time;
  });
}
function tournamentPlayedNames(){
 var names=new Set();
 (draw&&draw.entries||[]).forEach(function(e){if(entryInStartedMatch(e.id))splitTeam(e.name||'').players.forEach(function(n){names.add(n.trim().toLocaleLowerCase())})});
 return names;
}
function editableEntryFromSource(src){return typeof src==='number'&&draw.entries.some(function(e){return Number(e.id)===Number(src)})&&!entryInStartedMatch(src)}
function tournamentAssignedNames(exceptId){
 var used=new Set();(draw&&draw.entries||[]).forEach(function(e){
  if(Number(e.id)===Number(exceptId)||/^Entry \d+$/.test(e.name||''))return;
  splitTeam(e.name||'').players.forEach(function(n){if(n.trim())used.add(n.trim().toLocaleLowerCase())});
 });return used;
}
function liveServingPlayerForEntry(name){
 var cc=window.SCSCourtCenter,state=cc&&cc.liveState?cc.liveState():null,players=splitTeam(name||'').players.map(function(n){return String(n).trim().toLocaleLowerCase()});
 var game=(state&&state.games||[]).find(function(g){var sc=g&&g.score,server=sc&&Array.isArray(sc.names)&&Number.isInteger(sc.server)?sc.names[sc.server]:'';return g&&g.score_status==='scoring'&&sc&&sc.finished!==true&&server&&players.indexOf(String(server).trim().toLocaleLowerCase())>=0});
 return game&&game.score&&game.score.names[game.score.server]||'';
}
function tournamentEntryPlayers(name,server){
 if(!name||/^Entry \d+$/.test(name))return '';
 return '<span class="scs-tm-bracket-players">'+splitTeam(name).players.map(function(player){return '<span class="scs-tm-bracket-player-service">'+tournamentPlayerRow(player)+(server&&String(player).trim().toLocaleLowerCase()===String(server).trim().toLocaleLowerCase()?'<span class="scs-tm-server-shuttle" title="Serving" aria-label="Serving">🏸</span>':'')+'</span>'}).join('')+'</span>';
}
function previewSwapAllowed(){
 return !!(byeSelection&&!readonly&&!groupChildMode&&!layoutEditorContext&&draw&&draw._scsGroupKnockoutStage==null&&byeSelection.sourceDraw?._scsGroupKnockoutStage==null&&window.SCSTournamentEntry?.active?.()?.role!=='event'&&!byeSelection.committing&&byeSelection.requestKey&&byeSelection.previewReadyKey===byeSelection.requestKey&&draw.status!=='completed'&&!koAssistHasStarted(byeSelection.sourceDraw||draw)&&!tournamentStarted());
}
function swapBracketEntries(a,b){
 if(byeSelection){
  // The slot ID and its BYE/connection stay fixed. Move the entire entrant record.
  const ai=draw.entries.indexOf(a),bi=draw.entries.indexOf(b);
  draw.entries[ai]=Object.assign({},b,{id:a.id});
  draw.entries[bi]=Object.assign({},a,{id:b.id});
  byeSelection.swappedEntries=JSON.parse(JSON.stringify(draw.entries));
  byeSelection.names=draw.entries.map(e=>e.name);
  carryKoRosterApproval(byeSelection.sourceDraw,draw);
 }else{
  var name=a.name;a.name=b.name;b.name=name;
  if(!layoutEditorContext){var players=a.playerDetails;a.playerDetails=b.playerDetails;b.playerDetails=players;if(a.playerDetails===undefined)delete a.playerDetails;if(b.playerDetails===undefined)delete b.playerDetails;}
  if(layoutEditorContext){var flag=a.qualificationFlag;a.qualificationFlag=b.qualificationFlag;b.qualificationFlag=flag;}
 }
}
function swapStatus(message){var el=root&&root.querySelector('#scsTmSwapStatus');if(el)el.textContent=message||'Tap a team to select it for swapping.';}
function swapDecorate(){if(!root)return;var oldToolbar=root.querySelector('.scs-tm-swap-toolbar');if(oldToolbar)oldToolbar.remove();root.querySelectorAll('[data-entry-id]').forEach(function(el){var id=Number(el.getAttribute('data-entry-id'));el.classList.toggle('scs-swap-selected',id===swapEntryId);el.classList.toggle('scs-swap-recent',swapRecentIds.indexOf(id)>=0)});var undo=root.querySelector('#scsTmSwapUndo');if(undo)undo.hidden=!swapUndo;}
function holdSwapFeedback(){if(swapRecentTimer)clearTimeout(swapRecentTimer);swapRecentTimer=setTimeout(function(){swapRecentTimer=null;swapRecentIds=[];swapDecorate()},1800)}
function finishSwapRender(){render();holdSwapFeedback()}
function undoTeamSwap(){if(readonly)return false;if(!swapUndo||tournamentStarted()||(byeSelection&&!previewSwapAllowed()))return;if(swapRecentTimer){clearTimeout(swapRecentTimer);swapRecentTimer=null}var a=draw.entries.find(function(e){return e.id===swapUndo[0]}),b=draw.entries.find(function(e){return e.id===swapUndo[1]});if(!a||!b)return;swapBracketEntries(a,b);swapUndo=null;swapRecentIds=[];swapEntryId=null;if(byeSelection)render();else if(saveFn)Promise.resolve(saveFn(draw)).then(render);else render()}
function entryTap(id){if(readonly||window.SCSTournamentEntry?.active?.()?.role==='event')return false;
 if(readonly||groupChildMode)return;id=Number(id);if(byeSelection&&!previewSwapAllowed())return;
 if(entryInStartedMatch(id)){alert('This team is locked because its match has already started.');return}
 if(tournamentStarted())return
 if(swapEntryId==null){swapEntryId=id;swapRecentIds=[];swapDecorate();var entry=draw.entries.find(function(e){return e.id===id});swapStatus((entry&&entry.name||'Team')+' selected — tap another '+(entrySize()===1?'player':'team')+' to swap.');return}
 if(swapEntryId===id){swapEntryId=null;swapDecorate();swapStatus('Selection cancelled. Tap a '+(entrySize()===1?'player':'team')+' to select.');return}
 var a=draw.entries.find(function(e){return e.id===swapEntryId}),b=draw.entries.find(function(e){return e.id===id});if(!a||!b)return;
 swapUndo=[a.id,b.id];swapRecentIds=[a.id,b.id];swapBracketEntries(a,b);swapEntryId=null;
 if(byeSelection)finishSwapRender();else if(saveFn)Promise.resolve(saveFn(draw)).then(finishSwapRender).catch(function(e){alert(e.message||'Could not save swap')});else finishSwapRender();
}

function rosterEntryInDraw(id){return !!(draw&&draw.matches&&draw.matches.some(function(m){return String(m.a)===String(id)||String(m.b)===String(id)}))}
function canAddRosterTeam(){return window.SCSTournamentEntry?.active?.()?.role!=='event'&&!readonly&&!groupChildMode&&draw&&draw.status!=='completed'&&(!koMain||koMain.status!=='completed')}
function editEntry(id){if(readonly||window.SCSTournamentEntry?.active?.()?.role==='event')return false;
 if(readonly||groupChildMode||(tournamentStarted()&&rosterEntryInDraw(id)))return;
 var e=draw.entries.find(function(x){return Number(x.id)===Number(id)});if(!e)return;
 if(entryInStartedMatch(id)){alert('This team already played and cannot be changed.');return}
 selected=null;if(!e._scsPendingTeam)render();
 var detailsBox=document.createElement('section');detailsBox.className='scs-tm-entry-modal';detailsBox.dataset.entryId=String(id);detailsBox.setAttribute('role','dialog');detailsBox.setAttribute('aria-modal','true');detailsBox.setAttribute('aria-label','Assign tournament players');root.appendChild(detailsBox);
 var current=/^Entry \d+$/.test(e.name||'')?[]:splitTeam(e.name||'').players;
 var used=tournamentAssignedNames(id);var names=(tournamentPool().length?tournamentPool():availablePlayerNames()).filter(function(n){return !used.has(String(n).trim().toLocaleLowerCase())});
 var opts=names.map(function(n){return '<option value="'+esc(n)+'">'+esc(n)+'</option>'}).join('');
 var size=entrySize(),pickerIds=Array.from({length:size},(_,i)=>'#scsTmP'+(i+1)),chosen=current.slice(0,size);
 var available=names.filter(function(n){return !used.has(n.trim().toLocaleLowerCase())});
 detailsBox.innerHTML='<div class="scs-tm-entry-editor scs-tm-mobile-picker"><h3>Entry '+id+' · Select Players</h3><p>'+(size===1?'Select one player.':'Tap two players to form a team.')+'</p><div data-shared-picker></div><details class="scs-tm-manual-entry"><summary>Player not listed? Enter names manually</summary>'+pickerIds.map((k,i)=>'<label>Player '+(i+1)+'<input id="'+k.slice(1)+'" autocomplete="off" value="'+esc(chosen[i]||'')+'"></label>').join('')+'</details><div class="scs-tm-import-actions">'+(canAddRosterTeam()?'<button type="button" disabled data-add-next-team onclick="SCSTournament.addNextTeam('+id+')">+ Add Team</button>':'')+'<button type="button" class="scs-tm-primary" onclick="SCSTournament.doneEntry('+id+')">Done</button></div><p class="scs-tm-entry-status" role="status"></p></div>';
 const updateAddTeam=()=>{const b=detailsBox.querySelector('[data-add-next-team]'),a=pickerIds.map(k=>detailsBox.querySelector(k).value.trim().toLowerCase());if(b)b.disabled=a.some(n=>!n)||new Set(a).size!==size||a.some(n=>used.has(n));};
 detailsBox.addEventListener('input',updateAddTeam);updateAddTeam();
 if(window.SCSTeamPicker)SCSTeamPicker.render(detailsBox.querySelector('[data-shared-picker]'),{names:available,selected:chosen,max:size,row:tournamentPlayerRow,onChange:function(a){pickerIds.forEach((k,i)=>detailsBox.querySelector(k).value=a[i]||'');updateAddTeam()}});
 else detailsBox.querySelector('[data-shared-picker]').textContent='Player selector is unavailable. Please reload the application.';
 hydrateTournamentPlayerCards();
}
async function addNextTeam(id){
 if(!canAddRosterTeam())return;
 var ok=await saveEntry(id,true);if(ok!==true)return;
 if(draw.entries.length>=64){var status=root&&root.querySelector('.scs-tm-entry-status');if(status)status.textContent='Maximum 64 teams.';return}
 var nextId=draw.entries.reduce(function(m,e){return Math.max(m,Number(e.id)||0)},0)+1;
 draw.entries.push({id:nextId,name:'Entry '+nextId,_scsPendingTeam:true});saveAssistDraft();
 closeEntryPopup();editEntry(nextId);
}
async function doneEntry(id){
 var box=root&&root.querySelector('.scs-tm-entry-editor'),names=Array.from({length:entrySize()},(_,i)=>box?.querySelector('#scsTmP'+(i+1))?.value.trim()||'');
 if(names.some(n=>!n)){closeEntryPopup();render();return}
 var ok=await saveEntry(id,true);if(ok===true){closeEntryPopup();render()}
}
function closeEntryPopup(){if(!root)return;var popup=root.querySelector('.scs-tm-entry-modal');if(!popup)return;var id=Number(popup.dataset.entryId),entry=draw&&draw.entries&&draw.entries.find(function(item){return Number(item.id)===id});popup.remove();if(entry&&entry._scsPendingTeam){draw.entries=draw.entries.filter(function(item){return Number(item.id)!==id});saveAssistDraft();render()}}
async function saveEntry(id,noRender){if(readonly)return false;if(readonly)return;if(entryInStartedMatch(id)){var locked=root&&root.querySelector('.scs-tm-entry-status');if(locked)locked.textContent='This team has already played and cannot be edited.';return;}var e=draw.entries.find(function(x){return Number(x.id)===Number(id)}),box=root&&root.querySelector('.scs-tm-entry-editor');if(!e||!box)return;var picked=Array.from({length:entrySize()},(_,i)=>box.querySelector('#scsTmP'+(i+1)).value.trim()),status=box.querySelector('.scs-tm-entry-status');if(picked.some(n=>!n)){if(status)status.textContent=entrySize()===1?'Enter a player name.':'Enter both player names to save this team.';return false}if(new Set(picked.map(n=>n.toLowerCase())).size!==entrySize()){if(status)status.textContent='Choose two different players.';return false}var assigned=tournamentAssignedNames(id),played=tournamentPlayedNames();if(picked.some(n=>played.has(n.toLocaleLowerCase()))){if(status)status.textContent='A player who has already played cannot be reassigned.';return false}if(picked.some(n=>assigned.has(n.toLocaleLowerCase()))){if(status)status.textContent='Player already assigned to another tournament team. Choose an available player.';return false}var next=picked.join(' / '),old=e.name,wasPending=!!e._scsPendingTeam;if(old===next){delete e._scsPendingTeam;return true}e.name=next;delete e._scsPendingTeam;if(!assistSaved){saveAssistDraft();if(status)status.textContent='Saved to draft.';if(!noRender)render();return true}try{await localTournamentSave(draw);if(saveFn&&saveFn!==localTournamentSave)await saveFn(draw);await localTournamentSave(draw);if(status)status.textContent='Saved automatically.';if(!noRender)render();return true;}catch(err){e.name=old;if(wasPending)e._scsPendingTeam=true;await localTournamentSave(draw).catch(function(){});if(status)status.textContent=err.message||'Could not save team entry.';return false}}
// Knockout owns its scoreboard snapshots, independent of the Court Center session.
function koScoreMatchesFixture(id,score){
 var info=matchInfo(id),names=score?.names;
 if(!info||!Array.isArray(names)||names.length!==entrySize()*2)return false;
 var a=splitTeam(info.a).players,b=splitTeam(info.b).players;
 return a.length===entrySize()&&b.length===entrySize()&&koTeamKey(a)===koTeamKey(names.slice(0,entrySize()))&&koTeamKey(b)===koTeamKey(names.slice(entrySize()));
}
function koCaptureMatchScore(id,game){
 if(!draw||!game||!koScoreMatchesFixture(id,game.score))return false;
 if(String(game.ccid||'').startsWith('match:')&&game.ccid!=='match:'+draw._scsCloudTournamentId+':'+String(id))return false;
 var score=game.score;
 if(!Array.isArray(score.completedSets)&&!Array.isArray(score.currentScore))return false;
 if(!draw.matchScores)draw.matchScores={};
 var old=draw.matchScores[id];
 var next=JSON.parse(JSON.stringify(score));
 if(old&&JSON.stringify(old)===JSON.stringify(next))return false;
 draw.matchScores[id]=next;
 var match=Array.isArray(draw.matches)&&draw.matches.find(function(m){return String(m.id)===String(id)});
 if(match)match.scoreboard=JSON.parse(JSON.stringify(next));
 return true;
}
// Apply confirmed results using fixture identity, not display order.
function koTeamKey(value){return (Array.isArray(value)?value:String(value||'').split(' / ')).map(x=>String(x).trim()).sort().join(' / ');}
function koMergeApproved(id,g){
 if(!g||g.court_center_status!=='approved'||!g.score?.finished||!['L','R'].includes(g.winner))return false;
 var info=matchInfo(id);if(!info||!Array.isArray(g.pair1)||!Array.isArray(g.pair2))return false;
 var a=koTeamKey(info.a),b=koTeamKey(info.b),l=koTeamKey(g.pair1),r=koTeamKey(g.pair2);
 if(!a||!b||a===b||!((a===l&&b===r)||(a===r&&b===l)))return false;
 var winner=g.winner==='L'?l:r,next={winner:winner===a?info.a:info.b,loser:winner===a?info.b:info.a};
 draw.results=draw.results||{};var changed=JSON.stringify(draw.results[id])!==JSON.stringify(next);if(changed)draw.results[id]=next;
 return koCaptureMatchScore(id,g)||changed;
}
function receiveLiveMatches(rows,redraw=true){
 if(koHome||groupChildMode||!draw?.live||!draw._scsCloudTournamentId||!root||root.hidden)return false;
 var relevant=rows.filter(r=>!r.deleted&&r.tournament_id===draw._scsCloudTournamentId&&r.status==='approved');
 var changed=false;for(var m of draw.matches||[]){var row=relevant.find(r=>String(r.match_key)===String(m.id));if(row)changed=koMergeApproved(m.id,{...row.data,court_center_status:'approved'})||changed;}
 if(changed){koUpdateCompletion(draw);if(!readonly&&redraw)localTournamentSave(draw).catch(e=>console.warn("Knockout result save:",e));if(redraw)render();}return changed;
}
function koApprovalRow(id,rows){var info=matchInfo(id);return info&&window.SCSiFix?.approvalRow(draw._scsCloudTournamentId,id,splitTeam(info.a).players,splitTeam(info.b).players,rows);}
function koApprovalGame(id,game){var row=koApprovalRow(id);return row?{...game,...row.data,court:row.court,tournament_match:id,score_status:'scored',court_center_status:row.status==='approved'?'approved':'playing'}:game;}
function koScoreForMatch(id){
 var match=draw&&Array.isArray(draw.matches)&&draw.matches.find(function(m){return String(m.id)===String(id)});
 var saved=(draw&&draw.matchScores&&draw.matchScores[id])||(match&&match.scoreboard);
 var row=draw?._scsCloudTournamentId&&window.SCSLiveMatches?.values?.().find(r=>!r.deleted&&r.tournament_id===draw._scsCloudTournamentId&&String(r.match_key)===String(id));
 if(row)return koScoreMatchesFixture(id,row.data?.score)?row.data.score:null;
 var game=window.SCSCourtCenter&&SCSCourtCenter.tournamentGame&&SCSCourtCenter.tournamentGame(id,draw);
 if(game)return koScoreMatchesFixture(id,game.score)?game.score:null;
 return koScoreMatchesFixture(id,saved)?saved:null;
}
function koUpdateCompletedScore(id,score,winner){if(readonly)return false;
 if(readonly||!draw||!score||!score.finished||!koScoreMatchesFixture(id,score))return false;
 if(!draw.matchScores)draw.matchScores={};draw.matchScores[id]=JSON.parse(JSON.stringify(score));
 var m=Array.isArray(draw.matches)&&draw.matches.find(function(x){return String(x.id)===String(id)});if(m)m.scoreboard=JSON.parse(JSON.stringify(score));
 var info=matchInfo(id);if(info&&info.a&&info.b){if(!draw.results)draw.results={};draw.results[id]={winner:winner==='L'?info.a:info.b,loser:winner==='L'?info.b:info.a};}
 localTournamentSave(draw);render();return true;
}
function openMatchScore(id,editable){
 var score=koScoreForMatch(id);
 if(score&&!SCSSharedMatchCenter.hasDetailedScore(score))return;
 if(!score||!window.SCSScoring||typeof SCSScoring.openCompleted!=='function'){
  selected=id;render();return;
 }
 if(!readonly){var g=window.SCSCourtCenter&&SCSCourtCenter.tournamentGame&&SCSCourtCenter.tournamentGame(id,draw);if(koCaptureMatchScore(id,g))localTournamentSave(draw);}
 if(editable&&!readonly&&SCSScoring.openEditableCompleted)SCSScoring.openEditableCompleted(id,score,function(payload,winner){return koUpdateCompletedScore(id,payload,winner)},function(){if(root)root.hidden=false;});else SCSScoring.openCompleted(score,function(){if(root)root.hidden=false;});
}
function scoreSummary(g){if(!g||!g.score)return '';var s=g.score,sets=Array.isArray(s.completedSets)?s.completedSets:[];if(sets.length)return sets.map(function(x){return Array.isArray(x.score)?x.score.join('–'):''}).filter(Boolean).join(' · ');return Array.isArray(s.currentScore)?s.currentScore.join('–'):''}
function currentServingPlayer(g){var sc=g&&g.score;if(!sc||sc.finished===true||!Array.isArray(sc.names)||!Number.isInteger(sc.server))return '';return sc.names[sc.server]||''}
function details(){
 if(!selected)return '<p class="scs-tm-hint">Tap a numbered junction to see the two '+(entrySize()===1?'players':'teams')+' playing.</p>';
 var m=getMatch(selected),info=matchInfo(selected),r=draw.results[selected],g=window.SCSCourtCenter&&window.SCSCourtCenter.tournamentGame&&window.SCSCourtCenter.tournamentGame(selected,draw);if(!m)return '';
 // Show the already-proven Generated Match card in the dedicated selected-match space.
 if(draw.knockoutFixturesGenerated&&window.SCSSharedMatchCenter&&typeof SCSSharedMatchCenter.completed==='function')return knockoutFixtureCards(selected);
 var score=scoreSummary({score:koScoreForMatch(selected)});
 // Reuse the one shared tournament result card below the bracket as well.
 if((score||r)&&window.SCSSharedMatchCenter&&typeof SCSSharedMatchCenter.completed==='function'){
  var winner='';if(r&&r.winner){if(String(r.winner)===String(info.a))winner='left';else if(String(r.winner)===String(info.b))winner='right'}
  var left=splitTeam(info.a).players,right=splitTeam(info.b).players;
  return SCSSharedMatchCenter.completed({number:matchDisplayLabel(selected),title:'Match '+matchDisplayLabel(selected),left:info.a,right:info.b,leftPlayers:left,rightPlayers:right,score:String(score||'').replace(/\s*·\s*/g,' | '),server:currentServingPlayer(g),winner:winner,playerRenderer:tournamentPlayerRow});
 }
 if(tournamentStarted()&&!readonly&&!r&&window.SCSSharedMatchCenter&&typeof SCSSharedMatchCenter.panel==='function'){
  var assigned=!!(g&&g.court);
  return SCSSharedMatchCenter.panel({courtCount:Math.max(1,Number(draw.numCourts)||1),courts:[],tab:'waiting',hideRanking:true,assigning:0,
   waiting:[{number:matchDisplayLabel(selected),heading:knockoutStageLabel(m),left:info.a,right:info.b,
    label:assigned?'Court '+g.court:'Assign Court',assigned:assigned,
    action:assigned?'':'onclick=\"SCSTournament.assign('+selected+')\"'}],completed:[],
   attrs:{change:n=>'',choose:n=>'',cancel:'',tab:id=>''}});
 }
 var h='<h3>Match '+esc(matchDisplayLabel(selected))+'</h3><p>'+esc(info.a)+' <b>VS</b> '+esc(info.b)+'</p>';
 if(!readonly&&!groupChildMode&&!tournamentStarted()){['a','b'].forEach(function(side){var src=m[side];if(editableEntryFromSource(src))h+='<button type="button" onclick="SCSTournament.editEntry('+src+')">Edit '+(side==='a'?'Team A':'Team B')+'</button> '})}
 if(!readonly&&!r&&g)h+='<p>Assigned to '+(g.court?'Court '+g.court:'waiting list')+'.</p>';return h
}
// V330: Generated knockout fixtures use the existing shared SCS match card.
// The bracket remains the authoritative source for match positions and BYEs.
var allMatchesExpanded=new Map();
function allMatchesKey(){return JSON.stringify([draw?._scsGroupEventId,draw?._scsGroupKnockoutStage,draw?._scsClientTournamentId||draw?.id||draw?.title]);}
function knockoutFixtureCards(onlyMatchId){
 if(!draw||!draw.matches||!draw.matches.length||!draw.knockoutFixturesGenerated)return '';
 // Capture completed scoring details while the court session is still available.
 if(!readonly&&window.SCSCourtCenter&&typeof SCSCourtCenter.tournamentGame==='function'){
  var scoreChanged=false;
  draw.matches.forEach(function(m){var g=SCSCourtCenter.tournamentGame(m.id,draw);if(g&&g.score&&g.score.finished===true)scoreChanged=koCaptureMatchScore(m.id,g)||scoreChanged;});
  if(scoreChanged)localTournamentSave(draw);
 }
 var shared=window.SCSSharedMatchCenter;
 if(!shared||typeof shared.completed!=='function')return '';
 var groups=new Map();
 orderedMatches().filter(function(m){return !m.third}).forEach(function(m){
  var round=knockoutStageLabel(m);
  if(!groups.has(round))groups.set(round,[]);
  groups.get(round).push(m);
 });
 var html=onlyMatchId?'':'<details class="scs-ko-generated-fixtures scs-ko-all-matches" '+(allMatchesExpanded.get(allMatchesKey())?'open ':'')+'data-matches-key="'+esc(allMatchesKey())+'" ontoggle="SCSTournament.rememberMatchesExpanded(this.open,this.dataset.matchesKey)"><summary>All Matches <span aria-hidden="true">⌄</span></summary>';
 groups.forEach(function(matches,round){
  if(!onlyMatchId)html+='<section class="scs-ko-fixture-round"><h4>'+esc(knockoutStageLabel(matches[0]))+'</h4>';
  matches.forEach(function(m){
   if(onlyMatchId&&String(m.id)!==String(onlyMatchId))return;
   var info=matchInfo(m.id),result=(draw.results||{})[m.id],game=window.SCSCourtCenter&&SCSCourtCenter.tournamentGame?SCSCourtCenter.tournamentGame(m.id,draw):null;
   var left=splitTeam(info.a).players,right=splitTeam(info.b).players;
   var winner=result&&result.winner===info.a?'left':result&&result.winner===info.b?'right':null;
   var savedScore=koScoreForMatch(m.id),scored=scoreSummary({score:savedScore});
   var card=shared.completed({number:matchDisplayLabel(m.id),title:knockoutStageLabel(m)+' · Match '+matchDisplayLabel(m.id),left:info.a,right:info.b,leftPlayers:left,rightPlayers:right,score:String(scored||'').replace(/\s*·\s*/g,' | '),winner:winner,playerRenderer:tournamentPlayerRow});
   if(!result){card=card.replace('<span class="scs-tm-completed-check">✓</span>','<span class="scs-ko-fixture-pending">○</span>')}
   // Reuse the existing team edit popup by tapping the team's player area.
   // Keep the shared match card markup and styles untouched.
    if(window.SCSTournamentEntry?.active?.()?.role!=='event'&&!readonly&&!groupChildMode&&!result&&!tournamentStarted()){ 
    ['a','b'].forEach(function(side,index){
     var src=m[side];
     if(!editableEntryFromSource(src))return;
     var target='<div class="scs-tm-completed-team ';
     var pos=card.indexOf(target);
     if(index===1)pos=card.indexOf(target,pos+target.length);
     if(pos<0)return;
     var end=card.indexOf('"',pos+target.length);
     if(end<0)return;
     card=card.slice(0,end+1)+' role="button" tabindex="0" aria-label="Edit Team '+(index===0?'A':'B')+'" onclick="SCSTournament.editEntry('+src+')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();SCSTournament.editEntry('+src+')}"'+card.slice(end+1);
    });
   }
   var actions='';
   var approvalRow=koApprovalRow(m.id);
   if(SCSSharedMatchCenter.hasDetailedScore(savedScore))actions+='<button type="button" onclick="SCSTournament.openMatchScore('+m.id+','+(!readonly&&!!result)+')">View Scoreboard</button>';
   if(!readonly&&!result){
    if(approvalRow?.status==='submitted')actions+='<button type="button" onclick="SCSTournament.approveLive('+m.id+')">Approve Result</button>';
    else if(game){actions+='<span>Assigned to '+(game.court?'Court '+esc(game.court):'waiting list')+'</span>'}
    else if(draw.knockoutFixturesGenerated&&info.a&&info.b&&!/^(Winner|Loser) of |^Entry \d+$/.test(info.a)&&!/^(Winner|Loser) of |^Entry \d+$/.test(info.b)){
     actions+='<button type="button" '+(draw.live?'onclick="SCSTournament.assign('+m.id+')"':'disabled title="Start the event to assign courts"')+'>Assign Match</button>';
    }
   }
   html+='<div class="scs-ko-fixture-card scs-team-match-shell" data-match-id="'+m.id+'"'+(SCSSharedMatchCenter.hasDetailedScore(savedScore)?' role="button" tabindex="0" aria-label="Open match scoreboard" onclick="if(!event.target.closest(\'[onclick],button,a,input,select\'))SCSTournament.openMatchScore('+m.id+')" onkeydown="if(event.target===this&&(event.key===\'Enter\'||event.key===\' \')){event.preventDefault();SCSTournament.openMatchScore('+m.id+')}"':'')+'>'+card+(actions?'<div class="scs-ko-fixture-actions">'+actions+'</div>':'')+'</div>';
  });
  if(!onlyMatchId)html+='</section>';
 });
 return html+(onlyMatchId?'':'</details>');
}
async function changePatternSplit(side,value){
 if(readonly||!byeSelection||byeSelection.committing)return false;
 var n=byeSelection.total,left=side==='reset'?Math.ceil(n/2):side==='right'?n-Number(value):Number(value);
 if(!Number.isInteger(left)||left<1||left>=n)return false;
 var right=n-left,needLeft=firstRoundByeNeed(left),needRight=firstRoundByeNeed(right);
 var patterns=await buildByePatterns(Array.from({length:left},function(_,i){return i+1}),Array.from({length:right},function(_,i){return left+i+1}),needLeft,needRight);
 if(!patterns.left.length||!patterns.right.length){alert('This split has no valid bracket pattern.');return false}
 if(!byeSelection||byeSelection.committing)return false;
 Object.assign(byeSelection,{leftCount:left,needLeft:needLeft,needRight:needRight,leftPatterns:patterns.left,rightPatterns:patterns.right,leftIndex:0,rightIndex:0});
 applyCurrentByePattern();return true;
}
function patternSplitSelect(side){
 var current=side==='left'?byeSelection.leftCount:byeSelection.total-byeSelection.leftCount;
 return '<label class="scs-pattern-split-field">'+(side==='left'?'Left teams':'Right teams')+'<select aria-label="'+(side==='left'?'Left teams':'Right teams')+'" onchange="SCSTournament.changePatternSplit(\''+side+'\',this.value)">'+Array.from({length:byeSelection.total-1},function(_,i){var n=i+1;return '<option value="'+n+'"'+(n===current?' selected':'')+'>'+n+'</option>'}).join('')+'</select></label>';
}
function patternEditorCard(){
  if(!byeSelection)return '';
  var p=byeSelection.patternMode==='right'?(byeSelection.rightPatterns[byeSelection.rightIndex]||{}):(byeSelection.leftPatterns[byeSelection.leftIndex]||{}),n=byeSelection.patternMode==='right'?byeSelection.total-byeSelection.leftCount:byeSelection.leftCount,cut=p&&p.cut!=null?Number(p.cut):Math.ceil(n/2);
  return '<div class="scs-tm-pattern-dashboard"><div class="scs-tm-pattern-title"><span class="scs-tm-kicker">ASSIST · STEP 2 OF 4</span><h2>Tournament Pattern</h2><p>Choose the bracket structure and BYE positions for each side.</p></div><div class="scs-pattern-split-controls">'+patternSplitSelect('left')+patternSplitSelect('right')+'<button type="button" onclick="SCSTournament.changePatternSplit(\'reset\')">Reset split</button></div><p class="scs-pattern-split-help">'+byeSelection.total+' teams total · BYEs are calculated automatically.</p><div class="scs-tm-bye-summary"><span><b>Left Side</b><em>'+byeSelection.needLeft+' '+(byeSelection.needLeft===1?'BYE':'BYEs')+'</em></span><span><b>Right Side</b><em>'+byeSelection.needRight+' '+(byeSelection.needRight===1?'BYE':'BYEs')+'</em></span></div><div class="scs-tm-pattern-controls"><div class="scs-tm-pattern-tabs"><button type="button" class="'+(byeSelection.patternMode==='left'?'active':'')+'" onclick="SCSTournament.setByePatternMode(\'left\')">Left</button><button type="button" class="'+(byeSelection.patternMode==='right'?'active':'')+'" onclick="SCSTournament.setByePatternMode(\'right\')">Right</button></div><div class="scs-tm-pattern-row"><button type="button" class="scs-tm-pattern-arrow" onclick="SCSTournament.nextByePattern(-1)">‹</button><span class="scs-tm-pattern-label"><b>Pattern '+byePatternNumber()+' of '+byePatternCount()+'</b><small class="scs-tm-pattern-split">Top '+cut+' · Bottom '+Math.max(0,n-cut)+'</small></span><button type="button" class="scs-tm-pattern-arrow" onclick="SCSTournament.nextByePattern(1)">›</button></div></div><div class="scs-tm-bye-actions">'+(savedPatternEditing?'<button type="button" class="scs-tm-primary" onclick="SCSTournament.confirmByeSelection()">Save Pattern</button><button type="button" onclick="SCSTournament.cancelByeSelection()">Cancel</button>':'<button type="button" onclick="SCSTournament.assistClearPattern()">Clear Pattern</button>')+'</div></div>';
}
function savedTournamentCard(){var saved=localTournamentLoad();if(!saved)return '';var left=Number(saved.leftCount||Math.ceil((saved.entries||[]).length/2)),right=(saved.entries||[]).length-left,live=saved.live===true;return '<section class="scs-tm-saved-card"><div><small>'+(live?'TOURNAMENT LIVE':'SAVED TOURNAMENT')+'</small><h3>'+esc(saved.title||'Tournament')+'</h3><p>'+left+' Left · '+right+' Right · '+(saved.matches||[]).length+' Matches'+(live?' · '+Math.max(1,Number(saved.numCourts)||1)+' Courts':'')+'</p></div><button type="button" class="scs-tm-start-live" onclick="SCSTournament.enterSavedTournament()">'+(live?'● <span>Tournament Live</span>':'▶ <span>Tournament Start</span>')+'</button></section>'}
function openEventSetup(){if(!root)return;switchTournamentTab('main')}
function prioritizeEventActions(overview,schedule,settings){
 const start=schedule?.querySelector('[data-event-start]');
 if(!start||readonly||groupChildMode||tournamentStarted()||draw.status==='completed')return;
 const bar=document.createElement('section'),edit=document.createElement('button');
 bar.className='scs-prestart-actions';
 bar.setAttribute('aria-label','Event actions');
 edit.type='button';
 edit.textContent='Edit event setup';
 edit.onclick=()=>{
  if(eventStarting||readonly||tournamentStarted())return;
  if(koAssistAvailable(koActiveId))return koOpenSavedAssist(koActiveId);
  const target=settings||bar;
  if(settings)settings.open=true;
  (target.querySelector('summary,button')||target).focus({preventScroll:true});
  target.scrollIntoView({block:'center'});
 };
 bar.insertAdjacentHTML('beforeend',SCSEventCourtPool.startPicker(SCSEventCourtPool.ids(draw).length));bar.append(start);if(window.SCSTournamentEntry?.active?.()?.role!=='event')bar.append(edit);schedule.remove();
 overview.prepend(bar);
}
function eventScheduleControls(){
 var n=SCSEventCourtPool.ids(draw).length;
 if(readonly)return '<h3>Schedule & Courts</h3><p>'+n+' court'+(n===1?'':'s')+'</p><p>'+(draw.live?'Event live':'Event not started')+'</p>';
 return '<h3>Schedule & Courts</h3>'+(draw.live?'<p data-event-court-summary>'+n+' court'+(n===1?'':'s')+' · Event live</p><div class="scs-tm-court-picker"><button type="button" onclick="SCSTournament.setTournamentCourts(-1)" aria-label="Fewer courts">−</button><b>'+n+'</b><button type="button" onclick="SCSTournament.setTournamentCourts(1)" aria-label="More courts">+</button></div><button type="button" class="scs-event-open-match" onclick="SCSTournament.openEventMatchCenter()">Open Assign &amp; Approve →</button>':'<p>Select courts, review the draw, then start the event.</p><div class="scs-tm-court-picker" data-event-court-picker><button type="button" aria-label="Fewer courts" onclick="SCSTournament.setTournamentCourts(-1)">−</button><b>'+n+'</b><button type="button" aria-label="More courts" onclick="SCSTournament.setTournamentCourts(1)">+</button></div><button type="button" class="scs-tm-start-live" data-event-start onclick="SCSTournament.startSavedTournament()">▶ Start Event</button>');
}
function tournamentStartPanel(){
 if(draw.live)return liveTournamentPanel();
 if(groupChildMode)return '<section class="scs-tm-start-panel"><p>'+(window.SCSTournamentLocal?.confirmedGroupKnockoutPublication(draw)?'Published · Start from Run Event':'Waiting for Tournament Manager to publish')+'</p></section>';
 return '<section class="scs-tm-start-panel scs-event-not-started"><div class="scs-event-setup-prompt"><div class="scs-event-setup-heading"><span class="scs-event-setup-icon" aria-hidden="true">⚙</span><div><small>BEFORE THE FIRST MATCH</small><h3>Set up your event</h3></div><span class="scs-event-setup-badge">Not started</span></div><p>Review scoring rules and courts, then start the event to assign matches.</p><button type="button" class="scs-event-setup-action" onclick="SCSTournament.openEventSetup()"><span>Event Setup</span><span aria-hidden="true">→</span></button></div><div class="scs-prestart-match-list">'+orderedMatches().map(function(m){var info=matchInfo(m.id);return '<article class="scs-overview-card"><h4>'+esc(knockoutStageLabel(m))+' · Match '+matchDisplayLabel(m.id)+'</h4><p>'+esc(info.a)+' vs '+esc(info.b)+'</p>'+(!readonly?'<button type="button" disabled aria-label="Assign court unavailable before event starts">Assign Court</button>':'')+'</article>'}).join('')+'</div></section>';
}
function setTournamentCourts(delta){if(readonly)return false;if(root?._scsEventCourtPool?.active)return root._scsEventCourtPool.resize(delta);
 if(!draw||draw.live)return false;
 var current=Math.max(1,Math.min(20,Number(draw.numCourts)||2));
 var next=Math.max(1,Math.min(20,current+Number(delta||0)));
 if(next===current)return;
 draw.numCourts=next;
 // Update only the court picker and its preview. A full render() exits the Assist
 // step and takes the user back to the bracket page.
 var picker=root&&root.querySelector('[data-event-court-picker] b');
 if(picker)picker.textContent=String(next);
 var preview=root&&root.querySelector('.scs-tm-live-prestart .scs-tm-prestart-courts');
 if(preview)preview.innerHTML=Array.from({length:next},function(_,i){return '<div class="scs-tm-court-card is-free"><div class="scs-tm-court-head"><strong>COURT '+(i+1)+'</strong><span>FREE</span></div><p>Available when tournament starts</p></div>'}).join('');
 localTournamentSave(draw);
}
var eventStarting=false;
function knockoutStartStatus(text){var node=root&&root.querySelector('[data-event-start-status]');if(!node&&root){node=document.createElement('p');node.dataset.eventStartStatus='';node.setAttribute('role','status');root.querySelector('[data-event-start]')?.after(node);}if(node)node.textContent=text;}
async function startSavedTournament(){if(readonly||!draw)return false;if(window.SCSTournamentEntry?.forParent?.(koMain)?.role==='admin')return false;if(eventStarting)return false;var issues=knockoutEventSetupIssues();if(issues.length){knockoutStartStatus('Complete Event setup: '+issues.join(' '));return false;}eventStarting=true;var button=root&&root.querySelector('[data-event-start]'),caption=button?.textContent;if(button){button.disabled=true;button.textContent='Starting event…';button.setAttribute('aria-busy','true');}knockoutStartStatus('Confirming courts…');SCSEventCourtPool.refreshControls(root);try{var allocated=await SCSEventCourtPool.prepareStart(root);if(allocated){draw.courtNumbers=allocated;draw.numCourts=allocated.length;}knockoutStartStatus('Preparing event courts… Your saved setup is retained.');return await startSavedTournamentRun()}catch(error){knockoutStartStatus(error.message||'Could not start this event. Retry.');return false;}finally{eventStarting=false;if(button&&button.isConnected){button.disabled=false;button.textContent=caption;button.removeAttribute('aria-busy');}SCSEventCourtPool.refreshControls(root);}}
async function startSavedTournamentRun(){if(readonly)return false;
 if(tournamentStarted()){render();return}
 if(!koFixturesReady()){alert('Generate fixtures before starting the tournament.');return}
 if(!window.SCSCourtCenter||typeof SCSCourtCenter.startTournament!=='function'){alert('Court Center is still loading. Please try again.');return}
 var previousLive=draw.live,previousLivePage=draw.livePage,previousStartedAt=draw.startedAt;
 try{
  draw.numCourts=Array.isArray(draw.courtNumbers)&&draw.courtNumbers.length?draw.courtNumbers.length:Math.max(1,Math.min(20,Number(draw.numCourts)||2));
  // Start the Court Center first. Only a successful start marks this event live.
  await SCSCourtCenter.startTournament(draw,draw.numCourts);
 }catch(e){draw.live=previousLive;draw.livePage=previousLivePage;knockoutStartStatus(e.message||'Could not start the live tournament. Retry.');return false}
 draw.live=true;draw.livePage=true;
 draw.startedAt=previousStartedAt||new Date().toISOString();
 if(!groupChildMode&&(!assistSaved||window.SCSTournamentEntry?.active?.()?.role==='event')){draw.assistFinalized=true;assistSaved=true;assistStep=0;tournamentActiveTab='match';root?.classList.remove('scs-ko-assist-active');}
 // Preserve this event's own cloud identity. A format-wide ID can point to
 // another event and must never be assigned here.
 await localTournamentSave(draw);
 render();
 // Start Event is an explicit save, not merely a delayed autosave. The durable
 // outbox created by localTournamentSave keeps the update for offline retry.
 try{
  if(typeof window.SCSTournamentStore?.save==='function')await koSaveCloudNow(draw);
  if(saveFn&&saveFn!==localTournamentSave)await saveFn(draw);
 }catch(e){console.warn('Event started locally; Supabase sync pending:',e);}
}
function sameSavedTournament(a,b){if(!a||!b)return false;const ac=a._scsCloudTournamentId,bc=b._scsCloudTournamentId;if(ac&&bc)return String(ac)===String(bc);const ag=a._scsGroupEventId||a._scsKoEventId,bg=b._scsGroupEventId||b._scsKoEventId;const as=String(a._scsGroupKnockoutStage??'main'),bs=String(b._scsGroupKnockoutStage??'main');if(ag&&bg)return String(ag)===String(bg)&&as===bs;const ai=a._scsClientTournamentId||a.id,bi=b._scsClientTournamentId||b.id;return !!(ai&&bi&&String(ai)===String(bi)&&as===bs);}
async function koResumeOpenedEvent(eventId,saved){
 if(!saved||!saved.matches||!saved.matches.length||!window.SCSCourtCenter||typeof SCSCourtCenter.resumeTournament!=='function')return;
 try{
  var state=await SCSCourtCenter.resumeTournament(saved);
  if(!state||!state.tournament||!sameSavedTournament(saved,state.tournament)||String(koActiveId)!==String(eventId)||koHome||!root||root.hidden)return;
  var resumed=preserveTeamPlayerDetails(state.tournament);if(draw?.liveTab)resumed.liveTab=draw.liveTab;
  ['_scsCloudTournamentId','_scsClientTournamentId','_scsKoMainId','_scsKoMainTitle','_scsKoEventId','_scsParentTournamentId','_scsParentTournamentTitle'].forEach(function(key){if(saved[key]!=null&&resumed[key]==null)resumed[key]=saved[key]});
  resumed.live=true;resumed.livePage=true;resumed.assistFinalized=true;resumed.numCourts=Math.max(1,Number(state.courtCount)||Number(saved.numCourts)||1);
  draw=resumed;assistSaved=true;creationScreenPinned=false;bracketViewInitialized=false;bracketScrollState=null;selected=null;swapEntryId=null;
  await localTournamentSave(resumed);if(draw===resumed&&!koHome&&root&&!root.hidden)render();
 }catch(e){console.warn('Tournament session resume:',e&&e.message||e)}
}
// Entering a selected tournament is navigation. Its permissions come from
// that tournament, rather than a read-only event visited earlier in the session.
async function enterSavedTournament(){
 mixedParentContext=null;viewerMode=false;readonly=false;groupChildMode=false;
 root=document.getElementById('scsTournamentOverlay');
 if(!root)throw Error('Tournament workspace is unavailable. Reload the app and retry.');
 root.classList.remove('scs-tm-group-child');
 koMainStart();koShowHome();
}
function continueSavedTournament(row){
 if(!row?.state||row.format!=='knockout')throw Error('The selected Knockout tournament could not be loaded.');
 mixedParentContext=null;viewerMode=false;readonly=false;groupChildMode=false;
 if(row.state._scsMainTournament)koAdoptCloudMaster(row.state,row._scsEventStates||[]);
 else koAdoptCloudEvent(row.state);
 return enterSavedTournament();
}

function openCourtCenter(){if(readonly)return false;if(window.SCSCourtCenter&&typeof window.SCSCourtCenter.open==='function'){window.SCSCourtCenter.open();return}alert('Court Center is not available.')}
async function resumeGroupCourtSession(){
 if(!groupChildMode||!draw||draw.live!==true||!window.SCSCourtCenter)return false;
 const target=draw;const current=()=>draw===target&&!koHome&&root&&!root.hidden;try{
  var state=typeof SCSCourtCenter.resumeTournament==='function'?await SCSCourtCenter.resumeTournament(draw):null;
  if(!current())return false;if(!state&&typeof SCSCourtCenter.startTournament==='function')state=await SCSCourtCenter.startTournament(draw,Math.max(1,Number(draw.numCourts)||1));
  if(!state||!current())return false;
  if(Array.isArray(draw.courtNumbers)){draw.numCourts=draw.courtNumbers.length;if(Number(state.courtCount)!==draw.numCourts&&SCSCourtCenter.setCourtNumbers)await SCSCourtCenter.setCourtNumbers(draw.courtNumbers,draw);}else draw.numCourts=Math.max(1,Number(state.courtCount)||Number(draw.numCourts)||1);
  await new Promise(resolve=>requestAnimationFrame(resolve));
  if(!current())return false;if(!refreshKnockoutPanels())render();return true;
 }catch(e){console.warn('Group knockout Court Center recovery:',e&&e.message||e);return false}
}
function liveTournamentPanel(){
  if(!draw||!tournamentStarted())return '';
  var state=window.SCSCourtCenter&&SCSCourtCenter.liveState?SCSCourtCenter.liveState():{ready:false,courtCount:Number(draw.numCourts)||1,games:[]};
  var allGames=sameSavedTournament(draw,state.tournament)?(state.games||[]):[];
  function tg(id){return SCSCourtCenter.tournamentGame(id,draw)}
  var matches=draw.matches.map(function(m){return {m:m,info:matchInfo(m.id),g:koApprovalGame(m.id,tg(m.id))}});
  var completed=matches.filter(function(x){return (x.g&&x.g.court_center_status==='approved')||!!draw.results[x.m.id]});
   var waiting=matches.filter(function(x){return (!x.g||x.g.court_center_status!=='approved')&&!draw.results[x.m.id]&&!/^(Winner|Loser) of /.test(x.info.a)&&!/^(Winner|Loser) of /.test(x.info.b)&&!/^Entry \d+$/.test(x.info.a)&&!/^Entry \d+$/.test(x.info.b)});
  var recentPlayers=latestCompletedPlayerKeys(allGames),freshWaiting=waiting.filter(function(x){return !x.g&&!matchNeedsRest(x.m,recentPlayers)}),canRotate=freshWaiting.length>0;
  waiting.sort(function(a,b){var ar=!a.g&&matchNeedsRest(a.m,recentPlayers),br=!b.g&&matchNeedsRest(b.m,recentPlayers);return Number(ar)-Number(br)||matchDisplayNumber(a.m.id)-matchDisplayNumber(b.m.id)});
  var upcoming=waiting.filter(function(x){var g=x.g;if(!g)return true;return !g.started_at&&g.score_status!=='scoring'&&g.score_status!=='scored'&&g.court_center_status!=='approved'});
  var sharedOrder=SCSTournamentOrder.forEvent(draw),order=new Map(sharedOrder.map(function(x){return [String(x.matchId),x.order]}));var sharedReasons=new Map(sharedOrder.map(function(x){return [String(x.matchId),x.reason]}));upcoming.sort(function(a,b){return (order.get(String(a.m.id))||99999)-(order.get(String(b.m.id))||99999)});
  var tab=draw.liveTab||'waiting',targetCourt=Number(draw.assigningCourt)||0;
  function scoreText(g){if(!g)return '';var sc=g.score;if(!sc)return '';if(typeof sc==='string')return sc;var sets=Array.isArray(sc.completedSets)?sc.completedSets:(Array.isArray(sc.sets)?sc.sets:[]);if(sets.length)return sets.map(function(x){if(Array.isArray(x.score))return x.score.join('–');return (x.a!=null?x.a:x.left)+'–'+(x.b!=null?x.b:x.right)}).join('  |  ');if(sc.currentScore)return sc.currentScore.join(' – ');return ''}
  function teamPlayers(label){var parts=splitTeam(label||'').players;return parts.length?parts.map(tournamentPlayerRow).join(''):esc(label||'')}
  var courtCount=SCSEventCourtPool.ids(draw).length;
  var courts=Array.from({length:courtCount},function(_,i){
    var n=SCSEventCourtPool.ids(draw)[i],g=allGames.find(function(x){return Number(x.court)===n&&x.court_center_status!=='approved'});
    if(!g)return {number:n};
    var id=Number(g.tournament_match),info=id?matchInfo(id):null,ready=g.score_status==='scored',playing=g.score_status==='scoring';
    return {number:n,playerRenderer:tournamentPlayerRow,match:{koPasswordKey:!readonly&&!ready&&!playing&&!g.started_at?id:null,management:readonly?null:{tournamentId:draw._scsCloudTournamentId,matchKey:String(id)},status:ready?'AWAITING APPROVAL':playing?'IN PROGRESS':'ASSIGNED (Not Started)',label:knockoutStageLabel(getMatch(id))+' · MATCH '+matchDisplayLabel(id),left:(g.pair1||[]).length?g.pair1:splitTeam(info?info.a:'').players,right:(g.pair2||[]).length?g.pair2:splitTeam(info?info.b:'').players,scoreData:g.score,score:scoreText(g),server:currentServingPlayer(g),winner:g&&g.winner==='L'?'left':g&&g.winner==='R'?'right':null,ready:ready,started:playing||ready||!!g.started_at,scoreboardAction:ready&&SCSSharedMatchCenter.hasDetailedScore(g.score)?'onclick="SCSTournament.openMatchScore('+id+',false)"':'',action:ready?'onclick="SCSTournament.approveLive('+id+')"':playing?'onclick="SCSTournament.openCourtScore('+id+')"':'onclick="SCSTournament.startCourtMatch('+id+')"',actionLabel:ready?'Approve Result':playing?'Continue Scoring':'Start Match',cardAction:'data-ko-court-card="'+id+'"'}};
  });
  return '<div class="scs-tm-unified-match-center">'+SCSSharedMatchCenter.panel({matchCards:true,approvalScope:[koMain?._scsCloudTournamentId,draw._scsParentTournamentId,draw._scsCloudTournamentId],eventTitle:draw.title,courtCount,courts,tab,hideRanking:true,upcomingOnly:true,orderedWaiting:true,assigning:0,
    underApproval:matches.filter(function(x){return x.g&&x.g.score_status==='scored'&&x.g.court_center_status!=='approved'&&!draw.results[x.m.id]}).map(function(x){return {number:matchDisplayLabel(x.m.id),title:knockoutStageLabel(x.m)+' · Match '+matchDisplayLabel(x.m.id),left:x.info.a,right:x.info.b,leftPlayers:(x.g.pair1||[]).length?x.g.pair1:splitTeam(x.info.a).players,rightPlayers:(x.g.pair2||[]).length?x.g.pair2:splitTeam(x.info.b).players,scoreData:x.g.score,score:scoreText(x.g),winner:x.g.winner==='L'?'left':x.g.winner==='R'?'right':null,playerRenderer:tournamentPlayerRow,scoreboardAction:SCSSharedMatchCenter.hasDetailedScore(x.g.score)?'onclick="SCSTournament.openMatchScore('+x.m.id+',false)"':'',action:readonly?'':'onclick="SCSTournament.approveLive('+x.m.id+')"',actionLabel:'Approve Result'}}),
    waiting:upcoming.map(function(x){var g=x.g,assigned=!!(g&&g.court),reason=sharedReasons.get(String(x.m.id))||(!g&&canRotate&&matchNeedsRest(x.m,recentPlayers)?'Players resting':'');return {matchStatus:assigned?'ready':reason?'waiting':'ready',number:matchDisplayLabel(x.m.id),heading:knockoutStageLabel(x.m),left:x.info.a,right:x.info.b,label:assigned?'Court '+g.court+' · Assigned':reason||'Assign + Start',assigned:assigned,action:assigned||reason?'':!draw.live?'disabled aria-label="Start the event to assign courts"':'onclick="SCSTournament.assign('+x.m.id+')"'}}),
   completed:completed.map(function(x){var r=draw.results[x.m.id],winner=r?(r.winner===x.info.a?'left':r.winner===x.info.b?'right':null):null;if(!winner)winner=x.g&&x.g.winner==='L'?'left':x.g&&x.g.winner==='R'?'right':null;return {number:matchDisplayLabel(x.m.id),title:knockoutStageLabel(x.m)+' · Match '+matchDisplayLabel(x.m.id),left:x.info.a,right:x.info.b,leftPlayers:splitTeam(x.info.a).players,rightPlayers:splitTeam(x.info.b).players,scoreData:koScoreForMatch(x.m.id),score:scoreText(x.g)||scoreSummary({score:koScoreForMatch(x.m.id)}),winner:winner,playerRenderer:tournamentPlayerRow,action:SCSSharedMatchCenter.hasDetailedScore(koScoreForMatch(x.m.id))?'onclick="SCSTournament.openMatchScore('+x.m.id+')"':'',actionLabel:'View Scoreboard',cardAction:SCSSharedMatchCenter.hasDetailedScore(koScoreForMatch(x.m.id))?'data-ko-completed-card="'+x.m.id+'"':''}}),
   attrs:{change:n=>'onclick="SCSTournament.changeLiveCourts('+n+')"',choose:n=>'',cancel:'onclick="SCSTournament.cancelCourtSelection()"',tab:id=>'onclick="SCSTournament.liveTab(\''+id+'\')"'}
  })+'</div>';
}
var creationScreenPinned=false;var bracketViewInitialized=false;var bracketScrollState=null;
/* V127: view-only tabs; switching does not recreate the bracket or court session. */
var tournamentActiveTab='main';
var tournamentCenterTab='courts';
function switchTournamentCenterTab(name){
 if(['flowchart','courts','matches'].indexOf(name)<0)return;
 tournamentCenterTab=name;
 if(!root)return;
 root.querySelectorAll('[data-tm-center-tab]').forEach(function(button){
  var active=button.getAttribute('data-tm-center-tab')===name;
  button.classList.toggle('active',active);
  button.setAttribute('aria-selected',active?'true':'false');
 });
 root.querySelectorAll('[data-tm-center-panel]').forEach(function(panel){
  panel.hidden=panel.getAttribute('data-tm-center-panel')!==name;
 });
 if(name==='flowchart'){requestAnimationFrame(function(){applyZoom();wires();bindGestures()})}
}
function knockoutEventSetupIssues(){
 if(readonly||draw?.live||draw?.status==='completed')return [];
 if(!draw)return ['Complete event setup.'];
 var teams=(draw.entries||[]).map(function(e){return splitTeam(e.name||'').players;});
 var rules=configuredEventRules();
 var extra=ScsApi.events.ruleFormIssues(root,rules,'#scsEventMatchSets',i=>'#scsEventSet'+(i+1)+'Win',i=>'#scsEventSet'+(i+1)+'Max');
 return ScsApi.events.setupIssues({title:draw.title,playersPerEntry:entrySize(),teams:teams,minimum:4,courts:draw.numCourts??1,rules:rules,extra:extra});
}
function knockoutEventAssistSteps(){
 var teams=(draw&&draw.entries||[]).map(function(e){return splitTeam(e.name||'').players;}),rules=draw&&configuredEventRules();
 var teamsReady=ScsApi.events.setupIssues({title:'Event',playersPerEntry:entrySize(),teams:teams,minimum:4,courts:1}).length===0;
 var scoringReady=ScsApi.events.validScoringRules(rules)&&ScsApi.events.ruleFormIssues(root,rules,'#scsEventMatchSets',i=>'#scsEventSet'+(i+1)+'Win',i=>'#scsEventSet'+(i+1)+'Max').length===0;
 return [
  {label:'Event name',done:!!String(draw&&draw.title||'').trim(),run:function(){var name=prompt('Event name',draw.title||'');if(name&&name.trim()){if(!ScsApi.events.allowEventName(koMain,name.trim().slice(0,120),koActiveId))return;draw.title=name.trim().slice(0,120);localTournamentSave(draw).then(render);}}},
  {label:entrySize()===1?'Players':'Players and Teams',done:teamsReady,run:function(){assistOpen(0);}},
  {label:'Scoring rules',done:scoringReady,run:function(){ScsApi.events.revealSetupField(root.querySelector('#scsEventMatchSets'));}},
  {label:'Courts (optional)',done:Number.isInteger(Number(draw?.numCourts??0))&&Number(draw?.numCourts??0)>=0,run:function(){ScsApi.events.revealSetupField(root.querySelector('[data-event-court-picker] button'));}}
 ];
}
function refreshKnockoutEventGate(){if(root)ScsApi.events.gateNavigation(root,'data-tm-nav',knockoutEventSetupIssues(),tournamentActiveTab==='main',knockoutEventAssistSteps());}
function switchTournamentTab(name,preservePage=false){
 if(window.SCSTournamentEntry?.active?.()?.role==='event'&&name==='players')name='main';
 if(groupChildMode&&['main','flowchart','match'].indexOf(name)<0)return;
 
 if(koHome&&koMain){if(koActiveId)koOpenEvent(koActiveId,name);else alert('Add an event first.');return}
 if(['main','players','flowchart','match'].indexOf(name)<0)return;
 if(!preservePage&&['flowchart','match'].includes(name)&&knockoutEventSetupIssues().length){name='main';}

 if(!preservePage&&name==='match'&&draw&&draw.live===true&&tournamentActiveTab!==name)draw.liveTab=draw.liveTab||'waiting';
 tournamentActiveTab=name;
 if(!root)return;
 root.querySelectorAll('[data-tm-tab]').forEach(function(button){var active=button.getAttribute('data-tm-tab')===name;button.classList.toggle('active',active);button.setAttribute('aria-selected',active?'true':'false');if(active)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current')});
 root.querySelectorAll('[data-tm-panel]').forEach(function(panel){panel.hidden=panel.getAttribute('data-tm-panel')!==name});
 refreshKnockoutEventGate();
 if(!readonly)window.SCSTournamentCourts?.mountEventIassign?.(root,draw);
 window.SCSWorkspaceBounds?.commit();
 if(name==='flowchart'){finalizeBracketViewport();bindGestures();}
}

function spectatorMatchList(){
 if(!draw||!Array.isArray(draw.matches))return '';
 return '<section class="scs-tm-live-center" style="padding:14px"><h3>Matches</h3>'+draw.matches.filter(function(m){return !m.third}).map(function(m){
  var info=matchInfo(m.id),result=(draw.results||{})[m.id];
  return '<div class="scs-tm-pool" style="padding:12px;margin:8px 0"><strong>Match '+esc(String(matchDisplayLabel(m.id)))+'</strong><p>'+esc(info.a||'TBD')+' vs '+esc(info.b||'TBD')+'</p>'+(result?'<small>Completed · Winner: '+esc(String(result.winner||''))+'</small>':'<small>Upcoming</small>')+'</div>';
 }).join('')+'</section>';
}
function configuredEventRules(){return draw.scoringRules||{matchSets:3,setRules:[{win:15,max:21},{win:15,max:21},{win:11,max:11}]}}
function eventScoringSummary(){
 var rules=draw&&draw.scoringRules;if(!rules)return '';
 return (rules.matchSets===1?'1 set':'Best of 3')+' · '+rules.setRules.map(function(r,i){return 'Set '+(i+1)+': '+r.win+(r.max===r.win?' points':' points, win by 2, max '+r.max)}).join(' · ');
}
function eventScoringFormatChanged(){return ScsApi.events.keepEditorPosition(root,'#scsEventMatchSets',function(){var count=Number(root.querySelector('#scsEventMatchSets').value);root.querySelectorAll('[data-event-set]').forEach(function(row){row.hidden=Number(row.dataset.eventSet)>count});refreshKnockoutEventGate();});}
function eventScoringSettings(){
 var rules=configuredEventRules(),defaults=[{win:15,max:21},{win:15,max:21},{win:11,max:11}];
 return '<section class="scs-event-scoring-settings"><h3>Scoring rules</h3><label>Match format<select id="scsEventMatchSets" onchange="SCSTournament.eventScoringFormatChanged()" '+(readonly?'disabled':'')+'><option value="1"'+(rules.matchSets===1?' selected':'')+'>1 set</option><option value="3"'+(rules.matchSets===3?' selected':'')+'>Best of 3 sets</option></select></label>'+defaults.map(function(fallback,i){var r=rules.setRules[i]||fallback;return '<div class="scs-event-rule-row" data-event-set="'+(i+1)+'"'+(i>=rules.matchSets?' hidden':'')+'><strong>Set '+(i+1)+'</strong><label>Points to win<input id="scsEventSet'+(i+1)+'Win" type="number" min="1" inputmode="numeric" value="'+r.win+'" '+(readonly?'disabled':'')+'></label><label>Maximum<input id="scsEventSet'+(i+1)+'Max" type="number" min="1" inputmode="numeric" value="'+r.max+'" '+(readonly?'disabled':'')+'></label></div>'}).join('')+'<p>Win by 2 until the maximum. Set both values equal for first-to scoring.</p>'+(!readonly?'<button type="button" onclick="SCSTournament.applyEventScoringRules()">Apply scoring rules</button>':'')+'<p data-event-rules-status role="status">Changes apply to matches that have not started. Matches already scored keep their rules.</p></section>';
}
async function applyEventScoringRules(){
 if(readonly||!draw)return false;
 var count=Number(root.querySelector('#scsEventMatchSets').value),rules=[];
 if(count!==1&&count!==3)return false;
 for(var i=1;i<=count;i++){var win=Number(root.querySelector('#scsEventSet'+i+'Win').value),max=Number(root.querySelector('#scsEventSet'+i+'Max').value);if(!Number.isInteger(win)||!Number.isInteger(max)||win<1||max<win){root.querySelector('[data-event-rules-status]').textContent='Enter positive whole numbers. Maximum must be at least Points to win.';return false}rules.push({win:win,max:max})}
 var previous=draw.scoringRules;draw.scoringRules={matchSets:count,setRules:rules};
 try{if(window.SCSCourtCenter&&SCSCourtCenter.updateTournamentScoringRules)await SCSCourtCenter.updateTournamentScoringRules(draw,draw.scoringRules);await localTournamentSave(draw);if(saveFn&&saveFn!==localTournamentSave)await saveFn(draw);return ScsApi.events.keepEditorPosition(root,'#scsEventMatchSets',function(){var summary=root.querySelector('.scs-event-overview > .scs-overview-card');if(summary){var paragraphs=summary.querySelectorAll('p');if(paragraphs.length)paragraphs[paragraphs.length-1].textContent=eventScoringSummary();}var status=root.querySelector('[data-event-rules-status]');if(status)status.textContent='Scoring rules applied. Matches already started or scored keep their rules.';refreshKnockoutEventGate();return true;});}catch(error){draw.scoringRules=previous;var status=root.querySelector('[data-event-rules-status]');if(status)status.textContent=error.message||'Could not apply rules.';return false}
}
function connectKoCourtPool(){if(!root||!draw||koHome||readonly)return;
 const event=draw._scsCourtPoolEventId||draw._scsGroupEventId||draw._scsKoEventId||koActiveId;
 const parentRef=draw._scsParentTournamentId||draw._scsKoMainId;
 const parent=koMain&&(!parentRef||[koMain.id,koMain._scsClientTournamentId,koMain._scsCloudTournamentId].includes(parentRef))?koMain:{_scsClientTournamentId:parentRef,courtCount:draw._scsParentCourtCount};
 if(!event||!parent._scsClientTournamentId&&!parent.id&&!parent._scsCloudTournamentId)return;
 draw._scsCourtPoolEventId=event;draw._scsParentTournamentId=parentRef||parent._scsClientTournamentId||parent.id;
 SCSEventCourtPool.connect(root,{knockoutCards:true,playerRenderer:tournamentPlayerRow,readOnly:readonly,parent:()=>parent,eventId:event,format:parent._scsTournamentFormat||'knockout',state:()=>draw,onChange:async (numbers,receipt={})=>{const target=draw;if(JSON.stringify(target.courtNumbers)===JSON.stringify(numbers)&&Number(target.numCourts)===numbers.length)return;target.courtNumbers=numbers;target.numCourts=numbers.length;if(window.SCSCourtCenter?.setCourtNumbers){const live=SCSCourtCenter.liveState();if(live.tournament&&sameSavedTournament(target,live.tournament))await SCSCourtCenter.setCourtNumbers(numbers,target,receipt.readOnly===true);}if(draw!==target||koHome||!root?.isConnected||root.hidden)return;if(!receipt.readOnly)await localTournamentSave(target);if(draw===target&&!koHome){if(tournamentActiveTab==='main'){const summary=root.querySelector('[data-event-court-summary]');if(summary)summary.textContent=numbers.length+' court'+(numbers.length===1?'':'s')+' · Event live';refreshKnockoutEventGate();}else ScsApi.events.keepEditorPosition(root,'.scs-tm-court-picker',render);}}});
}
function updateKnockoutIdentity(){if(root&&draw&&!koHome){var eventId=draw._scsGroupEventId||draw._scsKoEventId||koActiveId||draw._scsClientTournamentId;window.ScsApi?.eventIdentity?.apply(root,koMain,eventId,ScsApi.eventIdentity.label(draw,koMain),draw._scsGroupKnockoutStage);}}
function organizeTournamentTabs(){
 updateKnockoutIdentity();
 connectKoCourtPool();
 if(!root||!draw||!draw.matches||!draw.matches.length||byeSelection||(!readonly&&!assistSaved&&assistStep>0))return;
 var summary=root.querySelector('.scs-tm-tournament-dashboard,.scs-tm-pattern-dashboard');
 var teamPanels=Array.from(root.querySelectorAll('.scs-tm-player-pool,.scs-tm-team-roster'));
 var workspace=root.querySelector('.scs-tm-workspace');
 var match=root.querySelector('.scs-tm-live-center,.scs-tm-start-panel');
 var hint=root.querySelector('.scs-tm-swap-hint');
 var details=root.querySelector('.scs-tm-details');
 var old=root.querySelector('.scs-tm-organized-tabs');if(old)old.remove();
 var live=draw.live===true||readonly;
 var tabs=groupChildMode?[['main','event'],['flowchart','tournament'],['match','match']]:[['main','event'],['flowchart','tournament'],['match','match']];
 var bar;
 if(window.ScsApi&&ScsApi.navigation&&typeof ScsApi.navigation.bottom==='function'){
  var host=document.createElement('div');
  host.innerHTML=ScsApi.navigation.bottom({active:tabs.find(function(t){return t[0]===tournamentActiveTab})?.[1]||'event',attribute:'data-tm-nav',ariaLabel:'Knockout tournament sections',tournamentName:koMain&&koMain.title||'Tournament',eventName:koMain&&koMain.events.find(function(e){return e.id===koActiveId})?.title||draw.title||'Event'});
  bar=host.firstElementChild;
  // Keep the shared Team Tournament navigation component and its icons.
  // Only change the label of its Clubs slot in the Knockout instance.
  var teamsNav=bar.querySelector('[data-tm-nav="clubs"]');
  if(teamsNav){
   var label=teamsNav.querySelector('.scs-tm-nav-label');
   if(label)label.textContent='Teams';
   else teamsNav.childNodes.forEach(function(node){if(node.nodeType===3&&node.textContent.trim()==='Clubs')node.textContent='Teams'});
   teamsNav.setAttribute('aria-label','Teams and Players');
  }
  bar.querySelectorAll('[data-tm-nav]').forEach(function(btn){
   btn.onclick=function(){
    root.classList.add('scs-ko-bottom-nav-page');
    var key=btn.getAttribute('data-tm-nav');
    if(['tournament','match'].includes(key)&&knockoutEventSetupIssues().length){switchTournamentTab('main');return;}
    if(key==='home'){if(groupChildMode){close();window.SCSGroupTournament?.showEventHome?.();}else koShowHome();return}
    if(key==='event'){switchTournamentTab('main');return}
    var found=tabs.find(function(t){return t[1]===key});
    if(found&&key==='tournament'&&draw&&Array.isArray(draw.matches)&&draw.matches.length){
     // Generated fixtures belong to the regular Tournament Draw page, not the
     // Assist pattern editor. Keep the same bracket data and leave setup mode.
     assistSaved=true;assistStep=0;draw.livePage=true;draw.knockoutFixturesGenerated=true;tournamentActiveTab=found[0];
     root.classList.remove('scs-ko-pattern-step','scs-ko-assist-active');
     render();return;
    }
    if(found)switchTournamentTab(found[0]);
   };
  });
  if(groupChildMode){const back=bar.querySelector('[data-event-return-home]');if(back){back.removeAttribute('data-event-return-home');back.classList.add('scs-rev1-back');}}
  if(groupChildMode)bar.querySelectorAll('[data-tm-nav]').forEach(function(btn){if(btn.getAttribute('data-tm-nav')!=='home'&&!tabs.some(function(t){return t[1]===btn.getAttribute('data-tm-nav')}))btn.remove()});
 }else{
  bar=document.createElement('nav');bar.className='scs-tm-organized-tabs scs-tm-bottom-nav';bar.setAttribute('aria-label','Tournament sections');
   (groupChildMode?[['flowchart','Bracket'],['match','Assign & Approve']]:[['main','Home'],['players','Teams'],['flowchart','Tournament'],['match','Assign & Approve']]).forEach(function(item){var btn=document.createElement('button');btn.type='button';btn.textContent=item[1];btn.setAttribute('data-tm-tab',item[0]);btn.onclick=function(){switchTournamentTab(item[0])};bar.appendChild(btn)});
 }
 bar.querySelectorAll('[data-tm-nav]').forEach(function(btn){var key=btn.getAttribute('data-tm-nav');var found=tabs.find(function(t){return t[1]===key});if(found)btn.setAttribute('data-tm-tab',found[0]);});
 root.insertBefore(bar,root.firstChild);
 function panel(name,els){var wrap=document.createElement('section');wrap.className='scs-tm-tab-panel';wrap.setAttribute('data-tm-panel',name);root.appendChild(wrap);els.forEach(function(el){if(el)wrap.appendChild(el)});return wrap}
 {var overview=document.createElement('div');overview.innerHTML=ScsApi.events.overview({name:ScsApi.eventIdentity.label(draw,koMain),parent:koMain&&koMain.title||draw._scsParentTournamentTitle||'',format:'Knockout',sport:draw.sport||'',rules:eventScoringSummary()||(draw.pointsToWin?draw.pointsToWin+' points':''),teams:draw.entries.map(function(e){return e.name}),matches:draw.matches.map(function(m){return {status:draw.results&&draw.results[m.id]?'approved':'pending'}}),courts:draw.numCourts,status:draw.status,sharedProgress:window.SCSTournamentCourts?.eventProgressMarkup(draw,undefined,[],groupChildMode?'knockout':'event') });var schedule=overview.querySelector('[data-event-schedule]');if(schedule){if(groupChildMode)schedule.remove();else schedule.innerHTML=eventScheduleControls();}var eventPanel=panel('main',[overview]);if(summary){if(readonly)summary.remove();else{var settings=document.createElement('details');settings.className='scs-overview-card scs-event-settings';settings.innerHTML='<summary>Event settings</summary>'+eventScoringSettings();settings.appendChild(summary);settings.open=!draw.live;overview.querySelector('.scs-event-overview').appendChild(settings)}}if(schedule&&!groupChildMode){
 const container=overview.querySelector('.scs-event-overview');
 container.appendChild(schedule);
 prioritizeEventActions(container,schedule,settings);
}}
 // Knockout Teams uses the very same cards and metadata hydration as Assist Step 1.
 // Do not maintain a second, reduced roster layout.
 var playersPanel=document.createElement('div');
 playersPanel.innerHTML=tournamentPoolCard()+(entrySize()===1?'':assistTeamsCard());
 if(!groupChildMode){var roster=document.createElement('details');roster.className='scs-overview-card scs-event-manage-roster';roster.open=rosterDetailsExpanded;roster.setAttribute('ontoggle',"SCSTournament.rememberRosterExpanded('manage',this.open)");roster.innerHTML='<summary>'+(entrySize()===1?'Players':'Teams & Players')+' · Details'+(readonly?'':' / Manage')+'</summary>';Array.from(playersPanel.children).forEach(function(el){roster.appendChild(el)});root.querySelector('[data-tm-panel=main] .scs-event-overview').appendChild(roster)}
 teamPanels.forEach(function(el){if(el&&el.parentNode)el.remove()});
 var fixtureList=document.createElement('div');fixtureList.dataset.koLiveFixtures='';fixtureList.innerHTML=knockoutFixtureCards();fixtureList._scsMarkup=fixtureList.innerHTML;
 // Tournament start is available only from the event's Assist step.
 var selectedConfirmation=groupChildMode&&groupConfirmFn&&!draw.live&&match?.querySelector('[data-group-ko-confirm]')?match:null;
 if(selectedConfirmation)root.querySelector('[data-tm-panel=main]')?.appendChild(selectedConfirmation);
 var tournamentPanel=panel('flowchart',[workspace,hint,details,fixtureList]);
 if(selectedConfirmation)match=null;
 panel('match',match?[match]:[function(){var empty=document.createElement('section');empty.className='scs-tm-pool';empty.innerHTML='<h3>Assign &amp; Approve</h3><p>Start the knockout tournament to assign courts and conduct matches.</p>';
return empty}()]);
 if(groupChildMode&&!groupConfirmFn&&window.SCSGroupTournament?.stageTabs){
  ['flowchart','match'].forEach(function(page){var target=root.querySelector('[data-tm-panel="'+page+'"]');if(!target)return;var holder=document.createElement('div');holder.innerHTML=SCSGroupTournament.stageTabs(String(draw._scsGroupKnockoutStage),page==='match');var navigation=holder.firstElementChild;if(!navigation)return;target.prepend(navigation);navigation.querySelectorAll('[data-event-stage]').forEach(function(button){button.onclick=function(){var stage=button.dataset.eventStage,mode=button.dataset.eventStageMode;if(stage==='choose'){ScsApi.events.chooseEventStage({title:draw.title},{config:{knockouts:2}}).then(function(choice){if(choice===null||String(choice)===String(draw._scsGroupKnockoutStage))return;close();SCSGroupTournament.setStageScope(choice);SCSGroupTournament.openEventStage(choice,mode);});return;}if(String(stage)===String(draw._scsGroupKnockoutStage))return;close();SCSGroupTournament.openEventStage(stage,mode);};});});
 }
 // Spectators reuse the live Match Center markup but cannot operate any court or match.
 if(readonly&&live){var viewPanel=root.querySelector('[data-tm-panel="match"]');if(viewPanel){viewPanel.querySelectorAll('button').forEach(function(btn){if(!btn.closest('.scs-tm-live-tabs'))btn.remove()});viewPanel.querySelectorAll('[onclick]').forEach(function(node){var call=node.getAttribute('onclick')||'';if(!/^SCSTournament\.liveTab\(/.test(call))node.removeAttribute('onclick')});}}
 if(!tabs.some(function(t){return t[0]===tournamentActiveTab}))tournamentActiveTab=groupChildMode?'flowchart':'main';
 if(window.SCSTournamentEntry?.active?.()?.role==='event'){
  root.querySelectorAll('.scs-event-settings,.scs-event-manage-roster,.scs-tm-edit-pattern,.scs-tm-swap-toolbar,.scs-event-setup-prompt').forEach(n=>n.remove());
  // Reuse the pre-start court card in Assign & Approve; live Match Center already has a picker.
  const schedule=root.querySelector('[data-tm-panel="main"] [data-event-schedule]'),assignment=root.querySelector('[data-tm-panel="match"]');
  if(schedule){if(!readonly&&!draw.live&&assignment&&schedule.querySelector('.scs-tm-court-picker')&&!assignment.querySelector('.scs-tm-court-picker')){
   const heading=schedule.querySelector('h3'),message=schedule.querySelector('p');if(heading)heading.textContent='Event courts';if(message)message.textContent='Allocate courts here before starting the event.';
   assignment.prepend(schedule);
  }else schedule.remove();}
 }
 refreshKnockoutEventGate();
 if(!root._scsEventGateBound){root._scsEventGateBound=true;var refresh=function(event){if(event.target.closest?.('.scs-event-scoring-settings'))ScsApi.events.keepEditorPosition(root,'#scsEventMatchSets',refreshKnockoutEventGate);else queueMicrotask(refreshKnockoutEventGate)};root.addEventListener('input',refresh);root.addEventListener('change',refresh);}
 switchTournamentTab(tournamentActiveTab,true);
 SCSEventCourtPool.refreshControls(root);
}

var ASSIST_DRAFT_KEY='scs-knockout-assist-draft-v1';
var assistAssignmentsConfirmed=false;
function koFixturesReady(){return !!(draw&&draw.knockoutFixturesGenerated&&assistReady(3))}
function koGenerateFixtures(){
 if(!assistReady(3)){alert('Complete team assignments before generating fixtures.');return}
 if(!draw.matches||!draw.matches.length){alert('Confirm a bracket pattern first.');return}
 // The existing pattern generator creates the bracket matches and BYE paths.
 // Preserve their IDs, connections and assignments rather than rebuilding them.
 draw.knockoutFixturesGenerated=true;draw.koAssistReviewed=false;saveAssistDraft();if(!groupChildMode){commitAssistStep(()=>assistBack());return;}assistStep=0;assistIndex();
}

function saveAssistDraft(strict=false){
 preserveTeamPlayerDetails(draw);
 if(readonly||assistSaved||!draw)return;
 try{localStorage.setItem(koDraftKey(),JSON.stringify({draw:draw,step:assistStep,assignmentsConfirmed:assistAssignmentsConfirmed,updated:Date.now()}));if(koMain&&koActiveId)koSyncEvent(draw)}catch(e){if(strict)throw e;}
}
function restoreAssistDraft(){
 try{var raw=localStorage.getItem(koDraftKey());if(!raw)return null;var data=JSON.parse(raw);if(data&&data.draw&&Array.isArray(data.draw.entries)){assistAssignmentsConfirmed=!!(data.assignmentsConfirmed||data.draw.assistAssignmentsConfirmed);return preserveTeamPlayerDetails(data.draw)}return null}catch(e){return null}
}
function assistTeamsCard(){
 if(entrySize()===1)return '';
 var entries=draw&&Array.isArray(draw.entries)?draw.entries:[];
 return rosterDisclosure('<section class="scs-tm-pool scs-tm-teams-flat" style="margin-top:14px;border-color:#0f766e"><div class="scs-tm-pool-heading"><div><small>TOURNAMENT TEAMS</small><h3>Teams ('+entries.length+')</h3></div><div class="scs-tm-pool-actions">'+(canAddRosterTeam()?'<button type="button" onclick="SCSTournament.assistAddTeam()" aria-label="Add team" title="Add team">+</button>':'')+'</div></div>'+
 (entries.length?'<div class="scs-ko-assist-team-list">'+entries.map(function(e,i){
 var names=/^Entry \\d+$/.test(e.name||'')?[]:splitTeam(e.name||'').players;
 return '<div class="scs-tm-compact-team"><div class="scs-tm-compact-team-head"><span>Team '+(i+1)+(draw.matches.length&&!rosterEntryInDraw(e.id)?' <small>· Not in current draw</small>':'')+'</span><details class="scs-tm-compact-actions"><summary aria-label="Team '+(i+1)+' actions" title="Team actions">⋮</summary><div class="scs-tm-compact-action-menu"><button type="button" onclick="SCSTournament.editEntry('+e.id+')">✎ Edit team</button><button type="button" onclick="SCSTournament.assistRemoveTeam('+e.id+')">− Remove team</button></div></details></div><div class="scs-tm-compact-players">'+(names.length?names.map(function(n){return '<div class="scs-tm-compact-player">'+tournamentPlayerRow(n)+'</div>'}).join(''):'<span class="scs-tm-roster-empty">'+(entrySize()===1?'Select one player':'Select two players')+'</span>')+'</div></div>'
 }).join('')+'</div>':'<p style="padding:12px">Create teams, then select players using the existing assignment popup.</p>')+'</section>','teams');
}
function assistAddTeam(){
 if(entrySize()===1||!canAddRosterTeam())return;
 if(draw.entries.length>=64){alert('Maximum 64 teams.');return}
 var id=draw.entries.reduce(function(m,e){return Math.max(m,Number(e.id)||0)},0)+1;
 draw.entries.push({id:id,name:'Entry '+id,_scsPendingTeam:true});
 saveAssistDraft();editEntry(id);
}
function assistRemoveTeam(id){
 if(readonly||(assistStep!==1&&tournamentActiveTab!=='players'))return;
 draw.entries=draw.entries.filter(function(e){return Number(e.id)!==Number(id)});
 saveAssistDraft();render();
}
function bulkDoublesAllowed(){return !!(root&&draw&&koActiveId&&koMain&&!readonly&&!groupChildMode&&assistStep===1&&!assistSaved&&!koAssistHasStarted(draw)&&!tournamentStarted()&&!(draw.matches||[]).length&&canAddRosterTeam());}
function bindBulkDoubles(){
 if(!bulkDoublesAllowed()||!window.SCSTournamentPlayersPage?.bulkDoubles)return;
 var origin=draw,host=root,event=koActiveId;
 var current=()=>root===host&&draw===origin&&koActiveId===event&&bulkDoublesAllowed();
 const parent=koMain,eventInfo=parent.events.find(e=>String(e.id)===String(event));
 const getState=()=>({...origin,_scsEventFormat:'knockout',_scsKoEventId:event,_scsParentTournamentId:parent._scsClientTournamentId||parent.id});
 SCSTournamentPlayersPage.bulkDoubles.bind(host,{state:getState(),getState,parent,event:{...eventInfo,format:'knockout'},
  isCurrent:current,teams:()=>origin.entries.map(e=>splitTeam(e.name).players),selected:()=>origin.selectedPlayerDetails||[],
  apply:async function(pairs,details,records){
   if(!current())throw Error('Event changed. Reopen Players and Teams.');
   var before={entries:origin.entries,selectedPlayerDetails:origin.selectedPlayerDetails,playerPool:origin.playerPool,selectedClubs:origin.selectedClubs,koAssistReviewed:origin.koAssistReviewed,assistAssignmentsConfirmed:origin.assistAssignmentsConfirmed,knockoutFixturesGenerated:origin.knockoutFixturesGenerated},oldConfirmed=assistAssignmentsConfirmed;
   var nextId=origin.entries.reduce((m,e)=>Math.max(m,Number(e.id)||0),0);
   origin.entries=origin.entries.concat(pairs.map(p=>({id:++nextId,name:p.join(' / '),playerDetails:p.map(n=>records.find(r=>String(r.player).toLowerCase()===String(n).toLowerCase())).filter(Boolean)})));
   origin.selectedPlayerDetails=details;origin.playerPool=[...new Set(tournamentPool().concat(details.map(p=>p.player||p.name).filter(Boolean)))];
   if(entrySize()===1)syncSinglesRoster(origin.playerPool,details);
   var byClub=new Map();details.forEach(p=>{if(!p.subClub)return;if(!byClub.has(p.subClub))byClub.set(p.subClub,[]);byClub.get(p.subClub).push(p.player);});
   origin.selectedClubs=[...byClub].map(([clubName,players])=>({clubName,players}));
   origin.koAssistReviewed=false;origin.assistAssignmentsConfirmed=false;origin.knockoutFixturesGenerated=false;assistAssignmentsConfirmed=false;
   try{saveAssistDraft(true);}catch(e){Object.assign(origin,before);assistAssignmentsConfirmed=oldConfirmed;throw e;}
   assistPlayersTeams();
  }
 });
}

function assistPlayersTeams(){if(root)root.dataset.assistOnly='true';
 if(!root)return;
 if(!readonly&&!assistSaved&&draw&&Array.isArray(draw.entries)){
  var before=draw.entries.length;
  draw.entries=draw.entries.filter(function(entry){return !entry._scsPendingTeam&&!/^Entry \d+$/i.test(String(entry.name||''))});
  if(draw.entries.length!==before){draw.matches=[];draw.results={};draw.assistAssignmentsConfirmed=false;draw.knockoutFixturesGenerated=false;saveAssistDraft()}
 }
 if(singlesRosterEditable()){
  const names=tournamentPool();const chosen=names.length?names:(draw.entries||[]).map(e=>e.name);
  try{if(syncSinglesRoster(chosen,draw.selectedPlayerDetails))saveAssistDraft(true);}catch(e){alert(e.message);}
 }
 root.classList.add('scs-ko-players-step');
 root.innerHTML='<section style="max-width:720px;margin:auto;padding:14px">'+(bulkDoublesAllowed()?window.SCSTournamentPlayersPage?.bulkDoubles?.card('knockout',entrySize())||'':'')+tournamentPoolCard()+assistTeamsCard()+'<div class="scs-ko-players-done"><button type="button" onclick="SCSTournament.assistFinishPlayers()" '+(assistReady(1)?'':'disabled')+'>Done</button></div></section>';
 hydrateTournamentPlayerCards();bindBulkDoubles();
 window.SCSTournamentPlayersPage?.bindRosterRemoval(root,{...draw,_scsEventFormat:'knockout',_scsKoEventId:koActiveId,_scsParentTournamentId:koMain?._scsClientTournamentId||koMain?.id},removeKnockoutPoolPlayer);
}
async function assistFinishPlayers(){if(readonly)return false;
 if(!assistReady(1)){alert(entrySize()===1?'Select at least 4 players.':'Assign players to every team before completing Step 1.');return}
 return commitAssistStep(()=>assistBack());
}
function assistConfirmAssignments(){if(readonly)return false;
 if(!assistReady(2)||!assistReady(1)){alert(entrySize()===1?'Assign one player to every entry before confirming.':'Assign two players to every team before confirming.');return}
 assistAssignmentsConfirmed=true;draw.assistAssignmentsConfirmed=true;draw.knockoutFixturesGenerated=false;saveAssistDraft();assistStep=0;byeSelection=null;assistIndex();
}
function assistReady(step){
 if(step===1)return !!(draw&&draw.entries&&draw.entries.length>=4&&draw.entries.every(function(e){var name=String(e.name||'').trim();return name&&!/^Entry \d+$/i.test(name)&&splitTeam(name).players.length===entrySize()}));
 if(step===2)return !!(draw&&draw.matches&&draw.matches.length);
 if(step===3)return assistReady(2)&&assistReady(1)&&!!(draw&&(draw.assistAssignmentsConfirmed||assistAssignmentsConfirmed));
 if(step===4)return koFixturesReady();
 if(step===5)return koFixturesReady();
 return false;
}
// Persistent Knockout Assist header. The observer keeps it visible when existing steps redraw their content.
var assistHeaderObserver=null;
function ensureAssistHeader(){
 if(!root||root.hidden||readonly||assistSaved||!root.isConnected)return;
 root.classList.toggle('scs-ko-players-step',assistStep===1);
 root.classList.toggle('scs-ko-pattern-step',assistStep===2);
 var header=root.querySelector('#scsKoPersistentHeader');
 if(!groupChildMode&&!assistStep){if(header)header.remove();return;}
 if(!header){
  header=document.createElement('header');header.id='scsKoPersistentHeader';header.className='scs-ko-persistent-header';
  header.innerHTML='<div class="scs-ko-header-title-row"><h2 id="scsKoStepTitle">Knockout Assist</h2></div><span id="scsKoSaveFeedback" role="status" aria-live="polite"></span><div class="scs-ko-header-divider" aria-hidden="true"></div>';
  root.insertBefore(header,root.firstChild);
 }
 var titles=['Knockout Assist',entrySize()===1?'Players':'Players and Teams',entrySize()===1?'Pattern & Player Assignment':'Pattern & Team Assignment','Generate Fixtures','Courts (optional)','Sets & Points','Review','Publish Event'];
 var heading=header.querySelector('#scsKoStepTitle');if(heading)heading.textContent=titles[Math.max(0,Math.min(7,assistStep||0))];
 // Step-specific banners were previously duplicated beneath the persistent header.
 // Hide only those banners, never the actual step contents or their controls.
 root.querySelectorAll('.scs-ko-assist-duplicate').forEach(function(e){e.classList.remove('scs-ko-assist-duplicate')});
 if(!assistStep){var section=root.querySelector('.scs-tm-assist');if(section){var oldTitle=section.firstElementChild;if(oldTitle&&oldTitle.querySelector('h2'))oldTitle.classList.add('scs-ko-assist-duplicate');var oldSubtitle=section.querySelector(':scope > p');if(oldSubtitle)oldSubtitle.classList.add('scs-ko-assist-duplicate')}}
 if(assistStep===1||assistStep===2||assistStep===4){var section=root.querySelector(':scope > section');if(section){var banner=section.firstElementChild;if(banner&&banner.querySelector('h2')&&/^(Players and Teams|Setup Pattern|Generate Fixtures)$/.test(banner.querySelector('h2').textContent.trim()))banner.classList.add('scs-ko-assist-duplicate')}}
 if(assistStep===2&&!byeSelection){var summary=root.querySelector('.scs-tm-pattern-summary');if(summary){var heading=summary.querySelector('h2');if(heading)heading.classList.add('scs-ko-assist-duplicate')}}
}
function observeAssistHeader(){
 if(assistHeaderObserver){assistHeaderObserver.disconnect();assistHeaderObserver=null}
 if(!root||readonly)return;
 assistHeaderObserver=new MutationObserver(function(){ensureAssistHeader()});
 assistHeaderObserver.observe(root,{childList:true});ensureAssistHeader();
}
function legacyKoAssistIndex(){if(root)root.dataset.assistOnly='true';
 if(!root)return;
 var names=[entrySize()===1?'Players':'Players and Teams',entrySize()===1?'Pattern & Player Assignment':'Pattern & Team Assignment','Generate Fixtures','Start'],colors=['#0f766e','#6d28d9','#2563eb','#15803d'];
 root.innerHTML=ScsApi.events.assist({title:'Knockout Assist',className:'scs-tm-assist',closeAction:'onclick="SCSTournament.close()"',statusId:'scsAssistSaveStatus',steps:names.map(function(name,i){return {name:name,color:colors[i],available:i===0||(i===1?assistReady(1):i===2?assistReady(3):koFixturesReady()),done:i===3?!!draw.live:assistReady(i===0?1:i===1?3:4),action:'onclick="SCSTournament.assistOpen('+i+')"'}})});
}
function legacyKoAssistOpen(i){
 if(readonly||i<0||i>3||(i>0&&!assistReady(i===2?3:i===3?4:i)))return;
 root.classList.remove('scs-ko-bottom-nav-page');
 root.classList.add('scs-ko-assist-active');
 assistStep=i+1;
 if(i===0){assistPlayersTeams();return}
 if(i===1){assistPatternPage();return}
 if(i===2){koFixturesPage();return}
 if(i===3){tournamentActiveTab='main';root.innerHTML='<section style="max-width:720px;margin:auto;padding:14px"><button type="button" onclick="SCSTournament.assistBack()">‹ Assist</button>'+(draw.live?liveTournamentPanel():'<div class="scs-overview-card">'+eventScoringSettings()+'</div><div class="scs-overview-card">'+eventScheduleControls()+'</div>')+'</section>';connectKoCourtPool();return}
}
function koAssistPublished(){return !!window.SCSTournamentLocal?.isPublishedEvent?.(draw);}
function koApprovalOrder(){return [1,2,3,5,6];}
function koRosterApprovalSignature(state){return JSON.stringify((state.entries||[]).map(e=>[e.id,e.name]));}
// Bracket generation returns a new draw. Keep only a verified Step 1
// approval when the roster is unchanged (including an intentional preview swap); Step 2 and later still
// need explicit approval. Sequential slot IDs can change after removals.
function carryKoRosterApproval(original,next){
 if(next)next.playersPerEntry=original?.playersPerEntry===1?1:2;
 if(groupChildMode||savedPatternEditing||assistStep!==2||!original||!next)return;
 const before=original.entries||[],after=next.entries||[];
 delete next.koUserApprovals;
 if(original.koUserApprovals?.[1]!==koRosterApprovalSignature(original)||before.length!==after.length||!((byeSelection?.swappedEntries&&!groupChildMode)?JSON.stringify(before.map(e=>e.name).sort())===JSON.stringify(after.map(e=>e.name).sort()):before.every((entry,i)=>entry.name===after[i].name)))return;
 next.koUserApprovals={1:koRosterApprovalSignature(next)};
}
function koApprovalSignature(step){if(step===1)return koRosterApprovalSignature(draw);return JSON.stringify(step===2?[draw.leftCount,(draw.matches||[]).map(m=>[m.id,m.a,m.b])]:step===3?!!draw.knockoutFixturesGenerated:step===5?configuredEventRules():koApprovalOrder().filter(x=>x!==6).map(koApprovalSignature));}
function koApproved(step){if(step===4)return koAssistComplete(4);if(step===7)return koAssistPublished();if(koAssistPublished()||koAssistHasStarted(draw))return true;return koApprovalOrder().slice(0,koApprovalOrder().indexOf(step)+1).every(x=>koAssistComplete(x)&&draw.koUserApprovals?.[x]===koApprovalSignature(x));}
function koCanOpen(step){if(koAssistHasStarted(draw))return step===5;if(step===4)return true;return koApprovalOrder().slice(0,koApprovalOrder().indexOf(step)).every(koApproved);}
function koAssistComplete(step){if(step===1)return assistReady(1);if(step===2)return assistReady(3);if(step===3)return koFixturesReady();if(step===4)return Number.isInteger(Number(draw.numCourts??0))&&Number(draw.numCourts??0)>=0;if(step===5)return ScsApi.events.validScoringRules(configuredEventRules());if(step===6)return !!draw.koAssistReviewed;if(step===7)return koAssistPublished();return false;}
function assistIndex(){if(window.SCSTournamentEntry?.active?.()?.role==='event')return false;if(groupChildMode)return legacyKoAssistIndex();if(!root)return;root.dataset.assistOnly='true';
 const preparation=window.SCSTournamentEntry?.forParent?.(koMain)?.destination==='overview',locked=preparation&&koAssistHasStarted(draw);const names=[entrySize()===1?'Players':'Players and Teams',entrySize()===1?'Pattern & Player Assignment':'Pattern & Team Assignment','Generate Fixtures','Courts (optional)','Sets & Points','Review','Publish Event'],colors=['#0f766e','#6d28d9','#2563eb','#2563eb','#0f766e','#2563eb','#0f766e'];
 const complete=[1,2,3,4,5,6].every(koApproved),published=koAssistPublished();
 root.innerHTML='<section class="scs-ko-group-assist">'+(koMain&&koActiveId?ScsApi.events.formatCard('knockout',readonly||published||!!draw.live||tournamentStarted(),'data-change-assist-format onclick="SCSTournament.changeAssistFormat()"',entrySize()):'')+ScsApi.events.assist({title:'Knockout Assist',closeAction:'onclick="SCSTournament.close()"',intro:preparation&&published?'':undefined,steps:names.map((name,i)=>({name,color:colors[i],available:i===6?!locked&&complete&&!published&&!koAssistPublishBusy:koCanOpen(i+1),done:koApproved(i+1),action:i===6?'onclick="SCSTournament.publishKoAssist()"':'onclick="SCSTournament.assistOpen('+i+')"'})).filter((_,i)=>!preparation||i!==3).map((step,i,steps)=>{const prior=steps.slice(0,i).every(item=>item.done);return {...step,done:prior&&step.done,available:prior&&step.available};})}).replace(/<header>[\s\S]*?<\/header>/,'')+(preparation?'':(complete? (published?'<p class="scs-assist-published" role="status"><span>✓</span>Published to server. Ready to start.</p>':'<p role="status">Saved locally. Publish when ready, or start locally.</p>')+'<button type="button" class="scs-gt-primary scs-assist-start" data-event-start onclick="SCSTournament.startSavedTournament()"><span class="scs-assist-play" aria-hidden="true"></span><span class="scs-assist-start-label">Start Event <span aria-hidden="true">→</span></span></button>':''))+(preparation&&published?ScsApi.events.publishedHandover({eventName:draw.title,started:locked,closeAction:'onclick="SCSTournament.close()"'}):'<button type="button" class="scs-gt-primary" onclick="SCSTournament.close()">Done</button>')+'</section>';tournamentActiveTab='main';if(complete&&!preparation)connectKoCourtPool();}
function assistOpen(i){if(window.SCSTournamentEntry?.active?.()?.role==='event')return false;if(groupChildMode)return legacyKoAssistOpen(i);if(readonly||window.SCSTournamentEntry?.forParent?.(koMain)?.destination==='overview'&&i===3||i<0||i>5||!koCanOpen(i+1))return;if(i<3)return legacyKoAssistOpen(i);assistStep=i+1;root.dataset.assistOnly='true';tournamentActiveTab='main';root.classList.remove('scs-ko-bottom-nav-page');root.classList.add('scs-ko-assist-active');
 const done='<button type="button" class="scs-gt-primary" data-assist-done onclick="SCSTournament.finishKoAssistStep()">Done</button>';
 if(i===3){root.innerHTML='<section class="scs-ko-group-assist"><div class="scs-overview-card"><h3>Courts (optional)</h3><p>Optional. You can allocate courts later before assigning matches.</p><div class="scs-tm-court-picker" data-event-court-picker><button type="button" onclick="SCSTournament.setTournamentCourts(-1)" aria-label="Fewer courts">−</button><b data-event-court-count>'+SCSEventCourtPool.ids(draw).length+'</b><button type="button" onclick="SCSTournament.setTournamentCourts(1)" aria-label="More courts">+</button></div>'+done+'</div></section>';connectKoCourtPool();}
 if(i===4)root.innerHTML='<section class="scs-ko-group-assist"><div class="scs-overview-card">'+eventScoringSettings().replace(/<button type="button" onclick="SCSTournament.applyEventScoringRules\(\)">Apply scoring rules<\/button>/,'')+done+'</div></section>';
 if(i===5){const rules=configuredEventRules(),row=(label,value)=>'<div class="scs-stage-review-row"><span>'+esc(label)+'</span><strong>'+esc(String(value))+'</strong></div>';root.innerHTML='<section class="scs-ko-group-assist scs-stage-review-list"><section class="scs-stage-review" data-stage-review="knockout"><header><span class="scs-stage-review-icon">🏆</span><h3>Knockout</h3><span class="scs-stage-review-badge">'+draw.entries.length+' teams</span></header><div class="scs-stage-review-body">'+row('Teams assigned',draw.entries.length+' / '+draw.entries.length)+row('Matches',draw.matches.length)+row('Courts',draw.numCourts??0)+row('Sets',rules.matchSets===1?'1 set':'Best of 3')+rules.setRules.slice(0,rules.matchSets).map((r,j)=>row('Set '+(j+1),r.win===r.max?r.win+' points':r.win+' points · max '+r.max+' · win by 2')).join('')+row('Bracket','Confirmed ✓')+'</div></section>'+done+'</section>';}
}
async function finishKoAssistStep(){if(readonly||assistCommitBusy)return false;if(assistStep===4&&root?._scsEventCourtPool&&(root._scsEventCourtPool.busy||root._scsEventCourtPool.requestedCount!==null||!root._scsEventCourtPool.ready)){alert('Wait for court allocation to finish.');return false;}if(assistStep===5&&!await applyEventScoringRules())return false;const previous=draw.koAssistReviewed;if(assistStep===6)draw.koAssistReviewed=true;else draw.koAssistReviewed=false;const ok=await commitAssistStep(()=>assistBack());if(!ok)draw.koAssistReviewed=previous;return ok;}
let koAssistPublishBusy=false;
async function publishKoAssist(){if(window.SCSTournamentEntry?.active?.()?.role==='event')return false;if(readonly||koAssistPublishBusy||assistCommitBusy||koAssistPublished()||![1,2,3,4,5,6].every(koApproved))return;const target=draw,host=root;koAssistPublishBusy=true;assistIndex();try{if(!window.SCSTournamentLocal?.publishTournament)throw Error('Server publishing is unavailable.');await localTournamentSave(target);const id=await SCSTournamentLocal.saveTournament('knockout',target);await SCSTournamentLocal.settled();await SCSTournamentLocal.publishTournament(id);if(draw===target&&root===host){target._scsCloudTournamentId=id;if(!koAssistPublished())throw Error("Server publication is not confirmed.");koSyncEvent(target);assistStep=0;}}catch(error){alert('Not published. Your setup is kept on this device. '+error.message);}finally{koAssistPublishBusy=false;if(draw===target&&root===host&&!root.hidden&&!assistStep){assistIndex();if(koAssistPublished())ScsApi.events.revealPublishedHandover(host);}}}
function koFixturesPage(){
 if(!root)return;
 var n=(draw&&draw.entries||[]).length,m=(draw&&draw.matches||[]).length;
 root.innerHTML='<section class="scs-ko-fixtures-step"><article class="scs-ko-fixtures-card"><div class="scs-ko-fixtures-heading"><span class="scs-ko-fixtures-icon" aria-hidden="true">⑂</span><div><small>BRACKET READY</small><h3>'+esc(draw.title||'Tournament')+'</h3></div></div><div class="scs-ko-fixtures-metrics"><div><strong>'+n+'</strong><span>Teams</span></div><div><strong>'+m+'</strong><span>Matches</span></div></div><p class="scs-ko-fixtures-copy">Your confirmed team positions and BYE paths are ready. Generate the match schedule to continue.</p><button type="button" class="scs-ko-generate-button" onclick="SCSTournament.generateKnockoutFixtures()"><span>Generate Fixtures</span><span aria-hidden="true">→</span></button></article></section>';
}
// The structure form cannot complete this step until a bracket has been built.
function assistPatternDoneReady(){
 return assistReady(2)&&(!byeSelection||(!byeSelection.committing&&!!byeSelection.requestKey&&byeSelection.previewReadyKey===byeSelection.requestKey));
}
function assistPatternPage(){if(root)root.dataset.assistOnly='true';
 if(!root||readonly)return;
 creationScreenPinned=false;
 if(draw&&draw.matches&&draw.matches.length){editPattern().catch(function(error){alert(error.message||'Could not load Tournament Pattern.');});render();return}
 root.innerHTML='<section class="scs-tm-assist-pattern" style="max-width:720px;margin:auto;padding:14px"></section>';
 editor();
 var panel=root.querySelector('.scs-tm-editor');
 if(panel){var titleField=panel.querySelector('#tmTitle');if(titleField&&!String(draw.title||'').trim()){titleField.value='';titleField.required=true;titleField.placeholder='e.g. Autumn Club Championship'}var total=panel.querySelector('#tmCount'),left=panel.querySelector('#tmLeft'),right=panel.querySelector('#tmRight');var n=draw.entries.length;if(total){total.value=n;total.readOnly=true}if(left&&right){var l=Number(draw.leftCount)||Math.ceil(n/2);if(l>=n)l=Math.ceil(n/2);left.value=l;right.value=n-l}var status=panel.querySelector('#tmSetupStatus');if(status)status.textContent='Name the tournament, then confirm Left + Right equals '+n+' teams.'}
 root.insertAdjacentHTML('beforeend','<div class="scs-ko-players-done"><button type="button" data-ko-pattern-done onclick="SCSTournament.assistCloseStep()" disabled>Done</button></div>');
}
function assistConfirmPage(){
 if(!root||readonly)return;
 var n=draw.entries.length,l=Number(draw.leftCount)||Math.ceil(n/2);
 root.innerHTML='<section style="max-width:720px;margin:auto;padding:14px"><div style="background:#1d4ed8;color:white;border-radius:14px;padding:16px"><small>TOURNAMENT ASSIST · STEP 4 OF 4</small><h2>Confirm and Save</h2></div><div class="scs-tm-tournament-dashboard" style="margin-top:14px"><h3>'+esc(draw.title||'Tournament')+'</h3><div class="scs-tm-side-summary"><div><small>LEFT SIDE</small><b>'+l+' Teams</b><em>'+((draw.leftByeIds||[]).length)+' BYEs</em></div><div><small>RIGHT SIDE</small><b>'+(n-l)+' Teams</b><em>'+((draw.rightByeIds||[]).length)+' BYEs</em></div></div><p>'+n+' teams · '+(draw.matches||[]).length+' matches</p><button type="button" class="scs-tm-start-live" onclick="SCSTournament.saveTournament()">✓ Save Tournament</button></div><div style="margin-top:14px"></div></section>';
}
function assistClearPattern(){
 if(readonly||byeSelection?.committing||!confirm('Clear the selected pattern and BYE positions? Players and teams will be kept.'))return;
 assistAssignmentsConfirmed=false;draw.assistAssignmentsConfirmed=false;draw.knockoutFixturesGenerated=false;draw.matches=[];draw.leftByeIds=[];draw.rightByeIds=[];byeSelection=null;assistSaved=false;saveAssistDraft();assistStep=2;assistPatternPage();
}
async function assistSaveDraft(){if(readonly)return false;
 if(readonly||!draw)return;
 var msg=root&&(root.querySelector('#scsKoSaveFeedback')||root.querySelector('#scsAssistSaveStatus'));
 var button=root&&root.querySelector('.scs-ko-save-button');
 if(button)button.disabled=true;
 if(msg)msg.textContent='Saving tournament…';
 // A draft is a valid server record from the first player onward. Never
 // finalize it or require fixtures merely to persist progress.
 try{
  if(koMain&&koActiveId){
   draw._scsClientTournamentId=draw._scsClientTournamentId||koActiveId;
   draw._scsKoMainId=koMain.id||null;draw._scsKoMainTitle=koMain.title;draw._scsKoEventId=koActiveId;
  }
  if(typeof window.scsEnsureTournamentClientId==='function')window.scsEnsureTournamentClientId(draw);
  draw.assistDraft=true;
  draw.assistStep=assistStep;
  draw.assistAssignmentsConfirmed=!!assistAssignmentsConfirmed;
  draw.updatedAt=Date.now();
  saveAssistDraft();
  // The original confirmed save path uses the same server API. Use it for
  // incomplete drafts too, without changing the active page or setup state.
  if(typeof window.dbSaveTournamentState!=='function')throw Error('Server saving is unavailable');
  var id=await window.SCSTournamentStore.save('knockout',draw);
  if(!id)throw Error('Server did not confirm the save');
  draw._scsCloudTournamentId=id;
  saveAssistDraft();
  if(msg)msg.textContent=window.SCSTournamentLocal?SCSTournamentLocal.describe():'Saved to server ✓';return true;
 }catch(e){
  saveAssistDraft();
  if(msg)msg.textContent='Saved on this device · Server sync pending';
  console.warn('Knockout draft cloud save:',e);
  return false;
 }finally{if(button)button.disabled=false}
}
let assistCommitBusy=false;
async function commitAssistStep(next){if(assistCommitBusy)return false;assistCommitBusy=true;const originalRoot=root,originalDraw=draw,buttons=[...root.querySelectorAll('button')].filter(b=>b.textContent.trim()==='Done');for(const b of buttons){b.disabled=true;b.textContent='Saving…';}
 const oldApprovals=draw.koUserApprovals;if(!groupChildMode&&koApprovalOrder().includes(assistStep))draw.koUserApprovals={...oldApprovals,[assistStep]:koApprovalSignature(assistStep)};
 try{saveAssistDraft(true);await localTournamentSave(originalDraw);if(window.SCSTournamentLocal){await SCSTournamentLocal.saveTournament('knockout',originalDraw);await SCSTournamentLocal.settled();}else if(window.SCSTournamentStore)await SCSTournamentStore.save('knockout',originalDraw);if(root===originalRoot&&draw===originalDraw&&!root.hidden)next?.();return true;}
 catch(error){originalDraw.koUserApprovals=oldApprovals;if(root===originalRoot&&draw===originalDraw){let status=root.querySelector('[data-assist-save-status]');if(!status){status=document.createElement('p');status.dataset.assistSaveStatus='';status.setAttribute('role','status');root.append(status);}status.textContent='Could not save this step. '+(error.message||'Try Done again.');}return false;}
 finally{assistCommitBusy=false;for(const b of buttons)if(b.isConnected){b.disabled=false;b.textContent='Done';}}
}
async function assistCloseStep(){
 if(readonly){close();return}if(assistStep===2&&!assistPatternDoneReady())return false;if(assistSaved){if(byeSelection)return confirmByeSelection();return commitAssistStep(()=>close());}
 // Pattern preview is already live. Validate and commit its selected BYE layout
 // when closing the step, rather than requiring a redundant Review button.
 if(assistStep===2&&byeSelection){
  if(byeSelection.leftSelected.length===byeSelection.needLeft&&byeSelection.rightSelected.length===byeSelection.needRight){
   const confirmed=await confirmByeSelection();if(!confirmed)return false;
   if(!groupChildMode&&assistStep===2){assistAssignmentsConfirmed=true;draw.assistAssignmentsConfirmed=true;draw.koAssistReviewed=false;return commitAssistStep(()=>assistBack());}
   await commitAssistStep();
  }
  return;
 }
 if(!assistStep){close();return}
 if(!groupChildMode&&assistStep>=4&&assistStep<=6)return finishKoAssistStep();
 // Step readiness is derived from actual tournament data, not the close action.
 // In step 3, confirming is automatic only if the pattern and all teams are valid.
 if(assistStep===2&&assistReady(1)&&assistReady(2)){
  assistAssignmentsConfirmed=true;
  if(draw){draw.assistAssignmentsConfirmed=true;draw.koAssistReviewed=false;}
 }
 // Commit the step before returning to Assist; leaving it never publishes.
 return commitAssistStep(()=>assistBack());
}
function assistBack(){assistStep=0;byeSelection=null;saveAssistDraft();assistIndex();ensureAssistHeader();}
// Password display is restricted to the knockout Assign & Approve court cards.
function hydrateKoCourtPasswords(){
 if(!root||root.hidden||readonly||!draw?._scsCloudTournamentId)return;
 var panel=root.querySelector('[data-tm-panel="match"]');if(!panel||panel.hidden)return;
 var eventId=draw._scsCloudTournamentId, target=draw;
 function context(key){var grant=window.SCSEventEditor?.proofForEvent?.(eventId),row=window.SCSLiveMatches?.values?.().find(r=>r.tournament_id===eventId&&String(r.match_key)===key),game=window.SCSCourtCenter?.tournamentGame?.(Number(key));return grant&&row?.status==='assigned'&&game&&!game.started_at&&!game.score_status?{grant,row}:null;}
 panel.querySelectorAll('[data-ko-password-match]').forEach(function(node){
  var key=node.dataset.koPasswordMatch,ctx=context(key);if(!ctx){node.textContent='Ready';node._koPinIdentity=null;return;}
  var identity=JSON.stringify([ctx.grant.accountId,ctx.grant.clubId,ctx.grant.token,eventId,key,ctx.row.revision,ctx.row.court]);
  if(node._koPinIdentity===identity)return;node._koPinIdentity=identity;node.textContent='Ready';
  Promise.resolve().then(()=>SCSLiveMatches.password('get',eventId,key,undefined,ctx.grant)).then(result=>{
   var latest=context(key);if(!node.isConnected||draw!==target||readonly||root.hidden||panel.hidden||node._koPinIdentity!==identity||!latest||JSON.stringify([latest.grant.accountId,latest.grant.clubId,latest.grant.token,eventId,key,latest.row.revision,latest.row.court])!==identity)return;
   if(result?.password)node.textContent='Password: '+result.password;else node._koPinIdentity=null;
  }).catch(()=>{if(node._koPinIdentity===identity)node._koPinIdentity=null;});
 });
}
function bindKoScoreCards(){if(!root)return;hydrateKoCourtPasswords();root.querySelectorAll('[data-ko-completed-card],[data-ko-court-card]').forEach(function(card){if(card._scsKoScoreBound)return;card._scsKoScoreBound=true;function open(){if(readonly){openMatchScore(Number(card.dataset.koCompletedCard||card.dataset.koCourtCard),false);return}var id=Number(card.dataset.koCompletedCard||card.dataset.koCourtCard);if(card.hasAttribute('data-ko-completed-card')){openMatchScore(id,false);return}var g=window.SCSCourtCenter&&SCSCourtCenter.tournamentGame&&SCSCourtCenter.tournamentGame(id,draw);if(g&&g.score_status==='scored'&&g.score){openMatchScore(id)}else if(g&&g.started_at){if(window.SCSScoring)SCSScoring.open()}else startCourtMatch(id)}card.addEventListener('click',function(e){if(!e.target.closest('button,a,input,select'))open()});card.addEventListener('keydown',function(e){if(e.target===card&&(e.key==='Enter'||e.key===' ')){e.preventDefault();open()}})})}
function render(...args){if(instanceDisposed)return false;return window.ScsApi?.events?.preserveViewport?ScsApi.events.preserveViewport(root,()=>renderBody(...args)):renderBody(...args);}
function renderBody(){const operations=window.SCSTournamentEntry?.active?.()?.role==='event';if(operations&&!koHome&&!viewerMode&&!layoutEditorContext){assistSaved=true;assistStep=0;creationScreenPinned=false;byeSelection=null;savedPatternEditing=false;if(!draw?.matches?.length||(!groupChildMode&&!ScsApi.events.eventManagerReady(draw,'knockout'))){if(root){root.dataset.assistOnly='false';root.innerHTML='<section class="scs-tm-one-card"><h3>Event not ready</h3><p>Ask the Tournament Manager to finish and publish the event.</p><button type="button" onclick="SCSTournamentEntry.exit()">Back</button></section>';}return;}}if(layoutEditorContext){renderEmbeddedLayoutEditor();return;}if(!koHome&&root?.classList.contains('scs-api-home-host'))window.ScsApi.events.leaveHome(root);if(!readonly)window.SCSTournamentLocal?.editorView?.(draw,root);var renderRevision=++koRenderRevision;updateKnockoutIdentity();if(root&&window.ScsApi?.tournamentAccess)ScsApi.tournamentAccess.attach(root,readonly);if(!root)return;if(!koHome&&!groupChildMode&&window.SCSTournamentEntry?.forParent?.(koMain)?.destination==='overview'&&assistStep===0){assistIndex();ensureAssistHeader();return;}root.dataset.assistOnly=String(!readonly&&(!assistSaved||assistStep===1||assistStep===2&&(!draw?.matches?.length)||assistStep===3&&(!draw?.matches?.length)));if(!readonly&&!assistSaved)saveAssistDraft();if(!readonly&&assistStep===1){assistPlayersTeams();return}if(!readonly&&assistStep===2&&!byeSelection&&(!draw||!draw.matches||!draw.matches.length)){assistPatternPage();return}if(!readonly&&!assistSaved&&!groupChildMode&&assistStep===3){koFixturesPage();return}if(!readonly&&assistStep===3&&(!draw||!draw.matches||!draw.matches.length)){assistPatternPage();return}if(!readonly&&!assistSaved&&assistStep===0){assistIndex();return}if(!readonly&&!assistSaved&&!groupChildMode&&assistStep>=4&&assistStep<=6){assistOpen(assistStep-1);return}var retainedEntryPopup=root.querySelector(".scs-tm-entry-modal");if(retainedEntryPopup)retainedEntryPopup.remove();ensure();if(!readonly&&!byeSelection&&(creationScreenPinned||!draw.matches.length)){root.innerHTML='<div class="scs-tm-head"><div><small class="scs-tm-flow-kicker">'+t('scsKoSetup')+'</small><h2>Knockout</h2></div><button type="button" onclick="SCSTournament.close()">Close</button></div><div class="scs-tm-one-card"><h3>Create Tournament</h3><p>'+t('scsKoCreateChoice')+'</p><div class="scs-tm-import-actions"><button type="button" class="scs-tm-primary" onclick="SCSTournament.pickImage()">'+t('scsKoImportImage')+'</button><button type="button" onclick="SCSTournament.manualCreate()">'+t('scsKoCreateManual')+'</button></div><input id="scsTmSinglePhoto" type="file" accept="image/*" hidden><div id="scsTmSingleStatus" role="status"></div></div>'+savedTournamentCard();var input=root.querySelector('#scsTmSinglePhoto');input.onchange=function(){var f=input.files&&input.files[0];if(!f)return;if(!f.type.startsWith('image/')||f.size>18*1024*1024){root.querySelector('#scsTmSingleStatus').textContent='Select an image under 18 MB.';return}if(scanImage&&scanImage.startsWith('blob:'))URL.revokeObjectURL(scanImage);scanImage=URL.createObjectURL(f);scanRecognition=null;draw=init();showImportedPhoto()};return}var livePage=draw.livePage===true||draw.live===true||tournamentStarted()||operations;var patternEditable=!operations&&!readonly&&!groupChildMode&&draw.entries.length>=4&&!byeSelection&&!tournamentStarted()&&draw.status!=='completed';var completion=koCompletion(draw);var finalMatchInfo=completion?matchInfo(completion.matchId):null;var finalScore=completion?koScoreForMatch(completion.matchId):null;var finalGame=completion&&window.SCSCourtCenter&&SCSCourtCenter.tournamentGame?SCSCourtCenter.tournamentGame(completion.matchId):null;var finalSets=finalScore&&Array.isArray(finalScore.completedSets)?finalScore.completedSets:(finalGame&&finalGame.score&&Array.isArray(finalGame.score.completedSets)?finalGame.score.completedSets:[]);var finalWinnerLeft=finalScore?.names?.length===4?(koTeamKey(completion.winner)===koTeamKey(finalScore.names.slice(0,2))?true:koTeamKey(completion.winner)===koTeamKey(finalScore.names.slice(2,4))?false:null):null;var finalSetLine=function(left){return finalSets.map(function(x){var v=Array.isArray(x.score)?x.score:(x.a!=null&&x.b!=null?[x.a,x.b]:null);return v&&v.length>1?'<span>'+esc(v[left?0:1])+'</span>':''}).filter(Boolean).join('<i>|</i>')};var finalWinnerScore=finalWinnerLeft===null?'':finalSetLine(finalWinnerLeft);var finalRunnerScore=finalWinnerLeft===null?'':finalSetLine(!finalWinnerLeft);var championBanner=completion?'<section class="scs-ko-champion"><div class="scs-ko-champion-status">'+((draw.status==='completed'||(koMain&&koMain.status==='completed'))?'🏆 Tournament Completed':'Final played · Awaiting completion')+'</div><div class="scs-ko-champion-title">🏆 Final Result</div><div class="scs-ko-final-team scs-ko-final-winner"><div class="scs-ko-final-detail"><small><span class="scs-ko-final-medal" aria-hidden="true">🏆</span> CHAMPION</small><strong>'+esc(completion.winner)+'</strong></div>'+(finalWinnerScore?'<div class="scs-ko-final-scores">'+finalWinnerScore+'</div>':'')+'</div><div class="scs-ko-final-team scs-ko-final-runner"><div class="scs-ko-final-detail"><small><span class="scs-ko-final-medal" aria-hidden="true">🥈</span> RUNNER-UP</small><strong>'+esc(koFinalStanding(draw).runner)+'</strong></div>'+(finalRunnerScore?'<div class="scs-ko-final-scores">'+finalRunnerScore+'</div>':'')+'</div>'+(draw.status==='completed'||readonly?'':'<button type="button" onclick="SCSTournament.markTournamentCompleted()">✓ Mark Tournament Completed</button>')+'</section>':'';var normalSummary=!byeSelection&&draw.matches.length&&!(assistStep===3&&!livePage)?'<div class="scs-tm-tournament-dashboard"><div class="scs-tm-tournament-title"><span class="scs-tm-kicker">KNOCKOUT · '+(livePage?'LIVE TOURNAMENT':'ASSIST · STEP 2 OF 4')+'</span><h2>'+esc(draw.title||'Tournament')+'</h2><span class="scs-tm-pattern-state">'+(livePage?(draw.status==='completed'?'Tournament Completed':draw.live===true?'Tournament in progress':'Ready to start tournament'):(patternEditable?'Review the bracket, then save the tournament':'Tournament pattern locked'))+'</span></div><div class="scs-tm-side-summary"><div><small>LEFT SIDE</small><b>'+Number(draw.leftCount||Math.ceil(draw.entries.length/2))+' Teams</b><em>'+((draw.leftByeIds||[]).length)+' '+(((draw.leftByeIds||[]).length)===1?'BYE':'BYEs')+'</em></div><div><small>RIGHT SIDE</small><b>'+Number(draw.entries.length-(draw.leftCount||Math.ceil(draw.entries.length/2)))+' Teams</b><em>'+((draw.rightByeIds||[]).length)+' '+(((draw.rightByeIds||[]).length)===1?'BYE':'BYEs')+'</em></div></div><div class="scs-tm-dashboard-actions">'+(livePage&&!readonly?'<span data-ko-save-progress-status role="status" aria-live="polite"></span>':'')+(patternEditable?'<button type="button" class="scs-tm-edit-pattern" onclick="SCSTournament.editPattern()">✎ <span>Edit Pattern</span></button>':'')+'</div></div>':'';var assistReturn='';var oldBracketScroll=root.querySelector('#scsTmScroll');if(oldBracketScroll)bracketScrollState={left:oldBracketScroll.scrollLeft,top:oldBracketScroll.scrollTop};root.innerHTML=assistReturn+championBanner+(byeSelection?patternEditorCard():normalSummary)+(byeSelection||readonly||assistStep===3||assistStep===2?'':tournamentPoolCard()+tournamentTeamsCard())+'<div class="scs-tm-workspace"'+(draw.live===true?' data-live-tournament="true"':'')+'>'+(assistStep===2&&!byeSelection&&!readonly?'<div class="scs-tm-swap-toolbar"><span id="scsTmSwapStatus" role="status">Tap a team to select it for swapping.</span><button id="scsTmSwapUndo" type="button" onclick="SCSTournament.undoTeamSwap()"'+(swapUndo?'':' hidden')+'>Undo Swap</button></div>':'')+(scanImage?'<aside class="scs-tm-reference"><strong>Original photo</strong><img src="'+scanImage+'" alt="Original tournament bracket"></aside>':'')+'<main class="scs-tm-main">'+(byeSelection?'<div class="scs-tm-pattern-preview-heading"><strong>Pattern preview · Left and Right to Center</strong><span>Review the BYE positions and connections before approving this pattern.</span></div>':'')+diagram()+'</main></div>'+(assistStep===2&&!readonly?'<div class="scs-ko-players-done"><button type="button" data-ko-pattern-done onclick="SCSTournament.assistCloseStep()" '+(assistPatternDoneReady()?'':'disabled')+'>Done</button></div>':'')+(!byeSelection&&livePage?(readonly&&!draw.live?spectatorMatchList():(tournamentStarted()?liveTournamentPanel():tournamentStartPanel())):'');if(retainedEntryPopup)root.appendChild(retainedEntryPopup);if(renderRevision!==koRenderRevision||!root||root.hidden)return;arrangeBracketControls();hydrateTournamentPlayerCards();organizeTournamentTabs();if(renderRevision!==koRenderRevision)return;finalizeBracketViewport(true);bindGestures();hydrateTournamentPlayerCards();bindKoScoreCards();swapDecorate();}
async function saveTournament(){if(readonly)return false;if(savedPatternEditing&&byeSelection)return confirmByeSelection();if(!draw||!String(draw.title||'').trim()||String(draw.title).trim().toLocaleLowerCase()==='tournament'){alert('Enter a specific tournament name before saving.');return}if(!assistReady(3)){alert('Confirm team assignments in Step 3 before saving.');return}if(!draw.matches||!draw.matches.length){alert('Create the knockout bracket first.');return}var previous=draw.live;var previousPage=draw.livePage;if(!draw.live){draw.live=false;draw.livePage=false;}draw.assistFinalized=true;try{if(saveFn)await saveFn(draw);await localTournamentSave(draw);await koSaveCloudNow(draw);assistSaved=true;try{localStorage.removeItem(koDraftKey())}catch(e){}assistStep=0;selected=null;swapEntryId=null;if(koMain){koShowHome()}else assistIndex();}catch(e){draw.live=previous;draw.livePage=previousPage;draw.assistFinalized=false;alert(e.message||'Could not save tournament.')}}
async function startLive(){if(readonly)return false;return saveTournament()}
function pickImage(){var input=root&&root.querySelector('#scsTmSinglePhoto');if(input)input.click()}
function showImportedPhoto(){creationScreenPinned=false;if(!root||!scanImage)return;zoom=1;root.innerHTML='<div class="scs-tm-head"><h2>Tournament</h2><button type="button" onclick="SCSTournament.close()">Close</button></div><div class="scs-tm-one-card scs-tm-image-card"><h3>Imported tournament image</h3><p>Review the original bracket. Use two fingers to zoom or move the image. Swipe with one finger to scroll the page.</p><div class="scs-tm-zoom-bar"><button type="button" onclick="SCSTournament.zoomBy(.8)" aria-label="Zoom out">−</button><span id="scsTmZoomLabel">100%</span><button type="button" onclick="SCSTournament.zoomBy(1.25)" aria-label="Zoom in">+</button><button type="button" onclick="SCSTournament.fit()">Fit</button></div><div class="scs-tm-scroll" id="scsTmScroll"><div class="scs-tm-stage" id="scsTmStage"><div class="scs-tm-import-chart" id="scsTmChart"><img id="scsTmImportedImage" src="'+scanImage+'" alt="Imported tournament bracket"></div></div></div><div class="scs-tm-import-actions"><button type="button" class="scs-tm-primary" onclick="SCSTournament.createImageFlow()">Create Flow From This Image</button><button type="button" onclick="SCSTournament.renderHome()">Choose another image</button></div><p class="scs-tm-import-note">SCS detects Total, Left, Right and BYE positions from the image, then sends only those values to the same manual tournament generator.</p></div>';var image=root.querySelector('#scsTmImportedImage');image.onload=function(){fit()};requestAnimationFrame(function(){bindGestures();if(image.complete&&image.naturalWidth)fit()})}
/* V112: Round-major numbering, preserving all winner/loser links and BYE structure. */
function numberMatchesByRound(t){
  if(!t||!Array.isArray(t.matches)||t.results&&Object.keys(t.results).length||t.live)return t;
  var original=t.matches.slice(),ordered=stageOrderedMatches(t),map={};
  ordered.forEach(function(m,i){map[m.id]=i+1});
  original.forEach(function(m){['a','b'].forEach(function(k){var v=m[k];if(typeof v==='string'&&/^[WL]\d+$/.test(v)){var n=map[Number(v.slice(1))];if(n)m[k]=v.charAt(0)+n}});m.id=map[m.id]});
  t.matches=ordered;
  return t;
}
function playerKeysForMatch(m){var info=m&&matchInfo(m.id);return info?splitTeam(info.a).players.concat(splitTeam(info.b).players).map(function(n){return String(n).trim().toLowerCase()}).filter(Boolean):[]}
function latestCompletedPlayerKeys(games){
 var completed=(games||[]).filter(function(g){return g&&g.court_center_status==='approved'}).slice().sort(function(a,b){var at=Date.parse(a.approved_at||a.completed_at||0)||0,bt=Date.parse(b.approved_at||b.completed_at||0)||0;return bt-at});
 var last=completed[0];return new Set(last?(last.pair1||[]).concat(last.pair2||[]).map(function(n){return String(n).trim().toLowerCase()}):[])
}
function matchNeedsRest(m,recent){return !!(recent&&recent.size&&playerKeysForMatch(m).some(function(n){return recent.has(n)}))}
function playableTournamentMatches(){
  if(!draw||!draw.live||!window.SCSCourtCenter||!SCSCourtCenter.liveState)return [];
  var state=SCSCourtCenter.liveState();if(!sameSavedTournament(draw,state.tournament))return [];
  var games=state.games||[],assigned=new Set(games.filter(function(g){return g.tournament_match!=null}).map(function(g){return Number(g.tournament_match)}));
  var busyNames=new Set();games.filter(function(g){return g.court_center_status!=='approved'}).forEach(function(g){(g.pair1||[]).concat(g.pair2||[]).forEach(function(n){busyNames.add(String(n).trim().toLowerCase())})});
  var recent=latestCompletedPlayerKeys(games);
  return draw.matches.filter(function(m){if(assigned.has(Number(m.id))||draw.results[m.id])return false;var x=matchInfo(m.id);if(!x)return false;var a=splitTeam(x.a).players,b=splitTeam(x.b).players,v=a.concat(b).map(function(n){return String(n).trim().toLowerCase()});return a.length===entrySize()&&b.length===entrySize()&&new Set(v).size===entrySize()*2&&!v.some(function(n){return busyNames.has(n)})&&!/^(Winner|Loser) of |^Entry \d+$/.test(x.a)&&!/^(Winner|Loser) of |^Entry \d+$/.test(x.b)}).sort(function(a,b){return Number(matchNeedsRest(a,recent))-Number(matchNeedsRest(b,recent))||Number(matchDisplayNumber(a.id))-Number(matchDisplayNumber(b.id))});
}
var autoAssigning=false;
// V127: court assignment is exclusively manual; never auto-allocate.
async function autoAssignTournament(){if(readonly)return false;return;}
function setBracketHeight(value){
 var h=Math.max(260,Math.min(1100,Number(value)||520));
 try{localStorage.setItem('scsTournamentBracketHeight',String(h))}catch(e){}
 var scroll=root&&root.querySelector('.scs-tm-main #scsTmScroll');
 if(scroll)scroll.style.setProperty('height',h+'px','important');
 var output=root&&root.querySelector('#scsTmHeightValue');if(output)output.textContent=h+'px';
}
function arrangeBracketControls(){
 if(!root)return;
 var main=root.querySelector('.scs-tm-main'),scroll=main&&main.querySelector('#scsTmScroll'),toolbar=main&&main.querySelector('.scs-tm-zoom-bar');
 if(!scroll||!toolbar||main.querySelector('.scs-tm-bracket-shell'))return;
 var shell=document.createElement('div');shell.className='scs-tm-bracket-shell';
 toolbar.parentNode.insertBefore(shell,toolbar);shell.appendChild(toolbar);shell.appendChild(scroll);
 var h=520;try{h=Number(localStorage.getItem('scsTournamentBracketHeight'))||520}catch(e){}
 h=Math.max(260,Math.min(1100,h));
 var control=document.createElement('label');control.className='scs-tm-height-control';
 control.innerHTML='Bracket height <input type="range" min="260" max="1100" step="20" value="'+h+'" oninput="SCSTournament.setBracketHeight(this.value)"><output id="scsTmHeightValue">'+h+'px</output>';
 shell.insertBefore(control,scroll);setBracketHeight(h);
}

async function commitDraw(next,scrollToBracket){
  /* V94: one durable commit path for every tournament creation route.
     UI state is changed only after the configured persistence callback succeeds.
     This removes the old image-only `save()` call and prevents navigation/clear
     changes from silently breaking Create Flow From This Image again. */
  if(!next)throw Error('Tournament flow was not created.');
  next.playersPerEntry=next.playersPerEntry===1||draw?.playersPerEntry===1?1:2;
  numberMatchesByRound(next);
  if(saveFn)await saveFn(next);
  draw=next;selected=null;swapEntryId=null;zoom=1;render();
  if(scrollToBracket)requestAnimationFrame(function(){var main=root&&root.querySelector('.scs-tm-main');if(main)main.scrollIntoView({behavior:'smooth',block:'start'})});
  return next;
}
async function createImageFlow(){creationScreenPinned=false;if(!root||!scanImage)return;var btn=root.querySelector('.scs-tm-image-card .scs-tm-primary');if(btn){btn.disabled=true;btn.textContent='Recognizing bracket…'}try{scanRecognition=await analyzeBracketImage(scanImage);draw=init();draw.entries=Array.from({length:scanRecognition.total},function(_,i){return {id:i+1,name:'Entry '+(i+1)}});draw.leftCount=scanRecognition.left;editor();requestAnimationFrame(function(){var e=root&&root.querySelector('.scs-tm-editor');if(e)e.scrollIntoView({behavior:'smooth',block:'start'})})}catch(e){if(btn){btn.disabled=false;btn.textContent='Create Flow From This Image'}alert((e&&e.message?e.message:'Could not recognize bracket.')+' You can still use Create Manually.')}
}
async function buildImageFlow(){if(!root||!scanImage)return;var n=Number(root.querySelector('#tmImgCount').value),l=Number(root.querySelector('#tmImgLeft').value),r=Number(root.querySelector('#tmImgRight').value);if(!Number.isInteger(n)||l+r!==n)return;try{var next=await generateCustomTwoSidedFromWorker(n,l,[],[],'Imported Tournament');next.imageReference=true;await commitDraw(next,true)}catch(e){alert(e&&e.message?e.message:'Could not create bracket.')}}
function backToImportedImage(){showImportedPhoto()}
function manualCreate(){creationScreenPinned=false;scanImage=null;scanRecognition=null;assistStep=1;render();editor()}
function edit(){creationScreenPinned=false;editor()}
async function editPattern(){
 if(window.SCSTournamentEntry?.active?.()?.role==='event')return false;
  if(readonly||groupChildMode||!draw||draw.entries.length<4||draw.status==='completed')return;
  if(byeSelection)return;
  if(tournamentStarted()){alert('Tournament Pattern is locked because a match has already started.');return}
  savedPatternEditing=assistSaved||draw.assistFinalized===true;
  var n=draw.entries.length,l=Number(draw.leftCount||Math.ceil(n/2));if(l<1||l>=n)l=Math.ceil(n/2);var r=n-l,title=draw.title||'Tournament';
  var needL=firstRoundByeNeed(l),needR=firstRoundByeNeed(r),leftIds=Array.from({length:l},function(_,i){return i+1}),rightIds=Array.from({length:r},function(_,i){return l+i+1});
  var patterns=await buildByePatterns(leftIds,rightIds,needL,needR);
  if(!patterns.left.length||!patterns.right.length){alert('SCS could not build a valid balanced Tournament Pattern for these side counts.');return}
  function key(a){return (a||[]).slice().map(Number).sort(function(x,y){return x-y}).join(',')}
  var lk=key(draw.leftByeIds),rk=key(draw.rightByeIds),lc=draw.leftBranchCut,rc=draw.rightBranchCut;
  var li=patterns.left.findIndex(function(p){return key(p.byes)===lk&&(lc==null||Number(lc)===Number(p.cut))});
  var ri=patterns.right.findIndex(function(p){return key(p.byes)===rk&&(rc==null||Number(rc)===Number(p.cut))});
  if(li<0)li=0;if(ri<0)ri=0;
  byeSelection={total:n,leftCount:l,needLeft:needL,needRight:needR,leftSelected:[],rightSelected:[],leftPatterns:patterns.left,rightPatterns:patterns.right,leftIndex:li,rightIndex:ri,patternMode:'left',title:title,names:draw.entries.map(function(e){return e.name||('Entry '+e.id)}),imageReference:!!draw.imageReference};
  byeSelection.sourceDraw=JSON.parse(JSON.stringify(draw));swapEntryId=null;swapUndo=null;swapRecentIds=[];
  applyCurrentByePattern();
}
function renderHome(){scanImage=null;scanRecognition=null;creationScreenPinned=true;render()}
function cancelEditor(){var e=root&&root.querySelector('.scs-tm-editor');if(e)e.remove();render()}

function open(data,ro,onSave,onAssign,onClear,onGroupConfirm){if(instanceDisposed){instanceDisposed=false;document.addEventListener('click',instanceClickListener,true);}groupConfirmFn=onGroupConfirm||null;groupConfirmBusy=false;layoutEditorContext=null;layoutEditorResizeObserver?.disconnect();mixedParentContext=null;viewerMode=!!ro;readonly=viewerMode;koHome=false;if(viewerMode){koMain=null;koActiveId=null}if(data==='new'){groupChildMode=false;draw=null;root=null;window.ScsApi.events.requestCreate({onCreate:function(name,prepared){koMain=prepared;koActiveId=null;koSaveMain();koShowHome()},onCancel:function(){if(typeof window.scsReturnToTournamentParent==='function')window.scsReturnToTournamentParent()}});return}if(!ro&&!data){if(!koReadMain()&&!localStorage.getItem(LOCAL_TOURNAMENT_KEY)){window.ScsApi.events.requestCreate({onCreate:function(name,prepared){koMain=prepared;koSaveMain();koShowHome()},onCancel:function(){if(typeof window.scsReturnToTournamentParent==='function')window.scsReturnToTournamentParent()}});return}koMainStart();koShowHome();return}groupChildMode=!!(data&&data._scsGroupEventId!=null&&data._scsGroupKnockoutStage!=null);tournamentActiveTab=groupChildMode?'flowchart':'main';assistStep=0;assistSaved=!!(data&&data.assistFinalized);draw=ro&&data?JSON.parse(JSON.stringify(data)):(data||(restoreAssistDraft()||init()));draw=window.SCSEventCourtPool?.reconcile(draw,koMain)||draw;window.SCSTournamentLocal?.activateView?.(draw?._scsCloudTournamentId,draw?._scsViewToken);assistAssignmentsConfirmed=!!(assistAssignmentsConfirmed||draw.assistAssignmentsConfirmed);draw.assistAssignmentsConfirmed=assistAssignmentsConfirmed;creationScreenPinned=!data||!data.matches||!data.matches.length;bracketViewInitialized=false;bracketScrollState=null;ensure();readonly=!!ro;saveFn=onSave||localTournamentSave;assignFn=onAssign;clearFn=onClear||localTournamentClear;selected=null;zoom=1;root=knockoutHost();root.classList.toggle('scs-tm-group-child',groupChildMode);root.hidden=false;render();observeAssistHeader()}

async function clearTournament(){
  if(readonly)return;
  if(!confirm('Clear this tournament?\n\nThis will remove the bracket, tournament teams, tournament match assignments/results and tournament progress. Manual Court Center matches and registered players are not affected.'))return;
  try{
    /* V94: clearing an image-created tournament must clear both the Court Center
       tournament links and the persisted draw.  Previously clearFn deleted the
       server tournament, but the image flow could leave the overlay holding its
       old draw/reference state.  Re-save one fresh empty tournament after the
       linked matches are cleared so manual and image-created tournaments return
       through exactly the same clean state. */
    if(clearFn)await clearFn();
    var fresh=init();
    if(saveFn)await saveFn(fresh);
    draw=fresh;selected=null;swapEntryId=null;
    if(scanImage&&scanImage.startsWith('blob:')){try{URL.revokeObjectURL(scanImage)}catch(_){}}
    scanImage=null;zoom=1;render();
  }catch(e){alert(e.message||'Could not clear tournament.')}
}
function close(){if(mixedParentContext){if(draw&&!readonly)koSyncEvent(draw);koShowHome();return}if(savedPatternEditing&&byeSelection){draw=byeSelection.sourceDraw;byeSelection=null;savedPatternEditing=false}if(assistHeaderObserver){assistHeaderObserver.disconnect();assistHeaderObserver=null}var wasGroupChild=groupChildMode;if(!wasGroupChild&&!koIsGroup(koActiveId)&&koMain&&draw&&draw.matches&&draw.matches.length&&!readonly)koSyncEvent(draw);if(!wasGroupChild&&!readonly)saveAssistDraft();if(root){root.hidden=true;root.classList.remove('scs-tm-group-child');if(wasGroupChild&&root._scsGroupReviewParent){root._scsGroupReviewParent.hidden=false;root._scsGroupReviewParent=null;}}root=null;groupChildMode=false;viewerMode=false;readonly=false;if(!wasGroupChild&&window.scsTournamentReturnPage&&typeof window.scsReturnToTournamentParent==='function')window.scsReturnToTournamentParent()}function load(data){draw=data||init();ensure()}function select(id){
 if(!root||!getMatch(id))return;
 selected=id;
 var pane=root.querySelector('[data-scs-workspace-content]'),pageTop=pane?pane.scrollTop:0,scroll=root.querySelector('#scsTmScroll'),left=scroll?scroll.scrollLeft:0,top=scroll?scroll.scrollTop:0;
 root.querySelectorAll('[data-tm-id],[data-ref-match]').forEach(function(node){var value=node.getAttribute('data-tm-id')||node.getAttribute('data-ref-match');node.classList.toggle('selected',String(value)===String(id));});
 var card=root.querySelector('.scs-tm-details');
 if(!card){card=document.createElement('div');card.className='scs-tm-details';(root.querySelector('[data-tm-panel="flowchart"]')||root.querySelector('.scs-tm-workspace')||root).appendChild(card);}
 card.style.boxSizing='border-box';var height=card.getBoundingClientRect().height;if(height)card.style.minHeight=height+'px';card.style.overflowAnchor='none';
 var html=details();card.innerHTML=html;card._scsMarkup=html;
 if(window.SCSTournamentPlayerLevel){SCSTournamentPlayerLevel.setRoster(card,draw.selectedPlayerDetails);SCSTournamentPlayerLevel.hydrate(card);}bindKoScoreCards();
 if(pane)pane.scrollTop=pageTop;if(scroll){scroll.scrollLeft=left;scroll.scrollTop=top;}
}
function editor(){creationScreenPinned=false;if(readonly)return;if(Object.keys(draw.results).length){alert('Approved results must be cleared before changing the draw.');return}var old=root.querySelector('.scs-tm-editor,.scs-tm-import,.scs-tm-review');if(old)old.remove();var current=draw.entries.length||8,left=draw.leftCount||Math.ceil(current/2),right=current-left;var el=document.createElement('section');el.className='scs-tm-editor';el.innerHTML='<div class="scs-tm-step">STEP 1 · SIDE ENTRIES</div><h3>Create tournament structure</h3><p class="scs-tm-editor-help">'+(scanImage?'Reference image loaded. Use the same SCS creator below; player names are ignored at this stage.':'Set the total teams. SCS splits the sides evenly and creates valid BYE positions automatically.')+'</p><div class="scs-tm-form-grid scs-tm-compact-grid"><label class="scs-tm-title-field">Tournament title<input id="tmTitle" value="'+esc(draw.title||'Tournament')+'"></label><label class="scs-tm-total-field">Total teams<input id="tmCount" type="number" min="4" max="64" value="'+current+'"></label><div class="scs-tm-side-row"><label>Left side<input id="tmLeft" type="number" min="1" value="'+left+'"></label><label>Right side<input id="tmRight" type="number" min="1" value="'+right+'"></label></div></div><p id="tmSetupStatus" class="scs-tm-note"></p><div class="scs-tm-import-actions"><button type="button" class="scs-tm-primary" id="tmNextByes" onclick="SCSTournament.setupByes()">Build Bracket</button>'+'</div>';var workspace=root.querySelector('.scs-tm-workspace');if(workspace)root.insertBefore(el,workspace);else root.appendChild(el);function update(){var n=Number(el.querySelector('#tmCount').value),l=Number(el.querySelector('#tmLeft').value),r=Number(el.querySelector('#tmRight').value),valid=Number.isInteger(n)&&n>=4&&n<=64&&Number.isInteger(l)&&l>=1&&Number.isInteger(r)&&r>=1&&l+r===n,needL=valid?firstRoundByeNeed(l):0,needR=valid?firstRoundByeNeed(r):0;el.querySelector('#tmSetupStatus').textContent=valid?'Left '+l+' · '+needL+' bye(s) · Right '+r+' · '+needR+' bye(s).':'Left + Right must equal Total teams.';el.querySelector('#tmNextByes').disabled=!valid}el.querySelector('#tmCount').addEventListener('input',function(){var n=Number(this.value);if(Number.isInteger(n)&&n>=4&&n<=64){var l=Math.ceil(n/2);el.querySelector('#tmLeft').value=l;el.querySelector('#tmRight').value=n-l}update()});['#tmLeft','#tmRight'].forEach(function(q){el.querySelector(q).addEventListener('input',update)});update()}
async function setupByes(){
  var panel=root&&root.querySelector('.scs-tm-editor');if(!panel)return;
  var n=Number(panel.querySelector('#tmCount').value),l=Number(panel.querySelector('#tmLeft').value),r=Number(panel.querySelector('#tmRight').value),title=panel.querySelector('#tmTitle').value.trim().slice(0,120);
  if(!groupChildMode&&koMain&&koActiveId&&!ScsApi.events.allowEventName(koMain,title,koActiveId))return;
  if(!title||title.toLocaleLowerCase()==='tournament'){alert('Enter a specific tournament name before choosing the pattern.');panel.querySelector('#tmTitle').focus();return}
  if(!Number.isInteger(n)||n<4||n>64||!Number.isInteger(l)||!Number.isInteger(r)||l<1||r<1||l+r!==n){alert('Left + Right must equal Total teams.');return}
  var needL=firstRoundByeNeed(l),needR=firstRoundByeNeed(r),names=Array.from({length:n},function(_,i){return draw.entries[i]&&draw.entries[i].name||'Entry '+(i+1)});
  var rec=scanRecognition&&scanRecognition.total===n&&scanRecognition.left===l&&scanRecognition.right===r?scanRecognition:null;
  var leftIds=Array.from({length:l},function(_,i){return i+1}),rightIds=Array.from({length:r},function(_,i){return l+i+1}),patterns=await buildByePatterns(leftIds,rightIds,needL,needR);
  if(!patterns.left.length||!patterns.right.length){alert('SCS could not build a valid balanced BYE pattern for these side counts.');return}
  var leftIndex=0,rightIndex=0;if(rec){var lk=(rec.leftByeIds||[]).slice().sort(function(a,b){return a-b}).join(','),rk=(rec.rightByeIds||[]).slice().sort(function(a,b){return a-b}).join(',');var lf=patterns.left.findIndex(function(p){return (p.byes||[]).slice().sort(function(a,b){return a-b}).join(',')===lk&&(rec.leftBranchCut==null||Number(rec.leftBranchCut)===Number(p.cut))}),rf=patterns.right.findIndex(function(p){return (p.byes||[]).slice().sort(function(a,b){return a-b}).join(',')===rk&&(rec.rightBranchCut==null||Number(rec.rightBranchCut)===Number(p.cut))});if(lf>=0)leftIndex=lf;if(rf>=0)rightIndex=rf}
  byeSelection={total:n,leftCount:l,needLeft:needL,needRight:needR,leftSelected:[],rightSelected:[],leftPatterns:patterns.left,rightPatterns:patterns.right,leftIndex:leftIndex,rightIndex:rightIndex,patternMode:'left',title:title,names:names,imageReference:!!scanImage};
  byeSelection.sourceDraw=JSON.parse(JSON.stringify(draw));swapEntryId=null;swapUndo=null;swapRecentIds=[];
  applyCurrentByePattern();
}
async function confirmByeSelection(){
  if(!byeSelection||byeSelection.committing||!byeSelection.requestKey||byeSelection.previewReadyKey!==byeSelection.requestKey)return false;
  if(byeSelection.swappedEntries&&(readonly||koAssistHasStarted(byeSelection.sourceDraw||draw)||tournamentStarted()))return false;
  if(byeSelection.leftSelected.length!==byeSelection.needLeft||byeSelection.rightSelected.length!==byeSelection.needRight){alert('Select the required BYE positions on both sides.');return}
  const selection=byeSelection;selection.committing=true;
  var next;try{next=await generateCustomTwoSidedFromWorker(byeSelection.total,byeSelection.leftCount,byeSelection.leftSelected,byeSelection.rightSelected,byeSelection.title,byeSelection.names,byeSelection.leftCut,byeSelection.rightCut)}catch(error){selection.committing=false;alert(error.message||'Could not generate the bracket.');return false}if(byeSelection!==selection)return false;next.imageReference=byeSelection.imageReference;
  // The pattern generator creates name-only entries. Carry the original player
  // identities and tournament roster into the new bracket by stable entry slot.
  // Only the bracket positions/matches should be regenerated.
  if(byeSelection.sourceDraw||draw){
   var originalDraw=byeSelection.sourceDraw||draw;
   var oldEntries=byeSelection.swappedEntries||(Array.isArray(originalDraw.entries)?originalDraw.entries:[]);
   next.entries=next.entries.map(function(entry,i){
    var previous=(!groupChildMode&&!savedPatternEditing&&assistStep===2)?oldEntries[i]:oldEntries.find(function(e){return Number(e.id)===Number(entry.id)})||oldEntries[i];
    return previous?Object.assign({},previous,{id:entry.id}):entry;
   });
   next.playersPerEntry=originalDraw.playersPerEntry===1?1:2;if(Array.isArray(originalDraw.selectedPlayerDetails))
    next.selectedPlayerDetails=JSON.parse(JSON.stringify(originalDraw.selectedPlayerDetails));
   ['selectedClubIds','selectedClubs','clubId','mainClubId','playerPool','allPlayers'].forEach(function(k){
    if(originalDraw[k]!==undefined)next[k]=JSON.parse(JSON.stringify(originalDraw[k]));
   });
  }
  preserveTeamPlayerDetails(next);
  carryKoRosterApproval(byeSelection.sourceDraw||draw,next);
  if(savedPatternEditing){
    next=Object.assign({},byeSelection.sourceDraw,next,{assistFinalized:true,assistAssignmentsConfirmed:true,knockoutFixturesGenerated:true});
    delete next.byePreview;delete next.previewSelectedByeIds;delete next.previewAutoByeIds;
    try{await localTournamentSave(next);if(saveFn&&saveFn!==localTournamentSave)await saveFn(next)}catch(error){selection.committing=false;alert(error.message||'Could not save pattern.');return false}
    draw=next;byeSelection=null;swapEntryId=null;swapUndo=null;swapRecentIds=[];savedPatternEditing=false;assistStep=0;assistSaved=true;tournamentActiveTab='main';render();return true;
  }
  byeSelection=null;swapEntryId=null;swapUndo=null;swapRecentIds=[];if(assistStep===2){creationScreenPinned=false;draw=next;assistAssignmentsConfirmed=false;draw.assistAssignmentsConfirmed=false;draw.knockoutFixturesGenerated=false;selected=null;swapEntryId=null;saveAssistDraft();render();return true}assistStep=3;await commitDraw(next,!!scanImage);return true;
}
function cancelByeSelection(){if(byeSelection?.committing)return;swapEntryId=null;swapUndo=null;swapRecentIds=[];if(savedPatternEditing){draw=JSON.parse(JSON.stringify(byeSelection.sourceDraw));byeSelection=null;savedPatternEditing=false;assistStep=0;tournamentActiveTab='main';render();return}byeSelection=null;if(assistStep===2){assistPatternPage();return}assistStep=1;render();editor()}
async function createManualTemplate(){return setupByes()}
async function review(){var panel=root.querySelector('.scs-tm-editor');if(!panel)return;var count=Number(panel.querySelector('#tmCount').value),title=panel.querySelector('#tmTitle').value.trim(),third=panel.querySelector('#tmThird').checked;if(!Number.isInteger(count)||count<2||count>256){alert('Enter between 2 and 256 entries.');return}if(!groupChildMode&&koMain&&koActiveId&&!ScsApi.events.allowEventName(koMain,title,koActiveId))return;var proposed=await emptyBracket(count,title,third);proposed.layout=panel.querySelector('#tmLayout').value;var form=document.createElement('section');form.className='scs-tm-review';form.innerHTML='<div class="scs-tm-step">STEP 2 · VERIFY AGAINST PHOTO</div><h3>Check the bracket connections</h3><p>All player and club fields remain empty. Change the match sources to match the photo, including byes. No predefined chart is loaded. Set the two sources for each match from the image; SCS validates the resulting flow before saving.</p>'+(scanImage?'<img class="scs-tm-original" src="'+scanImage+'" alt="Original bracket">':'')+'<div class="scs-tm-review-grid"><div><h4>Entry positions ('+count+')</h4>'+proposed.entries.map(function(e){return '<div class="scs-tm-entry-row"><strong>Entry '+e.id+'</strong><span>Player 1: — &nbsp; Player 2: — &nbsp; Club: —</span></div>'}).join('')+'</div><div><h4>Matches ('+proposed.matches.length+')</h4>'+proposed.matches.map(function(m){var options='<option value="">BYE / Empty</option>'+proposed.entries.map(function(e){return '<option value="'+e.id+'">Entry '+e.id+'</option>'}).join('')+proposed.matches.filter(function(other){return other.id<m.id}).map(function(other){return '<option value="W'+other.id+'">Winner of Match '+other.id+'</option><option value="L'+other.id+'">Loser of Match '+other.id+'</option>'}).join('');return '<div class="scs-tm-connection"><strong>Match '+m.id+(m.third?' · Third place':'')+'</strong><label>Position A<select data-match="'+m.id+'" data-side="a">'+options+'</select></label><label>Position B<select data-match="'+m.id+'" data-side="b">'+options+'</select></label></div>'}).join('')+'</div></div><div class="scs-tm-import-actions">'+button('Save empty flowchart','saveScan()')+button('Back','cancelReview()')+'</div><p class="scs-tm-save-status" role="status"></p>';panel.replaceWith(form);form._proposed=proposed;proposed.matches.forEach(function(m){['a','b'].forEach(function(side){var el=form.querySelector('[data-match="'+m.id+'"][data-side="'+side+'"]');if(el)el.value=String(m[side])})})}
async function saveScan(){var form=root&&root.querySelector('.scs-tm-review');if(!form||!form._proposed)return;var next=form._proposed;next.entries.forEach(function(e){e.name=''});next.matches.forEach(function(m){['a','b'].forEach(function(side){var v=form.querySelector('[data-match="'+m.id+'"][data-side="'+side+'"]').value;m[side]=!v?null:/^\d+$/.test(v)?Number(v):v})});var bad=next.matches.find(function(m){return m.a==null||m.b==null||String(m.a)===String(m.b)});if(bad){form.querySelector('.scs-tm-save-status').textContent='Match '+bad.id+' must have exactly two different inputs.';return}var used={};next.matches.forEach(function(m){[m.a,m.b].forEach(function(src){if(typeof src==='string'&&/^W\d+$/.test(src))used[src]=(used[src]||0)+1})});var fork=Object.keys(used).find(function(k){return used[k]>1});if(fork){form.querySelector('.scs-tm-save-status').textContent=fork.replace('W','Winner of Match ')+' cannot feed more than one next match.';return}try{if(saveFn)await saveFn(next);draw=next;render()}catch(e){form.querySelector('.scs-tm-save-status').textContent=e.message||'Could not save tournament'}}
function cancelReview(){var e=root&&root.querySelector('.scs-tm-review');if(e){e.remove();editor()}}
function removeEntry(){alert('Change the entry count in Edit flowchart.')}function entryValue(){return ''}
function scan(){if(readonly||!root)return;var old=root.querySelector('.scs-tm-import');if(old){old.remove();return}var panel=document.createElement('section');panel.className='scs-tm-import';panel.innerHTML='<div class="scs-tm-step">REFERENCE IMAGE</div><h3>Upload the tournament bracket</h3><p>Use the photo to verify the empty flowchart. This version does not guess connections or extract player names.</p><div class="scs-tm-photo-choices"><button type="button" id="scsTmTakePhoto">Take photo</button><button type="button" id="scsTmChoosePhoto">Choose existing photo</button></div><input type="file" accept="image/*" capture="environment" id="scsTmCamera" hidden><input type="file" accept="image/*" id="scsTmPhoto" hidden><div class="scs-tm-preview"></div><div class="scs-tm-import-actions">'+button('Create empty flowchart','applyScan()')+button('Cancel','scan()')+'</div><p id="scsTmScanStatus" role="status"></p>';root.insertBefore(panel,root.querySelector('.scs-tm-workspace'));['Camera','Photo'].forEach(function(type){var btn=panel.querySelector(type==='Camera'?'#scsTmTakePhoto':'#scsTmChoosePhoto'),input=panel.querySelector('#scsTm'+type);btn.onclick=function(){input.click()};input.onchange=function(){var f=input.files&&input.files[0];if(!f)return;if(!f.type.startsWith('image/')||f.size>18*1024*1024){alert('Select an image under 18 MB.');return}if(scanImage&&scanImage.startsWith('blob:'))URL.revokeObjectURL(scanImage);scanImage=URL.createObjectURL(f);panel.querySelector('.scs-tm-preview').innerHTML='<img alt="Original bracket" src="'+scanImage+'">';panel.querySelector('#scsTmScanStatus').textContent='Photo loaded. Create the empty flowchart and verify connections.'}})}
function recognize(){alert('Player and club recognition is reserved for the next step.')}function applyScan(){createImageFlow()}
function example(){alert('Enter teams or import your own photograph; no predefined tournament is loaded.')}
function refreshKnockoutPanels(){
 if(!root||root.hidden||readonly||!draw?.live)return false;
 var panel=root.querySelector('[data-tm-panel="match"]');if(!panel)return false;
 var html=liveTournamentPanel();
 if(panel._scsLiveMarkup!==html){
  panel._scsLiveMarkup=html;var nav=panel.querySelector('.scs-event-stage-tabs,.scs-stage-context');
  Array.from(panel.children).forEach(function(child){if(child!==nav)child.remove();});
  panel.insertAdjacentHTML('beforeend',html);
 }
 var fixtures=root.querySelector('[data-ko-live-fixtures]');if(fixtures){var next=knockoutFixtureCards();if(fixtures._scsMarkup!==next){fixtures._scsMarkup=next;fixtures.innerHTML=next;}}
 var detail=root.querySelector('.scs-tm-details');if(detail&&selected){var nextDetails=details();if(detail._scsMarkup!==nextDetails){detail._scsMarkup=nextDetails;detail.innerHTML=nextDetails;}}
 window.SCSEventCourtPool?.refreshView(root);
 if(window.SCSTournamentPlayerLevel)[panel,fixtures,detail].filter(Boolean).forEach(function(node){SCSTournamentPlayerLevel.setRoster(node,draw.selectedPlayerDetails);SCSTournamentPlayerLevel.hydrate(node);});bindKoScoreCards();return true;
}
function renderLiveSafe(){
  if(koHome||!root||root.hidden)return;
  /* V108: Court Center polls every 2 seconds. Never rebuild the tournament DOM while
     the organizer is typing a late team entry; otherwise mobile Safari loses focus. */
  if(root&&root.querySelector('.scs-tm-entry-modal'))return;
  var a=document.activeElement;
  if(a&&root&&root.contains(a)&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'||a.tagName==='SELECT'))return;
  /* Polling must not rebuild an unchanged live screen. Replacing the DOM every
     two seconds resets the organizer's scroll position and can move a button
     between pointer-down and click on mobile. Only redraw when court state
     actually changed, and preserve the page position across that redraw. */
  var state=window.SCSCourtCenter&&SCSCourtCenter.liveState?SCSCourtCenter.liveState():null;
  var round=state&&state.tournament&&sameSavedTournament(draw,state.tournament)?state:null;
  if(!round)return;
  var signature='';
  try{signature=JSON.stringify(round&&{t:round.tournament&&round.tournament.id,c:round.tournament&&round.tournament.courtCount,g:(round.games||[]).map(function(g){return [g.ccid,g.tournament_match,g.court,g.court_center_status,g.score_status,g.score,g.winner,g.started_at,g.completed_at]})})}catch(_){signature=String(Date.now())}
  if(signature===lastLiveRenderSignature)return;
  lastLiveRenderSignature=signature;
  if(round&&Array.isArray(round.games)&&!readonly){var changed=false;round.games.forEach(function(g){if(g&&g.tournament_match!=null&&g.score&&g.score.finished===true)changed=koCaptureMatchScore(Number(g.tournament_match),g)||changed});if(changed){localTournamentSave(draw);render();return;}}
  if(receiveLiveMatches(window.SCSLiveMatches?.values?.()||[]))return;
  if(refreshKnockoutPanels())return;
  var y=window.scrollY||document.documentElement.scrollTop||0;
  render();
  requestAnimationFrame(function(){window.scrollTo(0,y)});
}
function liveTab(name){if(!draw)return;draw.liveTab=name;render();}
const koApprovalFlights=new Set();
async function approveLive(id){
 if(readonly||!draw||draw.results?.[id])return false;
 const target=draw,event=draw._scsCloudTournamentId,key=event+'|'+id;
 if(koApprovalFlights.has(key))return false;
 if(event&&window.SCSLiveMatches&&window.SCSTournamentLocal){
  koApprovalFlights.add(key);
  try{const remote=await SCSLiveMatches.submittedMatch(event,id);
   if(draw!==target||readonly||!koApprovalRow(id,[remote]))throw Error('The finished score does not match this fixture. Refresh before approving.');
   const info=matchInfo(id),result=await SCSTournamentEngine.run('approve-result',{score:remote.data.score,winner:remote.data.winner,left:info.a,right:info.b});
   const receipt=remote.status==='approved'?remote:await SCSTournamentLocal.approveLiveMatch(remote);
   if(draw!==target)return true;
   if(!koApprovalRow(id,[receipt])||receipt.status!=='approved')throw Error('Approval has not been confirmed for this fixture.');
   koMergeApproved(id,{...receipt.data,court_center_status:'approved'});
   draw.results[id]=result.bracketResult;await localTournamentSave(draw);render();return true;
  }catch(e){window.SCSiFix?.report('knockout-approval',e);alert(e.message||'Could not approve this match.');return false;}finally{koApprovalFlights.delete(key);}
 }
 var g=window.SCSCourtCenter&&SCSCourtCenter.tournamentGame&&SCSCourtCenter.tournamentGame(id,draw);
 if(!g)return;
 if(g.score_status!=='scored'){alert('Complete the score first.');return;}
 if(!window.SCSCourtCenter||typeof SCSCourtCenter.approve!=='function')return;
 var info=matchInfo(id),winnerSide=g.winner;
 if(!info||!info.a||!info.b||(winnerSide!=='L'&&winnerSide!=='R')){alert('The match winner is not available for approval.');return;}
 // Do not publish an approved bracket result until Court Center confirms approval.
 try{
  await SCSCourtCenter.approve(g.ccid);
  var approvedGame=SCSCourtCenter.tournamentGame&&SCSCourtCenter.tournamentGame(id,draw);
  if(!approvedGame||approvedGame.court_center_status!=='approved')throw new Error('Match approval was not confirmed.');
  koCaptureMatchScore(id,approvedGame);
  if(!draw.results)draw.results={};
  try{
   if(!window.SCSTournamentEngine)throw new Error('Tournament engine is unavailable.');
   var engineResult=await SCSTournamentEngine.run('approve-result',{score:approvedGame.score,winner:winnerSide,left:info.a,right:info.b});
   draw.results[id]=engineResult.bracketResult;
  }catch(engineError){
   throw engineError;
  }
  draw.live=true;
  draw.liveTab='waiting';
  await localTournamentSave(draw);
  render();
 }catch(e){alert(e&&e.message||'Could not save approved match result.');}
}
function chooseCourt(n){if(!draw||!draw.live)return false;if(readonly)return false;draw.assigningCourt=Number(n)||0;draw.liveTab='waiting';render()}
async function queueMatch(id){if(readonly)return false;
 if(readonly||!draw||!draw.live||!draw.knockoutFixturesGenerated)return;
 var m=getMatch(id),info=matchInfo(id);
 if(!m||!info||draw.results[id]||/^(Winner|Loser) of /.test(info.a)||/^(Winner|Loser) of /.test(info.b)||/^Entry \\d+$/.test(info.a)||/^Entry \\d+$/.test(info.b))return;
 var old=Array.isArray(draw.matchCenterQueue)?draw.matchCenterQueue.slice():[];
 draw.matchCenterQueue=Array.from(new Set(old.concat(Number(id))));
 try{
  await localTournamentSave(draw);
  if(saveFn&&saveFn!==localTournamentSave)await saveFn(draw);
  await localTournamentSave(draw);
  render();
 }catch(e){draw.matchCenterQueue=old;alert(e.message||'Could not send match to Match Center.')}
}
// Manual knockout selection uses the same current fixtures and available courts as iAssign.
function manualKnockoutCandidate(state,id){
 const context=SCSTournamentLocal.automaticEventContext(state);
 if(!context)throw Error('The tournament is not available locally. Refresh the event and retry.');
 const model=SCSTournamentCourts.assignmentModel({...context.options,rankingEventId:context.eventId},context.rows,context.sessions);
 const item=model.items.find(m=>m.kind==='knockout'&&m.state._scsCloudTournamentId===state._scsCloudTournamentId&&String(m.matchId)===String(id));
 if(!item||item.reason||!item.freeCourts?.length)throw Error(item?.reason||'This match is no longer ready to assign. Refresh the event.');
 if(item._koResting&&model.items.some(m=>m.state._scsCloudTournamentId===state._scsCloudTournamentId&&!m.reason&&m.freeCourts?.length&&!m._koResting))throw Error('Give these players one match of rest. Assign another ready match first.');
 return {context,item};
}
async function assignPublishedKnockout(id,flow){
 const eventId=draw._scsCloudTournamentId,host=root,initial=manualKnockoutCandidate(draw,id),expected=JSON.stringify(initial.item.pairs);
 const current=()=>!readonly&&root===host&&host?.isConnected&&!host.hidden&&draw?.live&&draw._scsCloudTournamentId===eventId;
 const selected=initial.item,free=new Set(selected.freeCourts.map(Number));
 const initialFixture=(selected.state.matches||[]).find(m=>String(m.id)===String(id));
 const numbers=SCSEventCourtPool.schedulingOptions(initial.context.options).courtAllocations?.[selected.event.id]||SCSEventCourtPool.ids(selected.state);
 return SCSCourtAssignmentPopup.open({startOnAssign:true,title:'Match '+matchDisplayLabel(id),onClose:flow?.onClose,scoringRules:initialFixture?.scoringRules||selected.state.scoringRules,
  loadScoringPassword:()=>window.scsMatchScoringPassword('get',eventId,String(id)),
  saveScoringPassword:value=>window.scsMatchScoringPassword('set',eventId,String(id),value),
  courts:numbers.map(n=>({number:Number(n),occupied:!free.has(Number(n))})),
  onChoose:async (n,override)=>{
   if(!current())throw Error('The selected event changed. Reopen the match.');
   const latest=manualKnockoutCandidate(draw,id);
   if(JSON.stringify(latest.item.pairs)!==expected)throw Error('The match players changed. Reopen the match.');
   if(!latest.item.freeCourts.map(Number).includes(Number(n)))throw Error('This court is no longer free. Reopen the match.');
   await SCSTournamentLocal.assignManually(latest.context.parent,latest.item,Number(n),current,override);
   if(current())renderLiveSafe();
   return {synced:true};
  }
 });
}
async function assign(id,flow){if(readonly)return false;
 if(readonly||!draw)return;
 if(draw.live&&draw._scsCloudTournamentId&&window.SCSSportContext?.appModule==='tournaments'&&window.SCSTournamentLocal?.assignManually){
  try{return await assignPublishedKnockout(id,flow);}catch(error){alert(error.message||'Could not open court assignment.');return false;}
 }
 var unavailable=SCSTournamentOrder.check(draw,id);if(unavailable){alert(unavailable);return false;}
 var info=matchInfo(id),cc=window.SCSCourtCenter;if(!info||!cc||!cc.assignTournamentMatch){alert('Tournament courts unavailable.');return;}
 if(!draw.live){alert('Start the event from the Event page before assigning courts.');return false}
 var state=cc.liveState();if(!state.tournament||!sameSavedTournament(draw,state.tournament)){alert('Reopen this event Match Center to restore its court session.');return false}var games=state.games||[],current=games.find(function(g){return Number(g.tournament_match)===Number(id)});
 if(current&&(current.started_at||current.score||current.score_status)){alert('This match has already started.');return;}
 var recent=latestCompletedPlayerKeys(games),target=getMatch(id),alternatives=playableTournamentMatches();
 if(target&&matchNeedsRest(target,recent)&&alternatives.some(function(m){return !matchNeedsRest(m,recent)})){alert('Give these players one match of rest. Assign another ready match first.');return;}
 if(!draw._scsCloudTournamentId){draw._scsCloudTournamentId=crypto.randomUUID();await localTournamentSave(draw);}
 draw.assigningMatch=Number(id);
 var count=Math.max(1,Number(state.courtCount)||Number(draw.numCourts)||1);
 return SCSCourtAssignmentPopup.open({startOnAssign:true,title:'Match '+matchDisplayLabel(id),onClose:flow?.onClose,loadScoringPassword:()=>window.scsMatchScoringPassword('get',draw._scsCloudTournamentId,String(id)),saveScoringPassword:value=>window.scsMatchScoringPassword('set',draw._scsCloudTournamentId,String(id),value),courts:SCSEventCourtPool.ids(draw).map(function(n){return {number:n,occupied:games.some(function(g){return Number(g.court)===n&&g.court_center_status!=='approved'})}}),onChoose:function(n){return selectAssignmentCourt(n)}});
}
function cancelCourtSelection(){SCSCourtAssignmentPopup.close();if(draw){draw.assigningMatch=0;render()}}
function quickAssign(id){if(!SCSEventCourtPool.ready(root))return false;if(!draw||!draw.live)return false;if(readonly)return false;var cc=window.SCSCourtCenter,info=matchInfo(id);if(!cc||!info){alert('Tournament courts unavailable.');return}var free=cc.freeCourts?cc.freeCourts():[];draw.assigningMatch=Number(id);if(free.length===1){selectAssignmentCourt(free[0]);return}render()}
async function selectAssignmentCourt(court){if(!draw||!draw.live)return false;if(readonly)return false;
 var assigningDraw=draw,assigningId=draw.assigningMatch;
 try{await SCSEventCourtPool.verifyAssignment(root,court);}catch(error){alert(error.message||'Could not confirm this court.');return false;}
 if(draw!==assigningDraw||draw.assigningMatch!==assigningId||readonly)return false;
 var unavailable=SCSTournamentOrder.check(draw,draw.assigningMatch);if(unavailable){alert(unavailable);return false;}
 if(!draw||!draw.assigningMatch)return;
 var id=Number(draw.assigningMatch),cc=window.SCSCourtCenter,state=cc.liveState();if(!sameSavedTournament(draw,state.tournament)){alert('Reopen this event Match Center.');return false;}var games=state.games||[];
 if(!draw._scsCloudTournamentId){draw._scsCloudTournamentId=state.tournament?._scsCloudTournamentId||crypto.randomUUID();await localTournamentSave(draw);}
 var occupied=games.find(function(g){return Number(g.court)===Number(court)&&g.court_center_status!=='approved'&&Number(g.tournament_match)!==id});
 if(occupied){alert('Court is occupied. Select a free court.');return false;}
 try{var ok=await cc.assignTournamentMatch(id,matchInfo(id),Number(court),false);if(ok){draw.assigningMatch=0;render();return await SCSTournamentScores.publishAssignment({tournamentId:draw._scsCloudTournamentId,matchKey:id})}return false}
 catch(e){alert(e.message||'Court assignment failed.');return false;}
}

async function changeLiveCourts(delta){if(readonly)return false;if(root?._scsEventCourtPool?.active)return root._scsEventCourtPool.resize(delta);
 if(!draw)return;
 var cc=window.SCSCourtCenter;
 var state=cc&&cc.liveState?cc.liveState():null;
 var current=Math.max(1,Number(state&&state.tournament&&state.courtCount)||Number(draw.numCourts)||1);
 var next=Math.max(1,Math.min(20,current+Number(delta||0)));
 if(next===current)return;
 if(next<current&&state&&(state.games||[]).some(function(g){return Number(g.court)>next&&g.court_center_status!=='approved'})){
  alert('Move or finish the match on the last court before removing it.');return;
 }
 try{
  /* The tournament's local state is authoritative; restore/create the court session
     instead of silently returning when the previous session is missing. */
  if(cc&&cc.startTournament){
   if(!state||!state.tournament){await cc.startTournament(draw,next)}
   else {var updated=await cc.changeTournamentCourts(next-current);if(!updated) return;}
  }
  draw.numCourts=next;
  await localTournamentSave(draw);
  render();
 }catch(e){alert(e.message||'Unable to change court count.')}
}
function openCourtScore(id){if(!draw||!draw.live)return false;if(readonly)return false;var match=window.SCSCourtCenter&&SCSCourtCenter.scoringMatch&&SCSCourtCenter.scoringMatch(id,draw);if(match&&window.SCSScoring&&typeof SCSScoring.openGroupMatch==='function'){SCSScoring.openGroupMatch(match,function(){if(root)root.hidden=false;});return true}alert('Scoring match is unavailable. Reopen Match Center and try again.');return false}
function startCourtMatch(id){if(!draw||!draw.live)return false;if(readonly)return false;if(!window.SCSCourtCenter||!SCSCourtCenter.startTournamentMatch){alert('Match Center is still loading.');return}SCSCourtCenter.startTournamentMatch(id,draw).then(function(ok){if(!ok)throw new Error('Match assignment is unavailable. Reopen Match Center and try again.');render();openCourtScore(id)}).catch(function(e){alert((e&&e.message)||'Could not start this match.');})}

function approved(id,winner){if(readonly)return false;var info=matchInfo(id);if(!info||winner!==info.a&&winner!==info.b)throw Error('Winner must match a team in the bracket');draw.results[id]={winner:winner,loser:winner===info.a?info.b:info.a};render()}

function receiveMaster(row){
 if(!row?.state)return false;const incoming=row.state,refs=[koMain?._scsCloudTournamentId,koMain?._scsClientTournamentId,koMain?.id].filter(Boolean);
 if(incoming._scsMainTournament){if(![row.id,incoming._scsClientTournamentId,incoming.id].some(id=>refs.includes(id)))return false;const selected=koActiveId;koMain=JSON.parse(JSON.stringify(incoming));if(koMain.events?.some(e=>e.id===selected))koMain.activeEventId=selected;if(root?._scsSwipeContext)Object.assign(root._scsSwipeContext.parent,koMain);if(koHome&&root&&!root.hidden){if(root._scsCourtDashboard)root._scsCourtDashboard.refreshLocal();else koHomeRender();}return true;}
 if(koHome&&root&&!root.hidden&&koMain?.events?.some(e=>String(e.id)===String(incoming._scsGroupEventId||incoming._scsKoEventId||incoming._scsClientTournamentId))&&refs.includes(incoming._scsParentTournamentId||incoming._scsKoMainId)){if(root._scsCourtDashboard)root._scsCourtDashboard.refreshLocal();else koHomeRender();return true;}
 if(row.format!=='knockout'||!draw||!root||root.hidden||koHome||!(row.id===draw._scsCloudTournamentId||String(incoming._scsKoEventId||incoming._scsClientTournamentId)===String(koActiveId)))return false;
 const ref=incoming._scsParentTournamentId||incoming._scsKoMainId;if(ref&&refs.length&&!refs.includes(ref))return false;
 const liveTab=draw.liveTab;draw=preserveTeamPlayerDetails(JSON.parse(JSON.stringify(incoming)));if(liveTab)draw.liveTab=liveTab;receiveLiveMatches(window.SCSLiveMatches?.values?.()||[],false);render();return true;
}
window.SCSTournament={publicChart:publicChart,receiveLiveMatches,receiveMaster,saveProgressNow:koSaveProgressNow,adoptCloudMaster:koAdoptCloudMaster,adoptCloudEvent:koAdoptCloudEvent,generateKnockoutFixtures:koGenerateFixtures,assistSaveDraft:assistSaveDraft,quickAssign:quickAssign,assistOpen:assistOpen,finishKoAssistStep:finishKoAssistStep,publishKoAssist:publishKoAssist,assistBack:assistBack,assistCloseStep:assistCloseStep,assistPatternPage:assistPatternPage,assistClearPattern:assistClearPattern,assistConfirmPage:assistConfirmPage,assistAddTeam:assistAddTeam,addNextTeam:addNextTeam,assistRemoveTeam:assistRemoveTeam,assistFinishPlayers:assistFinishPlayers,assistConfirmAssignments:assistConfirmAssignments,autoAssignTournament:autoAssignTournament,togglePool:togglePool,setBracketHeight:setBracketHeight,switchTournamentCenterTab:switchTournamentCenterTab,openPlayersManager:openPlayersManager,playersManagerReturned:playersManagerReturned,filterPlayerPool:filterPlayerPool,setPoolPlayer:setPoolPlayer,chooseCourt:chooseCourt,selectAssignmentCourt:selectAssignmentCourt,cancelCourtSelection:cancelCourtSelection,changeLiveCourts:changeLiveCourts,startCourtMatch:startCourtMatch,liveTab:liveTab,approveLive:approveLive,renderLive:renderLiveSafe,init:init,analyzeBracketImage:analyzeBracketImage,generate:generate,generateTwoSided:generateTwoSided,generateCustomTwoSided:generateCustomTwoSided,emptyBracket:emptyBracket,cleanOCR:cleanOCR,splitTeam:splitTeam,removeEntry:removeEntry,load:load,open:open,close:close,pickImage:pickImage,renderHome:renderHome,manualCreate:manualCreate,editPattern:editPattern,setupByes:setupByes,confirmByeSelection:confirmByeSelection,cancelByeSelection,nextByePattern:nextByePattern,setByePatternMode:setByePatternMode,createManualTemplate:createManualTemplate,createImageFlow:createImageFlow,backToImportedImage:backToImportedImage,buildImageFlow:buildImageFlow,select:select,openMatchScore:openMatchScore,koUpdateCompletedScore:koUpdateCompletedScore,entryTap:entryTap,undoTeamSwap:undoTeamSwap,editEntry:editEntry,closeEntryPopup:closeEntryPopup,doneEntry:doneEntry,editEntry:editEntry,saveEntry:saveEntry,fit:fit,zoomBy:zoomBy,edit:edit,editor:editor,review:review,cancelEditor:cancelEditor,scan:scan,example:example,recognize:recognize,applyScan:applyScan,saveScan:saveScan,cancelReview:cancelReview,assign:assign,queueMatch:queueMatch,approved:approved,matchInfo:matchInfo,clearTournament:clearTournament,saveTournament:saveTournament,startLive:startLive,enterSavedTournament:enterSavedTournament,startSavedTournament:startSavedTournament,setTournamentCourts:setTournamentCourts,openCourtCenter:openCourtCenter};
// V898: read-only progress for the interactive help; no draw edits or persistence.
window.SCSTournament.guideState=function(){return {
 visible:!!(root&&!root.hidden&&root.isConnected),home:!!koHome,readOnly:!!readonly,
 eventId:koActiveId||null,step:assistStep,live:!!(draw&&draw.live),
 playersReady:assistReady(1),assigned:!!(draw&&(draw.assistAssignmentsConfirmed||assistAssignmentsConfirmed)),
 fixturesReady:koFixturesReady(),matches:Number(draw&&draw.matches&&draw.matches.length)||0,
 poolCount:Math.max(Number(draw&&draw.selectedPlayerDetails&&draw.selectedPlayerDetails.length)||0,Number(draw&&draw.playerPool&&draw.playerPool.length)||0),teams:Number(draw&&draw.entries&&draw.entries.length)||0,
 byeSelection:!!byeSelection,
 byesReady:!!(byeSelection&&byeSelection.leftSelected.length===byeSelection.needLeft&&byeSelection.rightSelected.length===byeSelection.needRight)
};};
window.SCSTournament.rememberRosterExpanded=rememberRosterExpanded;
window.SCSTournament.openEventSetup=openEventSetup;
window.SCSTournament.openEventMatchCenter=function(){switchTournamentTab('match')};
window.SCSTournament.displayMatchNumber=displayTournamentMatchNumber;window.SCSTournament.displayMatchLabel=(state,id)=>window.ScsApi?.matchNumbers?.label(state,id)||String(displayTournamentMatchNumber(state,id));
window.SCSTournament.eventScoringFormatChanged=eventScoringFormatChanged;
window.SCSTournament.applyEventScoringRules=applyEventScoringRules;
window.SCSTournament.changePatternSplit=changePatternSplit;
window.SCSTournament.markTournamentCompleted=koMarkTournamentCompleted;
window.SCSTournament.rememberMatchesExpanded=function(open,key){allMatchesExpanded.set(key||allMatchesKey(),!!open);};
window.SCSTournament.generateCustomTwoSided=generateCustomTwoSided;
window.SCSTournament.generateCustomTwoSidedFromWorker=generateCustomTwoSidedFromWorker;
window.SCSTournament.switchTournamentTab=switchTournamentTab;
window.SCSTournament.selectKnockoutEvent=function(id){
 koOpenTournamentEvent(id,'flowchart');
};
window.SCSTournament.assignFromDashboard=async function(parent,item,onSave,onHome){
 const old={main:koMain,id:koActiveId,mixed:mixedParentContext,draw,saveFn,groupChildMode,assistSaved,tournamentActiveTab};
 let returned=false;const back=()=>{if(returned)return;returned=true;if(root){root.hidden=true;if(root._scsEventCourtPool)root._scsEventCourtPool.active=false;}koMain=old.main;koActiveId=old.id;mixedParentContext=old.mixed;draw=old.draw;saveFn=old.saveFn;groupChildMode=old.groupChildMode;assistSaved=old.assistSaved;tournamentActiveTab=old.tournamentActiveTab;if(root)root.classList.toggle('scs-tm-group-child',groupChildMode);onHome();};
 try{
  koMain=null;koActiveId=null;
  open(JSON.parse(JSON.stringify(item.state)),false,async updated=>{onSave(updated);return updated;});
  koMain=JSON.parse(JSON.stringify(parent));koActiveId=item.event.id;tournamentActiveTab='match';render();
  await SCSEventCourtPool.whenReady(root);
  const live=await SCSCourtCenter.resumeTournament(draw);
  if(!live?.tournament||!sameSavedTournament(draw,live.tournament))throw Error('Court session is unavailable. Open this event Match Center and Sync, then retry.');
  render();await SCSEventCourtPool.whenReady(root);
  if(!playableTournamentMatches().some(m=>String(m.id)===String(item.matchId)))throw Error('This match is no longer ready to assign. Refresh and try another match.');
  const popup=await assign(Number(item.matchId),{onClose:()=>{onSave(draw);back();}});
  if(!popup)throw Error('This match is not available for court assignment.');
 }catch(error){back();throw error;}
};
window.SCSTournament.continueSavedTournament=continueSavedTournament;
window.SCSTournament.currentDraw=function(){return draw};
window.SCSTournament.resumeGroupCourtSession=resumeGroupCourtSession;
window.SCSTournament.openCourtScore=openCourtScore;
window.SCSTournament.openParentEvent=function(parent,event,state,onSaveParent,onHome,keepParent=false){
 mixedParentContext={onSaveParent:onSaveParent,onHome:onHome};viewerMode=false;readonly=false;koMain=keepParent?parent:JSON.parse(JSON.stringify(parent));koActiveId=event.id;
 root=knockoutHost();root.hidden=false;groupChildMode=false;
 if(state&&window.SCSTournamentEntry?.forParent?.(parent)?.role!=='event')localStorage.setItem(koEventKey(event.id),JSON.stringify(state));koOpenEvent(event.id,state?.live?'flowchart':'main',state);
};
window.SCSTournament.addKnockoutEvent=koAddEvent;
window.SCSTournament.renameKnockout=koRename;
window.SCSTournament.showKnockoutHome=koShowHome;
// Assist owns the Done action. Live tournament pages are navigated entirely
// through the fixed bottom bar, even when the saved Assist step is still 2.
function syncAssistDoneVisibility(){
 if(!root)return;
 var liveNavigation=!!(draw&&(draw.livePage===true||draw.live===true||tournamentStarted()));
 root.classList.toggle('scs-ko-live-navigation',liveNavigation);
}
const instanceClickListener=function(event){
 if(root?.isConnected&&root.contains(event.target)&&event.target.closest&&event.target.closest('#scsTournamentOverlay [data-tm-nav]'))root.classList.add('scs-ko-bottom-nav-page');
};document.addEventListener('click',instanceClickListener,true);
if(root){
 new MutationObserver(syncAssistDoneVisibility).observe(root,{childList:true,subtree:true});
 syncAssistDoneVisibility();
}

"saveProgressNow adoptCloudMaster adoptCloudEvent generateKnockoutFixtures assistOpen assistClearPattern assistConfirmPage assistAddTeam addNextTeam assistRemoveTeam togglePool approveLive removeEntry load pickImage manualCreate editPattern setupByes confirmByeSelection nextByePattern setByePatternMode createManualTemplate createImageFlow buildImageFlow select edit review scan example recognize applyScan saveScan markTournamentCompleted resumeGroupCourtSession".split(" ").forEach(function(name){var original=window.SCSTournament[name];if(typeof original==='function')window.SCSTournament[name]=function(){if(readonly)return false;return original.apply(this,arguments)}});

/* V59: completed winning route remains green through the next match, even when that team loses there. */

/* V59: user-entered left/right split; first-round byes calculated independently as side entries minus the previous power of two. Irregular later rounds advance one source without creating phantom matches. */

/* V60: Clear Tournament resets only the current tournament and its tournament-linked Court Center matches. */

/* V62: BYE-position fix. Selected BYEs retain their actual bracket position on either side; no first/last-position assumption. */
/* V62: BYE skips Round 1 only. Every selected BYE is forced into Round 2 against a Round-1 winner, independent of visual order or side. */

/* V94: Automatic structural BYE knowledge. SCS calculates BYE positions from each side count (4→0, 5→1, 6→2, 7→1, 8→0 and the same nearest-power rule at larger sizes). BYEs always skip Round 1 only and meet a Round-1 winner in Round 2. Users swap teams into fixed BYE positions after flow creation. */

// V954: the user-facing async actions report engine errors without changing the draw.
['setupByes','editPattern','changePatternSplit','review','createManualTemplate'].forEach(function(name){const action=window.SCSTournament[name];if(typeof action==='function')window.SCSTournament[name]=function(){try{return Promise.resolve(action.apply(this,arguments)).catch(function(error){alert(error.message||'Connect to the tournament engine and retry.');return false;});}catch(error){alert(error.message);return false;}};});

/* V94: structural BYE placement. BYE slots are placed only after complete Round-1 pairs; they can never sit between the two teams of a Round-1 match. */

/* V94: BYE Pattern Slider. The bracket itself is the preview; arrows browse generated valid balanced BYE patterns, with no duplicate mini-bracket previews. */

/* V94: BYE pattern browsing uses Left / Right only. Each side is tuned independently; the combined bracket updates automatically. */

/* V94: Tournament Pattern remains editable until the first match actually starts. Assignment alone does not lock the pattern; scoring/results do. Edit Pattern reopens the same Left/Right pattern browser and preserves team names. */

/* V94: Start Tournament promotes the currently saved setup draw to Live in place. It never opens an empty/image flow or creates a second bracket. */

/* V108: Setup action is Save Tournament. Saving persists the bracket and closes Setup; the saved tournament card is the entry point to Live Tournament. */

/* V108: Live Tournament is one combined screen: Court Center first, fitted live bracket directly below. */

/* V108: A live tournament may start with incomplete Entry placeholders. Only a match whose two teams are complete can be assigned. Unplayed entries remain editable; Court Center polling no longer interrupts player-name typing. */

// Embedded Group setup uses the native Knockout assignment editor: same swaps,
// undo, gestures and viewport finalization as the full Knockout setup screen.
// V164: expand the existing embedded chart, retaining its nodes and handlers.
var embeddedChartDialog=null,embeddedChartRestore=null,embeddedChartRememberSize=null;
function exitEmbeddedChartFullScreen(){
 const dialog=embeddedChartDialog,restore=embeddedChartRestore;
 if(!dialog)return;
 embeddedChartDialog=null;embeddedChartRestore=null;
 const workspace=dialog.querySelector('.scs-tm-workspace');
 if(workspace&&dialog.parentNode)dialog.before(workspace);
 if(dialog.open)dialog.close();dialog.remove();
 if(!root?.isConnected||!workspace)return;
 const button=workspace.querySelector('[data-layout-fullscreen]');
 if(button){button.textContent='Full Screen';button.setAttribute('aria-pressed','false');}
 layoutEmbeddedPortraitChart(false);zoom=restore.zoom;applyZoom();wires();const scroll=root.querySelector('#scsTmScroll');
 if(scroll){scroll.scrollLeft=restore.left;scroll.scrollTop=restore.top;}
 embeddedChartRememberSize?.();
 if(button)button.focus({preventScroll:true});
}
function toggleEmbeddedChartFullScreen(){
 if(embeddedChartDialog){exitEmbeddedChartFullScreen();return;}
 const workspace=root?.querySelector('.scs-tm-workspace'),scroll=root?.querySelector('#scsTmScroll'),button=workspace?.querySelector('[data-layout-fullscreen]');
 if(!workspace||!scroll||!button)return;
 const dialog=document.createElement('dialog');dialog.className='scs-ko-chart-fullscreen';dialog.setAttribute('aria-label','Knockout chart full screen');
 if(typeof dialog.showModal!=='function')return;
 const restore={zoom,left:scroll.scrollLeft,top:scroll.scrollTop};
 workspace.before(dialog);dialog.append(workspace);
 try{dialog.showModal();}catch(error){dialog.before(workspace);dialog.remove();return;}
 embeddedChartDialog=dialog;embeddedChartRestore=restore;
 button.textContent='Exit Full Screen';button.setAttribute('aria-pressed','true');
 dialog.addEventListener('cancel',event=>{event.preventDefault();exitEmbeddedChartFullScreen();});
 dialog.addEventListener('close',()=>{if(embeddedChartDialog===dialog)exitEmbeddedChartFullScreen();});
 fit();embeddedChartRememberSize?.();button.focus({preventScroll:true});
}
function renderEmbeddedLayoutEditor(){
 if(!root||!layoutEditorContext)return;
 const wasFullScreen=!!embeddedChartDialog;
 if(wasFullScreen)exitEmbeddedChartFullScreen();
 readonly=!!layoutEditorContext.isLocked?.();
 root.innerHTML='<div class="scs-tm-workspace"><main class="scs-tm-main">'+diagram()+'</main></div><p id="scsTmSwapStatus" role="status"></p>';
 root.querySelector('.scs-tm-details')?.remove();
 root.querySelectorAll('[onclick]').forEach(node=>{const action=node.getAttribute('onclick');node.removeAttribute('onclick');const entry=action.match(/SCSTournament\.entryTap\((\d+)\)/),scale=action.match(/SCSTournament\.zoomBy\(([\d.]+)\)/);if(entry)node.onclick=()=>entryTap(Number(entry[1]));else if(scale)node.onclick=()=>zoomBy(Number(scale[1]));else if(action.includes('undoTeamSwap'))node.onclick=undoTeamSwap;else if(action.includes('.fit('))node.onclick=fit;});
 const fitButton=[...root.querySelectorAll('.scs-tm-zoom-bar button')].find(button=>button.onclick===fit);
 if(fitButton){const button=document.createElement('button');button.type='button';button.dataset.layoutFullscreen='';button.textContent='Full Screen';button.setAttribute('aria-pressed','false');button.onclick=toggleEmbeddedChartFullScreen;fitButton.after(button);}
 swapDecorate();if(layoutEditorContext.hideSwapStatus?.()){root.querySelector('#scsTmSwapStatus')?.remove();}else swapStatus(readonly?'This layout is locked.':'Tap a team to select it for swapping.');
 if(wasFullScreen)toggleEmbeddedChartFullScreen();
 requestAnimationFrame(()=>{if(root?.isConnected){finalizeBracketViewport(true);bindGestures();}});
}
window.SCSTournament.refreshSelectedKnockout=()=>{if(groupChildMode&&root&&!root.hidden)render();};
window.SCSTournament.changeAssistFormat=()=>ScsApi.events.changeAssistFormat({host:root,parent:koMain,eventId:koActiveId,state:draw,format:'knockout',onHome:()=>koShowHome()});
window.SCSTournament.confirmGroupKnockout=async()=>{
 if(!groupChildMode||readonly||draw?.live||groupConfirmBusy||!groupConfirmFn)return false;
 groupConfirmBusy=true;const button=root?.querySelector('[data-group-ko-confirm]'),status=root?.querySelector('[data-group-confirm-status]'),confirm=groupConfirmFn,caption=button?.textContent;
 if(button){button.disabled=true;button.textContent='Publishing…';}if(status)status.textContent='Saving this knockout to the server…';
 try{if(window.SCSTournamentEntry?.active?.()?.role!=='event'&&!await applyEventScoringRules())return false;if(saveFn)await saveFn(draw);return await confirm();}
 catch(error){if(status?.isConnected)status.textContent=error.message||'Could not confirm this knockout. Please retry.';return false;}
 finally{groupConfirmBusy=false;if(button?.isConnected){button.disabled=false;button.textContent=caption;}}
};
window.SCSTournament.openLayoutEditor=(host,state,options={})=>{
 layoutEditorContext=options;draw=JSON.parse(JSON.stringify(state));root=host;readonly=!!options.isLocked?.();assistStep=2;groupChildMode=false;byeSelection=null;selected=null;swapEntryId=null;swapUndo=null;swapRecentIds=[];zoom=1;panX=0;panY=0;bracketViewInitialized=false;bracketScrollState=null;ensure();
 saveFn=async updated=>{if(options.isLocked?.()||options.isBusy?.())throw Error('Layout editing is locked.');options.onChange?.(JSON.parse(JSON.stringify(updated)));};
 render();layoutEditorResizeObserver?.disconnect();let fittedWidth=host.clientWidth,fittedHeight=host.querySelector('#scsTmScroll')?.clientHeight;embeddedChartRememberSize=()=>{fittedWidth=host.clientWidth;fittedHeight=host.querySelector('#scsTmScroll')?.clientHeight;};layoutEditorResizeObserver=new ResizeObserver(()=>{if(root?.isConnected){const width=host.clientWidth,height=host.querySelector('#scsTmScroll')?.clientHeight;if(width===fittedWidth&&height===fittedHeight)return;fittedWidth=width;fittedHeight=height;bracketViewInitialized=false;requestAnimationFrame(()=>finalizeBracketViewport(true));}});layoutEditorResizeObserver.observe(host);
};
window.SCSTournament.disposePage=()=>{if(instanceDisposed)return;instanceDisposed=true;layoutEditorResizeObserver?.disconnect();if(embeddedChartDialog)exitEmbeddedChartFullScreen();layoutEditorContext=null;document.removeEventListener('click',instanceClickListener,true);assistHeaderObserver?.disconnect();clearTimeout(swapRecentTimer);root=null;};window.SCSTournament.keepParent=p=>{koMain=p;};window.SCSTournament.viewRoot=()=>root;window.SCSTournament.viewState=()=>koHome?koMain:draw;return window.SCSTournament;
};
window.SCSTournament=window.SCSCreateKnockoutTournament();
