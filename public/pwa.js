(function(){
'use strict';
var cfg=window.SG_CONFIG||{};
var vapid='BH6Cw-giA_AoymGmXgnq4A2ql0MYJG2pVA-Z7LnaHQVQ5FjlNU5OqoYiqDTyzdkzhdPXKXM1puKZz6PBpeacE6U';
var firebaseConfig={apiKey:'AIzaSyAGqDVu5LREODo6aVWSccwx7NlfRfqvrD8',authDomain:'smart-gear-admin.firebaseapp.com',projectId:'smart-gear-admin',storageBucket:'smart-gear-admin.firebasestorage.app',messagingSenderId:'836599899950',appId:'1:836599899950:web:f6642d618e34ce51f43cbf',measurementId:'G-1PSQG23919'};
var deferredPrompt=null,swReg=null,messaging=null;
var style=document.createElement('style');
style.textContent='#sgPwaBar{position:fixed;z-index:9998;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));display:flex;gap:8px;align-items:center;justify-content:center;flex-wrap:wrap;padding:10px;border:1px solid #b8e9df;border-radius:16px;background:#062b45f2;box-shadow:0 10px 30px #001c2b55;color:#fff;font:600 13px system-ui;backdrop-filter:blur(10px)}#sgPwaBar button{border:0;border-radius:10px;padding:10px 13px;font-weight:800;cursor:pointer}#sgPwaInstall{background:#ffdf00;color:#142338}#sgPwaPush{background:#16c6a0;color:#042c31}#sgPwaStatus{width:100%;text-align:center;font-size:12px;color:#dffcf5}#sgPwaBar[hidden]{display:none}';
document.head.appendChild(style);
var bar=document.createElement('section');bar.id='sgPwaBar';bar.setAttribute('aria-label','SMART GEAR App and notifications');
bar.innerHTML='<button id="sgPwaInstall" type="button">📲 অ্যাপ ইনস্টল</button><button id="sgPwaPush" type="button">🔔 নোটিফিকেশন চালু</button><div id="sgPwaStatus" role="status">SMART GEAR অ্যাপ হিসেবে ব্যবহার করুন</div>';
document.body.appendChild(bar);
var installBtn=bar.querySelector('#sgPwaInstall'),pushBtn=bar.querySelector('#sgPwaPush'),status=bar.querySelector('#sgPwaStatus');
function setStatus(t){status.textContent=t}
function isStandalone(){return window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true}
if(isStandalone())installBtn.hidden=true;
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();deferredPrompt=e;installBtn.hidden=false;});
window.addEventListener('appinstalled',function(){deferredPrompt=null;installBtn.hidden=true;setStatus('SMART GEAR অ্যাপ ইনস্টল হয়েছে।');});
installBtn.addEventListener('click',async function(){
 if(deferredPrompt){deferredPrompt.prompt();var choice=await deferredPrompt.userChoice;deferredPrompt=null;if(choice&&choice.outcome==='accepted'){installBtn.hidden=true;setStatus('ইনস্টল সম্পন্ন হলে Home Screen থেকে খুলুন।')}else setStatus('ইনস্টল বাতিল হয়েছে। পরে আবার চেষ্টা করতে পারবেন।');}
 else setStatus('Chrome-এর ⋮ মেনু খুলে “অ্যাপ ইনস্টল করুন” অথবা “Add to Home screen” চাপুন।');
});
async function registerServiceWorker(){if(!('serviceWorker'in navigator))throw new Error('এই ব্রাউজারে Service Worker নেই।');swReg=await navigator.serviceWorker.register('/sw.js');return swReg;}
async function getMessaging(){
 if(!window.firebase||!firebase.messaging)throw new Error('Firebase SDK লোড হয়নি। পেজ রিফ্রেশ করে আবার চেষ্টা করুন।');
 if(!(await firebase.messaging.isSupported()))throw new Error('এই ব্রাউজারে Web Push সমর্থিত নয়। Android Chrome ব্যবহার করুন।');
 var app=firebase.apps.length?firebase.app():firebase.initializeApp(firebaseConfig);
 messaging=firebase.messaging(app);return messaging;
}
pushBtn.addEventListener('click',async function(){
 pushBtn.disabled=true;var old=pushBtn.textContent;pushBtn.textContent='চালু হচ্ছে...';
 try{
  if(!('Notification'in window))throw new Error('এই ব্রাউজারে Notification সমর্থিত নয়।');
  var permission=Notification.permission;
  if(permission!=='granted')permission=await Notification.requestPermission();
  if(permission!=='granted')throw new Error('নোটিফিকেশন অনুমতি দেওয়া হয়নি। Chrome Site settings থেকে Allow করুন।');
  var reg=await registerServiceWorker();var msg=await getMessaging();
  var token=await msg.getToken({vapidKey:vapid,serviceWorkerRegistration:reg});
  if(!token)throw new Error('Firebase device token পাওয়া যায়নি।');
  var response=await fetch(cfg.SUPABASE_URL+'/functions/v1/admin-order-push',{method:'POST',headers:{'Content-Type':'application/json','apikey':cfg.SUPABASE_ANON_KEY,'Authorization':'Bearer '+cfg.SUPABASE_ANON_KEY},body:JSON.stringify({action:'register_customer_device',token:token})});
  var result=await response.json().catch(function(){return {}});
  if(!response.ok||!result.registered)throw new Error(result.error||'নিবন্ধন সম্পন্ন হয়নি।');
  if(msg.onMessage){msg.onMessage(function(payload){var n=payload.notification||{};reg.showNotification(n.title||'SMART GEAR', {body:n.body||'নতুন আপডেট এসেছে।',icon:'/owner.webp',badge:'/owner.webp',data:{url:(payload.data&&payload.data.route)||'/'}});});}
  setStatus('নোটিফিকেশন চালু হয়েছে! নতুন অফার ও আপডেট পেতে পারবেন।');
  pushBtn.textContent='✓ চালু হয়েছে';pushBtn.disabled=false;return;
 }catch(e){console.error('SMART GEAR customer push:',e);setStatus('চালু হয়নি: '+(e.message||'অজানা সমস্যা'));}
 pushBtn.disabled=false;pushBtn.textContent=old;
});
registerServiceWorker().catch(function(e){console.warn('PWA service worker registration:',e);});
if('Notification'in window && Notification.permission==='granted'){pushBtn.textContent='✓ নোটিফিকেশন অনুমোদিত';}
})();