/* V403: Common Players page entry for all tournament types. */
(function(){'use strict';window.SCSTournamentPlayersPage={open:function(options){var api=window.ScsApi&&window.ScsApi.players;if(!api||typeof api.select!=='function'){console.error('Shared Players Manager unavailable');return false;}return api.select({host:options&&options.host,editorState:options&&options.editorState,selected:Array.isArray(options&&options.selected)?options.selected:[],onDone:function(players){if(options&&typeof options.onDone==='function')options.onDone(Array.isArray(players)?players:[]);}});}};})();

/* Event-only bulk doubles import; uses the existing V2 Players Manager API. */
(function(){'use strict';
const api=window.SCSTournamentPlayersPage;
const CREATE_CLUB="__scs_bulk_create_club__";
const key=n=>String(n??'').normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase();
const pairKey=p=>p.map(key).sort().join('\u0000');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function parse(text,size=2){
 const pairs=[],seen=new Set();
 String(text??'').split(/\r?\n/).forEach((line,i)=>{
  if(!line.trim())return;
  const parts=line.split(/[/／]/);
  if(parts.length!==size||parts.some(n=>!n.trim()))throw Error('Line '+(i+1)+(size===1?': enter one player name.':': enter exactly two names separated by /.'));
  const names=parts.map(n=>scsRequireValidPlayerName(n));
  for(const name of names){if(seen.has(key(name)))throw Error('Line '+(i+1)+': '+name+' appears more than once.');seen.add(key(name));}
  pairs.push(names);
 });
 if(!pairs.length)throw Error(size===1?'Paste at least one player.':'Paste at least one doubles team.');
 if(pairs.length>64)throw Error(size===1?'Maximum 64 players per event.':'Maximum 64 teams per event.');
 return pairs;
}
function plan(pairs,teams,roster,clubId,size=2){
 if(!clubId)throw Error('Select a club before previewing.');
 roster=roster.filter(r=>String(r.subClubId)===String(clubId));
 const existing=new Set(teams.filter(p=>p.length===size).map(pairKey)),used=new Set(teams.flat().map(key)),byName=new Map();
 for(const r of roster){if(!r.player)continue;const k=key(r.player),rows=byName.get(k)||[];if(!rows.some(p=>p.playerId&&p.playerId===r.playerId))rows.push(r);byName.set(k,rows);}
 const additions=[],skipped=[],missing=[],records=[];
 for(const pair of pairs){
  if(existing.has(pairKey(pair))){skipped.push(pair);continue;}
  const resolved=pair.map(name=>{
   if(used.has(key(name)))throw Error(name+(size===1?' is already selected in this event.':' is already assigned to another team in this event.'));
   const matches=byName.get(key(name))||[];
   if(matches.length>1)throw Error('Multiple different player records named '+name+' exist in the selected club. Resolve that club’s duplicate in Players Manager first.');
   if(matches.length===1){records.push(matches[0]);return matches[0].player;}
   missing.push(name);return name;
  });
  additions.push(resolved);
 }
 if(teams.length+additions.length>64)throw Error(size===1?'Maximum 64 players per event.':'Maximum 64 teams per event.');
 return {additions,skipped,missing,records};
}
function mergeDetails(selected,records){
 const out=(selected||[]).slice();
 for(const r of records){
  const matching=out.filter(p=>key(p.player||p.name)===key(r.player));
  if(matching.some(p=>p.playerId&&r.playerId&&String(p.playerId)!==String(r.playerId)))throw Error('Selected player identity conflicts with '+r.player+'. Resolve it in Players Manager.');
  if(matching.length>1)throw Error('Ambiguous selected player: '+r.player);
  if(!matching.length)out.push(r);
  else if(!matching[0].playerId)out[out.indexOf(matching[0])]=r;
 }
 return out;
}
async function loadDirectory(){
 if(typeof window.scsTournamentRosterV2!=='function')throw Error('V2 Players Manager is unavailable. Sign in again.');
 const data=await window.scsTournamentRosterV2('list');
 if(!data?.parent?.id||!Array.isArray(data.clubs))throw Error('Could not verify the club directory.');
 return {parent:data.parent,clubs:data.clubs};
}
async function loadRoster(clubId){
 const {parent,clubs}=await loadDirectory();
 const directory=clubs,target=directory.find(c=>String(c.id)===String(clubId));
 if(!target)throw Error('Selected club is no longer available. Reopen Bulk Registration.');
 const data=await window.scsTournamentRosterV2('players',{parentId:parent.id,clubId:String(target.id)});
 if(!Array.isArray(data.rows))throw Error('Could not verify the registered roster.');
 const roster=data.rows.filter(m=>m.nickname&&m.player_id&&String(m.club_id)===String(target.id)).map(m=>{
  const p=m.players||{},club=directory.find(c=>String(c.id)===String(m.club_id));
  if(!club)throw Error('Roster contains an unknown club. Refresh Players Manager.');
  const g=String(p.gender||'').toLowerCase(),level=Number(p.level);
  return {playerId:m.player_id,player:String(m.nickname).trim(),subClubId:club.id,subClub:club.name||'',gender:/^(f|female|woman|women|lady|ladies|l)$/.test(g)?'Female':/^(m|male|man|men|m)$/.test(g)?'Male':p.gender||null,level:Number.isInteger(level)&&level>=1&&level<=5?level:null};
 });
 return {parent,clubs,roster,target};
}
function clubOptions(parent,clubs,label){
 return '<option value="">Select '+label.toLowerCase()+'</option>'+clubs.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('');
}
function card(format,size=2){
 const label=format==='team'?'Sub-club':'Sub-event';
 return '<section class="scs-tm-pool scs-bulk-doubles" style="margin-bottom:12px"><button type="button" data-bulk-open style="width:100%;text-align:left;padding:8px 0;background:transparent;color:inherit;border:0;font:inherit" aria-expanded="false"><svg class="scs-bulk-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="9" cy="7" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v2"/></svg><span class="scs-bulk-copy"><strong>Bulk Registration</strong><small>Import '+(size===1?'singles players':'doubles pairs')+'</small></span><span class="scs-bulk-arrow" aria-hidden="true">›</span></button><div data-bulk-panel hidden style="padding:12px 0 0"><div style="margin-bottom:12px"><label for="scsBulkClub">'+label+'</label><div style="display:flex;gap:8px;align-items:center;margin-top:6px"><select id="scsBulkClub" data-bulk-club style="flex:1;min-width:0"><option value="">Select '+label.toLowerCase()+'</option></select><button type="button" data-bulk-new>+ New</button></div><small data-bulk-target style="display:block;margin-top:6px"></small></div><div data-bulk-create-panel hidden style="margin:0 0 12px;padding:12px;border:1px solid currentColor;border-radius:10px"><strong>Create New '+label+'</strong><small data-bulk-create-parent style="display:block;margin:4px 0 10px"></small><label style="display:block;margin-bottom:8px">'+label+' name<input data-bulk-create-name type="text" maxlength="100" autocomplete="off" style="display:block;width:100%;box-sizing:border-box"></label><label style="display:block;margin-bottom:10px">Main club administrator password<input data-bulk-create-password type="password" autocomplete="off" style="display:block;width:100%;box-sizing:border-box"></label><div style="display:grid;gap:8px"><button type="button" data-bulk-create-confirm class="scs-tm-primary">Create &amp; Select</button><button type="button" data-bulk-create-cancel>Cancel</button></div><p data-bulk-create-status role="status" aria-live="polite"></p></div><label style="display:block"><strong>'+(size===1?'Enter player names':'Enter player pairs')+'</strong><br><small>'+(size===1?'One player per line':'One team per line · Separate names with /')+'</small><textarea data-bulk-text rows="6" style="display:block;width:100%;box-sizing:border-box;margin:8px 0;font:inherit;padding:10px;border-radius:8px;background:transparent;color:inherit;border:1px solid currentColor" placeholder="'+(size===1?'Ajit&#10;Mohan R':'Ajit / Govind&#10;Mohan R / Praneeth B')+'"></textarea></label><div style="display:flex;justify-content:space-between;margin-bottom:10px"><small data-bulk-count>0 '+(size===1?'players':'teams')+' entered</small><button type="button" data-bulk-clear>Clear</button></div><button type="button" data-bulk-preview class="scs-tm-primary" style="width:100%" disabled>Preview '+(size===1?'Players':'Teams')+'</button><div data-bulk-results></div><p data-bulk-status role="status" aria-live="polite"></p></div></section>';
}
// Shared registration settings for singles and doubles. The existing roster API
// requires an initial player claim password; the tournament form does not prompt for it.
const BULK_PLAYER_DEFAULT_PASSWORD='1234';
function registrationSettings(missing,clubName){
 const levels=(useDefault=false)=>(useDefault?'<option value="">Use default</option>':'')+[1,2,3,4,5].map(n=>'<option value="'+n+'" '+(!useDefault&&n===5?'selected':'')+'>'+n+(n===1?' — Strongest':n===5?' — Weakest':'')+'</option>').join('');
 const genders=(useDefault=false)=>'<option value="">'+(useDefault?'Use default':'Select gender')+'</option><option value="Male">Male</option><option value="Female">Female</option>';
 return '<section class="scs-bulk-registration-settings" aria-label="New player registration">'+
 '<div class="scs-bulk-settings-heading"><strong>New player registration</strong><span>'+missing.length+' new</span></div>'+
 '<p class="scs-bulk-settings-hint">Registering in <strong>'+esc(clubName)+'</strong>. Set defaults for all new players.</p>'+
 '<label class="scs-bulk-field"><span>Default gender</span><select data-bulk-default-gender>'+genders()+'</select></label>'+
 '<label class="scs-bulk-field"><span>Default level</span><select data-bulk-default-level>'+levels()+'</select></label>'+
 '<details class="scs-bulk-individual"><summary>Individual player settings ('+missing.length+')</summary>'+
 missing.map((name,i)=>'<div class="scs-bulk-player-settings"><strong>'+esc(name)+'</strong><label class="scs-bulk-field"><span>Gender</span><select data-bulk-gender="'+i+'">'+genders(true)+'</select></label><label class="scs-bulk-field"><span>Level</span><select data-bulk-level="'+i+'">'+levels(true)+'</select></label></div>').join('')+'</details></section>';
}
function bind(host,options){
 const size=options.state?.playersPerEntry===1?1:2;
 const box=host?.querySelector('[data-bulk-open]')?.closest('.scs-bulk-doubles');if(!box)return;
 const q=s=>box.querySelector(s),panel=q('[data-bulk-panel]'),input=q('[data-bulk-text]'),status=q('[data-bulk-status]'),results=q('[data-bulk-results]');
 const open=q('[data-bulk-open]'),preview=q('[data-bulk-preview]'),clubSelect=q('[data-bulk-club]');
 const grant=window.SCSEventEditor?.bindBulkPlayerSelector?.(box,host,options);
 const createPanel=q('[data-bulk-create-panel]'),createName=q('[data-bulk-create-name]'),createPassword=q('[data-bulk-create-password]'),createStatus=q('[data-bulk-create-status]'),createParent=q('[data-bulk-create-parent]');
 const label=options.state?._scsEventFormat==='team'?'Sub-club':'Sub-event';
 let creating=false;
 let busy=false,ready=null,directoryReady=false,directoryParent='',directoryName='',previousClub='';
 const allowed=()=>box.isConnected&&options.isCurrent()&&host.dataset.tournamentMode!=='viewer'&&grant?.current?.()===true;
 const check=()=>{if(!allowed())throw Error('Tournament, event or sign-in changed. Reopen Players and Teams.');};
 const checkEdit=()=>{check();if(!grant())throw Error('Event editing access changed. No additional players were registered. Confirm again.');};
 const freeze=on=>{busy=on;box.querySelectorAll('button,input,select,textarea').forEach(el=>{el.disabled=on||el.hasAttribute('data-editor-disabled');});if(!on){const blocked=!directoryReady||!allowed();preview.disabled=blocked||creating||!clubSelect.value;clubSelect.disabled=blocked;q('[data-bulk-new]').disabled=blocked;input.disabled=blocked;q('[data-bulk-clear]').disabled=blocked;}};
 const invalidate=()=>{ready=null;results.replaceChildren();};
 open.onclick=async()=>{
  if(busy)return;
  panel.hidden=!panel.hidden;open.setAttribute('aria-expanded',String(!panel.hidden));
  if(panel.hidden){if(creating)closeCreate(previousClub);return;}
  if(directoryReady&&allowed())return;
  directoryReady=false;freeze(true);status.textContent='Loading sub-events…';
  try{
   check();const {parent,clubs}=await loadDirectory();check();directoryParent=String(parent.id);directoryName=parent.name;
   clubSelect.innerHTML=clubOptions(parent,clubs,label);
   if(clubs.length===1)clubSelect.value=String(clubs[0].id);
   previousClub=clubSelect.value;directoryReady=true;status.textContent='';updateTarget();
  }catch(e){status.textContent=(e.message||String(e))+' Close and reopen this card to retry.';}finally{freeze(false);}
 };
 function closeCreate(selection){
  creating=false;createPanel.hidden=true;createName.value='';createPassword.value='';createStatus.textContent='';
  clubSelect.value=selection||'';previousClub=clubSelect.value;preview.disabled=!directoryReady||!allowed()||!clubSelect.value;updateTarget();
 }
 function updateTarget(){q('[data-bulk-target]').textContent=clubSelect.value?'Register players under '+clubSelect.selectedOptions[0].textContent:'Select or create a '+label.toLowerCase()+' first.';}
 clubSelect.onchange=()=>{if(busy)return;invalidate();status.textContent='';closeCreate(clubSelect.value);};
 q('[data-bulk-new]').onclick=()=>{if(busy||!directoryReady)return;if(!allowed()){status.textContent='Tournament, event or sign-in changed. Reopen Bulk Registration.';freeze(false);return;}invalidate();creating=true;previousClub=clubSelect.value;createParent.textContent='Under '+directoryName;createStatus.textContent='';createPanel.hidden=false;preview.disabled=true;createName.focus();};
 q('[data-bulk-create-cancel]').onclick=()=>{if(!busy)closeCreate(previousClub);};
 q('[data-bulk-create-confirm]').onclick=async()=>{
  if(busy||!creating)return;
  const name=createName.value.trim(),password=createPassword.value;
  if(!name||name.length>100||!password||password.length>256){createStatus.textContent='Enter a '+label.toLowerCase()+' name and main club administrator password.';return;}
  freeze(true);createStatus.textContent='Creating '+label.toLowerCase()+'…';let created=null;
  try{
   check();const before=await loadDirectory();check();
   if(String(before.parent.id)!==directoryParent)throw Error('Main club changed. Reopen Bulk Registration.');
   if(before.clubs.some(c=>key(c.name)===key(name)))throw Error(label+' already exists. Select it from the list.');
   const response=await window.scsTournamentRosterV2('create',{parentId:directoryParent,name,password});
   if(!response?.id||String(response.parent_club_id)!==directoryParent)throw Error('Could not confirm sub-club creation. Refresh the club list before retrying.');
   created=response;check();
   // The verified create response is sufficient to select the new club even if a fresh list request fails.
   // Preview performs a fresh scoped roster lookup before any player registration.
   const clubs=[...before.clubs,created].sort((a,b)=>String(a.name).localeCompare(String(b.name)));
   clubSelect.innerHTML=clubOptions(before.parent,clubs,label);directoryReady=true;closeCreate(String(created.id));
   status.textContent=created.name+' created and selected. Preview '+(size===1?'Players':'Teams')+' to continue.';
  }catch(e){
   if(created){directoryReady=false;closeCreate('');status.textContent=label+' created. Reopen Bulk Registration to refresh the list.';}
   else {createStatus.textContent=e.message||String(e);}
  }finally{createPassword.value='';freeze(false);}
 };
 input.oninput=()=>{invalidate();status.textContent='';q('[data-bulk-count]').textContent=input.value.split(/\r?\n/).filter(line=>{const p=line.split(/[/／]/);return p.length===size&&p.every(n=>n.trim());}).length+' '+(size===1?'players':'teams')+' entered';};
 q('[data-bulk-clear]').onclick=()=>{input.value='';input.oninput();};
 preview.onclick=async()=>{
  if(busy)return;invalidate();const clubId=clubSelect.value;
  if(!clubId||creating){status.textContent='Select or create a '+label.toLowerCase()+' first.';return;}
  freeze(true);status.textContent='Checking registered players in selected club…';
  try{
   check();const pairs=parse(input.value,size),directory=await loadRoster(clubId);check();
   if(String(directory.parent.id)!==directoryParent)throw Error('Club changed. Reopen Bulk Registration.');
   const teams=options.teams(),p=plan(pairs,teams,directory.roster,clubId,size);mergeDetails(options.selected(),p.records);
   if(!directory.clubs.some(c=>String(c.id)===clubId))throw Error('Select a '+label.toLowerCase()+' first.');
   ready={pairs,directory,p,clubId,signature:JSON.stringify(teams)};
   results.innerHTML='<div style="margin:12px 0"><strong>'+(size===1?pairs.length+' players':pairs.length+' teams · '+(pairs.length*size)+' players')+'</strong><p>'+p.records.length+' existing players to add · '+p.missing.length+' new registrations<br>'+p.additions.length+' '+(size===1?'players':'teams')+' to add · '+p.skipped.length+' already in event</p></div>'+
    p.additions.map((pair,i)=>'<div style="padding:8px 0;border-bottom:1px solid currentColor"><small>'+(size===1?'Player ':'Team ')+(teams.length+i+1)+'</small><div>'+pair.map(n=>esc(n)+(p.missing.some(m=>key(m)===key(n))?' <small>· New</small>':' <small>· Existing</small>')).join('<br>')+'</div></div>').join('')+
    (p.missing.length?registrationSettings(p.missing,directory.target.name):'')+
    (p.additions.length?'<button type="button" data-bulk-confirm class="scs-tm-primary scs-bulk-confirm" style="width:100%;margin-top:12px">Confirm &amp; '+(size===1?'Add '+p.additions.length+' Players':'Form '+p.additions.length+' Teams')+'</button>':'');
   const confirm=q('[data-bulk-confirm]');if(confirm)confirm.onclick=apply;
   status.textContent=p.additions.length?'':(size===1?'All pasted players already exist in this event.':'All pasted teams already exist in this event.');
  }catch(e){invalidate();status.textContent=e.message||String(e);}
  finally{freeze(false);}
 };
 async function apply(){
  if(busy||!ready)return;
  const current=ready;let registered=0,attempted=false;
  const password=BULK_PLAYER_DEFAULT_PASSWORD,clubId=current.clubId;
  if(clubSelect.value!==clubId){invalidate();status.textContent='Club changed. Preview again.';return;}
  const settings=current.p.missing.map((name,i)=>({name,gender:q('[data-bulk-gender="'+i+'"]')?.value||q('[data-bulk-default-gender]')?.value,level:Number(q('[data-bulk-level="'+i+'"]')?.value||q('[data-bulk-default-level]')?.value)}));
  if(settings.length&&(!current.directory.clubs.some(c=>String(c.id)===clubId)||settings.some(s=>!['Male','Female'].includes(s.gender)||!Number.isInteger(s.level)||s.level<1||s.level>5))){status.textContent='Select a sub-club and confirm gender and level for all new players.';return;}
  freeze(true);status.textContent='Verifying event editing access…';
  try{
   check();if(!grant?.prepare||!await grant.prepare())throw Error('Event editing access was not confirmed. No players were registered.');
   checkEdit();status.textContent='Verifying registration…';let fresh=await loadRoster(clubId);checkEdit();
   if(JSON.stringify(options.teams())!==current.signature||String(fresh.parent.id)!==String(current.directory.parent.id))throw Error('Event or club changed. Preview again.');
   let p=plan(current.pairs,options.teams(),fresh.roster,clubId,size);mergeDetails(options.selected(),p.records);
   // A missing name may have been registered since preview. Reuse it; never replace a previously resolved ID.
   if(current.p.records.some(r=>!p.records.some(n=>key(n.player)===key(r.player)&&String(n.playerId)===String(r.playerId)))||p.missing.some(n=>!settings.some(s=>key(s.name)===key(n))))throw Error('Registered player identities changed. Preview again before confirming.');
   if(settings.length&&!fresh.clubs.some(c=>String(c.id)===clubId))throw Error('Registration sub-club is no longer available.');
   for(const s of settings.filter(s=>p.missing.some(n=>key(n)===key(s.name)))){
    checkEdit();if(JSON.stringify(options.teams())!==current.signature)throw Error('Event teams changed. Preview again.');
    status.textContent='Registering '+s.name+'…';
    attempted=true;
    const response=await window.scsTournamentRosterV2('register',{clubId,password,name:s.name,gender:s.gender,level:s.level,rating:1});
    if(response?.duplicate){
     const refreshed=await loadRoster(clubId);checkEdit();
     if(String(refreshed.parent.id)!==String(current.directory.parent.id)||!refreshed.roster.some(r=>key(r.player)===key(s.name)))throw Error('Could not verify existing player '+s.name+'. Preview again.');
    }else if(!response?.id)throw Error('Could not confirm registration of '+s.name+'. Preview again.');
    else registered++;
   }
   if(settings.length)fresh=await loadRoster(clubId);
   checkEdit();if(JSON.stringify(options.teams())!==current.signature||String(fresh.parent.id)!==String(current.directory.parent.id))throw Error('Event or club changed. Preview again.');
   p=plan(current.pairs,options.teams(),fresh.roster,clubId,size);
   if(current.p.records.some(r=>!p.records.some(n=>key(n.player)===key(r.player)&&String(n.playerId)===String(r.playerId))))throw Error('Registered player identities changed. Preview again.');
   if(p.missing.length)throw Error('Some registrations could not be verified. Preview again.');
   const selected=mergeDetails(options.selected(),p.records);
   checkEdit();await options.apply(p.additions,selected,p.records);
  }catch(e){invalidate();status.textContent=(e.message||String(e))+(attempted?' Some player registrations may already be saved ('+registered+' confirmed). Preview again to reuse them.':'');}
  finally{freeze(false);}
 }
}
function singlesNames(values){
 const names=[],seen=new Set(),identities=new Map();
 for(const item of values||[]){const name=String(typeof item==='string'?item:item?.player||item?.name||'').trim(),id=key(name);if(name&&item&&typeof item==='object'&&item.playerId){const identity=String(item.playerId);if(identities.has(id)&&identities.get(id)!==identity)throw Error('Two selected players have the same name: '+name+'. Use distinct registered names.');identities.set(id,identity);}if(name&&!seen.has(id)){seen.add(id);names.push(name);}}
 return names;
}
function singlesEntries(names,existing=[],details=[]){
 let id=Math.max(0,...existing.map(e=>Number(e.id)||0));
 return singlesNames(names).map(name=>{
  const old=existing.find(e=>key(e.name)===key(name)&&!e._scsPendingTeam);
  const playerDetails=details.filter(p=>key(p.player||p.name)===key(name));
  return {...(old||{id:++id}),name,playerDetails:playerDetails.length?playerDetails:old?.playerDetails||[]};
 });
}
// The minus button removes an event selection only; never call the club roster API.
function rosterRemoveRow(name,markup,assigned=false){
 return '<div class="scs-event-roster-row">'+markup+'<button type="button" class="scs-event-roster-minus" data-remove-roster-player="'+esc(name)+'" aria-label="Remove '+esc(name)+' from this event" title="'+(assigned?'Remove this player from their team first':'Remove from this event')+'" '+(assigned?'disabled':'')+'>−</button></div>';
}
function rosterWithoutPlayer(name,names,details,teams=[],size=1){
 const k=key(name),same=p=>key(typeof p==='string'?p:p?.player||p?.name)===k;
 if(!k||!names.some(same))return null;
 if(size!==1&&teams.some(t=>t.some(same)))return null;
 const ids=new Set((details||[]).filter(same).map(p=>p.playerId).filter(Boolean).map(String));
 if(ids.size>1)throw Error('Multiple player records share this name. Use Players Manager to resolve the selection.');
 return {names:names.filter(p=>!same(p)),details:(details||[]).filter(p=>!same(p)),same};
}
function bindRosterRemoval(host,state,remove){
 if(!host)return;
 host.querySelectorAll('[data-remove-roster-player]').forEach(button=>{
  const canEdit=window.SCSEventEditor?.bindPlayerSelector?.(button,host,state)||(()=>host.dataset.tournamentMode!=='viewer');
  button.onclick=event=>{
   event.stopPropagation();
   if(button.disabled||!button.isConnected||!host.contains(button))return;
   if(!canEdit()){alert('Editing access is required. Reopen this event and enter its password.');return;}
   remove(button.dataset.removeRosterPlayer);
  };
 });
}
api.rosterRemoveRow=rosterRemoveRow;api.rosterWithoutPlayer=rosterWithoutPlayer;api.bindRosterRemoval=bindRosterRemoval;
api.singlesNames=singlesNames;api.singlesEntries=singlesEntries;
api.bulkDoubles={card,bind,parse,plan,mergeDetails};
})();
