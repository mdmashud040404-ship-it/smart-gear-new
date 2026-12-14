const cfg=window.SG_CONFIG||{};
const ready=cfg.SUPABASE_URL.startsWith('https://')&&!cfg.SUPABASE_URL.includes('YOUR-')&&cfg.SUPABASE_ANON_KEY&&!cfg.SUPABASE_ANON_KEY.includes('YOUR_');
const db=ready&&window.supabase?window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY):null;
let activeCategory='সব', products=[];
const grid=document.getElementById('productGrid');
function card(p){return `<article class="product"><div class="photo">📦</div><p class="muted">${p.category||'Gadgets'}</p><h3>${escapeHtml(p.name)}</h3><p class="price">৳${Number(p.price||0).toLocaleString('en-US')}</p><button onclick="addCart('${p.id}')">কার্টে যোগ করুন</button></article>`}
function escapeHtml(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
async function load(){if(!db){grid.innerHTML='<p class="notice">Supabase সংযোগ দিতে public/config.js ফাইলে Project URL ও anon key বসাও।</p>';return}
 const {data,error}=await db.from('products').select('id,name,description,price,category').eq('is_active',true).order('created_at',{ascending:false});
 if(error){grid.textContent='পণ্য লোড করা যায়নি: '+error.message;return}products=data||[];render()}
function render(){const q=(document.getElementById('search')?.value||'').toLowerCase();const list=products.filter(p=>(activeCategory==='সব'||p.category===activeCategory)&&(`${p.name} ${p.description||''}`).toLowerCase().includes(q));grid.innerHTML=list.length?list.map(card).join(''):'<p>এখনো কোনো পণ্য যোগ করা হয়নি।</p>'}
document.getElementById('search')?.addEventListener('input',render);
document.querySelectorAll('[data-cat]').forEach(b=>b.addEventListener('click',()=>{activeCategory=b.dataset.cat;render()}));
window.addCart=id=>{let c=JSON.parse(localStorage.getItem('sg_cart')||'[]');c.push(id);localStorage.setItem('sg_cart',JSON.stringify(c));document.getElementById('cartCount').textContent=c.length;alert('কার্টে যোগ হয়েছে (ডেমো)')};
if(document.getElementById('cartCount'))document.getElementById('cartCount').textContent=(JSON.parse(localStorage.getItem('sg_cart')||'[]')).length;
load();
