(function(){
 const panel=document.getElementById('sgAiPanel'),open=document.getElementById('sgAiOpen'),close=document.getElementById('sgAiClose');
 const form=document.getElementById('sgAiForm'),input=document.getElementById('sgAiInput'),messages=document.getElementById('sgAiMessages');
 let lastAnswer='';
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
  btn.title='এই উত্তরটি শুনুন';
  btn.setAttribute('aria-label','এই উত্তরটি শুনুন');
  btn.addEventListener('click',()=>{
   if(!('speechSynthesis'in window)){add('এই ব্রাউজারে ভয়েস সুবিধা নেই।','bot');return;}
   speakAnswer(text);
  });
  messageEl.appendChild(btn);
 }
 function speakAnswer(text){
  if(!('speechSynthesis' in window)||typeof SpeechSynthesisUtterance==='undefined'){
   add('এই ব্রাউজারে Text-to-Speech সুবিধা চালু নেই।','bot');return;
  }
  const synth=window.speechSynthesis;
  synth.cancel();
  const clean=String(text)
   .replace(/\x60{3}[\s\S]*?\x60{3}/g,' কোড বাদ দেওয়া হয়েছে ')
   .replace(/https?:\/\/[^\s]+/g,' লিংক ')
   .replace(/[*_#>\x60~|{}\[\]<>₹$€£¥৳]/g,' ')
   .replace(/[^\p{L}\p{N}\s,.;:?!'’()\-।]/gu,' ')
   .replace(/\s+/g,' ').trim();
  if(!clean){add('পড়ার মতো লেখা পাওয়া যায়নি।','bot');return;}
  const banglaText=/[\u0980-\u09FF]/.test(clean);
  let finished=false;
  let timer=null;
  const onVoices=()=>{
   const voices=synth.getVoices();
   if(voices.length&&!finished){
    finished=true;
    if(timer)clearTimeout(timer);
    synth.removeEventListener?.('voiceschanged',onVoices);
    startSpeaking(voices);
   }
  };
  function startSpeaking(voices){
   const available=voices&&voices.length?voices:synth.getVoices();
   if(!available.length)return;
   const langPrefix=banglaText?'bn':'en';
   const voice=available.find(v=>v.lang&&v.lang.toLowerCase().startsWith(langPrefix));
   if(banglaText&&!voice){
    add('এই ফোনে বাংলা Text-to-Speech voice পাওয়া যায়নি। Android Settings → Text-to-Speech output থেকে বাংলা voice যোগ বা নির্বাচন করুন।','bot');
    return;
   }
   const selectedVoice=voice||available.find(v=>v.default)||available[0];
   const sentences=clean.match(/[^.!?।]+[.!?।]?/g)||[clean];
   const chunks=[];let current='';
   for(const sentence of sentences){
    for(const word of sentence.trim().split(/\s+/)){
     if(!word)continue;
     const next=current?current+' '+word:word;
     if(next.length>180&&current){chunks.push(current);current=word;}else current=next;
    }
    if(current){chunks.push(current);current='';}
   }
   let index=0;
   function speakNext(){
    if(index>=chunks.length)return;
    const utterance=new SpeechSynthesisUtterance(chunks[index++]);
    if(selectedVoice)utterance.voice=selectedVoice;
    utterance.lang=(selectedVoice&&selectedVoice.lang)||(banglaText?'bn-BD':'en-US');
    utterance.rate=0.82;
    utterance.pitch=1;
    utterance.onend=speakNext;
    utterance.onerror=()=>add('ভয়েস চালাতে সমস্যা হয়েছে। ফোনের Text-to-Speech সেটিংস পরীক্ষা করুন।','bot');
    synth.speak(utterance);
   }
   speakNext();
  }
  const existing=synth.getVoices();
  if(existing.length){finished=true;startSpeaking(existing);return;}
  if(typeof synth.addEventListener==='function')synth.addEventListener('voiceschanged',onVoices);
  else synth.onvoiceschanged=onVoices;
  timer=setTimeout(()=>{
   if(finished)return;
   const voices=synth.getVoices();
   if(voices.length){finished=true;startSpeaking(voices);}
   else{finished=true;add('ফোনে কোনো Text-to-Speech voice পাওয়া যাচ্ছে না। Android Settings-এ Text-to-Speech output চালু আছে কি না দেখুন।','bot');}
   synth.removeEventListener?.('voiceschanged',onVoices);
  },6000);
 }
 document.getElementById('sgAiSpeak').addEventListener('click',()=>{if(!lastAnswer)return add('আগে AI-কে একটি প্রশ্ন করুন।','bot');if('speechSynthesis'in window){speakAnswer(lastAnswer)}else add('এই ব্রাউজারে ভয়েস সুবিধা নেই।','bot')});
 messages.querySelectorAll('.sg-ai-msg.bot').forEach(el=>addSpeakControl(el,el.textContent));
 document.getElementById('sgAiVoice').addEventListener('click',()=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){add('আপনার ব্রাউজারে ভয়েস ইনপুট সমর্থিত নয়।','bot');return}const rec=new SR();rec.lang='bn-BD';rec.onresult=e=>{input.value=e.results[0][0].transcript;input.focus()};rec.onerror=()=>add('ভয়েস শোনা যায়নি। আবার চেষ্টা করুন।','bot');rec.start()});
})();
