(function(){
'use strict';
var cfg=window.SG_CONFIG||{};
var vapid='BH6Cw-giA_AoymGmXgnq4A2ql0MYJG2pVA-Z7LnaHQVQ5FjlNU5OqoYiqDTyzdkzhdPXKXM1puKZz6PBpeacE6U';
var firebaseConfig={apiKey:'AIzaSyAGqDVu5LREODo6aVWSccwx7NlfRfqvrD8',authDomain:'smart-gear-admin.firebaseapp.com',projectId:'smart-gear-admin',storageBucket:'smart-gear-admin.firebasestorage.app',messagingSenderId:'836599899950',appId:'1:836599899950:web:f6642d618e34ce51f43cbf',measurementId:'G-1PSQG23919'};
var deferredPrompt=null,swReg=null,messaging=null;
var style=document.createElement('style');
style.textContent='#sgPwaBar{position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px;background:#03172bd9;backdrop-filter:blur(7px);color:#fff;font:600 14px system-ui;text-align:center}#sgPwaBar:before{content:"";position:absolute;z-index:-1;width:min( calc(100% - 28px),390px);height:300px;border:1px solid #5eead4a8;border-radius:24px;background:linear-gradient(145deg,#082c49,#064e58 65%,#092443);box-shadow:0 22px 70px #0009,inset 0 1px 0 #ffffff25}#sgPwaBar .sg-pwa-icon{font-size:38px;line-height:1}#sgPwaBar h2{margin:0;font-size:22px;font-weight:900;color:#fff}#sgPwaBar p{max-width:310px;margin:0 10px 4px;color:#d8f8f2;line-height:1.65;font-size:13px}#sgPwaBar button{width:min(100%,300px);border:0;border-radius:12px;padding:13px 15px;font-weight:900;font-size:14px;cursor:pointer}#sgPwaPush{background:linear-gradient(110deg,#25e0b5,#11a98e);color:#042b2c;box-shadow:0 5px 0 #087c70}#sgPwaLater{background:#ffffff18;color:#fff;border:1px solid #ffffff45!important}#sgPwaInstall{background:#ffdf00;color:#142338}#sgPwaStatus{max-width:310px;color:#ffe7a3;font-size:12px;line-height:1.5}#sgPwaBar[hidden],#sgPwaBar button[hidden]{display:none}';
document.head.appendChild(style);
var bar=document.createElement('section');bar.id='sgPwaBar';bar.setAttribute('aria-label','SMART GEAR Notification permission');
bar.innerHTML='<div class="sg-pwa-icon" aria-hidden="true">🔔</div><h2>SMART GEAR Notifications</h2><p>নতুন অর্ডার আপডেট, গুরুত্বপূর্ণ ঘোষণা ও অফার পেতে নোটিফিকেশন চালু করুন।</p><button id="sgPwaPush" type="button">Allow Notifications</button><button id="sgPwaLater" type="button">এখন নয়</button><button id="sgPwaInstall" type="button" hidden>📲 অ্যাপ ইনস্টল</button><div id="sgPwaStatus" role="status" aria-live="polite"></div>';
bar.hidden=true;
document.body.appendChild(bar);
var installBtn=bar.querySelector('#sgPwaInstall'),pushBtn=bar.querySelector('#sgPwaPush'),laterBtn=bar.querySelector('#sgPwaLater'),status=bar.querySelector('#sgPwaStatus');
function setStatus(t){status.textContent=t}
function closeCard(){bar.hidden=true;try{localStorage.setItem('sgPwaPromptDismissed','1')}catch(e){}}
function isStandalone(){return window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true}
if(isStandalone())installBtn.hidden=true;
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();deferredPrompt=e;installBtn.hidden=false;});
window.addEventListener('appinstalled',function(){deferredPrompt=null;installBtn.hidden=true;setStatus('SMART GEAR অ্যাপ ইনস্টল হয়েছে।');});
installBtn.addEventListener('click',async function(){
 if(deferredPrompt){deferredPrompt.prompt();var choice=await deferredPrompt.userChoice;deferredPrompt=null;if(choice&&choice.outcome==='accepted'){installBtn.hidden=true;setStatus('ইনস্টল সম্পন্ন হলে Home Screen থেকে খুলুন।')}else setStatus('ইনস্টল বাতিল হয়েছে। পরে আবার চেষ্টা করতে পারবেন।');}
 else setStatus('Chrome-এর ⋮ মেনু খুলে “অ্যাপ ইনস্টল করুন” অথবা “Add to Home screen” চাপুন।');
});
laterBtn.addEventListener('click',closeCard);
async function registerServiceWorker(){if(!('serviceWorker'in navigator))throw new Error('এই ব্রাউজারে Service Worker নেই।');swReg=await navigator.serviceWorker.register('/sw.js');return swReg;}
async function getMessaging(){
 if(!window.firebase||!firebase.messaging)throw new Error('Firebase SDK লোড হয়নি। পেজ রিফ্রেশ করে আবার চেষ্টা করুন।');
 if(!(await firebase.messaging.isSupported()))throw new Error('এই ব্রাউজারে Web Push সমর্থিত নয়। Android Chrome ব্যবহার করুন।');
 var app=firebase.apps.length?firebase.app():firebase.initializeApp(firebaseConfig);
 messaging=firebase.messaging(app);return messaging;
}
async function ensureCustomerPushToken(){
 if(!('Notification'in window)||Notification.permission!=='granted')return '';
 var reg=await registerServiceWorker(),msg=await getMessaging();
 var token=await msg.getToken({vapidKey:vapid,serviceWorkerRegistration:reg});
 if(!token)throw new Error('Firebase device token পাওয়া যায়নি।');
 try{localStorage.setItem('sgCustomerFcmToken',token)}catch(e){}
 try{
  var response=await fetch(cfg.SUPABASE_URL+'/functions/v1/admin-order-push',{method:'POST',headers:{'Content-Type':'application/json','apikey':cfg.SUPABASE_ANON_KEY,'Authorization':'Bearer '+cfg.SUPABASE_ANON_KEY},body:JSON.stringify({action:'register_customer_device',token:token})});
  var result=await response.json().catch(function(){return {}});
  if(!response.ok||!result.registered)console.warn('General customer push registration failed:',result.error||response.status);
 }catch(registrationError){console.warn('General customer push registration failed:',registrationError)}
 if(msg.onMessage&&!window.sgCustomerForegroundBound){window.sgCustomerForegroundBound=true;msg.onMessage(function(payload){var n=payload.notification||{};reg.showNotification(n.title||'SMART GEAR',{body:n.body||'নতুন আপডেট এসেছে।',icon:'/owner.webp',badge:'/owner.webp',data:{url:(payload.data&&payload.data.route)||'/orders.html'}});});}
 window.dispatchEvent(new CustomEvent('sgCustomerPushReady',{detail:{token:token}}));
 return token;
}
window.SG_GET_CUSTOMER_PUSH_TOKEN=ensureCustomerPushToken;
window.SG_ENABLE_CUSTOMER_PUSH=async function(){
 if(!('Notification'in window))throw new Error('এই ব্রাউজারে Push Notification সমর্থিত নয়।');
 if(Notification.permission==='denied')throw new Error('Chrome Settings → Site settings → Notifications → SMART GEAR → Allow করুন।');
 if(Notification.permission!=='granted'){
  var permission=await Notification.requestPermission();
  if(permission!=='granted')throw new Error('Notification অনুমতি দেওয়া হয়নি।');
 }
 return await ensureCustomerPushToken();
};
window.SG_PUSH_READY=('Notification'in window&&Notification.permission==='granted')?ensureCustomerPushToken().catch(function(e){console.warn('Customer push auto registration:',e);return ''}):Promise.resolve('');
pushBtn.addEventListener('click',async function(){
 pushBtn.disabled=true;var old=pushBtn.textContent;pushBtn.textContent='চালু হচ্ছে...';
 try{
  if(!('Notification'in window))throw new Error('এই ব্রাউজারে Notification সমর্থিত নয়।');
  var permission=Notification.permission;
  if(permission==='denied')throw new Error('Chrome Settings → Site settings → Notifications → SMART GEAR → Allow করুন।');
  if(permission!=='granted')permission=await Notification.requestPermission();
  if(permission!=='granted')throw new Error('অনুমতি দেওয়া হয়নি। Chrome Site settings থেকে Allow করুন।');
  await ensureCustomerPushToken();
  setStatus('নোটিফিকেশন সফলভাবে চালু হয়েছে।');
  pushBtn.textContent='✓ চালু হয়েছে';pushBtn.disabled=false;laterBtn.hidden=true;
  setTimeout(function(){bar.hidden=true;},1100);return;
 }catch(e){console.error('SMART GEAR customer push:',e);setStatus('চালু হয়নি: '+(e.message||'অজানা সমস্যা'));}
 pushBtn.disabled=false;pushBtn.textContent=old;
});
registerServiceWorker().catch(function(e){console.warn('PWA service worker registration:',e);});
var permission=('Notification'in window)?Notification.permission:'unsupported';
var dismissed=false;try{dismissed=localStorage.getItem('sgPwaPromptDismissed')==='1'}catch(e){}
if(permission==='granted'||permission==='denied'||dismissed){bar.hidden=true;}
else {bar.hidden=false;}
})();