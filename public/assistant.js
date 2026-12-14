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
   const r=await fetch('/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message})});
   if(!r.ok){
    const data=await r.json().catch(()=>({}));
    throw new Error(data.error||'এই মুহূর্তে উত্তর পাওয়া যাচ্ছে না।');
   }
   if(!r.body)throw new Error('এই ব্রাউজারে স্ট্রিমিং সমর্থিত নয়।');
   bot.textContent='';
   const reader=r.body.getReader();
   const decoder=new TextDecoder();
   let buffer='';
   while(true){
    const part=await reader.read();
    if(part.done)break;
    buffer+=decoder.decode(part.value,{stream:true});
    buffer=buffer.replace(/\r\n/g,'\n');
    const events=buffer.split('\n\n');
    buffer=events.pop()||'';
    for(const event of events){
     const line=event.split('\n').find(x=>x.startsWith('data:'));
     if(!line)continue;
     const payload=line.slice(5).trim();
     if(!payload||payload==='[DONE]')continue;
     let chunk;
     try{chunk=JSON.parse(payload)}catch(_){continue}
     const piece=chunk.choices?.[0]?.delta?.content;
     if(typeof piece==='string'&&piece){
      answer+=piece;
      bot.textContent=answer;
      messages.scrollTop=messages.scrollHeight;
     }
    }
   }
   if(buffer.trim()){
    const line=buffer.split('\n').find(x=>x.startsWith('data:'));
    if(line){
     const payload=line.slice(5).trim();
     if(payload&&payload!=='[DONE]'){
      try{
       const chunk=JSON.parse(payload);
       const piece=chunk.choices?.[0]?.delta?.content;
       if(typeof piece==='string'&&piece){answer+=piece;bot.textContent=answer}
      }catch(_){}
     }
    }
   }
   if(!answer)throw new Error('AI থেকে উত্তর পাওয়া যায়নি। আবার চেষ্টা করুন।');
   lastAnswer=answer.trim();
   bot.textContent=lastAnswer;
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
 function speakAnswer(text){
  const synth=window.speechSynthesis;
  synth.cancel();

  // Remove markdown, links, emoji, currency and control symbols before speaking.
  const clean=String(text)
   .replace(/```[\\s\\S]*?```/g,' কোড বাদ দেওয়া হয়েছে ')
   .replace(/https?:\\/\\/[^\\s]+/g,' লিংক ')
   .replace(/[*_#>`~|{}\\[\\]<>₹$€£¥৳]/g,' ')
   .replace(/[^\\p{L}\\p{N}\\s,.;:?!'’()\\-।]/gu,' ')
   .replace(/\\s+/g,' ')
   .trim();
  if(!clean){add('পড়ার মতো লেখা পাওয়া যায়নি।','bot');return}

  // Keep one voice for the whole answer so the speaker does not switch mid-response.
  let voices=synth.getVoices();
  if(!voices.length){
   synth.onvoiceschanged=()=>{synth.onvoiceschanged=null;startSpeaking()};
   setTimeout(()=>{if(!synth.getVoices().length)add('এই ডিভাইসে এখনো কোনো ভয়েস পাওয়া যায়নি।','bot');else startSpeaking()},1200);
   return;
  }
  startSpeaking();

  function startSpeaking(){
   const available=synth.getVoices();
   if(!available.length)return;
   const malePattern=/\\b(male|david|mark|guy|daniel|alex|james|tom|aaron|fred|jorge|thomas)\\b/i;
   const banglaText=/[\\u0980-\\u09FF]/.test(clean);
   const langPrefix=banglaText?'bn':'en';
   const voice=available.find(v=>malePattern.test(v.name)&&v.lang&&v.lang.toLowerCase().startsWith(langPrefix))
    ||available.find(v=>malePattern.test(v.name))
    ||available.find(v=>v.lang&&v.lang.toLowerCase().startsWith(langPrefix))
    ||available[0];

   // Split long answers into short sentence/word chunks to prevent Android TTS clipping.
   const sentences=clean.match(/[^.!?।]+[.!?।]?/g)||[clean];
   const chunks=[];
   let current='';
   for(const sentence of sentences){
    const words=sentence.trim().split(/\\s+/);
    for(const word of words){
     if(!word)continue;
     const next=current?current+' '+word:word;
     if(next.length>180&&current){chunks.push(current);current=word;}
     else current=next;
    }
    if(current){chunks.push(current);current='';}
   }
   let index=0;
   function speakNext(){
    if(index>=chunks.length)return;
    const utterance=new SpeechSynthesisUtterance(chunks[index++]);
    utterance.voice=voice;
    utterance.lang=voice.lang|| (banglaText?'bn-BD':'en-US');
    utterance.rate=0.88;
    utterance.pitch=0.9;
    utterance.onend=speakNext;
    utterance.onerror=()=>add('ভয়েস পড়তে সমস্যা হয়েছে। আবার চেষ্টা করুন।','bot');
    synth.speak(utterance);
   }
   speakNext();
  }
 }
 document.getElementById('sgAiSpeak').addEventListener('click',()=>{if(!lastAnswer)return add('আগে AI-কে একটি প্রশ্ন করুন।','bot');if('speechSynthesis'in window){speakAnswer(lastAnswer)}else add('এই ব্রাউজারে ভয়েস সুবিধা নেই।','bot')});
 document.getElementById('sgAiVoice').addEventListener('click',()=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){add('আপনার ব্রাউজারে ভয়েস ইনপুট সমর্থিত নয়।','bot');return}const rec=new SR();rec.lang='bn-BD';rec.onresult=e=>{input.value=e.results[0][0].transcript;input.focus()};rec.onerror=()=>add('ভয়েস শোনা যায়নি। আবার চেষ্টা করুন।','bot');rec.start()});
})();
