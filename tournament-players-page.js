/* V403: Common Players page entry for all tournament types. */
(function(){'use strict';window.SCSTournamentPlayersPage={open:function(options){var api=window.ScsApi&&window.ScsApi.players;if(!api||typeof api.select!=='function'){console.error('Shared Players Manager unavailable');return false;}return api.select({host:options&&options.host,editorState:options&&options.editorState,selected:Array.isArray(options&&options.selected)?options.selected:[],onDone:function(players){if(options&&typeof options.onDone==='function')options.onDone(Array.isArray(players)?players:[]);}});}};})();

/* Event-only bulk doubles import; uses the existing V2 Players Manager API. */
(function(){'use strict';
const api=window.SCSTournamentPlayersPage;
const key=n=>String(n??'').normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase();
const pairKey=p=>p.map(key).sort().join('\u0000');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function parse(text){
 const pairs=[],seen=new Set();
 String(text??'').split(/\r?\n/).forEach((line,i)=>{
  if(!line.trim())return;
  const parts=line.split(/[/／]/);
  if(parts.length!==2||parts.some(n=>!n.trim()))throw Error('Line '+(i+1)+': enter exactly two names separated by /.');
  const names=parts.map(n=>scsRequireValidPlayerName(n));
  for(const name of names){if(seen.has(key(name)))throw Error('Line '+(i+1)+': '+name+' appears more than once.');seen.add(key(name));}
  pairs.push(names);
 });
 if(!pairs.length)throw Error('Paste at least one doubles team.');
 if(pairs.length>64)throw Error('Maximum 64 teams per event.');
 return pairs;
}
function plan(pairs,teams,roster){
 const existing=new Set(teams.filter(p=>p.length===2).map(pairKey)),used=new Set(teams.flat().map(key)),byName=new Map();
 for(const r of roster){if(!r.player)continue;const k=key(r.player),rows=byName.get(k)||[];if(!rows.some(p=>p.playerId&&p.playerId===r.playerId))rows.push(r);byName.set(k,rows);}
 const additions=[],skipped=[],missing=[],records=[];
 for(const pair of pairs){
  if(existing.has(pairKey(pair))){skipped.push(pair);continue;}
  const resolved=pair.map(name=>{
   if(used.has(key(name)))throw Error(name+' is already assigned to another team in this event.');
   const matches=byName.get(key(name))||[];
   if(matches.length>1)throw Error('Multiple registered players named '+name+'. Resolve the name in Players Manager first.');
   if(matches.length===1){records.push(matches[0]);return matches[0].player;}
   missing.push(name);return name;
  });
  additions.push(resolved);
 }
 if(teams.length+additions.length>64)throw Error('Maximum 64 teams per event.');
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
async function loadRoster(){
 if(typeof window.scsTournamentRosterV2!=='function')throw Error('V2 Players Manager is unavailable. Sign in again.');
 const parent=await scsResolveOrganizerClub(),clubs=await dbGetSubClubs(parent.id);
 const data=await window.scsTournamentRosterV2('players',{parentId:parent.id,clubId:null});
 if(!Array.isArray(data.rows))throw Error('Could not verify the registered roster.');
 const directory=[parent,...clubs];
 const roster=data.rows.filter(m=>m.nickname&&m.player_id).map(m=>{
  const p=m.players||{},club=directory.find(c=>String(c.id)===String(m.club_id));
  if(!club)throw Error('Roster contains an unknown club. Refresh Players Manager.');
  const g=String(p.gender||'').toLowerCase(),level=Number(p.level);
  return {playerId:m.player_id,player:String(m.nickname).trim(),subClubId:club.id,subClub:club.name||'',gender:/^(f|female|woman|women|lady|ladies|l)$/.test(g)?'Female':/^(m|male|man|men|m)$/.test(g)?'Male':p.gender||null,level:Number.isInteger(level)&&level>=1&&level<=5?level:null};
 });
 return {parent,clubs,roster};
}
function card(){
 return '<section class="scs-tm-pool scs-bulk-doubles" style="margin-bottom:12px"><button type="button" data-bulk-open class="scs-tm-primary" style="width:100%;text-align:left;padding:14px;border-radius:12px" aria-expanded="false"><strong>Bulk Doubles Registration</strong><br><small>Paste pairs, register &amp; form teams</small></button><div data-bulk-panel hidden style="padding:12px 0 0"><label style="display:block">One team per line · Player 1 / Player 2<textarea data-bulk-text rows="7" style="display:block;width:100%;box-sizing:border-box;margin:8px 0;font:inherit;padding:10px;border-radius:8px;background:transparent;color:inherit;border:1px solid currentColor" placeholder="Ajit / Govind&#10;Mohan R / Praneeth B"></textarea></label><button type="button" data-bulk-preview class="scs-tm-primary">Preview Teams</button><div data-bulk-results></div><p data-bulk-status role="status" aria-live="polite"></p></div></section>';
}
function bind(host,options){
 const box=host?.querySelector('[data-bulk-open]')?.closest('.scs-bulk-doubles');if(!box)return;
 const q=s=>box.querySelector(s),panel=q('[data-bulk-panel]'),input=q('[data-bulk-text]'),status=q('[data-bulk-status]'),results=q('[data-bulk-results]');
 const open=q('[data-bulk-open]'),preview=q('[data-bulk-preview]');
 const grant=window.SCSEventEditor?.bindPlayerSelector?.(box,host,options.state);
 let busy=false,ready=null;
 const allowed=()=>box.isConnected&&options.isCurrent()&&host.dataset.tournamentMode!=='viewer'&&!!grant&&grant();
 const check=()=>{if(!allowed())throw Error('This event is no longer editable. Reopen Players and Teams.');};
 const freeze=on=>{busy=on;box.querySelectorAll('button,input,select,textarea').forEach(el=>{el.disabled=on;});};
 const invalidate=()=>{ready=null;results.replaceChildren();};
 open.onclick=()=>{if(!busy&&allowed()){panel.hidden=!panel.hidden;open.setAttribute('aria-expanded',String(!panel.hidden));}else if(!busy){panel.hidden=false;status.textContent='Editing access is required.';}};
 input.oninput=()=>{invalidate();status.textContent='';};
 preview.onclick=async()=>{
  if(busy)return;invalidate();freeze(true);status.textContent='Checking registered players…';
  try{
   check();const pairs=parse(input.value),directory=await loadRoster();check();
   const teams=options.teams(),p=plan(pairs,teams,directory.roster);mergeDetails(options.selected(),p.records);
   ready={pairs,directory,p,signature:JSON.stringify(teams)};
   results.innerHTML='<div style="margin:12px 0"><strong>'+pairs.length+' teams · '+(pairs.length*2)+' players</strong><p>'+p.records.length+' existing players to add · '+p.missing.length+' new registrations<br>'+p.additions.length+' teams to add · '+p.skipped.length+' already in event</p></div>'+
    p.additions.map((pair,i)=>'<div style="padding:8px 0;border-bottom:1px solid currentColor"><small>Team '+(teams.length+i+1)+'</small><div>'+pair.map(n=>esc(n)+(p.missing.some(m=>key(m)===key(n))?' <small>· New</small>':' <small>· Existing</small>')).join('<br>')+'</div></div>').join('')+
    (p.missing.length?'<div style="display:grid;gap:8px;margin:12px 0"><strong>New player registration</strong><small>Choose the sub-club, claim password and default gender. Individual gender or level can be changed below. Level 1 is strongest.</small><label>Sub-club<select data-bulk-club style="display:block;width:100%"><option value="">Select sub-club</option>'+directory.clubs.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('')+'</select></label><label>Default password<input data-bulk-password type="password" autocomplete="new-password" style="display:block;width:100%"></label><label>Default gender<select data-bulk-default-gender><option value="">Select</option><option value="Male">Male</option><option value="Female">Female</option></select></label><label>Default level<select data-bulk-default-level>'+[1,2,3,4,5].map(n=>'<option value="'+n+'" '+(n===5?'selected':'')+'>'+n+'</option>').join('')+'</select></label><details><summary>Individual player settings ('+p.missing.length+')</summary>'+p.missing.map((name,i)=>'<div style="display:grid;gap:4px;padding:8px 0"><strong>'+esc(name)+'</strong><label>Gender<select data-bulk-gender="'+i+'"><option value="">Use default</option><option value="Male">Male</option><option value="Female">Female</option></select></label><label>Level<select data-bulk-level="'+i+'"><option value="">Use default</option>'+[1,2,3,4,5].map(n=>'<option value="'+n+'">'+n+'</option>').join('')+'</select></label></div>').join('')+'</details></div>':'')+
    (p.additions.length?'<button type="button" data-bulk-confirm class="scs-tm-primary" style="width:100%;margin-top:12px">Confirm &amp; Form '+p.additions.length+' Teams</button>':'');
   const confirm=q('[data-bulk-confirm]');if(confirm)confirm.onclick=apply;
   status.textContent=p.additions.length?'Review the pairs before confirming.':'All pasted teams already exist in this event.';
  }catch(e){invalidate();status.textContent=e.message||String(e);}
  finally{freeze(false);}
 };
 async function apply(){
  if(busy||!ready)return;
  const current=ready;let registered=0,attempted=false;
  const password=q('[data-bulk-password]')?.value.trim()||'',clubId=q('[data-bulk-club]')?.value||'';
  const settings=current.p.missing.map((name,i)=>({name,gender:q('[data-bulk-gender="'+i+'"]')?.value||q('[data-bulk-default-gender]')?.value,level:Number(q('[data-bulk-level="'+i+'"]')?.value||q('[data-bulk-default-level]')?.value)}));
  if(settings.length&&(!password||!current.directory.clubs.some(c=>String(c.id)===clubId)||settings.some(s=>!['Male','Female'].includes(s.gender)||!Number.isInteger(s.level)||s.level<1||s.level>5))){status.textContent='Select a sub-club, enter the default password, and confirm gender and level for all new players.';return;}
  freeze(true);status.textContent='Verifying registration…';
  try{
   check();let fresh=await loadRoster();check();
   if(JSON.stringify(options.teams())!==current.signature||String(fresh.parent.id)!==String(current.directory.parent.id))throw Error('Event or club changed. Preview again.');
   let p=plan(current.pairs,options.teams(),fresh.roster);mergeDetails(options.selected(),p.records);
   const fingerprint=x=>JSON.stringify([x.additions,x.skipped,x.missing,x.records.map(r=>[r.playerId,r.subClubId,r.player])]);
   if(fingerprint(p)!==fingerprint(current.p))throw Error('Registered players changed. Preview again before confirming.');
   if(settings.length&&!fresh.clubs.some(c=>String(c.id)===clubId))throw Error('Registration sub-club is no longer available.');
   for(const s of settings){
    check();if(JSON.stringify(options.teams())!==current.signature)throw Error('Event teams changed. Preview again.');
    status.textContent='Registering '+s.name+' ('+(registered+1)+'/'+settings.length+')…';
    attempted=true;
    const response=await window.scsTournamentRosterV2('register',{clubId,password,name:s.name,gender:s.gender,level:s.level,rating:1});
    if(!response||response.duplicate)throw Error(s.name+' may already be registered. Preview again.');
    registered++;
   }
   if(settings.length)fresh=await loadRoster();
   check();if(JSON.stringify(options.teams())!==current.signature||String(fresh.parent.id)!==String(current.directory.parent.id))throw Error('Event or club changed. Preview again.');
   p=plan(current.pairs,options.teams(),fresh.roster);
   if(p.missing.length)throw Error('Some registrations could not be verified. Preview again.');
   const selected=mergeDetails(options.selected(),p.records);
   await options.apply(p.additions,selected,p.records);
  }catch(e){invalidate();status.textContent=(e.message||String(e))+(attempted?' Some player registrations may already be saved ('+registered+' confirmed). Preview again to reuse them.':'');}
  finally{freeze(false);}
 }
}
api.bulkDoubles={card,bind,parse,plan,mergeDetails};
})();
