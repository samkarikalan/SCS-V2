/* Shared court assignment and success confirmation for all tournament formats. */
(function(){'use strict';
let active=null,activeOnClose=null,confirmation=null,confirmationTimer=null;
function close(reason){if(active){const callback=activeOnClose;active.remove();active=null;activeOnClose=null;if(callback&&reason!=='replace')callback(reason||'cancel');}}
function clearConfirmation(){if(confirmationTimer){clearTimeout(confirmationTimer);confirmationTimer=null;}if(confirmation){confirmation.remove();confirmation=null;}}
function showConfirmation(title,court,details){
 clearConfirmation();
 const notice=document.createElement('div');notice.className='scs-court-confirmation';notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');
 const panel=document.createElement('div');panel.className='scs-court-confirmation-panel';
 const mark=document.createElement('span');mark.className='scs-court-confirmation-check';mark.textContent='✓';mark.setAttribute('aria-hidden','true');
 const heading=document.createElement('strong');heading.textContent=details?.started?'Assigned + started':(typeof t === 'function' ? t('scsCourtAssigned') : "Court Assigned!");
 const match=document.createElement('div');match.className='scs-court-confirmation-match';match.textContent=String(title||'Match');
 const location=document.createElement('div');location.className='scs-court-confirmation-location';location.textContent='Court '+court+(details?.started?' · Ready for scoring':' · Ready to start');
 const hint=document.createElement('div');hint.className='scs-court-confirmation-hint';hint.textContent=details?.started?(details.synced?'Available in Scoreboard':'Saved on this device · sync pending'):(typeof t === 'function' ? t('scsAvailableMatchCenter') : "Available in Match Center");
 panel.append(mark,heading,match,location,hint);notice.appendChild(panel);document.body.appendChild(notice);confirmation=notice;
 if(details?.delivery)Promise.resolve(details.delivery).then(synced=>{if(confirmation!==notice)return;if(synced)hint.textContent='Available in Scoreboard';}).catch(()=>{});
 confirmationTimer=setTimeout(()=>{if(confirmation===notice)clearConfirmation()},details?.started?(details.synced?1800:4000):1500);
}
function open(opts){
 close('replace');clearConfirmation();const o=opts||{},overlay=document.createElement('div');active=overlay;activeOnClose=o.onClose||null;
 overlay.className='scs-court-popup-overlay';overlay.setAttribute('role','presentation');
 const modal=document.createElement('section');modal.className='scs-court-popup';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-label','Assign Court');
 const head=document.createElement('div');head.className='scs-court-popup-head';
 const h=document.createElement('h3');h.textContent=o.startOnAssign?'Assign + Start':(typeof t === 'function' ? t('scsAssignCourt') : "Assign Court");head.appendChild(h);
 const x=document.createElement('button');x.type='button';x.textContent='×';x.setAttribute('aria-label','Close');x.onclick=()=>close();;head.appendChild(x);modal.appendChild(head);
 const subtitle=document.createElement('p');subtitle.textContent=String(o.title||'');modal.appendChild(subtitle);
 // Optional, match-only override. Unchanged fields use the existing assignment defaults.
 let readOverride=()=>undefined;
 if(window.ScsApi?.events?.validScoringRules?.(o.scoringRules)){
  const original=JSON.parse(JSON.stringify(o.scoringRules)),panel=document.createElement('details');
  panel.className='scs-match-rule-override';
  const summary=document.createElement('summary');panel.append(summary);
  const label=document.createElement('label');label.textContent='Match format';
  const count=document.createElement('select');
  for(const n of [1,3]){const opt=document.createElement('option');opt.value=String(n);opt.textContent=n===1?'1 set':'Best of 3 sets';count.append(opt);}
  count.value=String(original.matchSets);label.append(count);panel.append(label);
  const inputs=[];
  for(let i=0;i<3;i++){
   const r=original.setRules[i]||original.setRules[0],row=document.createElement('div');row.className='scs-match-rule-row';
   const title=document.createElement('strong');title.textContent='Set '+(i+1);row.append(title);
   const pair=['win','max'].map((key,j)=>{const l=document.createElement('label');l.textContent=j?'Maximum':'Points to win';const field=document.createElement('input');field.type='number';field.min='1';field.step='1';field.inputMode='numeric';field.value=String(r[key]);l.append(field);row.append(l);return field;});
   inputs.push({row,win:pair[0],max:pair[1]});panel.append(row);
  }
  const reset=document.createElement('button');reset.type='button';reset.textContent='Use event default';panel.append(reset);
  const note=document.createElement('small');note.textContent='Changes apply to this match only. Win by 2 up to the maximum; equal values mean first-to scoring.';panel.append(note);
  const getRules=()=>({...original,matchSets:Number(count.value),setRules:inputs.slice(0,Number(count.value)).map(r=>({win:Number(r.win.value),max:Number(r.max.value)}))});
  const originalRules=JSON.stringify({matchSets:Number(original.matchSets),setRules:original.setRules.slice(0,Number(original.matchSets)).map(r=>({win:Number(r.win),max:Number(r.max)}))});
  const changed=rules=>JSON.stringify({matchSets:rules.matchSets,setRules:rules.setRules})!==originalRules;
  const update=()=>{const rules=getRules();inputs.forEach((r,i)=>r.row.hidden=i>=rules.matchSets);summary.textContent='Sets & Points · '+(rules.matchSets===1?'1 set':'Best of 3')+' · '+rules.setRules.map(r=>r.win+'/'+r.max).join(', ')+(changed(rules)?' · Custom':' · Default');};
  count.addEventListener('change',update);inputs.forEach(r=>{r.win.addEventListener('input',update);r.max.addEventListener('input',update);});
  reset.onclick=()=>{count.value=String(original.matchSets);inputs.forEach((r,i)=>{const v=original.setRules[i]||original.setRules[0];r.win.value=String(v.win);r.max.value=String(v.max);});update();};
  readOverride=()=>{const rules=getRules();if(!window.ScsApi.events.validScoringRules(rules)){panel.open=true;throw Error('Enter positive whole numbers. Maximum must be at least Points to win.');}return changed(rules)?rules:undefined;};
  update();modal.append(panel);
 }
 let preparePassword=async()=>{};
 // Optional organizer password controls. The trusted worker will provide the
 // load/save callbacks; never persist credentials in browser storage or match state.
 if(typeof o.loadScoringPassword==='function' && typeof o.saveScoringPassword==='function'){
  const section=document.createElement('div');section.className='scs-scoring-password-controls';
  const label=document.createElement('label');label.textContent='Match scoring password';
  const field=document.createElement('input');field.type='password';field.autocomplete='off';field.placeholder='2-digit scoring PIN';field.inputMode='numeric';field.pattern='[0-9]{2}';field.disabled=true;
  const toggle=document.createElement('button');toggle.type='button';toggle.textContent='Show';toggle.onclick=()=>{field.type=field.type==='password'?'text':'password';toggle.textContent=field.type==='password'?'Show':'Hide'};
  const copy=document.createElement('button');copy.type='button';copy.textContent='Copy';copy.onclick=()=>{if(field.value&&navigator.clipboard?.writeText)navigator.clipboard.writeText(field.value)};
  const save=document.createElement('button');save.type='button';save.textContent='Save password';save.disabled=true;
  const status=document.createElement('small');status.setAttribute('role','status');status.textContent='Loading password…';
  const controls=document.createElement('div');controls.className='scs-scoring-password-buttons';controls.append(toggle,copy,save);
  field.minLength=2;field.maxLength=2;section.append(label,field,controls,status);modal.appendChild(section);
  let savedPassword='',loadError=null,saveFlight=null;
  const loaded=Promise.resolve().then(()=>o.loadScoringPassword()).then(value=>{savedPassword=String(value||'');if(active!==overlay)return;field.value=savedPassword;field.disabled=false;save.disabled=false;status.textContent=savedPassword?'Password active · Scoreboard requires this password.':'No password set · Enter one to protect scoring.';}).catch(error=>{loadError=error;status.textContent='Could not check the match password. '+(error.message||'Close and reopen to retry.');field.disabled=true;});
  field.oninput=()=>{status.textContent=field.value===savedPassword?(savedPassword?'Password active · Scoreboard requires this password.':'No password set.'):field.value?'Password not saved yet · Assigning a court will save it first.':'To keep protection, restore the saved password. Clearing it does not remove protection.';};
  const persist=async()=>{await loaded;if(loadError)throw Error('Cannot confirm match password protection. Close and reopen to retry.');if(field.value===savedPassword)return;if(!/^[0-9]{2}$/.test(field.value))throw Error('Enter exactly 2 digits for the court scoring PIN.');if(saveFlight)return saveFlight;const value=field.value;save.disabled=true;field.disabled=true;status.textContent='Saving password to server…';saveFlight=(async()=>{try{await o.saveScoringPassword(value);savedPassword=value;status.textContent='Password active · Scoreboard requires this password.';}finally{save.disabled=false;field.disabled=false;saveFlight=null;}})();return saveFlight;};
  preparePassword=persist;
  save.onclick=async()=>{try{await persist();}catch(error){status.textContent=error.message||'Password not saved. Please retry.';}};
 }
 const choices=document.createElement('div');choices.className='scs-court-popup-choices';
 const errorStatus=document.createElement('p');errorStatus.setAttribute('role','alert');errorStatus.className='scs-court-assignment-error';modal.appendChild(errorStatus);let pending=false;
 (o.courts||[]).forEach(c=>{const b=document.createElement('button');b.type='button';b.className='scs-court-popup-option';b.disabled=!!c.occupied;b.textContent='Court '+c.number+' · '+(c.occupied?'Occupied':o.startOnAssign?'Assign + Start':'Free');
 b.onclick=()=>{
  if(b.disabled||pending||active!==overlay)return;
  pending=true;cancel.textContent='Close · saving continues';errorStatus.textContent=o.startOnAssign?'Saving on this device…':'';modal.setAttribute('aria-busy','true');choices.querySelectorAll('button').forEach(button=>button.disabled=true);
  const finish=ok=>{if(active!==overlay)return;if(ok!==false){close('assigned');showConfirmation(o.title,c.number,o.startOnAssign?{started:true,synced:ok?.synced!==false,delivery:ok?.delivery}:null)}else{pending=false;cancel.textContent='Cancel';modal.removeAttribute('aria-busy');choices.querySelectorAll('button').forEach((button,i)=>{button.disabled=!!o.courts[i].occupied})}};
  try{const result=Promise.resolve().then(()=>readOverride()).then(async rules=>{await preparePassword();return active===overlay?o.onChoose&&o.onChoose(c.number,rules):false;});if(result&&typeof result.then==='function')result.then(finish).catch(error=>{errorStatus.textContent=error?.message||'Could not assign this match. Please retry.';finish(false);});else finish(result)}catch(e){console.error('Court assignment failed:',e);errorStatus.textContent=e.message||'Could not assign this match.';finish(false)}
 };choices.appendChild(b)});
 modal.appendChild(choices);
 const cancel=document.createElement('button');cancel.type='button';cancel.className='scs-court-popup-cancel';cancel.textContent='Cancel';cancel.onclick=()=>close();;modal.appendChild(cancel);
 overlay.appendChild(modal);overlay.onclick=e=>{if(e.target===overlay&&!pending)close()};
 overlay.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();if(!pending)close()}});
 document.body.appendChild(overlay);x.focus();return overlay;
}
window.SCSCourtAssignmentPopup={open,close,showConfirmation};
})();
