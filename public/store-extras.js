/* SMART GEAR additive wishlist and product comparison */
(()=>{'use strict';
const W='sg_wishlist_v1',C='sg_compare_v1';
const read=k=>{try{return JSON.parse(localStorage.getItem(k)||'[]')}catch(_){return[]}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(_){}};
const esc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const snap=card=>({id:card.dataset.product||'',name:card.querySelector('h3')?.textContent?.trim()||'পণ্য',image:card.querySelector('img')?.src||'',price:card.querySelector('.sg-price-now')?.textContent?.trim()||'দাম জানতে যোগাযোগ করুন'});
function init(){if(document.getElementById('sgExtraDock'))return;
const dock=document.createElement('aside');dock.id='sgExtraDock';dock.innerHTML='<button data-open-extra="wish">♡ পছন্দ <b id="sgWishCount">0</b></button><button data-open-extra="compare">⇄ তুলনা <b id="sgCompareCount">0</b></button>';
const panel=document.createElement('section');panel.id='sgExtraPanel';panel.hidden=true;panel.innerHTML='<header><strong id="sgExtraTitle">SMART GEAR</strong><button id="sgExtraClose" type="button">×</button></header><div id="sgExtraContent"></div>';document.body.append(dock,panel);
dock.addEventListener('click',e=>{const b=e.target.closest('[data-open-extra]');if(b)open(b.dataset.openExtra)});
panel.querySelector('#sgExtraClose').onclick=()=>panel.hidden=true;}
function counts(){document.getElementById('sgWishCount').textContent=read(W).length;document.getElementById('sgCompareCount').textContent=read(C).length;}
function open(type){init();const key=type==='wish'?W:C,items=read(key),panel=document.getElementById('sgExtraPanel'),content=document.getElementById('sgExtraContent');panel.hidden=false;document.getElementById('sgExtraTitle').textContent=type==='wish'?'♡ পছন্দের পণ্য':'⇄ পণ্য তুলনা';
if(!items.length){content.innerHTML='<p>এখনো কোনো পণ্য যোগ করা হয়নি।</p>';return;}
content.innerHTML='<div class="sg-extra-list">'+items.map(p=>'<article class="sg-extra-item">'+(p.image?'<img src="'+esc(p.image)+'" alt="">':'')+'<div><strong>'+esc(p.name)+'</strong><small>'+esc(p.price)+'</small><button data-extra-remove="'+esc(p.id)+'" type="button">সরান</button></div></article>').join('')+'</div>';
content.querySelectorAll('[data-extra-remove]').forEach(b=>b.onclick=()=>{write(key,read(key).filter(p=>String(p.id)!==String(b.dataset.extraRemove)));open(type);counts()});}
function enhance(){init();document.querySelectorAll('#productGrid article.product[data-product]').forEach(card=>{if(card.dataset.sgExtraReady)return;card.dataset.sgExtraReady='1';const row=document.createElement('div');row.className='sg-extra-card-actions';row.innerHTML='<button type="button" data-extra-add="wish">♡ পছন্দে রাখুন</button><button type="button" data-extra-add="compare">⇄ তুলনা করুন</button>';card.append(row);row.onclick=e=>{const b=e.target.closest('[data-extra-add]');if(!b)return;const type=b.dataset.extraAdd,key=type==='wish'?W:C,p=snap(card),list=read(key);if(list.some(x=>String(x.id)===String(p.id))){open(type);return}if(type==='compare'&&list.length>=3){alert('সর্বোচ্চ ৩টি পণ্য তুলনা করা যাবে।');return}list.push(p);write(key,list);counts();b.textContent='✓ যোগ হয়েছে'};});counts();}
function start(){enhance();const g=document.getElementById('productGrid');if(g)new MutationObserver(enhance).observe(g,{childList:true,subtree:true});else{const retry=new MutationObserver(()=>{const grid=document.getElementById('productGrid');if(grid){retry.disconnect();enhance();new MutationObserver(enhance).observe(grid,{childList:true,subtree:true})}});retry.observe(document.body,{childList:true,subtree:true});}}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();