(function(){
 const panel=document.getElementById('sgAiPanel'),open=document.getElementById('sgAiOpen'),close=document.getElementById('sgAiClose');
 const form=document.getElementById('sgAiForm'),input=document.getElementById('sgAiInput'),messages=document.getElementById('sgAiMessages');
 let lastAnswer='';
 let activeSpeechButton=null;
 function stopSpeechPlayback(){try{window.speechSynthesis?.cancel();}catch(_){}try{window.SGMithi?.stop();}catch(_){}}
 function resetSpeechButton(){if(activeSpeechButton){activeSpeechButton.textContent='🔊';activeSpeechButton.title='শুনতে চাপ দিন';activeSpeechButton.dataset.playing='false';activeSpeechButton=null;}}
 function add(text,who){const el=document.createElement('div');el.className='sg-ai-msg '+who;el.textContent=text;messages.appendChild(el);messages.scrollTop=messages.scrollHeight;return el}
 open.addEventListener('click',()=>{panel.hidden=false;input.focus()});close.addEventListener('click',()=>panel.hidden=true);
 form.addEventListener('submit',async e=>{
  e.preventDefault();
  const message=input.value.trim();
  if(!message)return;
  add(message,'user');
  input.value='';
  const bot=add('','bot');
  bot.textContent='উত্তর আসছে…';
  let answer='';
  try{
   const cfg=window.SG_CONFIG||{};
   if(!cfg.SUPABASE_URL||!cfg.SUPABASE_ANON_KEY)throw new Error('Supabase public configuration পাওয়া যায়নি।');
   const endpoint=cfg.SUPABASE_URL.replace(/\/$/,'')+'/functions/v1/quick-processor';
   const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','apikey':cfg.SUPABASE_ANON_KEY},body:JSON.stringify({message})});
   const data=await r.json().catch(()=>({}));
   if(!r.ok)throw new Error(data.error||'এই মুহূর্তে উত্তর পাওয়া যাচ্ছে না।');
   answer=String(data.answer||'').trim();
   if(!answer)throw new Error('AI থেকে উত্তর পাওয়া যায়নি। আবার চেষ্টা করুন।');
   lastAnswer=answer.trim();
   bot.textContent=lastAnswer;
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
   if(!('speechSynthesis'in window)){add('এই ব্রাউজারে ভয়েস সুবিধা নেই।','bot');return;}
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
 function speakAnswer(text,button=null,skipMithi=false){
  const hasNativeSpeech=('speechSynthesis' in window)&&typeof SpeechSynthesisUtterance!=='undefined';
  const synth=hasNativeSpeech?window.speechSynthesis:null;
  if(synth)synth.cancel();
  const clean=String(text)
   .replace(/\x60{3}[\s\S]*?\x60{3}/g,' কোড বাদ দেওয়া হয়েছে ')
   .replace(/https?:\/\/[^\s]+/g,' লিংক ')
   .replace(/[*_#>\x60~|{}\[\]<>₹$€£¥৳]/g,' ')
   .replace(/[^\p{L}\p{N}\s,.;:?!'’()\-।]/gu,' ')
   .replace(/\s+/g,' ').trim();
  if(!clean){add('পড়ার মতো লেখা পাওয়া যায়নি।','bot');resetSpeechButton();return;}
  const banglaText=/[\u0980-\u09FF]/.test(clean);
  if(banglaText&&!skipMithi&&window.SGMithi&&window.SGMithi.isSupported()){
   if(!window.SGMithi.isReady())add('প্রথমবার বাংলা ভয়েস প্রস্তুত হচ্ছে। প্রায় ৪৫ MB ফাইল লোড হতে কিছু সময় লাগতে পারে—ইন্টারনেট চালু রাখুন।','bot');
   const targetButton=button;
   window.SGMithi.speak(clean).then(()=>{if(!targetButton||activeSpeechButton===targetButton)resetSpeechButton();}).catch(error=>{
    if(targetButton&&(activeSpeechButton!==targetButton||targetButton.dataset.playing!=='true'))return;
    if(error&&error.message==='Voice playback stopped.')return;
    add('ডিভাইসের বাংলা ভয়েস দিয়ে বিকল্পভাবে পড়ার চেষ্টা করছি।','bot');
    speakAnswer(clean,targetButton,true);
   });
   return;
  }
  if(!synth){add('এই ব্রাউজারে ডিভাইসের Text-to-Speech সুবিধা নেই।','bot');resetSpeechButton();return;}
  let finished=false;
  let timer=null;
  const normalizeLang=value=>String(value||'').toLowerCase().replace(/_/g,'-');
  function startSpeaking(voices){
   if(finished)return;
   finished=true;
   if(timer)clearTimeout(timer);
   synth.removeEventListener?.('voiceschanged',onVoices);
   const available=Array.isArray(voices)?voices:[];
   const matching=available.filter(v=>{
    const lang=normalizeLang(v.lang);
    return banglaText?lang==='bn'||lang.startsWith('bn-'):lang==='en'||lang.startsWith('en-');
   });
   // Never use an English voice to read Bengali text.
   if(banglaText&&!matching.length){
    add('বাংলা ভয়েস পাওয়া যায়নি। ফোনের Settings → System → Languages & input → Text-to-speech output-এ গিয়ে Google Speech Services নির্বাচন করে Bengali voice ইনস্টল করুন। তারপর আবার চেষ্টা করুন।','bot');
    resetSpeechButton();
    return;
   }
   const preferred=matching.find(v=>banglaText&&normalizeLang(v.lang)==='bn-bd')
    ||matching.find(v=>banglaText&&normalizeLang(v.lang)==='bn-in')
    ||matching.find(v=>v.default)
    ||matching[0]
    ||null;
   const sentences=clean.match(/[^.!?।]+[.!?।]?/g)||[clean];
   const chunks=[];let current='';
   for(const sentence of sentences){
    for(const word of sentence.trim().split(/\s+/)){
     if(!word)continue;
     const next=current?current+' '+word:word;
     if(next.length>150&&current){chunks.push(current);current=word;}else current=next;
    }
    if(current){chunks.push(current);current='';}
   }
   let index=0;
   function speakNext(){
    if(index>=chunks.length){resetSpeechButton();return;}
    const utterance=new SpeechSynthesisUtterance(chunks[index++]);
    if(preferred)utterance.voice=preferred;
    utterance.lang=preferred?.lang||(banglaText?'bn-BD':'en-US');
    utterance.rate=0.80;
    utterance.pitch=1;
    utterance.onend=speakNext;
    utterance.onerror=event=>{
     if(event&&event.error==='interrupted')return;
     add('ভয়েস চালাতে সমস্যা হয়েছে। ফোনের Text-to-Speech voice ও ভাষা সেটিংস পরীক্ষা করুন।','bot');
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
  timer=setTimeout(()=>{
   if(finished)return;
   // Try the requested language even when Android Chrome exposes no usable list.
   startSpeaking([]);
  },1800);
 }
 document.getElementById('sgAiSpeak').addEventListener('click',()=>{if(!lastAnswer)return add('আগে AI-কে একটি প্রশ্ন করুন।','bot');if('speechSynthesis'in window){speakAnswer(lastAnswer)}else add('এই ব্রাউজারে ভয়েস সুবিধা নেই।','bot')});
 messages.querySelectorAll('.sg-ai-msg.bot').forEach(el=>addSpeakControl(el,el.textContent));
 document.getElementById('sgAiVoice').addEventListener('click',()=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){add('আপনার ব্রাউজারে ভয়েস ইনপুট সমর্থিত নয়।','bot');return}const rec=new SR();rec.lang='bn-BD';rec.onresult=e=>{input.value=e.results[0][0].transcript;input.focus()};rec.onerror=()=>add('ভয়েস শোনা যায়নি। আবার চেষ্টা করুন।','bot');rec.start()});
})();
