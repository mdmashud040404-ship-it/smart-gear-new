const c=window.SG_CONFIG;
const client=window.supabase&&c&&c.SUPABASE_URL&&!c.SUPABASE_URL.includes('YOUR-')?window.supabase.createClient(c.SUPABASE_URL,c.SUPABASE_ANON_KEY):null;
const msg=document.getElementById('msg');
const params=new URLSearchParams(location.search);
const ownerMode=params.get('owner')==='1';
const nextUrl=()=>{const n=params.get('next');return n&&/^[a-z0-9_-]+\\.html$/i.test(n)?'/'+n:'/'};
function show(t){if(msg)msg.textContent=t}
if(client){
 client.auth.onAuthStateChange((event,session)=>{
  if(session&&location.pathname.endsWith('/login.html')){
   const hasOAuthCode=new URLSearchParams(location.search).has('code')||location.hash.includes('access_token');
   if(hasOAuthCode)location.replace(nextUrl());
  }
 });
}
async function act(kind){
 if(!client){show('Supabase সেটআপ পাওয়া যায়নি।');return}
 const email=document.getElementById('email')?.value.trim()||'';
 const password=document.getElementById('password')?.value||'';
 if(!ownerMode){show('গ্রাহকদের জন্য Google দিয়ে লগইন করুন।');return}
 if(!email||password.length<8){show('সঠিক ইমেইল ও কমপক্ষে ৮ অক্ষরের পাসওয়ার্ড দিন।');return}
 try{
  const r=kind==='login'?await client.auth.signInWithPassword({email,password}):await client.auth.signUp({email,password,options:{emailRedirectTo:location.origin+'/login.html?owner=1&next=admin.html'}});
  show(r.error?r.error.message:'সফল! ইমেইল যাচাই প্রয়োজন হতে পারে।');
  if(!r.error&&kind==='login')location.href=nextUrl();
 }catch(e){show('সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করুন।')}
}
async function oauthGoogle(){
 if(!client){show('Supabase সেটআপ পাওয়া যায়নি।');return}
 show('Google-এ সংযোগ করা হচ্ছে...');
 const callback=new URL('/login.html',location.origin);
 const next=params.get('next');
 if(next&&/^[a-z0-9_-]+\\.html$/i.test(next))callback.searchParams.set('next',next);
 if(ownerMode)callback.searchParams.set('owner','1');
 try{
  const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:callback.toString()}});
  if(error)show('Google লগইন চালু হয়নি: '+error.message);
 }catch(e){show('Google লগইন সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করুন।')}
}
document.getElementById('googleLogin')?.addEventListener('click',oauthGoogle);
document.getElementById('login')?.addEventListener('click',()=>act('login'));
document.getElementById('signup')?.addEventListener('click',()=>act('signup'));
document.getElementById('forgot')?.addEventListener('click',async()=>{
 if(!client){show('Supabase সেটআপ পাওয়া যায়নি।');return}
 if(!ownerMode){show('এই সুবিধাটি শুধু Owner-এর জন্য।');return}
 const email=document.getElementById('email')?.value.trim()||'';
 if(!email){show('আগে Owner ইমেইল লিখুন।');return}
 try{
  const r=await client.auth.resetPasswordForEmail(email,{redirectTo:location.origin+'/update-password.html'});
  if(r.error){const detail=String(r.error.message||'').toLowerCase();show(detail.includes('rate limit')||detail.includes('email rate')?'ইমেইল পাঠানোর সীমা শেষ হয়েছে। কিছুক্ষণ অপেক্ষা করুন।':'রিকভারি ইমেইল পাঠানো যায়নি: '+r.error.message)}
  else show('পাসওয়ার্ড পরিবর্তনের নিরাপদ লিংক পাঠানো হয়েছে। Inbox ও Spam দেখুন।');
 }catch(e){show('রিকভারি ইমেইল পাঠাতে সমস্যা হয়েছে।')}
});
