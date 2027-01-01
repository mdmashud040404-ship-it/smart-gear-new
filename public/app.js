const cfg=window.SG_CONFIG||{};
const ready=cfg.SUPABASE_URL?.startsWith('https://')&&cfg.SUPABASE_ANON_KEY&&!cfg.SUPABASE_ANON_KEY.includes('YOUR_');
const db=ready&&window.supabase?window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY):null;
let recommendationsRequested=false,activeCategory='সব',products=[],categoryNames=[],selectedProductQty=1,scanFeaturedProductId=null,scanAnimationActive=false,scanAnimationTimer=null;
const grid=document.getElementById('productGrid');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function socialKey(id){return 'sg_social_'+id}
function getSocial(id){try{return JSON.parse(localStorage.getItem(socialKey(id))||'{}')}catch(e){return {}}}
function socialCard(id){const s=getSocial(id);return '<div class="social-actions"><button type="button" class="social-btn '+(s.liked?'is-liked':'')+'" data-social="like" data-id="'+esc(id)+'">♥ লাইক '+Number(s.likes||0)+'</button><button type="button" class="social-btn" data-social="comment" data-id="'+esc(id)+'">▢ কমেন্ট ('+(s.comments||[]).length+')</button><button type="button" class="social-btn" data-social="share" data-id="'+esc(id)+'">↗ শেয়ার</button><button type="button" class="social-btn '+(s.saved?'is-saved':'')+'" data-social="save" data-id="'+esc(id)+'">'+(s.saved?'★':'☆')+' সেভ</button></div>'}
function ensureCommentModal(){if(document.getElementById('sgCommentModal'))return;const m=document.createElement('div');m.id='sgCommentModal';m.className='sg-comment-modal';m.hidden=true;m.innerHTML='<div class="sg-comment-dialog" role="dialog" aria-modal="true" aria-labelledby="sgCommentTitle"><header class="sg-comment-header"><div><strong id="sgCommentTitle">পণ্যের কমেন্ট</strong><small id="sgCommentProduct"></small></div><button type="button" id="sgCommentClose" aria-label="বন্ধ করুন">×</button></header><div id="sgCommentList" class="sg-comment-list"></div><form id="sgCommentForm" class="sg-comment-form"><textarea id="sgCommentInput" maxlength="500" rows="3" placeholder="আপনার মন্তব্য লিখুন..." required></textarea><button type="submit">কমেন্ট পোস্ট করুন</button></form></div>';document.body.appendChild(m);m.addEventListener('click',e=>{if(e.target===m)m.hidden=true});m.querySelector('#sgCommentClose').addEventListener('click',()=>m.hidden=true);m.querySelector('#sgCommentForm').addEventListener('submit',e=>{e.preventDefault();const id=m.dataset.productId,input=m.querySelector('#sgCommentInput'),value=input.value.trim();if(!value)return;const s=getSocial(id);s.comments=s.comments||[];s.comments.push({text:value,createdAt:Date.now()});localStorage.setItem(socialKey(id),JSON.stringify(s));input.value='';renderCommentModal(id);render()});}
function renderCommentModal(id){ensureCommentModal();const m=document.getElementById('sgCommentModal');m.dataset.productId=id;const p=products.find(x=>String(x.id)===String(id));m.querySelector('#sgCommentProduct').textContent=p?.name||'';const comments=getSocial(id).comments||[];m.querySelector('#sgCommentList').innerHTML=comments.length?comments.map((c,i)=>{const obj=typeof c==='string'?{text:c}:c;return '<article class="sg-comment-item"><p>'+esc(obj.text)+'</p><button type="button" class="sg-comment-delete" data-delete-comment="'+i+'" data-id="'+esc(id)+'">ডিলিট</button></article>'}).join(''):'<p class="sg-comment-empty">এখনো কোনো কমেন্ট নেই। প্রথম কমেন্টটি করুন।</p>';m.querySelectorAll('[data-delete-comment]').forEach(b=>b.addEventListener('click',()=>{const s=getSocial(id);s.comments=(s.comments||[]).filter((_,i)=>i!==Number(b.dataset.deleteComment));localStorage.setItem(socialKey(id),JSON.stringify(s));renderCommentModal(id);render()}));m.hidden=false;m.querySelector('#sgCommentInput').focus();}

function renderProductReviewLinks(p){
 // Prefer the model identity, excluding category and marketing descriptions.
 // Examples: "Sannai SC-08 | 3-in-1 Cable" -> "Sannai SC-08";
 // "Sannai SONIVO SE-800T Type-C Wired Earphone..." -> "Sannai SONIVO SE-800T".
 // Quick Overview and Product Compatible are intentionally not included.
 const rawName=String(p.name||'').replace(/\s+/g,' ').trim();
 const namePart=rawName.split(/\s*[|｜]\s*/)[0].trim()||rawName;
 const words=namePart.split(' ').filter(Boolean);
 const modelIndex=words.findIndex((word,index)=>index>0&&/[0-9]/.test(word)&&/[A-Za-z]/.test(word));
 const identity=(modelIndex>=0?words.slice(0,modelIndex+1).join(' '):namePart)
  .replace(/[，,;:]+$/g,'').trim()||rawName.replace(/[，,;:]+$/g,'').trim();
 // Avoid exact-phrase quotes: many review pages do not index the full model phrase exactly.
 const reviewQuery=identity;
 const platforms=[
  {name:'YouTube',label:'ভিডিও রিভিউ',url:'https://www.youtube.com/results?search_query='+encodeURIComponent(reviewQuery)},
  {name:'Google',label:'ওয়েব রিভিউ',url:'https://www.google.com/search?q='+encodeURIComponent(identity)},
  {name:'Facebook',label:'পোস্ট ও আলোচনা',url:'https://www.facebook.com/search/top?q='+encodeURIComponent(identity)},
  {name:'TikTok',label:'ছোট ভিডিও রিভিউ',url:'https://www.tiktok.com/search?q='+encodeURIComponent(reviewQuery)},
  {name:'Reddit',label:'ব্যবহারকারীর মতামত',url:'https://www.reddit.com/search/?q='+encodeURIComponent(reviewQuery)},
  {name:'Daraz',label:'পণ্যের রেটিং খুঁজুন',url:'https://www.daraz.com.bd/catalog/?q='+encodeURIComponent(identity)}
 ];
 return '<section class="sg-product-review-block"><div class="sg-review-heading"><strong>🔎 বিভিন্ন প্ল্যাটফর্মে Review</strong><small>একই পণ্যের রিভিউ ও ব্যবহারকারীর মতামত খুঁজুন</small></div><div class="sg-review-links">'+platforms.map(x=>'<a class="sg-review-link" href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer"><span>'+esc(x.name)+'</span><small>'+esc(x.label)+' ↗</small></a>').join('')+'</div><p class="sg-review-disclaimer">লিংকগুলো সংশ্লিষ্ট প্ল্যাটফর্মে সার্চ খুলবে। ফলাফলে মডেল ও পণ্যের নাম মিলিয়ে নেবেন।</p></section>';
}
function ensureProductModal(){if(document.getElementById('sgProductModal'))return;const m=document.createElement('div');m.id='sgProductModal';m.className='sg-product-modal';m.hidden=true;m.innerHTML='<div class="sg-product-dialog" role="dialog" aria-modal="true" aria-label="পণ্যের বিস্তারিত"><button type="button" class="sg-product-close" aria-label="বন্ধ করুন">×</button><div class="sg-product-media" id="sgProductMedia"></div><div class="sg-product-info"><p class="muted" id="sgProductCategory"></p><h2 id="sgProductName"></h2><p id="sgProductSerial" class="sg-product-serial"></p><div id="sgProductBadges"></div><div id="sgProductPrice"></div><p id="sgProductDescription" class="sg-product-description"></p><div id="sgProductReviewLinks"></div><section id="sgQuickOverviewSection" class="sg-product-spec-block" hidden><h3>Quick Overview</h3><ul id="sgQuickOverview"></ul></section><section id="sgCompatibleSection" class="sg-product-spec-block" hidden><h3>Product Compatible</h3><div id="sgProductCompatible" class="sg-compatible-tags"></div></section><section id="sgConnectorSection" class="sg-product-spec-block" hidden><h3>🔌 কানেক্টর টাইপ</h3><div id="sgProductConnectors" class="sg-compatible-tags"></div></section><section class="sg-product-coupons"><div class="sg-product-coupon-heading"><strong>🎟️ কুপন ও ভাউচার</strong><small>এই পণ্যের বিস্তারিতের মধ্যেই পাওয়া যাবে</small></div><div id="sgProductCouponList" class="sg-product-coupon-list"><p class="sg-coupon-loading">কুপন ও ভাউচার খোঁজা হচ্ছে...</p></div></section><div class="sg-product-quantity" aria-label="পণ্যের পরিমাণ"><span>পরিমাণ</span><div class="sg-qty-control"><button type="button" id="sgQtyMinus" aria-label="একটি কমান">−</button><strong id="sgQtyValue">১</strong><button type="button" id="sgQtyPlus" aria-label="একটি বাড়ান">+</button></div></div><button type="button" id="sgProductOrder" class="sg-product-order">এখনই অর্ডার করুন</button></div></div>';document.body.appendChild(m);m.querySelector('#sgQtyMinus').addEventListener('click',()=>{selectedProductQty=Math.max(1,selectedProductQty-1);m.querySelector('#sgQtyValue').textContent=selectedProductQty.toLocaleString('bn-BD')});m.querySelector('#sgQtyPlus').addEventListener('click',()=>{selectedProductQty=Math.min(99,selectedProductQty+1);m.querySelector('#sgQtyValue').textContent=selectedProductQty.toLocaleString('bn-BD')});m.addEventListener('click',e=>{if(e.target===m||e.target.closest('.sg-product-close'))m.hidden=true});document.addEventListener('keydown',e=>{if(e.key==='Escape')m.hidden=true});}
function showProductDetails(id){const p=products.find(x=>String(x.id)===String(id));if(!p)return;rememberProductView(id);renderRecommendations();selectedProductQty=1;ensureProductModal();const m=document.getElementById('sgProductModal'),original=Math.max(0,Number(p.price)||0),sale=Math.min(99,Math.max(0,Number(p.discount_percent)||0)),finalPrice=original*(100-sale)/100,saved=original-finalPrice;const gallery=Array.isArray(p.image_urls)&&p.image_urls.length?p.image_urls:(p.image_url?[p.image_url]:[]);m.querySelector('#sgProductMedia').innerHTML=gallery.length?'<div class="sg-product-gallery" role="group" aria-label="ছবি ডানে-বামে সোয়াইপ করুন">'+gallery.slice(0,6).map((url,i)=>'<img src="'+esc(url)+'" alt="'+esc(p.name)+' — ছবি '+(i+1)+'" loading="lazy">').join('')+'</div>':'<div class="sg-product-no-image">📦</div>';m.querySelector('#sgProductCategory').textContent=p.category||'পণ্য';m.querySelector('#sgProductName').textContent=p.name;m.querySelector('#sgProductSerial').textContent='Serial Number: '+(p.serial_number||'—');m.querySelector('#sgProductBadges').innerHTML=(sale?'<span class="pill">-'+sale+'% ছাড়</span>':'')+(p.bogo_offer&&p.bogo_offer!=='none'?'<span class="pill bogo-pill">🎁 '+(p.bogo_offer==='buy1get1'?'১টি কিনলে ১টি ফ্রি':'২টি কিনলে ১টি ফ্রি')+'</span>':'');m.querySelector('#sgProductPrice').innerHTML=(sale?'<div class="sg-product-old">আগের দাম <s>৳'+original.toLocaleString('en-BD',{maximumFractionDigits:2})+'</s> · ৳'+saved.toLocaleString('en-BD',{maximumFractionDigits:2})+' ছাড়</div>':'')+'<div class="sg-product-final">৳'+finalPrice.toLocaleString('en-BD',{maximumFractionDigits:2})+'</div>';m.querySelector('#sgProductDescription').textContent=p.description||'এই পণ্যের বিস্তারিত তথ্য এখনো দেওয়া হয়নি।';m.querySelector('#sgProductReviewLinks').innerHTML=renderProductReviewLinks(p);const overview=String(p.quick_overview||'').split(/[\n,;]+/).map(v=>v.trim()).filter(Boolean);m.querySelector('#sgQuickOverviewSection').hidden=!overview.length;m.querySelector('#sgQuickOverview').innerHTML=overview.map(v=>'<li>'+esc(v)+'</li>').join('');const compatible=String(p.product_compatible||'').split(/[\n,;]+/).map(v=>v.trim()).filter(Boolean);m.querySelector('#sgCompatibleSection').hidden=!compatible.length;m.querySelector('#sgProductCompatible').innerHTML=compatible.map(v=>'<span>'+esc(v)+'</span>').join('');const connectors=Array.isArray(p.connector_types)?p.connector_types:[];m.querySelector('#sgConnectorSection').hidden=!connectors.length;m.querySelector('#sgProductConnectors').innerHTML=connectors.map(v=>'<span>'+esc(v)+'</span>').join('');m.querySelector('#sgQtyValue').textContent='১';m.querySelector('#sgProductOrder').onclick=()=>orderNow(p.id,selectedProductQty);m.hidden=false;loadProductCoupons();document.body.classList.add('sg-modal-open');m.querySelector('.sg-product-close').focus();m.addEventListener('click',function closeBody(){if(m.hidden){document.body.classList.remove('sg-modal-open');m.removeEventListener('click',closeBody)}});}
async function loadProductCoupons(){
 const box=document.getElementById('sgProductCouponList');if(!box)return;
 box.innerHTML='<p class="sg-coupon-loading">কুপন ও ভাউচার খোঁজা হচ্ছে...</p>';
 if(!db){box.innerHTML='<p class="sg-coupon-empty">এখন কুপন দেখানো যাচ্ছে না। পরে আবার চেষ্টা করুন।</p>';return}
 let {data,error}=await db.from('coupons').select('id,code,discount_type,discount_value,min_order,usage_limit,used_count,expires_at,is_active,promo_kind,delivery_discount_type,delivery_discount_value').eq('is_active',true).order('created_at',{ascending:false}).limit(30);
 // নতুন promo_kind/delivery কলাম না থাকলেও পুরোনো কুপন যেন দেখা যায়
 if(error){console.warn('Coupon extended query failed; retrying basic fields:',error.message);const fallback=await db.from('coupons').select('id,code,discount_type,discount_value,min_order,usage_limit,used_count,expires_at,is_active').eq('is_active',true).order('created_at',{ascending:false}).limit(30);data=fallback.data;error=fallback.error;}
 if(error){console.warn('Public coupon list:',error.message);box.innerHTML='<p class="sg-coupon-empty">কুপন লোড হয়নি: '+esc(error.message)+'</p>';return}
 const now=Date.now(),rows=(data||[]).filter(c=>(!c.expires_at||new Date(c.expires_at).getTime()>now)&&(!c.usage_limit||Number(c.used_count||0)<Number(c.usage_limit)));
 if(!rows.length){box.innerHTML='<p class="sg-coupon-empty">এই মুহূর্তে কোনো চালু কুপন বা ভাউচার নেই।</p>';return}
 box.innerHTML=rows.map(c=>{
  const voucher=c.promo_kind==='voucher',kind=voucher?'অফার ভাউচার':'কুপন';
  const discount=c.discount_type==='percent'?Number(c.discount_value)+'% ছাড়':'৳'+Number(c.discount_value||0).toLocaleString('en-BD')+' ছাড়';
  const delivery=c.delivery_discount_type==='free'?'ফ্রি ডেলিভারি':c.delivery_discount_type==='percent'?Number(c.delivery_discount_value||0)+'% ডেলিভারি ছাড়':c.delivery_discount_type==='fixed'?'৳'+Number(c.delivery_discount_value||0).toLocaleString('en-BD')+' ডেলিভারি ছাড়':'';
  const min=Number(c.min_order||0)>0?'সর্বনিম্ন অর্ডার ৳'+Number(c.min_order).toLocaleString('en-BD'):'সর্বনিম্ন অর্ডার নেই';
  const expiry=c.expires_at?'মেয়াদ: '+new Date(c.expires_at).toLocaleDateString('bn-BD'):'মেয়াদ সীমাহীন';
  return '<article class="sg-product-coupon '+(voucher?'is-voucher':'')+'"><div class="sg-coupon-top"><span class="sg-coupon-kind">'+kind+'</span><strong>'+esc(discount)+'</strong></div>'+(delivery?'<p class="sg-coupon-delivery">🚚 '+esc(delivery)+'</p>':'')+'<p class="sg-coupon-terms">'+esc(min)+' · '+esc(expiry)+'</p><div class="sg-coupon-code-row"><code>'+esc(c.code)+'</code><button type="button" data-copy-coupon="'+esc(c.code)+'">কোড কপি</button></div></article>';
 }).join('');
}
function getRecommendationHistory(){try{return JSON.parse(localStorage.getItem('sg_viewed_products_v1')||'[]')}catch(e){return []}}
function rememberProductView(id){const history=getRecommendationHistory().filter(x=>String(x.id)!==String(id));history.unshift({id,at:Date.now()});try{localStorage.setItem('sg_viewed_products_v1',JSON.stringify(history.slice(0,30)))}catch(e){}}
function renderRecommendations(){const target=document.getElementById('sgRecommendationGrid'),section=document.getElementById('sgRecommendations');if(!target||!section)return;if(!products.length){section.hidden=!recommendationsRequested;if(recommendationsRequested)target.innerHTML='<p class="muted">আপনার জন্য পণ্য লোড হচ্ছে...</p>';return}const history=getRecommendationHistory(),byId=new Map(products.map(p=>[String(p.id),p])),affinity=new Map();history.forEach((entry,index)=>{const p=byId.get(String(entry.id));if(!p)return;const weight=Math.max(1,6-index);if(p.category)affinity.set(p.category,(affinity.get(p.category)||0)+weight)});const recentIds=new Set(history.slice(0,3).map(x=>String(x.id)));const ranked=products.map((p,index)=>{const social=getSocial(p.id);let score=(affinity.get(p.category)||0)*2+(social.liked?5:0)+(social.saved?7:0)+(Number(p.discount_percent)>0?1:0)+(p.image_url||p.image_urls?.length?0.5:0);if(recentIds.has(String(p.id)))score-=3;return {p,score,index}}).sort((x,y)=>y.score-x.score||x.index-y.index).slice(0,4).map(x=>x.p);const hasHistory=history.some(x=>byId.has(String(x.id)));section.hidden=!recommendationsRequested;const note=document.getElementById('sgRecommendationNote');if(note)note.textContent=hasHistory?'আপনার দেখা ও পছন্দের ক্যাটাগরি অনুযায়ী বাছাই':'নতুন ও জনপ্রিয় পণ্য থেকে আপনার জন্য বাছাই';target.innerHTML=ranked.map(card).join('')}
function card(p){const original=Math.max(0,Number(p.price)||0),sale=Math.min(99,Math.max(0,Number(p.discount_percent)||0)),finalPrice=original*(100-sale)/100,saved=original-finalPrice;return '<article class="product'+(String(p.id)===String(scanFeaturedProductId)?' sg-scan-featured'+(scanAnimationActive?' sg-scan-animating':''):'')+'" data-product="'+esc(p.id)+'">'+(String(p.id)===String(scanFeaturedProductId)?'<span class="pill sg-scan-found-badge">📷 ছবি দিয়ে খুঁজে পাওয়া</span>':'')+(sale?'<span class="pill">-'+sale+'% ছাড়</span>':'')+(p.bogo_offer&&p.bogo_offer!=='none'?'<span class="pill bogo-pill">🎁 '+(p.bogo_offer==='buy1get1'?'১টি কিনলে ১টি ফ্রি':'২টি কিনলে ১টি ফ্রি')+'</span>':'')+((Array.isArray(p.image_urls)&&p.image_urls.length?p.image_urls[0]:p.image_url)?'<img src="'+esc((Array.isArray(p.image_urls)&&p.image_urls.length?p.image_urls[0]:p.image_url))+'" alt="'+esc(p.name)+'" loading="lazy">':'<div class="photo">📦</div>')+'<p class="muted">'+esc(p.category||'Gadgets')+'</p><h3>'+esc(p.name)+'</h3><small class="sg-product-serial">Serial Number: '+esc(p.serial_number||'—')+'</small><div class="sg-price-box">'+(sale?'<div class="sg-price-old"><span>আগের দাম <s>৳'+original.toLocaleString('en-BD',{maximumFractionDigits:2})+'</s></span><span class="sg-saving">−৳'+saved.toLocaleString('en-BD',{maximumFractionDigits:2})+' ছাড়</span></div>':'')+'<div class="sg-price-now">'+(sale?'ছাড়ের পর ':'')+'<strong>৳'+finalPrice.toLocaleString('en-BD',{maximumFractionDigits:2})+'</strong></div></div>'+socialCard(p.id)+'<button type="button" data-order="'+esc(p.id)+'">এখনই অর্ডার করুন</button></article>'}
async function load(){const cacheKey='sg_catalog_cache_v1';let saved=null;try{saved=JSON.parse(localStorage.getItem(cacheKey)||'null')}catch(e){}const showCache=message=>{if(saved&&Array.isArray(saved.products)){products=saved.products;categoryNames=saved.categories||[];renderCategories();render();openLinkedProductFromUrl();grid.insertAdjacentHTML('beforebegin','<p class="notice">'+esc(message)+'</p>');loadOffers();return true}return false};if(!db){if(showCache('অফলাইন মোড: আগে সংরক্ষিত পণ্য দেখানো হচ্ছে।'))return;grid.textContent='পণ্য দেখাতে ইন্টারনেট সংযোগ প্রয়োজন।';return}const withTimeout=(promise,label)=>Promise.race([promise,new Promise((_,reject)=>setTimeout(()=>reject(new Error(label+' সংযোগে সময় বেশি লাগছে।')),12000))]);try{const [catResult,productResult]=await Promise.allSettled([withTimeout(db.from('categories').select('name').order('name',{ascending:true}),'ক্যাটাগরি'),withTimeout(db.from('products').select('id,name,serial_number,description,quick_overview,product_compatible,connector_types,price,discount_percent,bogo_offer,category,image_url,image_urls').eq('is_active',true).order('created_at',{ascending:false}),'পণ্য')]);categoryNames=catResult.status==='fulfilled'&&!catResult.value.error?(catResult.value.data||[]).map(c=>c.name):[];if(productResult.status!=='fulfilled'||productResult.value.error){const reason=productResult.status==='rejected'?productResult.reason:productResult.value.error;if(showCache('সার্ভারের সংযোগে সমস্যা—আগে সংরক্ষিত পণ্য দেখানো হচ্ছে।'))return;grid.textContent='পণ্য লোড করা যায়নি: '+(reason?.message||'সার্ভারের সঙ্গে সংযোগ করা যাচ্ছে না।');return}products=productResult.value.data||[];if(!categoryNames.length)categoryNames=[...new Set(products.map(p=>p.category).filter(Boolean))];try{localStorage.setItem(cacheKey,JSON.stringify({products,categories:categoryNames,savedAt:Date.now()}))}catch(e){}renderCategories();render();openLinkedProductFromUrl();loadOffers()}catch(error){if(showCache('সংযোগে সমস্যা—আগে সংরক্ষিত পণ্য দেখানো হচ্ছে।'))return;grid.textContent='পণ্য লোড করা যায়নি: '+(error?.message||'আবার চেষ্টা করুন।')}}
function openLinkedProductFromUrl(){const id=new URLSearchParams(location.search).get('product');if(!id)return;const p=products.find(x=>String(x.id)===String(id));if(p){history.replaceState(null,'',location.pathname);showProductDetails(id)}}
function renderCategories(){const el=document.getElementById('categoryChips');const cats=categoryNames.length?categoryNames:[...new Set(products.map(p=>p.category).filter(Boolean))];const count=cat=>products.filter(p=>cat==='সব'||p.category===cat).length;el.innerHTML='<button type="button" data-cat="সব" class="'+(activeCategory==='সব'?'is-active':'')+'" aria-pressed="'+(activeCategory==='সব')+'">সব পণ্য <span class="category-count">'+count('সব')+'</span></button>'+cats.map(c=>'<button type="button" data-cat="'+esc(c)+'" class="'+(activeCategory===c?'is-active':'')+'" aria-pressed="'+(activeCategory===c)+'">'+esc(c)+' <span class="category-count">'+count(c)+'</span></button>').join('');el.querySelectorAll('[data-cat]').forEach(b=>b.addEventListener('click',()=>{activeCategory=b.dataset.cat;renderCategories();render()}))}
function render(){const q=(document.getElementById('search')?.value||'').toLowerCase().trim();const list=products.filter(p=>(activeCategory==='সব'||p.category===activeCategory)&&(`${p.name} ${p.description||''} ${p.category||''}`).toLowerCase().includes(q)).sort((a,b)=>Number(String(b.id)===String(scanFeaturedProductId))-Number(String(a.id)===String(scanFeaturedProductId)));let status=document.getElementById('productCountSummary');if(!status){status=document.createElement('div');status.id='productCountSummary';status.className='product-count-summary';grid.parentNode.insertBefore(status,grid)}status.textContent=list.length+'টি পণ্য পাওয়া গেছে'+(activeCategory==='সব'?'':' · '+activeCategory);grid.innerHTML=list.length?list.map(card).join(''):'<div class="category-empty"><strong>এই ক্যাটাগরিতে এখনো কোনো পণ্য নেই</strong><span>অন্য ক্যাটাগরি নির্বাচন করে দেখুন।</span></div>';renderRecommendations();window.sgRefreshRecentlyViewed?.()}
let publicOfferTimer=null;function publicOfferCountdown(value){const ms=new Date(value).getTime()-Date.now();if(!Number.isFinite(ms)||ms<=0)return 'অফারের মেয়াদ শেষ';const d=Math.floor(ms/86400000),h=Math.floor(ms%86400000/3600000),m=Math.floor(ms%3600000/60000),s=Math.floor(ms%60000/1000);return '⏳ '+(d?d+' দিন ':'')+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')+' বাকি'}async function loadOffers(){
 const target=document.getElementById('offerGrid');if(!target)return;
 if(!db){let saved=[];try{saved=JSON.parse(localStorage.getItem('sg_offers_cache_v1')||'[]')}catch(e){}target.innerHTML=saved.length?saved.map(o=>'<article class="product sg-public-offer">'+(o.title?'<h3>'+esc(o.title)+'</h3>':'')+'<p>'+esc(o.description||'')+'</p></article>').join(''):'<p class="muted">অফলাইনে সংরক্ষিত অফার নেই।</p>';return}
 const {data,error}=await db.from('offers').select('title,description,image_url,image_urls,expires_at').eq('is_active',true).order('created_at',{ascending:false});
 const rows=(data||[]).filter(o=>!o.expires_at||new Date(o.expires_at).getTime()>Date.now());
 if(!error){try{localStorage.setItem('sg_offers_cache_v1',JSON.stringify(rows))}catch(e){}}
 target.innerHTML=error?'<p>অফার লোড করা যায়নি।</p>':rows.map(o=>{
  const pics=Array.isArray(o.image_urls)&&o.image_urls.length?o.image_urls:(o.image_url?[o.image_url]:[]);
  return '<article class="product sg-public-offer"><div class="sg-offer-images">'+pics.slice(0,3).map((url,n)=>'<img src="'+esc(url)+'" alt="'+esc(o.title||'SMART GEAR অফার')+' — ছবি '+(n+1)+'" loading="lazy">').join('')+'</div>'+(o.title?'<h3>'+esc(o.title)+'</h3>':'')+(o.description?'<p>'+esc(o.description)+'</p>':'')+(o.expires_at?'<div class="sg-offer-countdown" data-public-offer-expiry="'+esc(o.expires_at)+'">'+publicOfferCountdown(o.expires_at)+'</div>':'')+'</article>'
 }).join('')||'<p class="muted">এখন কোনো চলমান অফার নেই।</p>';
 const cards=Array.from(target.querySelectorAll('.sg-public-offer'));
 function sizePoster(card){
  const images=Array.from(card.querySelectorAll('img')).filter(img=>img.complete&&img.naturalWidth>0);
  if(!images.length)return;
  const available=Math.max(160,Math.min(window.innerWidth-40,1200));
  const imageWidths=images.map(img=>Math.min(img.naturalWidth,available));
  const contentWidth=Math.max(1,...imageWidths);
  const borderWidth=6;
  card.style.setProperty('display','block','important');
  card.style.setProperty('width',(contentWidth+borderWidth)+'px','important');
  card.style.setProperty('max-width','calc(100vw - 28px)','important');
  card.style.setProperty('min-width','0','important');
  card.style.setProperty('box-sizing','border-box','important');
  card.style.setProperty('justify-self','center','important');
  card.style.setProperty('margin','0 auto','important');
  card.style.setProperty('padding','0','important');
  const media=card.querySelector('.sg-offer-images');
  if(media){media.style.setProperty('display','flex','important');media.style.setProperty('flex-direction','column','important');media.style.setProperty('align-items','center','important');media.style.setProperty('gap','0','important');media.style.setProperty('width',contentWidth+'px','important');media.style.setProperty('max-width','100%','important');}
  images.forEach(img=>{img.style.setProperty('display','block','important');img.style.setProperty('width','auto','important');img.style.setProperty('max-width',contentWidth+'px','important');img.style.setProperty('height','auto','important');img.style.setProperty('max-height','none','important');img.style.setProperty('object-fit','contain','important');img.style.setProperty('margin','0 auto','important')});
 }
 target.style.setProperty('display','grid','important');target.style.setProperty('grid-template-columns','minmax(0,1fr)','important');target.style.setProperty('width','100%','important');target.style.setProperty('justify-items','center','important');target.style.setProperty('align-items','start','important');
 cards.forEach(card=>{card.querySelectorAll('img').forEach(img=>{if(img.complete)sizePoster(card);else img.addEventListener('load',()=>sizePoster(card),{once:true})});});
 const resize=()=>cards.forEach(sizePoster);window.removeEventListener('resize',window.sgOfferPosterResize);window.sgOfferPosterResize=resize;window.addEventListener('resize',resize,{passive:true});
 if(publicOfferTimer)clearInterval(publicOfferTimer);
 publicOfferTimer=setInterval(()=>{document.querySelectorAll('[data-public-offer-expiry]').forEach(el=>{el.textContent=publicOfferCountdown(el.dataset.publicOfferExpiry);if(new Date(el.dataset.publicOfferExpiry).getTime()<=Date.now())el.closest('.sg-public-offer')?.remove()})},1000);
}
window.orderNow=(id,qty=1)=>{const count=Math.max(1,Math.min(99,Number(qty)||1));localStorage.setItem('sg_cart',JSON.stringify(Array(count).fill(id)));location.href='/cart.html'};
document.addEventListener('click',async e=>{const copy=e.target.closest('[data-copy-coupon]');if(copy){const code=copy.dataset.copyCoupon;try{await navigator.clipboard.writeText(code);copy.textContent='কপি হয়েছে ✓'}catch(err){const t=document.createElement('textarea');t.value=code;document.body.appendChild(t);t.select();try{document.execCommand('copy');copy.textContent='কপি হয়েছে ✓'}catch(e){copy.textContent=code}t.remove()}return}const b=e.target.closest('[data-order]');if(b){orderNow(b.dataset.order);return}const x=e.target.closest('[data-social]');if(!x){const productCard=e.target.closest('.product[data-product]');if(productCard&&!e.target.closest('button,a'))showProductDetails(productCard.dataset.product);return}const id=x.dataset.id,act=x.dataset.social,s=getSocial(id);if(act==='like'){s.liked=!s.liked;s.likes=Math.max(0,Number(s.likes||0)+(s.liked?1:-1));localStorage.setItem(socialKey(id),JSON.stringify(s));render()}else if(act==='save'){s.saved=!s.saved;localStorage.setItem(socialKey(id),JSON.stringify(s));render()}else if(act==='comment'){renderCommentModal(id)}else if(act==='share'){const p=products.find(v=>String(v.id)===String(id));const url=location.origin+'/#products';try{if(navigator.share)await navigator.share({title:p?.name||'SMART GEAR',text:'SMART GEAR-এ পণ্যটি দেখুন',url});else{await navigator.clipboard.writeText(url);alert('লিংক কপি হয়েছে')}}catch(err){}}});
document.getElementById('search')?.addEventListener('input',render);
load();

/* SMART GEAR Product Scan: identify a photo, then match only active catalog items */
(function(){
 const button=document.getElementById('sgProductScanBtn'),picker=document.getElementById('sgProductScanFile');
 if(!button||!picker)return;
 button.addEventListener('click',()=>picker.click());
 async function prepareScanImage(file){
  const limit=4.5*1024*1024;
  if(file.size<=limit)return {blob:file,mimeType:file.type};
  let bitmap=null,url=null;
  try{
   if('createImageBitmap'in window)bitmap=await createImageBitmap(file);
   else{url=URL.createObjectURL(file);bitmap=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=url});}
   const sourceWidth=bitmap.width,sourceHeight=bitmap.height;let maxSide=1800;
   for(let attempt=0;attempt<5;attempt++){
    const scale=Math.min(1,maxSide/Math.max(sourceWidth,sourceHeight)),canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(sourceWidth*scale));canvas.height=Math.max(1,Math.round(sourceHeight*scale));
    const ctx=canvas.getContext('2d');if(!ctx)throw new Error('ছবি কমপ্রেস করা যাচ্ছে না।');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    for(let quality=.84;quality>=.48;quality-=.09){const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));if(blob&&blob.size<=limit)return {blob,mimeType:'image/jpeg'};}
    maxSide=Math.round(maxSide*.78);
   }
   throw new Error('ছবিটি ছোট করা যায়নি। অন্য ছবি নির্বাচন করুন।');
  }finally{if(bitmap&&typeof bitmap.close==='function')bitmap.close();if(url)URL.revokeObjectURL(url);}
 }
 picker.addEventListener('change',async()=>{
  const file=picker.files&&picker.files[0];if(!file)return;
  if(!/^image\//.test(file.type)){alert('JPG, PNG বা WEBP ছবি নির্বাচন করুন।');picker.value='';return;}
  let box=document.getElementById('sgProductScanResults');
  if(!box){box=document.createElement('section');box.id='sgProductScanResults';box.className='sg-scan-results';document.getElementById('products')?.prepend(box);}
  box.innerHTML='<p class="sg-scan-status sg-scan-loading" role="status" aria-live="polite">ছবি বিশ্লেষণ করে SMART GEAR-এর পণ্য খোঁজা হচ্ছে…</p>';
  button.disabled=true;
  try{
   const prepared=await prepareScanImage(file);
   const reader=new FileReader();
   const dataUrl=await new Promise((resolve,reject)=>{reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(prepared.blob)});
   const cfg=window.SG_CONFIG||{};
   if(!cfg.SUPABASE_URL||!cfg.SUPABASE_ANON_KEY)throw new Error('AI সংযোগের কনফিগারেশন পাওয়া যায়নি।');
   const response=await fetch(cfg.SUPABASE_URL.replace(/\/$/,'')+'/functions/v1/quick-processor',{method:'POST',headers:{'Content-Type':'application/json','apikey':cfg.SUPABASE_ANON_KEY},body:JSON.stringify({message:'ছবিতে থাকা পণ্যটির সংক্ষিপ্ত সঠিক নাম, ব্র্যান্ড, মডেল ও প্রধান বৈশিষ্ট্য শনাক্ত করো। শুধু শনাক্তকরণের তথ্য দাও।',image:{mimeType:prepared.mimeType,data:dataUrl.split(',')[1]||''}})});
   const payload=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(payload.error||'ছবি বিশ্লেষণ করা যায়নি।');
   const identified=String(payload.answer||'').trim();
   if(!identified)throw new Error('ছবি থেকে পণ্য শনাক্ত করা যায়নি।');
   const cleanText=identified
    .replace(/আসসালামু আলাইকুম!?/gi,'')
    .replace(/আমি\s+SMART\s+GEAR\s+Assistant[^\n.!?]*[.!?]?/gi,'')
    .replace(/ওয়েবসাইট ও অন্যান্য বিষয়ে কী জানতে চান\??/gi,'')
    .trim();
   const detailOnly=cleanText||identified;
   const modelMatch=detailOnly.match(/(?:মডেল\s*[:：-]?\s*|\bmodel\s*[:：-]?\s*)([A-Z0-9][A-Z0-9._/-]{1,})/i);
   const modelCode=modelMatch?.[1]?.toLocaleLowerCase()||'';
   const words=detailOnly.toLocaleLowerCase().match(/[a-z0-9\u0980-\u09ff]{3,}/g)||[];
   const stop=new Set(['the','and','with','this','that','product','image','photo','brand','model','charger','পণ্যটি','একটি','হলো','হতে','পারে','এটি','এর','জন্য','সাথে','দেখা','যাচ্ছে','ব্র্যান্ড','মডেল','পণ্য','চার্জার','মোবাইল']);
   const terms=[...new Set(words.filter(w=>!stop.has(w)))];
   const ranked=(products||[]).map(p=>{
    const hay=[p.name,p.category,p.description,p.quick_overview,p.product_compatible].join(' ').toLocaleLowerCase();
    const modelFound=modelCode ? hay.includes(modelCode) : false;
    const score=terms.reduce((n,w)=>n+(hay.includes(w)?1:0),0);
    return {p,score,modelFound};
   }).filter(x=>modelCode ? x.modelFound : x.score>=2)
     .sort((a,b)=>Number(b.modelFound)-Number(a.modelFound)||b.score-a.score).slice(0,6);
   if(ranked.length){scanFeaturedProductId=ranked[0].p.id;scanAnimationActive=true;if(scanAnimationTimer)clearTimeout(scanAnimationTimer);scanAnimationTimer=setTimeout(()=>{scanAnimationActive=false;render();},8500);activeCategory='সব';const searchInput=document.getElementById('search');if(searchInput)searchInput.value='';renderCategories();render();}
   const detailText=detailOnly.replace(/\*\*/g,'').replace(/\*/g,'').replace(/^\s*[-•]\s*/gm,'• ');
    const detailHtml=esc(detailText).replace(/\r?\n/g,'<br>');
    box.innerHTML='<h3>📷 ছবি দিয়ে খোঁজার ফলাফল</h3><p class="sg-scan-status">AI শনাক্ত করেছে</p><div class="sg-scan-identification"><strong>পণ্যের শনাক্তকরণের বিস্তারিত</strong><div>'+detailHtml+'</div></div>'+(ranked.length?'<div class="grid">'+ranked.map(x=>card(x.p)).join('')+'</div>':'<article class="sg-stock-alert" role="status" aria-live="polite"><div class="sg-stock-orbit sg-stock-orbit-one"></div><div class="sg-stock-orbit sg-stock-orbit-two"></div><div class="sg-stock-alert-top"><span class="sg-stock-icon" aria-hidden="true">✦</span><span class="sg-stock-status-pill"><i></i> PRODUCT STATUS</span></div><div class="sg-stock-visual" aria-hidden="true"><div class="sg-stock-cube"><span>SG</span></div><span class="sg-stock-spark sg-stock-spark-one">✦</span><span class="sg-stock-spark sg-stock-spark-two">✧</span></div><h4>🔍 পণ্যটি সফলভাবে শনাক্ত করা হয়েছে!</h4><p>💙 এই মুহূর্তে পণ্যটি আমাদের স্টকে উপলভ্য নেই।</p><div class="sg-stock-next"><span class="sg-stock-next-icon">↗</span><span><strong>তবে চিন্তার কিছু নেই!</strong><small>পরবর্তী স্টক আপডেটে পণ্যটি SMART GEAR-এ যুক্ত হতে পারে।</small></span></div><div class="sg-stock-footer">📢 নতুন স্টক ও পণ্যের আপডেট জানতে আমাদের ওয়েবসাইটে চোখ রাখুন।</div><b class="sg-stock-brand">SMART GEAR <span>— আপনার পছন্দ, আমাদের অগ্রাধিকার!</span></b></article>');
   box.scrollIntoView({behavior:'smooth',block:'start'});
  }catch(err){box.innerHTML='<p class="sg-scan-status">'+esc(err.message||'সমস্যা হয়েছে। আবার চেষ্টা করুন।')+'</p>';}
  finally{button.disabled=false;picker.value='';}
 });
})();

/* Product review platform links */
(function(){if(document.getElementById('sgProductReviewStyles'))return;const s=document.createElement('style');s.id='sgProductReviewStyles';s.textContent=`
.sg-product-review-block{margin:18px 0;padding:15px;border:1px solid rgba(59,130,246,.22);border-radius:16px;background:linear-gradient(145deg,rgba(15,23,42,.055),rgba(59,130,246,.07))}
.sg-review-heading{display:flex;flex-direction:column;gap:5px;margin-bottom:12px}.sg-review-heading strong{font-size:15px}.sg-review-heading small,.sg-review-disclaimer{font-size:12px;opacity:.72}
.sg-review-links{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
.sg-review-link{display:flex;flex-direction:column;gap:4px;padding:11px;border:1px solid rgba(100,116,139,.25);border-radius:12px;text-decoration:none!important;color:inherit!important;background:rgba(255,255,255,.72);transition:transform .2s ease,border-color .2s ease}
.sg-review-link:hover{transform:translateY(-2px);border-color:#38bdf8}.sg-review-link span{font-size:14px;font-weight:800}.sg-review-link small{font-size:11px;opacity:.72}.sg-review-disclaimer{margin:11px 0 0;line-height:1.5}
@media(prefers-color-scheme:dark){.sg-review-link{background:rgba(15,23,42,.65)}}
`;document.head.appendChild(s)})();
/* High-visibility 3D scan-match highlight. */
(function(){if(document.getElementById('sgScanHighlightStyles'))return;const s=document.createElement('style');s.id='sgScanHighlightStyles';s.textContent=`
.product.sg-scan-featured{position:relative;isolation:isolate;overflow:hidden!important;border:2px solid #38bdf8!important;border-radius:18px;box-shadow:0 0 0 3px rgba(56,189,248,.22),0 12px 34px rgba(14,165,233,.32),0 0 28px rgba(124,58,237,.24)!important;transform-style:preserve-3d}
.product.sg-scan-featured .sg-scan-found-badge{position:relative;z-index:3;display:inline-flex;align-items:center;gap:7px;margin:0 0 12px;padding:10px 15px;border:1px solid rgba(255,255,255,.6);border-radius:999px;background:linear-gradient(110deg,#0284c7,#4f46e5,#9333ea,#0284c7);background-size:250% 100%;color:#fff;font-size:14px;font-weight:900;letter-spacing:.02em;box-shadow:0 7px 22px rgba(37,99,235,.5);animation:sgBadgeShine 1.8s linear infinite,sgBadgePop .65s cubic-bezier(.2,1.6,.4,1) both}
.product.sg-scan-animating{z-index:2;animation:sgScan3D 1.7s cubic-bezier(.2,.75,.25,1) 5;transform-origin:center center;will-change:transform,filter}
.product.sg-scan-animating:before{content:'';position:absolute;inset:0;z-index:1;pointer-events:none;background:linear-gradient(180deg,transparent 0%,rgba(34,211,238,.06) 38%,rgba(125,211,252,.48) 50%,rgba(124,58,237,.08) 58%,transparent 100%);transform:translateY(-110%);animation:sgScanBeam 1.7s ease-in-out 5}
.product.sg-scan-animating:after{content:'';position:absolute;inset:3px;z-index:2;pointer-events:none;border:3px solid #67e8f9;border-radius:14px;box-shadow:inset 0 0 22px rgba(34,211,238,.28),0 0 25px rgba(59,130,246,.65);animation:sgScanOutline 1.7s ease-in-out 5}
.product.sg-scan-animating img{transform:perspective(700px) rotateY(-7deg) rotateX(4deg) scale(1.045);filter:drop-shadow(0 12px 12px rgba(37,99,235,.32));transition:transform .5s ease,filter .5s ease}
@keyframes sgScan3D{0%,100%{transform:perspective(900px) translateY(0) rotateX(0) scale(1);filter:brightness(1)}35%{transform:perspective(900px) translateY(-13px) rotateX(4deg) scale(1.035);filter:brightness(1.13) saturate(1.2)}65%{transform:perspective(900px) translateY(-5px) rotateX(-2deg) scale(1.018);filter:brightness(1.08)}}
@keyframes sgScanBeam{0%{transform:translateY(-110%);opacity:0}25%{opacity:1}75%{opacity:1}100%{transform:translateY(110%);opacity:0}}
@keyframes sgScanOutline{0%,100%{opacity:.55;box-shadow:inset 0 0 8px rgba(34,211,238,.12),0 0 8px rgba(59,130,246,.25)}50%{opacity:1;box-shadow:inset 0 0 28px rgba(34,211,238,.38),0 0 32px rgba(59,130,246,.85)}}
@keyframes sgBadgeShine{to{background-position:250% 0}}
@keyframes sgBadgePop{0%{transform:translateY(10px) scale(.72);opacity:0}100%{transform:translateY(0) scale(1);opacity:1}}
@media(prefers-reduced-motion:reduce){.product.sg-scan-animating,.product.sg-scan-animating:before,.product.sg-scan-animating:after,.product.sg-scan-animating img,.product.sg-scan-featured .sg-scan-found-badge{animation:none!important;transform:none!important;transition:none!important}}
`;document.head.appendChild(s)})();

/* Main-menu shortcut for AI recommendations */
(function(){const link=document.querySelector('nav a.sg-ai-recommend-nav');if(!link)return;link.addEventListener('click',function(event){event.preventDefault();recommendationsRequested=true;const section=document.getElementById('sgRecommendations');if(!section)return;section.hidden=false;renderRecommendations();section.scrollIntoView({behavior:'smooth',block:'start'});});})();
