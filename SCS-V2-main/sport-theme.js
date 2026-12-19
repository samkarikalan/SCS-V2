/* V874: one saved sport preference drives the app shell in both themes. */
(function(){
'use strict';
const key='scsPreferredSport',root=document.documentElement;
function selected(){try{return localStorage.getItem(key)==='pickleball'?'pickleball':'badminton';}catch(_){return 'badminton';}}
function refreshChrome(){
 const pickle=root.dataset.scsSport==='pickleball';
 let meta=document.querySelector('meta[name="theme-color"]');if(!meta){meta=document.createElement('meta');meta.name='theme-color';document.head.appendChild(meta);}
 meta.content=pickle?'#0B4033':'#0D2D59';
}
function refreshBrand(){
 const pickle=root.dataset.scsSport==='pickleball';
 const name=window.SCSSportContext?.appModule==='tournaments'?'SCS Tournaments':window.SCSSportContext?.appModule==='scoreboard'?'SCS Scoreboard':window.SCSSportContext?.locked?(pickle?'SCS Pickleball':'SCS Badminton'):(pickle?'SCS-Pickleball Club':'SCS-Badminton');
 document.querySelectorAll('[data-scs-sport-brand]').forEach(element=>{element.textContent=name;});
 document.title=name;
}
function apply(sport){
 const value=window.SCSSportContext?.sport||(sport==='pickleball'?'pickleball':'badminton');root.dataset.scsSport=value;
 document.querySelectorAll('button[data-scs-sport]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.scsSport===value)));
 refreshChrome();refreshBrand();return value;
}
window.SCSSportTheme=Object.freeze({setSport(sport){const value=apply(sport);try{localStorage.setItem(key,value);}catch(_){}window.dispatchEvent(new CustomEvent('scs-sport-theme-change',{detail:{sport:value}}));},refresh(){apply(selected());}});
apply(selected());
new MutationObserver(refreshChrome).observe(root,{attributes:true,attributeFilter:['class']});
window.addEventListener('storage',event=>{if(!event.key||event.key===key)apply(selected());});
window.addEventListener('pageshow',()=>apply(selected()));
})();
