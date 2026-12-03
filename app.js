const DB='baby-reels-db', STORE='videos';let db, allVideos=[], mode='all', currentUrls=[];
const $=id=>document.getElementById(id);
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2400)}
function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:'id'});r.onsuccess=()=>{db=r.result;res()};r.onerror=()=>rej(r.error)})}
function req(q){return new Promise((res,rej)=>{q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})}
async function getAll(){allVideos=await req(db.transaction(STORE).objectStore(STORE).getAll());allVideos.sort((a,b)=>b.added-a)}
async function put(v){return req(db.transaction(STORE,'readwrite').objectStore(STORE).put(v))}
async function del(id){return req(db.transaction(STORE,'readwrite').objectStore(STORE).delete(id))}
const settings=()=>JSON.parse(localStorage.getItem('br-settings')||'{"pin":"1234","limit":30}');
function save(s){localStorage.setItem('br-settings',JSON.stringify(s))}
function cleanUrls(){currentUrls.forEach(URL.revokeObjectURL);currentUrls=[]}
function filtered(){return allVideos.filter(v=>(mode==='fav'?v.fav:mode==='all'||v.category===mode))}
function render(){cleanUrls();const slides=$('slides');slides.innerHTML='';const list=filtered();$('empty').classList.toggle('hidden',list.length>0);if(!list.length)return;
list.forEach((v,i)=>{const url=URL.createObjectURL(v.blob);currentUrls.push(url);const el=document.createElement('article');el.className='slide';el.innerHTML=`<video playsinline loop muted preload="metadata"></video><span class="category-chip"></span><div class="video-shade"><p class="video-title"></p><span class="video-meta"></span></div><div class="video-actions"><button class="round fav" aria-label="पसंदीदा">♡</button><button class="round sound" aria-label="आवाज़">🔇</button></div>`;
const vid=el.querySelector('video');vid.src=url;el.querySelector('.category-chip').textContent=v.category;el.querySelector('.video-title').textContent=v.name;el.querySelector('.video-meta').textContent=`${i+1} / ${list.length} · Baby Reels`;el.querySelector('.fav').textContent=v.fav?'♥':'♡';el.querySelector('.fav').onclick=async()=>{v.fav=!v.fav;await put(v);render()};el.querySelector('.sound').onclick=()=>{vid.muted=!vid.muted;el.querySelector('.sound').textContent=vid.muted?'🔇':'🔊';if(!vid.paused)vid.play().catch(()=>{})};vid.addEventListener('click',()=>vid.paused?vid.play().catch(()=>{}):vid.pause());slides.appendChild(el)});
const observer=new IntersectionObserver(entries=>entries.forEach(e=>{const v=e.target.querySelector('video');if(e.isIntersecting){checkLimit();v.play().catch(()=>{});trackWatch()}else v.pause()}),{threshold:.65});slides.querySelectorAll('.slide').forEach(s=>observer.observe(s));}
let watchStart=Date.now(), watched=Number(localStorage.getItem('br-watch-'+new Date().toDateString())||0), limitReached=false;
function trackWatch(){watchStart=Date.now()}
function checkLimit(){const s=settings(),key='br-watch-'+new Date().toDateString();watched=Number(localStorage.getItem(key)||0);if(watched>=s.limit*60000&&!limitReached){limitReached=true;document.querySelectorAll('video').forEach(v=>v.pause());const p=document.createElement('div');p.className='pause-screen';p.innerHTML='<div><div style="font-size:48px">🌙</div><h2>आज का वीडियो समय पूरा हुआ</h2><p>अब थोड़ा खेलें, किताब पढ़ें या आराम करें।</p><button class="primary" id="parentUnlock">माता-पिता के लिए</button></div>'; $('feed').appendChild(p);$('parentUnlock').onclick=()=>openPanel()}}
setInterval(()=>{if(document.visibilityState==='visible'&&!document.querySelector('.pause-screen')){const key='br-watch-'+new Date().toDateString();watched=Number(localStorage.getItem(key)||0)+1000;localStorage.setItem(key,watched);checkLimit()}},1000);
async function refresh(){await getAll();$('videoCount').textContent=allVideos.length;$('storageCount').textContent=(allVideos.reduce((n,v)=>n+v.blob.size,0)/1048576).toFixed(1)+' MB';render();manage();updateStorage()}
async function updateStorage(){
  const el=$('storageStatus'); if(!el)return;
  try{
    const est=await navigator.storage.estimate();
    const used=est.usage||0, quota=est.quota||0, free=Math.max(0,quota-used);
    el.textContent=`लगभग ${(used/1073741824).toFixed(2)} GB इस्तेमाल · ${(free/1073741824).toFixed(2)} GB browser storage बाकी (अनुमान)`;
    if(navigator.storage.persist) navigator.storage.persist().catch(()=>{});
  }catch(e){el.textContent='स्टोरेज जानकारी इस ब्राउज़र में उपलब्ध नहीं है।'}
}
function manage(){$('manageList').innerHTML='';allVideos.forEach(v=>{const d=document.createElement('div');d.className='manage-item';const name=document.createElement('span');name.textContent=v.name+' · '+v.category;const b=document.createElement('button');b.textContent='हटाएँ';b.onclick=async()=>{if(confirm('यह वीडियो हटाएँ?')){await del(v.id);refresh()}};d.append(name,b);$('manageList').append(d)})}
function openPanel(){$('parentPanel').classList.remove('hidden');$('pinGate').classList.remove('hidden');$('adminContent').classList.add('hidden');$('pinInput').value='';$('pinError').textContent=''}
function unlock(){if($('pinInput').value===settings().pin){$('pinGate').classList.add('hidden');$('adminContent').classList.remove('hidden');$('dailyLimit').value=settings().limit;refresh()}else $('pinError').textContent='गलत PIN। फिर कोशिश करें।'}
$('parentBtn').onclick=openPanel;$('closePanel').onclick=()=>$('parentPanel').classList.add('hidden');$('unlockBtn').onclick=unlock;$('pinInput').onkeydown=e=>{if(e.key==='Enter')unlock()};
$('emptyAdd').onclick=openPanel;
$('videoFiles').onchange=async e=>{const files=[...e.target.files];for(const f of files){if(!f.type.startsWith('video/'))continue;await put({id:crypto.randomUUID(),name:f.name.replace(/\.[^.]+$/,''),category:$('uploadCategory').value,blob:f,added:Date.now(),fav:false})}e.target.value='';await refresh();toast(files.length+' वीडियो सेव हुईं। अब ऑफलाइन चलेंगी।')};
$('saveSettings').onclick=()=>{const s=settings(),pin=$('newPin').value,lim=Math.max(5,Math.min(180,Number($('dailyLimit').value)||30));if(pin&&(!/^\d{4,8}$/.test(pin))){toast('PIN 4 से 8 अंकों का रखें।');return}save({pin:pin||s.pin,limit:lim});$('newPin').value='';toast('सेटिंग सेव हो गई।')};
$('clearAll').onclick=async()=>{if(confirm('सभी वीडियो हमेशा के लिए हटाएँ?')){const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).clear();tx.oncomplete=refresh;toast('सभी वीडियो हटा दी गईं।')}};
$('homeBtn').onclick=()=>{mode='all';setNav('homeBtn');render()};$('favBtn').onclick=()=>{mode='fav';setNav('favBtn');render()};$('categoryBtn').onclick=()=>{const cats=['कार्टून','कविता','सीखें','जानवर','कहानियाँ','अन्य'];const c=prompt('श्रेणी लिखें: '+cats.join(', '));if(c){mode=c;setNav('categoryBtn');render()}};
function setNav(id){document.querySelectorAll('.navbtn').forEach(b=>b.classList.remove('active'));$(id).classList.add('active')}
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
(async()=>{try{await openDB();await refresh()}catch(e){toast('इस ब्राउज़र में लोकल स्टोरेज उपलब्ध नहीं है।')}})();