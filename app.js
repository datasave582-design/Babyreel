const DB='baby-reels-db', STORE='videos';
const CATS=['कार्टून','कविता','सीखें','जानवर','कहानियाँ','अन्य'];
let db, allVideos=[], mode='all', currentUrls=[], observer=null;
const $=id=>document.getElementById(id);
const today=()=>new Date().toDateString();

function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('show'),2600)}

/* ---------- Database ---------- */
function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:'id'});r.onsuccess=()=>{db=r.result;res()};r.onerror=()=>rej(r.error)})}
function req(q){return new Promise((res,rej)=>{q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})}
async function getAll(){allVideos=await req(db.transaction(STORE).objectStore(STORE).getAll());allVideos.sort((a,b)=>b.added-a.added)}
const put=v=>req(db.transaction(STORE,'readwrite').objectStore(STORE).put(v));
const del=id=>req(db.transaction(STORE,'readwrite').objectStore(STORE).delete(id));

/* ---------- Settings ---------- */
const DEFAULTS={pin:'1234',limit:30,breakEvery:15,autoNext:true,quality:'480'};
const settings=()=>({...DEFAULTS,...JSON.parse(localStorage.getItem('br-settings')||'{}')});
const save=s=>localStorage.setItem('br-settings',JSON.stringify(s));
const bonusMin=()=>Number(localStorage.getItem('br-bonus-'+today())||0);
const watchedMs=()=>Number(localStorage.getItem('br-watch-'+today())||0);
const limitMs=()=>(settings().limit+bonusMin())*60000;

/* ---------- Feed ---------- */
function cleanUrls(){currentUrls.forEach(u=>URL.revokeObjectURL(u));currentUrls=[]}
function filtered(){return allVideos.filter(v=>mode==='fav'?v.fav:(mode==='all'||v.category===mode))}

function renderChips(){
  const box=$('chips');box.innerHTML='';
  const items=[['all','🎬 सभी'],['fav','♥ पसंदीदा'],...CATS.map(c=>[c,c])];
  items.forEach(([key,label])=>{const b=document.createElement('button');b.className='chip'+(mode===key?' on':'');b.textContent=label;b.onclick=()=>{mode=key;renderChips();render()};box.append(b)});
}

function burstHeart(slide){const h=document.createElement('div');h.className='heart-burst';h.textContent='💖';slide.append(h);setTimeout(()=>h.remove(),800)}

function render(keepScroll){
  const feed=$('feed'),prev=feed.scrollTop;
  cleanUrls();if(observer)observer.disconnect();
  const slides=$('slides');slides.innerHTML='';
  const list=filtered();
  $('empty').classList.toggle('hidden',list.length>0);
  if(!list.length)return;
  const auto=settings().autoNext;
  list.forEach((v,i)=>{
    const url=URL.createObjectURL(v.blob);currentUrls.push(url);
    const el=document.createElement('article');el.className='slide';
    el.innerHTML='<video playsinline muted preload="metadata"></video><span class="category-chip"></span><div class="video-shade"><p class="video-title"></p><span class="video-meta"></span></div><div class="video-actions"><button class="round fav" aria-label="पसंदीदा">♡</button><button class="round sound" aria-label="आवाज़">🔇</button></div>';
    const vid=el.querySelector('video');vid.src=url;vid.loop=!auto;
    el.querySelector('.category-chip').textContent=v.category;
    el.querySelector('.video-title').textContent=v.name;
    el.querySelector('.video-meta').textContent=`${i+1} / ${list.length} · Baby Reels`;
    const favBtn=el.querySelector('.fav');favBtn.textContent=v.fav?'♥':'♡';
    const toggleFav=async()=>{v.fav=!v.fav;await put(v);favBtn.textContent=v.fav?'♥':'♡';if(v.fav)burstHeart(el);else if(mode==='fav')render(true)};
    favBtn.onclick=toggleFav;
    el.querySelector('.sound').onclick=e=>{vid.muted=!vid.muted;e.currentTarget.textContent=vid.muted?'🔇':'🔊';if(!vid.paused)vid.play().catch(()=>{})};
    // single tap = play/pause, double tap = like
    let lastTap=0,tapTimer=null;
    vid.addEventListener('click',()=>{const now=Date.now();
      if(now-lastTap<300){clearTimeout(tapTimer);lastTap=0;if(!v.fav)toggleFav();else burstHeart(el)}
      else{lastTap=now;tapTimer=setTimeout(()=>vid.paused?vid.play().catch(()=>{}):vid.pause(),300)}});
    // auto-next
    vid.addEventListener('ended',()=>{if(!settings().autoNext)return;const next=el.nextElementSibling||slides.firstElementChild;if(next&&next!==el)next.scrollIntoView({behavior:'smooth'});else{vid.currentTime=0;vid.play().catch(()=>{})}});
    slides.appendChild(el);
  });
  observer=new IntersectionObserver(entries=>entries.forEach(e=>{
    const v=e.target.querySelector('video');
    if(e.isIntersecting){if(overLimit()||document.querySelector('.break-screen')){v.pause();return}v.currentTime=0;v.play().catch(()=>{})}else v.pause();
  }),{threshold:.65,root:feed});
  slides.querySelectorAll('.slide').forEach(s=>observer.observe(s));
  if(keepScroll)feed.scrollTop=prev;
}

/* ---------- Screen time, eye break ---------- */
const overLimit=()=>watchedMs()>=limitMs();
let sinceBreak=0;
function anyPlaying(){return [...document.querySelectorAll('#slides video')].some(v=>!v.paused&&!v.ended)}
function fmtLeft(){const left=Math.max(0,limitMs()-watchedMs());const m=Math.ceil(left/60000);return '⏱ '+m+' मिनट बाकी'}
function showLimit(){
  if(document.querySelector('.pause-screen'))return;
  document.querySelectorAll('video').forEach(v=>v.pause());
  const p=document.createElement('div');p.className='pause-screen';
  p.innerHTML='<div><div style="font-size:48px">🌙</div><h2>आज का वीडियो समय पूरा हुआ</h2><p>अब थोड़ा खेलें, किताब पढ़ें या आराम करें।</p><button class="primary" id="parentUnlock">माता-पिता के लिए</button></div>';
  $('feed').appendChild(p);$('parentUnlock').onclick=openPanel;
}
function showBreak(){
  if(document.querySelector('.break-screen')||document.querySelector('.pause-screen'))return;
  document.querySelectorAll('video').forEach(v=>v.pause());
  const p=document.createElement('div');p.className='pause-screen break-screen';
  let n=20;p.innerHTML='<div><div style="font-size:54px">👀</div><h2>आँखों का ब्रेक!</h2><p>दूर खिड़की से बाहर देखो और 3 बार पलकें झपकाओ।</p><h1 id="breakCount">20</h1></div>';
  $('feed').appendChild(p);
  const t=setInterval(()=>{n--;const c=$('breakCount');if(c)c.textContent=n;if(n<=0){clearInterval(t);p.remove();sinceBreak=0;const vis=[...document.querySelectorAll('#slides .slide')].find(s=>{const r=s.getBoundingClientRect(),f=$('feed').getBoundingClientRect();return r.top>=f.top-10&&r.top<f.bottom-100});(vis||document.querySelector('#slides .slide'))?.querySelector('video')?.play().catch(()=>{})}},1000);
}
setInterval(()=>{
  if(document.visibilityState!=='visible')return;
  if($('timeLeft'))$('timeLeft').textContent=fmtLeft();
  if(document.querySelector('.pause-screen'))return;
  if(!anyPlaying())return;
  localStorage.setItem('br-watch-'+today(),watchedMs()+1000);
  sinceBreak+=1000;
  if(overLimit())return showLimit();
  const be=settings().breakEvery;
  if(be>0&&sinceBreak>=be*60000)showBreak();
},1000);

/* ---------- Parent panel ---------- */
async function refresh(){
  await getAll();
  $('videoCount').textContent=allVideos.length;
  $('storageCount').textContent=(allVideos.reduce((n,v)=>n+v.blob.size,0)/1048576).toFixed(1)+' MB';
  render();manage();updateStorage();
}
async function updateStorage(){
  const el=$('storageStatus');if(!el)return;
  try{
    const est=await navigator.storage.estimate();
    const used=est.usage||0,free=Math.max(0,(est.quota||0)-used);
    el.textContent=`लगभग ${(used/1073741824).toFixed(2)} GB इस्तेमाल · ${(free/1073741824).toFixed(2)} GB browser storage बाकी (अनुमान)`;
    if(navigator.storage.persist)navigator.storage.persist().catch(()=>{});
  }catch(e){el.textContent='स्टोरेज जानकारी इस ब्राउज़र में उपलब्ध नहीं है।'}
}
function manage(){
  const box=$('manageList');box.innerHTML='';
  allVideos.forEach(v=>{
    const d=document.createElement('div');d.className='manage-item';
    const name=document.createElement('span');name.textContent=v.name;name.className='mname';
    const sel=document.createElement('select');sel.className='mcat';
    CATS.forEach(c=>{const o=document.createElement('option');o.textContent=c;if(c===v.category)o.selected=true;sel.append(o)});
    sel.onchange=async()=>{v.category=sel.value;await put(v);render(true);toast('श्रेणी बदल गई।')};
    const ren=document.createElement('button');ren.textContent='✎';ren.setAttribute('aria-label','नाम बदलें');
    ren.onclick=async()=>{const n=prompt('वीडियो का नया नाम',v.name);if(n&&n.trim()){v.name=n.trim();await put(v);refresh()}};
    const b=document.createElement('button');b.textContent='हटाएँ';
    b.onclick=async()=>{if(confirm('यह वीडियो हटाएँ?')){await del(v.id);refresh()}};
    d.append(name,sel,ren,b);box.append(d);
  });
}
function openPanel(){$('parentPanel').classList.remove('hidden');$('pinGate').classList.remove('hidden');$('adminContent').classList.add('hidden');$('pinInput').value='';$('pinError').textContent=''}
function unlock(){
  if($('pinInput').value===settings().pin){
    const s=settings();
    $('pinGate').classList.add('hidden');$('adminContent').classList.remove('hidden');
    $('dailyLimit').value=s.limit;$('breakEvery').value=s.breakEvery;$('autoNext').checked=s.autoNext;$('qualityPref').value=s.quality;
    refresh();
  }else $('pinError').textContent='गलत PIN। फिर कोशिश करें।';
}
$('parentBtn').onclick=openPanel;
$('closePanel').onclick=()=>$('parentPanel').classList.add('hidden');
$('unlockBtn').onclick=unlock;
$('pinInput').onkeydown=e=>{if(e.key==='Enter')unlock()};
$('emptyAdd').onclick=openPanel;

/* ---------- YouTube open (reliable link, not window.open) ---------- */
$('ytCopy').onclick=async()=>{
  try{await navigator.clipboard.writeText('https://www.youtube.com/');toast('लिंक कॉपी हुआ। Chrome/YouTube में paste करें।')}
  catch(e){prompt('यह लिंक कॉपी करें','https://www.youtube.com/')}
};
// Non-Android devices can't use intent://; fall back to plain web link.
if(!/Android/i.test(navigator.userAgent))$('ytApp').href='https://www.youtube.com/';

/* ---------- Import from phone ---------- */
$('videoFiles').onchange=async e=>{
  const files=[...e.target.files];let n=0;
  for(const f of files){if(!f.type.startsWith('video/'))continue;
    await put({id:crypto.randomUUID(),name:f.name.replace(/\.[^.]+$/,''),category:$('uploadCategory').value,blob:f,added:Date.now(),fav:false});n++}
  e.target.value='';await refresh();toast(n+' वीडियो सेव हुईं। अब ऑफलाइन चलेंगी।');
};

/* ---------- Download from direct link ---------- */
const BLOCKED=/(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com|instagram\.com|facebook\.com|fb\.watch|tiktok\.com)$/i;
async function downloadFromUrl(){
  const status=$('dlStatus'),bar=$('dlBar'),wrap=$('dlProgress'),btn=$('dlBtn');
  let u;try{u=new URL($('dlUrl').value.trim())}catch(e){status.textContent='सही लिंक डालें (https://…)';return}
  if(!/^https?:$/.test(u.protocol)){status.textContent='सिर्फ http/https लिंक चलेंगे।';return}
  if(BLOCKED.test(u.hostname)){status.textContent='YouTube/Instagram/TikTok जैसे प्लेटफ़ॉर्म की वीडियो यहाँ डाउनलोड नहीं हो सकतीं (उनकी शर्तें इसकी अनुमति नहीं देतीं)। YouTube ऐप में अनुमति वाली वीडियो के लिए उनका अपना Download उपयोग करें, या अपनी वीडियो का सीधा लिंक डालें।';return}
  btn.disabled=true;wrap.classList.remove('hidden');bar.style.width='0%';status.textContent='डाउनलोड शुरू…';
  try{
    const res=await fetch(u.href);
    if(!res.ok)throw new Error('HTTP '+res.status);
    const type=(res.headers.get('content-type')||'').split(';')[0];
    if(type&&!type.startsWith('video/')&&type!=='application/octet-stream')throw new Error('यह वीडियो फाइल नहीं लगती ('+type+')');
    const total=Number(res.headers.get('content-length'))||0;
    const reader=res.body.getReader(),chunks=[];let got=0;
    for(;;){const {done,value}=await reader.read();if(done)break;chunks.push(value);got+=value.length;
      bar.style.width=(total?Math.min(100,got/total*100):50)+'%';
      status.textContent=`${(got/1048576).toFixed(1)} MB`+(total?` / ${(total/1048576).toFixed(1)} MB`:'')}
    const ext=(u.pathname.match(/\.(mp4|webm|mkv|mov|3gp)$/i)||[])[1]||'mp4';
    const blob=new Blob(chunks,{type:type&&type.startsWith('video/')?type:'video/'+(ext==='mkv'?'x-matroska':ext==='mov'?'quicktime':ext.toLowerCase())});
    const name=decodeURIComponent(u.pathname.split('/').pop()||'video').replace(/\.[^.]+$/,'')||'video';
    await put({id:crypto.randomUUID(),name,category:$('uploadCategory').value,blob,added:Date.now(),fav:false});
    bar.style.width='100%';status.textContent='✅ सेव हो गई! अब ऑफलाइन चलेगी।';$('dlUrl').value='';await refresh();toast('वीडियो डाउनलोड होकर सेव हुई।');
  }catch(e){
    status.textContent='डाउनलोड नहीं हो सका: '+(e.message||e)+'. (अक्सर साइट CORS की अनुमति नहीं देती। तब वीडियो को फोन में डाउनलोड करके ऊपर "Import" से जोड़ें।)';
  }finally{btn.disabled=false;setTimeout(()=>wrap.classList.add('hidden'),1500)}
}
$('dlBtn').onclick=downloadFromUrl;

/* ---------- Settings / misc ---------- */
$('saveSettings').onclick=()=>{
  const s=settings(),pin=$('newPin').value;
  if(pin&&!/^\d{4,8}$/.test(pin)){toast('PIN 4 से 8 अंकों का रखें।');return}
  save({pin:pin||s.pin,limit:Math.max(5,Math.min(180,Number($('dailyLimit').value)||30)),
        breakEvery:Math.max(0,Math.min(60,Number($('breakEvery').value)||0)),
        autoNext:$('autoNext').checked,quality:$('qualityPref').value});
  $('newPin').value='';toast('सेटिंग सेव हो गई।');render(true);
};
$('qualityPref').onchange=()=>save({...settings(),quality:$('qualityPref').value});
$('moreTime').onclick=()=>{
  localStorage.setItem('br-bonus-'+today(),bonusMin()+15);
  document.querySelectorAll('.pause-screen:not(.break-screen)').forEach(p=>p.remove());
  $('timeLeft').textContent=fmtLeft();toast('आज के लिए 15 मिनट और जुड़ गए।');
};
$('clearAll').onclick=async()=>{if(confirm('सभी वीडियो हमेशा के लिए हटाएँ?')){const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).clear();tx.oncomplete=refresh;toast('सभी वीडियो हटा दी गईं।')}};

/* ---------- Bottom nav ---------- */
function setNav(id){document.querySelectorAll('.navbtn').forEach(b=>b.classList.remove('active'));$(id).classList.add('active')}
$('homeBtn').onclick=()=>{mode='all';setNav('homeBtn');renderChips();render()};
$('favBtn').onclick=()=>{mode='fav';setNav('favBtn');renderChips();render()};
$('categoryBtn').onclick=()=>{document.body.classList.toggle('nochips');setNav('categoryBtn')};

if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
(async()=>{renderChips();$('timeLeft').textContent=fmtLeft();try{await openDB();await refresh()}catch(e){toast('इस ब्राउज़र में लोकल स्टोरेज उपलब्ध नहीं है।')}})();
