(function(){
'use strict';
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
// Manual/summary-only results are valid final scores but have no rally-by-rally scoreboard.
function hasDetailedScore(score){return !!(score&&Array.isArray(score.names)&&[2,4].includes(score.names.length)&&score.manualResult!==true&&(Array.isArray(score.entries)&&score.entries.length>0||Array.isArray(score.completedSets)&&score.completedSets.some(set=>Array.isArray(set?.entries)&&set.entries.length>0)));}
// Hold only the visual court card; assignments, scoring and server sync continue normally.
const approvalHolds=new Map();let approvalObserver=null,approvalTimer=null,approvalPaintQueued=false;
const approvalOwner=()=>[typeof authGetUser==='function'?authGetUser()?.id||'':'',typeof getMyClub==='function'?getMyClub()?.id||'':''].join('|');
function approvalScope(ids){return [...new Set((ids||[]).filter(Boolean).map(String))].join('|');}
function restoreApprovalNode(node){const hold=node.querySelector(':scope > [data-scs-approved-hold]');if(hold)hold.remove();if(node.hasAttribute('data-scs-approval-holding'))node.removeAttribute('data-scs-approval-holding');if(node._scsApprovalDisabled!==undefined){node.disabled=node._scsApprovalDisabled;delete node._scsApprovalDisabled;}}
function approvalCard(row,court,compact){const d=row.data,title=row.event?.matchDisplayLabel||[row.event?.title,'Match '+row.match_key].filter(Boolean).join(' · '),left=(d.pair1||[]).join(' / '),right=(d.pair2||[]).join(' / '),sets=cardScore(d.score);if(compact)return '<span class="scs-compact-court-title"><strong>Court '+esc(court)+'</strong><span class="scs-compact-badge">✓ Result approved</span></span><span class="scs-compact-match-copy"><strong>'+esc(title)+'</strong><small>'+esc(left)+' · '+esc(sets.map(x=>x[0]).join(' / '))+'</small><small>'+esc(right)+' · '+esc(sets.map(x=>x[1]).join(' / '))+'</small></span>';return matchCard({status:'finished',title,court,pairs:[d.pair1||[],d.pair2||[]],score:d.score,winner:d.winner,hideFooter:true})+'<p class="scs-approved-hold-label" role="status">✓ Result approved</p>';}
function paintApprovalHolds(){approvalPaintQueued=false;const owner=approvalOwner(),now=Date.now();for(const [key,h] of approvalHolds)if(h.until<=now||h.owner!==owner)approvalHolds.delete(key);
 const nodes=document.querySelectorAll('[data-scs-approval-scope][data-scs-approval-court]');for(const node of nodes){const ids=node.dataset.scsApprovalScope.split('|').filter(Boolean),court=Number(node.dataset.scsApprovalCourt),h=[...approvalHolds.values()].find(x=>x.court===court&&ids.some(id=>id===x.row.parent_key||id===x.row.tournament_id));if(!h){restoreApprovalNode(node);continue;}const existing=node.querySelector(':scope > [data-scs-approved-hold]');if(existing?.dataset.scsApprovedHold===h.row.id){if(!node.hasAttribute('data-scs-approval-holding'))node.setAttribute('data-scs-approval-holding','');continue;}restoreApprovalNode(node);const compact=node.tagName==='BUTTON',hold=document.createElement(compact?'span':'div');hold.dataset.scsApprovedHold=h.row.id;hold.innerHTML=approvalCard(h.row,court,compact);node.append(hold);node.setAttribute('data-scs-approval-holding','');if(compact){node._scsApprovalDisabled=node.disabled;node.disabled=true;}}
 if(!approvalHolds.size){approvalObserver?.disconnect();approvalObserver=null;clearTimeout(approvalTimer);approvalTimer=null;}
}
function queueApprovalPaint(){if(!approvalPaintQueued){approvalPaintQueued=true;queueMicrotask(paintApprovalHolds);}}
function scheduleApprovalExpiry(){clearTimeout(approvalTimer);if(approvalHolds.size)approvalTimer=setTimeout(()=>{paintApprovalHolds();scheduleApprovalExpiry();},Math.max(0,Math.min(...[...approvalHolds.values()].map(h=>h.until))-Date.now()+5));}
window.addEventListener('scs-court-result-approved',event=>{const h=event.detail;if(!h?.row?.id||!h.row.tournament_id||!Number.isInteger(h.court)||h.court<1||h.owner!==approvalOwner()||document.hidden)return;const key=h.owner+'|'+(h.row.parent_key||h.row.tournament_id)+'|'+h.court;if(approvalHolds.get(key)?.row.id===h.row.id)return;approvalHolds.set(key,{...h,until:Date.now()+3000});if(!approvalObserver&&document.body){approvalObserver=new MutationObserver(queueApprovalPaint);approvalObserver.observe(document.body,{childList:true,subtree:true});}queueApprovalPaint();scheduleApprovalExpiry();});
const cardStatuses={ready:'Ready',waiting:'Not ready',playing:'In progress',approval:'Under approval',finished:'Finished'};
function knockoutStage(matches,match){if(!match)return 'Knockout';if(match.third)return 'Third place';if(match.final)return 'Final';const list=(matches||[]).filter(m=>!m.third),final=list.find(m=>m.final)||list.slice().sort((a,b)=>Number(b.round||0)-Number(a.round||0))[0];let current=match,distance=0;const seen=new Set();while(current&&final&&String(current.id)!==String(final.id)&&!seen.has(String(current.id))){seen.add(String(current.id));const source='W'+current.id;current=list.find(m=>String(m.a)===source||String(m.b)===source);distance++;}if(!current||!final||String(current.id)!==String(final.id))distance=Math.max(0,Number(final?.round||1)-Number(match.round||1));return distance===0?'Final':distance===1?'Semi-final':distance===2?'Quarter-final':'Round of '+Math.pow(2,distance+1);}
function cardScore(score){let sets=[];if(typeof score==='string')sets=[...score.matchAll(/(\d+)\s*[-–—:]\s*(\d+)/g)].map(m=>[m[1],m[2]]);else if(score){sets=(score.completedSets||score.sets||[]).map(s=>Array.isArray(s.score)?s.score:[s.a??s.left,s.b??s.right]).filter(s=>s.length===2&&s.every(n=>Number.isFinite(Number(n))));if(!score.finished&&Array.isArray(score.currentScore))sets.push(score.currentScore);if(!sets.length&&Array.isArray(score.currentScore))sets.push(score.currentScore);}return sets.map(s=>s.map(String));}
// Assigned court PINs: authorised read-only lookup; never persist secrets or fetch on scroll.
const courtPinReads=new Map();let courtPinQueued=false;
function courtPinContext(node){
 const event=node.dataset.courtPinEvent,key=node.dataset.courtPinMatch;
 const grant=window.SCSEventEditor?.proofForEvent?.(event);
 const row=window.SCSLiveMatches?.values?.().find(r=>!r.deleted&&r.tournament_id===event&&String(r.match_key)===key&&r.court&&['assigned','playing','submitted'].includes(r.status));
 if(!grant||!row)return null;
 return {event,key,grant,identity:JSON.stringify([grant.accountId,grant.clubId,grant.token,grant.accessToken,event,key,row.id,row.court])};
}
function hydrateCourtPins(){courtPinQueued=false;const now=Date.now();
 for(const [key,entry] of courtPinReads)if(!entry.pending&&entry.until<=now)courtPinReads.delete(key);
 document.querySelectorAll('[data-court-pin-event]').forEach(node=>{
  const output=node.querySelector('strong'),ctx=courtPinContext(node);if(!output)return;
  const show=value=>{if(output.textContent!==value)output.textContent=value;};
  if(!ctx){node.hidden=true;show('—');return;}node.hidden=false;
  let entry=courtPinReads.get(ctx.identity);
  if(!entry){entry={pending:true,until:0};courtPinReads.set(ctx.identity,entry);
   entry.promise=Promise.resolve().then(()=>SCSLiveMatches.password('get',ctx.event,ctx.key,undefined,ctx.grant)).then(result=>{
    const value=String(result?.password??'');entry.value=/^\d{1,2}$/.test(value)?value.padStart(2,'0'):'—';
   }).catch(()=>{entry.value='—';}).finally(()=>{entry.pending=false;entry.until=Date.now()+15000;});
  }
  if(!entry.pending){show(entry.value);return;}
  if(node._scsPinRead===entry)return;node._scsPinRead=entry;
  entry.promise.then(()=>{if(!node.isConnected)return;const current=courtPinContext(node);if(current?.identity!==ctx.identity){node.hidden=true;show('—');return;}show(entry.value);});
 });
}
function queueCourtPins(){if(!courtPinQueued){courtPinQueued=true;queueMicrotask(hydrateCourtPins);}}
function matchCard(o){if(!hasDetailedScore(o.scoreData||o.score)){o={...o,scoreboardAction:'',...(/^(view scoreboard|view score)$/i.test(o.actionLabel||'')?{action:'',cardAction:''}:{})};}const status=Object.hasOwn(cardStatuses,o.status)?o.status:'waiting',label=cardStatuses[status],pairs=o.pairs||[o.leftPlayers||[],o.rightPlayers||[]],names=[o.leftLabel||pairs[0]?.join(' / ')||o.left||'To be confirmed',o.rightLabel||pairs[1]?.join(' / ')||o.right||'To be confirmed'],sets=cardScore(o.score),scored=['playing','approval','finished'].includes(status),approved=status==='finished',winnerVisible=approved||status==='approval',winner=winnerVisible&&(o.winner==='left'||o.winner==='L')?0:winnerVisible&&(o.winner==='right'||o.winner==='R')?1:-1;
 const avatar='<span class="scs-status-player-avatar" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="7" r="4"/><path d="M5 21v-4a7 7 0 0 1 14 0v4Z"/></svg></span>';
 const players=i=>{const list=pairs[i]?.length?pairs[i]:String(names[i]).split(' / ');return list.map(name=>'<span class="scs-status-player">'+(o.playerRenderer?o.playerRenderer(name):avatar+'<span class="scs-status-player-name">'+esc(name)+'</span>')+'</span>').join('');};
 const menu=o.management&&status==='approval'?'<button type="button" class="scs-match-options" disabled aria-label="Match options locked during approval">⋯</button>':o.management&&status!=='finished'?'<button type="button" class="scs-match-options" data-match-options data-match-event="'+esc(o.management.tournamentId)+'" data-match-key="'+esc(o.management.matchKey)+'" data-match-courts="'+esc(JSON.stringify(o.management.courtNumbers||[]))+'" data-match-occupied="'+esc(JSON.stringify(o.management.occupiedCourts||[]))+'" data-match-origin-court="'+esc(o.management.originCourt)+'" aria-label="Match options" aria-haspopup="dialog">⋯</button>':'';
 const pin=o.management?.tournamentId&&o.management?.matchKey!=null&&status!=='finished'?'<span class="scs-court-scoring-pin" data-court-pin-event="'+esc(o.management.tournamentId)+'" data-court-pin-match="'+esc(o.management.matchKey)+'" hidden><small>Scoring PIN</small><strong>—</strong></span>':'';if(pin)queueCourtPins();
 const title=/-G\d+-\d+$|-KN\d*-\d+$/.test(String(o.number))?[o.number,o.stage].filter(Boolean).join(' · '):o.title||[o.eventTitle,o.stage,'Match '+o.number].filter(Boolean).join(' · '),team=i=>'<div class="scs-status-team scs-status-team-'+i+(winner===i?' is-winner':'')+'"><div class="scs-status-player-list">'+players(i)+'</div>'+(winner===i?' <span class="scs-status-trophy" role="img" aria-label="'+(approved?'Approved winner':'Submitted winner · Awaiting approval')+'">🏆</span>':'')+'<span class="scs-status-score" aria-label="'+(sets.length?'Score':'No score yet')+'">'+(scored?(sets.length?sets.map(s=>'<b>'+esc(s[i]??'–')+'</b>').join(''):status==='playing'?'<b>0</b>':'<b>–</b>'):'<b>–</b>')+'</span></div>';
 let note=o.note||'';if(!note)note=status==='ready'?'Court available':status==='waiting'?'Waiting for players or earlier results':status==='playing'?(o.court?'Court '+o.court:'Match in progress'):status==='approval'?'Submitted result':winner>=0?'Winner: '+names[winner]:'Approved result';
 const courtNumber=Number(o.court??o.management?.originCourt),hasCourt=Number.isInteger(courtNumber)&&courtNumber>0;
 const matchId=String(title).match(/(?:^|\s)([^\s·]+-(?:G\d+|KN\d*)-\d+)(?=$|\s|·)/i)?.[1];
 const courtTitle=esc(matchId||title);
 const compactPin=pin.replace(' hidden><small>',' style="flex-direction:row;align-items:center;gap:6px;background:transparent;padding:0;min-width:0" hidden><small style="font-size:.72rem;white-space:nowrap">').replace('<strong>—</strong>','<strong style="font-size:1.15rem;line-height:1.2">—</strong>');
 const courtHeader='<header class="scs-status-match-head scs-court-info-head" style="display:block;padding:0"><div style="display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px;background:var(--scs-ui-raised,var(--card,#16344a));padding:6px 8px;border-radius:8px 8px 0 0"><h3 style="min-width:0;font-size:1rem;line-height:1.25;margin:0">'+courtTitle+'</h3>'+(menu?'<span style="justify-self:end">'+menu+'</span>':'')+'</div><div style="display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:4px 8px;padding:6px 8px;border-bottom:1px solid var(--scs-ui-border,currentColor)"><strong style="font-size:1.1rem;line-height:1.2;color:var(--scs-ui-text,var(--text,inherit))">Court '+esc(courtNumber)+'</strong>'+compactPin+'<span class="scs-status-badge" style="grid-column:1/-1;background:transparent;border:0;box-shadow:none;padding:0;font-size:.7rem;line-height:1.2;justify-self:start">● '+label+'</span></div></header>';
 return '<article class="scs-status-match-card'+(o.className?' '+esc(o.className):'')+'" data-match-status="'+status+'"'+(o.attributes?' '+o.attributes:'')+(o.cardAction?' role="button" tabindex="0" '+o.cardAction:'')+'>'+(hasCourt?courtHeader:'<header class="scs-status-match-head'+(pin?' scs-has-court-pin':'')+'"><h3>'+esc(title).replace(/ · (Group [^·]+)$/, '<span class="scs-match-stage-subtitle">$1</span>')+'</h3>'+pin+'<span class="scs-status-badge">'+label+'</span>'+menu+'</header>')+'<div class="scs-status-match-teams">'+team(0)+'<div class="scs-status-versus"><span>vs</span></div>'+team(1)+'</div>'+(o.hideFooter||approved?'':'<footer class="scs-status-match-foot'+(status==='approval'&&o.scoreboardAction?' scs-approval-actions':'')+'">'+(status==='approval'&&o.scoreboardAction?'<button type="button" class="scs-approval-scoreboard" '+o.scoreboardAction+'>Scoreboard</button>':'<span>'+esc(note)+'</span>')+(o.action?'<button type="button" '+o.action+'>'+esc(o.actionLabel||'View result')+'</button>':'')+'</footer>')+'</article>';
}

// Upcoming fixtures alone use a compact disclosure; assigned courts keep matchCard.
function upcomingCard(o){
 const status=o.status==='ready'?'ready':'waiting',pairs=o.pairs||[],title=o.title||[o.eventTitle,o.stage,'Match '+o.number].filter(Boolean).join(' · '),left=o.leftLabel||pairs[0]?.join(' / ')||o.left||'To be confirmed',right=o.rightLabel||pairs[1]?.join(' / ')||o.right||'To be confirmed';
 return '<details class="scs-event-upcoming-card"'+(o.pendingMatchNumber!=null?' data-pending-match-number="'+esc(o.pendingMatchNumber)+'"':'')+'><summary class="scs-compact-match" data-match-state="'+status+'"><span class="scs-compact-match-copy"><strong>'+esc(title)+'</strong><small>'+esc(left+' vs '+right)+'</small>'+(o.note&&status==='waiting'?'<small class="scs-compact-reason">'+esc(o.note)+'</small>':'')+'</span><span class="scs-compact-badge">'+cardStatuses[status]+'</span><span class="scs-upcoming-chevron" aria-hidden="true">›</span></summary><div class="scs-event-upcoming-details">'+matchCard({...o,status})+'</div></details>';
}

function samePlayer(a,b){return String(a||'').trim().toLocaleLowerCase()===String(b||'').trim().toLocaleLowerCase()}
function serverMark(name,server){return server&&samePlayer(name,server)?'<span class="scs-tm-server-shuttle" title="Serving" aria-label="Serving">🏸</span>':''}
function playerRows(names,playerRenderer,server){return (names||[]).map(n=>'<span class="scs-tm-serving-player">'+(playerRenderer?playerRenderer(n):esc(n))+serverMark(n,server)+'</span>').join('')}
function playerIdentity(name,detail){
 const d=detail||{},v=Number(d.level),valid=Number.isInteger(v)&&v>=1&&v<=5;
 const gender=String(d.gender||'');
 const prefix=/female|woman|lady|women|^f$/i.test(gender)?'L':'M';
 const label=valid?'<span class="scs-team-level-pill scs-api-level-pill" data-level="'+v+'">'+prefix+v+'</span>':'';
 const club=String(d.subClub||d.club||'').trim();
 const color=String(d.accent||'#5279aa');
 const safeColor=/^#[0-9a-fA-F]{3,8}$/.test(color)?color:'#5279aa';
 const clubPill=club?'<span class="scs-team-inline-club-pill scs-api-subclub-pill" style="--pill-accent:'+safeColor+'">'+esc(club)+'</span>':'';
 return '<span class="scs-match-player-identity"><span class="scs-match-player-name">'+(window.ScsApi&&ScsApi.cards?ScsApi.cards.player(name,''):'<span class="scs-tm-shared-name">'+esc(name)+'</span>')+'</span>'+(label||clubPill?'<span class="scs-match-player-meta">'+label+clubPill+'</span>':'')+'</span>';
}
function court(o){
 if(o.match&&o.matchCards){const m=o.match;return matchCard({status:m.ready?'approval':m.started?'playing':'ready',title:[m.label?.startsWith(o.eventTitle+'-')?'':o.eventTitle,m.label||('Match '+o.number)].filter(Boolean).join(' · '),pairs:[m.left||[],m.right||[]],playerRenderer:o.playerRenderer,score:m.scoreData||m.score,winner:m.winner,court:o.number,note:m.ready?'Submitted result':'',hideFooter:!m.ready,action:m.ready?m.action:'',scoreboardAction:m.ready?m.scoreboardAction:'',actionLabel:m.ready?'Approve Result':'',koPasswordKey:m.koPasswordKey,management:m.management?{...m.management,originCourt:o.number}:null});}

 if(!o.match)return '<div class="scs-tm-court-card is-free"><div class="scs-tm-court-head"><strong>COURT '+o.number+'</strong><span>FREE</span></div><p>— Empty Court —</p></div>';
 let m=o.match;
 // Once scoring starts, keep each team's score beside that team. This is easier
 // to scan courtside than a combined "5 - 3" strip below both teams.
 if(m.score){return '<div class="scs-tm-court-card '+(m.ready?'is-ready ':'')+'scs-tm-court-result"'+(m.cardAction?' role="button" tabindex="0" '+m.cardAction:'')+'><div class="scs-tm-court-head"><strong>COURT '+o.number+'</strong><span>'+esc(m.status)+'</span></div><small>'+esc(m.label)+'</small>'+scoredBody({left:m.leftText||((m.left||[]).join(' / ')),right:m.rightText||((m.right||[]).join(' / ')),leftPlayers:m.left||[],rightPlayers:m.right||[],score:m.score,winner:m.winner,server:m.server,playerRenderer:o.playerRenderer})+(m.action?'<button type="button" class="'+(m.ready?'scs-tm-approve':'scs-tm-score-open')+'" '+m.action+'>'+esc(m.actionLabel)+'</button>':'')+'</div>';}
 return '<div class="scs-tm-court-card '+(m.ready?'is-ready':'')+'"'+(m.cardAction?' role="button" tabindex="0" '+m.cardAction:'')+'><div class="scs-tm-court-head"><strong>COURT '+o.number+'</strong><span>'+esc(m.status)+'</span></div><small>'+esc(m.label)+'</small><div class="scs-tm-court-teams"><b>'+playerRows(m.left,o.playerRenderer,m.server)+'</b><b>'+playerRows(m.right,o.playerRenderer,m.server)+'</b></div>'+(m.score?'<div class="scs-tm-court-score">'+esc(m.score)+'</div>':'')+(m.action?'<button type="button" class="'+(m.ready?'scs-tm-approve':'scs-tm-score-open')+'" '+m.action+'>'+esc(m.actionLabel)+'</button>':'')+(m.secondaryAction?'<button type="button" class="scs-tm-score-open" '+m.secondaryAction+'>'+esc(m.secondaryLabel)+'</button>':'')+'</div>';
}
function waiting(o){
 if(o.pendingDisclosure){const enabled=o.action&&!/^disabled/.test(o.action),status=o.matchStatus||(enabled?'ready':'waiting');return upcomingCard({status,title:[o.heading,o.number].filter(Boolean).join(' · '),left:o.left,right:o.right,playerRenderer:o.playerRenderer,note:status==='ready'?'Court available':o.label||'Waiting for earlier results',action:enabled?o.action:'',actionLabel:o.label||'Assign + Start',pendingMatchNumber:o.number});}
 if(!o.matchCards&&!o.assigned){const enabled=o.action&&!/^disabled/.test(o.action);return upcomingCard({status:o.matchStatus||(enabled?'ready':'waiting'),eventTitle:o.eventTitle,stage:o.heading,number:o.number,left:o.left,right:o.right,playerRenderer:o.playerRenderer,note:enabled?'Court available':/^disabled/.test(o.action||'')?'Start event first':o.label||'Waiting for players or earlier results',action:enabled?o.action:'',actionLabel:'Assign + Start'});}
 if(o.matchCards){const enabled=o.action&&!/^disabled/.test(o.action),status=o.matchStatus||(o.assigned||enabled?'ready':'waiting');return (o.assigned?matchCard:upcomingCard)({status,eventTitle:o.eventTitle,stage:o.heading,number:o.number,left:o.left,right:o.right,playerRenderer:o.playerRenderer,note:o.assigned?o.label:status==='ready'?'Court available':/^disabled/.test(o.action||'')?'Start event first':o.label||'Waiting for earlier results',action:enabled?o.action:'',actionLabel:o.label||'Assign + Start'});}

 return '<div class="scs-tm-waiting-match"><b>'+esc(o.number)+'</b><span>'+(o.heading?'<small>'+esc(o.heading)+'</small><br>':'')+esc(o.left)+' <em>vs</em> '+esc(o.right)+'</span>'+(o.action?'<button type="button" class="scs-tm-match-assign '+(o.assigned?'is-assigned':'')+'" '+o.action+'>'+esc(o.label)+'</button>':'<strong class="is-progress">'+esc(o.label)+'</strong>')+'</div>';
}
// One shared scored-match renderer. Completed, awaiting approval and Conduct Match reuse this exact body.
function scoredBody(o){
 const names=(v,fallback)=>Array.isArray(v)&&v.length?v:[fallback];
 const sets=String(o.score||'').split(/\s*\|\s*/).map(x=>x.match(/^\s*(\d+)\s*[-–—:]\s*(\d+)\s*$/)).filter(Boolean);
 const teamScore=i=>sets.length?sets.map(x=>x[i+1]).join(' | '):'';
 const current=sets.length?sets[sets.length-1]:null,leftLeading=!o.winner&&current&&Number(current[1])>Number(current[2]),rightLeading=!o.winner&&current&&Number(current[2])>Number(current[1]);
 const line=(team,raw,score,win,leading)=>'<div class="scs-tm-completed-team '+(o.winner==='left'||o.winner==='right'?(win?'is-winner ':'is-loser '):'is-pending ')+(leading?'is-leading':'')+'"><div class="scs-tm-completed-players">'+names(team,raw).map(n=>'<span class="scs-tm-serving-player">'+(o.playerRenderer?o.playerRenderer(n):'<span class="scs-tm-shared-player"><span class="scs-tm-ring-slot" data-tm-player="'+esc(n)+'"></span><span class="scs-tm-shared-name">'+esc(n)+'</span></span>')+serverMark(n,o.server)+'</span>').join('')+'</div>'+(score?'<strong class="scs-tm-completed-team-score">'+esc(score)+'</strong>':'')+'</div>';
 const winner=o.winner==='left'?o.left:o.winner==='right'?o.right:'';
 return '<div class="scs-tm-completed-content"><div class="scs-tm-completed-teams">'+line(o.leftPlayers,o.left,teamScore(0),o.winner==='left',leftLeading)+line(o.rightPlayers,o.right,teamScore(1),o.winner==='right',rightLeading)+'</div>'+(winner?'<div class="scs-tm-completed-winner"><span aria-hidden="true">🏆</span><span><small>Winner</small><b>'+esc(winner)+'</b></span></div>':'')+'</div>';
}
function completed(o){
 if(!hasDetailedScore(o.scoreData||o.score)){o={...o,scoreboardAction:'',...(/^(view scoreboard|view score)$/i.test(o.actionLabel||'')?{action:'',cardAction:''}:{})};}
 if(o.matchCards)return matchCard({status:o.matchStatus||'finished',eventTitle:o.eventTitle,stage:o.title,number:o.number,left:o.left,right:o.right,pairs:[o.leftPlayers||[],o.rightPlayers||[]],playerRenderer:o.playerRenderer,score:o.scoreData||o.score,winner:o.winner,action:o.action,scoreboardAction:o.scoreboardAction,actionLabel:o.actionLabel,cardAction:o.cardAction});

 const title=o.title||('Match '+esc(o.number));
 const action=o.action?'<button type="button" class="'+esc(o.actionClass||'scs-tm-score-open')+'" '+o.action+'>'+esc(o.actionLabel||'Continue')+'</button>':'';
 return '<article class="scs-tm-completed-row"'+(o.cardAction?' role="button" tabindex="0" '+o.cardAction:'')+'><div class="scs-tm-completed-title"><span class="scs-tm-completed-check">✓</span><b>'+esc(title)+'</b></div>'+scoredBody(o)+action+'</article>';
}

// Grouping belongs to the shared Match Center, not a second Group renderer.
// A groupIndex is supplied only by round-robin fixtures; knockout stays unchanged.
function waitingContent(items,ordered){
 if(ordered)return items.map(x=>typeof x==='string'?x:waiting(x)).join('');
 const groups=new Map(),parts=[];
 for(const item of items){
  if(typeof item==='string'||item.groupIndex==null){parts.push({plain:item});continue}
  const key=String(item.groupIndex);
  if(!groups.has(key)){const block={key,title:item.heading||('Group '+key),items:[]};groups.set(key,block);parts.push({group:block})}
  groups.get(key).items.push(item);
 }
 return parts.map(part=>{
  if(Object.prototype.hasOwnProperty.call(part,'plain'))return typeof part.plain==='string'?part.plain:waiting(part.plain);
  const g=part.group;
  return '<section class="scs-tm-group-fixtures scs-tm-group-tone-'+(Number(g.key)%8)+'"><h4>'+esc(g.title)+' <span>'+g.items.length+' matches</span></h4><div class="scs-tm-group-fixtures-list">'+g.items.map(x=>waiting({...x,heading:''})).join('')+'</div></section>';
 }).join('');
}
const assignmentExpanded=new Map();
function rememberAssignmentExpanded(key,open){assignmentExpanded.set(String(key),!!open);}
function assignmentDisclosure(body,count,key){return '<details class="scs-assignment-disclosure" data-assignment-disclosure="'+esc(key)+'" '+(assignmentExpanded.get(String(key))?'open ':'')+'ontoggle="if(this.isConnected)SCSSharedMatchCenter.rememberAssignmentExpanded(this.dataset.assignmentDisclosure,this.open)"><summary onclick="SCSSharedMatchCenter.rememberAssignmentExpanded(this.parentElement.dataset.assignmentDisclosure,!this.parentElement.open)"><span>To be assigned</span><b>'+count+'</b></summary><div class="scs-assignment-disclosure-body">'+(body||'<p class="scs-tm-live-empty">No matches in this category.</p>')+'</div></details>';}
function panel(o){
 if(o.matchCards){o={...o,courts:(o.courts||[]).map(x=>({...x,match:x.match?{...x.match,management:x.match.management?{...x.match.management,courtNumbers:o.courtNumbers||(o.courts||[]).map(c=>Number(c.number)),occupiedCourts:(o.courts||[]).filter(c=>c.match).map(c=>Number(c.number))}:null}:null,matchCards:true,eventTitle:o.eventTitle})),waiting:(o.waiting||[]).map(x=>typeof x==='string'?x:{...x,matchCards:true,eventTitle:o.eventTitle}),underApproval:(o.underApproval||[]).map(x=>({...x,matchCards:true,matchStatus:'approval',eventTitle:o.eventTitle})),completed:(o.completed||[]).map(x=>({...x,matchCards:true,matchStatus:'finished',eventTitle:o.eventTitle}))};}
 const items=o.courts||[],numbers=Array.isArray(o.courtNumbers)?o.courtNumbers:items.length?items.map(c=>c.number):Array.from({length:Math.max(0,Number(o.courtCount)||0)},(_,i)=>i+1),count=numbers.length,wait=o.waiting||[],review=o.underApproval||[],done=o.completed||[];
 const attrs=o.attrs||{};
 const btn=(label,attr,cls)=>'<button type="button" '+attr+(cls?' class="'+cls+'"':'')+'>'+label+'</button>';
 const chooser=o.assigning?'<div class="scs-tm-court-select"><strong>Assign Match '+esc(o.assigning)+' — Choose court</strong><div class="scs-tm-court-options">'+numbers.map(n=>{const g=items.find(x=>x.number===n),m=g&&g.match,locked=m&&(m.started||m.ready);return btn('Court '+n+' · '+(locked?'In Progress':m?'Replace '+esc(m.label):'Free'),(locked?'disabled ':'')+attrs.choose(n))}).join('')+'</div>'+btn('Cancel',attrs.cancel)+'</div>':'';
 const tabs=[['waiting','Waiting',wait.length],['approval','Under Approval',review.length],['completed','Completed',done.length]];if(!o.hideRanking)tabs.push(['ranking','Ranking',null]);
 const requested=['waiting','approval','completed','ranking'].includes(o.tab)?o.tab:'waiting';
 const current=tabs.some(([id,,n])=>id===requested&&(n===null||n>0))?requested:(tabs.find(([,,n])=>n===null||n>0)||tabs[0])[0];
 if(o.matchCards){
  const visibleWait=wait.filter(m=>!m.assigned);
  const identity=(a,b)=>JSON.stringify([a||[],b||[]]);
  const represented=new Set(items.filter(c=>c.match).map(c=>identity(c.match.left,c.match.right)));
  const remainingReview=review.filter(m=>!represented.has(identity(m.leftPlayers,m.rightPlayers)));
  const section=(title,body,n)=>'<section class="scs-event-match-section"><h3>'+title+' · '+n+'</h3>'+(body||'<p class="scs-tm-live-empty">No matches in this category.</p>')+'</section>';
  return '<section class="scs-tm-live-center"><section class="scs-assignment-control-card"><div class="scs-tm-live-center-head"><div><h3>Event courts</h3><p>Shared across this event’s stages</p></div><div class="scs-tm-court-picker scs-tm-live-count">'+btn('−',attrs.change(-1))+'<b>'+count+'</b>'+btn('+',attrs.change(1))+'</div></div></section>'+chooser+
   '<section data-unified-event-courts><h3>Courts · '+count+'</h3>'+numbers.map(n=>{const item=items.find(c=>Number(c.number)===Number(n))||{number:n};return '<section class="scs-unified-court-slot" data-unified-court="'+n+'" data-current-match="'+!!item.match+'" data-scs-approval-scope="'+esc(approvalScope(o.approvalScope))+'" data-scs-approval-court="'+n+'">'+court(item)+'</section>';}).join('')+'</section>'+
   (remainingReview.length?section('Submitted results without a court',remainingReview.map(completed).join(''),remainingReview.length):'')+
   assignmentDisclosure(waitingContent(visibleWait.map(m=>typeof m==='string'?m:{...m,pendingDisclosure:true}),o.orderedWaiting),visibleWait.length,o.assignmentKey||o.eventTitle||'event')+'</section>';
 }
 const shell='<section class="scs-tm-live-center"><div class="scs-tm-live-center-head"><div><small>LIVE TOURNAMENT</small><h3>Courts &amp; Match Assignment</h3></div><div class="scs-tm-court-picker scs-tm-live-count">'+btn('−',attrs.change(-1))+'<b>'+count+'</b>'+btn('+',attrs.change(1))+'</div></div><div class="scs-tm-live-courts">'+numbers.map(n=>{const c=items.find(x=>x.number===n);return court(c||{number:n})}).join('')+'</div>'+chooser;
 if(o.upcomingOnly)return shell+'<details class="scs-tm-upcoming" open><summary><span>Upcoming</span><b>'+wait.length+'</b></summary><div class="scs-tm-upcoming-content">'+(waitingContent(wait,o.orderedWaiting)||'<div class="scs-tm-live-empty">No upcoming matches.</div>')+'</div></details></section>';
 return shell+'<div class="scs-tm-live-tabs">'+tabs.map(([id,label,n])=>btn(label+(n===null?'':' <b>'+n+'</b>'),n===0?'disabled aria-disabled="true" style="opacity:.38;cursor:not-allowed;pointer-events:none"':attrs.tab(id),(current===id?'active ':'')+(n===0?'scs-tm-tab-disabled':''))).join('')+'</div>'+(current==='ranking'?(o.ranking||'<div class="scs-tm-live-empty">Ranking updates from approved results.</div>'):current==='approval'?(review.map(completed).join('')||'<div class="scs-tm-live-empty">No matches awaiting approval.</div>'):current==='completed'?(done.map(completed).join('')||'<div class="scs-tm-live-empty">No approved matches yet.</div>'):(waitingContent(wait,o.orderedWaiting)||'<div class="scs-tm-live-empty">No matches awaiting play.</div>'))+'</section>';
}
window.SCSSharedMatchCenter={hasDetailedScore,approvalScope,rememberAssignmentExpanded,assignmentDisclosure,matchCard,upcomingCard,knockoutStage,cardScore,court,waiting,completed,panel,playerIdentity};
})();

/* Organizer actions for assigned tournament matches; ordinary rounds do not use these controls. */
(function(){'use strict';if(window.SCSMatchActions)return;let active=null;
function element(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function close(dialog=active){if(!dialog)return;dialog.closed=true;dialog.overlay.remove();if(active===dialog)active=null;if(dialog.origin?.isConnected)dialog.origin.focus();}
function button(text,run,cls){const n=element('button',text,cls);n.type='button';n.onclick=run;return n;}
function feedback(text){const note=element('p',text,'scs-match-action-toast');note.setAttribute('role','status');document.body.append(note);setTimeout(()=>note.remove(),4500);}
async function refreshViews(){await Promise.allSettled([window.SCSTournamentScores?.refresh?.(),window.SCSCourtCenter?.refreshTournamentState?.()]);}
function view(d,title){d.title.textContent=title;d.body.replaceChildren();d.status.textContent='';return d.body;}
function back(d){d.body.append(button('Back',()=>options(d),'scs-match-action-secondary'));}
async function run(d,operation,fields){if(d.busy)return;const latest=SCSLiveMatches.values().find(m=>m.id===d.match.id);if(['submitted','approved'].includes(latest?.status||d.match.status)){d.status.textContent='Result submitted · Match changes are locked.';return;}d.busy=true;d.status.textContent='Saving on this device, then sending…';d.panel.setAttribute('aria-busy','true');const disabled=[...d.body.querySelectorAll('button,input')].map(n=>[n,n.disabled]);disabled.forEach(([n])=>n.disabled=true);try{const result=await SCSTournamentLocal.manageLiveMatch(d.match,operation,fields);if(operation==='manual'){if(result?.status!=='approved')throw Error('Approval not confirmed. Retry Sync.');if(!d.closed){close(d);feedback('Result approved');}refreshViews().catch(()=>{});}else{await refreshViews();if(!d.closed){close(d);feedback(operation==='unassign'?'Match unassigned · Score kept':'Match moved to Court '+result.court);}}}catch(error){if(!d.closed)d.status.textContent=error.code==='MATCH_CHANGED'?'This match changed. Close and reopen Match options to review its latest result.':error.message||'Change saved locally; sync is pending.';}finally{d.busy=false;d.panel.removeAttribute('aria-busy');if(!d.closed)disabled.forEach(([n,was])=>n.disabled=was);}}
function options(d){const body=view(d,'Match options');body.append(element('p',(window.ScsApi?.matchNumbers?.remote(d.match)||(d.match.event.title||'Tournament')+' · Match '+d.match.match_key),'scs-match-action-caption'),element('p',d.match.data.pair1.join(' / ')+' vs '+d.match.data.pair2.join(' / ')),button('Reassign',()=>reassign(d),'scs-match-action-primary'),button('Unassign',()=>unassign(d),'scs-match-action-danger'),button('Mark winner',()=>manual(d),'scs-match-action-primary'));}
function reassign(d){const body=view(d,'Reassign match'),numbers=d.ref.courtNumbers?.length?d.ref.courtNumbers:d.match.event.courtNumbers||[],localBusy=new Set((d.ref.occupiedCourts||[]).filter(n=>Number(n)!==Number(d.ref.originCourt)));body.append(element('p','Choose a free court. Any recorded score will be kept.'));const rows=SCSLiveMatches.values(),grid=element('div',undefined,'scs-match-action-courts');for(const number of numbers){const n=Number(number),current=n===Number(d.match.court),occupied=localBusy.has(n)||rows.some(m=>m.id!==d.match.id&&m.parent_key===d.match.parent_key&&Number(m.court)===n&&['assigned','playing','submitted'].includes(m.status));const b=button('Court '+n+(current?' · Current':occupied?' · Occupied':''),()=>run(d,'reassign',{court:n,courtNumbers:numbers}),'scs-match-action-primary');b.disabled=current||occupied;grid.append(b);}body.append(grid);back(d);}
function unassign(d){const body=view(d,'Unassign match');body.append(element('p','Remove this match from Court '+d.match.court+'? Any recorded score will be kept. It will leave Scoreboard until assigned again.'),button('Unassign match',()=>run(d,'unassign',{}),'scs-match-action-danger'));back(d);}
// Resolve the same frozen match rules used by the live Scoreboard.
function manualScoringRules(match){
 const saved=match.data?.score,event=match.event||{},source=Array.isArray(saved?.setRules)?saved:event.scoringRules;
 const count=Number(source?.matchSets);
 if(![1,3].includes(count)||!Array.isArray(source?.setRules)||source.setRules.length<count)throw Error('Match scoring rules are unavailable. Refresh the event before entering a result.');
 const pickleball=(saved?.sport||event.sport||source.sport||window.SCSSportContext?.sport)==='pickleball';
 const setRules=source.setRules.slice(0,count).map(r=>{
  const win=Number(r?.win),max=Number(r?.max);
  if(!Number.isSafeInteger(win)||win<1||(!pickleball&&(!Number.isSafeInteger(max)||max<win)))throw Error('Invalid match scoring rules. Refresh the event before entering a result.');
  return {win,max};
 });
 return {count,needed:count===3?2:1,setRules,pickleball};
}
// A final score must be a legal stopping point, not just a higher score.
function manualSetWinner(scores,rule,setNo,pickleball=false){
 const label='Set '+setNo+': ',hi=Math.max(...scores),lo=Math.min(...scores);
 if(scores.length!==2||scores.some(n=>!Number.isSafeInteger(n)||n<0))throw Error(label+'Enter a whole number for both teams.');
 if(hi===lo)throw Error(label+'A completed set cannot finish with tied scores.');
 if(!pickleball&&hi>rule.max)throw Error(label+'Maximum score is '+rule.max+'.');
 const won=(a,b)=>(a>=rule.win&&a-b>=2)||(!pickleball&&a>=rule.max);
 if(!won(hi,lo))throw Error(label+(hi<rule.win?'Winning score must reach '+rule.win+'.':'Win by 2'+(!pickleball?' or reach '+rule.max:'')+'.'));
 if(won(hi-1,lo))throw Error(label+'The set should have finished at an earlier score.');
 return scores[0]>scores[1]?0:1;
}
function manualMatchResult(values,rules){
 const sets=[],wins=[0,0];
 for(let i=0;i<rules.count;i++){
  const pair=values[i];
  if(pair.every(v=>v==='')){
   if(wins.some(n=>n>=rules.needed))continue;
   throw Error('Enter scores for Set '+(i+1)+'.');
  }
  if(wins.some(n=>n>=rules.needed))throw Error('Leave unused sets blank after the match is decided.');
  const scores=pair.map(v=>v===''?NaN:Number(v)),side=manualSetWinner(scores,rules.setRules[i],i+1,rules.pickleball);
  wins[side]++;sets.push(scores);
 }
 const side=wins.findIndex(n=>n===rules.needed);
 if(side<0)throw Error('Enter the remaining set to decide the match.');
 return {sets,winner:side===0?'L':'R',side,wins};
}
function manual(d){
 const body=view(d,'Enter match result'),form=element('form',undefined,'scs-manual-result-form');let rules;
 try{rules=manualScoringRules(d.match);}catch(error){body.append(element('p',error.message,'scs-manual-result-intro'));back(d);return;}
 const {count,setRules,pickleball}=rules,names=[d.match.data.pair1.join(' / '),d.match.data.pair2.join(' / ')],existing=d.match.data.score?.completedSets||[],inputs=[];
 const describe=r=>r.win+' pts'+(pickleball?' · win by 2':r.max===r.win?' · no deuce':' · win by 2 · max '+r.max);
 body.append(element('p',(count===1?'1 set · '+describe(setRules[0]):'Best of 3 · '+setRules.map((r,i)=>'Set '+(i+1)+': '+describe(r)).join(' | ')),'scs-manual-result-intro'));
 const teams=element('div',undefined,'scs-manual-result-teams');names.forEach((name,i)=>{const card=element('div');card.append(element('small','Team '+(i===0?'A':'B')),element('strong',name));teams.append(card);});form.append(teams);
 const table=element('div',undefined,'scs-manual-result-grid');for(let i=0;i<count;i++){const row=element('div',undefined,'scs-manual-result-row');row.append(element('span','Set '+(i+1)+(count===3&&i===2?' · if needed':'')));const pair=[];for(let side=0;side<2;side++){const input=document.createElement('input');input.type='number';input.min='0';input.max=String(pickleball?999:setRules[i].max);input.step='1';input.inputMode='numeric';input.setAttribute('aria-label','Set '+(i+1)+' score for Team '+(side===0?'A':'B'));const old=existing[i]?.score?.[side];if(old!==undefined)input.value=String(old);row.append(input);pair.push(input);}inputs.push(pair);table.append(row);}form.append(table);
 const result=element('div',undefined,'scs-manual-result-summary');result.setAttribute('role','status');result.setAttribute('aria-live','polite');const heading=element('small','Automatic result'),winnerName=element('strong','Enter scores to determine the winner.'),detail=element('span');result.append(heading,winnerName,detail);form.append(result,element('p','The result will await tournament approval.','scs-manual-result-approval'));
 const actions=element('div',undefined,'scs-manual-result-actions'),cancel=button('Back',()=>options(d),'scs-match-action-secondary'),save=element('button','Save & approve','scs-match-action-primary');save.type='submit';actions.append(cancel,save);form.append(actions);form.noValidate=true;
 function calculate(){return manualMatchResult(inputs.map(pair=>pair.map(n=>n.value.trim())),rules); }
 function preview(){try{const value=calculate();winnerName.textContent='🏆 '+names[value.side];detail.textContent=count===3?'Wins '+value.wins[value.side]+'–'+value.wins[1-value.side]+' in sets':'Wins '+value.sets[0][value.side]+'–'+value.sets[0][1-value.side];result.classList.add('is-decided');save.disabled=false;}catch(error){winnerName.textContent='Winner not decided';detail.textContent=error.message;result.classList.remove('is-decided');save.disabled=true;}d.status.textContent='';}
 form.oninput=preview;form.onsubmit=event=>{event.preventDefault();try{const {sets,winner}=calculate();run(d,'manual',{sets,winner});}catch(error){d.status.textContent=error.message;}};body.append(form);preview();
}
async function open(ref,origin){if(active)close();const overlay=element('div',undefined,'scs-court-popup-overlay scs-match-action-overlay'),panel=element('section',undefined,'scs-court-popup scs-match-action-dialog'),header=element('header'),title=element('h3','Match options'),closeButton=button('×',()=>close(dialog),'scs-match-action-close'),body=element('div',undefined,'scs-match-action-body'),status=element('p','Loading confirmed match…','scs-match-action-status');closeButton.setAttribute('aria-label','Close match options');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','Match options');if(ref.editorEventId)panel.dataset.editorEventId=ref.editorEventId;status.setAttribute('role','status');header.append(title,closeButton);panel.append(header,body,status);overlay.append(panel);const dialog={overlay,panel,title,body,status,ref,origin,closed:false,busy:false};active=dialog;overlay.onclick=e=>{if(e.target===overlay)close(dialog);};overlay.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();close(dialog);}if(e.key==='Tab'){const focus=[...panel.querySelectorAll('button:not(:disabled),input:not(:disabled)')],first=focus[0],last=focus.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}};document.body.append(overlay);closeButton.focus();try{let rows;try{rows=await SCSLiveMatches.refresh(true);}catch(error){rows=SCSLiveMatches.values();if(!rows.length)throw error;}if(dialog.closed)return;const match=rows.find(m=>m.tournament_id===ref.tournamentId&&String(m.match_key)===String(ref.matchKey));if(!match)throw Error('This assignment is still waiting to publish. Sync the match first.');if(['submitted','approved'].includes(match.status))throw Error('Result submitted · Match changes are locked.');if(!match.court||!['assigned','playing','submitted'].includes(match.status))throw Error('This match is no longer assigned. Refresh the event.');dialog.match=match;options(dialog);}catch(error){if(!dialog.closed)status.textContent=error.message||'Could not load the match. Refresh and retry.';}}
document.addEventListener('click',event=>{const control=event.target.closest?.('[data-match-options]');if(!control||control.disabled||control.closest('[data-match-status="approval"]'))return;event.preventDefault();event.stopPropagation();let courts=[],occupied=[];try{courts=JSON.parse(control.dataset.matchCourts||'[]');occupied=JSON.parse(control.dataset.matchOccupied||'[]');}catch(_){}open({tournamentId:control.dataset.matchEvent,matchKey:control.dataset.matchKey,courtNumbers:courts,occupiedCourts:occupied,originCourt:Number(control.dataset.matchOriginCourt)},control);});
window.SCSMatchActions={open,close};
})();
