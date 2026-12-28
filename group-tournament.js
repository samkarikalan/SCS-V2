window.SCSCreateGroupTournament=function(){
'use strict';
const KEY='scs_group_tournament_ui_v1';
let mixedContext=null,scoringRules=null,knockoutScoringRules=null,eventCourtNumbers=null,matrixSheetCleanup=null;
let groupViewToken=null,knockoutLayoutApproval=null;let layoutPreviewInstances=[];const layoutPreviewCache=new Map(),layoutStandardPositions=new Map();let layoutDraft=null,layoutConfirmBusy=false;
const GROUP_MAIN_KEY='scs_group_multi_event_v1';let groupMain=null,groupEventId=null,groupHome=false;let groupSwapSelection=null,lastGroupSwap=null,groupExpanded={},assistFromEvent=false;
const groupEventKey=id=>'scs_group_event_'+id;
function groupPageTitle(label){
 const root=el();if(!root)return;root.dataset.pageTitle=label;if(label==='Tournament'&&root._scsEventCourtPool)root._scsEventCourtPool.active=false;root.dataset.groupHome=String(groupHome);root.dataset.readOnly=String(viewOnly);
 const old=root.querySelector('.scs-group-fallback-header');if(old)old.remove();
 if(!document.getElementById('scsTournamentPersistentHeader'))root.insertAdjacentHTML('afterbegin','<header class="scs-group-fallback-header"><button type="button" aria-label="Open tournament menu" onclick="if(window.scsTournamentMenuToggle)scsTournamentMenuToggle(true)">☰</button><h2>'+escapeHTML(label)+'</h2></header>');
 if(!groupHome&&groupEventId)window.ScsApi?.eventIdentity?.apply(root,groupMain,groupEventId,title);else window.ScsApi?.eventIdentity?.clear(root);
 if(typeof window.scsRefreshTournamentHeader==='function')window.scsRefreshTournamentHeader();window.ScsApi?.eventIdentity?.refreshHeader();
}
function groupId(){return 'gr-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8)}
function groupMainSave(localOnly=false){
 if(!groupMain||viewOnly||mixedContext)return;groupMain._scsTournamentFormat='group';
 groupMain._scsMainTournament=true;
 groupMain._scsClientTournamentId=groupMain._scsClientTournamentId||groupMain.id||(groupMain.id=groupId());
 localStorage.setItem(GROUP_MAIN_KEY,JSON.stringify(groupMain));
 if(localOnly)return;
 if(window.SCSTournamentLocal?.isPublishedTournament?.(groupMain)&&window.SCSEventEditor&&!SCSEventEditor.proofFor(groupMain))return;
 if(typeof window.scsQueueTournamentCloudSave==='function')window.SCSTournamentStore.queue('group',groupMain);
}
function groupEnsureMain(){try{groupMain=JSON.parse(localStorage.getItem(GROUP_MAIN_KEY)||'null')}catch(_){groupMain=null}
 if(!groupMain){groupMain={title:'Group Stage + Knockout',events:[],activeEventId:null};try{const legacy=JSON.parse(localStorage.getItem(KEY)||'null');if(legacy&&(legacy.created||legacy.started||legacy.title)){const id=preparedId||groupId();groupMain.events.push({id,title:legacy.title||'Group Event'});groupMain.activeEventId=id;localStorage.setItem(groupEventKey(id),JSON.stringify(legacy))}}catch(_){}}
 if(!Array.isArray(groupMain.events))groupMain.events=[];groupEventId=groupMain.events.some(e=>e.id===groupMain.activeEventId)?groupMain.activeEventId:(groupMain.events[0]?.id||null);groupMain.activeEventId=groupEventId;groupMainSave(true)}
function groupHomeRender(){el()?.removeAttribute('data-completion-review-window');eventHomePage=false;matrixSheetCleanup?.();if(el())el().dataset.assistOnly='false';if(mixedContext){save();const home=mixedContext.onHome;window.SCSEventCourtPool?.dispose(el());el()?.remove();mixedContext=null;home();return}if(viewOnly)return false;groupHome=true;if(!groupMain.events.some(e=>e.id===groupEventId)){groupEventId=groupMain.events.some(e=>e.id===groupMain.activeEventId)?groupMain.activeEventId:groupMain.events[0]?.id;groupMain.activeEventId=groupEventId;}const root=el();if(!root)return;window.ScsApi?.tournamentAccess?.attach(root,viewOnly);const events=groupMain.events.map(e=>{let v={};try{v=JSON.parse(localStorage.getItem(e.format==='knockout'?'scs_knockout_event_'+e.id:groupEventKey(e.id))||'{}')}catch(_){}return {...e,teams:e.format==='knockout'?(v.entries||[]).length:Object.keys(v.assignments||{}).length,clubs:Object.values(v.assignments||{}).filter(a=>Array.isArray(a)&&a.some(Boolean)).map((_,i)=>'Team '+(i+1)),matches:(v.matches||[]).length,completed:e.format==='knockout'?Object.keys(v.results||{}).length:(v.matches||[]).filter(m=>m.status==='approved').length}});
 window.ScsApi.events.mountHome(root,{onSelectEvent:id=>{groupEventId=id;groupMain.activeEventId=id;},title:groupMain.title||'Group Stage + Knockout',courtDashboard:{id:groupMain._scsClientTournamentId||groupMain.id,aliases:[groupMain.id,groupMain._scsClientTournamentId],courtCount:groupMain.courtCount||groupMain.numCourts,format:'group',parentState:()=>groupMain,storeCourtCount:(n,remote)=>{groupMain.courtCount=n;if(remote)localStorage.setItem(GROUP_MAIN_KEY,JSON.stringify(groupMain));else groupMainSave();},returnHome:()=>open('edit'),openMatchCenter:async(id,stage)=>{const knockout=groupMain?.events.find(e=>e.id===id)?.format==='knockout';groupOpenEvent(id,'match');if(stage!=null){await groupKnockoutOpen(stage);SCSTournament.switchTournamentTab('match');}else if(knockout)SCSTournament.switchTournamentTab('match');},storeEventState:(e,s)=>localStorage.setItem(e.format==='knockout'?'scs_knockout_event_'+e.id:groupEventKey(e.id),JSON.stringify(s)),loadEventState:e=>JSON.parse(localStorage.getItem(e.format==='knockout'?'scs_knockout_event_'+e.id:groupEventKey(e.id))||'null')},events,activeEventId:groupEventId,viewOnly,navAttribute:'data-group-nav',ariaLabel:'Group Stage + Knockout sections'});
 const home=root.querySelector('.scs-team-event-home');if(home){const name=document.createElement('h1');name.className='scs-group-main-title';name.textContent=groupMain.title||'Group Stage + Knockout';home.prepend(name);home.insertAdjacentHTML('beforeend','<button type="button" class="scs-gt-primary" data-group-home-done>Done</button>');home.querySelector('[data-group-home-done]').onclick=close}
 groupPageTitle('Tournament');
 root.querySelector('[data-close]').onclick=close;root.querySelectorAll('[data-open-event]').forEach(b=>b.onclick=()=>groupEventStageHome(b.dataset.openEvent));const add=root.querySelector('[data-add-event]');if(add)add.onclick=groupAddEvent;root.querySelectorAll('[data-group-nav]').forEach(b=>b.onclick=()=>{const target=b.dataset.groupNav;if(target==='home')groupHomeRender();else if(groupEventId){groupEventStageHome(groupEventId,target);}else alert('Add an event first.')})}
function groupKnockoutReady(data){const ms=Array.isArray(data.matches)?data.matches:[];return !!data.started&&ms.length>0&&ms.every(m=>m.status==='approved')}
function overallQualification(cfg=config){return cfg?.qualificationMode==='overall';}
function qualifierPositionLabel(p){return Number(p.group)===-1?'Rank '+p.rank:groupLabel(p.group)+p.rank;}
function matchesQualifierPosition(team,p){return Number(p.group)===-1?Number(team.overallRank)===Number(p.rank):Number(team.group)===Number(p.group)&&Number(team.rank)===Number(p.rank);}
function qualificationCount(stage,cfg=config){return Number(stage?cfg.bottom:cfg.top)*(overallQualification(cfg)?1:Number(cfg.groups));}
function qualifierDescription(stage){const n=Number(stage?config.bottom:config.top);return overallQualification()?n+' teams · overall ranks '+(stage?Number(config.top)+1:1)+'–'+(stage?Number(config.top)+n:n):n+' qualifying teams per group';}
function qualifierPayload(data,stage){return {config:data.config,matches:data.matches,assignments:data.assignments,selectedPlayerDetails:data.selectedPlayerDetails,stage,_displayEventId:data._scsCloudTournamentId||cloudTournamentId||null};}
function groupKnockoutCandidates(data,stage){return SCSTournamentEngine.ensure('group-qualifiers',qualifierPayload(data,stage),refreshGroupComputedView)?.teams||[];}
// Reuse the existing standings service to compare tied qualifying positions.
// Group position stays primary; only tied positions use this result priority.
async function groupByePriorityTeams(data,teams){
 if(overallQualification(data.config)||!groupNeedsByeSeeding(teams)||!groupKnockoutReady(data))return teams;
 const count=Object.values(data.assignments||{}).filter(t=>Array.isArray(t)&&t.length===(data.playersPerEntry===1?1:2)&&t.every(Boolean)).length;
 const payload={...qualifierPayload(data,0),config:{...data.config,qualificationMode:'overall',knockouts:1,top:Math.min(64,count),bottom:0},stage:0};
 const result=SCSTournamentEngine.cached?.('group-qualifiers',payload)||await SCSTournamentEngine.run('group-qualifiers',payload),priority=new Map((result.standings||[]).map(t=>[t.id,Number(t.overallRank)]));
 if(teams.some(t=>!Number.isFinite(priority.get(t.id))))throw Error('Approved result rankings are unavailable for bye allocation. Refresh and retry.');
 return teams.map(t=>({...t,byePriority:priority.get(t.id)}));
}
// Cross paired groups, with their highest/lowest qualifiers in opposite halves.
function groupKnockoutCrossSeeds(teams){
 const groups=[...new Set(teams.map(t=>t.group))].sort((a,b)=>a-b);
 if(groups.length<2)return teams;
 const ranked=groups.map(g=>teams.filter(t=>t.group===g).sort((x,y)=>x.rank-y.rank)),n=ranked[0].length;
 // Preserve the existing BYE generator for uneven/non-power-of-two fields.
 if(ranked.some(group=>group.length!==n)||n<1||(n&(n-1))||(groups.length&(groups.length-1)))return teams;
 if(groups.length===2){
  if(n===1)return teams;
  const [a,b]=ranked,seeded=[];for(let i=0;i<n/2;i++)seeded.push(a[i],b[n-1-i],b[i],a[n-1-i]);return seeded;
 }
 if(n===1)return ranked.flat();
 const left=[],right=[];
 for(let g=0;g<ranked.length;g+=2){const a=ranked[g],b=ranked[g+1];for(let i=0;i<n/2;i++){left.push(a[i],b[n-1-i]);right.push(b[i],a[n-1-i]);}}
 // Four groups / two qualifiers: A1-B2, C1-D2 | B1-A2, D1-C2.
 return left.concat(right);
}
// Seed around the proven generator's actual BYE slots; never alter match IDs/links.
function groupNeedsByeSeeding(teams){const groups=[...new Set(teams.map(t=>t.group))],sizes=groups.map(g=>teams.filter(t=>t.group===g).length);return !!teams.length&&(sizes.some(n=>n!==sizes[0])||!!(groups.length&(groups.length-1))||!!(sizes[0]&(sizes[0]-1)));}
async function groupKnockoutByeSeeds(teams,draw,overall=false){
 const payload={teams:teams.map(t=>({group:t.group,rank:t.rank,overallRank:t.overallRank,byePriority:t.byePriority})),draw:groupSeedingTopology(draw),overall};
 const result=SCSTournamentEngine.cached?.('group-knockout-seeds',payload)||await SCSTournamentEngine.run('group-knockout-seeds',payload);
 const ordered=result.order?.map(i=>teams[i]);if(ordered?.length!==teams.length||ordered.some(t=>!t)||new Set(ordered).size!==teams.length)throw Error('Invalid knockout seed response.');return ordered;
}
function groupSeedingTopology(draw){return {entries:draw.entries.map(e=>({id:e.id,name:e.name})),matches:draw.matches.filter(m=>!m.third).map(m=>({id:m.id,a:m.a,b:m.b})),leftCount:draw.leftCount,leftByeIds:draw.leftByeIds||[],rightByeIds:draw.rightByeIds||[]};}
async function groupProvisionalLayout(stage,draw){
 const payload={...qualifierPayload({config,matches,assignments,selectedPlayerDetails:groupSelectedPlayerDetails},stage),draw:groupSeedingTopology(draw)};
 return SCSTournamentEngine.cached?.('group-knockout-preview',payload)||await SCSTournamentEngine.run('group-knockout-preview',payload);
}

let groupKnockoutOpening=false, knockoutReviewBusy=false;
function canStartReviewedKnockout(stage){const a=knockoutLayoutApproval;return !viewOnly&&!knockoutReviewBusy&&!layoutConfirmBusy&&groupKnockoutReady({started,matches})&&a?.signature===knockoutLayoutSignature()&&!!a.charts?.[stage]&&validLayoutPositions(a.layouts?.[stage],stage)&&!!window.SCSTournamentLocal?.confirmedGroupKnockoutLayout(cloudTournamentId,stage,a)&&!knockoutLayoutActivity(stage).locked&&!knockoutLayoutActivity(stage).assigned;}
function refreshKnockoutStartButtons(){el()?.querySelectorAll('[data-group-knockout-start]').forEach(b=>{const stage=Number(b.dataset.groupKnockoutStart);b.disabled=groupKnockoutOpening||!knockoutFormed(stage)||!canStartReviewedKnockout(stage)||(Number(config.knockouts)>1&&!knockoutFormationLocked(stage));b.style.opacity=b.disabled?'.45':'';});}
window.addEventListener('scs-tournament-sync-status',refreshKnockoutStartButtons);
async function groupKnockoutOpen(stage,section,startRequested=false,openModule=true,formOnly=false){
 if(groupKnockoutOpening)return false;
 if(startRequested&&window.SCSTournamentEntry?.forParent?.(groupMain)?.role!=='event')return false;
 if(startRequested&&!window.SCSTournamentLocal?.confirmedGroupKnockoutPublication(knockoutLayoutSaved(stage))){alert('Waiting for Tournament Manager to publish this knockout.');return false;}
 if(startRequested&&(!knockoutFormed(stage)||!canStartReviewedKnockout(stage))){alert("Confirm and synchronize the current bracket first in Knockout Assist.");return false;}
 if(startRequested&&Number(config.knockouts)>1&&!knockoutFormationLocked(stage)){alert('Lock this formation in Knockout Assist before starting.');return false;}
 groupKnockoutOpening=true;refreshKnockoutStartButtons();
 const host=el(),load=()=>groupKnockoutOpenData(stage,section,startRequested,openModule,formOnly);
 try{return await (window.ScsApi?.loading?ScsApi.loading.run(host,load):load());}
 catch(error){if(formOnly)throw error;const overlay=document.getElementById('scsTournamentOverlay');if(overlay?._scsGroupReviewParent===host){overlay.hidden=true;overlay._scsGroupReviewParent=null;if(host)host.hidden=false;}console.error('Group knockout review failed',error);alert(error.message||'Could not open Knockout. Please retry.');return false;}
 finally{groupKnockoutOpening=false;refreshKnockoutStartButtons();}
}
async function openFormedKnockout(saved,key,id,stage,section,host,stillCurrent){
 if(!window.SCSTournament?.open)throw Error('Knockout module is unavailable.');
 if(!document.getElementById('scsTournamentOverlay')){const node=document.createElement('div');node.id='scsTournamentOverlay';node.className='scs-tm-overlay';document.body.append(node);}
 // A formed bracket has already completed fixture assignment. Older snapshots
 // may retain livePage without the finalization flag; do not reopen creation Assist.
 saved.assistFinalized=true;saved.assistAssignmentsConfirmed=true;saved.knockoutFixturesGenerated=true;saved.livePage=true;
 saved._scsGroupEventId=id;saved._scsGroupKnockoutStage=stage;
  const overlay=document.getElementById('scsTournamentOverlay');
  // The group page and knockout overlay are separate hosts. Keep the parent
  // available for Back, but do not leave it covering the knockout chart.
  window.SCSTournament.keepParent?.(groupMain);
  window.SCSTournament.open(saved,!saved.live,async function(updated){
   localStorage.setItem(key,JSON.stringify(updated));
   const confirmedId=await SCSTournamentStore.save('knockout',updated);
   if(!confirmedId)throw Error('Knockout changes could not be queued.');
   localStorage.setItem(key,JSON.stringify(updated));return updated;
  });
  // Finish asynchronous court restoration before exposing interactive navigation.
  // Closing/reopening a visible half-open module used to race the next KO selection.
  overlay.hidden=true;
  if(saved.live&&typeof window.SCSTournament.resumeGroupCourtSession==='function')await window.SCSTournament.resumeGroupCourtSession();
  if(!stillCurrent())return false;
  overlay._scsGroupReviewParent=host;
  if(host&&host!==overlay&&!host.contains(overlay))host.hidden=true;
  overlay.hidden=false;
  window.SCSTournament.refreshSelectedKnockout?.();
  window.SCSTournament.switchTournamentTab(!saved.live?'main':section||'flowchart',!saved.live);
  return true;
}
async function groupKnockoutOpenData(stage,section,startRequested=false,openModule=true,formOnly=false){if(viewOnly){const saved=JSON.parse(localStorage.getItem('scs_group_knockout_'+groupEventId+'_'+stage)||'null');if(saved&&window.SCSTournament)SCSTournament.open(saved,true);else alert('No published knockout bracket is available.');return}
 const navigation=ScsApi.events.navigationVersion?.(),id=groupEventId,host=el(),stillCurrent=()=>navigation===ScsApi.events.navigationVersion?.()&&groupEventId===id&&el()===host&&!host?.hidden;
 // Opening an already formed KO is local navigation, not a new qualification,
 // server save or start. Keep network verification on Confirm/Continue instead.
 const existing=knockoutLayoutSaved(stage);
 if(openModule&&!startRequested&&!formOnly&&existing&&!knockoutLayoutActivity(stage).locked&&(!existing.live||!window.SCSTournamentLocal?.isPublishedEvent(existing))&&!existing.groupKnockoutResetPending&&existing.entries?.length&&existing.matches?.length){
  // A failed older Start/Publish can leave live=true on an unpublished local
  // draft. With no played matches, it must still enter local setup.
  if(!window.SCSTournamentLocal?.isPublishedEvent(existing))existing.live=false;
  return await openFormedKnockout(existing,'scs_group_knockout_'+id+'_'+stage,id,stage,section,host,stillCurrent);
 }

 if(window.SCSTournamentLocal&&groupMain?._scsCloudTournamentId){try{await SCSTournamentLocal.pullShared({id:groupMain._scsCloudTournamentId});}catch(error){alert(error.message||'Could not refresh tournament from server.');return false;}if(!stillCurrent())return false;}
 const snapshot=JSON.parse(localStorage.getItem(groupEventKey(id))||'{}');let data=snapshot;
 // Setup snapshots do not own approval status. Resolve the same normalized results
 // used by Event/Draw before checking completion or selecting qualified teams.
 if(await window.SCSLiveMatches?.enabled?.()){
  const live=await SCSLiveMatches.refresh(true);if(!stillCurrent())return false;
  data=SCSLiveMatches.overlay('tournaments',{id:snapshot._scsCloudTournamentId||cloudTournamentId,format:'group',state:snapshot},live||SCSLiveMatches.values()).state;
 }
 if(!groupKnockoutReady(data)){const message='Complete and approve every group match first.';if(formOnly)throw Error(message);alert(message);return false;}

 if(data.config?.knockoutOptionsRevision&&data.knockoutLayoutApproval?.signature!==knockoutLayoutSignature()&&!knockoutLayoutActivity(stage).locked){openKnockoutChart(stage);return false;}
 const key='scs_group_knockout_'+id+'_'+stage;
 let saved=JSON.parse(localStorage.getItem(key)||'null'),previousDraw=null;
 if(saved?.groupKnockoutResetPending){previousDraw=saved;saved=null;}
 const registered=!!(saved&&window.SCSTournamentLocal?.isPublishedEvent(saved));
 const published=registered&&!!(saved.live||knockoutLayoutActivity(stage).locked);
 // Official match activity proves this knockout already started, even if an older
 // setup snapshot lost its live flag. Resume it instead of blocking Start again.
 if(published)saved.live=true;
 if(!saved&&!startRequested&&!formOnly){openKnockoutChart(stage);return false;}
 if((formOnly||!published&&startRequested)&&(!data.knockoutLayoutApproval?.charts?.[stage]||data.knockoutLayoutApproval.signature!==knockoutLayoutSignature()||!window.SCSTournamentLocal?.confirmedGroupKnockoutLayout(data._scsCloudTournamentId,stage,data.knockoutLayoutApproval))){alert('Review and confirm the knockout layout first.');openKnockoutChart(stage);return false;}
 if(!published&&saved&&knockoutLayoutActivity(stage).locked){throw Error('Existing match activity requires server verification before starting.');}
 if(saved&&data.config?.knockoutOptionsRevision&&saved.groupKnockoutOptionsRevision!==data.config.knockoutOptionsRevision){const activity=knockoutLayoutActivity(stage);if(activity.locked||activity.assigned){alert('The knockout has active matches. Its options cannot be replaced.');return false;}previousDraw=saved;saved=null;}
 if(!saved){
  if(!await refreshWorkerGroupStandings(false)){alert('Connect to load official standings before qualifying teams.');return}
  if(!stillCurrent())return false;let teams;try{teams=(await SCSTournamentEngine.run('group-qualifiers',qualifierPayload(data,stage))).teams;if(!Array.isArray(teams))throw Error('The tournament service did not return qualified teams. Refresh and retry.');teams=await groupByePriorityTeams(data,teams);}catch(error){alert(error.message);return}
  if(!stillCurrent())return false;if(teams.length<4||teams.length>64){alert('Knockout bracket requires 4 to 64 qualified teams.');return}
  if(!window.SCSTournament||typeof SCSTournament.generateCustomTwoSidedFromWorker!=='function'){alert('Knockout module is unavailable.');return}
  if(!overallQualification(data.config))teams=groupKnockoutCrossSeeds(teams);
  if(data.knockoutLayoutApproval?.signature===knockoutLayoutSignature()&&data.knockoutLayoutApproval.layouts?.[stage]){const positions=data.knockoutLayoutApproval.layouts[stage];if(!validLayoutPositions(positions,stage)){alert('Review and confirm the knockout layout again.');return false;}teams=positions.map(p=>teams.find(t=>matchesQualifierPosition(t,p)));if(teams.some(t=>!t)){alert('Qualified positions do not match the confirmed layout.');return false;}}
  const left=Math.ceil(teams.length/2),names=teams.map(t=>t.players.join(' / '));
  try{const template=data.knockoutLayoutApproval?.charts?.[stage]||layoutPreviewCache.get(knockoutLayoutSignature()+'|'+stage);if(template&&template.entries?.length===teams.length){saved=JSON.parse(JSON.stringify(template));saved.title=(data.title||'Event')+(Number(data.config?.knockouts)===2?(stage===0?' — Top Knockout':' — Bottom Knockout'):' — Knockout');saved.entries.forEach((e,i)=>e.name=names[i]);}else saved=await SCSTournament.generateCustomTwoSidedFromWorker(teams.length,left,null,null,(data.title||'Event')+(Number(data.config?.knockouts)===2?(stage===0?' — Top Knockout':' — Bottom Knockout'):' — Knockout'),names)}catch(error){alert(error.message||'Could not generate the knockout bracket.');return}
  if(!stillCurrent())return false;if((overallQualification(data.config)||groupNeedsByeSeeding(teams))&&!(data.knockoutLayoutApproval?.signature===knockoutLayoutSignature()&&data.knockoutLayoutApproval.layouts?.[stage])){teams=await groupKnockoutByeSeeds(teams,saved,overallQualification(data.config));saved.entries.forEach((e,i)=>e.name=teams[i].players.join(' / '));}saved.entries.forEach((e,i)=>{e.playerDetails=teams[i].details;e.groupSource=teams[i].id;e.groupRank=teams[i].rank;e.overallRank=teams[i].overallRank;e.byePriority=teams[i].byePriority;e.qualificationFlag=qualifierPositionLabel({group:overallQualification(data.config)?-1:teams[i].group,rank:overallQualification(data.config)?teams[i].overallRank:teams[i].rank})});
  if(previousDraw)for(const [key,value] of Object.entries(previousDraw))if(key.startsWith('_scs'))saved[key]=value;
  saved.groupKnockoutOptionsRevision=data.config?.knockoutOptionsRevision||'';
  saved.groupSeedingVersion=overallQualification(data.config)?'overall-rank-byes-v2':'cross-rank-result-byes-v2';saved.groupLayoutRevision=data.knockoutLayoutApproval?.confirmedAt||'';
  saved.selectedPlayerDetails=teams.flatMap(t=>t.details);saved.scoringRules=JSON.parse(JSON.stringify(data.knockoutScoringRules||groupKnockoutRules()));
  saved.playersPerEntry=data.playersPerEntry===1?1:2;saved._scsGroupEventId=id;saved._scsGroupKnockoutStage=stage;saved._scsClientTournamentId=saved._scsClientTournamentId||'group-stage-'+id+'-'+stage;saved._scsGroupEventTitle=data.title;saved._scsGroupKnockoutCount=Number(data.config.knockouts)||1;saved._scsParentTournamentId=groupMain?._scsClientTournamentId||groupMain?.id;saved._scsParentCourtCount=groupMain?.courtCount;saved._scsCourtPoolEventId=id;
  saved.assistAssignmentsConfirmed=true;saved.knockoutFixturesGenerated=true;saved.assistFinalized=true;
  // Group qualifiers have already completed team assignment and bracket creation.
  // Enter the proven Knockout pre-start assistant, not the unstarted court cards.
  saved.livePage=true;saved.live=published;saved.numCourts=Math.max(1,Number(saved.numCourts)||2);
 }
 if(data.knockoutLayoutApproval?.signature===knockoutLayoutSignature()&&data.knockoutLayoutApproval.layouts?.[stage]&&saved.groupLayoutRevision!==data.knockoutLayoutApproval.confirmedAt){const activity=knockoutLayoutActivity(stage);if(!knockoutChartProtected(stage)){const positions=data.knockoutLayoutApproval.layouts[stage],old=saved.entries.slice();if(!validLayoutPositions(positions,stage))throw Error('Invalid confirmed knockout positions.');const ordered=positions.map(p=>old.find(e=>Number(p.group)===-1?Number(e.overallRank)===Number(p.rank):Number(String(e.groupSource).split(':')[0])===Number(p.group)&&Number(e.groupRank)===Number(p.rank)));if(ordered.some(e=>!e)){alert('Could not apply the confirmed layout to this bracket.');return false;}saved.entries=old.map((e,i)=>({...ordered[i],id:e.id}));saved.groupLayoutRevision=data.knockoutLayoutApproval.confirmedAt;const updatedId=await SCSTournamentStore.save('knockout',saved);if(!updatedId)throw Error('Could not queue revised knockout pairings.');localStorage.setItem(key,JSON.stringify(saved));}}
 saved._scsGroupEventTitle=data.title;saved._scsGroupKnockoutCount=Number(data.config.knockouts)||1;
 saved=window.SCSEventCourtPool?.reconcile(saved,groupMain,id)||saved;
 // Upgrade V413/V414 saved group brackets without overwriting match progress.
 if(saved&&!saved.live&&!saved.livePage){saved.livePage=true;saved.assistFinalized=true;saved.assistAssignmentsConfirmed=true;saved.knockoutFixturesGenerated=true;localStorage.setItem(key,JSON.stringify(saved));}
 if(!window.SCSTournament||typeof window.SCSTournament.open!=='function'){alert('Knockout module is unavailable.');return}
 if(openModule&&!formOnly&&!document.getElementById('scsTournamentOverlay')){const node=document.createElement('div');node.id='scsTournamentOverlay';node.className='scs-tm-overlay';document.body.append(node);}
 try{
  saved._scsClientTournamentId=saved._scsClientTournamentId||'group-stage-'+id+'-'+stage;
  if(formOnly){if(!saved.entries?.length||!saved.matches?.length)throw Error('Knockout matches have not been generated.');saved.knockoutFixturesGenerated=true;saved.groupKnockoutResetPending=false;}
  if(startRequested&&(!stillCurrent()||window.SCSTournamentEntry?.forParent?.(groupMain)?.role!=='event'||!SCSTournamentLocal.confirmedGroupKnockoutPublication(saved)))throw Error('Refresh the published knockout before starting.');
  if(startRequested&&!published&&!formOnly){saved.live=true;saved.livePage=true;saved.assistFinalized=true;}
  const cloudId=await SCSTournamentLocal.saveTournament('knockout',saved);
  if(startRequested&&!published&&!formOnly)await SCSTournamentLocal.confirmRecord('tournaments',cloudId);
  if(!cloudId)throw Error('Could not save knockout identity.');
  if(formOnly)await SCSTournamentLocal.settled();
  saved._scsCloudTournamentId=cloudId;
  if(formOnly){
   // saveTournament commits the scoped record and its legacy mirror together.
   // Read the committed mirror, rather than overwriting it with a stale editor snapshot.
   const stored=JSON.parse(localStorage.getItem(key)||'null');
   if(!stored||!stored.entries?.length||!stored.matches?.length||!stored.knockoutFixturesGenerated||stored.groupKnockoutResetPending||String(stored._scsCloudTournamentId)!==String(cloudId))throw Error('Knockout formation was not retained. Please retry.');
   if(stored.groupLayoutRevision!==saved.groupLayoutRevision)throw Error('The saved knockout formation is out of date. Please retry.');
   return true;
  }
  localStorage.setItem(key,JSON.stringify(saved));
  if(!openModule)return true;
  if(!stillCurrent())return false;
  return await openFormedKnockout(saved,key,id,stage,section,host,stillCurrent);
 }
 catch(error){if(formOnly)throw error;const overlay=document.getElementById('scsTournamentOverlay');if(overlay?._scsGroupReviewParent===host){overlay._scsGroupReviewParent=null;overlay.hidden=true;if(host)host.hidden=false;}console.error('Group knockout launch failed',error);alert('Could not open Knockout. '+(error&&error.message||'Please retry.'));return false;}
}
function groupKnockoutPreview(stage){
 const data={config,assignments,selectedPlayerDetails:groupSelectedPlayerDetails,matches,started};
 const complete=groupKnockoutReady(data),candidates=complete?groupKnockoutCandidates(data,stage):[];
 const label=Number(config.knockouts)===2?(stage===0?'KO 1':'KO 2'):'Knockout';
 if(overallQualification()){
  const ranked=complete?SCSTournamentEngine.ensure('group-qualifiers',qualifierPayload(data,stage),refreshGroupComputedView)?.standings||[]:[];
  return '<div class="scs-gt-matrix-knockout-empty"><h4>'+label+'</h4><p>'+escapeHTML(qualifierDescription(stage))+'</p>'+(complete?'<h4>Qualified teams</h4>'+candidates.map(t=>'<p><strong>Rank '+t.overallRank+'</strong> · '+escapeHTML(t.players.join(' / '))+'</p>').join('')+'<button type="button" class="scs-gt-primary" data-group-knockout-continue="'+stage+'">'+(localStorage.getItem('scs_group_knockout_'+groupEventId+'_'+stage)?'Continue Knockout':'Generate Knockout')+'</button>'+(stage===0?'<details><summary>Overall rankings · '+ranked.length+' teams</summary>'+ranked.map(t=>'<p><strong>'+t.overallRank+'.</strong> '+escapeHTML(t.players.join(' / '))+' · W '+t.w+' · SD '+(t.gw-t.gl)+' · PD '+(t.pf-t.pa)+'</p>').join('')+'</details>':''):'<p>Complete and approve all group matches to calculate overall rankings.</p>')+'</div>';
 }

 return '<div class="scs-gt-matrix-knockout-empty"><h4>'+label+'</h4><p>'+(stage===0?config.top:config.bottom)+' qualifying teams per group</p>'+
 (complete?'<p>Qualified teams from approved group rankings:</p>'+Array.from({length:config.groups},(_,g)=>'<div class="scs-gt-qualified-group"><strong>Group '+groupLabel(g)+'</strong>'+candidates.filter(t=>t.group===g).map(t=>'<p>'+t.rank+'. '+escapeHTML(t.players.join(' / '))+'</p>').join('')+'</div>').join('')+'<button type="button" class="scs-gt-primary scs-gt-knockout-launch" data-group-knockout-continue="'+stage+'">'+(localStorage.getItem('scs_group_knockout_'+groupEventId+'_'+stage)?'Continue Knockout':'Generate Knockout')+'</button>':'<p>Knockout becomes available after all group matches are completed and approved.</p>')+'</div>';
}
async function groupEventStageHome(id,section){eventHomePage=true;const event=groupMain?.events.find(e=>e.id===id),state=JSON.parse(localStorage.getItem(groupEventKey(id))||'null');if(event?.format==='knockout')return groupOpenEvent(id,section||(JSON.parse(localStorage.getItem('scs_knockout_event_'+id)||'null')?.live?'tournament':'event'));setStageScope('group',id);eventWorkspaceSelection.set(String(id),'group');await groupOpenEvent(id,'event');}
async function groupOpenEvent(id,section){if(groupEventId!==id){eventAssignmentStage='group';eventAssignmentSessions=[];}if(viewOnly)return false;if(groupMain?.events.find(e=>e.id===id)?.format==='knockout'){groupOpenKnockoutEvent(id);return}if(!groupMain.events.some(e=>e.id===id))return;const navigation=ScsApi.events.navigationVersion?.(),targetEvent=groupMain.events.find(e=>e.id===id);try{const master=await window.SCSTournamentLocal?.ensureEvent(groupMain,{...targetEvent,format:targetEvent.format||'group'});if(navigation!==ScsApi.events.navigationVersion?.()||el()?.hidden)return false;if(master){if(window.scsCacheDownloadedTournament)scsCacheDownloadedTournament(groupEventKey(id),master);else localStorage.setItem(groupEventKey(id),JSON.stringify(master));}}catch(error){window.ScsApi?.events?.swipeViews?.failed?.(el());alert(error.message);return false;}groupEventId=id;groupMain.activeEventId=id;groupMainSave(true);groupHome=false;window.ScsApi.events.leaveHome(el());applyState(JSON.parse(localStorage.getItem(groupEventKey(id))||'null')||{title:groupMain.events.find(e=>e.id===id).title,playersPerEntry:targetEvent.playersPerEntry});assistStep=0;eventPanel='setup';resultsPage='group';resultsGroup=0;resultsExpanded={};tab=section==='event'?'event':section==='clubs'?'players':section==='match'?'match':'main';render()}
function groupOpenKnockoutEvent(id){
 const event=groupMain.events.find(e=>e.id===id);if(!event||viewOnly)return;groupEventId=id;groupMain.activeEventId=id;groupMainSave(true);
 let state=null;try{state=JSON.parse(localStorage.getItem('scs_knockout_event_'+id)||'null')}catch(_){}
 el()?.remove();SCSTournament.openParentEvent(groupMain,event,state,parent=>{groupMain=parent;groupMainSave(true)},()=>{groupEnsureMain();if(!el()){const root=document.createElement('div');root.id='scsGroupTournament';root.className='scs-gt-overlay';document.body.appendChild(root)}groupHomeRender()});
}
function groupAddEvent(){if(viewOnly)return false;window.ScsApi.events.requestEvent({parentTitle:groupMain.title,parentState:groupMain,chooseFormat:true,onCreate:(title,format,preparedId,playersPerEntry=2)=>{if(groupMain.events.some(e=>e.title.toLowerCase()===title.toLowerCase())){alert('Event already exists.');return}const id=preparedId||groupId();groupMain.events.push({id,title,playersPerEntry,format:format||'group'});groupMain.activeEventId=id;groupMainSave(true);if(format==='knockout'){groupHomeRender();return}localStorage.setItem(groupEventKey(id),JSON.stringify({title,playersPerEntry,created:false,assistMode:true,config:{groups:0,per:0,knockouts:1,top:2,bottom:1},pool:[],teamDrafts:[],assignments:{},matches:[],started:false}));groupHomeRender();}})}

 let groupSelectedPlayerDetails=[];
 let playersPerEntry=2;const entrySlots=()=>Array.from({length:playersPerEntry},(_,i)=>i+1);
 let cloudTournamentId='',clientTournamentId='',title='',config={groups:4,per:4,knockouts:1,top:2,bottom:1},created=false,assistStep=0,assistPatternReady=false,assistMode=true,tab='main',tournamentView='all',matrixSection='group-0',resultsPage='group',resultsGroup=0,resultsExpanded={},matchesSection='group-0',matchesStatus='all',pool=[],teamDrafts=[],assignments={},started=false,matches=[],courtCount=0,assignmentSerial=0,matchTab='waiting',assigningMatch=null,viewOnly=false;
function rootRuleEditing(){return !!document.activeElement?.closest?.('[data-group-rules],[data-knockout-rules]');}
function refreshGroupComputedView(){
 if(!el()||el().hidden)return;
 const form=el().querySelector('[data-group-rules]');
 if(tab==='event'&&form){if(rootRuleEditing()||groupStageRuleIssues().length)return;return ScsApi.events.keepEditorPosition(el(),'[data-group-rule-count]',()=>render(true));}
 render(true);
}
 let workerGroupStandings=Object.create(null);
 async function refreshWorkerGroupStandings(renderAfter){
  if(!started||!window.SCSTournamentEngine)return false;
  try{
   const next=Object.create(null);
   for(let g=0;g<Number(config.groups||0);g++)next[g]=(await SCSTournamentEngine.run('group-standings',{config,matches,group:g,_displayEventId:cloudTournamentId||null})).standings;
   workerGroupStandings=next;if(renderAfter)render();return true;
  }catch(error){console.warn('Worker group standings unavailable:',error&&error.message||error);return false}
 }
let instanceDisposed=false,instanceRoot=null;const el=()=>{if(instanceDisposed)return null;if(instanceRoot&&(instanceRoot.isConnected||instanceRoot._scsPageCached))return instanceRoot;return instanceRoot=document.getElementById('scsGroupTournament');};
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function cleanTeamDrafts(teams){return (Array.isArray(teams)?teams:[]).filter(team=>Array.isArray(team)&&team.some(name=>String(name||'').trim())).map(team=>team.map(name=>String(name||'').trim()))}
 function load(){try{let v=JSON.parse(localStorage.getItem(groupEventId?groupEventKey(groupEventId):KEY));if(v){groupUserApprovals=v.groupUserApprovals||{};groupViewToken=v._scsViewToken||null;knockoutLayoutApproval=v.knockoutLayoutApproval||null;window.SCSTournamentLocal?.activateView?.(v._scsCloudTournamentId,groupViewToken);eventCourtNumbers=Array.isArray(v.courtNumbers)?v.courtNumbers:null;cloudTournamentId=v._scsCloudTournamentId||'';clientTournamentId=v._scsClientTournamentId||'';playersPerEntry=v.playersPerEntry===1?1:2;title=String(v.title||'Group Stage + Knockout');scoringRules=v.scoringRules||null;knockoutScoringRules=v.knockoutScoringRules||null;config=v.config||config;created=!!v.created;assistMode=!v.started&&(typeof v.assistMode==='boolean'?v.assistMode:!created);assistPatternReady=!!v.assistPatternReady;pool=Array.isArray(v.pool)?v.pool:[];groupSelectedPlayerDetails=Array.isArray(v.selectedPlayerDetails)?v.selectedPlayerDetails:[];assignments=v.assignments||{};teamDrafts=Array.isArray(v.teamDrafts)?cleanTeamDrafts(v.teamDrafts):Object.keys(assignments).sort().map(k=>assignments[k]).filter(x=>Array.isArray(x)&&x.length===playersPerEntry);started=!!v.started;matches=Array.isArray(v.matches)?v.matches:[];courtCount=Number.isInteger(Number(v.courtCount))?Number(v.courtCount):0;assignmentSerial=Number(v.assignmentSerial)||0}}catch(e){}}
 function save(strict=false){try{if(viewOnly)return;const state={_scsViewToken:groupViewToken,_scsCloudTournamentId:cloudTournamentId,_scsClientTournamentId:clientTournamentId,_scsParentTournamentId:groupMain?groupMain._scsClientTournamentId||groupMain.id:null,_scsParentTournamentTitle:groupMain?groupMain.title:null,_scsParentFormat:groupMain?._scsTournamentFormat||(mixedContext?'knockout':'group'),_scsEventFormat:'group',_scsGroupEventId:groupEventId,_scsMainTournament:false,title,playersPerEntry,courtNumbers:eventCourtNumbers,scoringRules,knockoutScoringRules,config,knockoutLayoutApproval,groupUserApprovals,created,assistMode:started?false:assistMode,assistPatternReady,pool,selectedPlayerDetails:groupSelectedPlayerDetails,teamDrafts,assignments,started,matches,courtCount,assignmentSerial};if(typeof window.scsEnsureTournamentClientId==='function')clientTournamentId=state._scsClientTournamentId=window.scsEnsureTournamentClientId(state);localStorage.setItem(groupEventId?groupEventKey(groupEventId):KEY,JSON.stringify(state));if(mixedContext){state._scsEventFormat='group';mixedContext.onSave(state);}if(typeof window.scsQueueTournamentCloudSave==='function')window.SCSTournamentStore.queue('group',state);return state}catch(e){if(strict)throw e;}}
let groupSaveBusy=false;
async function saveGroupTournamentNow(){
 if(viewOnly||groupSaveBusy||groupHome)return false;
 const indicator=el()?.querySelector('[data-group-save-status]');
 const button=el()?.querySelector('[data-group-save-now]');
 const eventId=groupEventId,clientId=clientTournamentId,localKey=eventId?groupEventKey(eventId):KEY,context=mixedContext;
 groupSaveBusy=true;if(button)button.disabled=true;
 if(indicator)indicator.textContent=(typeof t === 'function' ? t('scsSaving') : "Saving…");
 try{
  save();
  const snapshot=JSON.parse(localStorage.getItem(localKey)||'null');
  if(!snapshot||typeof window.dbSaveTournamentState!=='function')throw Error('Server save unavailable; local copy retained.');
  const id=await window.SCSTournamentStore.save('group',snapshot);
  if(!id)throw Error('Server did not confirm save; local copy retained.');
  if(groupEventId===eventId&&clientTournamentId===snapshot._scsClientTournamentId)cloudTournamentId=id;
  const current=JSON.parse(localStorage.getItem(localKey)||'null');
  if(current&&current._scsClientTournamentId===snapshot._scsClientTournamentId){current._scsCloudTournamentId=id;localStorage.setItem(localKey,JSON.stringify(current));if(context&&mixedContext===context&&groupEventId===eventId)context.onSave(current);}
  if(indicator)indicator.textContent=window.SCSTournamentLocal?SCSTournamentLocal.describe():'✓ Saved to server';return true;
 }catch(e){if(indicator)indicator.textContent='⚠ '+(e.message||'Server save failed; local copy retained.');return false;}
 finally{groupSaveBusy=false;if(button)button.disabled=false;}
}
async function syncGroupTournamentNow(){
 if(groupHome)throw Error('Open an event first.');
 if(!cloudTournamentId||typeof window.dbLoadTournamentById!=='function')throw Error('Save this event to the server before syncing.');
 const eventId=groupEventId,ref=cloudTournamentId;
 const row=await window.dbLoadTournamentById(ref);if(groupEventId!==eventId||cloudTournamentId!==ref)throw Error('The event changed while syncing. Open the intended event and retry Sync.');if(!row||!row.state)throw Error('Event was not found on the server.');
 const step=assistStep;applyState(JSON.parse(JSON.stringify(Object.assign({},row.state,{_scsCloudTournamentId:row.id||cloudTournamentId}))));assistStep=step;
 if(!viewOnly)localStorage.setItem(groupEventId?groupEventKey(groupEventId):KEY,JSON.stringify(Object.assign({},row.state,{_scsCloudTournamentId:row.id||cloudTournamentId})));
 render();return true;
}
function applyState(v){if(!v)return;groupUserApprovals=v.groupUserApprovals||{};groupViewToken=v._scsViewToken||null;knockoutLayoutApproval=v.knockoutLayoutApproval||null;window.SCSTournamentLocal?.activateView?.(v._scsCloudTournamentId,groupViewToken);v=window.SCSEventCourtPool?.reconcile(v,groupMain,groupEventId)||v;eventCourtNumbers=Array.isArray(v.courtNumbers)?v.courtNumbers:null;groupSwapSelection=null;lastGroupSwap=null;groupExpanded={};cloudTournamentId=v._scsCloudTournamentId||'';clientTournamentId=v._scsClientTournamentId||'';playersPerEntry=v.playersPerEntry===1?1:2;title=String(v.title||'Group Stage + Knockout');scoringRules=v.scoringRules||null;knockoutScoringRules=v.knockoutScoringRules||null;config=v.config||config;created=!!v.created;assistMode=!v.started&&(typeof v.assistMode==='boolean'?v.assistMode:!created);assistPatternReady=!!v.assistPatternReady;pool=Array.isArray(v.pool)?v.pool:[];groupSelectedPlayerDetails=Array.isArray(v.selectedPlayerDetails)?v.selectedPlayerDetails:[];assignments=v.assignments||{};teamDrafts=Array.isArray(v.teamDrafts)?cleanTeamDrafts(v.teamDrafts):Object.keys(assignments).sort().map(k=>assignments[k]).filter(x=>Array.isArray(x)&&x.length===playersPerEntry);started=!!v.started;matches=Array.isArray(v.matches)?v.matches:[];courtCount=Number.isInteger(Number(v.courtCount))?Number(v.courtCount):0;assignmentSerial=Number(v.assignmentSerial)||0}
function open(mode,viewState){
 const existing=el();if(existing)existing.hidden=false;
 mixedContext=null;
 resultsPage='group';resultsGroup=0;resultsExpanded={};
 viewOnly=mode==='view';if(viewOnly){groupMain=null;groupEventId=null;groupHome=false;assistMode=false}if(!viewOnly){if(mode==='new'){window.ScsApi.events.requestCreate({format:'group',onCreate:(name,prepared)=>{groupMain=prepared;groupMainSave();if(!el()){let d=document.createElement('div');d.id='scsGroupTournament';d.className='scs-gt-overlay';document.body.appendChild(d)}groupHomeRender()},onCancel:()=>{if(typeof window.scsReturnToTournamentParent==='function')window.scsReturnToTournamentParent()}});return}groupEnsureMain();if(mode!=='new'){if(!el()){let d=document.createElement('div');d.id='scsGroupTournament';d.className='scs-gt-overlay';document.body.appendChild(d)}groupHomeRender();return;}if(!el()){let d=document.createElement('div');d.id='scsGroupTournament';d.className='scs-gt-overlay';document.body.appendChild(d)}groupAddEvent();return;}if(viewOnly)applyState(JSON.parse(JSON.stringify(viewState||{})));else load();assistStep=0;
 // Creation must enter Assist, never the legacy organizer page.
 // Continue retains an existing started tournament's organizer interface.
 if(mode==='new'){
  if(started||created){
   if(!confirm('Start a new Group Stage + Knockout? Your existing saved tournament will be replaced.'))return;
    knockoutLayoutApproval=null;title='';config={groups:4,per:4,knockouts:1,top:2,bottom:1};pool=[];teamDrafts=[];assignments={};matches=[];
   started=false;created=false;assistPatternReady=false;assignmentSerial=0;
  }
  cloudTournamentId='';clientTournamentId='';
  if(typeof window.scsResetTournamentCloudIdentity==='function')window.scsResetTournamentCloudIdentity('group');
  assistMode=true;save();
 }else if(!started){
  // Saved-but-unstarted tournaments return to the Assist index.
  assistMode=true;save();
 }
 if(!el()){let d=document.createElement('div');d.id='scsGroupTournament';d.className='scs-gt-overlay';document.body.appendChild(d)}
 render();
}
function close(){matrixSheetCleanup?.();if(mixedContext&&window.SCSTournamentEntry?.forParent?.(groupMain)?.destination==='overview'){save();mixedContext.onHome();return;}const host=el(),back=host?.querySelector('[data-event-return-home]');if(host?._scsSwipeContext&&host._scsPageKey!=='organizer'&&back){save();back.click();return;}if(mixedContext){groupHomeRender();return}el()?.remove();if(typeof window.scsRefreshTournamentHeader==='function')window.scsRefreshTournamentHeader();if(window.scsTournamentReturnPage&&typeof window.scsReturnToTournamentParent==='function')window.scsReturnToTournamentParent()}
function updateCompletedScore(id,score,winner){
 const m=matches.find(v=>String(v.id)===String(id));
 if(!m||viewOnly||!m.score||!score?.finished)return false;
 m.score=score;m.winner=winner;save();render();return true;
}
function card(title,body){return '<section class="scs-gt-card"><h3>'+title+'</h3>'+body+'</section>'}
function groupSizes(){return Array.from({length:Number(config.groups)||0},(_,g)=>Number(config.groupSizes?.[g]??config.per)||0);}
function groupSlotIds(sizes=groupSizes()){return sizes.flatMap((size,g)=>Array.from({length:size},(_,t)=>g+':'+t));}
function groupSizeLabel(){const sizes=groupSizes();return new Set(sizes).size>1?sizes.join(' / '):String(config.per);}
function groupSetupStatus(groupOnly=false){
 const count=teamDrafts.filter(team=>Array.isArray(team)&&team.length===playersPerEntry&&team.every(name=>String(name||'').trim())).length,groups=Number(config.groups),per=Math.ceil(count/groups),minimum=Math.floor(count/groups),sizes=Number.isInteger(groups)&&groups>0&&groups<=64?Array.from({length:groups},(_,g)=>minimum+(g<count%groups?1:0)):[];
 let message='';if(count<2)message=playersPerEntry===1?'Select at least 2 players before setting up groups.':'Form at least 2 complete teams before setting up groups.';else if(!Number.isInteger(groups)||groups<1)message='Enter the number of groups to calculate teams per group.';else if(groups>64||minimum<2||per>64)message='Choose groups with at least 2 actual teams each.';
 const distributionValid=!message;if(distributionValid){const byes=groups*per-count;message=sizes.map((n,g)=>'Group '+groupLabel(g)+': '+n+' teams'+(n<per?' + 1 BYE':'')).join(' · ');if(!byes)message=count+' teams ÷ '+groups+' groups = '+per+' teams per group.';}
 const qualifiersValid=Number(config.knockouts)===0||Number.isInteger(config.knockouts)&&config.knockouts>=1&&config.knockouts<=2&&Number.isInteger(config.top)&&config.top>=1&&(config.knockouts!==2||(Number.isInteger(config.bottom)&&config.bottom>=1))&&(overallQualification()?config.top>=4&&config.top<=64&&(config.knockouts!==2||config.bottom>=4&&config.bottom<=64)&&config.top+(config.knockouts===2?config.bottom:0)<=count:config.top+(config.knockouts===2?config.bottom:0)<=minimum);
 if(distributionValid&&!groupOnly&&!qualifiersValid)message+=overallQualification()?' Each knockout needs 4–64 teams. The combined totals cannot exceed '+count+' actual teams.':' Qualifiers cannot exceed the smallest group ('+minimum+' actual teams).';
 return {count,per:distributionValid?per:0,sizes:distributionValid?sizes:[],distributionValid,valid:distributionValid&&(groupOnly||qualifiersValid),message};
}
function refreshGroupSetup(){
 const status=groupSetupStatus(assistMode&&assistStep===2);config.per=status.per;config.groupSizes=status.sizes;
 const root=el();if(!root)return;
 root.querySelectorAll('[data-config]').forEach(input=>{const key=input.dataset.config;if(key==='groups')return;input.disabled=!status.distributionValid;if(key==='per')input.value=status.per||''});
 const note=root.querySelector('[data-group-setup-status]');if(note){note.textContent=status.message;note.classList.toggle('is-invalid',!status.valid)}
 const done=root.querySelector('[data-assist-done="2"],[data-action="create"]');if(done)done.disabled=!status.valid;
}
function setup(standalone=false){
 const status=groupSetupStatus(standalone);config.per=status.per;config.groupSizes=status.sizes;
 const hasKnockout=Number(config.knockouts)>0;let fields=[['groups','Number of groups',config.groups||''],['per','Group capacity (automatic)',config.per||''],['knockouts','Number of knockouts (1 or 2)',config.knockouts],['top',overallQualification()?'Knockout 1 total teams':config.knockouts===1?'Qualifiers per group':'Top knockout qualifiers per group',config.top]];
 if(standalone||!hasKnockout)fields=fields.slice(0,2);
 if(!standalone&&config.knockouts===2)fields.push(['bottom',overallQualification()?'Knockout 2 total teams':'Bottom knockout qualifiers per group',config.bottom]);
 return card(standalone?'Setup Groups':'Create Group Stage + Knockout',(standalone?'':'<label class="scs-gt-title-field">Tournament name<input type="text" maxlength="120" data-title required value="'+escapeHTML(title)+'" placeholder="e.g. Autumn Club Championship"></label>')+(hasKnockout?'<label>Qualification method<select data-qualification-mode '+(started?'disabled':'')+'><option value="group" '+(!overallQualification()?'selected':'')+'>By group position</option><option value="overall" '+(overallQualification()?'selected':'')+'>Overall ranking</option></select></label>':'')+'<p><strong>'+status.count+(playersPerEntry===1?' players available':' formed teams available')+'</strong></p><div class="scs-gt-fields">'+fields.map(([key,label,val])=>'<label>'+label+'<input type="number" min="1" '+(key==='knockouts'?'max="2"':'max="64"')+' '+(key==='per'?'readonly aria-readonly="true" ':'')+(key!=='groups'&&!status.distributionValid?'disabled ':'')+' data-config="'+key+'" value="'+val+'"></label>').join('')+'</div><p data-group-setup-status role="status" aria-live="polite" class="'+(status.valid?'':'is-invalid')+'">'+escapeHTML(status.message)+'</p>'+(standalone?'':'<p>'+(!hasKnockout?'Teams play group matches only.':overallQualification()?'Rank all teams by wins, set difference, point difference and head-to-head where applicable. Knockout 1 takes the top total; Knockout 2 takes the next total. Exact ties use group and team order.':'Top knockout selects the highest-ranked teams in each group. Bottom knockout selects the next positions, without duplicates.')+'</p>')+'<button class="scs-gt-primary" data-action="create" '+(status.valid?'':'disabled')+'>Create Groups</button>');
}
function registry(){
 const names=[];function add(items){(Array.isArray(items)?items:[]).forEach(p=>{let n=typeof p==='string'?p:p&&p.name;if(n&&String(n).trim())names.push(String(n).trim())})}
 try{if(typeof schedulerState!=='undefined'&&schedulerState)add(schedulerState.allPlayers)}catch(e){}
 try{add(JSON.parse(localStorage.getItem('schedulerPlayers')||'[]'))}catch(e){}
 try{if(window.SCSCourtCenter&&typeof window.SCSCourtCenter.playerNames==='function')add(window.SCSCourtCenter.playerNames())}catch(e){}
 return [...new Map(names.map(n=>[n.toLocaleLowerCase(),n])).values()].sort((a,b)=>a.localeCompare(b));
}
function assignedNames(){return Object.values(assignments).flat().filter(Boolean)}
function groupLabel(i){let out='';do{out=String.fromCharCode(65+i%26)+out;i=Math.floor(i/26)-1}while(i>=0);return out}
// Approved scoreboard results are the single source for both group standings
// and Match Center Completed. Never use initial slot positions as rankings.
function groupResults(g){
 if(started){const official=SCSTournamentEngine.ensure('group-standings',{config,matches,group:g,_displayEventId:cloudTournamentId||null},refreshGroupComputedView);if(Array.isArray(official?.standings))return official.standings;}
 // Before play this is the entered roster order, not a calculated ranking.
 if(!started)return Array.from({length:groupSizes()[g]},(_,j)=>({id:g+':'+j,w:0,l:0,gw:0,gl:0,pf:0,pa:0,played:0}));
 return [];
}
function groupSwapAllowed(){return !viewOnly&&!startingEvent&&(!started||matches.length>0)}
function canSwapGroupTeam(id){
 if(!groupSwapAllowed())return false;
 const pair=assignments[id];if(!Array.isArray(pair)||pair.length!==playersPerEntry||pair.some(name=>!String(name||'').trim()))return false;
 return !matches.some(m=>(m.a===id||m.b===id)&&(m.court||m.score||m.winner||m.startedAt||m.started_at||m.completedOrder||m.status&&m.status!=='pending'));
}
function groupSwapControls(){
 return '<p class="scs-group-swap-status" role="status">'+(groupSwapSelection?'Selected Group '+groupLabel(Number(groupSwapSelection.split(':')[0]))+' · Team '+(Number(groupSwapSelection.split(':')[1])+1)+'. Choose a team in another group.':'Tap Swap on a team, then choose a team in another group. Players stay together. Assigned or played teams are locked.')+'</p>'+(groupSwapSelection?'<button type="button" data-group-swap-cancel>Cancel selection</button>':'')+(lastGroupSwap&&canSwapGroupTeam(lastGroupSwap.source)&&canSwapGroupTeam(lastGroupSwap.target)?'<button type="button" data-group-swap-undo>Undo swap</button>':'');
}
function selectGroupTeamSwap(id){
 if(!groupSwapAllowed())return false;
 if(!canSwapGroupTeam(id)){alert('This team is assigned or has already played. Choose an unassigned, unplayed team.');return false}
 const pair=assignments[id];if(!Array.isArray(pair)||pair.length!==playersPerEntry||pair.some(n=>!String(n||'').trim())){alert('Form complete teams and confirm group setup first.');return false}
 if(groupSwapSelection===id){groupSwapSelection=null;render();return true}
 if(!groupSwapSelection){groupSwapSelection=id;render();return true}
 const source=groupSwapSelection;
 if(!canSwapGroupTeam(source)){groupSwapSelection=null;render();return false}
 if(source.split(':')[0]===id.split(':')[0]){alert('Choose a team in another group.');return false}
 const original=assignments[source];if(!Array.isArray(original)||original.length!==playersPerEntry){groupSwapSelection=null;render();return false}
 lastGroupSwap={source,target:id,beforeSource:original.slice(),beforeTarget:pair.slice()};
 assignments[source]=pair.slice();assignments[id]=original.slice();groupSwapSelection=null;workerGroupStandings=Object.create(null);save();render();return true;
}
function undoGroupTeamSwap(){
 if(!groupSwapAllowed()||!lastGroupSwap||!canSwapGroupTeam(lastGroupSwap.source)||!canSwapGroupTeam(lastGroupSwap.target))return false;
 const s=lastGroupSwap;if(JSON.stringify(assignments[s.source])!==JSON.stringify(s.beforeTarget)||JSON.stringify(assignments[s.target])!==JSON.stringify(s.beforeSource))return false;
 assignments[s.source]=s.beforeSource.slice();assignments[s.target]=s.beforeTarget.slice();workerGroupStandings=Object.create(null);lastGroupSwap=null;groupSwapSelection=null;save();render();return true;
}
function rememberGroupExpanded(group,expanded){groupExpanded[group]=expanded}
function groupRoster(){
 return Array.from({length:config.groups},(_,g)=>{
  const slots=Array.from({length:config.per},(_,i)=>({id:g+':'+i,index:i,pair:assignments[g+':'+i]||[]})).filter(t=>t.pair.length===playersPerEntry&&t.pair.every(Boolean));
  const expanded=groupExpanded[g]===undefined?assistMode&&assistStep===3:groupExpanded[g];
  return '<details class="scs-tm-pool scs-gt-team-pool scs-tm-teams-flat scs-group-disclosure scs-roster-disclosure" data-group-card="'+g+'" '+(expanded?'open ':'')+'ontoggle="SCSGroupTournament.rememberGroupExpanded('+g+',this.open)"><summary class="scs-tm-pool-heading scs-roster-summary"><div><h3>Group '+groupLabel(g)+'</h3><small>'+slots.length+' teams'+(slots.length&&groupSizes()[g]<config.per?' · 1 BYE':'')+'</small></div><span class="scs-roster-chevron" aria-hidden="true">⌄</span></summary><div class="scs-gt-team-card-list">'+slots.map(t=>{
   const selected=groupSwapSelection===t.id,swappable=canSwapGroupTeam(t.id),marker=!viewOnly?'<span class="scs-group-swap-label" aria-hidden="true">'+(swappable?(selected?'Selected':'↔ Swap'):'Locked')+'</span>':'';
   const markup=window.SCSTeamPicker&&SCSTeamPicker.compactTeamCard?SCSTeamPicker.compactTeamCard(t.index,t.pair,groupSelectedPlayerDetails,marker,playersPerEntry):'<article class="scs-tm-compact-team"><div class="scs-tm-compact-team-head"><span>Team '+(t.index+1)+'</span>'+marker+'</div><div class="scs-tm-compact-players">'+t.pair.map(playerRow).join('')+'</div></article>';
   return markup.replace('<article class="scs-tm-compact-team">','<article class="scs-tm-compact-team scs-group-assignment-team'+(selected?' is-swap-selected':'')+(!swappable&&!viewOnly?' is-swap-locked':'')+'" data-slot="'+t.id+'"'+(swappable?' role="button" tabindex="0" aria-pressed="'+selected+'" aria-label="Swap Team '+(t.index+1)+' in Group '+groupLabel(g)+'"':'')+'>');
  }).join('')+(slots.length&&groupSizes()[g]<config.per?'<p class="scs-group-bye">BYE · Empty team slot</p>':'')+(slots.length?'':'<p class="scs-gt-empty">No teams assigned yet.</p>')+'</div></details>';
 }).join('');
}
function groups(onlyGroup=null,positions=false){
 if(!started&&!positions)return groupRoster();
 return Array.from({length:config.groups},(_,g)=>g).filter(g=>onlyGroup===null||g===onlyGroup).map(g=>{const ranked=groupResults(g);
   if(started&&!ranked.length)return card('Group '+groupLabel(g),'<p role="status">Connect to load official standings.</p>');
   return card('Group '+groupLabel(g),'<div class="scs-gt-standings"><div class="scs-gt-head"><span>Position</span><span>Team</span><span>W</span><span>GD</span><span>PD</span></div>'+ranked.map((t,i)=>{
   const players=assignments[t.id]||[];
   const row='<span>'+(i+1)+'</span><span>'+(players.length?'<span class="scs-gt-team-players">'+players.map(playerRow).join('')+'</span>':'<span class="scs-gt-unassigned">Assign players</span>')+'</span><span>'+(started?t.w:'—')+'</span><span>'+(started?t.gw-t.gl:'—')+'</span><span>'+(started?t.pf-t.pa:'—')+'</span>';
   return started||positions?'<div class="scs-gt-head scs-gt-team scs-gt-result-row">'+row+'</div>':'<button type="button" class="scs-gt-head scs-gt-team" data-slot="'+t.id+'">'+row+'</button>';
  }).join('')+'</div>');
 }).join('');
}
function playerRow(name){
 if(window.SCSTeamPicker&&SCSTeamPicker.rosterRow)return SCSTeamPicker.rosterRow(name,groupSelectedPlayerDetails);
 return '<span class="scs-tm-shared-player"><span class="scs-tm-ring-slot" data-tm-player="'+escapeHTML(name)+'"></span><span class="scs-tm-shared-name">'+escapeHTML(name)+'</span></span>';
}
// Group Assist reuses the Knockout compact-team layout and shared picker.
// These two views were previously referenced without implementations.
let poolExpanded=false,teamsExpanded=false,rosterDetailsExpanded=false;
function rememberRosterExpanded(kind,expanded){if(kind==='players')poolExpanded=expanded;else if(kind==='teams')teamsExpanded=expanded;else if(kind==='manage')rosterDetailsExpanded=expanded}
function rosterDisclosure(markup,kind){return ScsApi.cards.expandableRoster(markup,kind,kind==='players'?poolExpanded:teamsExpanded,"SCSGroupTournament.rememberRosterExpanded('"+kind+"',this.open)")}

function singlesRosterEditable(){return playersPerEntry===1&&!viewOnly&&!started&&!startingEvent&&!matches.length&&!Object.keys(assignments).length;}
function syncSinglesRoster(names){
 if(!singlesRosterEditable())return false;
 const chosen=window.SCSTournamentPlayersPage.singlesNames(names);
 if(chosen.length>64)throw Error('Maximum 64 players per event.');
 const next=chosen.map(name=>[name]);
 if(JSON.stringify(teamDrafts)===JSON.stringify(next))return false;
 teamDrafts=next;assistPatternReady=false;knockoutLayoutApproval=null;created=false;
 return true;
}
function canRemovePoolPlayer(){return !!(assistMode&&assistStep===1&&!viewOnly&&!started&&!startingEvent&&!matches.length&&!Object.keys(assignments).length&&window.SCSTournamentEntry?.active?.()?.role!=='event'&&(playersPerEntry!==1||singlesRosterEditable()));}
function groupPoolNames(){return pool.length?pool:groupSelectedPlayerDetails.length?groupSelectedPlayerDetails.map(p=>p.player||p.name).filter(Boolean):playersPerEntry===1?teamDrafts.flat():[];}
function groupPoolRow(name){
 const markup=playerRow(name);
 if(!canRemovePoolPlayer())return markup;
 const assigned=playersPerEntry!==1&&teamDrafts.some(t=>t.some(n=>String(n).trim().toLowerCase()===String(name).trim().toLowerCase()));
 return window.SCSTournamentPlayersPage.rosterRemoveRow(name,markup,assigned);
}
function removeGroupPoolPlayer(name){
 if(!canRemovePoolPlayer())return;
 const old={teamDrafts,pool,groupSelectedPlayerDetails,assistPatternReady,knockoutLayoutApproval,created};
 try{
  const next=window.SCSTournamentPlayersPage.rosterWithoutPlayer(name,groupPoolNames(),groupSelectedPlayerDetails,teamDrafts,playersPerEntry);
  if(!next)return;
  if(playersPerEntry===1)syncSinglesRoster(next.names);
  pool=next.names;groupSelectedPlayerDetails=next.details;
  save(true);
 }catch(e){({teamDrafts,pool,groupSelectedPlayerDetails,assistPatternReady,knockoutLayoutApproval,created}=old);alert(e.message||'Unable to remove player');return;}
 render();
}
function players(){
 const names=groupPoolNames();
 return rosterDisclosure('<section class="scs-tm-pool scs-tm-player-pool"><div class="scs-tm-pool-heading"><div><small>TOURNAMENT PLAYERS</small><h3>Players ('+names.length+')</h3></div><div class="scs-tm-pool-actions">'+(!viewOnly&&(playersPerEntry!==1||singlesRosterEditable())?'<button type="button" data-open-manager>+ Players Manager</button>':'')+'</div></div>'+(names.length?'<div class="scs-tm-pool-chips">'+names.map(groupPoolRow).join('')+'</div>':'<p>Select players using Players Manager.</p>')+'</section>','players');
}
function teamsCard(){
 if(playersPerEntry===1)return '';
 const entries=started?Object.values(assignments).filter(team=>Array.isArray(team)&&team.length):teamDrafts;
 return rosterDisclosure('<section class="scs-tm-pool scs-tm-teams-flat"><div class="scs-tm-pool-heading"><div><small>TOURNAMENT TEAMS</small><h3>Teams ('+entries.length+')</h3></div><div class="scs-tm-pool-actions">'+(!viewOnly&&!started?'<button type="button" data-add-team aria-label="Add team" title="Add team">+</button>':'')+'</div></div>'+(entries.length?'<div class="scs-gt-assist-team-list">'+entries.map((team,i)=>{
 const actions=viewOnly||started?'':'<details class="scs-tm-compact-actions"><summary aria-label="Team '+(i+1)+' actions" title="Team actions">⋮</summary><div class="scs-tm-compact-action-menu"><button type="button" data-edit-team="'+i+'">✎ Edit team</button><button type="button" data-remove-team="'+i+'">− Remove team</button></div></details>';
 return window.SCSTeamPicker&&SCSTeamPicker.compactTeamCard?SCSTeamPicker.compactTeamCard(i,team,groupSelectedPlayerDetails,actions,playersPerEntry):'<article class="scs-tm-compact-team"><div class="scs-tm-compact-team-head"><span>Team '+(i+1)+'</span>'+actions+'</div><div class="scs-tm-compact-players">'+team.map(playerRow).join('')+'</div></article>';
 }).join('')+'</div>':'<p class="scs-gt-empty">'+(playersPerEntry===1?'Add an individual player using the shared player picker.':'Add a team and choose two players using the shared team picker.')+'</p>')+'</section>','teams');
}
function groupRosterDetails(){return players()+teamsCard()+(groupSwapAllowed()&&Object.keys(assignments).length?'<div class="scs-group-swap-toolbar">'+groupSwapControls()+'</div>':'')+groupRoster()}
function bindGroupActions(root){
 root.querySelector('[data-start]')?.addEventListener('click',startTournament);
 root.querySelector('[data-open-group-assist]')?.addEventListener('click',()=>{
  if(viewOnly||started||startingEvent)return;
  if(eventHomePage)enterEventStage('group');
  assistFromEvent=true;assistMode=true;assistStep=0;save();render();
 });
}
function groupEventStartControls(){
 if(viewOnly||window.SCSTournamentEntry?.forParent?.(groupMain)?.destination==='overview')return '';
 const operations=window.SCSTournamentEntry?.forParent?.(groupMain)?.role==='event';const ready=created&&assistComplete(2)&&assistComplete(3);
 if(started)return '';
 return '<section class="scs-prestart-actions" aria-label="Event actions">'+
 SCSEventCourtPool.startPicker(courtCount)+
 '<button type="button" class="scs-gt-primary" data-start '+(ready?'':'disabled')+'>▶ Start Event</button>'+
 (operations?'':'<button type="button" data-open-group-assist>'+(created?'Edit event setup':'Complete event setup')+'</button>')+
 (!ready?'<div class="scs-event-start-guidance" role="status"><strong>Before you can start</strong><p>'+escapeHTML(groupEventSetupIssues(false).join(' ')||'Review and confirm the teams and group setup.')+'</p></div>':'')+'</section>';
}
function groupEventRules(){return scoringRules||{matchSets:3,setRules:[{win:15,max:21},{win:15,max:21},{win:11,max:11}]}}
function groupRulesSummary(){const rules=groupEventRules();return (rules.matchSets===1?'1 set':'Best of 3 sets')+' · '+rules.setRules.map((r,i)=>'Set '+(i+1)+': '+r.win+(r.max===r.win?' points':' points, win by 2, max '+r.max)).join(' · ')}
function groupKnockoutRules(){
 if(knockoutScoringRules)return knockoutScoringRules;
 // Legacy generated brackets retain their independently edited rules.
 try{const saved=JSON.parse(localStorage.getItem('scs_group_knockout_'+groupEventId+'_0')||'null');if(saved?.scoringRules)return saved.scoringRules;}catch(_){}
 return groupEventRules();
}
function groupRulesSettings(){return groupRuleCard()+(Number(config.knockouts)>0?groupRuleCard(true):'');}
function groupStageRuleIssues(){return ['group',...(Number(config.knockouts)>0?['knockout']:[])].flatMap(stage=>ScsApi.events.ruleFormIssues(el(),stage==='group'?groupEventRules():groupKnockoutRules(),'[data-'+stage+'-rule-count]',i=>'[data-'+stage+'-rule-win="'+i+'"]',i=>'[data-'+stage+'-rule-max="'+i+'"]'));}
function groupRuleCard(knockout=false){
 const rules=knockout?groupKnockoutRules():groupEventRules(),defaults=[{win:15,max:21},{win:15,max:21},{win:11,max:11}];
 const html='<section class="scs-overview-card scs-event-scoring-settings" data-group-rules><h3>Group scoring rules</h3><label>Match format<select data-group-rule-count '+(viewOnly?'disabled':'')+'><option value="1" '+(rules.matchSets===1?'selected':'')+'>1 set</option><option value="3" '+(rules.matchSets===3?'selected':'')+'>Best of 3 sets</option></select></label>'+defaults.map((fallback,i)=>{const r=rules.setRules[i]||fallback;return '<div class="scs-event-rule-row" data-group-rule-set="'+(i+1)+'" '+(i>=rules.matchSets?'hidden':'')+'><strong>Set '+(i+1)+'</strong><label>Points to win<input data-group-rule-win="'+i+'" type="number" min="1" inputmode="numeric" value="'+r.win+'" '+(viewOnly?'disabled':'')+'></label><label>Maximum<input data-group-rule-max="'+i+'" type="number" min="1" inputmode="numeric" value="'+r.max+'" '+(viewOnly?'disabled':'')+'></label></div>'}).join('')+'<p>Win by 2 until the maximum. Set both values equal for first-to scoring.</p>'+(!viewOnly?'<button type="button" data-group-rule-apply>Apply scoring rules</button>':'')+'<p data-group-rule-status role="status">Changes apply to matches that have not started. Matches already started or scored keep their rules.</p></section>';
 return knockout?html.replace(/data-group-rule/g,'data-knockout-rule').replace('Group scoring rules','Knockout scoring rules'):html;
}
async function applyGroupRules(onlyStage){
 if(viewOnly)return false;
 const root=el(),eventId=groupEventId,next={};
 const scoped=typeof onlyStage==='string'?onlyStage:root.querySelector('[data-stage-workspace-content]')?.dataset.stageWorkspaceContent;
 const oldKnockout=groupKnockoutRules();
 if(typeof onlyStage==='string')migrateGroupApprovals();
 for(const stage of ['group',...(Number(config.knockouts)>0?['knockout']:[])]){
  if(scoped==='group'&&stage==='knockout')continue;
  if(scoped==='ko'&&stage==='group'){next.group=groupEventRules();continue;}
  const count=Number(root.querySelector('[data-'+stage+'-rule-count]')?.value),rules=[];
  if(![1,3].includes(count))return false;
  for(let i=0;i<count;i++){
   const win=Number(root.querySelector('[data-'+stage+'-rule-win="'+i+'"]').value),max=Number(root.querySelector('[data-'+stage+'-rule-max="'+i+'"]').value);
   if(!Number.isInteger(win)||!Number.isInteger(max)||win<1||max<win){root.querySelector('[data-'+stage+'-rule-status]').textContent='Enter positive whole numbers. Maximum must be at least Points to win.';return false;}rules.push({win,max});
  }
  next[stage]={matchSets:count,setRules:rules};
 }
 // Freeze active group matches before replacing defaults; normalized server matches remain authoritative.
 matches.filter(m=>m.status==='playing'||m.status==='score_ready'||m.status==='submitted'||m.status==='approved'||m.startedAt||m.score).forEach(m=>{if(!m.scoringRules)m.scoringRules=JSON.parse(JSON.stringify(m.score?.setRules?{matchSets:m.score.matchSets,setRules:m.score.setRules}:groupEventRules()))});
 try{
  if(next.knockout)for(let stage=0;stage<Number(config.knockouts);stage++){
   const key='scs_group_knockout_'+groupEventId+'_'+stage,saved=JSON.parse(localStorage.getItem(key)||'null');if(!saved)continue;
   if(JSON.stringify(saved.scoringRules)===JSON.stringify(next.knockout))continue;
   if(window.SCSCourtCenter?.updateTournamentScoringRules)await SCSCourtCenter.updateTournamentScoringRules(saved,next.knockout);
   if(groupEventId!==eventId||el()!==root||!root.isConnected)throw Error('Event changed. Reopen Sets & Points to finish saving.');
   saved.scoringRules=JSON.parse(JSON.stringify(next.knockout));localStorage.setItem(key,JSON.stringify(saved));
   window.SCSTournamentStore?.queue('knockout',saved);
  }
  return ScsApi.events.keepEditorPosition(root,'[data-group-rule-count]',()=>{
   scoringRules=next.group;if(next.knockout)knockoutScoringRules=next.knockout;else if(Number(config.knockouts)>0&&!knockoutScoringRules&&scoped==='group')knockoutScoringRules=JSON.parse(JSON.stringify(oldKnockout));save(true);
   const summary=root.querySelector('[data-group-scoring-summary]');if(summary)summary.textContent=groupRulesSummary();root.querySelectorAll('[data-event-rule-summary]').forEach(node=>node.innerHTML=eventStageRulesSummary(node.dataset.eventRuleSummary==='knockout'));const line=root.querySelector('[data-event-rule-line]');if(line)line.textContent=eventRuleLine();root.querySelectorAll('[data-stage-progress-rules]').forEach(node=>{const rules=node.dataset.stageProgressRules==='group'?groupEventRules():groupKnockoutRules();node.textContent=(rules.matchSets===1?'1 set':'Best of 3')+' · '+rules.setRules.slice(0,rules.matchSets).map(r=>r.win).join('/')+' pts';});
   root.querySelectorAll('[data-group-rule-status],[data-knockout-rule-status]').forEach(n=>n.textContent='Scoring rules applied. Matches already started or scored keep their rules.');
   refreshGroupEventGate();return true;
  });
 }catch(error){const status=root.querySelector('[data-knockout-rule-status],[data-group-rule-status]');if(status)status.textContent=error.message||'Could not save scoring rules.';return false;}
}
function eventManagerIcon(kind){const paths={teams:'<circle cx="9" cy="7" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v2"/>',setup:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="m12 12 8-8"/>',rules:'<path d="M7 3h10v6a5 5 0 0 1-10 0V3Zm0 2H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4M12 14v6m-4 1h8"/>',chart:'<rect x="2" y="3" width="5" height="5"/><rect x="2" y="16" width="5" height="5"/><path d="M7 5h6v14H7m6-7h4"/><rect x="17" y="9" width="5" height="6"/>'};return '<svg class="scs-em-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">'+paths[kind]+'</svg>'; }
let eventPanel='setup',eventSetupExpanded=true,eventRulesExpanded=true,eventRulesEditing=false;
const eventWorkspaceSelection=new Map();
let eventHomePage=false;
let completionReview=null,completionDialog=null,completionProceedBusy=false;
const dismissedCompletionDialogs=new Set();
function completionDialogKey(){return JSON.stringify([groupMain?._scsCloudTournamentId||groupMain?.id||null,groupEventId]);}
function knockoutFormed(stage){const d=knockoutLayoutSaved(stage);return !!(d&&!d.groupKnockoutResetPending&&d.entries?.length&&d.matches?.length&&d.knockoutFixturesGenerated);}
// Skip the stage selector while the live Group is the only available stage.
function onlyLiveGroupStage(){
 if(viewOnly||groupHome||!groupEventId||!started||!matches.length||groupKnockoutReady({started,matches})||window.SCSTournamentEntry?.forParent?.(groupMain)?.destination==='overview')return false;
 return !Array.from({length:Number(config.knockouts)||0},(_,stage)=>stage).some(stage=>{
  const d=knockoutLayoutSaved(stage);
  return knockoutFormed(stage)||!!(d&&window.SCSTournamentLocal?.isPublishedEvent(d)&&(d.live||knockoutLayoutActivity(stage).locked));
 });
}
function completionPending(){return !viewOnly&&!groupHome&&!!groupEventId&&groupKnockoutReady({started,matches})&&Number(config.knockouts)>0&&!Array.from({length:Number(config.knockouts)},(_,stage)=>stage).every(knockoutFormed);}
function closeCompletionReview(){if(completionProceedBusy)return;completionReview=null;showEventHome();}
function openEventCompletionReview(kind){completionReview={id:groupEventId,kind};eventHomePage=false;groupHome=false;setStageScope('group');eventWorkspaceSelection.set(String(groupEventId),'group');if(kind==='group'){assistMode=false;assistFromEvent=false;assistStep=0;tab='main';resultsPage='group';render();}else if(!openKnockoutChart(0,closeCompletionReview)){closeCompletionReview();}requestAnimationFrame(()=>{if(completionReview?.kind===kind){const pane=el()?.querySelector('[data-scs-workspace-content]');if(pane)pane.scrollTop=0;}});}
function showCompletionDialog(){
 if(!completionPending()){dismissedCompletionDialogs.delete(completionDialogKey());return;}
 if(dismissedCompletionDialogs.has(completionDialogKey())||completionReview||completionProceedBusy||el()?.hidden||completionDialog?.isConnected)return;
 const root=el(),id=groupEventId,panel=document.createElement('dialog');completionDialog=panel;
 panel.classList.add('scs-group-completion-dialog');
 const backdropStyle=document.createElement('style');backdropStyle.textContent='.scs-group-completion-dialog::backdrop{background:rgba(0,0,0,.78);backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px);}';
 panel.style.cssText='width:min(90vw,440px);max-width:90vw;box-sizing:border-box;padding:20px;border-radius:16px;border:1px solid var(--scs-ui-border);background:var(--scs-ui-raised);color:inherit;';
 const theme=getComputedStyle(root);for(const k of ['--scs-ui-border','--scs-ui-raised','--scs-ui-accent','--scs-ui-on-accent'])panel.style.setProperty(k,theme.getPropertyValue(k));panel.style.color=theme.color;
 panel.setAttribute('aria-label','Group Stage Completed');panel.innerHTML='<h2 style="margin:0 0 12px">Group Stage Completed</h2><p>All '+matches.length+' group matches approved.</p><button type="button" data-completion-review="group">Group Review ›</button><button type="button" data-completion-review="knockout">Knockout Review ›</button><button type="button" data-completion-cancel>Cancel</button>';
 panel.append(backdropStyle);
 const remove=()=>{panel.remove();if(completionDialog===panel)completionDialog=null;};const cancel=()=>{if(groupEventId!==id){remove();return;}dismissedCompletionDialogs.add(completionDialogKey());remove();showEventHome();};panel.addEventListener('cancel',e=>{e.preventDefault();cancel();});
 panel.querySelectorAll('button').forEach(b=>{b.style.cssText='display:block;width:100%;min-height:48px;margin:10px 0;padding:12px;border:0;border-radius:10px;background:var(--scs-ui-accent);color:var(--scs-ui-on-accent,#171717);font:inherit;font-weight:600;';b.onclick=()=>{if(b.hasAttribute('data-completion-cancel')){cancel();return;}if(groupEventId!==id||!completionPending()){remove();return;}remove();openEventCompletionReview(b.dataset.completionReview);};});
 root.append(panel);try{panel.showModal();}catch(error){remove();console.error(error);}
}
function showEventHome(){if(!groupEventId||!el())return false;completionReview=null;chartReturn=null;eventHomePage=true;groupHome=false;assistMode=false;assistFromEvent=false;assistStep=0;tab="event";el().hidden=false;render();return true;}
function showEventEntry(){if(Number(config.knockouts)>0)return showEventHome();enterEventStage('group','event');return true;}
function selectEventStage(stage,section='event'){eventHomePage=false;eventWorkspaceSelection.set(String(groupEventId),String(stage));setStageScope(stage);assistMode=false;assistStep=0;tab=section;resultsPage="group";}
function enterEventStage(stage,section='event'){selectEventStage(stage,section);render();}

function eventWorkspaceStage(){const stage=eventWorkspaceSelection.get(String(groupEventId))||'group';return stage==='group'||(Number.isInteger(Number(stage))&&Number(stage)>=0&&Number(stage)<Number(config.knockouts))?stage:'group';}
function eventStageRulesSummary(knockout=false){
 const rules=knockout?groupKnockoutRules():groupEventRules(),row=(name,value)=>'<div><span>'+name+'</span><strong>'+escapeHTML(String(value))+'</strong></div>';
 return '<h4>'+(knockout?'Knockout':'Group')+'</h4>'+row('Format',rules.matchSets===1?'1 set':'Best of 3')+row('Points',rules.setRules.slice(0,rules.matchSets).map(r=>r.win).join(' / '))+row('Maximum',rules.setRules.slice(0,rules.matchSets).map(r=>r.max).join(' / '));
}
function eventRuleLine(){const brief=rules=>(rules.matchSets===1?'1 set':'Best of 3')+' · '+rules.setRules.slice(0,rules.matchSets).map(r=>r.win).join('/')+' pts';return 'Group: '+brief(groupEventRules())+(Number(config.knockouts)>0?' | Knockout: '+brief(groupKnockoutRules()):'');}
function knockoutResultCard(stage,draw){
 const fixtures=draw.matches.filter(m=>!m.third);
 const final=fixtures.find(m=>m.final)||fixtures.at(-1),result=draw.results?.[final?.id];
 if(!result?.winner)return '';
 const name=v=>Array.isArray(v)?v.join(' / '):String(v||'');
 const key=v=>name(v).split(' / ').map(x=>x.trim()).sort().join(' / ');
 const champion=name(result.winner),runner=name(result.loser||draw.runnerUp);
 const id=draw._scsCloudTournamentId;
 const live=id&&window.SCSLiveMatches?.values?.().find(r=>!r.deleted&&r.status==='approved'&&r.tournament_id===id&&String(r.match_key)===String(final.id));
 const game=id&&window.SCSCourtCenter?.tournamentGame?.(final.id,draw);
 let scores=['',''];
 for(const score of [live?.data?.score,result.score,draw.matchScores?.[final.id],final.scoreboard,game?.score]){
  if(!Array.isArray(score?.completedSets)||!score.completedSets.length||!Array.isArray(score.names)||score.names.length!==playersPerEntry*2)continue;
  const sides=[score.names.slice(0,playersPerEntry),score.names.slice(playersPerEntry)];
  const win=sides.findIndex(side=>key(side)===key(champion));
  if(win<0||runner&&key(sides[1-win])!==key(runner))continue;
  const sets=score.completedSets.map(set=>set?.score??[set?.a,set?.b]);
  if(!sets.every(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(n=>/^\d+$/.test(String(n)))))continue;
  scores=[win,1-win].map(index=>sets.map(pair=>'<span>'+Number(pair[index])+'</span>').join('<i>|</i>'));
  break;
 }
 const row=(cls,label,team,score)=>'<div class="scs-ko-final-team scs-ko-final-'+cls+'"><div class="scs-ko-final-detail"><small>'+label+'</small><strong>'+escapeHTML(team)+'</strong></div><div class="scs-ko-final-scores">'+score+'</div></div>';
 return '<section class="scs-em-card scs-em-progress"><div><h3>'+escapeHTML(stage.label)+'</h3><span class="scs-em-status is-live is-complete">Completed</span></div><article>'+
 row('winner','🏆 CHAMPION',champion,scores[0])+row('runner','🥈 RUNNER-UP',runner||'—',scores[1])+
 '</article><p class="scs-em-rule-line">'+stage.teamCount+' teams · '+stage.approved+' / '+stage.total+' approved</p><button type="button" class="scs-em-link" data-event-stage-enter="'+stage.stage+'">View '+escapeHTML(stage.label)+' Results <span>›</span></button></section>';
}
function groupEventView(parentOnly=false){
 const teams=(Object.keys(assignments).length?Object.values(assignments):teamDrafts).filter(t=>Array.isArray(t)&&t.length===playersPerEntry&&t.every(Boolean)),players=new Set(teams.flat()).size,assigned=Object.values(assignments).filter(t=>Array.isArray(t)&&t.length===playersPerEntry&&t.every(Boolean)).length;
 const groupApproved=matches.filter(m=>m.status==='approved').length,groupDone=groupKnockoutReady({started,matches}),koCount=Number(config.knockouts)||0;
 const stages=Array.from({length:koCount},(_,stage)=>{
  const d=knockoutLayoutSaved(stage),active=!!(d&&window.SCSTournamentLocal?.isPublishedEvent(d)&&(d.live||knockoutLayoutActivity(stage).locked)),confirmed=knockoutLayoutApproval?.signature===knockoutLayoutSignature()&&!!knockoutLayoutApproval?.charts?.[stage],template=confirmed?knockoutLayoutApproval.charts[stage]:null;
  const teamCount=(knockoutFormed(stage)?d?.entries?.length:template?.entries?.length)||layoutSeedPositions(stage).length;
  const fixtures=(knockoutFormed(stage)?d?.matches:template?.matches)||[],required=fixtures.filter(m=>!m.third),total=active?required.length:(required.length||Math.max(0,teamCount-1));
  const approved=active?required.filter(m=>!!d.results?.[m.id]?.winner).length:0,done=active&&total>0&&approved===total;
  const formed=knockoutFormed(stage),label=koCount===2?'KO '+(stage+1):'Knockout',status=done?'Completed':active?'In progress':formed?'Ready':groupDone?'Not formed':'Awaiting Group';
  let controls='';if(!viewOnly&&groupDone){if(!active||!knockoutLayoutActivity(stage).locked)controls+='<button type="button" class="scs-em-link" data-group-knockout-review="'+stage+'">Review '+label+' <span>›</span></button>';if(active)controls+='<button type="button" class="scs-em-link" data-group-knockout-continue="'+stage+'">'+(done?'View '+label+' Results':'Continue '+label)+' <span>›</span></button>';else controls+='<button type="button" '+(canStartReviewedKnockout(stage)?'':'disabled ')+'class="scs-em-link" style="justify-content:center;font-weight:700;background:var(--scs-ui-accent);color:var(--scs-ui-on-accent,#171717);min-height:48px" data-group-knockout-start="'+stage+'">Start '+label+'</button>';}
  return {stage,label,status,teamCount,total,approved,done,controls,active,formed};
 });
 const status=!started?'Not started':groupDone&&stages.every(d=>d.done)?'Completed':'Event live';
 const brief=rules=>(rules.matchSets===1?'1 set':'Best of 3')+' · '+rules.setRules.slice(0,rules.matchSets).map(r=>r.win).join('/')+' pts';
 const progressCard=(label,state,approved,total,details,rules,controls)=>'<section class="scs-em-card scs-em-progress"><div><h3>'+escapeHTML(label)+'</h3><span class="scs-em-status '+(state==='Completed'?'is-live is-complete':state==='In progress'?'is-live':'')+'">'+escapeHTML(state)+'</span></div><div><span>'+escapeHTML(details)+'</span><span>'+approved+' / '+total+' approved</span></div><div class="scs-em-progress-bar" role="progressbar" aria-label="'+escapeHTML(label)+' approved matches" aria-valuemin="0" aria-valuemax="'+(total||1)+'" aria-valuenow="'+approved+'"><span style="width:'+(total?Math.min(100,approved/total*100):0)+'%"></span></div><p class="scs-em-rule-line" data-stage-progress-rules="'+(label.startsWith('Group')?'group':'knockout')+'">'+escapeHTML(brief(rules))+'</p>'+controls+'</section>';
 const selected=eventWorkspaceStage(),isGroup=selected==='group';
 const progressCards=progressCard('Group Stage',groupDone?'Completed':started?'In progress':'Not started',groupApproved,matches.length,config.groups+' groups · '+teams.length+' teams',groupEventRules(),groupDone?'<button type="button" class="scs-em-link" data-group-progress-results>View Group Results <span>›</span></button>':'');
 if(parentOnly){
 const formedAll=koCount>0&&stages.every(d=>d.formed),groupAction=groupDone?'<button type="button" class="scs-em-link" data-event-completion-review="group">View Group Results <span>›</span></button>':'<button type="button" class="scs-em-link" data-event-stage-enter="group">Open Group <span>›</span></button>';
 const assistAction=groupDone&&koCount&&!formedAll?'<section class="scs-em-card"><button type="button" class="scs-em-link" data-event-completion-review="knockout">Knockout Review <span>›</span></button>'+stages.filter(d=>d.formed).map(d=>knockoutLockButton(d.stage)).join('')+'</section>':'';
 const koAction=d=>d.active?'<button type="button" class="scs-em-link" data-event-stage-enter="'+d.stage+'">Continue '+escapeHTML(d.label)+' <span>›</span></button>':'<button type="button" class="scs-em-link" data-event-workspace-enter="'+d.stage+'">Review '+escapeHTML(d.label)+' <span>›</span></button>'+(window.SCSTournamentLocal?.confirmedGroupKnockoutPublication(knockoutLayoutSaved(d.stage))?'<p>Published · Ready to start</p><button type="button" class="scs-em-link" data-group-knockout-start="'+d.stage+'">Start '+escapeHTML(d.label)+' <span>›</span></button>':'<p>Waiting for Tournament Manager to publish</p>');
 const summary='<section class="scs-em-card scs-em-summary"><div class="scs-em-summary-head"><div><h2>'+escapeHTML(title)+'</h2><p>Group Stage'+(koCount===2?' + 2 Knockouts':koCount===1?' + Knockout':'')+'</p></div><span class="scs-em-status '+(status==='Completed'?'is-complete':'')+'">'+status+'</span></div><div class="scs-em-metrics"><span>'+teams.length+' teams</span><span>'+players+' players</span><span data-event-summary-courts>'+courtCount+' courts</span></div></section>';
 const overallProgress=window.SCSTournamentCourts?.eventProgressMarkup({...groupSchedulingState(),config},groupEventId,stages.filter(d=>d.formed||d.active).map(d=>knockoutLayoutSaved(d.stage)),'event')||'';
 return '<section class="scs-event-overview scs-em-overview">'+groupEventStartControls()+summary+overallProgress+progressCard('Group',groupDone?'Completed':started?'In progress':'Not started',groupApproved,matches.length,config.groups+' groups · '+teams.length+' teams',groupEventRules(),groupAction)+assistAction+stages.filter(d=>d.formed||d.active).map(d=>(d.done&&knockoutResultCard(d,knockoutLayoutSaved(d.stage)))||progressCard(d.label,d.status,d.approved,d.total,d.teamCount+' teams',knockoutLayoutSaved(d.stage)?.scoringRules||groupKnockoutRules(),koAction(d))).join('')+'</section>';
 }
 const sharedProgress=isGroup&&window.SCSTournamentCourts?.eventProgressMarkup({...groupSchedulingState(),config},groupEventId,[],'group')||progressCards;
 const groupResultsLink=groupDone?'<button type="button" class="scs-em-link" data-group-progress-results>View Group Results <span>›</span></button>':'';
 const selectedKO=stages.find(d=>String(d.stage)===selected);
 const koProgress=selectedKO?progressCard(selectedKO.label,selectedKO.status,selectedKO.approved,selectedKO.total,selectedKO.teamCount+' teams',knockoutLayoutSaved(selectedKO.stage)?.scoringRules||groupKnockoutRules(),selectedKO.controls):'';
 const setup='<details class="scs-em-card" data-event-disclosure="setup" data-group-event-overview '+(eventSetupExpanded?'open':'')+'><summary>'+eventManagerIcon('setup')+'<span>Event setup</span></summary><div class="scs-em-detail"><div class="scs-em-row"><span>Groups</span><strong>'+config.groups+' groups · '+groupSizeLabel()+' teams '+(new Set(groupSizes()).size>1?'per group':'each')+'</strong></div><div class="scs-em-row"><span>Teams assigned</span><strong>'+assigned+' / '+groupSlotIds().length+(assigned===groupSlotIds().length?' ✓':'')+'</strong></div>'+(!viewOnly?'<button type="button" class="scs-em-link" data-review-event-assist>Open Setup Assist <span>›</span></button>':'')+'</div></details>';
 const rules='<details class="scs-em-card" data-event-disclosure="rules" '+(eventRulesExpanded?'open':'')+'><summary>'+eventManagerIcon('rules')+'<span>Scoring rules</span></summary><div class="scs-em-detail"><div class="scs-em-rules-grid"><section data-event-rule-summary="group">'+eventStageRulesSummary()+'</section>'+(!isGroup&&Number(config.knockouts)>0?'<section data-event-rule-summary="knockout">'+eventStageRulesSummary(true)+'</section>':'')+'</div><button type="button" class="scs-em-link" data-event-edit-rules aria-expanded="'+eventRulesEditing+'">'+(viewOnly?'View scoring rules':'View / Edit scoring rules')+' <span>›</span></button><div data-event-rule-editor '+(eventRulesEditing?'':'hidden')+'>'+(isGroup?groupRuleCard():groupRulesSettings())+'</div></div></details>';
 const chart=Number(config.knockouts)>0?'<button type="button" class="scs-em-card scs-em-chart" data-edit-knockout-layout><span aria-hidden="true">'+eventManagerIcon('chart')+'</span><span><strong>Knockout chart</strong><span>Review options &amp; edit pairings</span><small>Editable until knockout starts</small></span><b aria-hidden="true">›</b></button>':'';
 const workspaceTabs=koCount?'<nav class="scs-em-tabs scs-stage-workspace-tabs" aria-label="Event workspace"><button type="button" data-workspace-stage="group" aria-selected="'+isGroup+'">Group</button><button type="button" data-workspace-stage="0" aria-selected="'+!isGroup+'">KO</button></nav>'+(!isGroup&&koCount>1?'<nav class="scs-em-tabs scs-stage-workspace-tabs" aria-label="Knockout stage">'+stages.map(d=>'<button type="button" data-workspace-stage="'+d.stage+'" aria-selected="'+(String(d.stage)===selected)+'">'+d.label+'</button>').join('')+'</nav>':''):'';
 const knockoutTab=!isGroup&&koCount>0&&!viewOnly;
 if(eventPanel==='knockout'&&(!knockoutTab||!assistComplete(3)))eventPanel='setup';
 const operations=window.SCSTournamentEntry?.forParent?.(groupMain)?.role==='event';const groupPanels=operations?'':'<div class="scs-event-connected-tabs"><nav class="scs-em-tabs" aria-label="Event sections"'+(knockoutTab?'':' style="grid-template-columns:repeat(2,minmax(0,1fr))"')+'>'+[['setup','Setup'],['teams','Groups & Teams']].map(([key,label])=>'<button type="button" data-event-panel="'+key+'" aria-selected="'+(eventPanel===key)+'">'+eventManagerIcon(key==='teams'?'teams':'setup')+'<span>'+label+'</span></button>').join('')+(knockoutTab?'<button type="button" data-event-knockout data-event-panel="knockout" aria-selected="'+(eventPanel==='knockout')+'" '+(assistComplete(3)?'':'disabled')+'>'+eventManagerIcon('chart')+'<span>Knockout</span></button>':'')+'</nav><div data-event-panel-content="setup" '+(eventPanel==='setup'?'':'hidden')+'>'+setup+rules+(started?'':chart)+'</div><div data-event-panel-content="teams" '+(eventPanel==='teams'?'':'hidden')+'>'+groupRosterDetails()+'</div>'+(knockoutTab&&eventPanel==='knockout'?'<div data-event-panel-content="knockout">'+knockoutLayoutView()+'</div>':'')+'</div>';
 const koPanels=selectedKO?koProgress+(!viewOnly?'<section class="scs-em-card"><div class="scs-em-row"><span>Ranking method</span><strong>'+ (overallQualification(config)?'Overall ranking':'By group position')+'</strong></div><div class="scs-em-row"><span>Qualification</span><strong>'+escapeHTML(knockoutOptionInfo(config).details(selectedKO.stage))+'</strong></div>'+knockoutLockButton(selectedKO.stage)+'<button type="button" class="scs-em-link" data-workspace-chart="'+selectedKO.stage+'" '+(assistComplete(3)?'':'disabled')+'>Knockout formation &amp; chart <span>›</span></button></section>':'')+(selectedKO.active||operations?'':rules.replace('<span>Scoring rules</span>','<span>Shared Knockout scoring defaults</span>')):'';
 return '<section class="scs-event-overview scs-em-overview">'+(isGroup?groupEventStartControls():'')+'<section class="scs-em-card scs-em-summary"><div class="scs-em-summary-head"><span class="scs-em-monogram">'+escapeHTML(title.slice(0,3))+'</span><div><h2>'+escapeHTML(title)+'</h2><p>Group Stage'+(!isGroup?(koCount===2?' + 2 Knockouts':koCount===1?' + Knockout':''):'')+'</p></div><span class="scs-em-status '+(status==='Completed'?'is-live is-complete':started?'is-live':'')+'">'+status+'</span></div><div class="scs-em-metrics"><span>'+teams.length+' teams</span><span>'+players+' players</span><span data-event-summary-courts>'+courtCount+' courts</span></div><p class="scs-em-rule-line" data-event-rule-line>'+escapeHTML(isGroup?brief(groupEventRules()):brief(knockoutLayoutSaved(Number(selected))?.scoringRules||groupKnockoutRules()))+'</p></section>'+(groupEventId?'':workspaceTabs)+'<div data-stage-workspace-content="'+(isGroup?'group':'ko')+'">'+(isGroup?sharedProgress+(sharedProgress===progressCards?'':groupResultsLink)+groupPanels:koPanels)+'</div></section>';
}
function groupMatchNumber(m){return ScsApi.matchNumbers.group({title,matches},m.id);}
function groupMatchPlayer(name){
 const d=groupSelectedPlayerDetails.find(p=>String(p.player||p.name||'').trim().toLocaleLowerCase()===String(name||'').trim().toLocaleLowerCase());
 return SCSSharedMatchCenter.playerIdentity(name,d||{});
}
function hydratePlayerCards(){if(window.SCSTournamentPlayerLevel)window.SCSTournamentPlayerLevel.hydrate(el());}
function openPlayersManager(){if(viewOnly||playersPerEntry===1&&!singlesRosterEditable())return false;
 if(viewOnly)return;
 if(!window.ScsApi||!ScsApi.players||typeof ScsApi.players.select!=='function')return;
 const origin=groupEventId,host=el();
 window.SCSTournamentPlayersPage.open({host,editorState:{...groupSchedulingState(),_scsEventFormat:'group'},selected:groupSelectedPlayerDetails,onDone:function(players){
  if(origin!==groupEventId||host!==el()||viewOnly)return;
  if(playersPerEntry===1){if(!singlesRosterEditable())return;try{syncSinglesRoster(players);}catch(e){alert(e.message);return;}}
  groupSelectedPlayerDetails=players;pool=[...new Set(players.map(p=>p.player||p.name).filter(Boolean))];save();render();
 }});
}
function playersManagerReturned(){if(viewOnly)return false;
 if(!window.__scsGroupPlayersReturn)return false;
 window.__scsGroupPlayersReturn=false;
 const names=registry();
 pool=names.filter(n=>{let p=null;try{p=(schedulerState.allPlayers||[]).find(x=>x.name===n)}catch(e){}return !p||p.active!==false});
 save();if(el()){el().hidden=false;render()}return true;
}
function editor(id){if(viewOnly)return false;
 const draftMatch=/^draft:(\d+|new)$/.exec(id);
 if(draftMatch){
  const newTeam=draftMatch[1]==='new',draftIndex=newTeam?teamDrafts.length:Number(draftMatch[1]);if(!Number.isInteger(draftIndex)||draftIndex<0||draftIndex>teamDrafts.length||(!newTeam&&draftIndex===teamDrafts.length))return;
  const old=teamDrafts[draftIndex]||[];
  const used=new Set(teamDrafts.filter((_,i)=>i!==draftIndex).flat().map(n=>String(n).toLowerCase()));
  const names=pool.filter(n=>!used.has(n.toLowerCase()));
  const modal=document.createElement('section');modal.className='scs-tm-entry-modal';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');
  modal.innerHTML='<div class="scs-tm-entry-editor">'+(newTeam?'':'<button type="button" class="scs-tm-entry-close" data-cancel aria-label="Close player assignment">×</button>')+'<h3>Entry '+(draftIndex+1)+' · Assign Players</h3><p>'+(playersPerEntry===1?'Select one player.':'Select two players using the shared player cards.')+'</p>'+entrySlots().map(num=>'<input type="hidden" data-input="'+num+'" value="'+escapeHTML(old[num-1]||'')+'">').join('')+'<div class="scs-tm-entry-player-preview">'+old.map(playerRow).join('')+'</div><div class="scs-tm-import-actions"><button type="button" data-add-next-team disabled>+ Add Team</button><button type="button" class="scs-tm-primary" data-done>Done</button></div><p class="scs-tm-entry-status" role="status"></p></div>';
  if(!window.SCSTeamPicker){console.error('Shared team picker unavailable');return}el().appendChild(modal);if(window.SCSTeamPicker){const picker=document.createElement('div');picker.className='scs-gt-shared-picker';modal.querySelector('.scs-tm-entry-editor p').after(picker);SCSTeamPicker.render(picker,{names,selected:old,max:playersPerEntry,row:playerRow,onChange:a=>{entrySlots().forEach((n,i)=>modal.querySelector('[data-input="'+n+'"]').value=a[i]||'');const selected=a.map(n=>String(n).trim().toLowerCase());modal.querySelector('[data-add-next-team]').disabled=selected.length!==playersPerEntry||selected.some(n=>!n||used.has(n))||new Set(selected).size!==playersPerEntry;}})}const cancel=modal.querySelector('[data-cancel]');if(cancel)cancel.onclick=()=>modal.remove();
  const saveDraft=()=>{const picked=entrySlots().map(n=>modal.querySelector('[data-input="'+n+'"]').value.trim()),error=modal.querySelector('.scs-tm-entry-status');if(picked.some(n=>!n)){error.textContent=playersPerEntry===1?'Select a player.':'Enter both player names to save this team.';return false}if(new Set(picked.map(n=>n.toLowerCase())).size!==playersPerEntry){error.textContent='Choose two different players.';return false}if(picked.some(n=>used.has(n.toLowerCase()))){error.textContent='Player already assigned to another tournament team. Choose an available player.';return false}teamDrafts[draftIndex]=picked;save();return true};
  modal.querySelector('[data-add-next-team]').onclick=()=>{if(modal.querySelector('[data-add-next-team]').disabled||!saveDraft())return;if(teamDrafts.length>=64){modal.querySelector('.scs-tm-entry-status').textContent='Maximum 64 teams.';return}modal.remove();render();editor('draft:new')};
  modal.querySelector('[data-done]').onclick=()=>{if(newTeam&&(playersPerEntry===2||!modal.querySelector('[data-input="1"]').value.trim())){modal.remove();return;}if(!saveDraft())return;modal.remove();render()};
  hydratePlayerCards();modal.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();modal.remove()}});modal.onclick=e=>{if(e.target===modal)modal.remove()};return;
 }
 const [gi,ti]=id.split(':').map(Number);
 if(!Number.isInteger(gi)||!Number.isInteger(ti)||gi<0||ti<0||gi>=config.groups||ti>=config.per)return;
 const old=assignments[id]||[];
 const used=new Set(Object.entries(assignments).filter(([k])=>k!==id).flatMap(([,v])=>v).map(n=>n.toLowerCase()));
 const names=pool.filter(n=>!used.has(n.toLowerCase()));
 const modal=document.createElement('section');modal.className='scs-tm-entry-modal';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');
 const opts=names.map(n=>'<option value="'+escapeHTML(n)+'">'+escapeHTML(n)+'</option>').join('');
 modal.innerHTML='<div class="scs-tm-entry-editor"><button type="button" class="scs-tm-entry-close" data-cancel aria-label="Close player assignment">×</button><h3>Group '+groupLabel(gi)+' · Team '+(ti+1)+' · Assign Players</h3><p>'+(playersPerEntry===1?'Select one player.':'Select two players using the shared player cards.')+'</p>'+entrySlots().map(num=>'<input type="hidden" data-input="'+num+'" value="'+escapeHTML(old[num-1]||'')+'">').join('')+'<div class="scs-tm-entry-player-preview">'+old.map(playerRow).join('')+'</div><div class="scs-tm-import-actions"><button type="button" class="scs-tm-primary" data-done>Done</button></div><p class="scs-tm-entry-status" role="status"></p></div>';
 if(!window.SCSTeamPicker){console.error('Shared team picker unavailable');return}el().appendChild(modal);
 if(window.SCSTeamPicker){const picker=document.createElement('div');modal.querySelector('.scs-tm-entry-editor p').after(picker);SCSTeamPicker.render(picker,{names,selected:old,max:playersPerEntry,row:playerRow,onChange:a=>{entrySlots().forEach((n,i)=>modal.querySelector('[data-input="'+n+'"]').value=a[i]||'')}})}
 modal.querySelector('[data-cancel]').onclick=()=>modal.remove();
 
 modal.querySelector('[data-done]').onclick=()=>{
  const picked=entrySlots().map(n=>modal.querySelector('[data-input="'+n+'"]').value.trim());
  const error=modal.querySelector('.scs-tm-entry-status');
  if(picked.some(n=>!n)||new Set(picked.map(n=>n.toLowerCase())).size!==playersPerEntry){error.textContent=playersPerEntry===1?'Select a player.':'Enter two different players.';return}
  if(picked.some(n=>used.has(n.toLowerCase()))){error.textContent='A player is already assigned to another group team.';return}
  if(started){error.textContent='Teams cannot be changed after the tournament starts.';return}assignments[id]=picked;save();modal.remove();render();
 };
 hydratePlayerCards();
 modal.onclick=e=>{if(e.target===modal)modal.remove()};
}
let startingEvent=false;
function groupStartStatus(text){let node=el()?.querySelector('[data-event-start-status]');if(!node){node=document.createElement('p');node.dataset.eventStartStatus='';node.setAttribute('role','status');el()?.querySelector('[data-start]')?.after(node);}if(node)node.textContent=text;}
async function startTournament(){
 if(window.SCSTournamentEntry?.forParent?.(groupMain)?.role==='admin')return false;
 if(viewOnly){groupStartStatus('Organiser access is required to start this event.');return false;}
 if(started){groupStartStatus('This event is already started. Open Assign & Approve.');return false;}
 if(startingEvent)return false;
  const issues=groupEventSetupIssues();if(issues.length){groupStartStatus('Complete Event setup: '+issues.join(' '));return false;}
 startingEvent=true;const button=el()?.querySelector('[data-start]'),caption=button?.innerHTML;if(button){button.disabled=true;button.textContent='Starting event…';button.setAttribute('aria-busy','true');}groupStartStatus('Confirming courts…');SCSEventCourtPool.refreshControls(el());
 try{await SCSEventCourtPool.prepareStart(el());groupStartStatus('Creating fixtures… Your saved setup is retained.');const result=await startGroupEventRun();if(!result)groupStartStatus('Event was not started. Review the message or confirm Start Event, then retry.');return result;}
 catch(error){groupStartStatus(error.message||'Could not start this event. Your saved setup is retained. Retry.');return false;}
 finally{startingEvent=false;if(button?.isConnected){button.disabled=false;button.innerHTML=caption;button.removeAttribute('aria-busy');}SCSEventCourtPool.refreshControls(el());}
}
async function startGroupEventRun(){if(viewOnly)return false;
 if(!created||!assistComplete(2)||!assistComplete(3)){alert('Complete and confirm event setup first.');return false}
 if(started)return;
 for(let g=0;g<config.groups;g++)for(let t=0;t<groupSizes()[g];t++)if(!Array.isArray(assignments[g+':'+t])||assignments[g+':'+t].length!==playersPerEntry){alert('Assign all teams before starting the tournament.');tab='groups';render();return}
 if(!confirm('Start '+(Number(config.knockouts)>0?'Group Stage + Knockout':'Group Stage')+' with '+courtCount+' court'+(courtCount===1?'':'s')+' and create the group matches?'))return;
 try{
  if(!window.SCSTournamentEngine)throw Error('Tournament engine is unavailable.');
  const generated=await SCSTournamentEngine.run('group-fixtures',{config,assignments,playersPerEntry});
  if(!Array.isArray(generated.matches)||!generated.matches.length)throw Error('No fixtures were generated.');matches=generated.matches;
 }catch(error){
  throw error;
 }
 assignmentSerial=0;workerGroupStandings=Object.create(null);
 started=true;assistMode=false;assistStep=0;tab='event';save();if(window.SCSTournamentLocal)await SCSTournamentLocal.settled();render();return true;
}
function groupCourtIds(){return SCSEventCourtPool.ids({courtCount,courtNumbers:eventCourtNumbers});}
function teamBusy(team){return matches.some(m=>['assigned','playing','score_ready'].includes(m.status)&&(m.a===team||m.b===team))}
function groupSchedulingState(){return {_scsCloudTournamentId:cloudTournamentId,_scsClientTournamentId:clientTournamentId,_scsGroupEventId:groupEventId,_scsParentTournamentId:groupMain?._scsClientTournamentId||groupMain?.id,title,playersPerEntry,started,matches,assignments,courtCount,courtNumbers:eventCourtNumbers};}
function rankMatches(){const ordered=SCSTournamentOrder.forEvent(groupSchedulingState());return {available:ordered.filter(x=>!x.reason).map(x=>x.m),ranked:ordered.map(x=>({m:x.m,reason:x.reason,order:x.order}))};}
function groupCompletedScore(m){
 const sc=m.score;
 if(!sc)return '';
 if(typeof sc==='string')return sc;
 const sets=Array.isArray(sc.completedSets)?sc.completedSets:(Array.isArray(sc.sets)?sc.sets:[]);
 if(sets.length)return sets.map(set=>{
  if(Array.isArray(set.score))return set.score.join('–');
  const a=set.a??set.left,b=set.b??set.right;
  return a!=null&&b!=null?a+'–'+b:'';
 }).filter(Boolean).join('  |  ');
 return Array.isArray(sc.currentScore)?sc.currentScore.join('–'):'';
}
let eventAssignmentStage='group',eventAssignmentSessions=[],eventAssignmentCards=[],eventAssignmentRefreshing=false;
const eventStageScopes=new Map();
function setStageScope(stage,id=groupEventId){if(stage===null){eventStageScopes.delete(String(id));return;}eventStageScopes.set(String(id),String(stage));eventAssignmentStage=stage==='group'?'group':String(stage);}
function eventStageTabs(selected,assignment){
 const scope=eventStageScopes.get(String(groupEventId));if(scope!==undefined||Number(config.knockouts)>1)return '';
 const choices=assignment?[['all','All'],['group','Group']]:[['group','Group']];
 for(let i=0;i<Math.max(1,Math.min(2,Number(config.knockouts)||1));i++)choices.push([String(i),Number(config.knockouts)===2?(i===0?'KO 1':'KO 2'):'Knockout']);
 return '<nav class="scs-results-pages scs-event-stage-tabs" style="--stage-count:'+choices.length+'" aria-label="'+(assignment?'Assignment stages':'Draw and results stages')+'">'+choices.map(([key,label])=>'<button type="button" data-event-stage="'+key+'" data-event-stage-mode="'+(assignment?'match':'draw')+'" aria-pressed="'+(String(selected)===key)+'" class="'+(String(selected)===key?'active':'')+'">'+label+'</button>').join('')+'</nav>';
}
async function openEventStage(stage,mode){eventHomePage=false;const navigation=ScsApi.events.navigationVersion?.();
 if(stage==='choose'){const next=await ScsApi.events.chooseEventStage({title},{config});if(next===null)return;stage=next;setStageScope(stage);}
 if(eventStageScopes.has(String(groupEventId))&&stage==='all')stage=eventStageScopes.get(String(groupEventId));
 if(eventStageScopes.has(String(groupEventId))&&stage!=='all')setStageScope(stage);
 if(mode==='match'&&(stage==='all'||stage==='group')){eventAssignmentStage=stage;tab='match';groupHome=false;if(el())el().hidden=false;render();if(stage==='all')await refreshEventAssignments();return;}
 if(stage==='group'){resultsPage='group';tab='main';groupHome=false;if(el())el().hidden=false;render();return;}
 matrixSection='knockout-'+Number(stage);resultsPage='knockout';
 if(!groupKnockoutReady({started,matches})){tab='main';render();return;}
 const opened=await groupKnockoutOpen(Number(stage),mode==='match'?'match':'flowchart');
 if(!opened||navigation!==ScsApi.events.navigationVersion?.())return false;
 if(mode==='match'){await new Promise(resolve=>requestAnimationFrame(resolve));await window.SCSEventCourtPool?.whenReady(document.getElementById('scsTournamentOverlay'));if(navigation!==ScsApi.events.navigationVersion?.())return false;window.SCSTournament?.switchTournamentTab('match');await new Promise(resolve=>requestAnimationFrame(resolve));}
 return true;
}
async function refreshEventAssignments(){
 if(eventAssignmentRefreshing)return;eventAssignmentRefreshing=true;const before=JSON.stringify(eventAssignmentSessions);
 const event=groupEventId,club=typeof getMyClub==='function'?getMyClub()?.id:null;
 try{if(club&&typeof sbGet==='function'){const rows=await sbGet('sessions','club_id=eq.'+club+'&status=in.(live,completed)&started_by=eq.__SCS_TOURNAMENT_COURT_CENTER__&order=updated_at.desc&select=id,status,club_id,started_by,rounds_data,updated_at');if(groupEventId!==event)return;eventAssignmentSessions=rows||[];}}
 catch(error){console.warn('Event assignment refresh:',error);}
 finally{eventAssignmentRefreshing=false;}
 if(JSON.stringify(eventAssignmentSessions)!==before&&el()&&!groupHome&&tab==='match'&&eventAssignmentStage==='all'){if(window.ScsApi?.loading)ScsApi.loading.preserve(el(),render);else render();}
}
const instanceTimer=setInterval(()=>{if(!document.hidden&&el()&&!el().hidden&&!groupHome&&tab==='match'&&eventAssignmentStage==='all')refreshEventAssignments();},300000);
function allEventAssignments(){
 const event={id:groupEventId,title,format:'group'},state={...JSON.parse(localStorage.getItem(groupEventKey(groupEventId))||'{}'),matches,assignments,playersPerEntry,started,courtCount,courtNumbers:groupCourtIds()},states=[{event,state}];
 for(let i=0;i<Math.max(1,Math.min(2,Number(config.knockouts)||1));i++){const saved=JSON.parse(localStorage.getItem('scs_group_knockout_'+groupEventId+'_'+i)||'null');if(saved?.live)states.push({event,state:saved});}
 const options={events:[event],courtCount:groupMain?.courtCount||courtCount,courtAllocations:groupMain?.courtAllocations||{},eventCourtLimits:groupMain?.eventCourtLimits||{},aliases:[groupMain?.id,groupMain?._scsClientTournamentId].filter(Boolean)};
 const local=window.SCSCourtCenter?.localSession?.(),sessions=local?[...eventAssignmentSessions,local]:eventAssignmentSessions;
 const ranked=SCSTournamentCourts.assignmentModel(options,states,sessions);
 eventAssignmentCards=SCSTournamentCourts.matchList(options,states,sessions,ranked.items).filter(m=>m.status==='approval'||!m.assigned&&['ready','waiting'].includes(m.status));
 return '<section class="scs-assignment-control-card"><div class="scs-tm-live-center-head"><div><h3>Event courts</h3><p>Shared across this event’s stages</p></div><div class="scs-tm-court-picker"><button type="button" data-courts="-1" aria-label="Fewer courts">−</button><b>'+courtCount+'</b><button type="button" data-courts="1" aria-label="More courts">+</button></div></div></section>'+['approval','ready','waiting'].map(status=>{const list=eventAssignmentCards.filter(m=>m.status===status);return '<section class="scs-assignment-section"><h3>'+({approval:'Under approval',ready:'To be assigned',waiting:'Not ready'}[status])+' <span>'+list.length+'</span></h3>'+(list.length?list.map(m=>(status==='approval'?SCSSharedMatchCenter.matchCard:SCSSharedMatchCenter.upcomingCard)({status:m.status,title:[title,m.stage!=null?(Number(config.knockouts)===2?(Number(m.stage)===0?'KO 1':'KO 2'):'Knockout'):'Group Stage',m.heading.replace(/^Knockout\s+\d+\s*·\s*/i,''),'Match '+m.matchId].join(' · '),pairs:m.pairs,leftLabel:m.labels?.[0],rightLabel:m.labels?.[1],score:m.score,winner:m.winner,note:m.reason,action:!viewOnly&&status!=='waiting'?'data-event-match-action="'+escapeHTML(m.key)+'"':'',actionLabel:status==='approval'?'Review result':'Assign + Start'})).join(''):'<p class="scs-assignment-empty">'+({approval:'No results awaiting approval.',ready:'No matches ready to assign.',waiting:'No matches waiting for earlier results.'}[status])+'</p>')+'</section>';}).join('');
}
function matchCenter(){
 if(eventAssignmentStage==='all')return eventStageTabs('all',true)+allEventAssignments();
 if(!started){const operations=window.SCSTournamentEntry?.forParent?.(groupMain)?.role==='event';return operations&&!viewOnly?allEventAssignments()+card('Event not started','<p>Start the event from the Event page before assigning matches.</p><button type="button" data-event-setup>Event →</button>'):card('Event not started','<p>Start the event from Event setup to assign courts.</p><button type="button" data-event-setup>Event setup →</button>');}
 const ordered=rankMatches().ranked,priority=new Map(ordered.map((x,i)=>[x.m.id,i])),waitingReasons=new Map(ordered.map(x=>[x.m.id,x.reason]));
 const courts=Array.from({length:courtCount},(_,i)=>{
  const n=groupCourtIds()[i],m=matches.find(x=>x.court===n&&x.status!=='approved');
  if(!m)return {number:n};
  const ready=m.status==='score_ready',playing=m.status==='playing';
  const sets=m.score&&m.score.completedSets;
  const serving=m.score&&m.score.finished!==true&&Array.isArray(m.score.names)&&Number.isInteger(m.score.server)?m.score.names[m.score.server]||'':'';
  return {number:n,playerRenderer:groupMatchPlayer,match:{management:viewOnly?null:{tournamentId:cloudTournamentId,matchKey:String(m.id)},status:ready?'AWAITING APPROVAL':playing?'IN PROGRESS':'ASSIGNED (Not Started)',label:groupMatchNumber(m)+' · Group '+groupLabel(m.group),groupIndex:m.group,left:assignments[m.a]||[],right:assignments[m.b]||[],ready,started:playing||ready,scoreData:m.score,score:Array.isArray(sets)?sets.map(set=>(set.score||[]).join('–')).join(' | '):'',server:serving,winner:m.winner==='L'?'left':m.winner==='R'?'right':null,scoreboardAction:ready&&SCSSharedMatchCenter.hasDetailedScore(m.score)?'data-group-approval-view="'+escapeHTML(m.id)+'"':'',action:ready?'data-approve="'+escapeHTML(m.id)+'"':playing?'data-score="'+escapeHTML(m.id)+'"':'data-start-match="'+escapeHTML(m.id)+'"',actionLabel:ready?'Approve Result':playing?'View Score':'Start Match',cardAction:'data-group-court-card="'+escapeHTML(m.id)+'"'}};
 });
 const pending=matches.filter(m=>m.status==='pending'&&!m.court);
 const done=matches.filter(m=>m.status==='approved');
 const underApproval=matches.filter(m=>m.status==='score_ready');
 const groupScoreCard=m=>({number:groupMatchNumber(m),left:(assignments[m.a]||[]).join(' / '),right:(assignments[m.b]||[]).join(' / '),leftPlayers:assignments[m.a]||[],rightPlayers:assignments[m.b]||[],playerRenderer:groupMatchPlayer,scoreData:m.score,score:groupCompletedScore(m),winner:m.winner==='L'?'left':m.winner==='R'?'right':null,action:SCSSharedMatchCenter.hasDetailedScore(m.score)?'data-group-completed-score="'+escapeHTML(m.id)+'"':'',actionLabel:SCSSharedMatchCenter.hasDetailedScore(m.score)?'View Scoreboard':'',cardAction:SCSSharedMatchCenter.hasDetailedScore(m.score)?'data-group-completed-card="'+escapeHTML(m.id)+'"':''});
 return eventStageTabs('group',true)+'<div class="scs-tm-unified-match-center">'+SCSSharedMatchCenter.panel({matchCards:true,approvalScope:[groupMain?._scsCloudTournamentId,groupMain?.id,cloudTournamentId],eventTitle:title,courtCount,courts,upcomingOnly:true,orderedWaiting:true,tab:matchTab,hideRanking:true,assigning:null,ranking:standings(),
  waiting:pending.sort((a,b)=>(priority.get(a.id)??99999)-(priority.get(b.id)??99999)).map(m=>({matchStatus:waitingReasons.get(m.id)?'waiting':'ready',number:groupMatchNumber(m),groupIndex:m.group,heading:'Group '+groupLabel(m.group),left:(assignments[m.a]||[]).join(' / '),right:(assignments[m.b]||[]).join(' / '),label:m.court?'Assigned · Court '+m.court:waitingReasons.get(m.id)||'Assign + Start',assigned:!!m.court,action:!viewOnly&&!m.court&&m.status==='pending'&&!waitingReasons.get(m.id)?'data-assign="'+escapeHTML(m.id)+'"':''})),
  underApproval:underApproval.map(m=>({...groupScoreCard(m),scoreboardAction:SCSSharedMatchCenter.hasDetailedScore(m.score)?'data-group-approval-view="'+escapeHTML(m.id)+'"':'',action:viewOnly?'':'data-approve="'+escapeHTML(m.id)+'"',actionLabel:'Approve Result',cardAction:''})),completed:done.map(groupScoreCard),
  attrs:{change:n=>'data-courts="'+n+'"',choose:n=>'data-choose-court="'+n+'"',cancel:'data-cancel-court',tab:id=>'data-match-tab="'+id+'"'}
 })+'</div>';
}
function tournamentMatches(){
 if(!started)return card('Matches','Start the tournament to generate fixtures.');
 const selected=String(matchesSection||'group-0');
 const sections=Array.from({length:config.groups},(_,g)=>'<button type="button" data-group-matches-section="group-'+g+'" class="'+(selected==='group-'+g?'active':'')+'">Group '+groupLabel(g)+'</button>').join('');
 const knockoutTabs=Array.from({length:Math.max(1,Math.min(2,Number(config.knockouts)||1))},(_,i)=>'<button type="button" data-group-matches-section="knockout-'+i+'" class="'+(selected==='knockout-'+i?'active':'')+'">'+(config.knockouts===2?(i===0?'KO 1':'KO 2'):'Knockout')+'</button>').join('');
 const tabs='<nav class="scs-gt-matrix-tabs scs-gt-matches-tabs" aria-label="Match groups">'+sections+knockoutTabs+'</nav>';
 const categories=[['all','All'],['finished','Finished'],['live','Live'],['not-started','Not Started']];
 const filters='<nav class="scs-gt-matrix-tabs scs-gt-match-status-tabs" aria-label="Match status">'+categories.map(([id,label])=>'<button type="button" data-group-matches-status="'+id+'" class="'+(matchesStatus===id?'active':'')+'">'+label+'</button>').join('')+'</nav>';
 if(selected.startsWith('knockout-'))return '<section class="scs-gt-generated-fixtures"><h3>Generated Matches</h3>'+tabs+filters+'<p class="scs-gt-empty">Knockout fixtures are not yet generated. Results will appear when the knockout stage is implemented.</p></section>';
 const g=Math.max(0,Math.min(config.groups-1,Number(selected.slice(6))||0));
 const ordered=rankMatches().ranked,priority=new Map(ordered.map((x,i)=>[x.m.id,i])),waitingReasons=new Map(ordered.map(x=>[x.m.id,x.reason]));
 const groupMatches=matches.filter(m=>Number(m.group)===g).filter(m=>{
  if(matchesStatus==='finished')return m.status==='approved';
  if(matchesStatus==='live')return m.status==='playing'||m.status==='score_ready'||Boolean(m.court&&m.status!=='approved');
  if(matchesStatus==='not-started')return m.status==='pending'&&!m.court;
  return true;
 }).sort((a,b)=>(priority.get(a.id)??99999)-(priority.get(b.id)??99999));
 return '<section class="scs-gt-generated-fixtures"><h3>Generated Matches</h3>'+tabs+filters+'<section class="scs-ko-fixture-round"><h4>Group '+groupLabel(g)+' · '+groupMatches.length+' matches</h4>'+(groupMatches.length?groupMatches.map(m=>{
  const left=assignments[m.a]||[],right=assignments[m.b]||[];
  const match={number:groupMatchNumber(m),title:groupMatchNumber(m),left:left.join(' / '),right:right.join(' / '),leftPlayers:left,rightPlayers:right,playerRenderer:groupMatchPlayer,scoreData:m.score,score:groupCompletedScore(m),winner:m.winner==='L'?'left':m.winner==='R'?'right':null};
  let matchCard=SCSSharedMatchCenter.completed(match);
  if(m.status!=='approved')matchCard=matchCard.replace('<span class="scs-tm-completed-check">✓</span>','<span class="scs-ko-fixture-pending">○</span>');
  let actions=m.status==='approved'&&SCSSharedMatchCenter.hasDetailedScore(m.score)?'<button type="button" data-group-completed-score="'+escapeHTML(m.id)+'">View Scoreboard</button>':'';
  if(!viewOnly&&m.status==='pending'&&!m.court)actions='<button type="button" data-assign="'+escapeHTML(m.id)+'">Assign Court</button>';
  if(m.court&&m.status!=='approved')actions='<span>Assigned to Court '+escapeHTML(String(m.court))+'</span>';
  if(!viewOnly&&m.status==='score_ready'&&m.score?.finished)actions+='<button type="button" data-approve="'+escapeHTML(m.id)+'">Approve Result</button>';
  const cardAction=m.status==='approved'&&SCSSharedMatchCenter.hasDetailedScore(m.score)?' role="button" tabindex="0" data-group-completed-card="'+escapeHTML(m.id)+'"':'';
  return '<div class="scs-ko-fixture-card scs-team-match-shell" data-match-id="'+escapeHTML(m.id)+'"'+cardAction+'>'+matchCard+(actions?'<div class="scs-ko-fixture-actions">'+actions+'</div>':'')+'</div>';
 }).join(''):'<p class="scs-gt-empty">No matches in this category.</p>')+'</section></section>';
}
function standings(){
 if(started&&!SCSTournamentEngine.cached('group-standings',{config,matches,group:0,_displayEventId:cloudTournamentId||null}))return '<p role="status">Connect to load official standings.</p>';
 return Array.from({length:config.groups},(_,g)=>'<section class="scs-gt-standings-summary"><h4>Group '+groupLabel(g)+'</h4>'+groupResults(g).map((t,i)=>'<p>'+(i+1)+'. '+(assignments[t.id]||[]).map(escapeHTML).join(' / ')+' · W '+t.w+' · GD '+(t.gw-t.gl)+' · PD '+(t.pf-t.pa)+'</p>').join('')+'</section>').join('');
}

// Shared Group Chart presentation: display existing fixtures, outcomes and official statistics.
function groupMatrixTableMarkup(model,interactive=false){
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const teams=model.teams||[],matches=model.matches||[],stats=model.stats||[];
 const statPair=(a,b)=>a==null||b==null?'—':esc(a)+'–'+esc(b);
 const labels=['W–L','Sets W–L','Rally F–A','Point diff.','Rank'];
 const index=new Map();for(const m of matches){if(m.a===m.b)continue;const key=JSON.stringify([m.a,m.b]);if(!index.has(key))index.set(key,m);}
 const byId=new Map(stats.map(r=>[r.id,r]));
 return '<div class="scs-team-matrix-scroll"><table class="scs-team-matrix-table" aria-label="'+esc(model.title||'Group Chart')+'"><thead><tr><th class="scs-team-matrix-sticky" scope="col">Team</th>'+teams.map(t=>'<th scope="col" style="--matrix-accent:#395d91">'+esc(t.name)+'</th>').join('')+labels.map(t=>'<th scope="col">'+t+'</th>').join('')+'</tr></thead><tbody>'+teams.map(a=>{
  const r=byId.get(a.id);
  return '<tr><th scope="row" class="scs-team-matrix-sticky" style="--matrix-accent:#395d91">'+esc(a.name)+'</th>'+teams.map(b=>{
   if(a.id===b.id)return '<td class="scs-team-matrix-self">╲</td>';
   const m=index.get(JSON.stringify([a.id,b.id]))||index.get(JSON.stringify([b.id,a.id]));if(!m)return '<td>—</td>';
   const done=m.status==='approved'&&['L','R'].includes(m.winner),won=done&&(m.winner==='L'?m.a:m.b)===a.id;
   const tag=interactive?'button':'div',action=interactive?' type="button" data-group-matrix-match="'+esc(m.id)+'"':'';
   return '<td><'+tag+action+' class="scs-team-matrix-cell" data-result="'+(done?(won?'won':'lost'):'pending')+'"><small>'+esc(m.label)+'</small><strong>'+(done?(won?'Won':'Lost'):m.status==='pending'?'Pending':'In progress')+'</strong><span>'+(done?(won?'1–0':'0–1'):'0–0')+'</span></'+tag+'></td>';
  }).join('')+'<td>'+statPair(r?.w,r?.l)+'</td><td>'+statPair(r?.gw,r?.gl)+'</td><td>'+statPair(r?.pf,r?.pa)+'</td><td>'+esc(r?.pd??'—')+'</td><td>'+esc(r?.rank??'—')+'</td></tr>';
 }).join('')+'</tbody></table></div>';
}

// Same matrix classes and bottom-sheet UI as Team Tournament; per-group fixtures.
function groupMatrix(onlyGroup=null,hideTabs=false){
 const sections=Array.from({length:config.groups},(_,g)=>'<button type="button" data-group-matrix-section="group-'+g+'" class="'+(matrixSection==='group-'+g?'active':'')+'">Group '+groupLabel(g)+'</button>').join('');
 const knockoutTabs=Array.from({length:Math.max(1,Math.min(2,Number(config.knockouts)||1))},(_,i)=>'<button type="button" data-group-matrix-section="knockout-'+i+'" class="'+(matrixSection==='knockout-'+i?'active':'')+'">'+(config.knockouts===2?(i===0?'KO 1':'KO 2'):'Knockout')+'</button>').join('');
 const selected=String(matrixSection||'group-0');
 const tabs=hideTabs?'':'<nav class="scs-gt-matrix-tabs" aria-label="Matrix stages">'+sections+knockoutTabs+'</nav>';
 if(onlyGroup===null&&selected.startsWith('knockout-')){
  const idx=Number(selected.slice(9))||0;
  const qualifiers=idx===0?config.top:config.bottom;
  return '<section class="scs-team-matrix"><h3>Results Matrix</h3>'+tabs+groupKnockoutPreview(idx)+'</section>';
 }
 const g=Math.max(0,Math.min(config.groups-1,onlyGroup===null?(Number(selected.slice(6))||0):onlyGroup));
 return '<section class="scs-team-matrix"><h3>Round-robin results matrix</h3>'+tabs+'<p>Rank: match wins → set difference → rally point difference → head-to-head (when applicable). Swipe horizontally; tap a match for results.</p>'+[g].map(g=>{
  const ids=Array.from({length:config.per},(_,i)=>g+':'+i).filter(id=>Array.isArray(assignments[id])&&assignments[id].some(Boolean));
  const rows=groupResults(g),stats=ids.map(id=>{const i=rows.findIndex(r=>r.id===id),r=rows[i];return {id,w:r?.w||0,l:r?.l||0,gw:r?.gw||0,gl:r?.gl||0,pf:r?.pf||0,pa:r?.pa||0,pd:(r?.pf||0)-(r?.pa||0),rank:i>=0?i+1:null};});
  const label=id=>(assignments[id]||[]).filter(Boolean).join(' / ')||'Team '+(Number(id.split(':')[1])+1);
  const model={title:'Group '+groupLabel(g),teams:ids.map(id=>({id,name:label(id)})),matches:matches.filter(m=>Number(m.group)===g).map(m=>({...m,label:groupMatchNumber(m)})),stats};
  return '<h4>Group '+groupLabel(g)+'</h4>'+groupMatrixTableMarkup(model,true);
 }).join('')+'</section>';
}
function rememberResultExpanded(key,expanded){resultsExpanded[key]=expanded}
function resultDisclosure(key,label,content){
 const open=resultsExpanded[key]!==false;
 return '<details class="scs-group-result-card" data-result-card="'+escapeHTML(key)+'" '+(open?'open ':'')+'ontoggle="SCSGroupTournament.rememberResultExpanded(\''+escapeHTML(key)+'\',this.open)"><summary>'+escapeHTML(label)+'<span class="scs-result-chevron" aria-hidden="true">⌄</span></summary><div class="scs-group-result-content">'+content+'</div></details>';
}
function combinedGroupResults(){
 resultsGroup=Math.max(0,Math.min(Number(config.groups)-1,resultsGroup));
 const top=eventStageTabs(resultsPage==='group'?'group':String(Number(matrixSection.split('-')[1])||0),false);
 if(resultsPage==='knockout'){
  const count=Math.max(1,Math.min(2,Number(config.knockouts)||1)),stage=String(matrixSection).startsWith('knockout-')?Math.max(0,Math.min(count-1,Number(String(matrixSection).slice(9))||0)):0;
  const tabs=count===2?'<nav class="scs-gt-matrix-tabs" aria-label="Knockout stages">'+[0,1].map(i=>'<button type="button" data-results-knockout="'+i+'" class="'+(stage===i?'active':'')+'">'+(i===0?'KO 1':'KO 2')+'</button>').join('')+'</nav>':'';
  return top+'<section data-results-knockout-page>'+groupKnockoutPreview(stage)+'</section>';
 }
 const tabs='<label class="scs-results-group-selector"><span class="scs-results-selector-label">Select group</span><select data-results-group-select aria-label="Select group">'+Array.from({length:config.groups},(_,g)=>{const count=Array.from({length:config.per},(_,i)=>assignments[g+':'+i]).filter(pair=>Array.isArray(pair)&&pair.filter(Boolean).length===2).length;return '<option value="'+g+'" '+(g===resultsGroup?'selected':'')+'>Group '+groupLabel(g)+' · '+count+' teams</option>'}).join('')+'</select></label>';
 const holder=document.createElement('div');holder.innerHTML=groups(resultsGroup,true);const position=holder.firstElementChild;position?.querySelector(':scope>h3')?.remove();
 const chart=document.createElement('div');chart.innerHTML=groupMatrix(resultsGroup,true);chart.querySelector(':scope>section>h3')?.remove();
 const finished=matches.filter(m=>m.status==='approved'&&Number(m.group)===resultsGroup);
 const finishedCards=finished.map(m=>SCSSharedMatchCenter.matchCard({status:'finished',eventTitle:title,stage:'Group '+groupLabel(m.group),number:groupMatchNumber(m),leftPlayers:assignments[m.a]||[],rightPlayers:assignments[m.b]||[],score:m.score||groupCompletedScore(m),winner:m.winner==='L'?'left':m.winner==='R'?'right':null,action:SCSSharedMatchCenter.hasDetailedScore(m.score)?'data-group-completed-score="'+escapeHTML(m.id)+'"':'',actionLabel:'View Scoreboard',cardAction:SCSSharedMatchCenter.hasDetailedScore(m.score)?'data-group-completed-card="'+escapeHTML(m.id)+'"':''})).join('')||'<p>No finished matches in this group yet.</p>';
 return top+'<section data-results-group-page>'+tabs+resultDisclosure('positions-'+resultsGroup,'Teams Position',position?position.innerHTML:'')+resultDisclosure('chart-'+resultsGroup,'Group Chart',chart.innerHTML)+resultDisclosure('finished-'+resultsGroup,'Finished Matches · '+finished.length,finishedCards)+'</section>';
}
function showGroupMatrixMatch(id){
 const m=matches.find(x=>String(x.id)===String(id)),host=el();if(!m||!host)return;
 matrixSheetCleanup?.();host.querySelector('.scs-team-matrix-overlay')?.remove();
 const left=(assignments[m.a]||[]).join(' / '),right=(assignments[m.b]||[]).join(' / ');
 const status={pending:'Not started',assigned:'Assigned',playing:'In progress',score_ready:'Awaiting approval',approved:'Completed'}[m.status]||'Match';
 const leftPlayers=assignments[m.a]||[],rightPlayers=assignments[m.b]||[];
 let resultCard=SCSSharedMatchCenter.completed({number:groupMatchNumber(m),title:groupMatchNumber(m)+' · Group '+groupLabel(m.group)+' · '+status,left,right,leftPlayers,rightPlayers,playerRenderer:groupMatchPlayer,scoreData:m.score,score:groupCompletedScore(m),winner:m.winner==='L'?'left':m.winner==='R'?'right':null,action:SCSSharedMatchCenter.hasDetailedScore(m.score)?'data-matrix-score':'',actionLabel:'View Scoreboard'});
 if(m.status!=='approved')resultCard=resultCard.replace('<span class="scs-tm-completed-check">✓</span>','<span class="scs-ko-fixture-pending">○</span>');
 const overlay=document.createElement('div');overlay.className='scs-team-matrix-overlay';
 overlay.innerHTML='<div class="scs-team-matrix-backdrop" data-group-matrix-dismiss></div><section class="scs-team-matrix-bottom-sheet scs-group-matrix-sheet" role="dialog" aria-modal="true" aria-label="Match details"><div class="scs-team-matrix-sheet-content scs-group-matrix-result">'+resultCard+'</div></section>';
 const closeButton=document.createElement('button');closeButton.type='button';closeButton.className='scs-group-matrix-close';closeButton.setAttribute('data-group-matrix-dismiss','');closeButton.setAttribute('aria-label','Close match details');closeButton.textContent='✕';overlay.querySelector('.scs-tm-completed-title').appendChild(closeButton);
 host.appendChild(overlay);hydratePlayerCards();
 const close=()=>{overlay.remove();document.removeEventListener('keydown',onKey);if(matrixSheetCleanup===close)matrixSheetCleanup=null;};matrixSheetCleanup=close;
 const onKey=e=>{if(e.key==='Escape')close()};document.addEventListener('keydown',onKey);
 overlay.querySelectorAll('[data-group-matrix-dismiss]').forEach(x=>x.addEventListener('click',close));
 overlay.querySelector('[data-matrix-score]')?.addEventListener('click',()=>{if(!window.SCSScoring?.openCompleted)return;host.hidden=true;try{SCSScoring.openCompleted(m.score,()=>{host.hidden=false});close()}catch(err){host.hidden=false;console.error(err)}});
 let y=0;const sheet=overlay.querySelector('.scs-team-matrix-bottom-sheet');sheet.addEventListener('touchstart',e=>{y=e.touches[0].clientY},{passive:true});sheet.addEventListener('touchend',e=>{if(e.changedTouches[0].clientY-y>110&&overlay.querySelector('.scs-team-matrix-sheet-content').scrollTop===0)close()},{passive:true});
 closeButton.focus();
}

function startMatch(id){if(!started)return false;if(viewOnly)return false;const m=matches.find(x=>x.id===id);if(!m||m.status!=='assigned')return;m.scoringRules=JSON.parse(JSON.stringify(groupEventRules()));m.status='playing';m.startedAt=m.startedAt||Date.now();save();render()}
function scoreMatch(id){if(!started)return false;if(viewOnly)return false;const m=matches.find(x=>x.id===id);if(!m||m.status!=='playing')return;if(!window.SCSScoring||!SCSScoring.openGroupMatch){alert('Scoreboard is unavailable.');return}el().hidden=true;SCSScoring.openGroupMatch({sessionId:'local-group-'+id,serverRef:{tournamentId:cloudTournamentId,matchKey:id},tournament:true,round:1,court:m.court,pair1:assignments[m.a],pair2:assignments[m.b],courtCenter:true,groupId:id,scoringRules:m.scoringRules||groupEventRules(),game:{score:m.score||null}},()=>{if(el())el().hidden=false;})}
function scoreUpdate(id,score,winner){if(viewOnly)return false;const m=matches.find(x=>x.id===id);if(!m||!['playing','score_ready'].includes(m.status))return false;m.score=score;if(winner){m.winner=winner;m.status=window.SCSLiveMatches?'playing':'score_ready'}save();render();return true}
async function approveMatch(id){if(viewOnly)return false;const m=matches.find(x=>x.id===id);if(!m||m.status!=='score_ready'||!['L','R'].includes(m.winner)||!m.score||!m.score.finished)return;try{if(!window.SCSTournamentEngine)throw Error('Tournament engine is unavailable.');if(window.SCSLiveMatches){if(!await SCSLiveMatches.enabled())throw Error('Connect to the match-sync service before approving.');const remote=await SCSLiveMatches.submittedMatch(cloudTournamentId,id);if(JSON.stringify([assignments[m.a],assignments[m.b]])!==JSON.stringify([remote.data.pair1,remote.data.pair2]))throw Error('The fixture players changed. Refresh before approving.');await SCSTournamentLocal.approveLiveMatch(remote);m.score=JSON.parse(JSON.stringify(remote.data.score));m.winner=remote.data.winner;}const approved=await SCSTournamentEngine.run('approve-result',{score:m.score,winner:m.winner,left:m.a,right:m.b});m.status=approved.status}catch(error){alert(error.message||'Could not approve this result.');return}m.completedOrder=++assignmentSerial;m.completedCourt=m.court;m.court=null;workerGroupStandings=Object.create(null);await refreshWorkerGroupStandings(false);save();render();}
function assignCourt(id,flow){
 if(!cloudTournamentId){cloudTournamentId=crypto.randomUUID();save();}
 if(viewOnly||!started||!window.SCSEventCourtPool?.ready(el()))return false;
 const m=matches.find(x=>x.id===id);
 if(!m||m.court||m.status!=='pending'||viewOnly)return;
 const unavailable=SCSTournamentOrder.check(groupSchedulingState(),id);if(unavailable){alert(unavailable);return false;}
 if(teamBusy(m.a)||teamBusy(m.b)){alert('A team is already assigned to another court.');return}
 if(!window.SCSCourtAssignmentPopup?.open){console.error('Shared court assignment popup unavailable');return}
 return SCSCourtAssignmentPopup.open({startOnAssign:true,title:groupMatchNumber(m)+' · Group '+groupLabel(m.group),onClose:flow?.onClose,scoringRules:groupEventRules(),
  loadScoringPassword:()=>window.scsMatchScoringPassword('get',cloudTournamentId,m.id),
  saveScoringPassword:value=>window.scsMatchScoringPassword('set',cloudTournamentId,m.id,value),
  courts:groupCourtIds().map(n=>({number:n,occupied:matches.some(x=>x.court===n&&x.status!=='approved')})),
  onChoose:async (n,override)=>{
   await window.SCSEventEditor?.assignmentCheck?.({_scsCloudTournamentId:cloudTournamentId,_scsGroupEventId:groupEventId,_scsParentTournamentId:groupMain?._scsClientTournamentId||groupMain?.id});await SCSEventCourtPool.verifyAssignment(el(),n);
   if(viewOnly||!started)return false;
   if(SCSTournamentOrder.check(groupSchedulingState(),id)||!groupCourtIds().includes(n)||m.status!=='pending'||m.court||teamBusy(m.a)||teamBusy(m.b)||matches.some(x=>x.court===n&&x.status!=='approved'))return false;
   m.court=n;m.status='playing';m.scoringRules=JSON.parse(JSON.stringify(override||groupEventRules()));m.startedAt=Date.now();m.assignedOrder=++assignmentSerial;assigningMatch=null;save();render();if(flow?.afterAssign)await flow.afterAssign();return await SCSTournamentScores.publishAssignment({tournamentId:cloudTournamentId,matchKey:m.id});
  }
 });
}
// Group Assist uses existing player, setup, group assignment and match cards.
// The local group record is a draft until Step 4 confirms it.
function groupAssistPublished(){return !!window.SCSTournamentLocal?.isPublishedEvent?.({_scsCloudTournamentId:cloudTournamentId});}
function groupAssistStart(){if(window.SCSTournamentEntry?.forParent?.(groupMain)?.destination==='overview')return !started&&groupAssistPublished()?'<p class="scs-assist-published">✓ Published to server. Ready to open in Run Event.</p>':'';return groupAssistPublished()&&!started?'<p class="scs-assist-published" role="status"><span aria-hidden="true">✓</span>Published to server. Ready to start.</p><button type="button" class="scs-gt-primary scs-assist-start" data-start><span class="scs-assist-play" aria-hidden="true"></span><span class="scs-assist-start-label">Start Event <span aria-hidden="true">→</span></span></button>':'';}
function knockoutLayoutSignature(){const parts=[Number(config.groups),Number(config.per),Number(config.knockouts),Number(config.top),Number(config.bottom),'cross-rank-v1'];if(overallQualification())parts.push('overall');if(new Set(groupSizes()).size>1)parts.push(groupSizes());return JSON.stringify(parts);}
function knockoutLayoutSaved(stage){try{return JSON.parse(localStorage.getItem('scs_group_knockout_'+groupEventId+'_'+stage)||'null');}catch(_){return null;}}
function knockoutLayoutActivity(stage){
 const d=knockoutLayoutSaved(stage);if(!d)return {locked:false,assigned:false};
 const id=d._scsCloudTournamentId,published=!!window.SCSTournamentLocal?.isPublishedEvent(d);
 const live=(window.SCSLiveMatches?.values?.()||[]).filter(m=>id&&m.tournament_id===id);
 const sessions=(eventAssignmentSessions||[]).flatMap(s=>s.rounds_data||[]).filter(r=>id&&r.tournament?._scsCloudTournamentId===id);
 const rows=[...live,...(published?(d.matchCenterQueue||[]):[]),...sessions.flatMap(r=>[r,...(r.games||[])])];
 const startedRow=m=>!!(m.started_at||m.start_time||m.score?.finished||['playing','scoring','submitted','approved','scored','completed','complete','score_ready'].includes(String(m.status||m.score_status||'').toLowerCase()));
 return {locked:!!(Object.keys(d.results||{}).length||rows.some(startedRow)||Object.values(d.matchScores||{}).some(sc=>sc?.finished||sc?.completedSets?.length||sc?.currentScore?.some(n=>Number(n)>0))),assigned:rows.some(m=>m.court||m.court_number||m.status==='assigned')};
}
function layoutSeedPositions(stage){const cached=layoutStandardPositions.get(knockoutLayoutSignature()+'|'+stage);if(cached)return JSON.parse(JSON.stringify(cached));const count=Number(stage?config.bottom:config.top),offset=stage?Number(config.top):0,teams=[];if(overallQualification()){for(let r=1;r<=count;r++)teams.push({group:-1,rank:offset+r});return teams;}for(let group=0;group<Number(config.groups);group++)for(let r=1;r<=count;r++)teams.push({group,rank:offset+r});return groupKnockoutCrossSeeds(teams);}
function validLayoutPositions(value,stage){const expected=layoutSeedPositions(stage).map(t=>t.group+':'+t.rank).sort(),actual=Array.isArray(value)?value.map(t=>t.group+':'+t.rank).sort():[];return JSON.stringify(actual)===JSON.stringify(expected);}
function highestRanksHaveByes(stage,positions,draw){
 if(!draw?.entries?.length||!Array.isArray(positions))return false;
 const byes=new Set([...(draw.leftByeIds||[]),...(draw.rightByeIds||[])]);if(!byes.size)return true;
 const seeds=layoutSeedPositions(stage),overall=overallQualification();if(!overall&&!seeds.some(p=>Number.isFinite(p.byePriority)))return true;
 const key=p=>p.group+':'+p.rank,expected=seeds.slice().sort((a,b)=>Number(a.rank)-Number(b.rank)||(overall?0:a.byePriority-b.byePriority)||Number(a.group)-Number(b.group)).slice(0,byes.size).map(key).sort(),actual=draw.entries.flatMap((e,i)=>byes.has(e.id)?[key(positions[i]||{})]:[]).sort();
 return JSON.stringify(actual)===JSON.stringify(expected);
}

function confirmedLayoutPositions(stage){const positions=knockoutLayoutApproval?.signature===knockoutLayoutSignature()&&knockoutLayoutApproval.layouts?.[stage];return validLayoutPositions(positions,stage)&&(knockoutChartProtected(stage)||highestRanksHaveByes(stage,positions,knockoutLayoutApproval?.charts?.[stage]))?positions:layoutSeedPositions(stage);}

function knockoutFormationLocked(stage){return Number(config.knockouts)>1&&config.formationLocks?.[stage]===true;}
function knockoutChartProtected(stage){const a=knockoutLayoutActivity(stage);return knockoutFormationLocked(stage)||a.locked||a.assigned;}
function knockoutOptionsBlocked(){return viewOnly||Array.from({length:Number(config.knockouts)||0},(_,stage)=>stage).some(knockoutChartProtected);}
function knockoutLockButton(stage){if(!managerKOAccess()||viewOnly||Number(config.knockouts)<2||knockoutLayoutActivity(stage).locked)return '';const locked=knockoutFormationLocked(stage),label=(locked?'Unlock':'Lock')+' KO '+(stage+1)+' formation';return '<button type="button" class="scs-em-link scs-ko-formation-lock" data-ko-formation-lock="'+stage+'" aria-pressed="'+locked+'" aria-label="'+label+'" title="'+label+'">'+(locked?'🔒':'🔓')+' '+label+'</button>';}
let knockoutLockBusy=false;
function bindKnockoutLocks(root){root.querySelectorAll('[data-ko-formation-lock]').forEach(b=>b.onclick=async()=>{if(viewOnly||knockoutLockBusy)return;const stage=Number(b.dataset.koFormationLock),id=groupEventId;if(!Number.isInteger(stage)||stage<0||stage>=Number(config.knockouts))return;knockoutLockBusy=true;b.disabled=true;try{if(!window.SCSTournamentLocal||!await knockoutReviewTimeout(()=>SCSTournamentLocal.pullShared({id:groupMain?._scsCloudTournamentId})))throw Error('Could not verify server lock status.');if(id!==groupEventId)return;config={...config,formationLocks:{...config.formationLocks,[stage]:!knockoutFormationLocked(stage)}};const snapshot=save(true);if(!snapshot)throw Error('Could not save formation lock.');await SCSTournamentLocal.saveTournament('group',snapshot);await SCSTournamentLocal.settled();}catch(error){alert(error.message||'Could not synchronize formation lock.');}finally{knockoutLockBusy=false;if(id===groupEventId)render();}});}
function protectedLayoutUnchanged(stage,positions){const previous=knockoutLayoutApproval?.layouts?.[stage];return Array.isArray(previous)&&JSON.stringify(previous)===JSON.stringify(positions);}
function provisionalKnockout(){return !groupKnockoutReady({started,matches})&&(started||(!assistMode&&tab==='event'&&eventPanel==='knockout'));}
function layoutStageCanConfirm(stage,positions){return !provisionalKnockout()&&validLayoutPositions(positions,stage)&&(!knockoutChartProtected(stage)||protectedLayoutUnchanged(stage,positions));}
let knockoutOptionDraft=null,knockoutOptionsBusy=false,knockoutPreviewEvent=null;
function knockoutOptionInfo(options){
 const sizes=groupSizes(),total=teamDrafts.filter(t=>Array.isArray(t)&&t.length===playersPerEntry&&t.every(Boolean)).length,groups=sizes.length,minimum=Math.min(...sizes),two=Number(options.knockouts)===2,overall=overallQualification(options),top=Number(options.top),bottom=two?Number(options.bottom):0;
 const counts=[overall?top:groups*top,...(two?[overall?bottom:groups*bottom]:[])],included=counts.reduce((a,b)=>a+b,0);let error='';
 if(!groups||!total)error='Complete team and group setup first.';
 else if(![1,2].includes(Number(options.knockouts)))error='Choose 1 or 2 knockouts.';
 else if(!Number.isInteger(top)||top<1||(two&&(!Number.isInteger(bottom)||bottom<1)))error='Enter a positive whole number for each knockout.';
 else if(overall&&top+bottom>total)error='Not enough teams: the combined totals cannot exceed '+total+' playing teams.';
 else if(!overall&&top+bottom>minimum)error='Not enough teams: '+top+(two?' + '+bottom:'')+' qualifiers need '+(top+bottom)+' teams per group; the smallest group has '+minimum+'.';
 else if(counts.some(n=>n<4||n>64))error='Each knockout needs 4–64 teams. Current '+counts.map((n,i)=>'knockout '+(i+1)+': '+n).join(' · ')+'.';
 const possible=overall?total>=8:groups>0&&minimum>=2*Math.max(1,Math.ceil(4/groups));
 const details=stage=>{const n=Number(stage?options.bottom:options.top),start=stage?top+1:1;return (overall?'Overall ranks ':'Group ranks ')+start+'–'+(start+n-1)+' · '+(overall?n:groups*n)+' teams';};
 return {sizes,total,groups,two,overall,counts,included,error,possible,details};
}
function updateKnockoutGuidance(options){
 const root=el(),info=knockoutOptionInfo(options),blocked=knockoutOptionsBlocked(),status=root?.querySelector('[data-knockout-option-status]');if(!status)return;
 status.className='scs-ko-guidance '+(info.error?'is-invalid':'is-valid');
 status.textContent=blocked?'Shared qualification is protected by a locked or active Knockout.':knockoutOptionsBusy?'Saving knockout options…':info.error||'✓ '+info.included+' of '+info.total+' teams qualified';
 root.querySelector('[data-knockout-bottom]').hidden=!info.two;
 root.querySelectorAll('[data-knockout-count]').forEach(b=>{const n=Number(b.dataset.knockoutCount);b.setAttribute('aria-pressed',String(n===Number(options.knockouts)));b.disabled=blocked||knockoutOptionsBusy||(n===2&&!info.possible);});
 root.querySelector('[data-knockout-label="top"]').textContent=info.overall?'Total teams':'Qualifiers per group';root.querySelector('[data-knockout-label="bottom"]').textContent=info.overall?'Total teams':'Qualifiers per group';
 root.querySelectorAll('[data-knockout-detail]').forEach(n=>n.textContent=info.details(Number(n.dataset.knockoutDetail)));
 const total=root.querySelector('[data-knockout-total]');total.hidden=!!info.error;total.textContent=info.error?'':(info.total-info.included)+' not qualified · No duplicates';
 const progress=root.querySelector('[data-knockout-progress]');progress.hidden=!!info.error;progress.firstElementChild.style.width=(info.error?0:Math.max(0,Math.min(100,100*info.included/Math.max(1,info.total))))+'%';
 const feasibility=root.querySelector('[data-knockout-feasibility]');feasibility.hidden=info.possible;feasibility.textContent=info.possible?'':info.overall?'Two knockouts require at least 8 teams.':info.groups?'Two knockouts require at least '+(2*Math.max(1,Math.ceil(4/info.groups)))+' teams per group.':'Complete group setup first.';
 const button=root.querySelector('[data-apply-knockout-options]');button.textContent=info.two?'Preview Both Brackets':'Preview Bracket';button.disabled=blocked||knockoutOptionsBusy||!!info.error;
 const dirty=['qualificationMode','knockouts','top','bottom'].some(k=>(k==='qualificationMode'?(config[k]||'group'):Number(config[k]||0))!==(k==='qualificationMode'?(options[k]||'group'):Number(options[k]||0)));
 const panel=root.querySelector('[data-ko-preview-panel]');if(dirty&&panel&&!blocked){panel.hidden=true;knockoutPreviewEvent=null;}
 root.querySelectorAll('[data-ko-step]').forEach(b=>b.disabled=blocked||knockoutOptionsBusy);
 const confirm=root.querySelector('[data-confirm-layout]');if(confirm){const ready=layoutDraft?.signature===knockoutLayoutSignature()&&layoutDraft.eventId===groupEventId&&Object.keys(layoutDraft.stages).length===Number(config.knockouts);confirm.disabled=dirty||!!info.error||!ready||layoutConfirmBusy||[...root.querySelectorAll('[data-layout-stage]')].some(host=>!layoutStageCanConfirm(Number(host.dataset.layoutStage),layoutDraft?.stages[host.dataset.layoutStage]?.positions));}
}
function knockoutOptionsView(){
 const options=knockoutOptionDraft?.eventId===groupEventId?knockoutOptionDraft.options:config,info=knockoutOptionInfo(options),disabled=knockoutOptionsBlocked()||knockoutOptionsBusy?' disabled':'';
 return '<section data-knockout-options class="scs-ko-options scs-ko-compact">'+
 '<div class="scs-ko-playing"><b>'+info.total+' teams · '+info.groups+' groups</b></div>'+
 '<div class="scs-ko-settings"><label>Qualification<select data-knockout-option="qualificationMode"'+disabled+'><option value="group" '+(!info.overall?'selected':'')+'>By group position</option><option value="overall" '+(info.overall?'selected':'')+'>Overall ranking</option></select></label>'+
 '<div class="scs-ko-count-field"><span>Knockouts</span><input type="hidden" data-knockout-option="knockouts" value="'+options.knockouts+'"><div class="scs-ko-counts" role="group" aria-label="Number of knockouts">'+[1,2].map(n=>'<button type="button" data-knockout-count="'+n+'" aria-pressed="'+(Number(options.knockouts)===n)+'"'+(disabled||(n===2&&!info.possible?' disabled':''))+'>'+n+'</button>').join('')+'</div><p data-knockout-feasibility class="scs-ko-muted"'+(info.possible?' hidden':'')+'></p></div>'+
 [0,1].map(stage=>'<section class="scs-ko-qualifiers" '+(stage?'data-knockout-bottom '+(!info.two?'hidden':''):'')+'><h4>'+(stage?'Bottom knockout':'Top knockout')+'</h4><label><span data-knockout-label="'+(stage?'bottom':'top')+'">'+(info.overall?'Total teams':'Qualifiers per group')+'</span><div class="scs-ko-stepper"><button type="button" data-ko-step="-1" aria-label="Decrease qualifiers"'+disabled+'>−</button><input type="number" inputmode="numeric" min="1" max="64" data-knockout-option="'+(stage?'bottom':'top')+'" value="'+(stage?options.bottom||1:options.top)+'"'+disabled+'><button type="button" data-ko-step="1" aria-label="Increase qualifiers"'+disabled+'>+</button></div></label><p class="scs-ko-muted" data-knockout-detail="'+stage+'">'+info.details(stage)+'</p></section>').join('')+
 '<div class="scs-ko-summary"><p data-knockout-option-status role="status" aria-live="polite"></p><div class="scs-ko-progress" data-knockout-progress aria-hidden="true"><span></span></div><p data-knockout-total></p></div></div>'+
 '<button type="button" class="scs-gt-primary" data-apply-knockout-options'+disabled+'>'+(info.two?'Preview Both Brackets':'Preview Bracket')+'</button></section>';
}
// Event Manager renders the bracket without tournament-level options.
function knockoutEditorActive(root=el()){return !!root?.querySelector('[data-layout-stage]')&&((assistMode&&assistStep===7)||(!assistMode&&tab==='event'&&eventPanel==='knockout'&&!!root.querySelector('[data-event-panel-content="knockout"]')));}
async function applyKnockoutOptions(){
 const root=el(),button=root?.querySelector('[data-apply-knockout-options]'),status=root?.querySelector('[data-knockout-option-status]'),eventId=groupEventId;
 if(!button||button.disabled||knockoutOptionsBusy)return;knockoutOptionsBusy=true;const next={...config};root.querySelectorAll('[data-knockout-option]').forEach(input=>next[input.dataset.knockoutOption]=input.dataset.knockoutOption==='qualificationMode'?input.value:Number(input.value));button.disabled=true;
 try{
  if(await window.SCSLiveMatches?.enabled?.())await SCSLiveMatches.refresh(true);
  if(el()!==root||groupEventId!==eventId||!knockoutEditorActive(root))return;
  if(knockoutOptionsBlocked())throw Error('Shared qualification is protected by a locked or active Knockout.');
  const previous=config;let check;try{config=next;check=groupSetupStatus();}finally{config=previous;}
  if(!check.valid)throw Error(check.message);
  for(let stage=0;stage<next.knockouts;stage++){const count=overallQualification(next)?Number(stage?next.bottom:next.top):check.sizes.reduce((n,size)=>n+Math.max(0,Math.min(Number(stage?next.bottom:next.top),size-(stage?next.top:0))),0);if(count<4||count>64)throw Error('Each knockout needs 4 to 64 qualifying teams.');}
  knockoutPreviewEvent=eventId;
  if(['qualificationMode','knockouts','top','bottom'].every(key=>(key==='qualificationMode'?(config[key]||'group'):config[key])===next[key])){knockoutOptionDraft=null;knockoutOptionsBusy=false;render();return;}
  config={...next,knockoutOptionsRevision:crypto.randomUUID()};knockoutOptionDraft=null;knockoutLayoutApproval=null;layoutDraft=null;
  const snapshot=save(true);if(!snapshot)throw Error('Could not save knockout options.');
  if(window.SCSTournamentLocal){await SCSTournamentLocal.saveTournament('group',snapshot);await SCSTournamentLocal.settled();}
  if(el()===root&&groupEventId===eventId){knockoutOptionsBusy=false;render();}
 }catch(error){if(el()===root&&groupEventId===eventId){const current=root.querySelector('[data-knockout-option-status]');if(current)current.textContent=error.message||'Could not save knockout options.';}}
 finally{knockoutOptionsBusy=false;if(el()===root&&groupEventId===eventId){root.querySelectorAll('[data-knockout-option]').forEach(control=>control.disabled=knockoutOptionsBlocked());updateKnockoutGuidance(knockoutOptionDraft?.eventId===groupEventId?knockoutOptionDraft.options:config);}}
}
function knockoutLayoutView(){const operations=window.SCSTournamentEntry?.forParent?.(groupMain)?.role==='event',show=operations||started||knockoutOptionsBlocked()||knockoutPreviewEvent===groupEventId;return '<section class="scs-ko-simple-page">'+(operations||started?'':knockoutOptionsView())+'<div data-ko-preview-panel '+(show?'':'hidden')+'>'+Array.from({length:Number(config.knockouts)||1},(_,stage)=>'<section><h3>'+ (Number(config.knockouts)===2?(stage?'Bottom knockout':'Top knockout'):'Knockout')+' · '+qualificationCount(stage)+' teams</h3><p class="scs-ko-muted">'+knockoutOptionInfo(config).details(stage)+'</p><div class="scs-group-layout-preview" data-layout-stage="'+stage+'" role="region" aria-label="Knockout bracket editor"><p role="status">Loading knockout chart…</p></div>'+(provisionalKnockout()||operations?'':'<button type="button" data-layout-reset="'+stage+'" '+(knockoutChartProtected(stage)?'disabled':'')+'>Reset '+(Number(config.knockouts)===2?(stage?'bottom':'top')+' to standard':'to standard')+'</button>')+'</section>').join('')+'<p data-layout-status role="status"></p></div>'+(provisionalKnockout()?'':operations?'<p>Only Tournament Manager can edit and publish this chart.</p>':'<button class="scs-gt-primary" data-confirm-layout disabled>'+ (Number(config.knockouts)===2?'Confirm both knockout charts':'Confirm Bracket')+'</button>')+'</section>';}
function qualificationRankStyle(flag){var rank=Number(String(flag).match(/\d+$/)?.[0])||1;var hue=[145,210,35,280,0,175][rank-1]??((rank-7)*137.508+75)%360;return 'background:hsl('+hue+' 55% 32%);color:#fff;border-radius:4px;padding:2px 5px;';}
function qualifiedTeamsCards(item,stage){if(!item.teams)return '';const groups=new Map();for(const team of item.teams){const group=Number(team.group);if(!groups.has(group))groups.set(group,[]);groups.get(group).push(team);}return card(provisionalKnockout()?'Provisionally qualified teams':'Qualified teams',Array.from(groups.entries()).sort((a,b)=>a[0]-b[0]).map(([group,teams])=>card('Group '+groupLabel(group),teams.sort((a,b)=>Number(a.rank)-Number(b.rank)).map(team=>{const flag=qualifierPositionLabel({group:overallQualification()?-1:group,rank:overallQualification()?team.overallRank:team.rank});return '<div style="display:flex;align-items:center;gap:8px;padding:6px 0"><small style="'+qualificationRankStyle(flag)+'">'+escapeHTML(flag)+'</small><span>'+escapeHTML(team.players.join(' / '))+'</span></div>';}).join(''))).join(''));}
function renderLayoutEditor(host){const stage=Number(host.dataset.layoutStage),item=layoutDraft.stages[stage],draw=JSON.parse(JSON.stringify(item.draw)),positions=layoutSeedPositions(stage);draw.entries.forEach((e,i)=>{const p=item.positions[i],flag=qualifierPositionLabel(p),team=item.teams?.find(t=>matchesQualifierPosition(t,p));e.name=team?team.players.join(' / '):flag;e.qualificationFlag=team?flag:'';});if(item.teams)draw.selectedPlayerDetails=item.teams.flatMap(t=>t.details||[]);host._layoutPreview.openLayoutEditor(host,draw,{isLocked:()=>window.SCSTournamentEntry?.forParent?.(groupMain)?.role==='event'||provisionalKnockout()||knockoutChartProtected(stage),hideSwapStatus:()=>window.SCSTournamentEntry?.forParent?.(groupMain)?.role==='event'||provisionalKnockout(),isBusy:()=>layoutConfirmBusy,onChange:updated=>{if(provisionalKnockout()||window.SCSTournamentEntry?.forParent?.(groupMain)?.role==='event')return;const mapped=updated.entries.map(e=>positions.find(p=>qualifierPositionLabel(p)===(e.qualificationFlag||e.name)));if(mapped.some(p=>!p)||!validLayoutPositions(mapped,stage))throw Error('Each qualifying position must appear exactly once.');if(!highestRanksHaveByes(stage,mapped,item.draw)){renderLayoutEditor(host);throw Error('Byes belong to the highest-ranked teams in this knockout. Swap teams within the bye positions or within the playing positions.');}item.positions=JSON.parse(JSON.stringify(mapped));}});}

// Preview only: select positions from the same authoritative standings as Draw & Results.
function provisionalGroupCandidates(stage){
 if(overallQualification())return null;
 const offset=stage?Number(config.top):0,count=Number(stage?config.bottom:config.top);
 const groups=Array.from({length:Number(config.groups)},(_,g)=>groupResults(g));
 if(groups.some((rows,g)=>rows.length!==groupSizes()[g]))return null;
 return groups.flatMap((rows,g)=>rows.slice(offset,offset+count).map((t,i)=>{
  const players=assignments[t.id]||[];
  return {...t,group:g,rank:offset+i+1,players,details:groupSelectedPlayerDetails.filter(p=>players.some(n=>String(p.name||p.player||'')===String(n)))};
 }));
}
async function loadKnockoutLayout(){const origin=el(),signature=knockoutLayoutSignature(),hosts=[...origin.querySelectorAll('[data-layout-stage]')];if(!hosts.length)return;const previousDraft=layoutDraft?.signature===signature&&layoutDraft.eventId===groupEventId?layoutDraft:null;layoutDraft={signature,eventId:groupEventId,stages:{}};const draft=layoutDraft;try{for(const host of hosts){const stage=Number(host.dataset.layoutStage),seeded=layoutSeedPositions(stage),cacheKey=signature+'|'+stage;if(seeded.length<4||seeded.length>64)throw Error('Each knockout needs 4 to 64 qualifying teams. Adjust group qualifiers first.');let teams=null;if(started&&matches.length){const provisional=provisionalKnockout(),payload=qualifierPayload({config,matches,assignments,playersPerEntry,selectedPlayerDetails:groupSelectedPlayerDetails},stage);try{if(provisional){teams=provisionalGroupCandidates(stage);}else{const result=SCSTournamentEngine.cached?.('group-qualifiers',payload)||await SCSTournamentEngine.run('group-qualifiers',payload);teams=result.teams;}if(!Array.isArray(teams)||teams.length!==seeded.length||seeded.some(p=>!teams.some(t=>matchesQualifierPosition(t,p)&&Array.isArray(t.players)&&t.players.length===playersPerEntry&&t.players.every(Boolean))))throw Error('Qualified teams are unavailable. Refresh and retry.');}catch(error){if(!provisional)throw error;teams=null;if(host.isConnected&&layoutDraft===draft){host.closest('section')?.querySelector('[data-provisional-unavailable]')?.remove();host.insertAdjacentHTML('beforebegin','<p class="scs-ko-muted" data-provisional-unavailable role="status">'+(overallQualification()?'Overall provisional rankings are unavailable from the existing standings service. Showing rank positions until final qualification.':'Waiting for current group standings. Showing rank positions until standings are available.')+'</p>');}}}if(teams)teams=await groupByePriorityTeams({config,matches,assignments,playersPerEntry,selectedPlayerDetails:groupSelectedPlayerDetails,started},teams);const seededByResults=seeded.map(p=>{const t=teams?.find(t=>matchesQualifierPosition(t,p));return t?.byePriority?{...p,byePriority:t.byePriority}:p;});let draw=knockoutLayoutApproval?.signature===signature&&knockoutLayoutApproval?.charts?.[stage]||layoutPreviewCache.get(cacheKey);if(!draw){draw=await SCSTournament.generateCustomTwoSidedFromWorker(seeded.length,Math.ceil(seeded.length/2),null,null,title+' · Knockout',seeded.map(t=>qualifierPositionLabel(t)));if(overallQualification()||groupNeedsByeSeeding(seeded)){const ordered=await groupKnockoutByeSeeds(seededByResults,draw,overallQualification());layoutStandardPositions.set(cacheKey,ordered);draw.entries.forEach((e,i)=>e.name=qualifierPositionLabel(ordered[i]));}layoutPreviewCache.set(cacheKey,draw);while(layoutPreviewCache.size>8){const oldest=layoutPreviewCache.keys().next().value;layoutPreviewCache.delete(oldest);layoutStandardPositions.delete(oldest);}}if((overallQualification()||groupNeedsByeSeeding(seeded))&&(seededByResults.some(p=>Number.isFinite(p.byePriority))||!layoutStandardPositions.has(cacheKey))){layoutStandardPositions.set(cacheKey,await groupKnockoutByeSeeds(seededByResults,draw,overallQualification()));}let provisionalPositions=null;if(started&&provisionalKnockout()&&(overallQualification()||groupNeedsByeSeeding(seeded))){try{const live=await groupProvisionalLayout(stage,draw);if(live.teams?.length===seeded.length&&live.positions?.length===seeded.length){teams=live.teams.map(t=>({...t,details:groupSelectedPlayerDetails.filter(p=>t.players.some(n=>String(p.name||p.player||'')===String(n)))}));provisionalPositions=live.positions;host.closest('section')?.querySelector('[data-provisional-unavailable]')?.remove();}}catch(error){teams=null;console.warn('Provisional knockout unavailable:',error.message);if(host.isConnected&&layoutDraft===draft){host.closest('section')?.querySelector('[data-provisional-unavailable]')?.remove();host.insertAdjacentHTML('beforebegin','<p class="scs-ko-muted" data-provisional-unavailable role="status">Waiting for current provisional rankings. Showing rank positions only.</p>');}}}if(!host.isConnected||signature!==knockoutLayoutSignature()||layoutDraft!==draft)return;const activeKnockout=window.SCSTournament;let preview;try{preview=SCSCreateKnockoutTournament();}finally{window.SCSTournament=activeKnockout;}layoutPreviewInstances.push(preview);host._layoutPreview=preview;draft.stages[stage]={draw,teams,positions:JSON.parse(JSON.stringify(provisionalPositions||previousDraft?.stages[stage]?.positions||confirmedLayoutPositions(stage))),selected:null};if(!provisionalPositions&&!knockoutChartProtected(stage)&&!highestRanksHaveByes(stage,draft.stages[stage].positions,draw))draft.stages[stage].positions=layoutSeedPositions(stage);if(teams)host.insertAdjacentHTML('beforebegin',qualifiedTeamsCards(draft.stages[stage],stage));renderLayoutEditor(host);}if(origin===el()&&signature===knockoutLayoutSignature()&&layoutDraft===draft&&hosts.every(h=>h.isConnected)&&knockoutEditorActive(origin)){const confirm=origin.querySelector('[data-confirm-layout]');if(confirm)confirm.disabled=hosts.some(h=>{const stage=Number(h.dataset.layoutStage),a=knockoutLayoutActivity(stage);return !layoutStageCanConfirm(stage,draft.stages[stage]?.positions);});updateKnockoutGuidance(knockoutOptionDraft?.eventId===groupEventId?knockoutOptionDraft.options:config);origin.querySelectorAll('[data-layout-reset]').forEach(button=>button.onclick=()=>{const stage=Number(button.dataset.layoutReset);if(layoutConfirmBusy||provisionalKnockout()||knockoutChartProtected(stage))return;draft.stages[stage].positions=layoutSeedPositions(stage);draft.stages[stage].selected=null;renderLayoutEditor(hosts.find(h=>Number(h.dataset.layoutStage)===stage));});}}catch(error){if(origin===el()&&origin.querySelector('[data-layout-status]'))origin.querySelector('[data-layout-status]').textContent=error.message||'Could not load bracket. Reopen this step to retry.';}}
async function confirmKnockoutLayout(manager=false){if(viewOnly||provisionalKnockout())return;const origin=el(),button=origin.querySelector('[data-confirm-layout]'),draft=layoutDraft;if(!button||button.disabled||!draft||draft.signature!==knockoutLayoutSignature())return;layoutConfirmBusy=true;button.disabled=true;try{if(started&&(!window.SCSTournamentLocal||!await SCSTournamentLocal.pullShared({id:groupMain?._scsCloudTournamentId})))throw Error('Could not refresh server data.');if(await window.SCSLiveMatches?.enabled?.())await SCSLiveMatches.refresh(true);if(el()!==origin||groupEventId!==draft.eventId||!knockoutEditorActive(origin)||draft.signature!==knockoutLayoutSignature()||layoutDraft!==draft||provisionalKnockout()){if(completionProceedBusy)throw Error('The review changed during verification. Please review and confirm again.');return;}if(manager&&!managerLayoutReady())throw Error('Knockout is locked or published. Reopen Assist.');const layouts={};for(const [stage,item] of Object.entries(draft.stages)){const activity=knockoutLayoutActivity(Number(stage));if(knockoutChartProtected(Number(stage))&&!protectedLayoutUnchanged(Number(stage),item.positions))throw Error('KO '+(Number(stage)+1)+' formation is protected. Unlock it and resolve any match activity before editing.');if(!validLayoutPositions(item.positions,Number(stage)))throw Error('Each qualifying position must appear exactly once.');if(!knockoutChartProtected(Number(stage))&&!highestRanksHaveByes(Number(stage),item.positions,item.draw))throw Error('Byes must go to the highest-ranked teams in this knockout. Reset to standard and confirm again.');layouts[stage]=JSON.parse(JSON.stringify(item.positions));}if(Object.keys(layouts).length!==Number(config.knockouts))throw Error('Wait for all knockout charts to load.');const previous=knockoutLayoutApproval;knockoutLayoutApproval={signature:knockoutLayoutSignature(),confirmedAt:new Date().toISOString(),layouts,charts:Object.fromEntries(Object.entries(draft.stages).map(([stage,item])=>[stage,JSON.parse(JSON.stringify(knockoutChartProtected(Number(stage))&&previous?.charts?.[stage]?previous.charts[stage]:item.draw))]))};if(completionProceedBusy){try{const snapshot=save(true);if(!snapshot)throw Error('Could not save formation.');const savedId=await SCSTournamentLocal.saveTournament('group',snapshot);await SCSTournamentLocal.settled();if(groupEventId===draft.eventId)cloudTournamentId=savedId;}catch(error){knockoutLayoutApproval=previous;throw error;}}else if(!await assistDone(7)){knockoutLayoutApproval=previous;return false;}return true;}catch(error){if(el()===origin){const status=origin.querySelector('[data-layout-status]');if(status)status.textContent=error.message;}if(completionProceedBusy)throw error;}finally{layoutConfirmBusy=false;if(button.isConnected)button.disabled=completionProceedBusy||Object.keys(draft.stages).length!==Number(config.knockouts)||Object.keys(draft.stages).some(stage=>{const a=knockoutLayoutActivity(Number(stage));return !layoutStageCanConfirm(Number(stage),draft.stages[stage]?.positions);});}}
// Every Group-derived knockout editor binds this one action. Decide from current
// event state at click time, not from the route that opened the editor.
async function confirmKnockoutAction(){
 const button=el()?.querySelector('[data-confirm-layout]');
 if(viewOnly||layoutConfirmBusy||completionProceedBusy||!button||button.disabled||!knockoutEditorActive())return;
 if(started){
  const entry=window.SCSTournamentEntry?.forParent?.(groupMain);
  const manager=entry?.destination==='overview';
  if(!manager||entry?.role!=='admin')return;
  if(manager&&!managerLayoutReady()){alert('This knockout is no longer editable. Reopen Assist.');return;}
  return confirmCompletionProceed(manager);
 }
 return confirmKnockoutLayout();
}
async function confirmCompletionProceed(manager=false){
 if(completionProceedBusy||!groupEventId||!knockoutEditorActive()||!groupKnockoutReady({started,matches}))return;
 const id=groupEventId;completionReview={id,kind:'knockout'};completionProceedBusy=true;const origin=el(),progress=(message,disable=true)=>{if(groupEventId!==id||el()!==origin)return;const status=origin.querySelector('[data-layout-status]');if(status)status.textContent=message;const button=origin.querySelector('[data-confirm-layout]');if(button){if(disable)button.disabled=true;button.textContent='Saving knockouts…';}};progress('Confirming knockout formations…',false);
 let failure='';
 try{
  if(!await confirmKnockoutLayout(manager))throw Error('The knockout review is not ready. Wait for all charts to load and confirm again.');
  if(id!==groupEventId)return;
  // The group approval must be acknowledged before the existing formation routine can use it.
  if(!Array.from({length:Number(config.knockouts)},(_,stage)=>stage).every(stage=>SCSTournamentLocal.confirmedGroupKnockoutLayout(cloudTournamentId,stage,knockoutLayoutApproval))){
   await SCSTournamentLocal.confirmRecord('tournaments',cloudTournamentId);
  }
  if(id!==groupEventId)return;
  if(!Array.from({length:Number(config.knockouts)},(_,stage)=>stage).every(stage=>SCSTournamentLocal.confirmedGroupKnockoutLayout(cloudTournamentId,stage,knockoutLayoutApproval)))throw Error('The server has not confirmed the current formation. Retry Confirm & Proceed.');
  for(let stage=0;stage<Number(config.knockouts);stage++){
   if(manager){
    if(!managerLayoutReady())throw Error('Knockout access or publication changed. Reopen Assist.');

   }
   if(knockoutChartProtected(stage)&&knockoutFormed(stage))continue;
   progress('Creating KO '+(stage+1)+' of '+config.knockouts+'…');
   if(!await groupKnockoutOpen(stage,'flowchart',false,false,true))throw Error('Could not save knockout formation. Please retry.');
  }
  if(id!==groupEventId)return;
  if(!Array.from({length:Number(config.knockouts)},(_,stage)=>stage).every(knockoutFormed))throw Error('Knockout formation is incomplete. Please retry Confirm & Proceed.');
  if(completionDialog){completionDialog.remove();completionDialog=null;}
  completionReview=null;chartReturn=null;eventHomePage=true;assistMode=false;assistFromEvent=false;assistStep=0;tab='event';setStageScope('group');eventWorkspaceSelection.set(String(id),'group');
 }catch(error){failure=error.message||'Could not save knockout formation.';}
 finally{completionProceedBusy=false;if(id===groupEventId&&el()&&!el().hidden){if(manager){completionReview=null;eventHomePage=false;assistMode=true;assistFromEvent=false;assistStep=failure?7:0;render();if(failure)alert(failure);}
 else if(!completionReview)showEventHome();else{render();if(failure){const status=el().querySelector('[data-layout-status]');if(status)status.textContent=failure;}}}}
}
let groupUserApprovals={};
function groupApprovalOrder(){return [1,2,3,5,6,...(Number(config.knockouts)>0?[9,7]:[])];}
function groupApprovalSignature(step){return JSON.stringify(step===1?teamDrafts:step===2?[config.groups,config.per,config.groupSizes]:step===3?assignments:step===7?knockoutLayoutApproval?.signature:step===5?groupEventRules():step===9?groupKnockoutRules():[1,2,3,5].map(groupApprovalSignature));}
// Retain confirmed Rev150 drafts without requiring a second review of unchanged data.
function migrateGroupApprovals(){
 const legacy=JSON.stringify([groupEventRules(),groupKnockoutRules()]);
 if(groupUserApprovals[5]!==legacy)return;
 const order=[1,2,3,...(Number(config.knockouts)>0?[7]:[]),5];
 const review=JSON.stringify(order.map(x=>x===5?legacy:groupApprovalSignature(x)));
 const reviewConfirmed=groupUserApprovals[6]===review;
 groupUserApprovals={...groupUserApprovals,5:groupApprovalSignature(5)};
 if(Number(config.knockouts)>0)groupUserApprovals[9]=groupApprovalSignature(9);
 if(reviewConfirmed)groupUserApprovals[6]=groupApprovalSignature(6);
}
function groupApproved(step){if(step===4)return assistComplete(4);if(step===8)return groupAssistPublished();if(groupAssistPublished()||started)return true;migrateGroupApprovals();const order=groupApprovalOrder(),i=order.indexOf(step);return i>=0&&order.slice(0,i+1).every(x=>assistComplete(x)&&groupUserApprovals[x]===groupApprovalSignature(x));}
let publishingKO=false;
function managerKOAccess(){
 const e=window.SCSTournamentEntry?.forParent?.(groupMain);
 return !viewOnly&&e?.role==='admin'&&e.destination==='overview'&&groupKnockoutReady({started,matches});
}
function koPublishable(stage){
 if(!managerKOAccess()||!Number.isInteger(stage)||stage<0||stage>=Number(config.knockouts))return false;
 const d=knockoutLayoutSaved(stage);
 return !!(d&&knockoutFormed(stage)&&!d.live&&d.groupLayoutRevision&&d.groupLayoutRevision===knockoutLayoutApproval?.confirmedAt&&
  !window.SCSTournamentLocal?.confirmedGroupKnockoutPublication(d)&&canStartReviewedKnockout(stage));
}
function groupPublishControl(){
 const published=groupAssistPublished(),count=Number(config.knockouts)||0;
 if(!published)return {label:'Publish Group',action:'data-assist-publish',enabled:!started&&!assistPublishBusy&&groupApprovalOrder().every(groupApproved),hint:''};
 if(!count||!groupKnockoutReady({started,matches}))return {label:'✓ Group Published',publishedStage:'Group',enabled:false,hint:count?'Knockout publishing opens after the group stage is completed.':''};
 const stage=Array.from({length:count},(_,i)=>i).find(i=>{const d=knockoutLayoutSaved(i);return !d||!window.SCSTournamentLocal?.confirmedGroupKnockoutPublication(d);});
 if(stage===undefined)return {label:'✓ Knockout Published',publishedStage:'Knockout',enabled:false,hint:''};
 const enabled=koPublishable(stage)&&!publishingKO;
 return {label:'Publish Knockout'+(count>1?' '+(stage+1):''),action:'data-publish-ko="'+stage+'"',enabled,hint:enabled?'':'Review and confirm the Knockout Chart before publishing.'};
}
async function publishManagerKO(stage){
 if(publishingKO||!koPublishable(stage))return;
 const id=groupEventId,root=el(),revision=knockoutLayoutApproval.confirmedAt,store=window.SCSTournamentLocal;
 const check=()=>{if(id!==groupEventId||root!==el()||!managerKOAccess()||revision!==knockoutLayoutApproval?.confirmedAt)throw Error('Reopen Tournament Setup to verify this event.');};
 if(!confirm('Publish KO '+(stage+1)+'? This locks the pairings. You can then start play in Run Event.'))return;
 publishingKO=true;
 root.querySelectorAll('[data-publish-ko]').forEach(b=>b.disabled=true);
 try{
  if(!await store.pullShared({id:groupMain._scsCloudTournamentId}))throw Error('Refresh failed. Retry before publishing.');
  if(await window.SCSLiveMatches?.enabled?.())await SCSLiveMatches.refresh(true);
  check();
  if(!koPublishable(stage))throw Error('Bracket changed. Check the latest chart.');
  const current=knockoutLayoutSaved(stage);
  current.groupKnockoutPublishedAt=new Date().toISOString();
  const cloudId=await store.saveTournament('knockout',current);
  check();
  if(!cloudId)throw Error('Could not save this bracket.');
  await store.publishTournament(cloudId);
  await store.confirmRecord('tournaments',cloudId);
  check();current._scsCloudTournamentId=cloudId;
  if(!store.confirmedGroupKnockoutPublication(current))throw Error('Publication is unconfirmed. Refresh and retry.');
  localStorage.setItem('scs_group_knockout_'+id+'_'+stage,JSON.stringify(current));
  if(Number(config.knockouts)>1){
   config={...config,formationLocks:{...config.formationLocks,[stage]:true}};
   const groupId=await store.saveTournament('group',save(true));await store.settled();await store.confirmRecord('tournaments',groupId);
  }
 }catch(e){alert(e.message||'Could not publish. Refresh and retry.');}
 finally{publishingKO=false;if(id===groupEventId&&el()===root&&managerKOAccess())render();}
}
function managerLayoutReady(){
 if(publishingKO)return false;
 const entry=window.SCSTournamentEntry?.forParent?.(groupMain);
 if(viewOnly||entry?.role!=='admin'||entry.destination!=='overview'||!groupKnockoutReady({started,matches})||![1,2].includes(Number(config.knockouts)))return false;
 for(let stage=0;stage<Number(config.knockouts);stage++){
  const saved=knockoutLayoutSaved(stage);
  if(knockoutChartProtected(stage)||saved&&(saved.live||saved.groupKnockoutPublishedAt||window.SCSTournamentLocal?.isPublishedEvent?.(saved)))return false;
 }
 return true;
}
function groupCanOpen(step){if(started)return step===5||step===9&&Number(config.knockouts)>0||step===7&&managerLayoutReady();if(step===4)return true;const order=groupApprovalOrder(),i=order.indexOf(step);return i>=0&&order.slice(0,i).every(groupApproved);}
function assistComplete(step){
 if(step===7)return Number(config.knockouts)===0||knockoutLayoutApproval?.signature===knockoutLayoutSignature();
 if(step===1)return teamDrafts.length>=2&&teamDrafts.every(team=>Array.isArray(team)&&team.length===playersPerEntry&&team.every(Boolean));
 if(step===2)return assistPatternReady&&groupSetupStatus(true).valid&&config.per===groupSetupStatus(true).per;
 if(step===3){if(Object.keys(assignments).length!==groupSlotIds().length)return false;for(let g=0;g<config.groups;g++)for(let t=0;t<groupSizes()[g];t++)if(!Array.isArray(assignments[g+':'+t])||assignments[g+':'+t].length!==playersPerEntry)return false;return true}
 if(step===4)return Number.isInteger(Number(courtCount))&&courtCount>=0;
 if(step===5)return ScsApi.events.validScoringRules(groupEventRules());
 if(step===9)return Number(config.knockouts)>0&&ScsApi.events.validScoringRules(groupKnockoutRules());
 if(step===6)return !!created;
 if(step===8)return groupAssistPublished();
 return false;
}
function assistIndex(){
 if(window.SCSTournamentEntry?.forParent?.(groupMain)?.role==='event')return '';
 const preparation=window.SCSTournamentEntry?.forParent?.(groupMain)?.destination==='overview',published=groupAssistPublished(),hasKnockout=Number(config.knockouts)>0;
 const ids=[1,2,3,...(preparation?[]:[4]),5,6,...(hasKnockout?[9,7]:[])];
 const names={1:playersPerEntry===1?'Players':'Players and Teams',2:'Setup Groups',3:playersPerEntry===1?'Assign Players to Groups':'Assign Teams to Groups',4:'Courts (optional)',5:'Sets & Points',6:'Review',9:'Sets & Points',7:'Knockout Chart'};
 const colors={1:'#0f766e',2:'#6d28d9',3:'#b45c24',4:'#2563eb',5:'#0f766e',6:'#2563eb',9:'#0f766e',7:'#2563eb'};
 const format=ScsApi.events.formatCard(hasKnockout?'group':'group-only',viewOnly||started||published,'data-change-assist-format',playersPerEntry);
 const markup=ScsApi.events.assist({title:hasKnockout?'Group Stage + Knockout Assist':'Group Stage Assist',closeAction:'data-action="close"',intro:preparation&&published?'':undefined,steps:ids.map(id=>({name:names[id],color:colors[id],available:groupCanOpen(id),done:groupApproved(id),action:'data-assist-step="'+id+'"'}))}).replace(/<header>[\s\S]*?<\/header>/,'');
 const rows=markup.match(/<button type="button" class="scs-shared-assist-step"[\s\S]*?<\/button>/g);
 const groupCard='<section class="scs-assist-stage-card"><h3>Group</h3>'+rows.slice(1,hasKnockout?-2:undefined).join('')+'</section>';
 const knockoutCard=hasKnockout?'<section class="scs-assist-stage-card scs-assist-knockout-card"><h3>Knockout</h3>'+rows.slice(-2).join('')+'</section>':'';
 const publish=groupPublishControl(),handover=preparation&&published&&publish.publishedStage;
 const control=handover?'':'<section class="scs-assist-publish-control"><button type="button" class="scs-gt-primary scs-assist-publish-button" '+(publish.action||'')+' '+(publish.enabled?'':'disabled')+'>'+escapeHTML(publish.label)+'</button>'+(publish.hint?'<p class="scs-assist-stage-note">'+escapeHTML(publish.hint)+'</p>':'')+'</section>';
 return format+markup.replace(rows.join(''),rows[0]+groupCard+knockoutCard+control)+(handover?ScsApi.events.publishedHandover({eventName:title,started,closeAction:'data-action="close"',stageName:publish.publishedStage,hint:publish.hint}):(preparation&&published?'':groupAssistStart())+'<button type="button" class="scs-gt-primary" data-action="close">Done</button>');
}
function groupAssistReview(){
 const icon=kind=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">'+(kind==='knockout'?'<path d="M7 3h10v6a5 5 0 0 1-10 0V3Zm0 2H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4M12 14v6m-4 1h8"/>':'<circle cx="12" cy="7" r="3"/><path d="M6 21v-3a6 6 0 0 1 12 0v3M5 4a3 3 0 0 0 0 6m14-6a3 3 0 0 1 0 6M2 20v-3a5 5 0 0 1 3-4m17 7v-3a5 5 0 0 0-3-4"/>')+'</svg>';
 const row=(label,value,done=false)=>'<div class="scs-stage-review-row"><span>'+escapeHTML(label)+'</span><strong>'+escapeHTML(String(value))+(done?'<span class="scs-stage-review-check" aria-label="Complete">✓</span>':'')+'</strong></div>';
 const rulesRows=rules=>row('Sets',rules.matchSets===1?'1 set':'Best of 3')+rules.setRules.slice(0,rules.matchSets).map((r,i)=>row('Set '+(i+1),r.win===r.max?r.win+' points':r.win+' points · max '+r.max+' · win by 2')).join('');
 const reviewCard=(kind,label,badge,body)=>'<section class="scs-stage-review" data-stage-review="'+kind+'"><header><span class="scs-stage-review-icon">'+icon(kind)+'</span><h3>'+label+'</h3><span class="scs-stage-review-badge">'+escapeHTML(badge)+'</span></header><div class="scs-stage-review-body">'+body+'</div></section>';
 const slots=groupSlotIds(),assigned=slots.filter(k=>Array.isArray(assignments[k])&&assignments[k].length===playersPerEntry&&assignments[k].every(Boolean)).length,sizes=groupSizes(),equal=sizes.every(n=>n===sizes[0]);
 const group=reviewCard('group','Group',config.groups+' '+(config.groups===1?'group':'groups'),row('Teams per group',equal?sizes[0]+' teams':sizes.map((n,i)=>groupLabel(i)+': '+n).join(' · '))+row('Teams assigned',assigned+' / '+slots.length,assigned===slots.length&&slots.length>0)+row('Courts',courtCount+' '+(courtCount===1?'court':'courts'))+rulesRows(groupEventRules()));
 return '<div class="scs-stage-review-list">'+group+'<button type="button" class="scs-gt-primary" data-assist-done="6">✓ Done</button></div>'+groupAssistStart();
}
function bulkDoublesAllowed(){return !!(groupEventId&&groupMain&&!viewOnly&&!started&&!startingEvent&&assistMode&&assistStep===1&&!matches.length&&!Object.keys(assignments).length);}
function bindBulkDoubles(){
 if(!bulkDoublesAllowed()||!window.SCSTournamentPlayersPage?.bulkDoubles)return;
 const host=el(),event=groupEventId,originalParent=groupMain;
 const current=()=>el()===host&&groupEventId===event&&groupMain===originalParent&&bulkDoublesAllowed();
 const eventInfo=originalParent.events.find(e=>String(e.id)===String(event)),getState=()=>({...groupSchedulingState(),_scsEventFormat:'group'});
 SCSTournamentPlayersPage.bulkDoubles.bind(host,{state:getState(),getState,parent:originalParent,event:{...eventInfo,format:'group'},isCurrent:current,teams:()=>teamDrafts,selected:()=>groupSelectedPlayerDetails,
  apply:async function(pairs,details){
   if(!current())throw Error('Event changed. Reopen Players and Teams.');
   const old={teamDrafts,pool,groupSelectedPlayerDetails,assistPatternReady,knockoutLayoutApproval,created};
   teamDrafts=teamDrafts.concat(pairs);groupSelectedPlayerDetails=details;pool=[...new Set(pool.concat(details.map(p=>p.player||p.name).filter(Boolean)))];if(playersPerEntry===1)syncSinglesRoster(pool);assistPatternReady=false;knockoutLayoutApproval=null;created=false;
   try{save(true);}catch(e){({teamDrafts,pool,groupSelectedPlayerDetails,assistPatternReady,knockoutLayoutApproval,created}=old);throw e;}
   render();
  }
 });
}

function assistView(){
 if(assistStep===7)return knockoutLayoutView();
 if(assistStep===1&&singlesRosterEditable()){
  const names=pool.length?pool:groupSelectedPlayerDetails.length?groupSelectedPlayerDetails:teamDrafts.flat();
  try{if(syncSinglesRoster(names))save(true);}catch(e){alert(e.message);}
 }
 if(assistStep===1)return (bulkDoublesAllowed()?window.SCSTournamentPlayersPage?.bulkDoubles?.card('group',playersPerEntry)||'':'')+players()+teamsCard()+'<button class="scs-gt-primary" data-assist-done="1" '+(playersPerEntry===1&&!assistComplete(1)?'disabled':'')+'>Done</button>';
 if(assistStep===2)return setup(true).replace('data-action="create"','data-assist-done="2"').replace('Create Groups</button>','Done</button>');
 if(assistStep===3)return card(playersPerEntry===1?'Assign Players to Groups':'Assign Teams to Groups',groupSwapControls())+groups()+'<button class="scs-gt-primary" data-assist-done="3">Done</button>';
 if(assistStep===4)return card('Courts (optional)','<p>Optional. You can allocate courts later before assigning matches.</p><div class="scs-tm-court-picker"><button type="button" data-event-courts="-1" aria-label="Fewer courts">−</button><b data-event-court-count>'+courtCount+'</b><button type="button" data-event-courts="1" aria-label="More courts">+</button></div><button class="scs-gt-primary" data-assist-done="4">Done</button>');
 if(assistStep===5||assistStep===9)return groupRuleCard(assistStep===9).replace(/<button type="button" data-(?:group|knockout)-rule-apply>Apply scoring rules<\/button>/g,'')+'<button class="scs-gt-primary" data-assist-done="'+assistStep+'">Done</button>';
 if(assistStep===6)return groupAssistReview();
 return assistIndex();
}
let assistSaveBusy=false;
async function assistDone(step){if(viewOnly||assistSaveBusy||(started&&step!==5&&step!==9))return false;
 const origin={id:groupEventId,root:el(),assistMode,assistFromEvent,tab,created};
 if(step===2){const status=groupSetupStatus(true);if(!status.valid){alert(status.message);refreshGroupSetup();return;}config.per=status.per;config.groupSizes=status.sizes;assistPatternReady=true;groupSwapSelection=null;lastGroupSwap=null;const expected=groupSlotIds(),key=team=>JSON.stringify((team||[]).slice().sort()),preserve=Object.keys(assignments).length===expected.length&&expected.every(k=>Array.isArray(assignments[k])&&assignments[k].length===playersPerEntry)&&JSON.stringify(expected.map(k=>key(assignments[k])).sort())===JSON.stringify(teamDrafts.map(key).sort());if(!preserve){assignments={};expected.forEach((slot,i)=>assignments[slot]=teamDrafts[i].slice());}}

 if(step===3)groupSwapSelection=null;
 if(step===6&&!assistComplete(3)){alert('Complete team assignments first.');return}
  if(step===4&&!assistComplete(4)){alert('Choose zero or a positive whole number of courts.');return false;}
 if((step===5||step===9)&&!await applyGroupRules(step===5?'group':'ko'))return false;
 if(step!==6&&!assistComplete(step)){alert('Complete this step before confirming.');return false;}
 migrateGroupApprovals();const previousApprovals=groupUserApprovals;groupUserApprovals={...groupUserApprovals,[step]:groupApprovalSignature(step)};
 const inlineKnockout=step===7&&!assistMode&&knockoutEditorActive();
 const returnToEvent=assistFromEvent&&!inlineKnockout;
 const button=el()?.querySelector('[data-assist-done="'+step+'"]');assistSaveBusy=true;if(button){button.disabled=true;button.textContent='Saving…';}
 try{const snapshot=save(true);if(!snapshot)throw Error('Could not capture this setup step.');if(step===6)snapshot.created=true;if(returnToEvent)snapshot.assistMode=false;if(window.SCSTournamentLocal){const id=await SCSTournamentLocal.saveTournament('group',snapshot);await SCSTournamentLocal.settled();if(groupEventId===origin.id)cloudTournamentId=id;}else if(window.SCSTournamentStore)await SCSTournamentStore.save('group',snapshot);
 if(groupEventId===origin.id&&el()===origin.root&&!groupHome){if(step===6)created=true;if(returnToEvent){assistMode=false;assistFromEvent=false;tab='event';}assistStep=0;render();}return true;
 }catch(error){if(groupEventId===origin.id&&el()===origin.root){groupUserApprovals=previousApprovals;assistMode=origin.assistMode;assistFromEvent=origin.assistFromEvent;tab=origin.tab;created=origin.created;let status=el().querySelector('[data-assist-save-status]');if(!status){status=document.createElement('p');status.dataset.assistSaveStatus='';status.setAttribute('role','status');el().querySelector('.scs-gt-sheet').append(status);}status.textContent='Could not save this step. '+(error.message||'Try Done again.');}return false;
 }finally{assistSaveBusy=false;if(button?.isConnected){button.disabled=false;button.textContent='Done';}}
}
let assistPublishBusy=false;
async function publishGroupAssist(){
 if(window.SCSTournamentEntry?.active?.()?.role==='event')return false;
 if(viewOnly||assistSaveBusy||assistPublishBusy)return;
 const issues=groupEventSetupIssues(false).filter(issue=>!issue.includes('Confirm and save'));
 if(!groupApprovalOrder().every(groupApproved)||!assistComplete(6)||!assistComplete(7)||!assistComplete(1)||!assistComplete(2)||!assistComplete(3)||!assistComplete(4)||!assistComplete(5)||(Number(config.knockouts)>0&&!assistComplete(9))||issues.length){alert('Complete the setup steps before publishing. '+issues.join(' '));return;}
 const root=el(),event=groupEventId,button=root.querySelector('[data-assist-publish]'),buttonMarkup=button.innerHTML;
 assistPublishBusy=true;button.disabled=true;button.textContent='Publishing…';
 let status=root.querySelector('[data-assist-publish-status]');if(!status){status=document.createElement('p');status.dataset.assistPublishStatus='';status.setAttribute('role','status');button.after(status);}
 try{
  if(!window.SCSTournamentLocal?.publishTournament)throw Error('Server publishing is unavailable.');
  const snapshot=save(true);snapshot.created=true;
  const id=await SCSTournamentLocal.saveTournament('group',snapshot);await SCSTournamentLocal.settled();
  await SCSTournamentLocal.publishTournament(id);
  if(el()===root&&groupEventId===event){cloudTournamentId=id;created=true;assistStep=0;render();if(groupAssistPublished())ScsApi.events.revealPublishedHandover(root);}
 }catch(error){status.textContent='Not published. Your setup is kept on this device. '+(error.message||'Please retry.');}
 finally{assistPublishBusy=false;if(button.isConnected){button.disabled=false;button.innerHTML=buttonMarkup;}}
}
function view(){
if(tab==='event')return groupEventView();

if(tab==='main')return combinedGroupResults();
if(tab==='players')return groupRosterDetails();
if(tab==='groups')return groups();
if(tab==='knockouts')return card('Knockout 1 — Top','<p>'+config.top+' qualifying positions per group</p><p class="scs-gt-empty">No qualified teams yet.</p>')+(config.knockouts===2?card('Knockout 2 — Bottom','<p>'+config.bottom+' qualifying positions per group</p><p class="scs-gt-empty">No qualified teams yet.</p>'):'');
return matchCenter();
}
function groupEventSetupIssues(checkForm=true){
 if(viewOnly||started)return [];
 const status=groupSetupStatus(),extra=[];
 if(!status.valid&&status.count>=2)extra.push(status.message);
 const teamKey=team=>JSON.stringify((team||[]).map(String).slice().sort());
 const assigned=status.valid?groupSlotIds(status.sizes).map(slot=>assignments[slot]):[];
 const assignedValid=status.valid&&Number(config.per)===status.per&&assigned.every(team=>Array.isArray(team)&&team.length===playersPerEntry)&&JSON.stringify(assigned.map(teamKey).sort())===JSON.stringify(teamDrafts.map(teamKey).sort());
 if(status.valid&&!assignedValid)extra.push('Assign all current teams to their group positions and confirm the group setup.');
 if(assignedValid&&!assistComplete(7))extra.push('Review and confirm the Knockout Chart.');
 if(assignedValid&&!created)extra.push('Confirm and save the event setup.');
 const rules=groupEventRules();if(checkForm)extra.push(...groupStageRuleIssues());
 return ScsApi.events.setupIssues({title,playersPerEntry,teams:teamDrafts,courts:courtCount,rules,extra});
}
let chartReturn=null;
function returnFromKnockoutChart(){if(!chartReturn)return false;const origin=chartReturn;chartReturn=null;assistMode=origin.assistMode;assistStep=origin.assistStep;assistFromEvent=origin.assistFromEvent;tab=origin.tab;save();render();origin.back();return true;}
let knockoutReviewDialog=null;
function chooseKnockoutReview(stage){
 if(knockoutReviewDialog)return Promise.resolve(null);
 return new Promise(resolve=>{
 const host=el(),panel=document.createElement('dialog');
 panel.style.cssText='width:min(90vw,440px);max-width:90vw;box-sizing:border-box;padding:20px;border-radius:16px;border:1px solid var(--scs-ui-border);background:var(--scs-ui-raised);color:inherit;';
 const theme=getComputedStyle(host);for(const key of ['--scs-ui-border','--scs-ui-raised','--scs-ui-accent'])panel.style.setProperty(key,theme.getPropertyValue(key));panel.style.color=theme.color;
 let running=false,settled=false;
 const close=()=>{if(knockoutReviewDialog===panel)knockoutReviewDialog=null;panel.remove();};
 const finish=value=>{if(settled)return;settled=true;if(!value||value==='continue')close();resolve(value);};
 const style=()=>panel.querySelectorAll('button').forEach(b=>{b.style.cssText='display:flex;justify-content:space-between;align-items:center;width:100%;min-height:48px;margin:8px 0;padding:12px;border:1px solid var(--scs-ui-border);border-radius:10px;background:transparent;color:inherit;font:inherit;';});
 const showReview=()=>{panel.innerHTML='<h3>Review Knockout</h3><button type="button" data-review-choice="continue">Continue ›</button><button type="button" data-review-choice="reset">Reset ›</button><p>Reset prepares a fresh knockout. Group results are preserved.</p><button type="button" data-review-choice="cancel">Cancel</button>';style();panel.querySelector('[data-review-choice="continue"]').onclick=()=>finish('continue');panel.querySelector('[data-review-choice="cancel"]').onclick=()=>finish(null);panel.querySelector('[data-review-choice="reset"]').onclick=beginReset;};
 const beginReset=()=>{if(running)return;running=true;panel.innerHTML='<h3>Preparing Knockout</h3><p role="status" aria-live="polite">Verifying knockout status…</p>';const status=panel.querySelector('[role="status"]');finish({update:message=>{status.textContent=message;},close,error:message=>{running=false;panel.innerHTML='<h3>Reset could not complete</h3><p role="alert"></p><button type="button">Close</button>';panel.querySelector('[role="alert"]').textContent=message;style();panel.querySelector('button').onclick=close;}});}
 knockoutReviewDialog=panel;document.body.append(panel);panel.addEventListener('cancel',e=>{e.preventDefault();if(!running){if(settled)close();else finish(null);}});panel.addEventListener('close',()=>{if(!settled)finish(null);});showReview();try{panel.showModal();}catch(e){finish(null);alert('Could not open knockout review: '+e.message);}
 });
}
function knockoutReviewTimeout(work){if(window.SCSiFix)return SCSiFix.read("knockout-review",work);let timer;return Promise.race([Promise.resolve().then(work),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Server verification timed out. Please retry Review Knockout.')),12000);})]).finally(()=>clearTimeout(timer));}

function openKnockoutChart(stage=0,onBack){
 if(viewOnly||!Number.isInteger(stage)||stage<0||stage>=Number(config.knockouts))return false;
 if(window.SCSTournamentEntry?.forParent?.(groupMain)?.role==='event'&&!completionReview){if(!groupKnockoutReady({started,matches}))return false;completionReview={id:groupEventId,kind:'knockout'};onBack=closeCompletionReview;}
 eventHomePage=false;
 const origin={assistMode,assistStep,assistFromEvent,tab,back:onBack};openGroupEventAssistStep(7);if(!assistMode||assistStep!==7)return false;if(typeof onBack==='function')chartReturn=origin;
 if(!completionReview)requestAnimationFrame(()=>{const host=el()?.querySelector('[data-layout-stage="'+stage+'"]');host?.scrollIntoView({block:'start'});});return true;
}
function openGroupEventAssistStep(step){
 if(window.SCSTournamentEntry?.forParent?.(groupMain)?.role==='event'&&!(step===7&&completionReview))return false;
 if(window.SCSTournamentEntry?.forParent?.(groupMain)?.destination==='overview'&&step===4)return false;
 chartReturn=null;
 if(viewOnly||(started&&!groupCanOpen(step)&&!(step===7&&completionReview)))return;
 if(step>1&&!assistComplete(step===7?3:step===4?3:step===9?6:step===5?3:step-1))return;
 assistFromEvent=true;assistMode=true;assistStep=step;save();render();
}
function groupEventAssistSteps(){
 const status=groupSetupStatus(true),rules=groupEventRules();
 const teamsReady=ScsApi.events.setupIssues({title:'Event',playersPerEntry,teams:teamDrafts,courts:1}).length===0;
 const key=t=>JSON.stringify((t||[]).map(String).slice().sort());
 const assigned=status.valid?groupSlotIds(status.sizes).map(slot=>assignments[slot]):[];
 const assignmentsReady=status.valid&&Number(config.per)===status.per&&assigned.every(t=>Array.isArray(t)&&t.length===playersPerEntry)&&JSON.stringify(assigned.map(key).sort())===JSON.stringify(teamDrafts.map(key).sort());
 const scoringReady=assistComplete(5)&&(Number(config.knockouts)===0||assistComplete(9))&&groupStageRuleIssues().length===0;
 return [
  {label:'Event name',done:!!String(title).trim(),run:()=>{const name=prompt('Event name',title);if(name?.trim()){const proposed=name.trim().slice(0,120);if(!ScsApi.events.allowEventName(groupMain,proposed,groupEventId))return;title=proposed;save();render();}}},
  {label:playersPerEntry===1?'Players':'Players and Teams',done:teamsReady,run:()=>openGroupEventAssistStep(1)},
  {label:'Group settings',done:status.valid,available:teamsReady,run:()=>openGroupEventAssistStep(2)},
  {label:'Assign Teams to Groups',done:assignmentsReady,available:assistComplete(2),run:()=>openGroupEventAssistStep(3)},
  {label:'Knockout Chart',done:assistComplete(7),available:assignmentsReady,run:()=>openGroupEventAssistStep(7)},
  {label:'Scoring rules',done:scoringReady,run:()=>ScsApi.events.revealSetupField(el().querySelector('[data-group-rule-count]'))},
  {label:'Courts (optional)',done:Number.isInteger(Number(courtCount))&&courtCount>=0,run:()=>ScsApi.events.revealSetupField(el().querySelector('[data-event-courts]'))},
  {label:'Confirm and Save',done:!!created,available:teamsReady&&status.valid&&assignmentsReady,run:()=>openGroupEventAssistStep(6)}
 ];
}
function refreshGroupEventGate(){ScsApi.events.gateNavigation(el(),'data-group-nav',groupEventSetupIssues(),!assistMode&&tab==='event',groupEventAssistSteps());}
function allowGroupEventNavigation(target){if(!['tournament','match'].includes(target))return true;const issues=groupEventSetupIssues();if(!issues.length)return true;alert('Complete Event setup: '+issues.join(' '));return false;}
function tournamentBottomNav(assisting){
 if(window.SCSTournamentEntry?.forParent?.(groupMain)?.destination==='overview')return '';
 const active=assisting?(assistStep===1?'event':assistStep>=2?'tournament':'event'):tab==='event'||tab==='players'?'event':tab==='match'?'match':'tournament';
 return ScsApi.navigation.bottom({active,attribute:'data-group-nav',ariaLabel:'Group Stage + Knockout sections',tournamentName:groupMain?.title||'',eventName:title});
}
function connectGroupCourtPool(){if(window.SCSTournamentEntry?.forParent?.(groupMain)?.destination==='overview')return;if(groupMain&&groupEventId&&!viewOnly)SCSEventCourtPool.connect(el(),{parent:()=>groupMain,eventId:groupEventId,format:groupMain._scsTournamentFormat||(mixedContext?'knockout':'group'),state:()=>({courtCount,courtNumbers:eventCourtNumbers,started}),onChange:async (numbers,receipt={})=>{eventCourtNumbers=numbers;courtCount=numbers.length;if(!receipt.readOnly)save();if(tab==='event'){const metric=el()?.querySelector('[data-event-summary-courts]');if(metric)metric.textContent=courtCount+' courts';const summary=el()?.querySelector('[data-event-court-summary]');if(summary)summary.textContent=courtCount+' court'+(courtCount===1?'':'s')+' · Event live';refreshGroupEventGate();}else ScsApi.events.keepEditorPosition(el(),'.scs-tm-court-picker',()=>render(true));}});}
function render(...args){return window.ScsApi?.events?.preserveViewport?ScsApi.events.preserveViewport(el(),()=>renderBody(...args)):renderBody(...args);}
function renderBody(preservePage=false){if(completionProceedBusy&&completionReview?.id===groupEventId)return;if(!groupHome&&started)for(const m of matches)window.SCSiFix?.recoverApproval(cloudTournamentId,m,assignments[m.a],assignments[m.b]);matrixSheetCleanup?.();if(!groupHome&&el()?.classList.contains('scs-api-home-host'))window.ScsApi.events.leaveHome(el());if(!viewOnly&&!groupHome)window.SCSTournamentLocal?.editorViewById?.(cloudTournamentId,el());if(!preservePage&&!viewOnly&&!started&&!groupHome&&!assistMode&&['main','match','groups','knockouts'].includes(tab)&&groupEventSetupIssues(false).length)tab='event';if(el()&&window.ScsApi?.tournamentAccess)ScsApi.tournamentAccess.attach(el(),viewOnly);
if(!el())return;
if(completionReview&&completionReview.id!==groupEventId)completionReview=null;
const inCompletionReview=completionReview?.id===groupEventId;
const reviewRoot=el();
reviewRoot.toggleAttribute('data-completion-review-window',!!inCompletionReview);
if(inCompletionReview&&!document.getElementById('scs-completion-review-style')){
 const style=document.createElement('style');style.id='scs-completion-review-style';style.textContent=`
 body:has(#scsGroupTournament[data-completion-review-window]:not([hidden])) #scsTournamentPersistentHeader{display:none!important}
 #scsGroupTournament[data-completion-review-window] :is([data-event-editor-banner],.scs-group-fallback-header){display:none!important}
 #scsGroupTournament[data-completion-review-window] > [data-scs-workspace-content]{top:calc(env(safe-area-inset-top,0px) + 56px)!important;overflow-y:auto!important;}
 #scsGroupTournament[data-completion-review-window] .scs-completion-close-row{position:fixed;top:0;left:0;right:0;z-index:1000010;display:flex;justify-content:flex-end;align-items:center;box-sizing:border-box;height:calc(env(safe-area-inset-top,0px) + 56px);padding:env(safe-area-inset-top,0px) 12px 0;background:var(--scs-ui-bg,var(--scs-ui-raised,#191426));}
 #scsGroupTournament[data-completion-review-window] button[data-completion-close]{display:grid!important;place-items:center;width:42px!important;min-width:42px!important;height:42px!important;min-height:42px!important;margin:0!important;padding:0!important;border-radius:50%!important;font-size:26px!important;line-height:1!important;color:var(--scs-ui-on-accent,#171717)!important;background:var(--scs-ui-accent,#bdb1d4)!important;border:0!important;}
 #scsGroupTournament[data-completion-review-window] [data-confirm-layout]{display:block!important;width:100%!important;min-height:52px!important;border:0!important;border-radius:12px!important;font:inherit!important;font-weight:750!important;background:#16834b!important;color:#fff!important;}
 #scsGroupTournament[data-completion-review-window] [data-confirm-layout]:disabled{opacity:.5!important;}
 `;document.head.append(style);
}
if(completionDialog?.isConnected&&(!completionPending()||completionReview)){completionDialog.remove();completionDialog=null;}
if(groupHome){groupHomeRender();return;}
const preparation=window.SCSTournamentEntry?.forParent?.(groupMain)?.destination==='overview',operations=window.SCSTournamentEntry?.forParent?.(groupMain)?.role==='event';if(preparation&&!completionReview){eventHomePage=false;assistMode=true;if(started&&!groupCanOpen(assistStep))assistStep=0;}if(operations&&!completionReview){assistMode=false;assistStep=0;if(['players','groups','knockouts'].includes(tab))tab='event';}
if(!preparation&&completionPending()&&!completionReview&&!completionProceedBusy){eventHomePage=true;assistMode=false;assistFromEvent=false;assistStep=0;tab='event';}
if(eventHomePage&&!completionReview&&onlyLiveGroupStage())selectEventStage('group','event');
if(eventHomePage&&!viewOnly){const root=el();root.dataset.assistOnly="false";root.dataset.eventManagerPage="true";root.innerHTML='<div class="scs-gt-sheet" role="dialog">'+groupEventView(true)+'<button type="button" hidden data-event-return-home data-group-nav="home">Back</button></div>';bindGroupActions(root);bindKnockoutLocks(root);root.querySelectorAll("[data-event-workspace-enter]").forEach(b=>b.onclick=()=>groupKnockoutOpen(Number(b.dataset.eventWorkspaceEnter),'flowchart'));root.querySelectorAll("[data-event-completion-review]").forEach(b=>b.onclick=()=>openEventCompletionReview(b.dataset.eventCompletionReview));root.querySelectorAll("[data-group-knockout-start]").forEach(b=>b.onclick=()=>groupKnockoutOpen(Number(b.dataset.groupKnockoutStart),"flowchart",true));root.querySelectorAll("[data-event-stage-enter]").forEach(b=>b.onclick=()=>b.dataset.eventStageEnter==='group'?enterEventStage('group',groupKnockoutReady({started,matches})?'main':'event'):groupKnockoutOpen(Number(b.dataset.eventStageEnter),'flowchart'));root.querySelector("[data-event-return-home]").onclick=()=>{eventHomePage=false;if(mixedContext){groupHomeRender();}else groupHomeRender();};groupPageTitle("Run Event");connectGroupCourtPool();window.SCSWorkspaceBounds?.commit();showCompletionDialog();return;}
const assisting=!viewOnly&&assistMode&&(!started||assistStep===5||assistStep===9||assistStep===7||assistStep===0);
el().dataset.assistOnly=String(assisting);
let body;
if(assisting)body=assistStep===0?assistIndex():assistView();
else body='<header><strong>'+escapeHTML(title)+'</strong><div class="scs-team-save-actions"><button type="button" data-group-save-now '+(viewOnly?'disabled':'')+'>Save Tournament</button><button data-action="close" aria-label="Close">✕</button></div></header><div data-group-save-status role="status" aria-live="polite"></div>'+view();
if(inCompletionReview)body=assisting?body:view();
el().innerHTML='<div class="scs-gt-sheet'+(assisting?' scs-gt-standalone-sheet'+(assistStep===0?' scs-gt-assist-index-sheet':' scs-gt-assist-detail-sheet'):'')+(!assisting&&tab==='main'&&tournamentView==='matches'?' scs-ko-generated-fixtures scs-gt-matches-page':'')+'" role="dialog" aria-modal="true">'+body+'</div>'+(inCompletionReview?'<div class="scs-completion-close-row"><button type="button" data-completion-close aria-label="Close review">×</button></div>':tournamentBottomNav(assisting));
el().dataset.eventManagerPage=String(!assisting&&tab==='event');
if(groupEventId&&!viewOnly&&!onlyLiveGroupStage()){const back=el().querySelector('[data-event-return-home]');if(back){back.removeAttribute('data-event-return-home');back.removeAttribute('data-group-nav');back.classList.add('scs-rev1-back');back.onclick=()=>showEventHome();}}
groupPageTitle(inCompletionReview?(completionReview.kind==='group'?'Group Review':'Knockout Review'):assisting?'Assist':({event:'Event',players:'Players & Teams',match:'Assign & Approve',groups:'Groups',knockouts:'Knockout'}[tab]||'Draw & Results'));
el().querySelector('[data-group-save-now]')?.addEventListener('click',saveGroupTournamentNow);
el().querySelector('[data-completion-close]')?.addEventListener('click',closeCompletionReview);
const closeButton=el().querySelector('[data-action="close"]');if(closeButton)closeButton.onclick=()=>{if(completionReview?.id===groupEventId){closeCompletionReview();return;}if(preparation){close();return;}if(assistFromEvent&&assistMode){assistFromEvent=false;assistMode=false;tab='event';save();render()}else if(groupEventId&&!viewOnly&&!onlyLiveGroupStage())showEventHome();else close()};
el().querySelector('[data-assist-format]')?.addEventListener('change',()=>{const state=save(true);if(state)ScsApi.events.changeAssistFormat({host:el(),parent:groupMain,eventId:groupEventId,state,format:Number(config.knockouts)===0?'group-only':'group',onHome:mixedContext?.onHome||groupHomeRender});});
el().querySelectorAll('[data-publish-ko]').forEach(b=>b.onclick=()=>publishManagerKO(Number(b.dataset.publishKo)));
el().querySelectorAll('[data-assist-step]').forEach(x=>x.onclick=()=>{const step=Number(x.dataset.assistStep);if(!groupCanOpen(step)||preparation&&step===4||operations&&!completionReview)return;if(started&&step===7)layoutDraft=null;assistStep=step;render()});
const back=el().querySelector('[data-assist-home]');if(back)back.onclick=()=>{if(assistStep===7&&returnFromKnockoutChart())return;assistStep=0;if(assistFromEvent){assistMode=false;assistFromEvent=false;tab='event'}save();render()};
el().querySelector('[data-apply-knockout-options]')?.addEventListener('click',applyKnockoutOptions);
el().querySelectorAll('[data-knockout-count]').forEach(button=>button.onclick=()=>{const input=el().querySelector('[data-knockout-option="knockouts"]');input.value=button.dataset.knockoutCount;input.dispatchEvent(new Event('input',{bubbles:true}));});
el().querySelectorAll('[data-ko-step]').forEach(button=>button.onclick=()=>{const input=button.parentElement.querySelector('input');if(input.disabled)return;input.value=Math.max(1,Math.min(64,(Number(input.value)||1)+Number(button.dataset.koStep)));input.dispatchEvent(new Event('input',{bubbles:true}));});
el().querySelectorAll('[data-knockout-option]').forEach(input=>{const update=()=>{const options={...config};el().querySelectorAll('[data-knockout-option]').forEach(field=>options[field.dataset.knockoutOption]=field.dataset.knockoutOption==='qualificationMode'?field.value:Number(field.value));knockoutOptionDraft={eventId:groupEventId,options};updateKnockoutGuidance(options);};input.addEventListener('input',update);input.addEventListener('change',update);});
if(el().querySelector('[data-knockout-options]'))updateKnockoutGuidance(knockoutOptionDraft?.eventId===groupEventId?knockoutOptionDraft.options:config);
layoutPreviewInstances.forEach(p=>p.disposePage());layoutPreviewInstances=[];if(knockoutEditorActive()){const confirm=el().querySelector('[data-confirm-layout]');if(confirm){if(started)confirm.textContent=preparation?'Confirm bracket layout':'Confirm & Return to Event';confirm.addEventListener('click',confirmKnockoutAction);}if(!el().querySelector('[data-ko-preview-panel][hidden]'))loadKnockoutLayout();}
el().querySelector('[data-assist-publish]')?.addEventListener('click',publishGroupAssist);
el().querySelectorAll('[data-assist-done]').forEach(x=>x.onclick=()=>assistDone(Number(x.dataset.assistDone)));
el().querySelector('[data-group-rule-count]')?.addEventListener('change',event=>ScsApi.events.keepEditorPosition(el(),'[data-group-rule-count]',()=>{el().querySelectorAll('[data-group-rule-set]').forEach(row=>row.hidden=Number(row.dataset.groupRuleSet)>Number(event.target.value));refreshGroupEventGate();}));
 el().querySelector('[data-group-rule-apply]')?.addEventListener('click',applyGroupRules);
 el().querySelector('[data-knockout-rule-count]')?.addEventListener('change',event=>ScsApi.events.keepEditorPosition(el(),'[data-knockout-rule-count]',()=>{el().querySelectorAll('[data-knockout-rule-set]').forEach(row=>row.hidden=Number(row.dataset.knockoutRuleSet)>Number(event.target.value));refreshGroupEventGate();}));
 el().querySelector('[data-knockout-rule-apply]')?.addEventListener('click',applyGroupRules);
 el().querySelector('[data-qualification-mode]')?.addEventListener('change',event=>{if(started||knockoutOptionsBlocked())return;config.qualificationMode=event.target.value;assistPatternReady=false;save();render();});
 el().querySelectorAll('[data-config]').forEach(input=>{
 if(input.dataset.config==='per')return;
 const update=()=>{if(['groups','per','knockouts','top','bottom'].includes(input.dataset.config)&&knockoutOptionsBlocked()){input.value=config[input.dataset.config];return;}config[input.dataset.config]=input.value===''?0:Number(input.value);assistPatternReady=false;refreshGroupSetup();save()};
 input.oninput=update;input.onchange=()=>{update();if(input.dataset.config==='knockouts')render()};
});
 const titleInput=el().querySelector('[data-title]');if(titleInput)titleInput.onchange=()=>{const proposed=titleInput.value.trim().slice(0,120);if(!ScsApi.events.allowEventName(groupMain,proposed,groupEventId)){titleInput.value=title;return}title=proposed;save();render()};
 const toggle=el().querySelector('[data-toggle-pool]');if(toggle)toggle.onclick=()=>{poolExpanded=!poolExpanded;render()};const manager=el().querySelector('[data-open-manager]');if(manager)manager.onclick=openPlayersManager;hydratePlayerCards();bindBulkDoubles();if(canRemovePoolPlayer())window.SCSTournamentPlayersPage?.bindRosterRemoval(el(),{...groupSchedulingState(),_scsEventFormat:'group'},removeGroupPoolPlayer);
 el().querySelectorAll('[data-edit-team]').forEach(x=>x.onclick=()=>editor('draft:'+x.dataset.editTeam));
 const addTeam=el().querySelector('[data-add-team]');if(addTeam)addTeam.onclick=()=>{if(teamDrafts.length>=64){alert('Maximum 64 teams.');return}editor('draft:new')};
 el().querySelectorAll('[data-remove-team]').forEach(x=>x.onclick=e=>{e.stopPropagation();teamDrafts.splice(Number(x.dataset.removeTeam),1);save();render()});
el().querySelectorAll('[data-slot]').forEach(x=>{x.onclick=()=>selectGroupTeamSwap(x.dataset.slot);x.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectGroupTeamSwap(x.dataset.slot)}}});el().querySelector('[data-group-swap-cancel]')?.addEventListener('click',()=>{groupSwapSelection=null;render()});el().querySelector('[data-group-swap-undo]')?.addEventListener('click',undoGroupTeamSwap);
bindGroupActions(el());
 el().querySelector('[data-event-setup]')?.addEventListener('click',()=>{assistMode=false;assistStep=0;tab='event';render()});
 el().querySelector('[data-open-group-match]')?.addEventListener('click',()=>{assistMode=false;tab='match';render()});
 el().querySelectorAll('[data-workspace-stage]').forEach(button=>button.onclick=()=>{const stage=button.dataset.workspaceStage;if(stage!=='group'&&Number(stage)>=Number(config.knockouts))return;eventWorkspaceSelection.set(String(groupEventId),stage);setStageScope(stage);resultsPage='group';render();});
 el().querySelectorAll('[data-workspace-chart]').forEach(button=>button.onclick=()=>knockoutFormed(Number(button.dataset.workspaceChart))?groupKnockoutOpen(Number(button.dataset.workspaceChart),'flowchart'):openKnockoutChart(Number(button.dataset.workspaceChart)));
 el().querySelectorAll('[data-event-panel]').forEach(button=>button.onclick=()=>{const next=button.dataset.eventPanel;if(next===eventPanel||button.disabled)return;if(next==='knockout'||eventPanel==='knockout'){eventPanel=next;render();return;}eventPanel=next;el().querySelectorAll('[data-event-panel]').forEach(node=>node.setAttribute('aria-selected',String(node.dataset.eventPanel===eventPanel)));el().querySelectorAll('[data-event-panel-content]').forEach(node=>node.hidden=node.dataset.eventPanelContent!==eventPanel);});
el().querySelectorAll('[data-event-disclosure]').forEach(details=>details.addEventListener('toggle',()=>{if(!details.isConnected)return;if(details.dataset.eventDisclosure==='setup')eventSetupExpanded=details.open;else eventRulesExpanded=details.open;}));
el().querySelector('[data-event-edit-rules]')?.addEventListener('click',event=>{eventRulesEditing=!eventRulesEditing;el().querySelector('[data-event-rule-editor]').hidden=!eventRulesEditing;event.currentTarget.setAttribute('aria-expanded',String(eventRulesEditing));});
el().querySelector('[data-review-event-assist]')?.addEventListener('click',()=>{if(viewOnly||startingEvent)return;assistFromEvent=true;assistMode=true;assistStep=0;render();});
el().querySelector('[data-edit-knockout-layout]')?.addEventListener('click',()=>openGroupEventAssistStep(7));

 el().querySelectorAll('[data-event-courts]').forEach(button=>button.onclick=()=>{if(viewOnly||started||startingEvent)return;courtCount=Math.max(0,Math.min(32,courtCount+Number(button.dataset.eventCourts)));save();render()});

 el().querySelectorAll('[data-assign]').forEach(x=>x.onclick=()=>assignCourt(x.dataset.assign));
 el().querySelectorAll('[data-start-match]').forEach(x=>x.onclick=()=>startMatch(x.dataset.startMatch));
 el().querySelectorAll('[data-score]').forEach(x=>x.onclick=()=>scoreMatch(x.dataset.score));
 function openGroupSaved(id,editable=false){const m=matches.find(v=>String(v.id)===String(id));if(!SCSSharedMatchCenter.hasDetailedScore(m?.score)||!window.SCSScoring?.openCompleted)return;const overlay=el();overlay.hidden=true;try{if(editable&&!viewOnly&&SCSScoring.openEditableCompleted)SCSScoring.openEditableCompleted(m.id,m.score,(score,winner)=>updateCompletedScore(m.id,score,winner),()=>{overlay.hidden=false});else SCSScoring.openCompleted(m.score,()=>{overlay.hidden=false})}catch(err){overlay.hidden=false;console.error('Group saved scoreboard:',err)}}
 el().querySelectorAll('[data-group-approval-view]').forEach(x=>x.onclick=e=>{e.stopPropagation();openGroupSaved(x.dataset.groupApprovalView,false)});
 el().querySelectorAll('[data-group-completed-score]').forEach(x=>x.onclick=e=>{e.stopPropagation();openGroupSaved(x.dataset.groupCompletedScore,tab!=='match'&&completionReview?.kind!=='group')});
 el().querySelectorAll('[data-group-completed-card]').forEach(x=>{const open=()=>openGroupSaved(x.dataset.groupCompletedCard,tab!=='match'&&completionReview?.kind!=='group');x.addEventListener('click',e=>{if(!e.target.closest('button,a,input,select'))open()});x.addEventListener('keydown',e=>{if(e.target===x&&(e.key==='Enter'||e.key===' ')){e.preventDefault();open()}})});
 el().querySelectorAll('[data-group-court-card]').forEach(x=>{const open=()=>{const m=matches.find(v=>String(v.id)===x.dataset.groupCourtCard);if(!m)return;if(m.status==='playing')scoreMatch(m.id);else if(m.status==='score_ready'&&m.score)openGroupSaved(m.id,true);else if(m.status==='assigned')startMatch(m.id)};x.addEventListener('click',e=>{if(!e.target.closest('button,a,input,select'))open()});x.addEventListener('keydown',e=>{if(e.target===x&&(e.key==='Enter'||e.key===' ')){e.preventDefault();open()}})});
 el().querySelectorAll('[data-approve]').forEach(x=>x.onclick=()=>approveMatch(x.dataset.approve));
 
 el().querySelectorAll('[data-courts]').forEach(x=>x.onclick=()=>{if(viewOnly||!started)return;courtCount=Math.max(1,Math.min(32,courtCount+Number(x.dataset.courts),...matches.filter(m=>m.court).map(m=>m.court)));save();render()});
 el().querySelectorAll('[data-group-matches-section]').forEach(x=>x.addEventListener('click',()=>{matchesSection=x.dataset.groupMatchesSection;matchesStatus='all';render()}));
 el().querySelectorAll('[data-group-matches-status]').forEach(x=>x.addEventListener('click',()=>{matchesStatus=x.dataset.groupMatchesStatus;render()}));
 el().querySelectorAll('[data-event-stage]').forEach(b=>b.onclick=()=>openEventStage(b.dataset.eventStage,b.dataset.eventStageMode));
 el().querySelector('[data-event-assignment-refresh]')?.addEventListener('click',refreshEventAssignments);
 el().querySelectorAll('[data-event-match-action]').forEach(b=>b.onclick=async()=>{const item=eventAssignmentCards.find(m=>m.key===b.dataset.eventMatchAction);if(!item)return;if(item.stage==null){if(item.status==='approval'){eventAssignmentStage='group';render();}else assignCourt(item.matchId);return;}const opened=await openEventStage(String(item.stage),'match');if(opened&&item.status==='ready'&&window.SCSTournament?.assign)SCSTournament.assign(Number(item.matchId));});
 bindKnockoutLocks(el());
 el().querySelectorAll('[data-group-knockout-review]').forEach(b=>b.onclick=async()=>{if(knockoutReviewBusy||groupKnockoutOpening)return;const stage=Number(b.dataset.groupKnockoutReview),id=groupEventId;if(knockoutFormed(stage))return groupKnockoutOpen(stage,'flowchart');const choice=await chooseKnockoutReview(stage);if(choice===null||id!==groupEventId||knockoutReviewBusy)return;knockoutReviewBusy=true;b.disabled=true;refreshKnockoutStartButtons();try{if(typeof choice==='object'){const progress=choice;try{await SCSTournamentLocal.resetUnpublishedGroupKnockout(id,stage,progress.update);if(id!==groupEventId){progress.close();return;}const cacheKey=knockoutLayoutSignature()+'|'+stage;layoutDraft=null;layoutPreviewCache.delete(cacheKey);layoutStandardPositions.delete(cacheKey);if(knockoutLayoutApproval){delete knockoutLayoutApproval.charts?.[stage];delete knockoutLayoutApproval.layouts?.[stage];}progress.update('Regenerating knockout review…');save(true);if(!openKnockoutChart(stage))throw Error('Could not open knockout review.');progress.close();return;}catch(error){progress.error(error.message);return;}}if(!window.SCSTournamentLocal||!await knockoutReviewTimeout(()=>SCSTournamentLocal.pullShared({id:groupMain?._scsCloudTournamentId})))throw Error('Could not refresh server data.');if(await knockoutReviewTimeout(()=>window.SCSLiveMatches?.enabled?.()))await knockoutReviewTimeout(()=>SCSLiveMatches.refresh(true));if(id!==groupEventId)return;const a=knockoutLayoutActivity(stage);if(a.locked||a.assigned)throw Error('A match has started or is assigned. Release unstarted assignments before reviewing.');openKnockoutChart(stage);}catch(e){alert(e.message);}finally{knockoutReviewBusy=false;if(b.isConnected)b.disabled=false;refreshKnockoutStartButtons();}});
 refreshKnockoutStartButtons();
 el().querySelectorAll('[data-group-knockout-start]').forEach(b=>b.onclick=()=>groupKnockoutOpen(Number(b.dataset.groupKnockoutStart),undefined,true));
 el().querySelectorAll('[data-group-progress-results]').forEach(b=>b.onclick=()=>{eventWorkspaceSelection.set(String(groupEventId),'group');setStageScope('group');resultsPage='group';tab='main';save();render();});
 el().querySelectorAll('[data-group-knockout-continue]').forEach(b=>b.onclick=()=>groupKnockoutOpen(Number(b.dataset.groupKnockoutContinue)));
 el().querySelectorAll('[data-results-page]').forEach(button=>button.onclick=()=>{resultsPage=button.dataset.resultsPage;render();if(resultsPage==='knockout'&&groupKnockoutReady({started,matches}))groupKnockoutOpen(Number(matrixSection.split('-')[1])||0)});
 el().querySelectorAll('[data-results-group-select]').forEach(select=>select.onchange=()=>{resultsGroup=Number(select.value);render()});
 el().querySelectorAll('[data-results-knockout]').forEach(button=>button.onclick=()=>{matrixSection='knockout-'+button.dataset.resultsKnockout;render()});
 el().querySelectorAll('[data-group-matrix-section]').forEach(x=>x.addEventListener('click',()=>{matrixSection=x.dataset.groupMatrixSection;render()}));
 el().querySelectorAll('[data-group-matrix-match]').forEach(x=>x.addEventListener('click',()=>showGroupMatrixMatch(x.dataset.groupMatrixMatch)));
 el().querySelectorAll('[data-tournament-view]').forEach(x=>x.onclick=()=>{tournamentView=x.dataset.tournamentView;render()});
el().querySelectorAll('[data-match-tab]').forEach(x=>x.onclick=()=>{matchTab=x.dataset.matchTab;render()});
 el().querySelectorAll('[data-choose-court]').forEach(x=>x.onclick=()=>{const n=Number(x.dataset.chooseCourt),m=matches.find(y=>y.id===assigningMatch);if(viewOnly||!started||!m||m.court||teamBusy(m.a)||teamBusy(m.b))return;const occupant=matches.find(y=>y.court===n);if(occupant){if(occupant.status!=='assigned'){alert('This court has a started match.');return}if(!confirm('Replace '+occupant.id+' on Court '+n+'?'))return;occupant.court=null;occupant.status='pending';occupant.assignedOrder=0;}m.court=n;m.status='assigned';m.assignedOrder=++assignmentSerial;assigningMatch=null;save();render()});
 const cancelCourt=el().querySelector('[data-cancel-court]');if(cancelCourt)cancelCourt.onclick=()=>{assigningMatch=null;render()};
 el().querySelectorAll('[data-tab]').forEach(x=>x.onclick=()=>{tab=x.dataset.tab;render()});
 el().querySelectorAll('[data-group-nav]').forEach(x=>x.onclick=()=>{
  const target=x.dataset.groupNav;if(!allowGroupEventNavigation(target))return;if(viewOnly&&target==='home'){close();return}if(target==='home'){if(groupMain){save();groupHomeRender()}else close();return}if(target==='event'){assistMode=false;assistStep=0;tab='event';save();render();return}
  if(!assisting&&eventWorkspaceStage()!=='group'&&['tournament','match'].includes(target)){const stage=Number(eventWorkspaceStage());if(!groupKnockoutReady({started,matches}))return;openEventStage(String(stage),target==='match'?'match':'draw');return;}
  if(assisting){if(target==='teams')assistStep=1;else if(target==='tournament'&&assistComplete(1))assistStep=Math.max(2,Math.min(5,assistStep||2));else return;save();render();return}
  tab=target==='teams'?'players':target==='tournament'?'main':target;save();render();
 });
refreshGroupEventGate();
if(!el()._scsEventGateBound){el()._scsEventGateBound=true;const refresh=event=>{if(event.target.closest?.('[data-group-rules],[data-knockout-rules]'))ScsApi.events.keepEditorPosition(el(),'[data-group-rule-count]',refreshGroupEventGate);else queueMicrotask(refreshGroupEventGate);};el().addEventListener('input',refresh);el().addEventListener('change',refresh);}
connectGroupCourtPool();
window.SCSWorkspaceBounds?.commit();
let create=el().querySelector('[data-action="create"]');if(create)create.onclick=()=>{const input=el().querySelector('[data-title]');const proposed=String(input?input.value:title).trim().slice(0,120);if(!ScsApi.events.allowEventName(groupMain,proposed,groupEventId))return;title=proposed;if(!title){alert('Enter a tournament name before creating the groups.');if(input)input.focus();return}if(!groupSetupStatus().valid){alert(groupSetupStatus().message);return}config.per=groupSetupStatus().per;created=true;tab='main';save();render()};
}
function openMixedEvent(parent,event,state,onSave,onHome,section,keepParent=false){
 eventHomePage=true;
 mixedContext={onSave,onHome};viewOnly=false;groupMain=keepParent?parent:JSON.parse(JSON.stringify(parent));groupEventId=event.id;groupHome=false;
 applyState(state||{_scsClientTournamentId:event.id,_scsGroupEventId:event.id,_scsParentTournamentId:parent._scsClientTournamentId||parent.id,title:event.title,playersPerEntry:event.playersPerEntry===1?1:2,config:{groups:0,per:0,knockouts:1,top:2,bottom:1},assistMode:true});
 if(Number(config.knockouts)===0){eventHomePage=false;eventWorkspaceSelection.set(String(groupEventId),'group');setStageScope('group');}
 if(!el()){const root=document.createElement('div');root.id='scsGroupTournament';root.className='scs-gt-overlay';document.body.appendChild(root)}
 el().hidden=false;
 assistStep=0;eventPanel='setup';resultsPage='group';resultsGroup=0;resultsExpanded={};tab=section==='match'?'match':section==='flowchart'?'main':'event';if(!viewOnly&&groupEventSetupIssues(false).length)tab='event';const access=window.SCSTournamentEntry?.forParent?.(groupMain);if(access?.role==='event'){assistMode=false;assistStep=0;tab='event';}else if(access?.destination==='overview'){eventHomePage=false;assistMode=true;assistStep=0;}render();
}
function receiveLiveMatches(rows){if(groupHome||!started||!el()||el().hidden||!cloudTournamentId||!rows.some(m=>m.tournament_id===cloudTournamentId))return false;const source=SCSLiveMatches.overlay('tournaments',{id:cloudTournamentId,format:'group',state:{matches,_scsCloudTournamentId:cloudTournamentId}},rows).state;if(!SCSTournamentScores.merge('group',{matches},source))return false;refreshGroupComputedView();return true;}
function receiveRemoteScores(row){if(groupHome||!started||!row?.state||!(row.id===cloudTournamentId||row.state._scsClientTournamentId&&row.state._scsClientTournamentId===clientTournamentId))return false;const target={matches};if(!window.SCSTournamentScores?.merge('group',target,row.state))return false;try{const key=groupEventId?groupEventKey(groupEventId):KEY;const cached=JSON.parse(localStorage.getItem(key)||'null');if(cached){cached.matches=matches;localStorage.setItem(key,JSON.stringify(cached));}}catch(_){}refreshGroupComputedView();return true;}
async function assignFromDashboard(parent,item,onSave,onHome){
 setStageScope(item.stage??'group',item.event.id);
 try{
  openMixedEvent(parent,item.event,JSON.parse(JSON.stringify(item.state)),onSave,onHome,'match');
  el().hidden=false;await SCSEventCourtPool.whenReady(el());
  const popup=assignCourt(item.matchId,{onClose:()=>groupHomeRender(),afterAssign:async()=>{if(!await saveGroupTournamentNow())throw Error('Assignment saved on this device. Server sync is pending; close this window and retry Sync.');}});
  if(!popup)throw Error('This match is no longer available. Refresh and try another match.');
 }catch(error){el()?.remove();mixedContext=null;onHome();throw error;}
}


function receiveMaster(row){
 if(!row?.state||!el()||el().hidden)return false;const incoming=row.state,parentRefs=[groupMain?._scsCloudTournamentId,groupMain?._scsClientTournamentId,groupMain?.id].filter(Boolean);
 if(incoming._scsMainTournament){if(![row.id,incoming._scsClientTournamentId,incoming.id].some(id=>parentRefs.includes(id)))return false;const selected=groupMain?.activeEventId;groupMain=JSON.parse(JSON.stringify(incoming));if(groupMain.events?.some(e=>e.id===selected))groupMain.activeEventId=selected;if(el()?._scsSwipeContext)Object.assign(el()._scsSwipeContext.parent,groupMain);if(groupHome){if(el()._scsCourtDashboard)el()._scsCourtDashboard.refreshLocal();else groupHomeRender();}return true;}
 if(groupHome&&groupMain?.events?.some(e=>String(e.id)===String(incoming._scsGroupEventId||incoming._scsKoEventId||incoming._scsClientTournamentId))&&parentRefs.includes(incoming._scsParentTournamentId||incoming._scsKoMainId)){if(el()._scsCourtDashboard)el()._scsCourtDashboard.refreshLocal();else groupHomeRender();return true;}
 if(row.format!=='group'||groupHome||!(row.id===cloudTournamentId||String(incoming._scsGroupEventId||incoming._scsClientTournamentId)===String(groupEventId)))return false;
 const ref=incoming._scsParentTournamentId||incoming._scsKoMainId;if(ref&&parentRefs.length&&!parentRefs.includes(ref))return false;
 if(completionProceedBusy&&completionReview?.id===groupEventId)return false;
 const step=assistStep,mode=assistMode,page=tab,oldGroup=resultsGroup,expandedGroups=groupExpanded,expandedResults=resultsExpanded;applyState(JSON.parse(JSON.stringify(incoming)));assistStep=step;assistMode=mode;tab=page;resultsGroup=oldGroup;groupExpanded=expandedGroups;resultsExpanded=expandedResults;render(true);return true;
}
window.SCSGroupTournament={showEventEntry,openKnockoutChart,openAssistHome:()=>{if(viewOnly||window.SCSTournamentEntry?.forParent?.(groupMain)?.role==='event'||started&&window.SCSTournamentEntry?.forParent?.(groupMain)?.destination!=='overview')return false;eventHomePage=false;assistMode=true;assistFromEvent=false;assistStep=0;tab='event';render();return true;},assistHome:()=>{if(viewOnly||!assistMode)return;if(window.SCSTournamentEntry?.forParent?.(groupMain)?.destination==='overview'&&assistStep===0){close();return;}if(assistStep===7&&returnFromKnockoutChart())return;if(started){assistMode=false;assistFromEvent=false;assistStep=0;tab='event';save();render();return;}if(assistStep===0){if(assistFromEvent){assistMode=false;assistFromEvent=false;tab='event';save();render();}else close();return;}assistStep=0;save();render();},receiveLiveMatches,receiveMaster,setStageScope,stageTabs:eventStageTabs,openEventStage,refreshAssignments:refreshEventAssignments,showTournamentHome:groupHomeRender,showEventHome,openKnockoutStage:groupKnockoutOpen,assignFromDashboard,receiveRemoteScores,applyScoringRules:applyGroupRules,openMixedEvent,rememberResultExpanded,rememberGroupExpanded,startEvent:startTournament,assignCourt,startMatch,saveProgressNow:saveGroupTournamentNow,syncNow:syncGroupTournamentNow,selectGroupTeamSwap,undoGroupTeamSwap,rememberRosterExpanded,open,openLive:function(state){open('view',state)},close,playersManagerReturned,scoreUpdate,updateCompletedScore,openSection:function(section){const target=section==='match'?'match':section==='event'||section==='teams'?'event':'tournament';if(!allowGroupEventNavigation(target))return false;assistMode=false;assistFromEvent=false;assistStep=0;tab=section==='event'?'event':section==='teams'?'players':section==='match'?'match':'main';save();render()},returnFromScore:function(){if(el())el().hidden=false}};
window.SCSGroupTournament.keepParent=p=>{groupMain=p;};window.SCSGroupTournament.viewRoot=el;window.SCSGroupTournament.viewState=()=>({_scsCloudTournamentId:cloudTournamentId,_scsClientTournamentId:clientTournamentId,_scsGroupEventId:groupEventId,_scsParentTournamentId:groupMain?._scsClientTournamentId||groupMain?.id,started});window.SCSGroupTournament.disposePage=()=>{if(instanceDisposed)return;instanceDisposed=true;matrixSheetCleanup?.();instanceRoot=null;clearInterval(instanceTimer);layoutPreviewInstances.forEach(p=>p.disposePage());layoutPreviewInstances=[];};return window.SCSGroupTournament;
};
window.SCSGroupTournament=window.SCSCreateGroupTournament();
