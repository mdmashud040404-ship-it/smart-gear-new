const c=window.SG_CONFIG;
const client=window.supabase&&c&&c.SUPABASE_URL&&!c.SUPABASE_URL.includes('YOUR-')?window.supabase.createClient(c.SUPABASE_URL,c.SUPABASE_ANON_KEY):null;
const msg=document.getElementById('msg');
const params=new URLSearchParams(location.search);
const ownerMode=params.get('owner')==='1';
const nextUrl=()=>{const n=params.get('next');return n&&/^[a-z0-9_-]+\.html$/i.test(n)?'/'+n:'/'};
function show(t){if(msg)msg.textContent=t}
async function customerRoute(session){
 if(ownerMode){location.replace(nextUrl());return}
 const {data:p,error}=await client.from('profiles').select('approval_status,created_at').eq('id',session.user.id).maybeSingle();
 if(error||!p){show('অ্যাকাউন্টের অবস্থা যাচাই করা যায়নি। পরে আবার চেষ্টা করুন।');return}
 if(p.approval_status==='rejected'){await client.auth.signOut();show('আপনার অ্যাকাউন্ট Admin অনুমোদন করেননি।');return}
 if(p.approval_status==='pending'&&Date.now()>new Date(p.created_at).getTime()+48*60*60*1000){await client.auth.signOut();show('৪৮ ঘণ্টার অস্থায়ী সময় শেষ। Admin অনুমোদন না দেওয়া পর্যন্ত লগইন বন্ধ থাকবে।');return}
 location.replace(nextUrl()==='/'?'/account.html':nextUrl());
}
if(client){
 client.auth.onAuthStateChange((event,session)=>{
  if(session&&location.pathname.endsWith('/login.html')){
   const hasOAuthCode=new URLSearchParams(location.search).has('code')||location.hash.includes('access_token');
   if(hasOAuthCode){setTimeout(()=>customerRoute(session),0)}
  }
 });
}
async function act(kind){
 if(!client){show('Supabase সেটআপ পাওয়া যায়নি।');return}
 const email=(ownerMode?document.getElementById('email')?.value:document.getElementById('customerEmail')?.value)?.trim()||'';
 const password=(ownerMode?document.getElementById('password')?.value:document.getElementById('customerPassword')?.value)||'';
 if(!email||password.length<8){show('সঠিক ইমেইল ও কমপক্ষে ৮ অক্ষরের পাসওয়ার্ড দিন।');return}
 try{
  const signupOptions=ownerMode?{emailRedirectTo:location.origin+'/login.html?owner=1&next=admin.html'}:{};
  const r=kind==='login'?await client.auth.signInWithPassword({email,password}):await client.auth.signUp({email,password,options:signupOptions});
  if(r.error){show(r.error.message);return}
  if(kind==='signup'){
   show(r.data.session?'অ্যাকাউন্ট তৈরি হয়েছে। Admin অনুমোদনের অপেক্ষায় আছে। অনুমোদনের আগে ৪৮ ঘণ্টার মধ্যে অর্ডার করতে পারবেন; Admin অনুমোদন করলে Customer ID পাবেন।':'অ্যাকাউন্ট তৈরির অনুরোধ জমা হয়েছে। Supabase Auth-এ Confirm email বন্ধ থাকলে কোনো ভেরিফিকেশন ইমেইল ছাড়াই লগইন চালু হবে। Admin অনুমোদন করলে Customer ID পাবেন।');
   if(r.data.session)await customerRoute(r.data.session);
   return;
  }
  if(r.data.session)await customerRoute(r.data.session);
 }catch(e){show('সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করুন।')}
}
async function oauthGoogle(){
 if(!client){show('Supabase সেটআপ পাওয়া যায়নি।');return}
 show('Google-এ সংযোগ করা হচ্ছে...');
 const callback=new URL('/login.html',location.origin);
 const next=params.get('next');
 if(next&&/^[a-z0-9_-]+\.html$/i.test(next))callback.searchParams.set('next',next);
 if(ownerMode)callback.searchParams.set('owner','1');
 try{
  const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:callback.toString()}});
  if(error)show('Google লগইন চালু হয়নি: '+error.message);
 }catch(e){show('Google লগইন সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করুন।')}
}
document.getElementById('googleLogin')?.addEventListener('click',oauthGoogle);
document.getElementById(ownerMode?'login':'customerLogin')?.addEventListener('click',()=>act('login'));
document.getElementById(ownerMode?'signup':'customerSignup')?.addEventListener('click',()=>act('signup'));
document.getElementById('forgot')?.addEventListener('click',async()=>{
 if(!client){show('Supabase সেটআপ পাওয়া যায়নি।');return}
 const email=(ownerMode?document.getElementById('email')?.value:document.getElementById('customerEmail')?.value)?.trim()||'';
 if(!email){show('আগে আপনার Gmail / ইমেইল লিখুন।');return}
 try{
  const recoveryUrl=new URL('/update-password.html',location.origin);
  if(ownerMode)recoveryUrl.searchParams.set('owner','1');
  const r=await client.auth.resetPasswordForEmail(email,{redirectTo:recoveryUrl.toString()});
  if(r.error){const detail=String(r.error.message||'').toLowerCase();show(detail.includes('rate limit')||detail.includes('email rate')?'ইমেইল পাঠানোর সীমা শেষ হয়েছে। কিছুক্ষণ অপেক্ষা করুন।':'রিকভারি ইমেইল পাঠানো যায়নি: '+r.error.message)}
  else show('পাসওয়ার্ড পরিবর্তনের নিরাপদ লিংক পাঠানো হয়েছে। Inbox ও Spam দেখুন।');
 }catch(e){show('রিকভারি ইমেইল পাঠাতে সমস্যা হয়েছে।')}
});
