/* V949: tournament workspaces and their dialogs end above fixed navigation. */
(function(){
 'use strict';
 const roots='#scsTournamentOverlay,#scsGroupTournament,#scsTeamTournament,#scsTournamentManager,#scsTournamentContinue,#scsTournamentTypePicker,#scsTournamentLive';
 const bars='.scs-tm-bottom-nav,.scs-tmgr-bottom-nav';
 const headers='#scsTournamentPersistentHeader,#scsPracticeSharedHeader';
 const tabsSelector='[data-tournament-home-tabs]';
 const structural=roots+','+headers+','+bars+','+tabsSelector;
 // Geometry is cached for the active structure, not for each scroll frame.
 let viewportKey='',lastStructure='',forceMeasure=true,frame=0,refreshCount=0,cacheHits=0;
 const ids=new WeakMap();let serial=0;
 function id(el){if(!ids.has(el))ids.set(el,++serial);return ids.get(el);}
 function flags(el){return [id(el),el.hidden,el.className,el.style.display,el.style.visibility,el.dataset.rev1HomeView,el.dataset.assistOnly,el.dataset.eventManagerPage,el.dataset.pageTitle,el.dataset.eventName,el.dataset.eventIdentity,el.dataset.scsEventThemeKey,el.style.position,el.style.top,el.style.bottom,el.style.transform].join(':');}
 function viewportSignature(){const v=window.visualViewport;return [innerWidth,innerHeight,v?.width||innerWidth,v?.height||innerHeight].join('|');}
 function viewportChanged(){const key=viewportSignature();if(key===viewportKey)return;viewportKey=key;forceMeasure=true;schedule();}
 const observed=new Set();let wanted=null;
 const dimensions=new WeakMap();
 const resize=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{let changed=false;for(const entry of entries){const box=entry.borderBoxSize?.[0],key=box?box.inlineSize+'|'+box.blockSize:entry.contentRect.width+'|'+entry.contentRect.height;const before=dimensions.get(entry.target);dimensions.set(entry.target,key);if(before!==undefined&&before!==key)changed=true;}if(changed){forceMeasure=true;schedule();}}):null;
 const attributes=new MutationObserver(()=>schedule());let tracked=new Set();
 function structure(){const nodes=[...document.querySelectorAll(roots+','+headers+','+bars+','+tabsSelector)];const key=nodes.map(el=>flags(el)+(el.matches(roots)?':'+Array.from(el.children).map(id).join(','):'')).join('|');
  // Observe only actual workspace roots and chrome, not the page's score/card DOM.
  const next=new Set([document.body,document.documentElement,...nodes]);if(next.size!==tracked.size||[...next].some(el=>!tracked.has(el))){attributes.disconnect();for(const el of next)attributes.observe(el,{attributes:true,attributeFilter:['style','class','hidden','data-rev1-home-view','data-assist-only','data-event-manager-page','data-page-title','data-event-name','data-event-identity','data-scs-event-theme-key']});tracked=next;}
  return key+'|'+flags(document.body)+'|'+flags(document.documentElement);
 }
 function layoutMutation(m){const target=m.target;if(target.nodeType!==1)return false;if(target.matches(roots))return true;
  return [...m.addedNodes,...m.removedNodes].some(n=>n.nodeType===1&&(n.matches(structural)||n.querySelector(structural)));
 }
 function visible(el){if(!el||el.hidden||!el.getClientRects().length)return false;const style=getComputedStyle(el);return style.display!=='none'&&style.visibility!=='hidden';}
 function watch(el){if(!el||!resize)return;wanted?.add(el);if(!observed.has(el)){observed.add(el);resize.observe(el);}}
 function set(el,key,value){const next=Math.round(value)+'px';if(el.style.getPropertyValue(key)!==next)el.style.setProperty(key,next);}
 function refresh(){
  if(frame){cancelAnimationFrame(frame);frame=0;}
  const viewportNow=viewportSignature();if(viewportNow!==viewportKey){viewportKey=viewportNow;forceMeasure=true;}
  const key=structure();if(!forceMeasure&&key===lastStructure){cacheHits++;return;}forceMeasure=false;
  refreshCount++;wanted=new Set();
  window.scsRefreshTournamentHeader?.();window.ScsApi?.eventIdentity?.refreshHeader();
  const viewport=window.visualViewport;
  const screenBottom=Math.min(innerHeight,viewport?viewport.offsetTop+viewport.height:innerHeight);
  let top=viewport?.offsetTop||0;
  document.querySelectorAll('#scsTournamentPersistentHeader,#scsPracticeSharedHeader').forEach(header=>{watch(header);if(visible(header))top=Math.max(top,header.getBoundingClientRect().bottom);});
  let globalBottom=innerHeight-screenBottom;
  document.querySelectorAll(roots).forEach(root=>{
   if(!visible(root))return;
   if(root.matches('#scsTournamentOverlay,#scsGroupTournament,#scsTeamTournament')){
    let content=root.querySelector(':scope > [data-scs-workspace-content]');
    if(!content){content=document.createElement('div');content.dataset.scsWorkspaceContent='';root.prepend(content);}
    // Keep the same navigation nodes/handlers outside the clipped scrolling pane.
    for(const child of Array.from(root.children)){
     if(child===content||child.matches(bars)||child.matches('[data-tournament-home-tabs]')||getComputedStyle(child).position==='fixed')continue;
     content.append(child);
    }
    if(!root.classList.contains('scs-workspace-shell'))root.classList.add('scs-workspace-shell');
   }
   let edge=screenBottom;
   root.querySelectorAll(bars).forEach(bar=>{watch(bar);if(visible(bar)&&getComputedStyle(bar).position==='fixed')edge=Math.min(edge,bar.getBoundingClientRect().top);});
   const bottom=Math.max(0,innerHeight-edge);globalBottom=Math.max(globalBottom,bottom);
   set(root,'--scs-workspace-bottom',bottom);set(root,'--scs-workspace-top',top);
   // Content coordinates are relative to a full-viewport shell, never a legacy header offset.
   const tabs=root.querySelector('[data-tournament-home-tabs]');
   if(tabs&&root.classList.contains('scs-workspace-shell')){if(tabs.parentElement!==root)root.append(tabs);watch(tabs);set(tabs,'top',top);}
   const tabHeight=tabs&&visible(tabs)?tabs.getBoundingClientRect().height:0;
   if(root.classList.contains('scs-workspace-shell')){for(const [key,value] of [['top','0px'],['left','0px'],['right','0px']])if(root.style.getPropertyValue(key)!==value||root.style.getPropertyPriority(key)!=='important')root.style.setProperty(key,value,'important');}
   const content=root.querySelector(':scope > [data-scs-workspace-content]');if(content)set(content,'top',top+tabHeight);
   if(!root.hasAttribute('data-scs-workspace-bounded'))root.setAttribute('data-scs-workspace-bounded','');
  });
  for(const el of observed)if(!wanted.has(el)){resize?.unobserve(el);observed.delete(el);dimensions.delete(el);}wanted=null;
  set(document.documentElement,'--scs-workspace-bottom',globalBottom);set(document.documentElement,'--scs-workspace-top',top);lastStructure=structure();
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(refresh);}
 function init(){viewportKey=viewportSignature();refresh();const observer=new MutationObserver(changes=>{if(changes.some(layoutMutation))schedule();});observer.observe(document.body,{subtree:true,childList:true});window.addEventListener('resize',viewportChanged,{passive:true});window.visualViewport?.addEventListener('resize',viewportChanged,{passive:true});}
 window.SCSWorkspaceBounds=Object.freeze({stats:()=>({observed:observed.size,refreshes:refreshCount,cacheHits}),refresh:schedule,commit(){refresh();}});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
