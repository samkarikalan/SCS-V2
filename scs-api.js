(function(){
'use strict';
const tx=(key,fallback)=>typeof t==='function'?t(key):fallback;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const api=window.ScsApi=window.ScsApi||{};
// Display identifiers never replace fixture keys or server UUIDs.
api.matchNumbers={
 group(state,key){const list=state.matches||[],match=list.find(m=>String(m.id)===String(key)),group=Number(match?.group??(String(key).match(/^G(\d+)/)?.[1]||1)-1),within=list.filter(m=>Number(m.group)===group),index=within.findIndex(m=>String(m.id)===String(key));return String(state.title||'Event')+'-G'+(group+1)+'-'+String(index>=0?index+1:key).padStart(2,'0');},
 knockout(state,key){let base=state._scsGroupEventTitle||state.title||'Event',count=Number(state._scsGroupKnockoutCount)||1;try{if(state._scsGroupEventId){const group=JSON.parse(localStorage.getItem('scs_group_event_'+state._scsGroupEventId)||'null');base=group?.title||base;count=Number(group?.config?.knockouts)||count;}}catch(_){}base=String(base).replace(/\s*[—–]\s*(?:(?:Top|Bottom)\s+)?Knockout(?:\s*·\s*KO\s*\d+)?$/i,'');const n=window.SCSTournament?.displayMatchNumber?.(state,key)??key;return base+'-KN'+(count>1?Number(state._scsGroupKnockoutStage??0)+1:'')+'-'+String(n).padStart(2,'0');},
 label(state,key){if(Array.isArray(state.encounters)||state.format==='team')return String(key);return state.assignments||state.format==='group'?this.group(state,key):this.knockout(state,key);},
 remote(row){return row.event?.matchDisplayLabel||(row.event?.title||'Event')+' · Match '+row.match_key;}
};
api.cards=api.cards||{};
api.buttons=api.buttons||{};
api.navigation=api.navigation||{};
api.events=api.events||{};
// One palette per view. Components consume tokens rather than fixed view colours.
api.tournamentTheme=(()=>{
 const storageKey='scs_tournament_view_colors_v1',defaults={organizer:'#184c87',event:'#184c87'};
 const valid=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);
 let colors={...defaults};try{const saved=JSON.parse(localStorage.getItem(storageKey)||'{}');for(const role of Object.keys(defaults))if(valid(saved[role]))colors[role]=saved[role].toLowerCase();if(!valid(saved.event))colors.event=colors.organizer;}catch(_){}
 const eventStorageKey='scs_tournament_event_colors_v2',eventDefaults=[defaults.event];let eventColors={};try{const saved=JSON.parse(localStorage.getItem(eventStorageKey)||'{}');eventColors=saved&&typeof saved==='object'&&!Array.isArray(saved)?saved:{};}catch(_){}const eventKeys=new Map();function defaultEventColor(index){if(index<eventDefaults.length)return eventDefaults[index];const h=(index*137.508)%360,c=.62*.65,x=c*(1-Math.abs((h/60)%2-1)),m=.62-c,rgb=[[c,x,0],[x,c,0],[0,c,x],[0,x,c],[x,0,c],[c,0,x]][Math.floor(h/60)];return '#'+rgb.map(v=>Math.round((v+m)*255).toString(16).padStart(2,'0')).join('');}
 function eventKey(parent,id){const account=typeof authGetUser==='function'?authGetUser()?.id||'':'',club=typeof getMyClub==='function'?getMyClub()?.id||'':'';const parentId=parent?._scsClientTournamentId||parent?.id||parent?._scsCloudTournamentId;if(!parentId)return eventKeys.get(String(id))||String(id);return [account,club,parentId,String(id)].join('|');}
 function register(parent,events=[]){if(parent||events.length)eventKeys.clear();let changed=false;const used=new Set(events.map(e=>eventColors[eventKey(parent,e.id)]).filter(valid));events.forEach((event,index)=>{const key=eventKey(parent,event.id);eventKeys.set(String(event.id),key);if(!valid(eventColors[key])){let color=defaults.event;eventColors[key]=color;used.add(color);changed=true;}});if(changed)try{localStorage.setItem(eventStorageKey,JSON.stringify(eventColors));}catch(_){} }
 function eventColor(event,parent){const id=typeof event==='object'?event.id:event,key=eventKey(parent,id);return valid(eventColors[key])?eventColors[key]:eventDefaults[0];}
 function setEvent(key,color){if(!valid(color))throw Error('Choose a valid event colour.');const next={...eventColors,[key]:color.toLowerCase()};localStorage.setItem(eventStorageKey,JSON.stringify(next));eventColors=next;refresh();}
 const lightMode=()=>document.documentElement.classList.contains('app-light')||document.body.classList.contains('app-light')||document.body.classList.contains('light-mode');

 const namedColours=[['Navy Blue','#183b65','#c7dcf3'],['Deep Teal','#124a53','#bce1e2'],['Forest Green','#204d38','#c9e4d0'],['Deep Purple','#44336b','#ded2ef'],['Burgundy','#632b40','#efd0dc'],['Dark Red','#652d2d','#f2cccc'],['Royal Blue','#293f80','#d0dcfa'],['Dark Orange','#693f23','#f4dcc5'],['Slate Grey','#374151','#dce3ec'],['Dark Olive','#454d29','#dce4c6'],['Dark Cyan','#164e63','#c9e6ef'],['Deep Brown','#50382d','#e7d5ca']];
 function colourPicker(input,{icons=false}={}){
  if(icons&&input&&!input._scsPaletteSync){
   const wrapper=document.createElement('span');wrapper.className='scs-colour-palette scs-entry-swatch-palette';wrapper.setAttribute('role','group');input.before(wrapper);wrapper.append(input);input.hidden=true;input.tabIndex=-1;
   const choices=[0,1,2,3,4,5,7,8].map(i=>namedColours[i]);const buttons=[];
   for(const [name,dark,pale] of choices){const b=document.createElement('button');b.type='button';b.className='scs-entry-swatch';b.textContent='✓';b.addEventListener('click',()=>{if(input.disabled)return;input.value=lightMode()?pale:dark;input.dispatchEvent(new Event('input',{bubbles:true}));sync();});wrapper.append(b);buttons.push(b);}
   const sync=()=>{const light=lightMode();wrapper.setAttribute('aria-label',(input.getAttribute('aria-label')||'Colour')+' palette');buttons.forEach((b,i)=>{const [name,dark,pale]=choices[i],colour=light?pale:dark,label=light?name.replace(/^(Dark|Deep) /,'Light '):name;b.style.setProperty('--scs-swatch',colour);b.style.setProperty('--scs-swatch-ink',light?'#172438':'#fff');b.setAttribute('aria-label',label);b.title=label;b.disabled=input.disabled;b.setAttribute('aria-pressed',String(input.value.toLowerCase()===colour));});};
   input.addEventListener('input',sync);input._scsPaletteSync=sync;sync();return sync;
  }

  if(!input||input._scsPaletteSync)return input?._scsPaletteSync||(()=>{});
  const wrapper=document.createElement('span');wrapper.className='scs-colour-palette';const select=document.createElement('select');select.setAttribute('aria-label',(input.getAttribute('aria-label')||'Colour')+' palette');input.before(wrapper);wrapper.append(input,select);
  let mode=null;const sync=()=>{const light=lightMode();if(mode!==light){mode=light;select.replaceChildren(new Option('Custom colour',''));for(const [name,dark,pale] of namedColours){const colour=light?pale:dark;select.add(new Option(light?name.replace(/^(Dark|Deep) /,'Light '):name,colour));}}select.disabled=input.disabled;select.value=[...select.options].some(o=>o.value===input.value.toLowerCase())?input.value.toLowerCase():'';};
  select.addEventListener('focus',sync);select.addEventListener('change',()=>{if(input.disabled||!select.value){sync();return;}input.value=select.value;input.dispatchEvent(new Event('input',{bubbles:true}));sync();});input.addEventListener('input',sync);input._scsPaletteSync=sync;sync();return sync;
 }
 function palette(role,eventThemeKey){const hex=(role==='event'&&eventThemeKey&&valid(eventColors[eventThemeKey])?eventColors[eventThemeKey]:role==='default'?defaults.organizer:role==='event'?defaults.event:colors[role])||defaults.organizer,r=parseInt(hex.slice(1,3),16)/255,g=parseInt(hex.slice(3,5),16)/255,b=parseInt(hex.slice(5,7),16)/255,max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min,l=(max+min)/2;let hue=0;if(d){hue=max===r?((g-b)/d+(g<b?6:0)):max===g?(b-r)/d+2:(r-g)/d+4;hue*=60;}const saturation=d?Math.max(28,Math.min(82,d/(1-Math.abs(2*l-1))*100)):0;
  const shade=(light,factor=1)=>'hsl('+hue.toFixed(2)+' '+(saturation*factor).toFixed(2)+'% '+light+'%)';
  const foreground=(light,factor=1)=>{const level=light/100,s=saturation*factor/100,c=(1-Math.abs(2*level-1))*s,x=c*(1-Math.abs((hue/60)%2-1)),m=level-c/2,h=Math.floor(hue/60),rgb=[[c,x,0],[x,c,0],[0,c,x],[0,x,c],[x,0,c],[c,0,x]][h%6].map(v=>v+m),linear=rgb.map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4),lum=.2126*linear[0]+.7152*linear[1]+.0722*linear[2];return 1.05/(lum+.05)>=4.5?shade(100,0):shade(0,0);};
  if(lightMode())return {'on-accent':foreground(24,.85),buttonText:foreground(28),selectedText:foreground(39),base:hex,hue:hue.toFixed(2),bg:shade(97,.25),surface:shade(100,0),raised:shade(94,.3),header:shade(96,.3),input:shade(100,0),button:shade(28),selected:shade(39),accent:shade(24,.85),border:shade(58,.35),text:shade(17,.5),muted:shade(32,.35)};
  return {'on-accent':foreground(77,.85),buttonText:foreground(28),selectedText:foreground(39),base:hex,hue:hue.toFixed(2),bg:shade(11),surface:shade(16,.82),raised:shade(22,.72),header:shade(14),input:shade(10,.8),button:shade(28),selected:shade(39),accent:shade(77,.85),border:shade(47,.65),text:shade(100,0),muted:shade(79,.4)};
 }
 function attach(node,role){if(!node)return;role=['scsTournamentManager','scsTournamentTypePicker','scsTournamentContinue','scsTournamentLive','scsTournamentSideMenu','scs-api-create-overlay'].includes(node.id)?'default':role==='default'?'default':role==='event'?'event':'organizer';const p=palette(role,node.dataset.scsEventThemeKey),signature=role+'|'+p.base+(lightMode()?'|light':'');if(node.id==='scsTournamentPersistentHeader'&&window.SCSSportContext?.appModule==='tournaments'){const meta=document.getElementById('metaThemeColor')||document.querySelector('meta[name="theme-color"]');if(meta&&meta.getAttribute('content')!==p.header)meta.setAttribute('content',p.header);}if(node.dataset.scsTournamentTheme===role&&node._scsThemeSignature===signature)return;node.dataset.scsTournamentTheme=role;node._scsThemeSignature=signature;for(const [key,value] of Object.entries(p))node.style.setProperty('--scs-ui-'+key,value);for(const [name,value] of Object.entries({'--bg':p.bg,'--surface':p.surface,'--surface2':p.raised,'--text':p.text,'--muted':p.muted,'--text-dim':p.muted,'--border':p.border,'--border2':p.border,'--scs-event-bg':p.header,'--scs-event-accent':p.accent,'--scs-event-hue':p.hue}))node.style.setProperty(name,value,'important');}
 function refresh(){document.querySelectorAll('.scs-colour-palette input[type=color]').forEach(input=>input._scsPaletteSync?.());for(const node of document.querySelectorAll('[data-scs-tournament-theme]'))attach(node,node.dataset.scsTournamentTheme);for(const card of document.querySelectorAll('[data-event-color]'))api.eventIdentity?.paint(card,{id:card.dataset.eventColor});window.dispatchEvent(new CustomEvent('scs-tournament-theme-change',{detail:{...colors}}));}
 function set(role,color){if(!Object.hasOwn(defaults,role)||!valid(color))throw Error('Choose a valid view colour.');color=color.toLowerCase();if(colors[role]===color)return;const next={...colors,[role]:color};localStorage.setItem(storageKey,JSON.stringify(next));colors=next;refresh();}
 function controls({parent,events=[]}={}){register(parent,events);const box=document.createElement('div');box.className='scs-tournament-theme-controls';box.dataset.progressViewControls='';const status=document.createElement('p');status.setAttribute('role','status');const choices=[{id:'organizer',title:'Organizer',color:()=>colors.organizer,save:value=>set('organizer',value)},...events.map(event=>{const key=eventKey(parent,event.id);return {id:'event:'+event.id,title:event.title||event.name||'Event',color:()=>eventColors[key],save:value=>setEvent(key,value)};})];for(const choice of choices){const label=document.createElement('label');label.textContent=choice.title;const input=document.createElement('input');input.type='color';input.value=choice.color();input.dataset.viewThemeColor=choice.id;input.setAttribute('aria-label',choice.title+' colour');input.oninput=()=>{try{choice.save(input.value);status.textContent=choice.title+' colour updated on this device.';}catch(error){status.textContent=error.message;}};label.append(input);colourPicker(input);box.append(label);}const reset=document.createElement('button');reset.type='button';reset.textContent='Reset';reset.setAttribute('aria-label','Reset colours');reset.onclick=()=>{try{set('organizer',defaults.organizer);events.forEach((event,index)=>setEvent(eventKey(parent,event.id),defaultEventColor(index)));box.querySelectorAll('input').forEach((input,i)=>(input.value=choices[i].color(),input._scsPaletteSync?.()));status.textContent='Default colours restored.';}catch(error){status.textContent=error.message;}};box.append(reset,status);return box;}
 let lastLight=lightMode();new MutationObserver(()=>{const next=lightMode();if(next!==lastLight){lastLight=next;refresh();}}).observe(document.documentElement,{attributes:true,attributeFilter:['class'],subtree:false});
 new MutationObserver(()=>{const next=lightMode();if(next!==lastLight){lastLight=next;refresh();}}).observe(document.body,{attributes:true,attributeFilter:['class']});
 return {attach,palette,set,controls,refresh,register,eventKey,eventColor,setEvent,colourPicker,get:()=>({...colors})};
})();

let tournamentNavigationVersion=0;api.events.navigationVersion=()=>tournamentNavigationVersion;document.addEventListener('click',e=>{if(e.target.closest?.('nav button,[role="tab"],[data-team-nav],[data-group-nav],[data-tm-nav],[data-ko-nav],[data-rev1-open],[data-open-event-stage],[data-open-event],[data-ko-open-event],[data-select-event-card],[data-close],[data-action="close"],#scsTournamentSideMenu button'))tournamentNavigationVersion++;},true);
// Preserve the visible content, not just a tab's numeric scroll offset.
let viewportIntent=0;for(const name of ['wheel','touchmove','pointerdown'])document.addEventListener(name,()=>viewportIntent++,{capture:true,passive:true});document.addEventListener('keydown',e=>{if(['PageUp','PageDown','Home','End','ArrowUp','ArrowDown',' '].includes(e.key))viewportIntent++;},true);
const viewportCandidates='[data-progress-event],[data-event-card-id],[data-assignment-key],[data-tournament-court],[data-match-id],[data-group-court-card],[data-tm-id],fieldset,h2,h3,h4,h5';
function viewportIdentity(root){return JSON.stringify([root.dataset.eventIdentity||'',root.dataset.rev1HomeView||'',Array.from(root.querySelectorAll('[aria-current="page"],[data-tm-tab][aria-selected="true"],[data-tab].active,[data-matchtab].active')).map(n=>['data-group-nav','data-team-nav','data-tm-nav','data-tm-tab','data-tab','data-matchtab'].map(k=>n.getAttribute(k)||'').join(':'))]);}
function viewportKey(node){for(const name of ['data-progress-event','data-event-card-id','data-assignment-key','data-tournament-court','data-match-id','data-group-court-card','data-tm-id'])if(node.hasAttribute(name))return [name,node.getAttribute(name)];return ['text',node.tagName,(node.tagName==='FIELDSET'?node.querySelector('legend')?.textContent:node.textContent)?.trim().replace(/\s+/g,' ')||''];}
api.events.captureViewport=function(root){if(!root?.isConnected||root.hidden)return null;const previous=root._scsViewportSnapshot;if(previous&&!previous.finished&&previous.navigation===tournamentNavigationVersion&&previous.intent===viewportIntent&&(root._scsViewportRestorePending||previous.identity===viewportIdentity(root)))return previous;
 const selectors=['@root','[data-scs-workspace-content]','.scs-gt-sheet','.scs-team-sheet','#scsTmScroll','.scs-team-matrix-scroll','.scs-gt-matrix-scroll'],seen=new Set(),panes=[];
 for(const selector of selectors){const node=selector==='@root'?root:root.querySelector(selector);if(!node||seen.has(node)||!node.clientHeight||node.scrollHeight<=node.clientHeight&&node.scrollWidth<=node.clientWidth&&!node.scrollTop&&!node.scrollLeft)continue;seen.add(node);const rect=node.getBoundingClientRect();const anchor=Array.from(node.querySelectorAll(viewportCandidates)).filter(n=>{const r=n.getBoundingClientRect();return r.height>0&&r.bottom>rect.top+2&&r.top<rect.bottom-2;}).sort((a,b)=>Math.abs(a.getBoundingClientRect().top-rect.top)-Math.abs(b.getBoundingClientRect().top-rect.top))[0];panes.push({selector,top:node.scrollTop,left:node.scrollLeft,anchor:anchor?{key:viewportKey(anchor),offset:anchor.getBoundingClientRect().top-rect.top}:null});}
 const snapshot={navigation:tournamentNavigationVersion,intent:viewportIntent,identity:viewportIdentity(root),finished:false,restore(){if(snapshot.finished||root._scsViewportSnapshot!==snapshot||!root.isConnected||root.hidden||snapshot.navigation!==tournamentNavigationVersion||snapshot.intent!==viewportIntent)return;if(viewportIdentity(root)!==snapshot.identity)return;snapshot.applied=true;for(const saved of panes){let node=saved.selector==='@root'?root:root.querySelector(saved.selector);if(saved.selector==='@root'&&node.scrollHeight<=node.clientHeight&&saved.top)node=root.querySelector('[data-scs-workspace-content]')||node;if(!node)continue;node.scrollTop=saved.top;node.scrollLeft=saved.left;if(saved.anchor){const anchor=Array.from(node.querySelectorAll(viewportCandidates)).find(n=>JSON.stringify(viewportKey(n))===JSON.stringify(saved.anchor.key)&&n.getClientRects().length);if(anchor&&anchor.getClientRects().length)node.scrollTop+=anchor.getBoundingClientRect().top-node.getBoundingClientRect().top-saved.anchor.offset;}}}};root._scsViewportSnapshot=snapshot;return snapshot;};
api.events.restoreViewport=function(root){const saved=root?._scsViewportSnapshot;if(!saved)return;saved.restore();requestAnimationFrame(()=>{saved.restore();requestAnimationFrame(()=>{saved.restore();if(saved.applied&&!root._scsViewportRestorePending)saved.finished=true;});});};
api.events.preserveViewport=function(root,change){const saved=api.events.captureViewport(root);const finish=()=>{window.SCSWorkspaceBounds?.commit?.();if(saved)api.events.restoreViewport(root);};try{const result=change();if(result?.then)return result.finally(finish);finish();return result;}catch(e){finish();throw e;}};
// Viewer access survives rerenders; mutation controls never become interactive.
api.tournamentAccess={attach(root,viewer){
 if(!root)return;
 if(window.SCSEventEditor?.hasEditorAccessForRoot?.(root))viewer=false;
 root.dataset.tournamentMode=viewer?'viewer':'organiser';
 if(root._scsViewerObserver){root._scsViewerObserver.disconnect();root._scsViewerObserver=null}
 if(!viewer)return;
 const mutating=el=>{
  const text=(el.textContent||'').trim().replace(/^[^A-Za-z]+/,'');
  return /^(?:save|delete|edit|remove|add|create|generate|start|approve|assign|clear|reset|confirm|finish|complete|mark completed|new tournament|new event|build bracket|update score|auto.assign|shuffle|set password|change password)\b/i.test(text)||el.matches('[data-player-toggle],[data-player-done],[data-remove],[data-choose],[data-start],[data-approve],[data-add-event],[data-courts],[data-config],[data-slot],[data-team-remove]');
 };
 const apply=()=>{
  root.querySelectorAll('input,select,textarea').forEach(el=>{if(el.matches('select[data-results-group-select],select[data-subclub]'))return;el.disabled=true;el.setAttribute('aria-readonly','true')});
  root.querySelectorAll('[contenteditable]').forEach(el=>el.contentEditable='false');
  root.querySelectorAll('button,[role="button"],a[onclick]').forEach(el=>{if(mutating(el)){el.hidden=true;el.style.setProperty('display','none','important');el.setAttribute('aria-disabled','true');if('disabled'in el)el.disabled=true}});
 };
 if(!root._scsViewerCapture){
  root._scsViewerCapture=e=>{if(root.dataset.tournamentMode!=='viewer')return;const el=e.target.closest('button,[role="button"],a,input,select,textarea,[contenteditable]');if(el&&!el.matches('select[data-results-group-select]')&&(mutating(el)||el.matches('input,select,textarea,[contenteditable]'))){e.preventDefault();e.stopImmediatePropagation()}};
  ['click','input','change','submit'].forEach(type=>root.addEventListener(type,root._scsViewerCapture,true));
 }
 apply();root._scsViewerObserver=new MutationObserver(apply);root._scsViewerObserver.observe(root,{childList:true,subtree:true});
}};

api.cards.expandableRoster=function(markup,kind,expanded,onToggle){
 const holder=document.createElement('div');holder.innerHTML=markup;const card=holder.firstElementChild,heading=card.querySelector('.scs-tm-pool-heading');if(!heading)return markup;
 const details=document.createElement('details');details.className=card.className+' scs-roster-disclosure';if(card.hasAttribute('style'))details.setAttribute('style',card.getAttribute('style'));details.dataset.rosterKind=kind;details.open=!!expanded;details.setAttribute('ontoggle',onToggle);
 const summary=document.createElement('summary');summary.className='scs-tm-pool-heading scs-roster-summary';summary.innerHTML=heading.innerHTML;const actions=summary.querySelector('.scs-tm-pool-actions');if(actions)actions.remove();summary.insertAdjacentHTML('beforeend','<span class="scs-roster-chevron" aria-hidden="true">⌄</span>');details.appendChild(summary);
 const body=document.createElement('div');body.className='scs-roster-body';if(actions&&actions.children.length)body.appendChild(actions);Array.from(card.children).forEach(child=>{if(child!==heading)body.appendChild(child)});details.appendChild(body);return details.outerHTML;
};
// Manager entry requires a confirmed published event, not a live/started flag.
api.events.eventManagerReady=function(state,format){
 if(!state||state._scsUnpublishedSetup===true||!window.SCSTournamentLocal?.isPublishedEvent?.(state))return false;
 if(format==='knockout')return Array.isArray(state.matches)&&state.matches.length>0&&state.knockoutFixturesGenerated===true&&state.assistAssignmentsConfirmed===true;
 if(format==='group')return state.created===true&&!!state.assignments&&Object.values(state.assignments).some(pair=>Array.isArray(pair)&&pair.length===(state.playersPerEntry===1?1:2)&&pair.every(Boolean));
 if(format==='team')return Array.isArray(state.encounters)&&state.encounters.length>0;
 return false;
};
api.events.assist=function({title,steps,closeAction,statusId='',className='',intro='Complete each step to unlock the next.'}){
 return '<section class="scs-shared-assist '+esc(className)+'"><header><h2>'+esc(title)+'</h2><button type="button" '+closeAction+'>Close</button></header>'+(intro?'<p>'+esc(intro)+'</p>':'')+(statusId?'<span id="'+esc(statusId)+'" role="status"></span>':'')+'<div class="scs-shared-assist-steps">'+steps.map((step,i)=>'<button type="button" class="scs-shared-assist-step" style="--assist-accent:'+step.color+'" '+step.action+' '+(step.available?'':'disabled')+'><strong class="scs-assist-number" aria-label="Step '+(i+1)+(step.done?', complete':'')+'">'+(step.done?'✓':i+1)+'</strong><span class="scs-assist-copy"><b>'+esc(step.name)+'</b><small>'+(step.done?'Completed':step.available?'Open step':'Complete the previous step')+'</small></span><span aria-hidden="true">'+(step.available?'›':'🔒')+'</span></button>').join('')+'</div></section>';
};
// Publication ends setup, not the event-manager access check. Done retains
// its original parent navigation; starting requires the normal manager entry.
api.events.publishedHandover=function({eventName='',started=false,closeAction,stageName='Event',hint=''}){
 const event=esc(String(eventName||'').trim()||'your event'),stage=esc(stageName);
 return '<section data-published-handover aria-label="'+stage+' published" style="box-sizing:border-box;margin:16px 0 4px;padding:16px;border:1px solid var(--scs-ui-border,var(--border,#477174));border-radius:15px;background:var(--scs-ui-surface,var(--surface,#143c3b));color:var(--scs-ui-text,var(--text,#fff));overflow-wrap:anywhere">'+
 '<div role="status" style="display:flex;gap:12px;align-items:center;text-align:left"><span aria-hidden="true" style="display:grid;place-items:center;flex:0 0 40px;height:40px;border-radius:50%;background:#15803d;color:#fff;font-size:25px;font-weight:800">✓</span><div style="min-width:0"><strong style="display:block;font-size:19px;line-height:1.3">'+stage+' published successfully</strong></div></div>'+
 '<p style="margin:14px 0 16px;text-align:left;font-size:16px;line-height:1.45">Access <b>'+event+'</b> from <b>Run Event</b>'+(started?'.':' and start live.')+'</p>'+(hint?'<p style="margin:0 0 16px;text-align:left;font-size:14px;line-height:1.45;color:var(--scs-ui-muted,var(--text,#fff))">'+esc(hint)+'</p>':'')+
 '<button type="button" class="scs-gt-primary" style="display:block;width:100%;min-height:48px;margin:0;box-sizing:border-box" '+closeAction+'>Done</button></section>';
};
api.events.revealPublishedHandover=function(root){
 // Run after the existing viewport restore, for a newly confirmed publication
 // only. Do not displace the user's scroll position when reopening Assist.
 requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
  if(root?.isConnected&&!root.hidden)root.querySelector('[data-published-handover]')?.scrollIntoView({block:'nearest',behavior:'auto'});
 })));
};
api.cards.player=function(name,levelMarkup=''){
 return '<span class="scs-tm-shared-player"><span class="scs-tm-ring-slot" data-tm-player="'+esc(name)+'"></span><span class="scs-tm-shared-name">'+esc(name)+'</span>'+levelMarkup+'</span>';
};
// Shared player roster row: used by tournament modules with their own player selection rules.
api.cards.rosterPlayer=function({name='',levelMarkup='',subClub='',accent='#5279aa',level=undefined,gender=null}={}){
 const pill=subClub?'<span class="scs-team-inline-club-pill scs-api-subclub-pill" style="--pill-accent:'+esc(accent)+'">'+esc(subClub)+'</span>':'';
 // Shared tournament level pill, using the same class and level colors as team cards.
 if(level!==undefined&&level!==null&&Number(level)>=1&&Number(level)<=5){
  const prefix=/female|woman|lady|women|f$/i.test(String(gender||''))?'L':'M';
  levelMarkup='<span class="scs-team-level-pill scs-api-level-pill" data-level="'+esc(level)+'">'+prefix+esc(level)+'</span>';
 }
 const player=api.cards.player(name,levelMarkup);
 return '<div class="scs-api-roster-row">'+player+pill+'</div>';
};
api.buttons.render=function({label='',action='',className='',disabled=false}={}){
 return '<button type="button"'+(action?' data-'+esc(action):'')+(className?' class="'+esc(className)+'"':'')+(disabled?' disabled':'')+'>'+esc(label)+'</button>';
};
api.navigation.bottom=function({active='home',attribute='data-team-nav',ariaLabel='Tournament sections',tournamentName='',eventName=''}={}){
 const icons={
 home:'<svg viewBox="0 0 24 24"><path d="M3 11 12 3l9 8v10h-6v-7H9v7H3Z"/></svg>',
 event:'<svg viewBox="0 0 24 24"><rect x="5" y="5" width="14" height="17" rx="2"/><rect x="9" y="2" width="6" height="5" rx="1"/><path d="M8 12h8M8 16h6"/></svg>',
 tournament:'<svg viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="5"/><rect x="2" y="17" width="6" height="5"/><rect x="16" y="17" width="6" height="5"/><path d="M12 7v5M5 17v-5h14v5"/></svg>',
 match:'<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="1"/><rect x="8" y="8" width="8" height="8"/></svg>'
 };
 if(active==='clubs'||active==='teams')active='event';
 if(active==='home')return '';
 const items=[['event','Event',icons.event],['tournament','Draw & Results',icons.tournament],['match','Assign & Approve',icons.match]];
 return '<nav style="grid-template-columns:repeat(3,minmax(0,1fr))!important" class="scs-tm-organized-tabs scs-tm-bottom-nav scs-gt-bottom-nav scs-team-bottom-nav scs-four-tab-nav scs-three-tab-nav" aria-label="'+esc(ariaLabel)+'">'+items.map(([key,label,icon])=>'<button type="button" '+esc(attribute)+'="'+key+'" class="'+(active===key?'active':'')+'"'+(active===key?' aria-current="page"':'')+'><span class="scs-tm-nav-icon" aria-hidden="true">'+icon+'</span><span class="scs-tm-nav-label">'+label+'</span></button>').join('')+'<button type="button" hidden style="display:none!important" data-event-return-home '+esc(attribute)+'="home" aria-label="Return to Tournament"></button></nav>';
};
api.events.overview=function({name='Event',parent='',format='',sport='',rules='',teams=[],matches=[],courts=null,status='',sharedProgress=''}={}){
 const done=matches.filter(m=>m.status==='approved'||m.status==='completed'||m.winner!=null&&m.approved===true).length,total=matches.length;
 const progress=total?Math.round(done/total*100):0;
 const state=status==='completed'?'Completed':done===total&&total?'Results ready':matches.some(m=>['playing','approved','score_ready','completed'].includes(m.status))?'In progress':'Not started';
 return '<section class="scs-event-overview">'+(parent&&parent!==name?'<p class="scs-event-breadcrumb">'+esc(parent)+'</p>':'')+'<h2>Run Event</h2><section class="scs-overview-card"><div class="scs-overview-heading"><h3>'+esc(name)+'</h3><span class="scs-event-card-status">'+esc(state)+'</span></div><p>'+esc([sport,format].filter(Boolean).join(' · '))+'</p><p>'+esc(rules||'Scoring rules set when scoring starts')+'</p></section>'+(sharedProgress||'<section class="scs-overview-card"><h3>Match progress</h3><strong class="scs-overview-total">'+done+' of '+total+' completed</strong><div class="scs-overview-progress" role="progressbar" aria-label="Completed matches" aria-valuemin="0" aria-valuemax="'+(total||1)+'" aria-valuenow="'+done+'"><span style="width:'+progress+'%"></span></div><div class="scs-overview-metrics"><span>'+teams.length+' Teams</span><span>'+Math.max(0,total-done)+' Remaining</span></div></section>')+'<section class="scs-overview-card" data-event-schedule><h3>Schedule & Courts</h3><p>'+esc(courts?courts+' court'+(Number(courts)===1?'':'s'):'Courts not configured')+'</p></section></section>';
};
 // Compact creation form: the existing creation inputs and handlers remain the source of truth.
 const createSettingIcons={courts:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 3v18M3 12h18"/>',duration:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',colours:'<path d="M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1-4 2 2 0 0 1 1-4h3a3 3 0 0 0 3-3c0-4-4-7-9-7Z"/><path d="M7 10h.01M10 6h.01M15 7h.01" stroke-width="3"/>',scoreboard:'<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',password:'<path d="m12 3 8 4v5c0 5-4 8-8 10-4-2-8-5-8-10V7l8-4Z"/><path d="m9 12 2 2 4-4"/>',backup:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v12c0 2 4 3 8 3m-8-9c0 2 4 3 8 3m8-9v5m-4 8 2 2 4-4"/>'};
 function creationSetting(kind,title,summary,body,open=false){
  return '<details class="scs-create-setting" data-create-kind="'+kind+'"'+(open?' open':'')+'><summary><svg class="scs-create-setting-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+createSettingIcons[kind]+'</svg><span class="scs-create-setting-copy"><strong>'+esc(title)+'</strong><small data-create-summary>'+esc(summary)+'</small></span><svg class="scs-create-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary><div class="scs-create-setting-body">'+body+'</div></details>';
 }
 api.events.createForm=function(format='knockout'){
  const courts='<div class="scs-create-setting scs-create-court-row"><svg class="scs-create-setting-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">'+createSettingIcons.courts+'</svg><span class="scs-create-setting-copy"><strong>Courts</strong></span><button type="button" data-court-step="-1" aria-label="Decrease courts">−</button><input data-main-courts type="number" min="1" step="1" value="2" readonly aria-label="Number of courts" /><button type="button" data-court-step="1" aria-label="Increase courts">+</button></div>';
  const pins='<label>Admin PIN<input data-main-password type="password" autocomplete="new-password" inputmode="numeric" pattern="[0-9]{4}" minlength="4" maxlength="4" placeholder="4-digit PIN" /></label><label>Confirm PIN<input data-main-password-confirm type="password" autocomplete="new-password" inputmode="numeric" pattern="[0-9]{4}" minlength="4" maxlength="4" placeholder="4-digit PIN" /></label><label data-main-remember-label><input type="checkbox" data-main-remember checked />Remember on this device</label>';
  const scoreboard='<button type="button" data-main-scoreboard-code>Set / Change Code</button>';
  return '<section class="scs-gt-card scs-team-main-create" data-main-compact><label for="scs-main-name">'+esc(tx('scsCreateMainName','Tournament Name'))+'</label><input id="scs-main-name" data-main-name type="text" maxlength="100" autocomplete="off" placeholder="'+esc(tx('scsCreateMainPlaceholder','e.g. Spring Tournament 2027'))+'" />'+courts+creationSetting('password','Tournament Password','',pins,true)+creationSetting('scoreboard','Scoreboard App Setup','6-digit club code',scoreboard)+'<small data-main-error role="status" hidden>'+esc(tx('scsCreateMainError','Please enter a tournament name.'))+'</small><div class="scs-team-main-actions"><button type="button" data-main-cancel>'+esc(tx('scsTournamentCancel','Cancel'))+'</button><button type="button" class="scs-gt-primary" data-main-create>'+esc(tx('scsCreateMainButton','Create Tournament'))+' →</button></div></section>';
 };
 // Hydrate only the existing controls; no new tournament persistence or server calls.
 api.events.mountCreateForm=function(host){
  const form=host.querySelector('[data-main-compact]');if(!form||form._scsCreateBound)return;
  form._scsCreateBound=true;mainCreatePageStyles();api.tournamentTheme.attach(host,'default');
  const courts=form.querySelector('[data-main-courts]'),pin=form.querySelector('[data-main-password]'),confirm=form.querySelector('[data-main-password-confirm]');
  const summary=kind=>form.querySelector('[data-create-kind="'+kind+'"] [data-create-summary]');
  const minus=form.querySelector('[data-court-step="-1"]'),plus=form.querySelector('[data-court-step="1"]');
  const update=()=>{const n=Number(courts.value);minus.disabled=n<=1;plus.disabled=n>=Number.MAX_SAFE_INTEGER;summary('password').textContent=/^[0-9]{4}$/.test(pin.value)&&pin.value===confirm.value?'PIN configured':'';};
  for(const button of [minus,plus])button.addEventListener('click',()=>{const n=Number(courts.value)+Number(button.dataset.courtStep);if(Number.isSafeInteger(n)&&n>=1){courts.value=String(n);courts.dispatchEvent(new Event('input',{bubbles:true}));}});
  for(const input of [courts,pin,confirm])input.addEventListener('input',update);update();
  // Reuse the existing club-wide Scoreboard PIN manager and authorized creation session.
  form.querySelector('[data-main-scoreboard-code]').addEventListener('click',async()=>{
   try{if(typeof window.SCSGuest?.manage!=='function')throw Error('Scoreboard code settings are unavailable. Refresh the app.');await window.SCSGuest.manage({creation:true});}
   catch(error){alert(error?.message||'Could not open Scoreboard code settings.');}
  });
 };
 function focusCreateField(input){if(!input)return;const disclosure=input.closest('details');if(disclosure)disclosure.open=true;input.focus();}
const nameKey=value=>String(value??'').normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase();
api.events.checkTournamentName=async function(value,self){
 const key=nameKey(value);
 if(!key)throw Error('Enter a tournament name.');
 if(self&&nameKey(self.title)===key)return;
 const rows=await SCSTournamentLocal.tournamentNames();
 const own=new Set([self?.id,self?._scsClientTournamentId,self?._scsCloudTournamentId].filter(Boolean));
 if(rows.some(r=>![r.id,r.state.id,r.state._scsClientTournamentId].some(id=>own.has(id))&&nameKey(r.state.title||r.title)===key))
  throw Error('This tournament name is already used in this club. Choose another name.');
};
api.events.checkEventName=function(parent,value,id){
 const key=nameKey(value);
 if(!key)return 'Enter an event name.';
 const events=parent?.events||[];
 const current=events.find(e=>id&&e.id===id);
 if(current&&nameKey(current.title)===key)return '';
 const saved=window.SCSTournamentLocal?.indexedEventNames?.(parent)||[];
 return [...events,...saved].some(e=>(!id||e.id!==id)&&nameKey(e.title)===key)?'This event name is already used in this tournament. Choose another name.':'';
};
api.events.allowEventName=function(parent,value,id){
 const message=api.events.checkEventName(parent,value,id);
 if(message)alert(message);
 return !message;
};
api.events.prepareMain=async function(host,format='knockout'){
 const name=host.querySelector('[data-main-name]'),password=host.querySelector('[data-main-password]'),confirm=host.querySelector('[data-main-password-confirm]'),status=host.querySelector('[data-main-error]');
 try{
  if(!name?.value.trim()){focusCreateField(name);throw Error('Please enter a tournament name.');}
  const courts=host.querySelector('[data-main-courts]'),total=Number(courts?.value);if(!Number.isSafeInteger(total)||total<1){focusCreateField(courts);throw Error('Enter the total number of tournament courts (at least 1).');}
  if(!password||!/^[0-9]{4}$/.test(password.value)){focusCreateField(password);throw Error('Use exactly 4 digits for the Tournament Manager PIN.');}
  if(password.value!==confirm.value){focusCreateField(confirm);throw Error('Passwords do not match.');}
  const proposed=name.value.trim();
  await api.events.checkTournamentName(proposed);
  if(name.value.trim()!==proposed||host.isConnected===false)throw Error('Review the tournament name and try again.');
  const id=host._scsPreparedMain?.id||crypto.randomUUID();
  const state=host._scsPreparedMain||{id,_scsClientTournamentId:id,_scsCloudTournamentId:id,_scsMainTournament:true,_scsTournamentFormat:format,events:[],activeEventId:null,createdAt:new Date().toISOString()};
  host._scsPreparedMain=state;state.title=name.value.trim();state.courtCount=total;
  await SCSEventEditor.createTournamentPassword(password.value,state,{remember:!!host.querySelector('[data-main-remember]')?.checked});
  await SCSTournamentLocal.saveTournament(format,state);await SCSTournamentLocal.settled();
  password.value='';confirm.value='';return state;
 }catch(e){status.textContent=e.message;status.hidden=false;return null;}
};
// A saved new tournament enters the same module chooser as an existing one.
api.events.enterCreatedTournament=async function(state,format){
 const stack=window.scsTournamentParentStack||[],list=document.getElementById('scsTournamentContinue');
 // Replace the creation/type-picker return path with My Tournaments.
 const previous=stack.findIndex(p=>p.id==='scsTournamentContinue');
 if(previous>=0)stack.splice(previous+1);else{
  const manager=stack.findIndex(p=>p.id==='scsTournamentManager');
  if(manager>=0)stack.splice(manager+1);
  if(list)window.scsTournamentRememberParent?.('scsTournamentContinue');
 }
 window.scsTournamentReturnPage=stack.at(-1)?.id||null;
 const accepted=await window.SCSTournamentEntry.enter({id:state._scsCloudTournamentId||state.id,format,state,title:state.title});
 if(accepted){if(list)list.hidden=true;return true;}
 return false;
};
api.events.returnFromCreatedTournament=function(){
 window.scsReturnToTournamentParent?.();
 if(typeof scsTournamentManagerContinue==='function')return scsTournamentManagerContinue();
};
// New Tournament is a viewport-sized workspace page, not a constrained modal.
function mainCreatePageStyles(){
 if(document.getElementById('scs-main-create-page-styles'))return;
 const style=document.createElement('style');style.id='scs-main-create-page-styles';style.textContent=`
#scs-api-create-overlay{position:fixed!important;top:var(--scs-create-top,0px)!important;left:0!important;right:0!important;bottom:auto!important;width:100%!important;height:var(--scs-create-height,100dvh)!important;max-width:none!important;max-height:none!important;display:flex!important;flex-direction:column!important;overflow:hidden!important;box-sizing:border-box!important;background:var(--scs-ui-bg,#091b2f)!important;color:var(--scs-ui-text,#eef7ff)!important;border:0!important;border-radius:0!important;margin:0!important;padding:0!important;font:16px/1.45 system-ui,sans-serif;z-index:2147483000}
#scs-api-create-overlay[hidden]{display:none!important}
#scs-api-create-overlay *{box-sizing:border-box}
#scs-api-create-overlay .scs-create-page-header{flex:0 0 auto;display:flex;align-items:center;gap:10px;margin:0;padding:calc(env(safe-area-inset-top,0px) + 8px) max(14px,env(safe-area-inset-right,0px)) 8px max(14px,env(safe-area-inset-left,0px));background:var(--scs-ui-header,#102d4b);border-bottom:1px solid var(--scs-ui-border,#476886)}
#scs-api-create-overlay .scs-create-page-header h1{font-size:22px;line-height:1.25;font-weight:750;color:var(--scs-ui-accent,#c4e5ff);margin:0;overflow-wrap:anywhere}
#scs-api-create-overlay .scs-create-back{flex:0 0 44px;width:44px;height:44px;border:0!important;border-radius:8px;background:transparent!important;color:var(--scs-ui-text,#fff)!important;font:32px/1 system-ui;display:grid;place-items:center;padding:0;cursor:pointer}
#scs-api-create-overlay .scs-create-page-body{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior-y:contain;-webkit-overflow-scrolling:touch;padding:18px max(16px,env(safe-area-inset-right,0px)) 18px max(16px,env(safe-area-inset-left,0px));width:100%}
#scs-api-create-overlay .scs-team-main-create{display:grid!important;grid-template-columns:minmax(0,1fr);gap:8px!important;max-width:640px!important;width:100%!important;margin:0 auto!important;padding:0!important;border:0!important;box-shadow:none!important;background:transparent!important;color:var(--scs-ui-text,#eef7ff)!important}
#scs-api-create-overlay .scs-team-main-create > :is(.scs-team-main-icon,h2,p){display:none!important}
#scs-api-create-overlay .scs-team-main-create label{display:block;margin:0;font-size:16px;font-weight:650;color:var(--scs-ui-text,#eef7ff)!important;line-height:1.4}
#scs-api-create-overlay .scs-team-main-create input:not([type=checkbox]){display:block;width:100%!important;max-width:none!important;min-height:50px;padding:12px 14px;margin:0 0 8px;border:1px solid var(--scs-ui-border,#6584a5)!important;border-radius:10px!important;background:var(--scs-ui-input,#081f36)!important;color:var(--scs-ui-text,#eef7ff)!important;font:400 16px/1.4 system-ui,sans-serif;box-shadow:none}
#scs-api-create-overlay .scs-team-main-create label input:not([type=checkbox]){margin-top:6px}
#scs-api-create-overlay input::placeholder{color:var(--scs-ui-muted,#b1c8de)!important;opacity:1}
#scs-api-create-overlay .scs-team-main-create label[data-main-remember-label]{display:flex;align-items:center;gap:10px;min-height:44px;font-weight:500;margin:0}
#scs-api-create-overlay [data-main-remember]{flex:0 0 20px;width:20px!important;height:20px!important;margin:0;accent-color:var(--scs-ui-selected,#2563eb)}
#scs-api-create-overlay [data-main-error]{font-size:14px;font-weight:600;color:var(--scs-ui-text,#fff);padding:10px 12px;border:1px solid #c24141;border-radius:9px;background:var(--scs-ui-raised,#183956)}
#scs-api-create-overlay .scs-create-page-footer{flex:0 0 auto;background:var(--scs-ui-bg,#091b2f);border-top:1px solid var(--scs-ui-border,#476886);padding:10px max(16px,env(safe-area-inset-right,0px)) calc(10px + env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left,0px))}
#scs-api-create-overlay .scs-team-main-actions{display:block!important;max-width:640px;width:100%;margin:0 auto!important;padding:0!important}
#scs-api-create-overlay .scs-team-main-actions [data-main-cancel]{display:none!important}
#scs-api-create-overlay [data-main-create]{display:block;width:100%!important;min-height:50px;margin:0!important;padding:12px;border:1px solid var(--scs-ui-border,#6584a5)!important;border-radius:11px!important;background:var(--scs-ui-selected,#1260a5)!important;color:var(--scs-ui-selectedText,#fff)!important;font:700 16px/1.4 system-ui,sans-serif;cursor:pointer}
#scs-api-create-overlay button:disabled{opacity:.55;cursor:default}
#scs-api-create-overlay :is(input,button):focus-visible{outline:2px solid var(--scs-ui-accent,#96caff);outline-offset:2px}
 /* 112: compact shared tournament creation, scoped to this form only. */
 [data-main-compact]{box-sizing:border-box;display:grid!important;grid-template-columns:minmax(0,1fr);gap:8px!important;max-width:640px!important;width:100%!important;margin:0 auto!important;padding:0!important;border:0!important;box-shadow:none!important;background:transparent!important;color:var(--scs-ui-text,#eef7ff)!important;text-align:left!important}
 #scs-api-create-overlay .scs-create-page-body{padding-top:12px;padding-bottom:12px}
 [data-main-compact]>*{min-width:0}
 [data-main-compact] label,#scs-api-create-overlay [data-main-compact] label{display:block!important;margin:0!important;font:600 13px/1.35 system-ui!important;color:inherit!important}
 [data-main-compact] input:not([type=checkbox]):not([type=color]),#scs-api-create-overlay [data-main-compact] input:not([type=checkbox]):not([type=color]){box-sizing:border-box;display:block;width:100%!important;max-width:none!important;min-height:44px!important;height:auto!important;padding:9px 11px!important;margin:4px 0 0!important;border:1px solid var(--scs-ui-border,#6584a5)!important;border-radius:9px!important;background:var(--scs-ui-input,#081f36)!important;color:var(--scs-ui-text,#eef7ff)!important;font:400 16px/1.35 system-ui!important;box-shadow:none!important}
 [data-main-compact]>.scs-create-type{justify-self:start;border-radius:8px;background:var(--scs-ui-surface);color:var(--scs-ui-text);padding:5px 10px;font:650 12px/1.3 system-ui}
 [data-main-compact]>.scs-create-type[data-create-type=team]{background:var(--scs-ui-surface);color:var(--scs-ui-text)}
 [data-main-compact]>.scs-create-setting{box-sizing:border-box;margin:0!important;padding:9px 12px!important;border:0!important;border-radius:12px!important;background:var(--scs-ui-surface,#142b43)!important;color:var(--scs-ui-text,#eef7ff)!important}
 [data-main-compact]>.scs-create-court-row{display:flex!important;align-items:center;gap:8px;min-height:62px}
 [data-main-compact] .scs-create-court-row button{flex:0 0 44px;width:44px!important;min-height:44px;margin:0!important;padding:0!important;border:1px solid var(--scs-ui-border)!important;border-radius:9px!important;background:transparent!important;color:var(--scs-ui-accent)!important;font:600 22px/1 system-ui!important}
 [data-main-compact] .scs-create-court-row button:disabled{opacity:.45}
 [data-main-compact] .scs-create-court-row input[data-main-courts],#scs-api-create-overlay [data-main-compact] .scs-create-court-row input[data-main-courts]{flex:0 0 42px;width:42px!important;min-width:0!important;margin:0!important;padding:0!important;border:0!important;background:transparent!important;text-align:center;font:700 20px/1 system-ui!important;appearance:textfield;-moz-appearance:textfield}
 [data-main-compact] .scs-create-court-row input::-webkit-inner-spin-button,[data-main-compact] .scs-create-court-row input::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}
 [data-main-compact]>.scs-create-setting[data-create-kind=backup]{background:var(--scs-ui-surface)!important}
 [data-main-compact]>.scs-create-setting>summary{list-style:none;display:flex!important;align-items:center;gap:10px;min-height:44px;margin:0!important;padding:0!important;cursor:pointer;color:var(--scs-ui-text,#eef7ff)!important}
 [data-main-compact]>.scs-create-setting>summary::-webkit-details-marker{display:none}
 [data-main-compact] .scs-create-setting-icon{flex:0 0 22px;width:22px;height:22px;color:var(--scs-ui-accent,#a3c4e9)}
 [data-main-compact] .scs-create-setting-copy{flex:1;min-width:0;display:grid;gap:2px}
 [data-main-compact] .scs-create-setting-copy strong{font:700 15px/1.3 system-ui;color:var(--scs-ui-text,#eef7ff)!important}
 [data-main-compact] .scs-create-setting-copy small:empty{display:none!important}
 [data-main-compact] .scs-create-setting-copy small{font:400 12px/1.3 system-ui;color:var(--scs-ui-muted,#b8ccdf)!important}
 [data-main-compact] .scs-create-chevron{width:17px;height:17px;flex:none;color:var(--scs-ui-muted,#b8ccdf)}
 [data-main-compact] .scs-create-setting[open] .scs-create-chevron{transform:rotate(180deg)}
 [data-main-compact] .scs-create-setting:not([open])>.scs-create-setting-body{display:none!important}
 [data-main-compact] .scs-create-setting-body{display:grid;gap:8px;margin-top:8px;padding-top:8px;border-top:1px solid color-mix(in srgb,currentColor 18%,transparent)}
 [data-main-compact] .scs-create-setting-body p{margin:0!important;color:var(--scs-ui-muted,#b8ccdf)!important;font:400 13px/1.45 system-ui}
 [data-main-compact] label[data-main-remember-label],#scs-api-create-overlay [data-main-compact] label[data-main-remember-label]{display:flex!important;align-items:center;gap:9px;min-height:36px;font-weight:500!important}
 [data-main-compact] [data-main-remember]{flex:0 0 20px;width:20px!important;height:20px!important;min-height:0!important;margin:0!important;accent-color:var(--scs-ui-accent,#96caff)}
 [data-main-compact] .scs-create-scoreboard{display:grid;gap:4px;margin-top:4px;padding-top:12px;border-top:1px solid color-mix(in srgb,currentColor 18%,transparent)}
 [data-main-compact] .scs-create-scoreboard strong{font:600 13px/1.35 system-ui;color:inherit}
 [data-main-compact] .scs-create-scoreboard small{font:400 12px/1.35 system-ui;color:var(--scs-ui-muted)}
 [data-main-compact] [data-main-scoreboard-code]{box-sizing:border-box;width:100%;min-height:44px;margin:4px 0 0!important;padding:9px 12px!important;border:1px solid var(--scs-ui-border)!important;border-radius:9px!important;background:var(--scs-ui-input)!important;color:var(--scs-ui-text)!important;font:650 14px/1.35 system-ui!important;cursor:pointer}
 [data-main-compact] .scs-tournament-theme-controls{display:grid;gap:8px}
 [data-main-compact] .scs-tournament-theme-controls label{display:grid!important;gap:6px}
 [data-main-compact] .scs-colour-palette{display:flex;align-items:center;gap:8px;min-width:0}
 [data-main-compact] .scs-colour-palette select{min-width:0;flex:1;min-height:44px;max-width:100%}
 [data-main-compact] .scs-colour-palette input[type=color],#scs-api-create-overlay [data-main-compact] .scs-colour-palette input[type=color]{width:48px!important;height:44px!important;min-height:44px!important;flex:0 0 48px;padding:3px!important;margin:0!important}
 [data-main-compact] .scs-tournament-theme-controls>button{justify-self:start;min-height:44px;padding:7px 14px;border-radius:9px}
 [data-main-compact] [data-main-error]:not([hidden]){color:var(--scs-ui-text,#fff);font:600 13px/1.4 system-ui;padding:8px;border:1px solid #c24141;border-radius:8px}
 #scsTeamTournament .scs-team-create-sheet:has([data-main-compact]){width:100%!important;max-width:none!important;height:100%!important;max-height:none!important;border-radius:0!important;overflow:auto!important;padding:12px 14px!important}
 #scsTeamTournament .scs-team-create-sheet:has([data-main-compact])>header{position:sticky;top:0;z-index:2;background:var(--scs-ui-header,#102d4b);margin:0 0 10px!important}
 #scsTeamTournament [data-main-compact] .scs-team-main-actions{display:grid;grid-template-columns:1fr;gap:8px;margin:0!important}
 #scsTeamTournament [data-main-compact] .scs-team-main-actions [data-main-cancel]{display:none!important}
 #scsTeamTournament [data-main-compact] [data-main-create]{min-height:48px;width:100%;margin:0!important;padding:10px;border-radius:10px;color:var(--scs-ui-selectedText,#fff)!important;background:var(--scs-ui-selected,#205e9e)!important}
`;document.head.append(style);
}
api.events.requestCreate=function({onCreate,onCancel,format='knockout'}={}){
 if(document.getElementById('scs-api-create-overlay'))return;
 mainCreatePageStyles();
 const backdrop=document.createElement('main');backdrop.id='scs-api-create-overlay';backdrop.className='scs-main-create-page';backdrop.setAttribute('aria-labelledby','scs-create-page-title');
 backdrop.innerHTML='<header class="scs-create-page-header"><button type="button" class="scs-create-back" data-main-cancel aria-label="Back">‹</button><h1 id="scs-create-page-title">'+esc(tx('scsCreateMainHeading','New Tournament'))+'</h1></header><div class="scs-create-page-body">'+api.events.createForm(format)+'</div><footer class="scs-create-page-footer"></footer>';
 backdrop.querySelector('.scs-create-page-footer').append(backdrop.querySelector('.scs-team-main-actions'));
 api.tournamentTheme.attach(backdrop,'default');
 document.body.appendChild(backdrop);
 api.events.mountCreateForm(backdrop);
 // visualViewport accommodates the iOS keyboard without clipping the form or action.
 const viewport=window.visualViewport;
 function resize(){if(backdrop.hidden||!backdrop.isConnected)return;backdrop.style.setProperty('--scs-create-top',Math.max(0,viewport?.offsetTop||0)+'px');backdrop.style.setProperty('--scs-create-height',Math.max(0,viewport?.height||window.innerHeight)+'px');}
 window.addEventListener('resize',resize,{passive:true});viewport?.addEventListener('resize',resize,{passive:true});viewport?.addEventListener('scroll',resize,{passive:true});resize();
 let submitting=false;
 const dismiss=()=>{window.removeEventListener('resize',resize);viewport?.removeEventListener('resize',resize);viewport?.removeEventListener('scroll',resize);backdrop.remove();};
 const cancel=()=>{if(submitting)return;dismiss();if(onCancel)onCancel()};
 backdrop.querySelectorAll('[data-main-cancel]').forEach(b=>b.addEventListener('click',cancel));
 const submit=async()=>{if(submitting)return;submitting=true;const button=backdrop.querySelector('[data-main-create]');button.disabled=true;button.textContent='Creating…';backdrop.querySelectorAll('[data-main-cancel]').forEach(b=>b.disabled=true);try{const prepared=await api.events.prepareMain(backdrop,format);if(!prepared)return;backdrop.hidden=true;if(!await api.events.enterCreatedTournament(prepared,format)){dismiss();await api.events.returnFromCreatedTournament();return;}if(onCreate)await onCreate(prepared.title,prepared);dismiss();}catch(e){backdrop.hidden=false;resize();const status=backdrop.querySelector('[data-main-error]');status.textContent=e.message;status.hidden=false;status.scrollIntoView?.({block:'nearest'});}finally{submitting=false;button.disabled=false;button.textContent=tx('scsCreateMainButton','Create Tournament')+' →';backdrop.querySelectorAll('[data-main-cancel]').forEach(b=>b.disabled=false);}};
 backdrop.querySelector('[data-main-create]').addEventListener('click',submit);
 backdrop.querySelector('[data-main-name]').addEventListener('keydown',e=>{if(e.key==='Enter')submit()});
 // Do not force the keyboard open on page entry.
};
api.events.homePage=function({title='',events=[],activeEventId=null,viewOnly=false,navAttribute='data-team-nav',ariaLabel='Tournament sections'}={}){
 return '<div class="scs-gt-sheet scs-team-sheet scs-team-main-sheet"><header><strong>'+esc(title)+'</strong><button type="button" data-close aria-label="'+esc(tx('scsTournamentClose','Close'))+'">✕</button></header>'+api.events.home({events,activeEventId,viewOnly})+'</div>'+api.navigation.bottom({active:'home',attribute:navAttribute,ariaLabel,tournamentName:title,eventName:events.find(e=>e.id===activeEventId)?.title||''});
};
// One Home mounting path for Team, Knockout and Group. Keep the original
// host's tournament-specific logic separate from the shared Home presentation.
let eventReturnLocation=null;
function rememberTournamentPosition(root,eventId){const pane=root.querySelector('[data-scs-workspace-content]')||root,card=[...root.querySelectorAll('[data-event-card-id]')].find(n=>n.dataset.eventCardId===String(eventId));eventReturnLocation={owner:(typeof authGetUser==='function'?authGetUser()?.id:'')+'|'+(typeof getMyClub==='function'?getMyClub()?.id:''),parent:root._scsReturnParent,eventId:String(eventId),top:pane.scrollTop,offset:card?card.getBoundingClientRect().top-pane.getBoundingClientRect().top:null,pending:false};}
function restoreTournamentPosition(root){const saved=eventReturnLocation;if(!saved?.pending||saved.parent!==root._scsReturnParent||saved.owner!==(typeof authGetUser==='function'?authGetUser()?.id:'')+'|'+(typeof getMyClub==='function'?getMyClub()?.id:''))return;saved.pending=false;const intent=viewportIntent,nav=tournamentNavigationVersion;const restore=()=>{if(!root.isConnected||root.hidden||!root.classList.contains('scs-api-home-host')||intent!==viewportIntent||nav!==tournamentNavigationVersion)return;const pane=root.querySelector('[data-scs-workspace-content]')||root,card=[...root.querySelectorAll('[data-event-card-id]')].find(n=>n.dataset.eventCardId===saved.eventId);pane.scrollTop=saved.top;if(card&&saved.offset!=null)pane.scrollTop+=card.getBoundingClientRect().top-pane.getBoundingClientRect().top-saved.offset;};requestAnimationFrame(()=>{restore();requestAnimationFrame(restore);});}
document.addEventListener('click',event=>{const button=event.target.closest?.('[data-open-event-stage],[data-open-event],[data-ko-open-event],[data-destination-stage="event"]'),root=button?.closest('.scs-api-home-host');if(!root||button.disabled)return;const id=button.dataset.stageEventId||button.dataset.openEvent||button.dataset.koOpenEvent||button.closest('[data-event-card-id]')?.dataset.eventCardId;if(id)rememberTournamentPosition(root,id);},true);
// Tournament-level swipes reuse the existing password-protected navigation actions.
api.events.swipeViews=(()=>{
 const contexts=new Map();let start=null,activeContext=null;
 const owner=()=>String(typeof authGetUser==='function'?authGetUser()?.id||'':'')+'|'+String(typeof getMyClub==='function'?getMyClub()?.id||'':'');
 const aliases=p=>[p?._scsCloudTournamentId,p?._scsClientTournamentId,p?.id].filter(Boolean).map(String);
 const visible=root=>root?.isConnected&&!root.hidden&&getComputedStyle(root).display!=='none';
 const blocked=()=>!![...document.querySelectorAll('.scs-court-popup-overlay,.scs-tm-entry-modal,.scs-api-player-selector,[data-access-dialog],dialog[open]')].find(n=>n.getClientRects().length);
 const pane=root=>root.querySelector('[data-scs-workspace-content]')||root.querySelector('.scs-gt-sheet,.scs-tm-panel')||root;
 const engines=()=>({group:window.SCSGroupTournament,team:window.SCSTeamTournament,knockout:window.SCSTournament});
 function use(page){window.SCSGroupTournament=page.engines.group;window.SCSTeamTournament=page.engines.team;window.SCSTournament=page.engines.knockout;if(page.engines.team){api.team=page.engines.team;api.matchCenter.team=page.engines.team.pages?.matchCenter;}}
 const frame=()=>new Promise(r=>requestAnimationFrame(r));

 function accessMode(parent){const a=window.SCSTournamentEntry?.forParent?.(parent);return a?.role==='event'?'event:'+a.eventId:a?.role==='admin'?'admin:'+a.destination:'unscoped';}
 function context(parent,anyMode=false){return [...contexts.values()].find(c=>c.owner===owner()&&aliases(parent).some(id=>c.aliases.includes(id))&&(anyMode||c.mode===accessMode(parent)));}
 function stable(value){if(Array.isArray(value))return value.map(stable);if(!value||typeof value!=='object')return value;const out={};for(const k of Object.keys(value).sort())if(!['updated_at','updatedAt','activeEventId','_scsViewToken','_scsUpdatedAt','_scsServerUpdatedAt'].includes(k))out[k]=stable(value[k]);return out;}
 function eventState(c,event){let value;try{value=c.options.courtDashboard.loadEventState(event);}catch(_){}if(!value)try{value=JSON.parse(localStorage.getItem((event.format==='team'?'scs_team_event_':event.format==='knockout'?'scs_knockout_event_':'scs_group_event_')+event.id)||'null');}catch(_){}return value;}
 function stamp(c,key){const live=window.SCSLiveMatches?.values?.()||[],refs=c.aliases;let states=[];if(key==='organizer')states=[c.options?.courtDashboard?.parentState?.(),...c.events.flatMap(event=>{const values=[eventState(c,event)];for(const stage of [0,1])try{values.push(JSON.parse(localStorage.getItem('scs_group_knockout_'+event.id+'_'+stage)||'null'));}catch(_){}return values;})];else{const event=c.events.find(e=>e.id===key);if(event)try{states=[eventState(c,event)];for(const i of [0,1])states.push(JSON.parse(localStorage.getItem('scs_group_knockout_'+key+'_'+i)||'null'));}catch(_){}}
  const ids=states.map(s=>s?._scsCloudTournamentId).filter(Boolean);return JSON.stringify([stable(c.options?.courtDashboard?.parentState?.()||c.parent),stable(states),live.filter(m=>key==='organizer'?refs.includes(String(m.parent_key)):ids.includes(m.tournament_id)).map(m=>[m.id,m.revision,m.status,m.court]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))]);
 }
 function record(c,key,root){let page=c.pages.get(key);if(!page){page={key,roots:new Map(),engines:engines(),root};c.pages.set(key,page);}page.root=root;page.engines=engines();if(!page.roots.has(root))page.roots.set(root,{hidden:root.hidden,top:0,left:0});root._scsViewPage=page;root._scsSwipeContext=c;root._scsPageKey=key;return page;}
 function hide(c){const page=c.pages.get(c.current);if(!page)return;page.updateToken=(page.updateToken||0)+1;page.updating=false;page.endUpdate?.();page.endUpdate=null;page.courtState=window.SCSCourtCenter?.capturePage?.();page.engines=engines();for(const [root,view] of page.roots){if(!root.isConnected)continue;view.hidden=root.hidden;view.top=pane(root).scrollTop;view.left=pane(root).scrollLeft;if(!view.anchor){view.anchor=document.createComment('SCS kept view');root.before(view.anchor);}root._scsPageCached=true;root.hidden=true;window.SCSEventCourtPool?.pause?.(root);root.remove();}page.stamp??=stamp(c,page.key);}
 function attach(c,page){const parent=c.options?.courtDashboard?.parentState?.();if(parent)c.parent=parent;c.events=(c.parent.events||c.events).map(e=>({...e,id:String(e.id),format:e.format||c.options.courtDashboard?.format||'knockout'}));const scopedEntry=window.SCSTournamentEntry?.forParent?.(c.parent);if(scopedEntry?.role==='event')c.events=c.events.filter(e=>e.id===scopedEntry.eventId);use(page);page.engines[page.format]?.keepParent?.(c.parent);window.SCSCourtCenter?.restorePage?.(page.courtState,page.engines[page.root.id==='scsTournamentOverlay'?'knockout':page.root.id==='scsTeamTournament'?'team':'group']?.viewState?.());for(const [root,view] of page.roots){if(!root.isConnected){if(view.anchor?.isConnected)view.anchor.after(root);else document.body.append(root);}root._scsPageCached=false;root.hidden=view.hidden;api.tournamentTheme.attach(root,page.key==='organizer'?'organizer':'event');window.SCSEventCourtPool?.activate?.(root,c.parent);}page.root.hidden=false;c.current=page.key;}
 function finish(c){c.loading?.();c.loading=null;c.busy=false;c.pending=null;c.creating=false;c.passwordSeen=false;}
 async function show(c,key){const page=c.pages.get(key);if(!page||c.owner!==owner()||c.mode!==accessMode(c.parent))return false;
  const previous=c.current;if(c.current!==key)hide(c);attach(c,page);
  if(key==='organizer')window.SCSTournamentLocal?.editorHome?.(page.root,c.options);else{const state=page.engines[page.format]?.viewState?.();if(state)window.SCSEventEditor?.view?.(state,page.root);}
  window.SCSWorkspaceBounds?.commit();api.eventIdentity?.refreshHeader();for(const [root,view] of page.roots)if(root.isConnected&&!root.hidden){pane(root).scrollTop=view.top;pane(root).scrollLeft=view.left;}
  const token=page.updateToken=(page.updateToken||0)+1,current=()=>c.current===key&&page.updateToken===token&&c.owner===owner()&&c.mode===accessMode(c.parent);
  page.updating=true;c.busy=false;
  // Paint the retained page first. Reconcile changes after the browser has shown it.
  requestAnimationFrame(()=>setTimeout(async()=>{let end;try{if(!current())return;const changed=page.needsRefresh=page.stamp!==stamp(c,key);if(changed){end=api.loading?.indicator?.(key==='organizer'?'Updating organizer…':'Updating event…');page.endUpdate=end;await frame();if(!current())return;}
   if(key==='organizer'&&page.root.dataset.rev1HomeView!=='landing'&&await window.SCSEventEditor?.enterOverview?.(c.parent)===false){if(current())await show(c,previous);return;}
   if(key!=='organizer'){const state=page.engines[page.format]?.viewState?.();if(state&&window.SCSEventEditor?.resumePage&&await SCSEventEditor.resumePage(state)===false){if(current())await show(c,previous);return;}}
   if(!current()||!changed)return;
   for(const [root,view] of page.roots)if(root.isConnected&&!root.hidden){view.top=pane(root).scrollTop;view.left=pane(root).scrollLeft;await window.SCSEventCourtPool?.resume?.(root,c.parent);}if(!current())return;
  if(changed){if(key==='organizer')page.root._scsCourtDashboard?.refreshLocal?.();else{const live=window.SCSLiveMatches?.values?.()||[],event=c.events.find(e=>e.id===key);let state;try{state=event&&eventState(c,event);}catch(_){}const engine=page.engines[page.format];if(state){state=window.SCSEventCourtPool?.reconcile?.(state,c.parent,key)||state;engine?.receiveMaster?.({id:state._scsCloudTournamentId,format:page.format,state});}engine?.receiveLiveMatches?.(live);if(page.format==='knockout')engine?.renderLive?.();else if(page.format==='group'&&page.root.id==='scsTournamentOverlay'){const ko=page.engines.knockout,stage=page.root.dataset.swipeStage;try{const saved=JSON.parse(localStorage.getItem('scs_group_knockout_'+key+'_'+stage)||'null');if(saved)ko?.receiveMaster?.({id:saved._scsCloudTournamentId,format:'knockout',state:saved});}catch(_){}ko?.renderLive?.();}}}
   if(!current())return;window.SCSWorkspaceBounds?.commit();api.eventIdentity?.refreshHeader();for(const [root,view] of page.roots)if(root.isConnected&&!root.hidden){pane(root).scrollTop=view.top;pane(root).scrollLeft=view.left;}page.stamp=stamp(c,key);page.needsRefresh=false;
  }catch(error){if(current()){const status=page.root.querySelector('[data-event-editor-banner]');if(status){status.hidden=false;status.textContent='Could not update. Your changes are retained. Use Refresh to retry.';}console.warn('Kept page update:',error.message);}}finally{end?.();if(page.updateToken===token){page.updating=false;page.endUpdate=null;}}},0));return true;
 }

 function fresh(format){if(format==='group')window.SCSGroupTournament=window.SCSCreateGroupTournament();if(format==='team')window.SCSTeamTournament=window.SCSCreateTeamTournament();if(format==='knockout'||format==='group')window.SCSTournament=window.SCSCreateKnockoutTournament();}
 async function openNew(c,id,stage){if(c.creating||c.owner!==owner())return;c.creating=true;const previous=c.previous||c.current;const end=api.loading?.indicator?.('Opening event…')||(()=>{});try{
   const event=c.events.find(e=>e.id===String(id));if(!event)throw Error('This event is no longer available.');hide(c);
   const loaded=await window.SCSTournamentLocal?.ensureEvent?.(c.parent,event,{openSelected:true});const access=window.SCSTournamentEntry?.forParent?.(c.parent),setupMode=access?.role==='admin'&&access.destination==='overview',operations=access?.role==='event';if(c.mode!==accessMode(c.parent))return;if(setupMode)stage='assist';if(operations){stage='event-home';if(!api.events.eventManagerReady(loaded,event.format))throw Error('Event setup is not complete. Ask the Tournament Manager to finish and publish it.');}const localDraft=loaded&&window.SCSTournamentLocal?.isLocalDraft?.(loaded);if(!localDraft&&!setupMode){try{await window.SCSLiveMatches?.enabled?.().then(on=>on?SCSLiveMatches.refresh(true):null);}catch(error){console.warn('Live refresh deferred:',error.message);}}const setupOnly=loaded?._scsUnpublishedSetup===true&&event.format==='knockout';
   let state=setupOnly?loaded:loaded||eventState(c,event);if(!state)throw Error('This event is still downloading.');if(operations&&!api.events.eventManagerReady(state,event.format))throw Error('Event setup is not complete. Ask the Tournament Manager to finish and publish it.');if(!setupOnly&&!localDraft&&window.SCSLiveMatches?.overlay)state=SCSLiveMatches.overlay('tournaments',{id:state._scsCloudTournamentId,format:event.format||'group',state},SCSLiveMatches.values()).state;
   if(activeContext!==c||c.owner!==owner()||c.mode!==accessMode(c.parent))return;if(window.SCSEventEditor?.resumePage&&await SCSEventEditor.resumePage(state)===false){if(operations)throw Error('Event access was not confirmed. Reopen Run Event.');if(c.pages.has(previous))await show(c,previous);return;}if(c.mode!==accessMode(c.parent))return;
   fresh(event.format||'group');c.current=String(id);c.pending=String(id);
   const parent=c.options.courtDashboard.parentState?.()||c.parent;const back=()=>navigate(c,'organizer');
   const save=s=>{c.options.courtDashboard.storeEventState?.(event,s);};
   if(event.format==='team')window.SCSTeamTournament.openParentEvent(parent,event,state,stage==='match'?'match':undefined);
   else if(event.format==='knockout'){if(!document.getElementById('scsTournamentOverlay')){const node=document.createElement('div');node.id='scsTournamentOverlay';node.className='scs-tm-overlay';document.body.append(node);}SCSTournament.openParentEvent(parent,event,setupOnly?null:state,p=>Object.assign(c.parent,p),back,true);}
   else{SCSGroupTournament.setStageScope(stage==='assist'||String(stage).startsWith('chart:')?'group':stage||'group',event.id);SCSGroupTournament.openMixedEvent(parent,event,state,save,back,state.started?'flowchart':'main',true);if(stage==='event-home'&&access?.role==='event')SCSGroupTournament.showEventEntry();else if(stage==='event-home'&&!state.started&&!state.live&&state.status!=='completed'&&SCSGroupTournament.openAssistHome)SCSGroupTournament.openAssistHome();else if(stage==='event-home')SCSGroupTournament.showEventEntry();else if(String(stage).startsWith('chart:'))SCSGroupTournament.openKnockoutChart?.(Number(String(stage).slice(6)),()=>navigate(c,'organizer'));else if(stage==='assist')SCSGroupTournament.openAssistHome?.();else if(stage!=null&&stage!=='group')await SCSGroupTournament.openEventStage(stage,'draw');}
   const page=c.pages.get(String(id));if(!page)throw Error('Could not open this event.');page.format=event.format||'group';page.engines=engines();await frame();await frame();if(c.current===String(id)&&(!page.root?.isConnected||page.root.hidden||!page.root.firstElementChild))throw Error('Event setup did not render. Your event is saved; reopen it from Tournament Setup.');page.stamp=stamp(c,String(id));
  }catch(error){if(window.SCSTournamentEntry?.forParent?.(c.parent)?.role==='event'){alert(error.message||'Could not open event.');window.SCSTournamentEntry.exit();}else{const failed=c.pages.get(String(id));if(failed&&failed.key!==previous){for(const [node,view] of failed.roots){window.SCSEventCourtPool?.dispose?.(node);node.remove();view.anchor?.remove();}c.pages.delete(String(id));}if(c.pages.has(previous))await show(c,previous);alert(error.message||'Could not open event.');}}finally{end();finish(c);}
 }
 async function selectStage(c,key,stage){const page=c.pages.get(key);const access=window.SCSTournamentEntry?.forParent?.(c.parent);if(access?.role==='admin'&&access.destination==='overview')stage='assist';else if(access?.role==='event'&&(stage==='assist'||String(stage).startsWith('chart:')))stage='event-home';if(stage==='event-home'&&page?.format==='group'){for(const [root] of page.roots)root.hidden=true;const group=page.engines.group,host=group.viewRoot();if(host)host.hidden=false;group.showEventEntry();return;}if(String(stage).startsWith('chart:')&&page?.format==='group'){const group=page.engines.group;for(const [root] of page.roots)root.hidden=true;const host=group.viewRoot();if(host)host.hidden=false;group.openKnockoutChart?.(Number(String(stage).slice(6)),()=>navigate(c,'organizer'));return;}if(stage==='assist'&&page?.format==='group'){const group=page.engines.group;for(const [root] of page.roots)root.hidden=true;const host=group.viewRoot();if(host)host.hidden=false;group.openAssistHome?.();return;}if(stage==null||page?.format!=='group'||String(page.root.dataset.swipeStage||'group')===String(stage))return;for(const [root] of page.roots)root.hidden=true;const group=page.engines.group.viewRoot();if(group)group.hidden=false;await page.engines.group.openEventStage(String(stage),'draw');}
 async function navigate(c,key,stage){const access=window.SCSTournamentEntry?.forParent?.(c.parent);if(access?.role==='admin'&&access.destination==='landing'&&key!=='organizer')return;if(access?.role==='event'){if(key==='organizer'){SCSTournamentEntry.exit();return;}if(String(key)!==access.eventId)return;}if(c.busy||c.owner!==owner()||c.mode!==accessMode(c.parent))return;c.busy=true;c.previous=c.current;c.pending=key;
  if(c.pages.has(key)){try{if(await show(c,key))await selectStage(c,key,stage);}finally{finish(c);}return;}
  // Explicit Event Manager entry already passed the picker. Recheck the
  // scoped state in openNew instead of clicking a hidden organizer control.
  if(c.current==='organizer'&&((access?.role==='event'&&access.eventId===String(key))||(access?.role==='admin'&&access.destination==='overview'))){
   c.pending=String(key);await openNew(c,String(key),stage);return;
  }
  // First visit uses the existing password-protected event entry. Later visits reuse it.
  if(c.current!=='organizer'){hide(c);const home=c.pages.get('organizer');await attach(c,home);window.SCSTournamentLocal?.editorHome?.(home.root,c.options);}
  const button=[...c.home.querySelectorAll('[data-open-event],[data-ko-open-event]')].find(n=>String(n.dataset.openEvent||n.dataset.koOpenEvent)===String(key));if(!button){finish(c);return;}button.click();
 }
 function bind(c,root){root._scsKeptPageBound=true;}
 document.addEventListener('click',e=>{const root=e.target.closest?.('#scsGroupTournament,#scsTeamTournament,#scsTournamentOverlay'),c=root?._scsSwipeContext;if(!c||c.owner!==owner()||c.mode!==accessMode(c.parent))return;const node=e.target.closest('[data-open-event],[data-ko-open-event],[data-open-event-stage],[data-event-return-home]');if(!node||!root.contains(node)||node.disabled)return;
  if(node.hasAttribute('data-event-return-home')&&c.current!=='organizer'){e.preventDefault();e.stopImmediatePropagation();navigate(c,'organizer');return;}
  if(root._scsPageKey!=='organizer')return;const access=window.SCSTournamentEntry?.forParent?.(c.parent);if(access?.role==='admin'&&access.destination==='landing'){e.preventDefault();e.stopImmediatePropagation();return;}const id=String(node.dataset.stageEventId||node.dataset.openEvent||node.dataset.koOpenEvent||'');if(!id)return;e.preventDefault();e.stopImmediatePropagation();const stage=access?.role==='admin'&&access.destination==='overview'?'assist':node.hasAttribute('data-open-knockout-chart')?'chart:'+node.dataset.openKnockoutChart:node.hasAttribute('data-open-assist')?'assist':node.dataset.openEventStage??directStageRequests.get(id);directStageRequests.delete(id);
  if(c.pages.has(id)){if(c.busy)(async()=>{try{if(await show(c,id))await selectStage(c,id,stage);}finally{finish(c);}})();else navigate(c,id,stage);return;}
  if(!c.busy){c.busy=true;c.previous=c.current;c.pending=id;}openNew(c,id,stage);
 },true);
 function home(root,parent,options){api.tournamentTheme.register(parent,parent?.events||options.events||[]);let c=context(parent);if(!c){c={owner:owner(),mode:accessMode(parent),aliases:aliases(parent),pages:new Map(),busy:false,current:'organizer'};contexts.set(c.owner+'|'+(c.aliases[0]||options.title)+'|'+c.mode,c);}for(const [key,old] of contexts)if(old!==c){for(const page of old.pages.values()){for(const [node,view] of page.roots){if(node!==root&&node._scsPageCached){node._scsPageCached=false;node._scsCourtDashboard?.dispose?.();node._scsViewerObserver?.disconnect();window.SCSEventCourtPool?.dispose?.(node);node.remove();}view.anchor?.remove();}for(const engine of new Set(Object.values(page.engines))){if(!Object.values(engines()).includes(engine))engine?.disposePage?.();}}old.pages.clear();contexts.delete(key);}c.parent=parent;c.options=options;c.aliases=[...new Set([...c.aliases,...aliases(parent)])];c.events=(parent?.events||options.events||[]).map(e=>({...e,id:String(e.id),format:e.format||options.courtDashboard?.format||'knockout'}));const entryAccess=window.SCSTournamentEntry?.forParent?.(parent);if(entryAccess?.role==='event')c.events=c.events.filter(e=>e.id===entryAccess.eventId);c.home=root;root.dataset.swipeView='organizer';api.tournamentTheme.attach(root,'organizer');record(c,'organizer',root).format=options.courtDashboard?.format||'knockout';bind(c,root);c.current='organizer';activeContext=c;queueMicrotask(()=>{const page=c.pages.get('organizer');if(page&&root.isConnected)page.stamp=stamp(c,'organizer');});}
 function event(root,parent,id,stage){root.dataset.swipeView='event';root.dataset.swipeStage=stage==null?'group':String(stage);api.tournamentTheme.attach(root,'event');const c=context(parent);if(!c)return;const page=record(c,String(id),root);page.format=page.format||((root.id==='scsGroupTournament')?'group':root.id==='scsTeamTournament'?'team':'knockout');bind(c,root);c.current=String(id);activeContext=c;}
 function ignored(target,root){if(!target)return true;const control=target.closest('button,a,input,select,textarea,[contenteditable="true"],nav,canvas');if(control&&!control.matches('[data-rev1-open],[data-open-event],[data-ko-open-event],[data-open-event-stage]'))return true;if(target.closest('.scs-gt-matrix-scroll,.scs-team-matrix-scroll,.scs-bracket-scroll,[data-no-page-swipe]'))return true;for(let n=target;n&&n!==root;n=n.parentElement){const css=getComputedStyle(n);if(n.scrollWidth>n.clientWidth+4&&/auto|scroll/.test(css.overflowX))return true;}return false;}
 document.addEventListener('touchstart',e=>{start=null;if(e.touches.length!==1||blocked())return;const t=e.touches[0];if(t.clientX<24||t.clientX>innerWidth-24)return;const root=e.target.closest('#scsGroupTournament,#scsTeamTournament,#scsTournamentOverlay');if(!visible(root)||!root._scsSwipeContext||ignored(e.target,root))return;start={root,id:t.identifier,x:t.clientX,y:t.clientY,time:Date.now()};},{passive:true});
 document.addEventListener('touchend',e=>{const s=start;start=null;const t=[...e.changedTouches].find(t=>t.identifier===s?.id);if(!s||!t||e.touches.length||!visible(s.root))return;const dx=t.clientX-s.x,dy=t.clientY-s.y;if(Date.now()-s.time>1200||dx>-60||Math.abs(dx)<Math.abs(dy)*1.6)return;const c=s.root._scsSwipeContext;if(!c||c.busy||blocked()||!c.events.length)return;if(e.cancelable)e.preventDefault();const index=c.current==='organizer'?0:c.events.findIndex(v=>v.id===c.current)+1,next=(index+1)%(c.events.length+1);navigate(c,next?c.events[next-1].id:'organizer');},{passive:false});
 document.addEventListener('touchcancel',()=>{start=null;},{passive:true});
 new MutationObserver(()=>{const c=activeContext;if(!c?.busy||c.creating)return;if(document.querySelector('[data-access-dialog]'))c.passwordSeen=true;if(c.passwordSeen&&!blocked()&&!document.querySelector('[data-navigation-loading]')){const key=c.previous;finish(c);if(key&&key!==c.current&&c.pages.has(key))show(c,key);}}).observe(document.body,{childList:true});
 return {async changeFormat(parent,id,state){const c=context(parent);if(!c)return false;const key=String(id),page=c.pages.get(key),event=parent.events.find(e=>String(e.id)===key);if(!event||!state)throw Error('The updated event is unavailable.');
 const back=()=>navigate(c,'organizer'),save=s=>c.options.courtDashboard.storeEventState?.(event,s);c.parent=parent;const cached=c.events.find(e=>e.id===key);if(cached)Object.assign(cached,event);const organizerParent=c.options.courtDashboard.parentState?.();if(organizerParent&&organizerParent!==parent)Object.assign(organizerParent,parent);
 if(c.current===key)hide(c);if(page){for(const [node,view] of page.roots){window.SCSEventCourtPool?.dispose?.(node);node.remove();view.anchor?.remove();}c.pages.delete(key);}
 finish(c);c.current=key;c.pending=key;fresh(event.format);
 if(event.format==='knockout')SCSTournament.openParentEvent(parent,event,state,p=>Object.assign(parent,p),back,true);
 else{SCSGroupTournament.setStageScope('group',event.id);SCSGroupTournament.openMixedEvent(parent,event,state,save,back,'main',true);SCSGroupTournament.openAssistHome();}
 const updated=c.pages.get(key);if(updated){updated.format=event.format;updated.engines=engines();updated.stamp=stamp(c,key);}
 finish(c);window.SCSWorkspaceBounds?.commit();api.eventIdentity?.refreshHeader();return true;},prepareEntry(parent){const c=context(parent)||context(parent,true),page=c?.pages.get('organizer');if(!c||!page)return false;hide(c);attach(c,page);page.root.hidden=true;finish(c);return true;},openFromHome(root,id){requestAnimationFrame(()=>{const c=root?._scsSwipeContext;if(!c)return;const access=window.SCSTournamentEntry?.forParent?.(c.parent);navigate(c,String(id),access?.role==='admin'&&access.destination==='overview'?'assist':'event-home');});},home,event,failed(root){const c=root?._scsSwipeContext;if(c)finish(c);}};
})();

api.events.refreshCurrentPage=async function(){
 const roots=[...document.querySelectorAll('#scsGroupTournament,#scsTeamTournament,#scsTournamentOverlay')].filter(n=>!n.hidden&&getComputedStyle(n).display!=='none');
 const root=roots.find(n=>n.dataset.swipeView==='event')||roots.find(n=>n.classList.contains('scs-api-home-host'))||roots[0];
 if(!root)throw Error('Open a tournament or event to refresh.');
 if(root.classList.contains('scs-api-home-host')&&root._scsCourtDashboard?.refreshPage){const parent=root._scsSwipeContext?.parent;await window.SCSTournamentLocal?.pullShared?.({id:parent?._scsCloudTournamentId||null});await root._scsCourtDashboard.refreshPage();if(root.dataset.rev1HomeView==='landing')root._scsCourtDashboard.rebuildHome?.();return 'Tournament refreshed.';}
 if(!window.SCSLiveMatches||!await SCSLiveMatches.enabled())throw Error('Refresh is unavailable. Please retry.');
 const rows=await SCSLiveMatches.refresh(true);if(!Array.isArray(rows))throw Error('Refresh was not confirmed. Please retry.');
 if(root.isConnected&&!root.hidden)await window.SCSEventCourtPool?.refresh?.(root);
 window.SCSTournament?.renderLive?.();return 'Event refreshed.';
};
api.events.mountHome=function(root,options={}){
 if(!root)throw Error('Tournament Home host is required');if(root.classList.contains('scs-api-home-host')){api.events.captureViewport(root);root._scsViewportRestorePending=true;}root._scsCourtDashboard?.dispose();
 root.classList.add('scs-api-home-host');root.dataset.managerCards='true';const parent=options.courtDashboard?.parentState?.(),entryAccess=window.SCSTournamentEntry?.forParent?.(parent);if(entryAccess?.role==='event')options={...options,events:(options.events||[]).filter(e=>String(e.id)===entryAccess.eventId)};root._scsReturnParent=parent?._scsCloudTournamentId||parent?._scsClientTournamentId||parent?.id||options.courtDashboard?.id||options.title;
 api.eventIdentity?.clear(root);root.innerHTML=api.events.homePage(options);api.events.swipeViews.home(root,parent,options);
 const homeRevision=root._scsHomeRevision=(root._scsHomeRevision||0)+1;queueMicrotask(()=>{if(root._scsHomeRevision!==homeRevision||!root.isConnected||!root.classList.contains('scs-api-home-host'))return;api.events.styleCards(root,options);window.SCSTournamentCourts?.mount(root,options);api.events.bindDestinations(root,options);window.SCSTournamentLocal?.editorHome?.(root,options);window.SCSWorkspaceBounds?.commit();api.events.restoreViewport(root);restoreTournamentPosition(root);if(entryAccess?.role==='event'){root.hidden=true;if(!entryAccess.opened){entryAccess.opened=true;api.events.swipeViews.openFromHome(root,entryAccess.eventId);}}});
 return root;
};
// Only a page's own uncached read may show a loader. Cached navigation stays immediate.
(function(){
 const requests=new WeakMap();
 function begin(root){if(!root)return ()=>{};let state=requests.get(root);if(!state){state={count:0,timer:null};requests.set(root,state);}state.count++;
  if(!state.timer)state.timer=setTimeout(()=>{state.timer=null;if(state.count&&root.isConnected&&!root.hidden){root.classList.add('scs-page-loading');root.setAttribute('aria-busy','true');}},120);
  let done=false;return ()=>{if(done)return;done=true;state.count--;if(!state.count){clearTimeout(state.timer);state.timer=null;root.classList.remove('scs-page-loading');root.removeAttribute('aria-busy');}};
 }
 const notices=new Map();let noticeId=0,noticeNode=null;
 function indicator(label='Loading…'){const id=++noticeId;notices.set(id,label);function draw(){if(!notices.size){noticeNode?.remove();noticeNode=null;return;}if(!noticeNode){noticeNode=document.createElement('div');noticeNode.dataset.navigationLoading='';noticeNode.className='scs-navigation-loading';noticeNode.setAttribute('role','status');noticeNode.setAttribute('aria-live','polite');noticeNode.innerHTML='<span class="scs-navigation-spinner" aria-hidden="true"></span><span></span>';document.body.append(noticeNode);}noticeNode.lastElementChild.textContent=[...notices.values()].at(-1);}draw();let ended=false;return ()=>{if(ended)return;ended=true;notices.delete(id);draw();};}
 api.loading={begin,indicator,async run(root,read){const end=begin(root);try{return await read();}finally{end();}},preserve(root,render){return api.events.preserveViewport(root,render);}};
})();
// Feedback changes paint only; navigation and touch scrolling remain untouched.
(function(){const scope='#scsTournamentPersistentHeader,#scsTournamentManager,#scsTournamentContinue,#scsGroupTournament,#scsTeamTournament,#scsTournamentOverlay',pick=target=>{const node=target.closest?.('button,a,summary,[role="button"]');return node&&node.closest(scope)&&!node.disabled&&node.getAttribute('aria-disabled')!=='true'?node:null;};let active=null,release=null,startX=0,startY=0;function clear(){clearTimeout(release);active?.classList.remove('scs-press-feedback');active=null;}function press(node){clear();active=node;active.classList.add('scs-press-feedback');}document.addEventListener('pointerdown',e=>{const node=pick(e.target);if(node){startX=e.clientX;startY=e.clientY;press(node);}},true);document.addEventListener('pointermove',e=>{if(active&&Math.max(Math.abs(e.clientX-startX),Math.abs(e.clientY-startY))>8)clear();},true);document.addEventListener('pointerup',()=>{if(active)release=setTimeout(clear,120);},true);document.addEventListener('pointercancel',clear,true);document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&!e.repeat){const node=pick(e.target);if(node)press(node);}},true);document.addEventListener('keyup',e=>{if(e.key==='Enter'||e.key===' ')release=setTimeout(clear,120);},true);document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});})();
api.eventIdentity=(()=>{
 const properties=['--scs-event-bg','--scs-event-accent','--scs-event-hue'];
 function palette(id,parent,stage){return api.tournamentTheme.palette('event',api.tournamentTheme.eventKey(parent,id));}
 function paint(card,event,parent,stage){card.dataset.scsEventThemeKey=api.tournamentTheme.eventKey(parent,event.id);api.tournamentTheme.attach(card,'event');const color=palette(event.id,parent,stage);card.style.removeProperty('border-color');card.style.setProperty('background','var(--scs-ui-surface, #112e4b)','important');card.style.setProperty('--scs-event-bg',color.bg);card.style.setProperty('--scs-event-accent',color.accent);card.dataset.eventColor=String(event.id);const anchor=card.querySelector('.scs-event-card-top>span')||card.querySelector('strong')||card;if(!anchor.querySelector('.scs-event-colour-badge')){const badge=document.createElement('span');badge.className='scs-event-colour-badge';badge.setAttribute('aria-hidden','true');anchor.prepend(badge);}}

 function label(state,parent){const id=state?._scsGroupEventId||state?._scsKoEventId||state?._scsClientTournamentId,base=parent?.events?.find(e=>String(e.id)===String(id))?.title||String(state?.title||'Event').replace(/\s*[—–-]\s*(?:Top|Bottom)\s+Knockout$/i,'');return base+(state?._scsGroupKnockoutStage!=null?' · KO '+(Number(state._scsGroupKnockoutStage)+1):'');}
 function apply(root,parent,id,name,stage){if(!root)return;root.dataset.scsEventThemeKey=api.tournamentTheme.eventKey(parent||root._scsSwipeContext?.parent,id);api.events.swipeViews?.event(root,parent,id,stage);const color=api.tournamentTheme.palette('event',root.dataset.scsEventThemeKey);root.dataset.eventIdentity=String(id);root.dataset.eventName=name;for(const property of properties){if(!property.startsWith('--scs-event-')){if(root.style.getPropertyValue(property))root.style.removeProperty(property);continue;}const value=property==='--scs-event-hue'?color.hue:property.includes('accent')?color.accent:color.bg;if(root.style.getPropertyValue(property)!==value)root.style.setProperty(property,value);}refreshHeader();}
 function clear(root){if(!root)return;delete root.dataset.eventIdentity;delete root.dataset.eventName;delete root.dataset.scsEventThemeKey;for(const property of properties)root.style.removeProperty(property);refreshHeader();}
 function entryBackAvailable(root){
  if(!root||root.dataset.assistOnly==='true')return false;
  const entry=window.SCSTournamentEntry;
  const parent=root._scsSwipeContext?.parent;
  return !!(entry?.exit&&parent&&entry.forParent?.(parent));
 }
 function updateHeaderNavigation(header,active){
  if(!header)return;
  const preview=active?.querySelector('.scs-tournament-home-tabs:not([hidden])');
  const home=active?.querySelector('.scs-rev1-landing:not([hidden])');
  const manager=document.getElementById('scsTournamentManager');
  // Both tournament list pages use the existing shared navigation drawer.
  const listVisible=['scsTournamentContinue','scsTournamentLive'].some(id=>{
   const list=document.getElementById(id);
   return !!list&&!list.hidden&&getComputedStyle(list).display!=='none';
  });
  const isEvent=!!active?.dataset.eventIdentity;
  const isHome=!!home||(!active&&(listVisible||manager&&!manager.hidden&&getComputedStyle(manager).display!=='none'));
  const menu=header.querySelector('[aria-controls="scsTournamentSideMenu"]');
  const returnToEntry=entryBackAvailable(active);
  const hideMenu=returnToEntry||isEvent||!isHome;if(menu&&menu.hidden!==hideMenu)menu.hidden=hideMenu;
  let back=header.querySelector('[data-tournament-home-back]');
  if(!back){back=document.createElement('button');back.type='button';back.dataset.tournamentHomeBack='';back.textContent='‹';back.setAttribute('aria-label','Back to Tournament');back.onclick=()=>{for(const id of ['scsGroupTournament','scsTeamTournament','scsTournamentOverlay']){const root=document.getElementById(id);if(root&&!root.hidden&&getComputedStyle(root).display!=='none'){if(root.dataset.assistOnly==='true'){if(root.id==='scsGroupTournament')window.SCSGroupTournament?.assistHome?.();else if(root.id==='scsTournamentOverlay')window.SCSTournament?.assistBack?.();else if(root.id==='scsTeamTournament')window.SCSTeamTournament?.close?.();return;}if(entryBackAvailable(root)){window.SCSTournamentEntry.exit();return;}const action=root.querySelector('[data-event-return-home]')||root.querySelector('.scs-rev1-back');if(action){if(eventReturnLocation)eventReturnLocation.pending=true;const end=api.loading?.indicator?.('Loading organizer…')||(()=>{});try{action.click();}finally{requestAnimationFrame(()=>requestAnimationFrame(end));}break;}}}};header.insertBefore(back,header.querySelector('strong'));}
  const hideBack=!(returnToEntry||isEvent||preview);if(back.hidden!==hideBack)back.hidden=hideBack;
 }
 function managerTitle(root){
  if(!root||root.dataset.assistOnly==='true'||root.classList.contains('scs-api-home-host'))return '';
  return root.dataset.eventIdentity||root.dataset.eventManagerPage==='true'?'Run Event':'';
 }
 function refreshHeader(){let active=null;for(const id of ['scsGroupTournament','scsTeamTournament','scsTournamentOverlay']){const root=document.getElementById(id);if(root&&!root.hidden&&getComputedStyle(root).display!=='none')active=root;}for(const id of ['scsTournamentManager','scsTournamentTypePicker']){const page=document.getElementById(id);if(page&&!page.hidden)api.tournamentTheme.attach(page,'organizer');}const header=document.getElementById('scsTournamentPersistentHeader'),title=document.getElementById('scsTournamentDynamicTitle');updateHeaderNavigation(header,active);const assisting=active?.dataset.assistOnly==='true';if(header){header.dataset.eventManagerPage=String(active?.dataset.eventManagerPage==='true'&&!assisting);const mode=String(assisting);if(header.dataset.assistMode!==mode)header.dataset.assistMode=mode;const back=header.querySelector('[data-tournament-home-back]');if(back&&assisting){back.hidden=false;back.setAttribute('aria-label','Back to Assist');}else if(back)back.setAttribute('aria-label',entryBackAvailable(active)?'Back to tournament selection':'Back to Tournament');}if(header){if(active?.dataset.scsEventThemeKey)header.dataset.scsEventThemeKey=active.dataset.scsEventThemeKey;else delete header.dataset.scsEventThemeKey;api.tournamentTheme.attach(header,active?.dataset.eventIdentity?'event':active?'organizer':'default');}if(active?.dataset.eventName||managerTitle(active)){const caption=assisting?'Assist':managerTitle(active)||active.dataset.eventName;if(title&&title.textContent!==caption)title.textContent=caption;if(header){header.dataset.eventIdentity=active.dataset.eventIdentity;const bg=active.style.getPropertyValue('--scs-event-bg');if(header.style.getPropertyValue('--scs-event-bg')!==bg)header.style.setProperty('--scs-event-bg',bg);}}else if(header){delete header.dataset.eventIdentity;header.style.removeProperty('--scs-event-bg');if(assisting&&title&&title.textContent!=='Assist')title.textContent='Assist';}if(assisting&&title&&title.textContent!=='Assist')title.textContent='Assist';}
 return {palette,paint,label,apply,clear,refreshHeader,managerTitle};
})();
api.events.groupComplete=function(id,state){
 if(!state?.started||!state.matches?.length||!state.matches.every(m=>m.status==='approved'))return false;
 for(let i=0;i<Math.max(1,Math.min(2,Number(state.config?.knockouts)||1));i++){
  let ko;try{ko=JSON.parse(localStorage.getItem('scs_group_knockout_'+id+'_'+i)||'null')}catch(_){return false}
  const final=ko?.matches?.find(m=>m.final&&!m.third);
  if(!ko||!final||!ko.results?.[final.id]?.winner)return false;
 }
 return true;
};
const directStageRequests=new Map();
api.events.styleCards=function(root,options={}){
 root._scsDestinationSelection=null;
 if(!root._scsStageCardClick){root._scsStageCardClick=true;root.addEventListener('click',event=>{const stage=event.target.closest('[data-open-event-stage]');if(!stage)return;if(root._scsDestinationSelection&&!root._scsDestinationSelection.beforeOpen(stage)){event.preventDefault();event.stopImmediatePropagation();return;}event.preventDefault();event.stopImmediatePropagation();const id=stage.dataset.stageEventId;const opener=[...root.querySelectorAll('[data-ko-open-event],[data-open-event]')].find(button=>String(button.dataset.koOpenEvent||button.dataset.openEvent)===id);if(!opener)return;directStageRequests.set(id,stage.hasAttribute('data-open-knockout-chart')?'chart:'+stage.dataset.openKnockoutChart:stage.dataset.openEventStage);opener.click();},true);}

 const eventState=event=>{try{return options.courtDashboard?.loadEventState?.(event)||JSON.parse(localStorage.getItem('scs_group_event_'+event.id)||'null')}catch(_){return null}};
 const eventStatus=(event,fallback)=>{const state=eventState(event);return event.format==='group'||state?.assignments?(api.events.groupComplete(event.id,state)?'Completed':state?.started?'In progress':'Not started'):fallback};
 const stageSummary=(card,event)=>{
  const state=eventState(event);if(!state?.assignments)return;
  card.classList.add('scs-event-flow-card');
  const header=card.querySelector('.scs-event-card-top'),name=card.querySelector('h3');
  if(header&&name)header.insertBefore(name,header.querySelector('.scs-event-card-status'));
  const matches=state.matches||[],complete=matches.filter(m=>m.status==='approved').length,groupDone=matches.length>0&&complete===matches.length,count=Math.max(0,Math.min(2,Number(state.config?.knockouts)||0)),teams=Object.values(state.assignments||{}).filter(p=>Array.isArray(p)&&p.length===(state.playersPerEntry===1?1:2)&&p.every(Boolean)).length||Number(event.teams)||0;
  const knockout=Array.from({length:count},(_,i)=>{try{return JSON.parse(localStorage.getItem('scs_group_knockout_'+event.id+'_'+i)||'null')}catch(_){return null}});
  const finished=st=>(st?.matches||[]).filter(m=>st.results?.[m.id]?.winner);
  const overallDone=complete+knockout.reduce((n,st)=>n+finished(st).length,0),overallTotal=matches.length+knockout.reduce((n,st)=>n+(st?.matches||[]).length,0);
  const meta=card.querySelector('.scs-event-card-meta');if(meta){meta.className='scs-event-flow-stats';meta.innerHTML='<span><b>'+teams+'</b><small>Teams</small></span><span><b>'+overallDone+' / '+overallTotal+'</b><small>Matches approved</small></span>';}
  const stats=(n,done,total,label)=>'<span class="scs-event-stage-stats">'+(n?'<span>'+n+' teams</span>':'')+'<span>'+done+' / '+total+' '+label+'</span></span>';
  const winnerText=value=>Array.isArray(value)?value.join(' / '):typeof value==='string'&&!['L','R','top','bottom'].includes(value)?value:'';
  const node=(stage,label,status,kind,details,winner)=>'<button type="button" class="scs-event-flow-stage is-'+kind+'" data-open-event-stage="'+esc(stage)+'" data-stage-event-id="'+esc(event.id)+'" aria-label="Open '+esc(event.title||'Event')+' '+esc(label)+'"><span class="scs-event-stage-copy"><strong>'+esc(label)+'</strong><small class="scs-event-stage-status">'+esc(status)+'</small>'+details+(winner?'<small class="scs-event-stage-winner">Winner: '+esc(winner)+'</small>':'')+'</span><span class="scs-event-flow-open">Open ›</span></button>';
  if(!state.started){
   if(meta)meta.innerHTML='<span><b>'+teams+'</b><small>Teams</small></span><span><b>Setup</b><small>Not live yet</small></span>';
   const setup=document.createElement('div');setup.className='scs-event-stage-tree is-group-only';setup.dataset.eventSetupAssist='';setup.innerHTML='<h4 class="scs-event-stages-title">Event setup</h4>'+node('group','Setup Assist',state.created?'Setup complete · Review or start event':'Complete setup to go live','progress','','');setup.querySelector('[data-open-event-stage]')?.setAttribute('data-open-assist','');
   (meta||name||header).after(setup);return;
  }
  const branches=knockout.map((saved,i)=>{const final=saved?.matches?.find(m=>m.final&&!m.third),result=final&&saved.results?.[final.id],done=!!result?.winner,started=!!saved?.live||finished(saved).length>0,generated=!!saved?.matches?.length,entries=(saved?.entries||saved?.teams||[]),qualified=Array.isArray(entries)?entries.filter(Boolean).length:0;const details=generated?stats(qualified||null,finished(saved).length,saved.matches.length,'KO matches'):'';return node(String(i),count===1?'Knockout':'Knockout '+(i+1),done?'Completed':started?'In progress':groupDone?'Not started':'Awaiting group results',done?'complete':started?'progress':'waiting',details,done?winnerText(result.winner):'');}).join('');
  const tree=document.createElement('div');tree.className='scs-event-stage-tree'+(!count?' is-group-only':'');tree.innerHTML='<h4 class="scs-event-stages-title">Stages</h4>'+node('group','Group stage',groupDone?'Completed':state.started?'In progress':'Not started',groupDone?'complete':state.started?'progress':'waiting',stats(teams,complete,matches.length,'group matches'),'')+(count?'<div class="scs-event-ko-branches">'+branches+'</div>':'');
  knockout.forEach((saved,i)=>{const button=tree.querySelector('[data-open-event-stage="'+i+'"]');if(button&&!saved?.live&&!saved?.started&&!Object.values(saved?.results||{}).some(result=>result?.winner)){button.dataset.openKnockoutChart=String(i);button.disabled=false;button.removeAttribute('aria-disabled');const status=button.querySelector('.scs-event-stage-status');if(status)status.textContent=groupDone?'View / Edit Knockout Chart':'View / Edit Knockout Chart · Awaiting group results';}});
  (meta||name||header).after(tree);
 };
 const markActive=(card,event)=>{if(String(event.id)!==String(options.activeEventId))return;card.classList.add('is-active');card.setAttribute('aria-label','Active event: '+(event.title||'Event'));const marker=document.createElement('span');marker.className='scs-active-event-marker';marker.textContent='✓ Active event';card.querySelector('h3')?.appendChild(marker);};
 const header=(status,format)=>'<div class="scs-event-card-top"><span>▦ '+esc(format==='group'?'Group Stage + Knockout':format==='knockout'?'Knockout':'Event')+'</span><span class="scs-event-card-status '+(status==='Completed'?'is-completed':'')+'">'+esc(status)+'</span></div>';
 root.querySelectorAll('.scs-ko-home-event').forEach(card=>{
  if(card.classList.contains('scs-event-card'))return;
  const summary=card.querySelector('.scs-ko-home-event-summary'),name=summary?.querySelector('strong')?.textContent||'Event',meta=summary?.querySelector('small')?.textContent||'',event=options.events?.find(e=>String(e.id)===String(card.querySelector('[data-ko-open-event]')?.dataset.koOpenEvent))||{},status=eventStatus(event,card.querySelector('.scs-ko-home-status')?.textContent||'Live');
  card.classList.add('scs-event-card');summary?.remove();
  card.insertAdjacentHTML('afterbegin',header(status,card.dataset.cardFormat)+'<h3>'+esc(name)+'</h3><p class="scs-event-card-meta">'+esc(meta)+'</p>');
  api.eventIdentity.paint(card,event,options.courtDashboard?.parentState?.()||{events:options.events});markActive(card,event);stageSummary(card,event);
  const actions=card.querySelector('.scs-ko-home-card-actions'),open=actions?.querySelector('.scs-ko-event-open'),del=actions?.querySelector('.scs-ko-delete-event');
  if(open){if(card.classList.contains('scs-event-flow-card'))open.style.setProperty('display','none','important');open.classList.add('scs-event-card-open');open.innerHTML=(status==='Completed'?'View results':'Open event')+'<span aria-hidden="true">➜</span>'}
  if(del&&!options.viewOnly){const menu=document.createElement('details');menu.className='scs-event-card-menu';menu.innerHTML='<summary aria-label="Actions for '+esc(name)+'">⋯</summary><div class="scs-event-card-menu-panel"></div>';menu.querySelector('div').appendChild(del);card.querySelector('.scs-event-card-top').appendChild(menu);menu.addEventListener('keydown',e=>{if(e.key==='Escape'){menu.open=false;menu.querySelector('summary').focus()}})}else del?.remove();
 });
 root.querySelectorAll('button[data-open-event]').forEach(button=>{
  if(button.closest('.scs-event-flow-card'))return;
  const event=options.events?.find(e=>String(e.id)===button.dataset.openEvent)||{},state=eventState(event),meta=button.querySelector('small')?.textContent||'',status=eventStatus(event,event.status==='completed'||(Number(event.matches)>0&&Number(event.completed)>=Number(event.matches))?'Completed':'Live');
  if(state?.assignments){const card=document.createElement('article');card.className='scs-event-card';button.before(card);card.innerHTML=header(status,event.format)+'<h3>'+esc(event.title||'Event')+'</h3><p class="scs-event-card-meta">'+esc(meta)+'</p>';card.append(button);button.style.setProperty('display','none','important');api.eventIdentity.paint(card,event,options.courtDashboard?.parentState?.()||{events:options.events});markActive(card,event);stageSummary(card,event);}
  else{button.classList.add('scs-event-card','scs-event-card-button');button.innerHTML=header(status,event.format)+'<h3>'+esc(event.title||'Event')+'</h3><p class="scs-event-card-meta">'+esc(meta)+'</p><span class="scs-event-card-open">'+(status==='Completed'?'View results':'Open event')+'<span aria-hidden="true">➜</span></span>';api.eventIdentity.paint(button,event,options.courtDashboard?.parentState?.()||{events:options.events});markActive(button,event);}
 });
 const parent=options.courtDashboard?.parentState?.()||{},parentId=parent._scsClientTournamentId||parent.id||parent._scsCloudTournamentId||options.courtDashboard?.id;
 let preferenceKey=null;try{const account=typeof authGetUser==='function'?authGetUser()?.id:'',club=typeof getMyClub==='function'?getMyClub()?.id:'';if(parentId&&account&&club)preferenceKey='scs_event_card_selection_v1|'+account+'|'+club+'|'+parentId;}catch(_){}
 let savedSelection;try{savedSelection=preferenceKey&&localStorage.getItem(preferenceKey)}catch(_){}
 const cards=[...root.querySelectorAll('.scs-event-card')].map(original=>{
  let card=original;
  if(card.tagName==='BUTTON'){
   const article=document.createElement('article');article.className=card.className;article.classList.remove('scs-event-card-button');
   card.before(article);while(card.firstChild)article.append(card.firstChild);card.className='scs-event-card-open';card.textContent='Open event ›';article.querySelector('.scs-event-card-open')?.remove();article.append(card);card=article;
  }
  const opener=card.querySelector('[data-ko-open-event],[data-open-event]'),id=String(opener?.dataset.koOpenEvent||opener?.dataset.openEvent||'');
  const event=options.events?.find(e=>String(e.id)===id);if(!event)return null;
  const savedEvent=eventState(event);if(!card.classList.contains('scs-event-flow-card')&&savedEvent&&!savedEvent.live&&!savedEvent.started&&event.status!=='completed'&&savedEvent.status!=='completed'&&!(savedEvent.encounters||[]).some(e=>(e.matches||[]).some(m=>m.status!=='pending'))){const setupOpen=card.querySelector('[data-ko-open-event],[data-open-event]');if(setupOpen)setupOpen.textContent='Setup Assist →';}
  card.dataset.eventCardId=id;card.style.removeProperty('background');if(root.dataset.managerCards==='true')card.style.removeProperty('border');else card.style.setProperty('border','1px solid #526f89','important');card.classList.add('scs-event-filled-card');card.parentElement.classList.add('scs-event-card-list');
  card.querySelectorAll('.scs-event-flow-sport,.scs-event-colour-badge,.scs-active-event-marker').forEach(el=>el.remove());
  const header=card.querySelector('.scs-event-card-top'),title=card.querySelector('h3');
  header?.querySelectorAll(':scope>span:not(.scs-event-card-status)').forEach(el=>el.remove());
  if(header&&title){header.prepend(title);title.textContent='';const toggle=document.createElement('button');toggle.type='button';toggle.className='scs-event-select';toggle.dataset.selectEventCard=id;toggle.textContent=event.title||'Event';toggle.setAttribute('aria-label','Select '+(event.title||'Event'));title.append(toggle);const label=document.createElement('small');label.className='scs-event-selected-label';label.textContent='Selected event';title.append(label);}
  if(root.dataset.managerCards==='true'){
   const preparation=window.SCSTournamentEntry?.forParent?.(parent)?.destination==='overview';
   card.classList.add('scs-manager-card');
   card.classList.toggle('scs-event-settings-card',preparation);
   const eyebrow=document.createElement('small');eyebrow.className='scs-manager-eyebrow';eyebrow.textContent=preparation?'Event Settings':'Run Event';card.prepend(eyebrow);
   card.querySelectorAll('.scs-event-selected-label').forEach(n=>n.remove());
   const draft=savedEvent&&!savedEvent.started&&!savedEvent.live&&event.status!=='completed'&&savedEvent.status!=='completed'&&!(savedEvent.encounters||[]).some(e=>(e.matches||[]).some(m=>m.status!=='pending'));
   card.dataset.managerDraft=String(!!draft);
   if(!draft){
    const tree=card.querySelector('.scs-event-stage-tree');
    if(tree){for(const node of tree.querySelectorAll('[data-open-event-stage]:not([data-open-event-stage="group"])')){node.className='scs-manager-ko';node.querySelector('.scs-event-flow-open')?.remove();card.append(node);}tree.remove();}
   }
   const setup=card.querySelector('[data-event-setup-assist]');
   if(draft&&setup){const action=setup.querySelector('[data-open-event-stage]');if(action){action.classList.add('scs-manager-setup-button');action.textContent='Setup Assist →';setup.replaceChildren(action);}}
   const open=card.querySelector('[data-ko-open-event],[data-open-event]');
   if(open){open.classList.add('scs-manager-open');open.style.setProperty('display',draft&&card.querySelector('[data-event-setup-assist]')?'none':'flex','important');open.textContent=preparation?'Open Event Settings →':draft?'Open Setup Assist →':'Run Event →';if(preparation){open.style.setProperty('display','flex','important');open.setAttribute('data-open-assist','');card.querySelectorAll('[data-open-event-stage],[data-event-setup-assist]').forEach(n=>n.remove());}card.append(open);}
  }
  return card;
 }).filter(Boolean);
 const select=(id,persist=true)=>{
  if(!cards.some(card=>card.dataset.eventCardId===String(id)))id=cards[0]?.dataset.eventCardId;
  for(const card of cards){const selected=root.dataset.managerCards==='true'||card.dataset.eventCardId===String(id);card.classList.toggle('is-selected-event',selected);card.classList.toggle('is-compact-event',!selected);card.classList.remove('is-active');card.querySelector('[data-select-event-card]')?.setAttribute('aria-expanded',String(selected));card.querySelectorAll('details[open]').forEach(menu=>menu.open=false);}
  root.dataset.selectedEventId=id||'';
  if(id)options.onSelectEvent?.(String(id));
  if(id)root._scsDestinationSelection?.eventSelected(String(id));
  if(persist&&id&&preferenceKey)try{localStorage.setItem(preferenceKey,String(id))}catch(_){}
 };
 root._scsEventCardSelection={select};
 select(savedSelection?(cards.some(c=>c.dataset.eventCardId===savedSelection)?savedSelection:cards[0]?.dataset.eventCardId):options.activeEventId||cards[0]?.dataset.eventCardId);
 if(!root._scsEventCardSelectListener){root._scsEventCardSelectListener=true;root.addEventListener('click',event=>{const card=event.target.closest('.scs-event-filled-card');if(!card||!root.contains(card)||event.target.closest('.scs-event-card-menu,details,summary,[data-editor-home-control],[data-editor-action]'))return;const toggle=event.target.closest('[data-select-event-card]');if(toggle||card.classList.contains('is-compact-event')){event.preventDefault();event.stopImmediatePropagation();root._scsEventCardSelection?.select(card.dataset.eventCardId);}},true);}

};
api.events.bindDestinations=function(root,options={}){
 if(root.dataset.managerCards==='true'){root._scsDestinationSelection=null;return;}
 const parent=options.courtDashboard?.parentState?.()||{},parentId=parent._scsClientTournamentId||parent.id||parent._scsCloudTournamentId||options.courtDashboard?.id;
 let storageKey;try{const account=typeof authGetUser==='function'?authGetUser()?.id:null,club=typeof getMyClub==='function'?getMyClub()?.id:null;if(account&&club&&parentId)storageKey='scs_destination_selection_v1|'+account+'|'+club+'|'+parentId;}catch(_){}
 const overview=root.querySelector('[data-rev1-open="overview"]');
 const stages=[...root.querySelectorAll('[data-open-event-stage]')];
 for(const button of root.querySelectorAll('.scs-event-filled-card:not(.scs-event-flow-card) .scs-event-card-open')){button.dataset.destinationStage='event';button.dataset.stageEventId=button.closest('.scs-event-filled-card').dataset.eventCardId;stages.push(button);}
 const nodes=[...(overview?[overview]:[]),...stages];
 if(!nodes.length)return;
 for(const node of nodes){node.dataset.destinationLabel=(node.getAttribute('aria-label')||(node===overview?'Tournament Overview':node.querySelector('strong')?.textContent)||'Event').replace(/^(?:Open|Select) /,'');node.classList.add('scs-destination-card');const label=document.createElement('small');label.className='scs-destination-selected-label';label.textContent='Selected';if(!node.querySelector('.scs-destination-selected-label'))(node.querySelector('.scs-event-stage-copy')||node).append(label);}
 if(overview){overview.querySelector('span[aria-hidden]')?.remove();const arrow=overview.querySelector('b');if(arrow)arrow.classList.add('scs-overview-open');}
 const stageOf=node=>node.dataset.openEventStage||node.dataset.destinationStage;
 const key=node=>node===overview?'overview':JSON.stringify([node.dataset.stageEventId,stageOf(node)]);
 let applying=false,selectedKey=null;
 const findStage=(eventId,stage)=>stages.find(n=>n.dataset.stageEventId===String(eventId)&&stageOf(n)===String(stage)&&!n.disabled);
 const defaultStage=id=>findStage(id,'group')||stages.find(n=>n.dataset.stageEventId===String(id)&&!n.disabled);
 const choose=(node,persist=true)=>{
  if(!node||node.disabled)return;applying=true;selectedKey=key(node);
  if(node!==overview)root._scsEventCardSelection?.select(node.dataset.stageEventId,persist);
  else for(const card of root.querySelectorAll('.scs-event-filled-card')){card.classList.remove('is-selected-event');card.classList.add('is-compact-event');card.querySelector('[data-select-event-card]')?.setAttribute('aria-expanded','false');}
  for(const item of nodes){const selected=item===node;item.classList.toggle('is-selected-destination',selected);item.classList.toggle('is-compact-destination',!selected);item.setAttribute('aria-pressed',String(selected));item.setAttribute('aria-expanded',String(selected));item.setAttribute('aria-label',(selected?'Open ':'Select ')+item.dataset.destinationLabel);let open=item===overview?item.querySelector('b'):item.querySelector('.scs-event-flow-open');if(!selected){open?.remove();}else{if(!open&&item.dataset.destinationStage!=='event'){open=document.createElement(item===overview?'b':'span');open.className=item===overview?'scs-overview-open':'scs-event-flow-open';item.append(open);}if(open){const name=item===overview?'Overview':item.querySelector('strong')?.textContent||'Event';open.hidden=false;open.textContent='Open '+name+' →';}}}
  const value={eventId:node===overview?root.dataset.selectedEventId:node.dataset.stageEventId,stage:node===overview?'overview':stageOf(node)};
  if(persist&&storageKey)try{localStorage.setItem(storageKey,JSON.stringify(value))}catch(_){}
  applying=false;
 };
 root._scsDestinationSelection={
  beforeOpen(node){if(node.disabled||node.getAttribute('aria-disabled')==='true')return false;if(key(node)!==selectedKey){choose(node);return false;}return true;},
  eventSelected(id){if(applying)return;const current=stages.find(n=>key(n)===selectedKey&&n.dataset.stageEventId===id);const next=current||defaultStage(id);if(next)choose(next);else if(overview){for(const item of nodes){item.classList.remove('is-selected-destination');item.classList.add('is-compact-destination');}selectedKey=null;if(storageKey)try{localStorage.removeItem(storageKey)}catch(_){}}}
 };
 let saved;try{saved=storageKey&&JSON.parse(localStorage.getItem(storageKey)||'null')}catch(_){}
 const restored=saved?.stage==='overview'?overview:saved?findStage(saved.eventId,saved.stage):null;
 choose(restored||defaultStage(root.dataset.selectedEventId)||overview);
 if(!root._scsDestinationClick){root._scsDestinationClick=true;root.addEventListener('click',event=>{const button=event.target.closest('[data-rev1-open="overview"],[data-destination-stage="event"]');if(button&&root.contains(button)&&root._scsDestinationSelection&&!root._scsDestinationSelection.beforeOpen(button)){event.preventDefault();event.stopImmediatePropagation();}},true);}
};
api.events.leaveHome=function(root){if(root){root._scsViewportRestorePending=false;root._scsHomeRevision=(root._scsHomeRevision||0)+1;root._scsCourtDashboard?.dispose();root.classList.remove('scs-api-home-host')}};
api.events.eventForm=function({parentTitle='',allowSingles=true}={}){
 return '<section class="scs-gt-card scs-team-main-create"><div class="scs-team-main-icon">🏸</div><h2>'+esc(tx('scsCreateEventHeading','Add Event'))+'</h2><p>'+esc(tx('scsCreateEventHelpStart','Create an event under'))+' <strong>'+esc(parentTitle)+'</strong>. '+esc(tx('scsCreateEventHelpEnd','Each event has its own matches and results.'))+'</p><label for="scs-event-name">'+esc(tx('scsCreateEventName','Event Name'))+'</label><input id="scs-event-name" data-event-name type="text" maxlength="100" autocomplete="off" placeholder="'+esc(tx('scsCreateEventPlaceholder','e.g. Men’s Doubles'))+'" />'+(allowSingles?'<label>Match Type<select data-players-per-entry aria-label="Match Type"><option value="2">Doubles</option><option value="1">Singles</option></select></label>':'')+'<label>Event Manager PIN<input data-event-password type="password" autocomplete="new-password" inputmode="numeric" pattern="[0-9]{4}" minlength="4" maxlength="4" placeholder="4-digit PIN" /></label><label>Confirm PIN<input data-event-password-confirm type="password" autocomplete="new-password" inputmode="numeric" pattern="[0-9]{4}" minlength="4" maxlength="4" /></label><label style="display:flex;align-items:center;gap:10px"><input type="checkbox" data-event-remember style="width:20px;height:20px" />Remember on this device</label><small data-event-error hidden>'+esc(tx('scsCreateEventError','Please enter an event name.'))+'</small><div class="scs-team-main-actions"><button type="button" data-event-cancel>'+esc(tx('scsTournamentCancel','Cancel'))+'</button><button type="button" class="scs-gt-primary" data-event-create>'+esc(tx('scsCreateEventButton','Create Event'))+' →</button></div></section>';
};
api.events.chooseEventStage=function(event,state){
 const request=directStageRequests.get(String(event.id));if(request!==undefined){directStageRequests.delete(String(event.id));return Promise.resolve(request);}
 if(!(Number(state?.config?.knockouts)>1))return Promise.resolve('group');
 return new Promise(resolve=>{const previous=document.activeElement,overlay=document.createElement('div');overlay.className='scs-court-popup-overlay';overlay.dataset.eventStageChooser='';const dialog=document.createElement('section');dialog.className='scs-court-popup scs-stage-choice';dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label','Choose stage for '+(event.title||'Event'));dialog.innerHTML='<div class="scs-court-popup-head"><h3>'+esc(event.title||'Event')+' · Choose stage</h3><button type="button" data-stage-cancel aria-label="Cancel">×</button></div><p>Choose the stage you are organising. Only that stage will open.</p>'+[['group','Group','Group setup, matches and results'],['0','KO 1','Draw, assignment and approval for KO 1'],['1','KO 2','Draw, assignment and approval for KO 2']].map(([id,label,description])=>'<button type="button" class="scs-stage-choice-option" data-stage-choice="'+id+'"><strong>'+label+'</strong><small>'+description+'</small><span aria-hidden="true">›</span></button>').join('');let done=false;const finish=value=>{if(done)return;done=true;overlay.remove();document.removeEventListener('keydown',keyboard);previous?.isConnected&&previous.focus();resolve(value);},keyboard=e=>{if(e.key==='Escape'){e.preventDefault();finish(null);}if(e.key==='Tab'){const buttons=[...dialog.querySelectorAll('button')],first=buttons[0],last=buttons.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}};dialog.querySelectorAll('[data-stage-choice]').forEach(button=>api.eventIdentity.paint(button,event,undefined,button.dataset.stageChoice));dialog.querySelector('[data-stage-cancel]').onclick=()=>finish(null);dialog.querySelectorAll('[data-stage-choice]').forEach(button=>button.onclick=()=>finish(button.dataset.stageChoice));overlay.append(dialog);overlay.onclick=e=>{if(e.target===overlay)finish(null);};document.addEventListener('keydown',keyboard);document.body.append(overlay);dialog.querySelector('[data-stage-choice]').focus();});
};
api.events.prepareEvent=async function(host,parentState,eventFormat){const password=host.querySelector('[data-event-password]'),confirm=host.querySelector('[data-event-password-confirm]'),status=host.querySelector('[data-event-error]');try{if(!password||!/^[0-9]{4}$/.test(password.value))throw Error('Use exactly 4 digits for the event PIN.');if(password.value!==confirm.value)throw Error('Passwords do not match.');const conflict=api.events.checkEventName(parentState,host.querySelector('[data-event-name]')?.value);
 if(conflict)throw Error(conflict);
 const id=await SCSEventEditor.createEventPassword(password.value,parentState,{title:host.querySelector('[data-event-name]')?.value.trim(),format:eventFormat||host.querySelector('[data-event-format]')?.value||'group',playersPerEntry:host.querySelector('[data-players-per-entry]')?.value==='1'?1:2,remember:!!host.querySelector('[data-event-remember]')?.checked});password.value='';confirm.value='';return id;}catch(e){status.textContent=e.message;status.hidden=false;return null;}};
api.events.syncFormatCards=function(host){const card=host?.querySelector('.scs-assist-format-card'),select=card?.querySelector('[data-assist-format]');if(!card||!select)return;select.disabled=card.dataset.formatLocked==='true'||host.dataset.formatChanging==='true';};
api.events.formatCard=function(format,locked,action,playersPerEntry=2){
 return '<section class="scs-em-card scs-assist-format-card" data-format-locked="'+locked+'"><div class="scs-format-row"><label>Event Format</label><select aria-label="Event Format" data-assist-format '+action.replace(/onclick=/g,'onchange=')+' '+(locked?'disabled':'')+'>'+[['group-only','Group'],['knockout','Knockout'],['group','Group + Knockout']].map(([value,label])=>'<option value="'+value+'" '+(format===value?'selected':'')+'>'+label+'</option>').join('')+'</select></div>'+(playersPerEntry===1?'<div class="scs-format-row"><label>Match Type</label><strong>Singles</strong></div>':'')+'<p data-format-status role="status" hidden></p></section>';
};
api.events.changeAssistFormat=async function({host,parent,eventId,state,format,onHome}){
 if(window.SCSTournamentEntry?.active?.()?.role==='event')return false;
 const status=host?.querySelector('[data-format-status]'),button=host?.querySelector('[data-assist-format]'),selected=host?.querySelector('[data-assist-format]')?.value;
 if(!selected||selected===format)return false;if(button?.disabled||host?.dataset.formatChanging==='true')return false;
 if(state.matches?.length&&!confirm('Changing format replaces the existing fixtures and setup. Players and teams will be retained. Continue?')){if(button)button.value=format;api.events.syncFormatCards(host);if(status){status.hidden=false;status.textContent='Format unchanged.';}return false;}
 host.dataset.formatChanging='true';const steps=host.querySelector('.scs-shared-assist');if(steps)steps.inert=true;if(button)button.disabled=true;api.events.syncFormatCards(host);if(status){status.hidden=false;status.textContent='Updating Assist steps…';}
 try{const next=await SCSTournamentLocal.changeDraftEventFormat(parent,eventId,state,selected);if(await api.events.swipeViews.changeFormat?.(parent,eventId,next))return true;
  host.hidden=true;const event=parent.events.find(e=>String(e.id)===String(eventId));
  if(selected!=='knockout'){window.SCSGroupTournament=window.SCSCreateGroupTournament();SCSGroupTournament.openMixedEvent(parent,event,next,updated=>SCSTournamentLocal.saveTournament('group',updated),onHome,undefined,true);SCSGroupTournament.openAssistHome();}
  else{window.SCSTournament=window.SCSCreateKnockoutTournament();SCSTournament.openParentEvent(parent,event,next,updated=>SCSTournamentLocal.saveTournament(parent._scsTournamentFormat||'knockout',updated),onHome,true);}return true;
 }catch(error){if(button?.isConnected)button.value=format;if(status?.isConnected){status.hidden=false;status.textContent=error.message||'Could not change format. Please retry.';}return false;}finally{delete host.dataset.formatChanging;if(steps?.isConnected)steps.inert=false;if(button?.isConnected)button.disabled=false;api.events.syncFormatCards(host);}
};
api.events.requestEvent=function({parentTitle='',parentState,onCreate,onCancel,chooseFormat=false}={}){
 const courtTotal=Number(parentState?.courtCount||parentState?.numCourts);if(!Number.isSafeInteger(courtTotal)||courtTotal<1){alert('Set total tournament courts in Tournament Setup → Settings before creating events.');return;}

 const backdrop=document.createElement('div');backdrop.className='scs-gt-overlay scs-team-overlay scs-event-create-overlay';backdrop.style.zIndex='2147483000';
 backdrop.innerHTML='<div class="scs-gt-sheet scs-team-sheet scs-team-create-sheet" role="dialog" aria-modal="true" aria-label="'+esc(tx('scsCreateEventHeading','Add Event'))+'"><header><strong>'+esc(tx('scsCreateEventHeading','Add Event'))+' · '+esc(parentTitle)+'</strong></header>'+api.events.eventForm({parentTitle})+'</div>';

 const sheet=backdrop.querySelector('.scs-team-create-sheet'),form=sheet.querySelector('.scs-team-main-create'),actions=form.querySelector('.scs-team-main-actions');
 form.querySelector('.scs-team-main-icon')?.remove();form.querySelector('h2')?.remove();form.querySelector('p')?.remove();
 sheet.append(actions); // only the fields scroll; Cancel and Create stay visible
 document.body.appendChild(backdrop);const input=backdrop.querySelector('[data-event-name]');
 const viewport=window.visualViewport,resize=()=>{if(!backdrop.isConnected)return;if(viewport){backdrop.style.setProperty('--scs-event-create-height',viewport.height+'px');backdrop.style.setProperty('--scs-event-create-top',viewport.offsetTop+'px');}};
 viewport?.addEventListener('resize',resize);viewport?.addEventListener('scroll',resize);resize();
 const close=()=>{viewport?.removeEventListener('resize',resize);viewport?.removeEventListener('scroll',resize);backdrop.remove();};
 let submitting=false;const cancel=()=>{if(submitting)return;close();onCancel?.()};backdrop.querySelectorAll('[data-event-cancel]').forEach(b=>b.onclick=cancel);
 const submit=async()=>{if(submitting)return;const name=input.value.trim();if(!name){backdrop.querySelector('[data-event-error]').hidden=false;input.focus();return}const format=chooseFormat?'knockout':(parentState?._scsTournamentFormat||'group');submitting=true;const button=backdrop.querySelector('[data-event-create]');button.disabled=true;const cancelButton=backdrop.querySelector('[data-event-cancel]');cancelButton.disabled=true;button.textContent='Creating…';try{const id=await api.events.prepareEvent(backdrop,JSON.parse(JSON.stringify(parentState||null)),format||'group');if(!id)return;const playersPerEntry=backdrop.querySelector('[data-players-per-entry]')?.value==='1'?1:2;close();onCreate?.(name,format,id,playersPerEntry)}finally{submitting=false;button.disabled=false;cancelButton.disabled=false;button.textContent=tx('scsCreateEventButton','Create Event')+' →';}};
 backdrop.querySelector('[data-event-create]').onclick=submit;input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();submit()}};
};
api.events.home=function({events=[],activeEventId=null,viewOnly=false}={}){
 const countClubs=new Set(events.flatMap(e=>Array.isArray(e.clubs)?e.clubs:[]).filter(Boolean)).size;
 const eventGender=e=>/^L(?:-|\d|$)/i.test(String(e.title||'').trim())?'ladies':/^M(?:-|\d|$)/i.test(String(e.title||'').trim())?'men':'other';
 const section=(kind,title)=>{
  const items=events.filter(e=>eventGender(e)===kind);
  if(!items.length)return '';
  return '<section class="scs-team-event-section"><h2>'+esc(title)+' <span>('+items.length+')</span></h2><div class="scs-team-event-list">'+items.map(e=>{
   const clubs=Array.isArray(e.clubs)?e.clubs:[];
   const active=e.id===activeEventId;
   return '<button type="button" class="scs-team-event-row '+kind+(active?' is-active':'')+'" data-open-event="'+esc(e.id)+'"'+(active?' aria-label="Active Event: '+esc(e.title||'Event')+'"':'')+'><span class="scs-team-event-code">'+esc(e.title||'Event')+'</span><span class="scs-team-event-details"><strong>'+esc(clubs.join(', ')||tx('scsEventsNoClubs','Clubs not selected'))+'</strong><small>'+clubs.length+' teams · '+Number(e.completed||0)+' / '+Number(e.matches||0)+' '+esc(tx('scsEventsMatchesDone','matches completed'))+'</small>'+(active?'<span class="scs-team-event-active-label">✓ '+esc(tx('scsEventsActive','Active Event'))+'</span>':'')+'</span><span class="scs-team-event-arrow" aria-hidden="true">›</span></button>';
  }).join('')+'</div></section>';
 };
 return '<div class="scs-team-event-home"><p class="scs-team-event-summary">'+events.length+' '+esc(tx('scsEventsCount','events'))+' · '+countClubs+' '+esc(tx('scsEventsTeams','teams'))+'</p>'+
  (events.length?section('men',tx('scsEventsMen','Men’s Events'))+section('ladies',tx('scsEventsLadies','Ladies’ Events'))+section('other',tx('scsEventsOther','Other Events')):'<p class="scs-team-event-empty">'+esc(tx('scsEventsNone','No events yet. Add an event to get started.'))+'</p>')+
  (viewOnly?'':api.buttons.render({label:'＋ '+tx('scsEventsAdd','Add Event'),action:'add-event',className:'scs-gt-primary scs-team-add-event-bottom'}))+'</div>';
};
api.players=api.players||{};
async function pickRegisteredRoster(onDone, providers={}){
 const {registeredClubChoices,registeredClubPlayers,playerRow,hydratePlayerCards}=providers;
 if([registeredClubChoices,registeredClubPlayers,playerRow,hydratePlayerCards].some(f=>typeof f!=='function'))throw Error('Shared roster picker requires registered-club providers');
 const modal=document.createElement('section');modal.className='scs-tm-entry-modal';
 modal.innerHTML='<div class="scs-tm-entry-editor scs-team-club-editor"><div class="scs-team-club-scroll"><div class="scs-team-editor-head"><h3>Club players</h3><p>Select a registered sub-club and its players</p></div><label>Sub-club<select data-club><option value="">Select a sub-club</option></select></label><p data-status>Loading clubs…</p><div data-roster></div></div><div class="scs-tm-import-actions"><button type="button" data-cancel>'+esc(tx('scsTournamentCancel','Cancel'))+'</button><button type="button" class="scs-tm-primary" data-done data-player-done>'+esc(tx('scsTournamentDone','Done'))+'</button></div></div>';
 document.body.appendChild(modal);
 const sel=modal.querySelector('[data-club]'),status=modal.querySelector('[data-status]'),list=modal.querySelector('[data-roster]');let clubs=[],names=[];
 const close=()=>modal.remove();modal.querySelector('[data-cancel]').onclick=close;
 try{clubs=await registeredClubChoices();clubs.forEach(c=>{const o=document.createElement('option');o.value=c.id;o.textContent=c.name;sel.appendChild(o)});status.textContent=clubs.length?'Choose a sub-club.':'No registered sub-clubs available.'}
 catch(e){status.textContent='Unable to load clubs: '+(e.message||e)}
 sel.onchange=async()=>{names=[];list.innerHTML='';if(!sel.value)return;status.textContent=(typeof t === 'function' ? t('scsLoadingPlayers') : "Loading players…");try{const id=sel.value;const loaded=await registeredClubPlayers(id);if(sel.value!==id)return;names=loaded;status.textContent=names.length+' registered players';list.innerHTML=names.map(n=>'<label class="scs-gt-player scs-team-level-row" style="display:flex;align-items:center;gap:10px;padding:8px"><input type="checkbox" data-name="'+esc(n)+'"><span>'+playerRow(n)+'</span></label>').join('');hydratePlayerCards()}catch(e){status.textContent='Unable to load players: '+(e.message||e)}};
 modal.querySelector('[data-done]').onclick=()=>{const club=clubs.find(c=>c.id===sel.value);if(!club){status.textContent=(typeof t === 'function' ? t('scsSelectSubClub') : "Select a sub-club first.");return}const selected=[...list.querySelectorAll('input[data-name]:checked')].map(x=>x.dataset.name);if(!selected.length){status.textContent=(typeof t === 'function' ? t('scsSelectOnePlayer') : "Select at least one player.");return}close();onDone({clubId:club.id,clubName:club.name,players:selected})};
}
api.players.pickRegisteredRoster=pickRegisteredRoster;

// One tournament-wide player selector. Competition modules own pair/group rules.
api.players.select=async function({selected=[],onDone,onCancel,host:requestedHost,editorState}={}){
 const label=editorState?._scsEventFormat==='team'?'Sub-club':'Sub-event';
 const selectedMap=new Map((selected||[]).filter(p=>p&&p.player).map(p=>[String(p.subClubId||p.subClub||'')+'|'+String(p.playerId||p.player).toLowerCase(),p]));
 const modal=document.createElement('section');modal.className='scs-tm-entry-modal scs-api-player-selector';modal.dataset.playerSelectorBuild='Full-53';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');
 modal.innerHTML='<div class="scs-tm-entry-editor scs-team-club-editor"><div class="scs-team-club-scroll"><div class="scs-team-editor-head"><h3>Tournament Players Manager</h3><p>Select players from an existing '+label.toLowerCase()+'</p></div><label>'+label+'<select data-subclub><option value="">Select '+label.toLowerCase()+'</option></select></label><p data-status role="status">Loading sub-clubs…</p><div data-players></div><h4 data-count>Selected players ('+selectedMap.size+')</h4></div><div class="scs-tm-import-actions"><button type="button" data-cancel>'+esc(tx('scsTournamentCancel','Cancel'))+'</button><button type="button" class="scs-tm-primary" data-done data-player-done>'+esc(tx('scsTournamentDone','Done'))+'</button></div></div>';
 const buildLabel=document.createElement('small');buildLabel.textContent='Full-53';buildLabel.style.cssText='display:block;text-align:right;opacity:.65;font-size:11px;margin-top:6px';modal.querySelector('.scs-team-editor-head').append(buildLabel);
 // Mount inside the invoking tournament overlay so its existing modal CSS and
 // stacking context apply. In particular, Team Tournament has a high-z-index
 // overlay and a body-mounted selector would be hidden underneath it on iOS.
 // The invoking event explicitly owns the selector. Background overlays can
 // have different viewer permissions and must not disable this event’s roster.
 const visibleKnockout=document.querySelector('#scsTournamentOverlay:not([hidden])');
 const focusedHost=document.activeElement?.closest?.('.scs-team-overlay, .scs-gt-overlay, .scs-tm-overlay');
 const host=(requestedHost?.isConnected&&!requestedHost.hidden?requestedHost:null) || focusedHost || visibleKnockout || document.querySelector('#scsGroupTournament:not([hidden])') || document.querySelector('#scsTeamTournament:not([hidden])') || document.body;
 // Keep the editor-owned picker above background tournament overlays on iOS.
 const oldLayer={value:host.style.getPropertyValue('z-index'),priority:host.style.getPropertyPriority('z-index')};
 let layerRestored=false;const restoreLayer=()=>{if(layerRestored)return;layerRestored=true;layerWatch.disconnect();if(host.style.getPropertyValue('z-index')==='2147483500'){if(oldLayer.value)host.style.setProperty('z-index',oldLayer.value,oldLayer.priority);else host.style.removeProperty('z-index');}};
 const layerWatch=new MutationObserver(()=>{if(!modal.isConnected)restoreLayer();});
 if(host!==document.body){host.style.setProperty('z-index','2147483500','important');layerWatch.observe(host,{childList:true});}
 host.appendChild(modal);
 const canEdit=window.SCSEventEditor?.bindPlayerSelector?.(modal,host,editorState)||(()=>host.dataset.tournamentMode!=='viewer');
 const sel=modal.querySelector('[data-subclub]'),status=modal.querySelector('[data-status]'),list=modal.querySelector('[data-players]'),count=modal.querySelector('[data-count]');
 const finish=(value)=>{if(value!==null&&!canEdit()){status.textContent='Editing access is required. Reopen this event and enter its password.';return;}modal.remove();restoreLayer();if(value===null){if(onCancel)onCancel();return null}if(onDone)onDone(value.map(p=>({playerId:p.playerId||null,player:p.player,subClubId:p.subClubId||null,subClub:p.subClub,gender:p.gender,level:p.level})));return value};
 modal.querySelector('[data-cancel]').onclick=()=>finish(null);
 count.setAttribute('role','status');count.setAttribute('aria-live','polite');const redrawCount=()=>{count.textContent='Selected players ('+selectedMap.size+')';modal.querySelector('[data-done]').textContent=selectedMap.size?'Done · '+selectedMap.size+' selected':'Done';};
 let clubs=[],mainClub=null;
 const timed=(work)=>Promise.race([Promise.resolve().then(work),new Promise((_,reject)=>setTimeout(()=>reject(new Error('Request timed out. Check connection and try again.')),15000))]);
 const manage=document.createElement('button');
 manage.type='button';manage.dataset.manageRoster='';
 manage.style.cssText='display:flex;align-items:center;gap:12px;width:100%;min-height:48px;margin:10px 0;padding:12px 16px;background:#305b9e;color:white;border:0;border-radius:12px;font:inherit';
 manage.innerHTML='<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="9" cy="8" r="4"/><path d="M2 21v-2a7 6 0 0 1 14 0v2M16 5a4 4 0 0 1 0 7m2 3q4 1 4 6"/></svg>Open Players Manager<span aria-hidden="true" style="margin-left:auto">›</span>';
 if(window.SCSSportContext?.appModule==='tournaments')status.before(manage);
 manage.onclick=()=>{
  const scroll=modal.querySelector('.scs-team-club-scroll'),top=scroll.scrollTop;
  window.scsTournamentManagerPlayers({clubId:sel.value,rosterLabel:label,onReturn:async()=>{
   if(!modal.isConnected)return;
   manage.focus({preventScroll:true});
   await refreshClubs();
   if(modal.isConnected)scroll.scrollTop=top;
  }});
 };
 let generation=0;
 async function refreshClubs(){
  const current=sel.value;
  manage.disabled=true;
  try{
   mainClub=await timed(()=>scsResolveOrganizerClub());
   clubs=await timed(()=>dbGetSubClubs(mainClub.id));
   sel.options.length=1;
   for(const c of clubs)sel.add(new Option(c.name,c.id));
   sel.value=[...sel.options].some(o=>o.value===current)&&current?current:(clubs.length===1?String(clubs[0].id):'');
   await loadSelection();
  }catch(e){status.textContent='Could not load '+label.toLowerCase()+'s: '+(e.message||e)}
  finally{manage.disabled=false;}
 }
 await refreshClubs();
 async function loadSelection(){
  const request=++generation,chosen=sel.value;
  list.innerHTML='';status.textContent=(typeof t === 'function' ? t('scsLoadingPlayers') : 'Loading players…');
  try{
   if(!mainClub)throw Error('Main club is not available');
   if(!chosen||!clubs.some(c=>String(c.id)===chosen)){status.textContent='Select or create a '+label.toLowerCase()+' first.';return;}
   const sources=clubs.filter(c=>String(c.id)===chosen);
   const roster=window.scsTournamentRosterV2?(await timed(()=>window.scsTournamentRosterV2('players',{parentId:mainClub.id,clubId:chosen||null}))).rows:null;
   const groups=roster?sources.map(club=>({club,rows:roster.filter(r=>r.club_id===club.id)})):await Promise.all(sources.map(async c=>({club:c,rows:await timed(()=>sbGet('memberships','club_id=eq.'+encodeURIComponent(c.id)+'&select=nickname,player_id'))})));
   if(request!==generation||sel.value!==chosen)return;
   const ids=[...new Set(groups.flatMap(g=>(g.rows||[]).map(m=>m.player_id).filter(Boolean)))];let info=new Map();
   if(roster)info=new Map(roster.map(m=>[String(m.player_id),m.players||{}]));
   else if(ids.length){const rows=await timed(()=>sbGet('players','id=in.('+ids.map(encodeURIComponent).join(',')+')&select=id,gender,level'));info=new Map((rows||[]).map(p=>[String(p.id),p]))}
   if(request!==generation||sel.value!==chosen)return;
   const seen=new Set();
   const players=groups.flatMap(({club,rows})=>(rows||[]).filter(m=>m.nickname).map(m=>{
    const details=info.get(String(m.player_id))||{};
    const g=String(details.gender||'').toLowerCase();const gender=/^(f|female|woman|women|lady|ladies|l)$/.test(g)?'Female':/^(m|male|man|men)$/.test(g)?'Male':(details.gender||null);
    const n=Number(details.level);return {playerId:m.player_id||null,player:String(m.nickname).trim(),subClubId:club.id,subClub:club.name||'',gender,level:Number.isInteger(n)&&n>=1&&n<=5?n:null};
   })).filter(p=>{const key=p.playerId?'id:'+p.playerId:'club:'+p.subClubId+'|'+p.player.toLowerCase();if(seen.has(key))return false;seen.add(key);return true});
   list.innerHTML='';players.forEach(p=>{
    const key=String(p.subClubId||p.subClub)+'|'+String(p.playerId||p.player).toLowerCase();const row=document.createElement('button');row.type='button';row.className='scs-gt-player scs-team-level-row scs-api-select-row';row.dataset.playerToggle='';row.setAttribute('role','checkbox');row.setAttribute('aria-label',p.player+(p.subClub?' · '+p.subClub:''));
    const checkbox=document.createElement('span');checkbox.className='scs-player-selection-check';checkbox.setAttribute('aria-hidden','true');
    if(selectedMap.has(key))selectedMap.set(key,{...selectedMap.get(key),...p});
    const selected=()=>selectedMap.has(key)||selectedMap.has(p.subClub+'|'+p.player.toLowerCase());
    const paintSelection=()=>{const checked=selected();row.setAttribute('aria-checked',String(checked));checkbox.textContent=checked?'✓':'';row.classList.toggle('is-selected',checked);};
    row.onclick=()=>{if(!canEdit()){status.textContent='Editing access is required. Reopen this event and enter its password.';return;}if(selected()){selectedMap.delete(key);selectedMap.delete(p.subClub+'|'+p.player.toLowerCase());}else{selectedMap.delete(p.subClub+'|'+p.player.toLowerCase());selectedMap.set(key,p);}paintSelection();redrawCount();};paintSelection();
    const content=document.createElement('span');content.className='scs-api-select-content';
    content.innerHTML=api.cards.rosterPlayer({name:p.player,subClub:p.subClub,level:p.level,gender:p.gender,levelMarkup:'<span class="scs-tournament-gender-level">'+esc((p.gender==='Female'?'L':p.gender==='Male'?'M':'')+(p.level??'—'))+'</span>'});
    const slot=content.querySelector('.scs-tm-ring-slot');if(slot){slot.dataset.tmPlayerId=p.playerId||'';slot.dataset.tmSubclubId=p.subClubId||'';slot.dataset.tmGender=p.gender||'';slot.dataset.tmLevel=p.level??'';}
    row.append(checkbox,content);list.appendChild(row);
   });
   status.textContent=players.length+' registered players';
   if(window.SCSTournamentPlayerLevel)window.SCSTournamentPlayerLevel.hydrate(list);
  }catch(e){status.textContent='Could not load players: '+(e.message||e)}
 }
 sel.onchange=loadSelection;
 modal.querySelector('[data-done]').onclick=()=>{if(!sel.value||!clubs.some(c=>String(c.id)===sel.value)){status.textContent='Select a '+label.toLowerCase()+' first.';return;}finish([...selectedMap.values()]);};
 return modal;
};

api.matchCenter=api.matchCenter||{};

/* V941: one visible and programmatic gate for incomplete event setup. */
api.events.validScoringRules=function(rules){return !!rules&&[1,3].includes(Number(rules.matchSets))&&Array.isArray(rules.setRules)&&rules.setRules.length>=rules.matchSets&&rules.setRules.slice(0,rules.matchSets).every(r=>Number.isInteger(Number(r.win))&&Number(r.win)>=1&&Number.isInteger(Number(r.max))&&Number(r.max)>=Number(r.win));};
api.events.setupIssues=function({title='',teams=[],minimum=2,courts=1,rules=null,extra=[],playersPerEntry=2}={}){
 const issues=[];if(!String(title).trim())issues.push('Enter the event name.');
 if(teams.length<minimum||teams.some(t=>!Array.isArray(t)||t.length!==playersPerEntry||t.some(n=>!String(n||'').trim()||/^Entry \d+$/i.test(String(n)))))issues.push(playersPerEntry===1?'Select at least '+minimum+' individual players.':'Form at least '+minimum+' complete teams with two players each.');
 const names=teams.flat().map(n=>String(n||'').trim().toLocaleLowerCase()).filter(Boolean);
 if(new Set(names).size!==names.length)issues.push('A player cannot appear in more than one team.');
 if(!Number.isInteger(Number(courts))||Number(courts)<0)issues.push('Use zero or a positive whole number of courts.');
 if(rules&&!api.events.validScoringRules(rules))issues.push('Complete valid scoring rules.');
 return [...new Set([...issues,...extra.filter(Boolean)])];
};
api.events.ruleFormIssues=function(root,saved,countSelector,winSelector,maxSelector){
 const countInput=root?.querySelector(countSelector);if(!countInput)return [];
 const count=Number(countInput.value),rows=[];if(![1,3].includes(count))return ['Select a valid match format.'];
 for(let i=0;i<count;i++){
  const win=Number(root.querySelector(winSelector(i))?.value),max=Number(root.querySelector(maxSelector(i))?.value);
  if(!Number.isInteger(win)||win<1||!Number.isInteger(max)||max<win)return ['Enter positive scoring points with Maximum at least Points to win.'];rows.push({win,max});
 }
 if(Number(saved.matchSets)!==count||rows.some((r,i)=>Number(saved.setRules[i]?.win)!==r.win||Number(saved.setRules[i]?.max)!==r.max))return ['Apply the edited scoring rules.'];
 return [];
};
// Keep the current editor in place when controls/checklists change height.
api.events.keepEditorPosition=function(root,selector,change){return api.events.preserveViewport(root,change);};
api.events.revealSetupField=function(target){
 if(!target)return;for(let p=target.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
 target.scrollIntoView({block:'center',behavior:'smooth'});if(typeof target.focus==='function')target.focus({preventScroll:true});
};
api.events.gateNavigation=function(root,attribute,issues,showNote=true,steps=[]){
 if(!root)return;
 if(window.SCSTournamentEntry?.active?.()?.role==='event'){showNote=false;steps=[];}
 const message=issues.length?'Complete Event setup: '+issues.join(' '):'';
 root.querySelectorAll('['+attribute+'="tournament"],['+attribute+'="match"]').forEach(button=>{button.disabled=!!issues.length;button.setAttribute('aria-disabled',String(!!issues.length));button.title=message;});
 let note=root.querySelector('[data-event-readiness]');
 if(!message||!showNote){note?.remove();return;}
 if(!note){note=document.createElement('section');note.dataset.eventReadiness='';note.className='scs-event-readiness scs-event-setup-assist';note.setAttribute('aria-label','Event Assist');const host=root.querySelector('.scs-event-overview,.scs-gt-sheet,.scs-tm-panel')||root;host.prepend(note);}
 const signature=JSON.stringify([message,steps.map(s=>[s.label,!!s.done,s.available!==false])]);if(note.dataset.signature===signature)return;note.dataset.signature=signature;
 note.replaceChildren();const title=document.createElement('h3');title.textContent='Event Assist';note.append(title);
 if(steps.length){
  const progress=document.createElement('p');progress.className='scs-event-assist-progress';progress.textContent=steps.filter(s=>s.done).length+' of '+steps.length+' steps complete';note.append(progress);
  const list=document.createElement('ol');list.className='scs-event-assist-steps';
  steps.forEach(step=>{const row=document.createElement('li');row.className=step.done?'is-complete':'is-missing';row.dataset.eventAssistStep=step.label;
   const control=document.createElement(typeof step.run==='function'?'button':'span');if(control.tagName==='BUTTON'){control.type='button';control.disabled=step.available===false;control.onclick=step.run;}
   const mark=document.createElement('span');mark.className='scs-event-assist-mark';mark.textContent=step.done?'✓':'○';mark.setAttribute('aria-hidden','true');
   const text=document.createElement('span');text.textContent=step.label;const status=document.createElement('small');status.textContent=step.done?'Complete':step.available===false?'Finish earlier steps':'To do';control.append(mark,text,status);row.append(control);list.append(row);
  });note.append(list);
 }
 const help=document.createElement('p');help.className='scs-event-assist-message';help.setAttribute('role','status');help.setAttribute('aria-live','polite');help.textContent=message;note.append(help);
};
})();
