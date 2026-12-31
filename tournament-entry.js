/* Tournament entry choice is per visit; existing password grants handle Remember. */
(function(){'use strict';let selection=null,lastEntry=null,returning=false;
 const owner=()=>String(authGetUser()?.id||'')+'|'+String(getMyClub()?.id||'');
 const aliases=state=>[state?._scsCloudTournamentId,state?._scsClientTournamentId,state?.id].filter(Boolean).map(String);
 function active(){if(selection&&selection.owner!==owner())selection=null;return selection;}
 function forParent(parent){const s=active();return s&&aliases(parent).some(id=>s.aliases.includes(id))?s:null;}
 function allowsState(state){const s=active();if(!s||s.role!=='event')return true;if(state?._scsMainTournament)return false;const logical=String(state?._scsCourtPoolEventId||state?._scsGroupEventId||state?._scsKoEventId||state?._scsClientTournamentId||'');const parent=String(state?._scsParentTournamentId||state?._scsKoMainId||state?._scsTeamMainId||'');return logical===s.eventId&&s.aliases.includes(parent);}
 function savedParent(format){const name=format==='group'?'scs_group_multi_event_v1':format==='team'?'scs_team_main_tournament_v1':'scs_knockout_multi_event_v1';let state;try{state=JSON.parse(localStorage.getItem(name)||'null');}catch(_){}return state;}
 function refreshEvents(row){
  const parent=row.state,format=row.format||parent._scsTournamentFormat||'knockout';
  const saved=savedParent(format);
  if(!saved?._scsMainTournament||!Array.isArray(saved.events))return row;
  const cloud=parent._scsCloudTournamentId||row.id;
  if(cloud&&saved._scsCloudTournamentId&&String(cloud)!==String(saved._scsCloudTournamentId))return row;
  const ids=aliases(parent).concat(row.id?[String(row.id)]:[]);
  if(!aliases(saved).some(id=>ids.includes(id)))return row;
  return {...row,state:{...parent,events:saved.events}};
 }
 async function exit(){
  if(returning)return;returning=true;const target=lastEntry;if(target?.owner===owner())target.row=refreshEvents(target.row);selection=null;window.TournamentNavigation?.close?.();
  try{if(target?.owner===owner()){
   const sourceId=(window.scsTournamentParentStack||[]).at(-1)?.id||'scsTournamentContinue';
   const accepted=await enter(target.row);
   if(accepted){const id=target.row.id||target.row.state._scsCloudTournamentId,format=target.row.format||target.row.state._scsTournamentFormat||'knockout';if(id)await window.scsOpenContinueTournament(id,format,sourceId,true);else{window.ScsApi?.events?.swipeViews?.prepareEntry?.(target.row.state);if(format==='group')window.SCSGroupTournament.open();else if(format==='team')window.SCSTeamTournament.open();else window.SCSTournament.open();}}else if(typeof scsReturnToTournamentParent==='function')scsReturnToTournamentParent();
  }else if(typeof scsReturnToTournamentParent==='function')scsReturnToTournamentParent();}finally{returning=false;}
 }

 async function enter(row,entryTarget=null,resume=null){if(!row?.state?._scsMainTournament)return true;const parent=row.state,previous=selection;lastEntry={row,owner:owner()};document.getElementById('scsTournamentAccessChoice')?.remove();return new Promise(resolve=>{
  const overlay=document.createElement('div');overlay.id='scsTournamentAccessChoice';overlay.className='scs-tournament-access-page scs-soft-entry';overlay.style.cssText='position:fixed;inset:0;z-index:2147483500;overflow:auto;box-sizing:border-box;padding:calc(20px + env(safe-area-inset-top,0px)) max(18px,env(safe-area-inset-right,0px)) calc(24px + env(safe-area-inset-bottom,0px)) max(18px,env(safe-area-inset-left,0px));background:var(--scs-ui-bg,var(--bg));color:var(--scs-ui-text,var(--text))';const form=document.createElement('form');form.className='scs-tournament-access-content';form.style.cssText='box-sizing:border-box;width:100%;margin:0;padding:0;background:transparent;color:inherit';form.setAttribute('aria-label','Tournament setup and access');
  form.innerHTML='<header class="scs-entry-titlebar"><button type="button" data-entry-cancel aria-label="Back">‹</button><h1 data-entry-title></h1></header><section class="scs-entry-card" data-entry-card="overview"><button type="button" class="scs-entry-heading" data-entry-overview><svg class="scs-entry-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19V5M4 19h16M8 15v-4M13 15V7M18 15V3"/></svg><span class="scs-entry-copy"><strong>Overview</strong><small>View all events, progress and results.</small><span class="scs-soft-action">View overview<svg viewBox="0 0 24 24" aria-hidden="true" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h17m-6-6 6 6-6 6"/></svg></span></span></button></section><section class="scs-entry-card" data-entry-card="admin"><button type="button" class="scs-entry-heading" data-entry-admin aria-expanded="false"><svg class="scs-entry-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3h8v6a4 4 0 0 1-8 0zM8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4M12 13v5m-5 3h10m-8-3h6v3"/></svg><span class="scs-entry-copy"><strong>Tournament Setup</strong><small>Create events, prepare draws and configure settings.</small><span class="scs-soft-action">Open setup<svg viewBox="0 0 24 24" aria-hidden="true" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9l7 7 7-7"/></svg></span></span></button><div class="scs-entry-body" data-entry-admin-fields hidden><div class="scs-entry-colour-row"><strong>Setup colour</strong><input type="color" data-entry-manager-colour aria-label="Tournament setup colour"></div><button type="button" class="scs-entry-enter" data-entry-admin-open>Open Tournament Setup →</button><p class="scs-entry-hint">Tournament admin password required.</p></div></section><section class="scs-entry-card" data-entry-card="event"><button type="button" class="scs-entry-heading" data-entry-event aria-expanded="false"><svg class="scs-entry-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 5V3h6v2M9 10h6M9 14h6M9 18h4"/></svg><span class="scs-entry-copy"><strong>Run Event</strong><small>Start matches, assign courts and approve results.</small><span class="scs-soft-action">Choose event<svg viewBox="0 0 24 24" aria-hidden="true" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9l7 7 7-7"/></svg></span></span></button><div class="scs-entry-body" data-entry-event-fields hidden><label class="scs-entry-event-label">Your event<select data-entry-event-select><option value="">Choose your event</option></select></label><div class="scs-entry-colour-row"><strong>Event colour</strong><input type="color" data-entry-event-colour aria-label="Selected event colour" disabled></div><button type="submit" class="scs-entry-enter" data-entry-event-open disabled>Run Event →</button><p class="scs-entry-hint" data-entry-event-password>Your event password is required.</p></div></section><p role="status" aria-live="polite" data-entry-status></p><small><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/></svg>You can remember your PIN on this device.</small>';
  const schedule=form.querySelector('[data-entry-card="overview"]').cloneNode(true);
  schedule.dataset.entryCard='schedule';
  schedule.hidden=true; // Temporarily hide the in-app schedule card; retain its functionality.
  const scheduleButton=schedule.querySelector('button');
  scheduleButton.removeAttribute('data-entry-overview');
  schedule.querySelector('path').setAttribute('d','M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4 M8 14h2 M14 14h2 M8 17h2');
  schedule.querySelector('strong').textContent='Tournament Schedule';
  schedule.querySelector('small').textContent='Follow upcoming matches, live scores and results.';
  schedule.querySelector('.scs-soft-action').firstChild.nodeValue='View schedule ';
  form.querySelector('[data-entry-card="event"]').after(schedule);
  // Navigation and palette controls are independent sibling buttons.
  for(const key of ['admin','event']){
   const heading=form.querySelector('[data-entry-'+key+']');
   const action=heading.querySelector('.scs-soft-action');
   action.firstChild.nodeValue=key==='admin'?'Open setup →':'Choose event →';
   action.querySelector('svg')?.remove();heading.removeAttribute('aria-expanded');
   const toggle=document.createElement('button');toggle.type='button';toggle.dataset.entryPalette=key;toggle.setAttribute('aria-expanded','false');toggle.className='scs-soft-action';toggle.style.cssText='width:100%;padding:12px 18px;background:transparent;border:0;border-top:1px solid #ffffff20;text-align:left;justify-content:space-between';toggle.innerHTML='<span>Colour palette</span><span aria-hidden="true">⌄</span>';heading.after(toggle);
  }
  const adminOpen=form.querySelector('[data-entry-admin-open]');adminOpen.hidden=true;adminOpen.style.setProperty('display','none','important');
  form.querySelector('[data-entry-admin-fields] .scs-entry-hint').remove();
  const eventFields=form.querySelector('[data-entry-event-fields]');
  const eventChoice=document.createElement('div');eventChoice.className='scs-entry-body';eventChoice.hidden=true;eventChoice.dataset.entryChoice='';const hiddenStyle=document.createElement('style');hiddenStyle.textContent='#scsTournamentAccessChoice [data-entry-choice][hidden],#scsTournamentAccessChoice [data-entry-admin-fields][hidden],#scsTournamentAccessChoice [data-entry-event-fields][hidden]{display:none!important}';form.append(hiddenStyle);eventFields.before(eventChoice);
  for(const selector of ['.scs-entry-event-label','[data-entry-event-open]','[data-entry-event-password]'])eventChoice.append(eventFields.querySelector(selector));
  // Ordinary access choices, not a sequential creation wizard.
  const events=parent.events||[],progress=window.SCSTournamentLocal?.eventSetupProgress?.(parent)||[];
  form.querySelector('[data-entry-card="admin"] strong').textContent='Prepare Tournament';
  form.querySelector('[data-entry-card="event"] strong').textContent='Conduct Tournament';
  const overviewCard=form.querySelector('[data-entry-card="overview"]');
  form.querySelector('[data-entry-card="event"]').after(overviewCard);
  for(const [key,description] of [['admin','Create events, teams and draws'],['event','Assign courts, play and score'],['overview','Live progress, draws and results']]){
   form.querySelector('[data-entry-card="'+key+'"] .scs-entry-copy small').textContent=description;
  }
  const titleCaption=document.createElement('span');titleCaption.className='scs-entry-title-caption';titleCaption.textContent='Tournament Manager';form.querySelector('.scs-entry-titlebar').append(titleCaption);

  form.querySelector('[data-entry-event]').disabled=!events.length;form.querySelector('[data-entry-palette="event"]').disabled=!events.length;

  scheduleButton.onclick=()=>{if(!busy)window.SCSTournamentCourts.openSchedule(overlay,form,parent,scheduleButton);};
  form.querySelector('[data-entry-title]').textContent=parent.title||row.title||'Tournament';const select=form.querySelector('[data-entry-event-select]');for(const e of parent.events||[])select.append(new Option(e.title||e.name||'Event',String(e.id)));
  const theme=window.ScsApi?.tournamentTheme;theme?.register(parent,parent.events||[]);theme?.attach(overlay,'default');
  const managerColour=form.querySelector('[data-entry-manager-colour]'),eventColour=form.querySelector('[data-entry-event-colour]');
  let busy=false,expanded=null;const finish=(ok)=>{overlay.remove();resolve(ok);},status=form.querySelector('[data-entry-status]');
  function updateColours(){const event=(parent.events||[]).find(e=>String(e.id)===select.value);managerColour.value=theme?.get().organizer||'#184c87';managerColour.disabled=busy||!theme;eventColour.disabled=busy||!event||!theme;eventColour.value=event?theme?.eventColor(event,parent)||theme?.palette('default').base:theme?.palette('default').base||'#184c87';form.querySelector('[data-entry-event-open]').disabled=busy||!event;form.querySelector('[data-entry-event-password]').textContent=event?(event.title||event.name||'Event')+' event password required.':'Your event password is required.';eventColour.setAttribute('aria-label',event?(event.title||event.name||'Event')+' colour':'Selected event colour');syncManagerPalette?.();syncEventPalette?.();}
  function expand(role){if(busy)return;if(role==='event'&&!select.value){if(events.length===1)select.value=String(events[0].id);else{eventChoice.hidden=false;status.textContent='Choose an event to change its colour.';select.focus();return;}}expanded=expanded===role?null:role;for(const key of ['admin','event']){const on=expanded===key;form.querySelector('[data-entry-palette="'+key+'"]').setAttribute('aria-expanded',String(on));form.querySelector('[data-entry-'+key+'-fields]').hidden=!on;form.querySelector('[data-entry-card="'+key+'"]').classList.toggle('is-expanded',on);}status.textContent='';updateColours();}
  form.querySelector('[data-entry-cancel]').onclick=()=>{if(busy)return;selection=null;finish(false);};
  function chooseEvent(){if(busy||!events.length)return;eventChoice.hidden=false;if(events.length===1){select.value=String(events[0].id);updateColours();void open('event');}else if(select.value){void open('event');}else select.focus();}
  form.querySelector('[data-entry-admin]').onclick=()=>open('admin','overview');form.querySelector('[data-entry-event]').onclick=chooseEvent;for(const key of ['admin','event'])form.querySelector('[data-entry-palette="'+key+'"]').onclick=()=>expand(key);select.onchange=()=>{status.textContent='';updateColours();};
  managerColour.oninput=()=>{try{theme.set('organizer',managerColour.value);status.textContent='Tournament setup colour updated on this device.';}catch(error){status.textContent=error.message;}};
  eventColour.oninput=()=>{const event=(parent.events||[]).find(e=>String(e.id)===select.value);if(!event||busy)return;try{theme.setEvent(theme.eventKey(parent,event.id),eventColour.value);status.textContent=(event.title||event.name||'Event')+' colour updated on this device.';}catch(error){status.textContent=error.message;}};
  const syncManagerPalette=theme?.colourPicker?.(managerColour,{icons:true}),syncEventPalette=theme?.colourPicker?.(eventColour,{icons:true});
  updateColours();
  async function open(role,destination=role==='admin'?'overview':null){if(busy)return;const event=role==='event'?(parent.events||[]).find(e=>String(e.id)===select.value):null;if(role==='event'&&!event){status.textContent='Choose your event first.';return;}busy=true;form.querySelectorAll('button,select,input').forEach(n=>n.disabled=true);syncManagerPalette?.();syncEventPalette?.();selection={role,destination,initialView:role==='admin'&&destination==='overview'&&entryTarget==='schedule'?'courts':null,initialViewOpened:false,eventId:event?String(event.id):null,aliases:aliases(parent),owner:owner(),opened:false};
   try{let allowed;if(role==='admin')allowed=await window.SCSEventEditor.enterOverview(parent);else{const state=await window.SCSTournamentLocal.ensureEvent(parent,event,{entry:true});if(!state)throw Error('This event is not available yet. Ask the tournament admin to publish it.');allowed=await window.SCSEventEditor.openSelectedEvent(state);}if(!allowed){selection=previous;status.textContent='Access was not confirmed. Choose how to enter.';return;}finish(true);}catch(error){selection=previous;status.textContent=error.message||'Could not open this access mode.';}finally{busy=false;if(form.isConnected){form.querySelectorAll('button,select,input').forEach(n=>n.disabled=false);form.querySelector('[data-entry-event]').disabled=!events.length;form.querySelector('[data-entry-palette="event"]').disabled=!events.length;updateColours();}}
  }
  form.querySelector('[data-entry-overview]').onclick=()=>open('admin','landing');form.querySelector('[data-entry-admin-open]').onclick=()=>open('admin','overview');form.onsubmit=e=>{e.preventDefault();if(!eventChoice.hidden)open('event');};overlay.append(form);document.body.append(overlay);if(entryTarget==='schedule'){status.textContent='Open Tournament Setup to publish the player schedule.';}
  else if(entryTarget==='create-event'){void open('admin','overview');}
  else if(entryTarget==='start-event'){
   if(!events.length){status.textContent='Create and publish an event first.';}
   else{eventChoice.hidden=false;const ready=progress.find(item=>item.ready&&!item.started)||progress.find(item=>item.ready);if(ready){select.value=ready.id;updateColours();}else status.textContent='Select a published event. If needed, complete setup in Tournament Setup first.';}
  }
  if(resume?.kind==='tournament'&&resume.id===String(row.id||parent._scsCloudTournamentId||'')){
   // Reuse the ordinary entry path, including any password dialog. No saved access proof is used.
   if(resume.role==='event'&&(parent.events||[]).some(e=>String(e.id)===resume.eventId)){select.value=resume.eventId;updateColours();void open('event');}
   else if(resume.role==='admin'){void open('admin',resume.destination==='landing'?'landing':'overview');}
  }
 });}
 async function enterSaved(format,entryTarget=null){const state=savedParent(format);return state?enter({format,state,title:state.title},entryTarget):true;}
 window.SCSTournamentEntry=Object.freeze({enter,enterSaved,active,forParent,allowsState,exit});
 document.addEventListener('click',e=>{const s=active();if(!s)return;const back=e.target.closest?.('[data-event-return-home]');if(back){e.preventDefault();e.stopImmediatePropagation();exit();}},true);
})();
