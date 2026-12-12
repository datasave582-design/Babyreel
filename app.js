const DB='baby-reels-db', STORE='videos';
const CATS=['Cartoons','Rhymes','Learn','Animals','Stories','Other'];
let db, allVideos=[], mode='all', currentUrls=[], observer=null;
const $=id=>document.getElementById(id);
const today=()=>new Date().toDateString();
function ytId(s){const m=String(s||'').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtube-nocookie\.com\/embed\/)([A-Za-z0-9_-]{11})/);return m?m[1]:null}
const igUrl=()=>null;

function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('show'),2600)}

/* ---------- Database ---------- */
function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:'id'});r.onsuccess=()=>{db=r.result;res()};r.onerror=()=>rej(r.error)})}
function req(q){return new Promise((res,rej)=>{q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})}
async function getAll(){allVideos=await req(db.transaction(STORE).objectStore(STORE).getAll());const OLD={'\u0915\u093e\u0930\u094d\u091f\u0942\u0928':'Cartoons','\u0915\u0935\u093f\u0924\u093e':'Rhymes','\u0938\u0940\u0916\u0947\u0902':'Learn','\u091c\u093e\u0928\u0935\u0930':'Animals','\u0915\u0939\u093e\u0928\u093f\u092f\u093e\u0901':'Stories','\u0905\u0928\u094d\u092f':'Other'};
allVideos=allVideos.filter(v=>v.kind!=='instagram');allVideos.forEach(v=>v.category=OLD[v.category]||v.category);
allVideos.sort((a,b)=>b.added-a.added)}
const put=v=>req(db.transaction(STORE,'readwrite').objectStore(STORE).put(v));
const del=id=>req(db.transaction(STORE,'readwrite').objectStore(STORE).delete(id));

/* ---------- Settings ---------- */
const DEFAULTS={pin:'',limit:30,breakEvery:15,autoNext:true,childName:'',bedStart:'',bedEnd:'',quality:'480'};
const settings=()=>({...DEFAULTS,...JSON.parse(localStorage.getItem('br-settings')||'{}')});
const save=s=>localStorage.setItem('br-settings',JSON.stringify(s));
const bonusMin=()=>Number(localStorage.getItem('br-bonus-'+profile().id+'-'+today())||0);
const watchedMs=()=>Number(localStorage.getItem('br-watch-'+profile().id+'-'+today())||0);
const limitMs=()=>(profile().limit+bonusMin())*60000;

/* ---------- Child profiles (switch only in Parent Zone) ---------- */
function profiles(){
  let list;try{list=JSON.parse(localStorage.getItem('br-profiles'))}catch(e){}
  if(!list?.length){const s=settings();list=[{id:'p1',name:s.childName||'',limit:s.limit}];localStorage.setItem('br-profiles',JSON.stringify(list));
    for(const k of ['br-watch-','br-bonus-']){const v=localStorage.getItem(k+today());if(v)localStorage.setItem(k+'p1-'+today(),v)}}
  return list;
}
function profile(){const l=profiles();return l.find(p=>p.id===localStorage.getItem('br-active'))||l[0]}
function saveProfile(changes){const id=profile().id;localStorage.setItem('br-profiles',JSON.stringify(profiles().map(p=>p.id===id?{...p,...changes}:p)))}

/* ---------- Weekly report (stays on this device, last 14 days) ---------- */
const readLog=()=>{try{return JSON.parse(localStorage.getItem('br-log'))||{}}catch(e){return {}}};
function logSecond(){
  const playing=document.querySelector('#slides .yt-frame')||[...document.querySelectorAll('#slides video')].find(v=>!v.paused&&!v.ended);
  const title=!$('play').classList.contains('hidden')?'Play zone':playing?.closest('.slide')?.querySelector('.video-title')?.textContent||'Video';
  const log=readLog(),day=log[today()]||={},p=day[profile().id]||={ms:0,titles:{}};
  p.ms+=1000;p.titles[title]=(p.titles[title]||0)+1000;
  Object.keys(log).sort((a,b)=>new Date(b)-new Date(a)).slice(14).forEach(k=>delete log[k]);
  localStorage.setItem('br-log',JSON.stringify(log));
}
function renderReport(){
  const log=readLog(),id=profile().id,titles={},days=[];let total=0;
  for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const e=log[d.toDateString()]?.[id];const ms=e?.ms||0;total+=ms;days.push([d.toLocaleDateString('en-US',{weekday:'short'}),ms]);
    for(const [t,v] of Object.entries(e?.titles||{}))titles[t]=(titles[t]||0)+v}
  const min=ms=>Math.ceil(ms/60000),max=Math.max(1,...days.map(d=>d[1]));
  const row=(label,value,width)=>{const r=document.createElement('div');r.className='rep-row';const a=document.createElement('span'),bar=document.createElement('i'),b=document.createElement('b');a.textContent=label;bar.style.width=width+'%';b.textContent=value;r.append(a,bar,b);return r};
  const head=t=>{const h=document.createElement('h4');h.textContent=t;return h};
  const top=Object.entries(titles).sort((a,b)=>b[1]-a[1]).slice(0,5);
  $('report').replaceChildren(head('Last 7 days: '+min(total)+' min'),...days.map(([d,ms])=>row(d,min(ms)+' min',ms/max*100)),head('Most watched'),...(top.length?top.map(([t,ms])=>row(t,min(ms)+' min',ms/top[0][1]*100)):[row('Nothing yet','',0)]));
}
function fillProfile(){
  const sel=$('profileSel');sel.replaceChildren(...profiles().map((p,i)=>new Option(p.name||'Child '+(i+1),p.id)));sel.value=profile().id;
  $('childName').value=profile().name;$('dailyLimit').value=profile().limit;renderReport();
}
function switchProfile(id){
  localStorage.setItem('br-active',id);
  document.querySelectorAll('.pause-screen:not(.break-screen)').forEach(p=>p.remove());
  sinceBreak=0;greet();fillProfile();$('timeLeft').textContent=fmtLeft();
}

/* No allow-popups / top-navigation: child cannot leave the app from an embed */
const SANDBOX='allow-scripts allow-same-origin allow-presentation';

/* ---------- Feed ---------- */
function cleanUrls(){currentUrls.forEach(u=>URL.revokeObjectURL(u));currentUrls=[]}
function filtered(){return allVideos.filter(v=>!v.pending).filter(v=>mode==='fav'?v.fav:(mode==='all'||v.category===mode))}

function renderChips(){
  const box=$('chips');box.innerHTML='';
  const items=[['all','🎬 All'],['fav','♥ Favorites'],...CATS.map(c=>[c,c])];
  items.forEach(([key,label])=>{const b=document.createElement('button');b.className='chip'+(mode===key?' on':'');b.textContent=label;b.onclick=()=>{mode=key;renderChips();render()};box.append(b)});
}

function burstHeart(slide){const h=document.createElement('div');h.className='heart-burst';h.textContent='💖';slide.append(h);setTimeout(()=>h.remove(),800)}

function ytSlide(v,i,n){
  const el=document.createElement('article');el.className='slide yt-slide';
  el.innerHTML='<span class="category-chip"></span><div class="yt-stage"><img class="yt-thumb" alt=""><button class="yt-play" aria-label="Play">▶</button></div><div class="video-shade"><p class="video-title"></p><span class="video-meta"></span></div><div class="video-actions"><button class="round fav" aria-label="Favorites">♡</button></div>';
  el.querySelector('.category-chip').textContent=v.category+' · YouTube';
  el.querySelector('.video-title').textContent=v.name;
  el.querySelector('.video-meta').textContent=`${i+1} / ${n} · Baby Reels`;
  const stage=el.querySelector('.yt-stage'),th=el.querySelector('.yt-thumb');
  th.src='https://i.ytimg.com/vi/'+v.ytId+'/hqdefault.jpg';th.onerror=()=>th.remove();
  el.querySelector('.yt-play').onclick=()=>{
    if(!navigator.onLine){toast('YouTube videos need internet.');return}
    if(overLimit())return showLimit();
    const f=document.createElement('iframe');f.className='yt-frame';f.title=v.name;f.setAttribute('sandbox',SANDBOX);
    f.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';
    f.src='https://www.youtube-nocookie.com/embed/'+v.ytId+'?autoplay=1&rel=0&modestbranding=1&playsinline=1';
    stage.append(f);
  };
  const fb=el.querySelector('.fav');fb.textContent=v.fav?'♥':'♡';
  fb.onclick=async()=>{v.fav=!v.fav;await put(v);fb.textContent=v.fav?'♥':'♡';if(v.fav)burstHeart(el);else if(mode==='fav')render(true)};
  el.resetYt=()=>stage.querySelector('.yt-frame')?.remove();
  return el;
}
function igSlide(v,i,n){
  const el=document.createElement('article');el.className='slide yt-slide ig-slide';
  el.innerHTML='<span class="category-chip">Instagram Reel</span><div class="yt-stage ig-stage"><div class="ig-placeholder">📱<b>Instagram video</b><span>Needs internet</span><span>▶ Tap to play</span></div></div><div class="video-shade"><p class="video-title"></p><span class="video-meta"></span></div><div class="video-actions"><button class="round fav" aria-label="Favorites">♡</button></div>';
  el.querySelector('.video-title').textContent=v.name;el.querySelector('.video-meta').textContent=`${i+1} / ${n} · Baby Reels`;
  const stage=el.querySelector('.ig-stage');
  stage.querySelector('.ig-placeholder').onclick=e=>{if(!navigator.onLine){toast('Instagram needs internet.');return}if(overLimit())return showLimit();const f=document.createElement('iframe');f.className='yt-frame social-frame';f.setAttribute('sandbox',SANDBOX);f.title=v.name;f.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';f.src=v.url.replace(/\/$/,'')+'/embed/';stage.innerHTML='';stage.append(f)};
  const fb=el.querySelector('.fav');fb.textContent=v.fav?'♥':'♡';fb.onclick=async()=>{v.fav=!v.fav;await put(v);fb.textContent=v.fav?'♥':'♡';if(v.fav)burstHeart(el);else if(mode==='fav')render(true)};
  el.resetYt=()=>stage.querySelector('.social-frame')?.remove();return el;
}
function stopAll(){document.querySelectorAll('video').forEach(v=>v.pause());document.querySelectorAll('.yt-frame').forEach(f=>f.remove())}

function render(keepScroll){
  const feed=$('feed'),prev=feed.scrollTop;
  cleanUrls();if(observer)observer.disconnect();
  const slides=$('slides');slides.innerHTML='';
  const list=filtered();
  $('empty').classList.toggle('hidden',list.length>0);
  if(!list.length)return;
  const auto=settings().autoNext;
  list.forEach((v,i)=>{
    if(v.kind==='yt'){slides.appendChild(ytSlide(v,i,list.length));return}
    if(v.kind==='instagram'){slides.appendChild(igSlide(v,i,list.length));return}
    const url=URL.createObjectURL(v.blob);currentUrls.push(url);
    const el=document.createElement('article');el.className='slide';
    el.innerHTML='<video playsinline muted preload="metadata"></video><span class="category-chip"></span><div class="video-shade"><p class="video-title"></p><span class="video-meta"></span></div><div class="video-actions"><button class="round fav" aria-label="Favorites">♡</button><button class="round sound" aria-label="Sound">🔇</button></div>';
    const vid=el.querySelector('video');vid.src=url;vid.loop=!auto;
    el.querySelector('.category-chip').textContent=v.category;
    el.querySelector('.video-title').textContent=v.name;
    el.querySelector('.video-meta').textContent=`${i+1} / ${list.length} · ${v.credit||'Baby Reels'}`;
    if(v.blob.type.startsWith('audio/'))el.classList.add('audio-slide');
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
    if(!v){if(!e.isIntersecting)e.target.resetYt&&e.target.resetYt();return}
    if(e.isIntersecting){if(overLimit()||document.querySelector('.break-screen')){v.pause();return}v.currentTime=0;playWithSound(v)}else v.pause();
  }),{threshold:.65,root:feed});
  slides.querySelectorAll('.slide').forEach(s=>observer.observe(s));
  if(keepScroll)feed.scrollTop=prev;
}

/* ---------- Screen time, eye break ---------- */
function inBed(){const {bedStart:a,bedEnd:b}=settings();if(!a||!b||a===b)return false;const t=new Date().toTimeString().slice(0,5);return a<b?t>=a&&t<b:t>=a||t<b}
const overLimit=()=>inBed()||watchedMs()>=limitMs();
const ACTIVITIES=['Jump like a frog 5 times 🐸','Give a grown-up a big hug 🤗','Find 3 red things in the room 🔴','Drink a glass of water 💧','Walk like an elephant 🐘'];
const activity=()=>ACTIVITIES[Math.floor(Math.random()*ACTIVITIES.length)];
function greet(){const n=profile().name;$('hello').textContent=n?'Hi '+n+'!':'Baby Reels'}
let sinceBreak=0;
function anyPlaying(){return !!document.querySelector('#slides .yt-frame')||[...document.querySelectorAll('#slides video')].some(v=>!v.paused&&!v.ended)}
function fmtLeft(){const left=Math.max(0,limitMs()-watchedMs());const m=Math.ceil(left/60000);return '⏱ '+m+' min left'}
function showLimit(){
  if(document.querySelector('.pause-screen'))return;
  stopAll();
  const p=document.createElement('div');p.className='pause-screen';
  if(inBed())p.dataset.bed='1';
  p.innerHTML='<div><div style="font-size:48px">🌙</div><h2>Video time is done for today</h2><p>Now it’s time to play, read a book, or rest.</p><button class="primary" id="parentUnlock">For parents</button></div>';
  document.body.appendChild(p);if(p.dataset.bed)p.querySelector('h2').textContent='It’s bedtime. Good night!';else p.querySelector('p').textContent=activity();
  $('parentUnlock').onclick=openPanel;
}
function showBreak(){
  if(document.querySelector('.break-screen')||document.querySelector('.pause-screen'))return;
  stopAll();
  const p=document.createElement('div');p.className='pause-screen break-screen';
  let n=20;p.innerHTML='<div><div style="font-size:54px">👀</div><h2>Eye break!</h2><p>Look far away, blink, then: '+activity()+'</p><h1 id="breakCount">20</h1></div>';
  document.body.appendChild(p);
  const t=setInterval(()=>{n--;const c=$('breakCount');if(c)c.textContent=n;if(n<=0){clearInterval(t);p.remove();sinceBreak=0;const vis=[...document.querySelectorAll('#slides .slide')].find(s=>{const r=s.getBoundingClientRect(),f=$('feed').getBoundingClientRect();return r.top>=f.top-10&&r.top<f.bottom-100});(vis||document.querySelector('#slides .slide'))?.querySelector('video')?.play().catch(()=>{})}},1000);
}
setInterval(()=>{
  if(document.visibilityState!=='visible')return;
  if($('timeLeft'))$('timeLeft').textContent=fmtLeft();
  const lock=document.querySelector('.pause-screen:not(.break-screen)');
  if(lock&&lock.dataset.bed&&!inBed())lock.remove();
  if(!lock&&overLimit()){document.querySelector('.break-screen')?.remove();return showLimit()}
  if(document.querySelector('.pause-screen'))return;
  if(!anyPlaying()&&$('play').classList.contains('hidden'))return;
  localStorage.setItem('br-watch-'+profile().id+'-'+today(),watchedMs()+1000);logSecond();
  sinceBreak+=1000;
  if(overLimit())return showLimit();
  const be=settings().breakEvery;
  if(be>0&&sinceBreak>=be*60000)showBreak();
},1000);

/* ---------- Parent panel ---------- */
async function refresh(){
  await getAll();
  $('videoCount').textContent=allVideos.length;
  $('storageCount').textContent=(allVideos.reduce((n,v)=>n+(v.blob?v.blob.size:0),0)/1048576).toFixed(1)+' MB';
  render();manage();updateStorage();
}
async function updateStorage(){
  const el=$('storageStatus');if(!el)return;
  try{
    const est=await navigator.storage.estimate();
    const used=est.usage||0,free=Math.max(0,(est.quota||0)-used);
    el.textContent=`About ${(used/1073741824).toFixed(2)} GB used · ${(free/1073741824).toFixed(2)} GB browser storage free (estimate)`;
    if(navigator.storage.persist)navigator.storage.persist().catch(()=>{});
  }catch(e){el.textContent='Storage info is not available in this browser.'}
}
function manage(){
  const box=$('manageList');box.innerHTML='';
  allVideos.forEach(v=>{
    const d=document.createElement('div');d.className='manage-item';
    const name=document.createElement('span');name.textContent=v.name;name.className='mname';
    const sel=document.createElement('select');sel.className='mcat';
    CATS.forEach(c=>{const o=document.createElement('option');o.textContent=c;if(c===v.category)o.selected=true;sel.append(o)});
    sel.onchange=async()=>{v.category=sel.value;await put(v);render(true);toast('Category changed.')};
    const ren=document.createElement('button');ren.textContent='✎';ren.setAttribute('aria-label','Rename');
    ren.onclick=async()=>{const n=prompt('New video name',v.name);if(n&&n.trim()){v.name=n.trim();await put(v);refresh()}};
    const b=document.createElement('button');b.textContent='Delete';
    b.onclick=async()=>{if(confirm('Delete this video?')){await del(v.id);refresh()}};
    d.append(name,sel,ren,b);
    if(v.pending){name.textContent='⏳ '+v.name;const ok=document.createElement('button');ok.textContent='✔ Approve';ok.onclick=async()=>{delete v.pending;await put(v);refresh()};d.append(ok)}box.append(d);
  });
}
const needsSetup=()=>{const s=settings();return !s.pinHash&&(!s.pin||s.pin==='1234')};
async function hashPin(pin,salt){const d=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+':'+pin));return [...new Uint8Array(d)].map(b=>b.toString(16).padStart(2,'0')).join('')}
async function setPin(pin){const salt=crypto.randomUUID();save({...settings(),pin:'',salt,pinHash:await hashPin(pin,salt)})}
function openPanel(){$('parentPanel').classList.remove('hidden');$('pinGate').classList.remove('hidden');$('adminContent').classList.add('hidden');$('pinInput').value='';$('pinError').textContent='';$('pinTitle').textContent=needsSetup()?'Create a parent PIN (4–8 digits)':'Enter your parent PIN'}
async function unlock(){
  const pin=$('pinInput').value,err=$('pinError');
  const wait=Number(localStorage.getItem('br-lock')||0)-Date.now();
  if(wait>0){err.textContent=Math.ceil(wait/1000)+' seconds, then try again.';return}
  if(needsSetup()){
    if(!/^\d{4,8}$/.test(pin)||pin==='1234'){err.textContent='Use 4–8 digits (not 1234).';return}
    await setPin(pin);
  }else{
    const s=settings(),ok=s.pinHash?await hashPin(pin,s.salt)===s.pinHash:pin===s.pin;
    if(!ok){
      const n=Number(localStorage.getItem('br-fails')||0)+1;localStorage.setItem('br-fails',n);
      if(n%5===0)localStorage.setItem('br-lock',Date.now()+60000);
      err.textContent=n%5===0?'Too many wrong tries. Wait 1 minute.':'Wrong PIN. Try again.';return;
    }
    if(!s.pinHash)await setPin(pin);
  }
  localStorage.removeItem('br-fails');
  const s=settings();
  $('pinGate').classList.add('hidden');$('adminContent').classList.remove('hidden');
  fillProfile();$('breakEvery').value=s.breakEvery;$('autoNext').checked=s.autoNext;$('qualityPref').value=s.quality;$('bedStart').value=s.bedStart;$('bedEnd').value=s.bedEnd;
  refresh();
}
$('parentBtn').onclick=openPanel;
$('closePanel').onclick=()=>$('parentPanel').classList.add('hidden');
$('unlockBtn').onclick=unlock;
$('pinInput').onkeydown=e=>{if(e.key==='Enter')unlock()};
$('emptyAdd').onclick=openPanel;

/* ---------- YouTube open (reliable link, not window.open) ---------- */
$('ytCopy').onclick=async()=>{
  try{await navigator.clipboard.writeText('https://www.youtube.com/');toast('Link copied. Paste it in Chrome or YouTube.')}
  catch(e){prompt('Copy this link','https://www.youtube.com/')}
};
// Non-Android devices can't use intent://; fall back to plain web link.
if(!/Android/i.test(navigator.userAgent))$('ytApp').href='https://www.youtube.com/';

/* ---------- Add YouTube / Instagram links to in-app feed ---------- */
$('ytAdd').onclick=async()=>{
 const st=$('ytStatus'),raw=$('ytUrl').value.trim(),id=ytId(raw),instagram=igUrl(raw);
 if(!id&&!instagram){st.textContent='Enter a valid YouTube or Shorts link.';return}
 if(id){
  if(allVideos.some(v=>v.kind==='yt'&&v.ytId===id)){st.textContent='This video is already added.';return}
  let name='YouTube video';try{const r=await fetch('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent('https://www.youtube.com/watch?v='+id));if(r.ok)name=(await r.json()).title||name}catch(e){}
  await put({id:crypto.randomUUID(),kind:'yt',ytId:id,name,category:$('uploadCategory').value,added:Date.now(),fav:false});
  $('ytUrl').value='';st.textContent='✅ YouTube video added. It needs internet to play.';await refresh();return;
 }
 if(allVideos.some(v=>v.kind==='instagram'&&v.url===instagram)){st.textContent='This link is already added.';return}
 await put({id:crypto.randomUUID(),kind:'instagram',url:instagram,name:'Instagram Reel',category:$('uploadCategory').value,added:Date.now(),fav:false});
 $('ytUrl').value='';st.textContent='✅ Link added.';await refresh();
};

/* ---------- Import from phone ---------- */
$('videoFiles').onchange=async e=>{
  const files=[...e.target.files];let n=0;
  for(const f of files){if(!f.type.startsWith('video/'))continue;
    await put({id:crypto.randomUUID(),name:f.name.replace(/\.[^.]+$/,''),category:$('uploadCategory').value,blob:f,added:Date.now(),fav:false});n++}
  e.target.value='';await refresh();toast(n+' videos saved. They now play offline.');
};

/* ---------- Record video with the phone camera ---------- */
let cameraStream=null, cameraRecorder=null, cameraChunks=[];
function stopCameraTracks(){if(cameraStream){cameraStream.getTracks().forEach(t=>t.stop());cameraStream=null}}
$('cameraStart').onclick=async()=>{
  const status=$('cameraStatus'),preview=$('cameraPreview');
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){
    status.textContent='Live recording is not supported in this browser. Use the camera app option below.';return;
  }
  try{
    cameraStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:true});
    preview.srcObject=cameraStream;preview.classList.remove('hidden');
    const types=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm','video/mp4'];
    const mimeType=types.find(t=>MediaRecorder.isTypeSupported(t));
    cameraRecorder=new MediaRecorder(cameraStream,mimeType?{mimeType}:undefined);cameraChunks=[];
    cameraRecorder.ondataavailable=e=>{if(e.data&&e.data.size)cameraChunks.push(e.data)};
    cameraRecorder.onerror=()=>{status.textContent='Recording failed. Check camera permission.';stopCameraTracks()};
    cameraRecorder.onstop=async()=>{
      const blob=new Blob(cameraChunks,{type:cameraRecorder.mimeType||'video/webm'});
      cameraChunks=[];stopCameraTracks();preview.pause();preview.srcObject=null;preview.classList.add('hidden');
      $('cameraStart').disabled=false;$('cameraStop').classList.add('hidden');
      if(!blob.size){status.textContent='Nothing was recorded. Try again.';return}
      const ext=blob.type.includes('mp4')?'mp4':'webm';
      try{await put({id:crypto.randomUUID(),name:'Camera Video '+new Date().toLocaleString('en-US'),category:$('uploadCategory').value,blob,added:Date.now(),fav:false});await refresh();status.textContent='✅ Camera video saved in Baby Reels.';toast('Camera video saved.')}
      catch(err){status.textContent='Could not save video: '+(err.message||err)}
    };
    cameraRecorder.start(1000);$('cameraStart').disabled=true;$('cameraStop').classList.remove('hidden');status.textContent='🔴 Recording…';
  }catch(err){stopCameraTracks();status.textContent='Camera did not open: '+(err.message||err)+'. Allow camera access and open the site over HTTPS.'}
};
$('cameraStop').onclick=()=>{if(cameraRecorder&&cameraRecorder.state!=='inactive')cameraRecorder.stop()};
$('cameraFile').onchange=async e=>{
  const f=e.target.files?.[0];e.target.value='';if(!f)return;
  if(!f.type.startsWith('video/')){toast('Please record a video.');return}
  try{await put({id:crypto.randomUUID(),name:f.name.replace(/\.[^.]+$/,'')||'Camera Video',category:$('uploadCategory').value,blob:f,added:Date.now(),fav:false});await refresh();$('cameraStatus').textContent='✅ Video from camera app saved in Baby Reels.';toast('Camera video saved.')}
  catch(err){$('cameraStatus').textContent='Video was not saved: '+(err.message||err)}
};
window.addEventListener('pagehide',stopCameraTracks);

/* ---------- Download from direct link ---------- */
const BLOCKED=/(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com|instagram\.com|facebook\.com|fb\.watch|tiktok\.com)$/i;
async function downloadFromUrl(){
  const status=$('dlStatus'),bar=$('dlBar'),wrap=$('dlProgress'),btn=$('dlBtn');
  let u;try{u=new URL($('dlUrl').value.trim())}catch(e){status.textContent='Enter a valid link (https://…)';return}
  if(u.protocol!=='https:'){status.textContent='Only https links work.';return}
  if(BLOCKED.test(u.hostname)){status.textContent='YouTube file downloads are not supported. Add the YouTube link to the feed above, or import your own video for offline use.';return}
  btn.disabled=true;wrap.classList.remove('hidden');bar.style.width='0%';status.textContent='Starting download…';
  try{
    const res=await fetch(u.href);
    if(!res.ok)throw new Error('HTTP '+res.status);
    const type=(res.headers.get('content-type')||'').split(';')[0];
    if(type&&!type.startsWith('video/')&&type!=='application/octet-stream')throw new Error('This does not look like a video file ('+type+')');
    const total=Number(res.headers.get('content-length'))||0;
    const reader=res.body.getReader(),chunks=[];let got=0;
    for(;;){const {done,value}=await reader.read();if(done)break;chunks.push(value);got+=value.length;
      bar.style.width=(total?Math.min(100,got/total*100):50)+'%';
      status.textContent=`${(got/1048576).toFixed(1)} MB`+(total?` / ${(total/1048576).toFixed(1)} MB`:'')}
    const ext=(u.pathname.match(/\.(mp4|webm|mkv|mov|3gp)$/i)||[])[1]||'mp4';
    const blob=new Blob(chunks,{type:type&&type.startsWith('video/')?type:'video/'+(ext==='mkv'?'x-matroska':ext==='mov'?'quicktime':ext.toLowerCase())});
    const name=decodeURIComponent(u.pathname.split('/').pop()||'video').replace(/\.[^.]+$/,'')||'video';
    await put({id:crypto.randomUUID(),name,category:$('uploadCategory').value,blob,added:Date.now(),fav:false});
    bar.style.width='100%';status.textContent='✅ Saved! It now plays offline.';$('dlUrl').value='';await refresh();toast('Video downloaded and saved.');
  }catch(e){
    status.textContent='Download failed: '+(e.message||e)+'. (The site may not allow it. Download the video to your phone, then use "Import" to add it.)';
  }finally{btn.disabled=false;setTimeout(()=>wrap.classList.add('hidden'),1500)}
}
$('dlBtn').onclick=downloadFromUrl;

/* ---------- Settings / misc ---------- */
$('saveSettings').onclick=async()=>{
  const s=settings(),pin=$('newPin').value;
  if(pin&&!/^\d{4,8}$/.test(pin)){toast('Use a 4 to 8 digit PIN.');return}
  saveProfile({name:$('childName').value.trim(),limit:Math.max(5,Math.min(180,Number($('dailyLimit').value)||30))});
  save({...s,bedStart:$('bedStart').value,bedEnd:$('bedEnd').value,breakEvery:Math.max(0,Math.min(60,Number($('breakEvery').value)||0)),
        autoNext:$('autoNext').checked,quality:$('qualityPref').value});
  if(pin)await setPin(pin);
  if(!overLimit())document.querySelectorAll('.pause-screen:not(.break-screen)').forEach(p=>p.remove());
  greet();fillProfile();$('newPin').value='';toast('Settings saved.');render(true);
};
$('qualityPref').onchange=()=>save({...settings(),quality:$('qualityPref').value});
$('moreTime').onclick=()=>{
  localStorage.setItem('br-bonus-'+profile().id+'-'+today(),bonusMin()+15);
  document.querySelectorAll('.pause-screen:not(.break-screen)').forEach(p=>p.remove());
  $('timeLeft').textContent=fmtLeft();toast('Added 15 more minutes for today.');
};
$('clearAll').onclick=async()=>{if(confirm('Delete all videos forever?')){const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).clear();tx.oncomplete=refresh;toast('All videos deleted.')}};

$('profileSel').onchange=e=>switchProfile(e.target.value);
$('addProfile').onclick=()=>{
  const list=profiles();if(list.length>=5){toast('Up to 5 profiles.');return}
  const id='p'+Date.now();localStorage.setItem('br-profiles',JSON.stringify([...list,{id,name:'',limit:30}]));switchProfile(id);$('childName').focus();
};
$('delProfile').onclick=()=>{
  const list=profiles();if(list.length<2){toast('Keep at least one profile.');return}
  if(!confirm('Delete this profile?'))return;
  const rest=list.filter(p=>p.id!==profile().id);localStorage.setItem('br-profiles',JSON.stringify(rest));switchProfile(rest[0].id);
};

/* ---------- Bottom nav ---------- */
function setNav(id){document.querySelectorAll('.navbtn').forEach(b=>b.classList.remove('active'));$(id).classList.add('active')}
$('homeBtn').onclick=()=>{mode='all';setNav('homeBtn');renderChips();render()};
$('favBtn').onclick=()=>{mode='fav';setNav('favBtn');renderChips();render()};
$('categoryBtn').onclick=()=>{document.body.classList.toggle('nochips');setNav('categoryBtn')};

if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
if(/[?&]shared=/.test(location.search)){const n=Number((location.search.match(/shared=(-?\d+)/)||[])[1]);setTimeout(()=>toast(n>0?n+' videos arrived. Approve them in Parent Zone.':n===0?'No video or YouTube link found in the share.':'Could not add the shared item.'),600);history.replaceState(null,'',location.pathname)}
(async()=>{greet();renderChips();$('timeLeft').textContent=fmtLeft();try{await openDB();await refresh();if(overLimit())showLimit()}catch(e){toast('Local storage is not available in this browser.')}})();
