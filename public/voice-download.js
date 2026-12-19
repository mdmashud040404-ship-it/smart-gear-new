/* SMART GEAR: one-time per-device offline Bengali voice download. */
(function(){
 'use strict';
 const button=document.getElementById('sgAiDownload');
 const status=document.getElementById('sgAiDownloadStatus');
 if(!button||!status)return;
 const CACHE='sg-mithi-assets-v1';
 const KEY='sg_mithi_downloaded_v1';
 const assets=["worker.mjs","decoder_worker.mjs","engine.mjs","espeak_g2p.mjs","mithi_en.zip","mithi_py.zip","vendor/espeak/COPYING","vendor/espeak/espeak-ng.data","vendor/espeak/espeak-ng.js","vendor/ort/ort-wasm-simd-threaded.mjs","vendor/ort/ort.wasm.min.mjs","onnx/decoder.onnx.gz","onnx/reader.onnx.gz","onnx/word_encoder.onnx.gz","onnx/writer_kv.onnx.gz","onnx/writer_mem.onnx.gz","onnx/depth.bin.gz","onnx/depth.json","onnx/files.json","onnx/mithi.json","onnx/old2new.npy.gz","onnx/spiece.model.gz","onnx/voices.json","LICENSE-MITHI.txt"];
 function complete(){
  button.hidden=true;
  status.textContent='বাংলা ভয়েস এই ডিভাইসে সংরক্ষিত হয়েছে। এখন ইন্টারনেট ছাড়াও ভয়েস চালানো যাবে (মডেলটি সমর্থিত হলে)।';
 }
 async function registerWorker(){
  if(!('serviceWorker' in navigator)||!('caches' in window))throw new Error('এই ব্রাউজারে অফলাইন সংরক্ষণ সমর্থিত নয়।');
  await navigator.serviceWorker.register(new URL('voice-sw.js', document.baseURI));
  await navigator.serviceWorker.ready;
 }
 async function restoreDownloadState(){
  try{
   if(localStorage.getItem(KEY)!=='1')return;
   const cache=await caches.open(CACHE);
   const keys=await cache.keys();
   const cachedPaths=new Set(keys.map(request=>new URL(request.url).pathname));
   if(assets.every(path=>cachedPaths.has(new URL('mithi/'+path,document.baseURI).pathname)))complete();
   else localStorage.removeItem(KEY);
  }catch(_){}
 }
 restoreDownloadState();
 window.addEventListener('load',function(){
  if(!button.hidden&&'serviceWorker' in navigator)registerWorker().catch(function(){});
 });
 button.addEventListener('click',async function(){
  button.disabled=true;
  button.textContent='⏳ ডাউনলোড হচ্ছে…';
  status.textContent='বাংলা ভয়েসের ফাইল নামানো হচ্ছে। এই পেজ খোলা রাখুন।';
  try{
   await registerWorker();
   const cache=await caches.open(CACHE);
   for(let i=0;i<assets.length;i++){
    const assetUrl=new URL('mithi/'+assets[i],document.baseURI);
    const response=await fetch(assetUrl,{cache:'reload'});
    if(!response.ok)throw new Error('ফাইল পাওয়া যায়নি: '+assets[i]);
    await cache.put(new Request(assetUrl),response.clone());
    status.textContent='ডাউনলোড হচ্ছে: '+(i+1)+' / '+assets.length;
   }
   localStorage.setItem(KEY,'1');
   complete();
   if(!navigator.serviceWorker.controller){
    status.textContent='ডাউনলোড শেষ। অফলাইন ভয়েস চালু করতে পেজ রিফ্রেশ হচ্ছে…';
    setTimeout(function(){location.reload();},900);
   }
  }catch(error){
   button.disabled=false;
   button.textContent='↻ আবার ডাউনলোড করুন';
   status.textContent='ডাউনলোড সম্পূর্ণ হয়নি। ইন্টারনেট পরীক্ষা করে আবার চেষ্টা করুন।';
   console.warn('[SMART GEAR voice download]',error);
  }
 });
})();