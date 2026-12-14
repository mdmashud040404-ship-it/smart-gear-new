(function(){
 const panel=document.getElementById('sgAiPanel'),open=document.getElementById('sgAiOpen'),close=document.getElementById('sgAiClose');
 const form=document.getElementById('sgAiForm'),input=document.getElementById('sgAiInput'),messages=document.getElementById('sgAiMessages');
 let lastAnswer='';
 function add(text,who){const el=document.createElement('div');el.className='sg-ai-msg '+who;el.textContent=text;messages.appendChild(el);messages.scrollTop=messages.scrollHeight}
 open.addEventListener('click',()=>{panel.hidden=false;input.focus()});close.addEventListener('click',()=>panel.hidden=true);
 form.addEventListener('submit',async e=>{e.preventDefault();const message=input.value.trim();if(!message)return;add(message,'user');input.value='';const wait=document.createElement('div');wait.className='sg-ai-msg bot';wait.textContent='উত্তর তৈরি হচ্ছে…';messages.appendChild(wait);messages.scrollTop=messages.scrollHeight;
 try{const r=await fetch('/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message})});const data=await r.json();wait.remove();if(!r.ok)throw new Error(data.error||'এই মুহূর্তে উত্তর পাওয়া যাচ্ছে না।');lastAnswer=data.answer;add(lastAnswer,'bot');
 const productWords=/\b(review|রিভিউ|পর্যালোচনা|ভিডিও|video|youtube|ইউটিউব)\b/i.test(message);
 if(productWords){const a=document.createElement('a');a.href='https://www.youtube.com/results?search_query='+encodeURIComponent(message+' review');a.target='_blank';a.rel='noopener noreferrer';a.textContent='▶ YouTube-এ রিভিউ খুঁজুন';a.className='sg-ai-msg bot';a.style.display='block';messages.appendChild(a);messages.scrollTop=messages.scrollHeight}
 }catch(err){wait.remove();add(err.message,'bot')}
 });
 function speakAnswer(text){
  const synth=window.speechSynthesis;
  synth.cancel();
  const voices=synth.getVoices();
  const parts=text.match(/[\\u0980-\\u09FF]+(?:[’'\\-][\\u0980-\\u09FF]+)*|[^\\u0980-\\u09FF]+/g)||[text];
  const chunks=parts.filter(x=>x.trim());
  function speakNext(i){
   if(i>=chunks.length)return;
   const part=chunks[i],isBangla=/[\\u0980-\\u09FF]/.test(part);
   const lang=isBangla?'bn-BD':'en-US';
   const matching=voices.filter(v=>v.lang&&v.lang.toLowerCase().startsWith(isBangla?'bn':'en'));
   const male=matching.find(v=>/male|david|mark|guy|daniel|alex|james/i.test(v.name));
   const preferred=male||matching.find(v=>/google|microsoft|natural/i.test(v.name))||matching[0];
   const utterance=new SpeechSynthesisUtterance(part);
   utterance.lang=lang;
   if(preferred)utterance.voice=preferred;
   utterance.rate=0.9;
   utterance.pitch=0.95;
   utterance.onend=()=>speakNext(i+1);
   utterance.onerror=()=>speakNext(i+1);
   synth.speak(utterance);
  }
  speakNext(0);
 }
 document.getElementById('sgAiSpeak').addEventListener('click',()=>{if(!lastAnswer)return add('আগে AI-কে একটি প্রশ্ন করুন।','bot');if('speechSynthesis'in window){speakAnswer(lastAnswer)}else add('এই ব্রাউজারে ভয়েস সুবিধা নেই।','bot')});
 document.getElementById('sgAiVoice').addEventListener('click',()=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){add('আপনার ব্রাউজারে ভয়েস ইনপুট সমর্থিত নয়।','bot');return}const rec=new SR();rec.lang='bn-BD';rec.onresult=e=>{input.value=e.results[0][0].transcript;input.focus()};rec.onerror=()=>add('ভয়েস শোনা যায়নি। আবার চেষ্টা করুন।','bot');rec.start()});
})();