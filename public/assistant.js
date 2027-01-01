(function(){
 const panel=document.getElementById('sgAiPanel'),open=document.getElementById('sgAiOpen'),close=document.getElementById('sgAiClose');
 const form=document.getElementById('sgAiForm'),input=document.getElementById('sgAiInput'),messages=document.getElementById('sgAiMessages');
 input.required=false;
 let lastAnswer='';
 let selectedImage=null;
 const imagePicker=document.getElementById('sgAiImagePicker')||document.createElement('input');
 imagePicker.type='file'; imagePicker.accept='image/jpeg,image/png,image/webp'; imagePicker.hidden=true;
 imagePicker.setAttribute('aria-label','পণ্যের ছবি নির্বাচন করুন');
 imagePicker.id='sgAiImagePicker';
 const imageButton=document.getElementById('sgAiImageButton')||document.createElement('button');
 imageButton.type='button'; imageButton.textContent='📷 ছবি দিন'; imageButton.className='sg-ai-image-btn';
 imageButton.addEventListener('click',()=>imagePicker.click());
 const imageStatus=document.getElementById('sgAiImageStatus')||document.createElement('span');
 imageStatus.id='sgAiImageStatus'; imageStatus.style.fontSize='12px'; imageStatus.style.margin='4px';
 if(!document.getElementById('sgAiImageButton'))form.appendChild(imageButton);
 if(!document.getElementById('sgAiImagePicker'))form.appendChild(imagePicker);
 if(!document.getElementById('sgAiImageStatus'))form.appendChild(imageStatus);
 imagePicker.addEventListener('change',()=>{
  const file=imagePicker.files&&imagePicker.files[0];
  if(!file){selectedImage=null;imageStatus.textContent='';return;}
  if(!/^image\/(jpeg|png|webp)$/.test(file.type)){imagePicker.value='';selectedImage=null;imageStatus.textContent='JPG, PNG বা WEBP ছবি দিন।';return;}
  if(file.size>5*1024*1024){imagePicker.value='';selectedImage=null;imageStatus.textContent='ছবির সাইজ ৫ MB-এর মধ্যে রাখুন।';return;}
  const reader=new FileReader();
  reader.onload=()=>{selectedImage={mimeType:file.type,data:String(reader.result).split(',')[1]||''};imageStatus.textContent='ছবি প্রস্তুত: '+file.name;};
  reader.onerror=()=>{selectedImage=null;imageStatus.textContent='ছবি পড়া যায়নি। আবার নির্বাচন করুন।';};
  reader.readAsDataURL(file);
 });
 let activeSpeechButton=null;
 function stopSpeechPlayback(){try{window.speechSynthesis?.cancel();}catch(_){}try{window.SGMithi?.stop();}catch(_){}}
 function resetSpeechButton(){if(activeSpeechButton){activeSpeechButton.textContent='🔊';activeSpeechButton.title='শুনতে চাপ দিন';activeSpeechButton.dataset.playing='false';activeSpeechButton=null;}}
 function renderAnswerText(el,text){
  el.textContent='';
  const source=String(text);
  const pattern=/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|(https?:\/\/[^\s<>"']+)/g;
  let last=0,match;
  while((match=pattern.exec(source))!==null){
    if(match.index>last)el.appendChild(document.createTextNode(source.slice(last,match.index)));
    const label=match[1]||match[3];
    let href=match[2]||match[3];
    let trailing='';
    if(!match[2]){while(/[),.!?।]$/.test(href)){trailing=href.slice(-1)+trailing;href=href.slice(0,-1);}}
    try{
      const u=new URL(href);
      if(u.protocol==='https:'||u.protocol==='http:'){
        const link=document.createElement('a');
        link.href=u.href;link.target='_blank';link.rel='noopener noreferrer';
        link.textContent=label;link.className='sg-ai-product-link';
        link.style.cssText='display:inline-block;max-width:100%;overflow-wrap:anywhere;color:#087fce;text-decoration:underline;font-weight:700;margin:3px 0';
        el.appendChild(link);
      }else el.appendChild(document.createTextNode(match[0]));
    }catch(_){el.appendChild(document.createTextNode(match[0]));}
    if(trailing)el.appendChild(document.createTextNode(trailing));
    last=match.index+match[0].length;
  }
  if(last<source.length)el.appendChild(document.createTextNode(source.slice(last)));
}
 function add(text,who){const el=document.createElement('div');el.className='sg-ai-msg '+who;renderAnswerText(el,text);messages.appendChild(el);messages.scrollTop=messages.scrollHeight;return el}
 open.addEventListener('click',()=>{panel.hidden=false;input.focus()});close.addEventListener('click',()=>panel.hidden=true);
 form.addEventListener('submit',async e=>{
  e.preventDefault();
  const message=input.value.trim();
  if(!message&&!selectedImage){return;}
  add((message||'এই ছবির পণ্যের নাম ও বিস্তারিত বলুন।')+(selectedImage?' [ছবি যুক্ত]':''),'user');
  input.value='';
  const bot=add('','bot');
  bot.textContent='উত্তর আসছে…';
  let answer='';
  try{
   const cfg=window.SG_CONFIG||{};
   if(!cfg.SUPABASE_URL||!cfg.SUPABASE_ANON_KEY)throw new Error('Supabase public configuration পাওয়া যায়নি।');
   const endpoint=cfg.SUPABASE_URL.replace(/\/$/,'')+'/functions/v1/quick-processor';
   const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','apikey':cfg.SUPABASE_ANON_KEY},body:JSON.stringify({message:message||'ছবির পণ্যটি শনাক্ত করে নাম, ধরন, দৃশ্যমান বৈশিষ্ট্য ও বিস্তারিত বলুন।',image:selectedImage})});
   const data=await r.json().catch(()=>({}));
   if(!r.ok)throw new Error(data.error||'এই মুহূর্তে উত্তর পাওয়া যাচ্ছে না।');
   answer=String(data.answer||'').trim();
   if(!answer)throw new Error('AI থেকে উত্তর পাওয়া যায়নি। আবার চেষ্টা করুন।');
   lastAnswer=answer.trim();
   selectedImage=null;imagePicker.value='';imageStatus.textContent='';
   renderAnswerText(bot,lastAnswer);
   addSpeakControl(bot,lastAnswer);
   const productWords=/\b(review|রিভিউ|পর্যালোচনা|ভিডিও|video|youtube|ইউটিউব)\b/i.test(message);
   if(productWords){
    const a=document.createElement('a');
    a.href='https://www.youtube.com/results?search_query='+encodeURIComponent(message+' review');
    a.target='_blank';a.rel='noopener noreferrer';a.textContent='▶ YouTube-এ রিভিউ খুঁজুন';
    a.className='sg-ai-msg bot';a.style.display='block';messages.appendChild(a);messages.scrollTop=messages.scrollHeight;
   }
  }catch(err){
   bot.textContent=err.message||'সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করুন।';
  }
 });
 function addSpeakControl(messageEl,text){
  if(messageEl.querySelector('.sg-ai-read-btn'))return;
  const btn=document.createElement('button');
  btn.type='button';
  btn.className='sg-ai-read-btn';
  btn.textContent='🔊';
  btn.title='শুনতে চাপ দিন';
  btn.dataset.playing='false';
  btn.setAttribute('aria-label','এই উত্তরটি শুনুন');
  btn.addEventListener('click',()=>{
   if(!('speechSynthesis'in window)&&!window.SGMithi?.isSupported()){add('এই ব্রাউজারে ভয়েস সুবিধা নেই।','bot');return;}
   if(btn.dataset.playing==='true'){
    stopSpeechPlayback();
    resetSpeechButton();
    return;
   }
   if(activeSpeechButton&&activeSpeechButton!==btn)stopSpeechPlayback();
   resetSpeechButton();
   activeSpeechButton=btn;
   btn.dataset.playing='true';
   btn.textContent='⏹';
   btn.title='বন্ধ করতে আবার চাপ দিন';
   speakAnswer(text,btn);
  });
  messageEl.appendChild(btn);
 }
 function speakAnswer(text,button=null){
  const hasNativeSpeech=('speechSynthesis' in window)&&typeof SpeechSynthesisUtterance!=='undefined';
  const synth=hasNativeSpeech?window.speechSynthesis:null;
  if(synth)synth.cancel();
  const clean=String(text)
   .replace(/\x60{3}[\s\S]*?\x60{3}/g,' কোড বাদ দেওয়া হয়েছে ')
   .replace(/https?:\/\/[^\s]+/g,' লিংক ')
   .replace(/[৳]/g,' টাকা ')
   .replace(/[*_#>\x60~|{}\[\]<>₹$€£¥&()?:]/g,' ')
   .replace(/[^\p{L}\p{N}\s,.;!'’\-।]/gu,' ')
   .replace(/\s+/g,' ').trim();
  if(!clean){add('পড়ার মতো লেখা পাওয়া যায়নি।','bot');resetSpeechButton();return;}
  const banglaText=/[\u0980-\u09FF]/.test(clean);
  function speakNativeFallback(){
  if(!synth){add('এই ব্রাউজারে ডিভাইসের Text-to-Speech সুবিধা নেই।','bot');resetSpeechButton();return;}
  let finished=false;
  let timer=null, poll=null;
  const normalizeLang=value=>String(value||'').toLowerCase().replace(/_/g,'-');
  function startSpeaking(voices){
   if(finished)return;
   finished=true;
   if(timer)clearTimeout(timer);
   if(poll)clearInterval(poll);
   synth.removeEventListener?.('voiceschanged',onVoices);
   const available=Array.isArray(voices)?voices:[];
   const matching=available.filter(v=>{
    const lang=normalizeLang(v.lang);
    return banglaText?lang==='bn'||lang.startsWith('bn-'):lang==='en'||lang.startsWith('en-');
   });
   // Prefer a Bengali voice supplied by Google on Android, then any Bengali voice.
   const preferred=(banglaText
    ? matching.find(v=>/google/i.test(v.name||'')&&normalizeLang(v.lang)==='bn-bd')
      ||matching.find(v=>normalizeLang(v.lang)==='bn-bd')
      ||matching.find(v=>normalizeLang(v.lang)==='bn-in')
      ||matching.find(v=>/google/i.test(v.name||''))
    : matching.find(v=>v.default)) || matching[0] || null;
   // If Android exposes no voice list, still request Bengali explicitly from its TTS engine.
   if(banglaText&&available.length&&!matching.length){
    add('এই ব্রাউজারে বাংলা TTS ভয়েস তালিকায় নেই। ফোনে Google Speech Services-এর Bengali voice ইনস্টল আছে কি না পরীক্ষা করুন।','bot');
    resetSpeechButton();
    return;
   }
   const sentences=clean.match(/[^.!?।]+[.!?।]?/g)||[clean];
   const chunks=[];let current='';
   for(const sentence of sentences){
    for(const word of sentence.trim().split(/\s+/)){
     if(!word)continue;
     const next=current?current+' '+word:word;
     if(next.length>220&&current){chunks.push(current);current=word;}else current=next;
    }
    if(current){chunks.push(current);current='';}
   }
   let index=0;
   function speakNext(){
    if(index>=chunks.length){resetSpeechButton();return;}
    const utterance=new SpeechSynthesisUtterance(chunks[index++]);
    if(preferred)utterance.voice=preferred;
    utterance.lang=preferred?.lang||(banglaText?'bn-BD':'en-US');
    utterance.rate=0.92;
    utterance.pitch=1.0;
    utterance.volume=1.0;
    utterance.onend=()=>setTimeout(speakNext,180);
    utterance.onerror=event=>{
     if(event&&event.error==='interrupted')return;
     add('ভয়েস চালাতে সমস্যা হয়েছে। ফোনের Text-to-Speech সেটিংসে Google Speech Services-এর বাংলা ভয়েস নির্বাচন করুন।','bot');
     resetSpeechButton();
    };
    synth.resume?.();
    synth.speak(utterance);
   }
   speakNext();
  }
  function onVoices(){
   const voices=synth.getVoices();
   if(voices.length)startSpeaking(voices);
  }
  const existing=synth.getVoices();
  if(existing.length){startSpeaking(existing);return;}
  if(typeof synth.addEventListener==='function')synth.addEventListener('voiceschanged',onVoices);
  else synth.onvoiceschanged=onVoices;
  // Android Chrome can populate its voice list asynchronously; keep checking before fallback.
  let attempts=0;
  poll=setInterval(()=>{
   const voices=synth.getVoices();
   if(voices.length){startSpeaking(voices);return;}
   if(++attempts>=32)startSpeaking([]);
  },250);
  timer=setTimeout(()=>{
   if(finished)return;
   startSpeaking(synth.getVoices());
  },8500);
  }
  let downloadedModel=false;
  try{downloadedModel=localStorage.getItem('sg_mithi_downloaded_v1')==='1';}catch(_){}
  if(banglaText&&downloadedModel&&window.SGMithi?.isSupported?.()){
   window.SGMithi.speak(clean).then(()=>resetSpeechButton()).catch(()=>speakNativeFallback());
   return;
  }
  speakNativeFallback();
 }
 document.getElementById('sgAiSpeak').addEventListener('click',()=>{if(!lastAnswer)return add('আগে AI-কে একটি প্রশ্ন করুন।','bot');if('speechSynthesis'in window||window.SGMithi?.isSupported()){speakAnswer(lastAnswer)}else add('এই ব্রাউজারে ভয়েস সুবিধা নেই।','bot')});
 messages.querySelectorAll('.sg-ai-msg.bot').forEach(el=>addSpeakControl(el,el.textContent));
 document.getElementById('sgAiVoice').addEventListener('click',()=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){add('আপনার ব্রাউজারে ভয়েস ইনপুট সমর্থিত নয়।','bot');return}const rec=new SR();rec.lang='bn-BD';rec.onresult=e=>{input.value=e.results[0][0].transcript;input.focus()};rec.onerror=()=>add('ভয়েস শোনা যায়নি। আবার চেষ্টা করুন।','bot');rec.start()});
})();
