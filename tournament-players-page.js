/* V403: Common Players page entry for all tournament types. */
(function(){'use strict';window.SCSTournamentPlayersPage={open:function(options){var api=window.ScsApi&&window.ScsApi.players;if(!api||typeof api.select!=='function'){console.error('Shared Players Manager unavailable');return false;}return api.select({host:options&&options.host,editorState:options&&options.editorState,selected:Array.isArray(options&&options.selected)?options.selected:[],onDone:function(players){if(options&&typeof options.onDone==='function')options.onDone(Array.isArray(players)?players:[]);}});}};})();

/* Rev2-058: Event-only bulk doubles registration, using the existing V2 roster API. */
(function(){'use strict';
const key=n=>String(n??'').trim().normalize('NFKC').replace(/\s+/g,' ').toLowerCase();
const pairKey=a=>a.map(key).sort().join('\u0000');
const uniqueNames=names=>[...new Map(names.filter(Boolean).map(n=>[key(n),n])).values()];
function plan(text,roster,existing,validate){
 const lines=String(text).split(/\r?\n/),errors=[],pairs=[],names=new Set(),teamKeys=new Set(existing.map(pairKey)),used=new Set(existing.flat().map(key)),byName=new Map();
 for(const p of roster){const k=key(p.player);if(!k||!p.playerId)continue;const a=byName.get(k)||[];if(!a.some(x=>x.playerId===p.playerId))a.push(p);byName.set(k,a);}
 let skipped=0;
 for(let i=0;i<lines.length;i++){
  if(!lines[i].trim())continue;let a=lines[i].split(/[\/／]/).map(n=>n.trim());
  if(a.length!==2||a.some(n=>!n)){errors.push('Line '+(i+1)+': enter two names separated by /.');continue}
  try{a=a.map(validate)}catch(e){errors.push('Line '+(i+1)+': '+e.message);continue}
  const k=a.map(key);if(k[0]===k[1]||k.some(n=>names.has(n))){errors.push('Line '+(i+1)+': player repeated in pasted list.');continue}k.forEach(n=>names.add(n));
  if(teamKeys.has(pairKey(a))){skipped++;continue}
  if(k.some(n=>used.has(n))){errors.push('Line '+(i+1)+': player already belongs to another event team.');continue}
  const records=a.map((n,j)=>{const found=byName.get(k[j])||[];if(found.length>1)errors.push('Line '+(i+1)+': ambiguous registered name '+n+'. Resolve in Players Manager.');return found.length===1?found[0]:{player:n};});
  pairs.push(records);
 }
 if(!pairs.length&&!skipped&&!errors.length)errors.push('Paste at least one doubles pair.');
 if(existing.length+pairs.length>64)errors.push('Maximum 64 teams per event.');
 const players=pairs.flat(),fresh=players.filter(p=>!p.playerId);
 return {pairs,players,fresh,errors,skipped};
}
function mergeDetails(old,records){
 const next=old.slice();
 for(const p of records){const i=next.findIndex(x=>key(x.player||x.name)===key(p.player));if(i>=0)next[i]=p;else next.push(p);}
 return next;
}
async function directory(){
 if(typeof window.scsTournamentRosterV2!=='function')throw Error('Tournament registration is unavailable. Sign in again.');
 const d=await window.scsTournamentRosterV2('list');
 if(!d?.parent?.id)throw Error('Organizer club is unavailable.');
 const clubs=[d.parent,...(d.clubs||[])].filter(c=>c?.id);
 const result=await window.scsTournamentRosterV2('players',{parentId:d.parent.id,clubId:null});
 if(!Array.isArray(result?.rows))throw Error('Could not verify the registered roster.');
 const rows=result.rows.filter(r=>r.nickname&&r.player_id).map(r=>{
  const c=clubs.find(c=>String(c.id)===String(r.club_id)),p=r.players||{};
  if(!c)throw Error('Roster contains an unknown club. Refresh and try again.');
  const g=String(p.gender||'').toLowerCase(),level=Number(p.level);
  return {playerId:r.player_id,player:String(r.nickname).trim(),subClubId:c.id,subClub:c.name||'',gender:/^(f|female|woman|women|lady|ladies|l)$/.test(g)?'Female':/^(m|male|man|men)$/.test(g)?'Male':p.gender||null,level:Number.isInteger(level)&&level>=1&&level<=5?level:null};
 });
 return {clubs,rows,parent:d.parent.id};
}
function mount(o){
 if(!o.host||!o.container||!o.allowed()||o.container.querySelector('[data-bulk-doubles]'))return;
 const box=document.createElement('section');box.dataset.bulkDoubles='';box.className='scs-tm-pool';box.style.cssText='margin:0 0 14px;padding:12px;display:grid;gap:10px';
 box.innerHTML='<button type="button" data-toggle class="scs-tm-primary" aria-expanded="false" style="width:100%;text-align:left;padding:14px;border-radius:10px"><strong>Bulk Doubles Registration</strong><br><small>Paste pairs, register &amp; form teams</small><span style="float:right">›</span></button><div data-panel hidden><label>One team per line (Player 1 / Player 2)<textarea data-list rows="7" placeholder="Ajit / Govind" style="width:100%;box-sizing:border-box;font:inherit;margin:8px 0;padding:10px;background:transparent;color:inherit;border:1px solid currentColor;border-radius:8px"></textarea></label><button type="button" data-preview class="scs-tm-primary" style="width:100%">Preview Teams</button><p data-status role="status" aria-live="polite"></p><div data-results></div><div data-new hidden style="display:none;gap:8px"><label>Register new players in<select data-club style="width:100%"></select></label><label>Default password for new players<input data-password type="password" autocomplete="new-password" style="width:100%"></label><label>Default gender<select data-default-gender style="width:100%"><option value="">Select gender</option><option>Male</option><option>Female</option></select></label><label>Default player level<select data-default-level style="width:100%"><option value="">Select level</option><option value="1">Level 1</option><option value="2">Level 2</option><option value="3">Level 3</option><option value="4">Level 4</option><option value="5">Level 5</option></select></label><details><summary>Review or override individual player details</summary><div data-new-rows></div></details></div><button type="button" data-confirm class="scs-tm-primary" hidden style="width:100%;margin-top:10px">Confirm &amp; Form Teams</button></div>';
 o.container.prepend(box);
 const q=s=>box.querySelector(s),panel=q('[data-panel]'),input=q('[data-list]'),status=q('[data-status]'),preview=q('[data-preview]'),confirmButton=q('[data-confirm]'),newPanel=q('[data-new]'),club=q('[data-club]'),newRows=q('[data-new-rows]'),password=q('[data-password]'),defaultGender=q('[data-default-gender]'),defaultLevel=q('[data-default-level]');
 const gate=window.SCSEventEditor?.bindPlayerSelector?.(box,o.host,o.state)||(()=>false);
 const allowed=()=>box.isConnected&&!o.host.hidden&&o.allowed()&&gate();
 let busy=false,pending=null,dir=null,signature='',source='';
 const invalidate=()=>{pending=null;confirmButton.hidden=true;newPanel.hidden=true;newPanel.style.display='none';q('[data-results]').replaceChildren();newRows.replaceChildren();password.value='';};
 q('[data-toggle]').onclick=()=>{if(!busy){panel.hidden=!panel.hidden;q('[data-toggle]').setAttribute('aria-expanded',String(!panel.hidden));if(panel.hidden)password.value='';}};
 input.oninput=()=>{invalidate();status.textContent='';};
 function show(p,d){
  pending=p;dir=d;source=input.value;signature=JSON.stringify(o.teams());
  q('[data-results]').replaceChildren();
  const summary=document.createElement('p');summary.textContent=p.players.length+' players · '+(p.players.length-p.fresh.length)+' existing · '+p.fresh.length+' new · '+p.pairs.length+' teams to add'+(p.skipped?' · '+p.skipped+' existing teams skipped':'');q('[data-results]').append(summary);
  const list=document.createElement('div');list.style.cssText='max-height:220px;overflow:auto;display:grid;gap:6px';
  for(const [i,pair] of p.pairs.entries()){const line=document.createElement('div');line.style.cssText='padding:8px;border:1px solid currentColor;border-radius:6px';line.textContent=(i+1)+'. '+pair.map(p=>p.player+(p.playerId?' (Existing)':' (New)')).join(' / ');list.append(line)}q('[data-results]').append(list);
  status.textContent=p.errors.join(' ')||(!p.pairs.length?'These teams already exist.':'Review the pairs before confirming.');
  newPanel.hidden=!p.fresh.length||!!p.errors.length;newPanel.style.display=newPanel.hidden?'none':'grid';
  club.replaceChildren(new Option('Select registration club',''));for(const c of d.clubs)club.add(new Option(c.name||c.id,c.id));
  defaultGender.value='';defaultLevel.value='';
  newRows.replaceChildren();
  for(const player of p.fresh){const row=document.createElement('div');row.style.cssText='display:grid;gap:5px;padding:8px 0';const label=document.createElement('strong');label.textContent=player.player;const g=document.createElement('select'),l=document.createElement('select');g.setAttribute('aria-label',player.player+' gender');l.setAttribute('aria-label',player.player+' level');g.add(new Option('Use default gender',''));for(const v of ['Male','Female'])g.add(new Option(v,v));l.add(new Option('Use default level',''));for(let i=1;i<=5;i++)l.add(new Option('Level '+i,i));row.append(label,g,l);newRows.append(row);}
  confirmButton.hidden=!!p.errors.length||!p.pairs.length;
  confirmButton.textContent='Confirm & Form '+p.pairs.length+' Teams';
 }
 function setBusy(value){busy=value;preview.disabled=value;confirmButton.disabled=value;input.disabled=value;for(const e of newPanel.querySelectorAll('select,input'))e.disabled=value;}
 async function refresh(){
  if(busy||!allowed())return;setBusy(true);invalidate();status.textContent='Checking registered players…';
  try{const d=await directory();if(!allowed())throw Error('Event access changed.');show(plan(input.value,d.rows,o.teams(),scsRequireValidPlayerName),d);}catch(e){status.textContent=e.message||'Could not load players.';}
  finally{setBusy(false);}
 }
 preview.onclick=refresh;
 confirmButton.onclick=async()=>{
  if(busy||!pending||!allowed()||pending.errors.length)return;
  if(source!==input.value||signature!==JSON.stringify(o.teams())){invalidate();status.textContent='Event teams changed. Preview again.';return}
  const config=new Map(pending.fresh.map((p,i)=>{const [g,l]=newRows.children[i].querySelectorAll('select');return [key(p.player),{gender:g.value||defaultGender.value,level:Number(l.value||defaultLevel.value)}]}));
  const target=club.value,pw=password.value.trim();
  if(pending.fresh.length&&(!target||!pw||[...config.values()].some(v=>!v.gender||!Number.isInteger(v.level)||v.level<1||v.level>5))){status.textContent='Select the registration club, password, gender and level for every new player.';return}
  setBusy(true);let registered=0,attempted=0;
  try{
   const current=await directory();
   if(!allowed()||signature!==JSON.stringify(o.teams())||String(current.parent)!==String(dir.parent))throw Error('Event or club changed. Preview again.');
   const verified=plan(source,current.rows,o.teams(),scsRequireValidPlayerName);
   if(verified.errors.length)throw Error(verified.errors.join(' '));
   if(verified.fresh.some(p=>!config.has(key(p.player))))throw Error('Registered roster changed. Preview again.');
   if(verified.fresh.length&&!current.clubs.some(c=>String(c.id)===target))throw Error('Registration club is no longer available.');
   for(const p of verified.fresh){
    if(!allowed()||signature!==JSON.stringify(o.teams()))throw Error('Event access changed.');
    const v=config.get(key(p.player));
    status.textContent='Registering '+(++attempted)+' / '+verified.fresh.length+' · '+p.player;
    const r=await window.scsTournamentRosterV2('register',{clubId:target,password:pw,name:p.player,gender:v.gender,rating:1,level:v.level});
    if(!r?.duplicate)registered++;
   }
   const final=await directory();
   if(!allowed()||signature!==JSON.stringify(o.teams())||String(final.parent)!==String(dir.parent))throw Error('Event or club changed.');
   const ready=plan(source,final.rows,o.teams(),scsRequireValidPlayerName);
   if(ready.errors.length||ready.fresh.length)throw Error(ready.errors.join(' ')||'Could not verify all new registrations.');
   if(!ready.pairs.length)throw Error('No additional teams to form.');
   await o.apply(ready.pairs.map(p=>p.map(r=>r.player)),ready.players);
   password.value='';
  }catch(e){invalidate();status.textContent=(e.message||'Registration failed.')+(attempted?' '+registered+' new registrations confirmed. Some registrations may have succeeded; preview again to reuse them.':' Preview again to retry.');}
  finally{setBusy(false);password.value='';}
 };
}
window.SCSTournamentPlayersPage.bulkDoubles={mount,uniqueNames,mergeDetails,plan};
})();
