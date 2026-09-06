(function(){
  function value(id){var e=document.getElementById(id);return e?String(e.textContent||'').trim():'';}
  function count(valueText){var match=String(valueText||'').match(/\d+/);return match?Number(match[0]):0;}
  function available(id){var e=document.getElementById(id);return !!(e&&!e.hidden&&value(id));}
  window.v3HomeRefresh=function(){
    var club=value('simpleSlotClubName');if(!club||club==='Club')club=value('vctName');
    var clubOut=document.getElementById('v3ClubName');if(clubOut)clubOut.textContent=club&&club!=='No club selected'?club:'SCS home';
    var next=value('simpleSlotNext'),pending=value('simpleSlotPending'),pendingTotal=count(pending),hasNext=available('simpleSlotNext')&&next.length>5,hasPending=available('simpleSlotPending')&&pendingTotal>0;
    var nextCard=document.getElementById('v3UpcomingCard'),approvalCard=document.getElementById('v3ApprovalCard');if(nextCard)nextCard.hidden=!hasNext;if(approvalCard)approvalCard.hidden=!hasPending;
    var nextCount=document.getElementById('v3UpcomingCount'),approvalCount=document.getElementById('v3ApprovalCount');if(nextCount)nextCount.textContent=hasNext?'1':'0';if(approvalCount)approvalCount.textContent=String(pendingTotal);
    var approvalTitle=document.getElementById('v3ApprovalTitle'),upcomingTitle=document.getElementById('v3UpcomingTitle');if(approvalTitle)approvalTitle.textContent=pending||'Pending approvals';if(upcomingTitle)upcomingTitle.textContent=next.replace(/^Next:\s*/i,'')||'Next session';
    var hubName=document.getElementById('v3MyHubName'),hubClubs=document.getElementById('v3MyHubClubs'),hubSlots=document.getElementById('v3MyHubSlots');if(hubName)hubName.textContent=value('simpleMyNickname')||'Profile and activity';if(hubClubs)hubClubs.textContent=String(count(value('welcomePlayerClubs')));if(hubSlots)hubSlots.textContent=String(count(value('welcomePlayerBookedSlots')));
  };
  window.v3ToggleCard=function(id){var card=document.getElementById(id);if(!card)return;var open=!card.classList.contains('is-open');card.classList.toggle('is-open',open);var head=card.querySelector('.v3-fold-head');if(head)head.setAttribute('aria-expanded',open?'true':'false');};
  window.v3ToggleActions=function(force){var backdrop=document.getElementById('v3ActionBackdrop'),button=document.getElementById('v3AddButton');if(!backdrop)return;var open=typeof force==='boolean'?force:backdrop.hidden;backdrop.hidden=!open;if(button)button.setAttribute('aria-expanded',open?'true':'false');};
  window.v3OpenUpcomingSlot=function(){var source=document.getElementById('simpleSlotNext');if(source&&source.dataset.slotId&&typeof welcomeOpenVaultSlot==='function')welcomeOpenVaultSlot(source.dataset.slotId);else{welcomeSelectWorkspace('vault');welcomeContinueWorkspace();}};
  window.v3RunAction=function(action){v3ToggleActions(false);if(action==='invite'&&typeof scsOpenClubInvite==='function')return scsOpenClubInvite();if(action==='join'&&typeof welcomeOpenViewerShortcut==='function')return welcomeOpenViewerShortcut('joinClubPage',null);if(action==='slot'&&typeof scsGuideOpenCreateSlot==='function')return scsGuideOpenCreateSlot();if(action==='round'){welcomeSelectWorkspace('organiser');return welcomeContinueWorkspace();}if(action==='members'&&typeof homeGo==='function'){if(typeof closeModeSheet==='function')closeModeSheet();return homeGo('vaultRegisterPage',null);}};
  function init(){v3HomeRefresh();var sourceRoot=document.querySelector('#modeSelectOverlay .welcome-shell');if(sourceRoot)new MutationObserver(function(){clearTimeout(window.__v3RefreshTimer);window.__v3RefreshTimer=setTimeout(v3HomeRefresh,80);}).observe(sourceRoot,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','style']});setTimeout(v3HomeRefresh,700);setTimeout(v3HomeRefresh,2200);}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
