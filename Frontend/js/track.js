// Google Analytics 4, only after the visitor says yes in the cookie notice.
// Leave ga4 empty to switch it off: no notice, no request to Google.
(function(){
var CFG={ga4:'G-KCN221VXRF'};   // property "Fresh Fadez" in the Branch Analytics account
if(self!==top||!CFG.ga4) return;
var d=document,KEY='ff-consent',MAX=180*864e5;
var en=d.documentElement.lang.slice(0,2)==='en';
var TXT=en?{
  label:'Cookies',
  text:'May we use Google Analytics cookies to see how visitors use this website? What you enter when booking is never sent to Google Analytics.',
  yes:'Accept',no:'Decline',more:'Privacy',set:'Cookie settings'
}:{
  label:'Cookies',
  text:'Mogen we cookies van Google Analytics gebruiken om te zien hoe bezoekers deze website gebruiken? Wat je invult bij het boeken, gaat nooit naar Google Analytics.',
  yes:'Accepteren',no:'Weigeren',more:'Privacy',set:'Cookie-instellingen'
};
var on=false,bar=null,memo=null;

function read(){try{var c=JSON.parse(localStorage.getItem(KEY));if(c&&Date.now()-c.t<MAX)return c.v}catch(e){}return memo}
function save(v){memo=v;try{localStorage.setItem(KEY,JSON.stringify({v:v,t:Date.now()}))}catch(e){}}

window.dataLayer=window.dataLayer||[];
function gtag(){window.dataLayer.push(arguments)}

function start(){
  if(on) return; on=true;
  gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  gtag('set',{allow_google_signals:false,allow_ad_personalization_signals:false});
  gtag('js',new Date());
  gtag('config',CFG.ga4);
  var s=d.createElement('script');s.async=true;
  s.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(CFG.ga4);
  d.head.appendChild(s);
}

// What counts: opening the booking popup, calling and WhatsApp.
d.addEventListener('click',function(e){
  if(!on||!e.target.closest) return;
  if(e.target.closest('[data-open-booking]')){gtag('event','boeking_geopend');return}
  var a=e.target.closest('a[href]');if(!a) return;
  var h=a.getAttribute('href');
  if(h.indexOf('tel:')===0) gtag('event','bel_klik');
  else if(h.indexOf('wa.me/')>-1||h.indexOf('whatsapp')>-1) gtag('event','whatsapp_klik');
},true);

// Remove Google's cookies when someone withdraws consent.
function wipe(){
  d.cookie.split(';').forEach(function(c){
    var n=c.split('=')[0].trim();if(!/^(_ga|_gid|_gat)/.test(n)) return;
    var root=location.hostname.split('.').slice(-2).join('.');
    ['','; domain='+location.hostname,'; domain=.'+root].forEach(function(x){d.cookie=n+'=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'+x});
  });
}
var foot=d.querySelector('footer'),priv=foot&&foot.querySelector('a[href*="privacy"]');
function close(){if(bar){bar.remove();bar=null}}
function choose(v){
  save(v);close();
  if(v==='yes') start();
  else{wipe();if(on) location.reload()}
}
function show(focus){
  if(bar) return;
  bar=d.createElement('div');bar.className='ck';bar.setAttribute('role','region');bar.setAttribute('aria-label',TXT.label);
  var p=d.createElement('p');p.textContent=TXT.text+' ';
  if(priv){var a=d.createElement('a');a.href=priv.getAttribute('href');a.textContent=TXT.more;p.appendChild(a)}
  var w=d.createElement('div');w.className='ck-b';
  [['no',TXT.no],['yes',TXT.yes]].forEach(function(x){
    var b=d.createElement('button');b.type='button';b.textContent=x[1];
    b.addEventListener('click',function(){choose(x[0])});w.appendChild(b)});
  bar.appendChild(p);bar.appendChild(w);
  var first=d.querySelector('.skip');d.body.insertBefore(bar,first?first.nextSibling:d.body.firstChild);
  if(focus) w.firstChild.focus();
}
if(priv){
  var set=d.createElement('button');set.type='button';set.className='ck-set';set.textContent=TXT.set;
  set.addEventListener('click',function(){show(true)});
  priv.insertAdjacentElement('afterend',set);
}
var c=read();
if(c==='yes') start(); else if(c!=='no') show(false);
})();
