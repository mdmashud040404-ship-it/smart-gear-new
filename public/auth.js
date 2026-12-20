const c=window.SG_CONFIG;
const client=window.supabase&&c&&c.SUPABASE_URL&&!c.SUPABASE_URL.includes('YOUR-')?window.supabase.createClient(c.SUPABASE_URL,c.SUPABASE_ANON_KEY):null;
const msg=document.getElementById('msg');
const nextUrl=()=>{const n=new URLSearchParams(location.search).get('next');return n&&/^[a-z0-9_-]+\.html$/i.test(n)&&n!=='admin.html'?'/'+n:'/'};
function show(t){if(msg)msg.textContent=t}
function normalizePhone(v){let n=v.replace(/[\s()-]/g,'');if(n.startsWith('01'))n='+88'+n;else if(n.startsWith('8801'))n='+'+n;return n}
if(client){
  client.auth.onAuthStateChange((event,session)=>{
    // Only redirect after an OAuth provider returns to this page.
    // Do not redirect merely because an existing session is restored.
    if(session&&location.pathname.endsWith('/login.html')){
      const hasOAuthCode=new URLSearchParams(location.search).has('code')||location.hash.includes('access_token');
      if(hasOAuthCode)location.replace(nextUrl());
    }
  });
}
async function act(kind){
  if(!client){show('Supabase সেটআপ পাওয়া যায়নি।');return}
  const email=document.getElementById('email').value.trim(),password=document.getElementById('password').value;
  if(!email||password.length<8){show('সঠিক ইমেইল ও কমপক্ষে ৮ অক্ষরের পাসওয়ার্ড দাও।');return}
  try{
    const r=kind==='login'?await client.auth.signInWithPassword({email,password}):await client.auth.signUp({email,password,options:{emailRedirectTo:location.origin+'/login.html'}});
    show(r.error?r.error.message:'সফল! ইমেইল যাচাই প্রয়োজন হতে পারে।');
    if(!r.error&&kind==='login')location.href=nextUrl();
  }catch(e){show('সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করো।')}
}
async function oauth(provider){
  if(!client){show('Supabase সেটআপ পাওয়া যায়নি।');return}
  show(provider==='google'?'Google-এ সংযোগ করা হচ্ছে...':'Facebook-এ সংযোগ করা হচ্ছে...');
  try{const {error}=await client.auth.signInWithOAuth({provider,options:{redirectTo:location.origin+'/login.html'}});if(error)show('লগইন চালু হয়নি: '+error.message)}
  catch(e){show('লগইন সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করো।')}
}
document.getElementById('googleLogin').onclick=()=>oauth('google');
document.getElementById('facebookLogin').onclick=()=>oauth('facebook');
document.getElementById('sendOtp').onclick=async()=>{
  if(!client){show('Supabase সেটআপ পাওয়া যায়নি।');return}
  const phone=normalizePhone(document.getElementById('phone').value);
  if(!/^\+8801[3-9]\d{8}$/.test(phone)){show('বাংলাদেশের সঠিক নম্বর লিখুন, যেমন +8801XXXXXXXXX');return}
  show('WhatsApp-এ OTP পাঠানো হচ্ছে...');
  try{
    const {error}=await client.auth.signInWithOtp({phone,options:{channel:'whatsapp',shouldCreateUser:true}});
    if(error)show('OTP পাঠানো যায়নি: '+error.message);
    else{show('WhatsApp-এ OTP পাঠানো হয়েছে।');document.getElementById('otpBox').hidden=false}
  }catch(e){show('OTP পাঠাতে সংযোগে সমস্যা হয়েছে।')}
};
document.getElementById('verifyOtp').onclick=async()=>{
  if(!client){show('Supabase সেটআপ পাওয়া যায়নি।');return}
  const phone=normalizePhone(document.getElementById('phone').value),token=document.getElementById('otp').value.trim();
  if(!/^\+8801[3-9]\d{8}$/.test(phone)){show('আগে সঠিক WhatsApp নম্বর লিখুন।');return}
  if(!/^\d{6}$/.test(token)){show('৬ সংখ্যার OTP লিখুন।');return}
  show('OTP যাচাই করা হচ্ছে...');
  try{const {error}=await client.auth.verifyOtp({phone,token,type:'sms'});if(error)show('OTP যাচাই হয়নি: '+error.message);else location.replace(nextUrl())}
  catch(e){show('OTP যাচাই করতে সংযোগে সমস্যা হয়েছে।')}
};
document.getElementById('login').onclick=()=>act('login');
document.getElementById('signup').onclick=()=>act('signup');
document.getElementById('forgot').onclick=async()=>{
  if(!client){show('Supabase সেটআপ পাওয়া যায়নি।');return}
  const email=document.getElementById('email').value.trim();
  if(!email){show('আগে ইমেইল ঘরে অ্যাকাউন্টের ইমেইল লেখো।');return}
  try{const r=await client.auth.resetPasswordForEmail(email,{redirectTo:location.origin+'/update-password.html'});if(r.error){const detail=String(r.error.message||'').toLowerCase();show(detail.includes('rate limit')||detail.includes('email rate')?'Supabase ইমেইল পাঠানোর সীমা শেষ হয়েছে। কিছুক্ষণ অপেক্ষা করুন; বারবার চেষ্টা করবেন না। স্থায়ী সমাধানের জন্য Supabase Auth-এ নিজের SMTP ইমেইল সার্ভার সেটআপ প্রয়োজন।':'রিকভারি ইমেইল পাঠানো যায়নি: '+r.error.message)}else show('পাসওয়ার্ড পরিবর্তনের লিংক পাঠানো হয়েছে। Inbox ও Spam ফোল্ডার দেখুন।')}
  catch(e){show('রিকভারি ইমেইল পাঠাতে সমস্যা হয়েছে।')}
};