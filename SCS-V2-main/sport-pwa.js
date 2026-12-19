/* V928: root welcome chooses a sport; each sport app owns its workspace. */
(function(){
 'use strict';
 function refresh(){
  const context=window.SCSSportContext,sport=context?.sport,name=sport==='pickleball'?'Pickleball':'Badminton';
  if(sport){
   const heading=document.getElementById('scsRoleChooserTitle');
   if(heading&&heading.textContent!=='Welcome to SCS '+name)heading.textContent='Welcome to SCS '+name;
   const subtitle=document.querySelector('.scs-role-brand>span');
   if(subtitle&&subtitle.textContent!==name+' Club Scheduler')subtitle.textContent=name+' Club Scheduler';
   const panel=document.querySelector('#joinClubPage .clubs-page-tabs');
   if(panel&&!document.getElementById('scsSportClubHelp')){
    const info=document.createElement('p');info.id='scsSportClubHelp';info.className='scs-sport-club-help';
    info.textContent='Showing '+name+' clubs only.';panel.after(info);
   }
  }else if(!context?.appModule||context.appModule==='shared'){
   const auth=document.getElementById('authWelcome');
   if(auth&&!document.getElementById('scsAuthSportAppLinks')){
    const nav=document.createElement('nav');nav.id='scsAuthSportAppLinks';nav.className='scs-sport-app-links';nav.setAttribute('aria-label','Choose an SCS app');
    for(const sport of ['badminton','pickleball']){const a=document.createElement('a');a.href=new URL(sport+'/?sso=1',document.baseURI).href;a.dataset.sport=sport;a.textContent=sport==='badminton'?'Badminton':'Pickleball';nav.append(a);}
    const buttons=auth.querySelector('.auth-welcome-btns');if(buttons)buttons.before(nav);else auth.append(nav);
   }
   const host=document.querySelector('.scs-welcome-content');
   if(host&&!document.getElementById('scsSportChooserHelp')){
    const help=document.createElement('p');help.id='scsSportChooserHelp';help.className='scs-sport-chooser-help';help.textContent='Choose a sport.';
    host.querySelector('.scs-welcome-tagline')?.after(help);
   }
   if(host&&!document.getElementById('scsSportAppLinks')){
    const nav=document.createElement('nav');nav.id='scsSportAppLinks';nav.className='scs-sport-app-links';nav.setAttribute('aria-label','SCS apps');
    for(const sport of ['badminton','pickleball']){const a=document.createElement('a');a.href=new URL(sport+'/?sso=1',document.baseURI).href;a.dataset.sport=sport;a.textContent=sport==='badminton'?'Badminton':'Pickleball';nav.append(a);}
    host.querySelector('.scs-role-sport-picker')?.after(nav);
   }
   for(const nav of document.querySelectorAll('#scsSportAppLinks,#scsAuthSportAppLinks')){for(const a of nav.querySelectorAll('a')){if(!['badminton','pickleball'].includes(a.dataset.sport)){a.remove();continue;}const label=a.dataset.sport==='badminton'?'Badminton':'Pickleball';if(a.textContent!==label)a.textContent=label;}}
  }
 }
 // Keep text-field focus inside a trusted tap in installed iPad web apps.
 function ipadInstalled(){return (navigator.standalone===true||window.matchMedia?.('(display-mode: standalone)').matches)&&(/iPad/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1));}
 function editable(target){const node=target?.closest?.('input,textarea');return node&&!node.disabled&&!node.readOnly&&!node.closest('[inert],[data-tournament-mode="viewer"]')&&(node.tagName==='TEXTAREA'||['text','password','email','search','tel','url','number'].includes(node.type))?node:null;}
 function installInputFocus(){let tap=null;document.addEventListener('touchstart',event=>{tap=null;if(!ipadInstalled()||event.touches.length!==1)return;const field=editable(event.target),touch=event.touches[0];if(field)tap={field,id:touch.identifier,x:touch.clientX,y:touch.clientY,time:Date.now()};},{passive:true});
 document.addEventListener('touchend',event=>{const saved=tap;tap=null;if(!saved||!event.isTrusted||event.defaultPrevented||event.touches.length||!saved.field.isConnected||editable(saved.field)!==saved.field||document.activeElement===saved.field)return;const touch=[...event.changedTouches].find(t=>t.identifier===saved.id);if(!touch||Date.now()-saved.time>800||Math.hypot(touch.clientX-saved.x,touch.clientY-saved.y)>10)return;saved.field.focus({preventScroll:true});},{passive:true});
 document.addEventListener('touchcancel',()=>{tap=null;},{passive:true});}
 function init(){installInputFocus();refresh();new MutationObserver(refresh).observe(document.body,{subtree:true,childList:true});}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
