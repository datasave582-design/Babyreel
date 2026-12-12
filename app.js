const DB='baby-reels-db', STORE='videos';
const CATS=['कार्टून','कविता','सीखें','जानवर','कहानियाँ','अन्य'];
let db, allVideos=[], mode='all', currentUrls=[], observer=null;
const $=id=>document.getElementById(id);
const today=()=>new Date().toDateString();
function ytId(s){const m=String(s||'').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtube-nocookie\.com\/embed\/)([A-Za-z0-9_-]{11})/);return m?m[1]:null}
function igUrl(s){try{const u=new URL(String(s||''));if(!/(^|\.)instagram\.com$/i.test(u.hostname))return null;const m=u.pathname.match(/^\/(?:reel|reels|p|tv)\/([A-Za-z0-9_-]+)/);if(!m)return null;const k=u.pathname.split('/')[1]==='reels'?'reel':u.pathname.split('/')[1];return 'https://www.instagram.com/'+k+'/'+m[1]+'/'}catch(e){return null}}

function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('show'),2600)}

/* ---------- Database ---------- */
function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:'id'});r.onsuccess=()=>{db=r.result;res()};r.onerror=()=>rej(r.error)})}
function req(q){return new Promise((res,rej)=>{q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})}
async function getAll(){allVideos=await req(db.transaction(STORE).objectStore(STORE).getAll());allVideos.sort((a,b)=>b.added-a.added)}
const put=v=>req(db.transaction(STORE,'readwrite').objectStore(STORE).put(v));
const del=id=>req(db.transaction(STORE,'readwrite').objectStore(STORE).delete(id));

/* ---------- Settings ---------- */
const DEFAULTS={pin:'',limit:30,breakEvery:15,autoNext:true,childName:'',bedStart:'',bedEnd:'',quality:'480'};
const settings=()=>({...DEFAULTS,...JSON.parse(localStorage.getItem('br-settings')||'{}')});
const save=s=>localStorage.setItem('br-settings',JSON.stringify(s));
const bonusMin=()=>Number(localStorage.getItem('br-bonus-'+today())||0);
const watchedMs=()=>Number(localStorage.getItem('br-watch-'+today())||0);
const limitMs=()=>(settings().limit+bonusMin())*60000;

/* No allow-popups / top-navigation: child cannot leave the app from an embed */
const SANDBOX='allow-scripts allow-same-origin allow-presentation';

/* ---------- Feed ---------- */
function cleanUrls(){currentUrls.forEach(u=>URL.revokeObjectURL(u));currentUrls=[]}
function filtered(){return allVideos.filter(v=>!v.pending).filter(v=>mode==='fav'?v.fav:(mode==='all'||v.category===mode))}

function renderChips(){
  const box=$('chips');box.innerHTML='';
  const items=[['all','🎬 सभी'],['fav','♥ पसंदीदा'],...CATS.map(c=>[c,c])];
  items.forEach(([key,label])=>{const b=document.createElement('button');b.className='chip'+(mode===key?' on':'');b.textContent=label;b.onclick=()=>{mode=key;renderChips();render()};box.append(b)});
}

function burstHeart(slide){const h=document.createElement('div');h.className='heart-burst';h.textContent='💖';slide.append(h);setTimeout(()=>h.remove(),800)}

function ytSlide(v,i,n){
  const el=document.createElement('article');el.className='slide yt-slide';
  el.innerHTML='<span class="category-chip"></span><div class="yt-stage"><img class="yt-thumb" alt=""><button class="yt-play" aria-label="चलाएँ">▶</button></div><div class="video-shade"><p class="video-title"></p><span class="video-meta"></span></div><div class="video-actions"><button class="round fav" aria-label="पसंदीदा">♡</button></div>';
  el.querySelector('.category-chip').textContent=v.category+' · YouTube';
  el.querySelector('.video-title').textContent=v.name;
  el.querySelector('.video-meta').textContent=`${i+1} / ${n} · Baby Reels`;
  const stage=el.querySelector('.yt-stage'),th=el.querySelector('.yt-thumb');
  th.src='https://i.ytimg.com/vi/'+v.ytId+'/hqdefault.jpg';th.onerror=()=>th.remove();
  el.querySelector('.yt-play').onclick=()=>{
    if(!navigator.onLine){toast('YouTube वीडियो के लिए इंटरनेट चाहिए।');return}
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
  el.innerHTML='<span class="category-chip">Instagram Reel</span><div class="yt-stage ig-stage"><div class="ig-placeholder">📱<b>Instagram वीडियो</b><span>चलाने के लिए इंटरनेट चाहिए</span><span>▶ चलाने के लिए दबाएँ</span></div></div><div class="video-shade"><p class="video-title"></p><span class="video-meta"></span></div><div class="video-actions"><button class="round fav" aria-label="पसंदीदा">♡</button></div>';
  el.querySelector('.video-title').textContent=v.name;el.querySelector('.video-meta').textContent=`${i+1} / ${n} · Baby Reels`;
  const stage=el.querySelector('.ig-stage');
  stage.querySelector('.ig-placeholder').onclick=e=>{if(!navigator.onLine){toast('Instagram Reel के लिए इंटरनेट चाहिए।');return}if(overLimit())return showLimit();const f=document.createElement('iframe');f.className='yt-frame social-frame';f.setAttribute('sandbox',SANDBOX);f.title=v.name;f.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';f.src=v.url.replace(/\/$/,'')+'/embed/';stage.innerHTML='';stage.append(f)};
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
    el.innerHTML='<video playsinline muted preload="metadata"></video><span class="category-chip"></span><div class="video-shade"><p class="video-title"></p><span class="video-meta"></span></div><div class="video-actions"><button class="round fav" aria-label="पसंदीदा">♡</button><button class="round sound" aria-label="आवाज़">🔇</button></div>';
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
const ACTIVITIES=['मेंढक की तरह 5 बार कूदो 🐸','मम्मी-पापा को एक झप्पी दो 🤗','कमरे में 3 लाल चीज़ें ढूँढो 🔴','एक गिलास पानी पियो 💧','हाथी की तरह चलकर दिखाओ 🐘'];
const activity=()=>ACTIVITIES[Math.floor(Math.random()*ACTIVITIES.length)];
function greet(){const n=settings().childName;$('hello').textContent=n?'नमस्ते '+n+'!':'Baby Reels'}
let sinceBreak=0;
function anyPlaying(){return !!document.querySelector('#slides .yt-frame')||[...document.querySelectorAll('#slides video')].some(v=>!v.paused&&!v.ended)}
function fmtLeft(){const left=Math.max(0,limitMs()-watchedMs());const m=Math.ceil(left/60000);return '⏱ '+m+' मिनट बाकी'}
function showLimit(){
  if(document.querySelector('.pause-screen'))return;
  stopAll();
  const p=document.createElement('div');p.className='pause-screen';
  if(inBed())p.dataset.bed='1';
  p.innerHTML='<div><div style="font-size:48px">🌙</div><h2>आज का वीडियो समय पूरा हुआ</h2><p>अब थोड़ा खेलें, किताब पढ़ें या आराम करें।</p><button class="primary" id="parentUnlock">माता-पिता के लिए</button></div>';
  document.body.appendChild(p);if(p.dataset.bed)p.querySelector('h2').textContent='अब सोने का समय है, शुभ रात्रि';else p.querySelector('p').textContent=activity();
  $('parentUnlock').onclick=openPanel;
}
function showBreak(){
  if(document.querySelector('.break-screen')||document.querySelector('.pause-screen'))return;
  stopAll();
  const p=document.createElement('div');p.className='pause-screen break-screen';
  let n=20;p.innerHTML='<div><div style="font-size:54px">👀</div><h2>आँखों का ब्रेक!</h2><p>दूर देखो, पलकें झपकाओ, फिर: '+activity()+'</p><h1 id="breakCount">20</h1></div>';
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
  $('storageCount').textContent=(allVideos.reduce((n,v)=>n+(v.blob?v.blob.size:0),0)/1048576).toFixed(1)+' MB';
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
    d.append(name,sel,ren,b);
    if(v.pending){name.textContent='⏳ '+v.name;const ok=document.createElement('button');ok.textContent='✔ मंज़ूर करें';ok.onclick=async()=>{delete v.pending;await put(v);refresh()};d.append(ok)}box.append(d);
  });
}
const needsSetup=()=>{const s=settings();return !s.pinHash&&(!s.pin||s.pin==='1234')};
async function hashPin(pin,salt){const d=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+':'+pin));return [...new Uint8Array(d)].map(b=>b.toString(16).padStart(2,'0')).join('')}
async function setPin(pin){const salt=crypto.randomUUID();save({...settings(),pin:'',salt,pinHash:await hashPin(pin,salt)})}
function openPanel(){$('parentPanel').classList.remove('hidden');$('pinGate').classList.remove('hidden');$('adminContent').classList.add('hidden');$('pinInput').value='';$('pinError').textContent='';$('pinTitle').textContent=needsSetup()?'नया Parent PIN बनाएँ (4–8 अंक)':'माता-पिता का PIN डालें'}
async function unlock(){
  const pin=$('pinInput').value,err=$('pinError');
  const wait=Number(localStorage.getItem('br-lock')||0)-Date.now();
  if(wait>0){err.textContent=Math.ceil(wait/1000)+' सेकंड बाद कोशिश करें।';return}
  if(needsSetup()){
    if(!/^\d{4,8}$/.test(pin)||pin==='1234'){err.textContent='4–8 अंक रखें (1234 नहीं)।';return}
    await setPin(pin);
  }else{
    const s=settings(),ok=s.pinHash?await hashPin(pin,s.salt)===s.pinHash:pin===s.pin;
    if(!ok){
      const n=Number(localStorage.getItem('br-fails')||0)+1;localStorage.setItem('br-fails',n);
      if(n%5===0)localStorage.setItem('br-lock',Date.now()+60000);
      err.textContent=n%5===0?'बहुत गलत कोशिशें। 1 मिनट रुकें।':'गलत PIN। फिर कोशिश करें।';return;
    }
    if(!s.pinHash)await setPin(pin);
  }
  localStorage.removeItem('br-fails');
  const s=settings();
  $('pinGate').classList.add('hidden');$('adminContent').classList.remove('hidden');
  $('dailyLimit').value=s.limit;$('breakEvery').value=s.breakEvery;$('autoNext').checked=s.autoNext;$('qualityPref').value=s.quality;$('childName').value=s.childName;$('bedStart').value=s.bedStart;$('bedEnd').value=s.bedEnd;
  refresh();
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

/* ---------- Add YouTube / Instagram links to in-app feed ---------- */
$('ytAdd').onclick=async()=>{
 const st=$('ytStatus'),raw=$('ytUrl').value.trim(),id=ytId(raw),instagram=igUrl(raw);
 if(!id&&!instagram){st.textContent='सही YouTube / Shorts या सार्वजनिक Instagram Reel/Post लिंक डालें।';return}
 if(id){
  if(allVideos.some(v=>v.kind==='yt'&&v.ytId===id)){st.textContent='यह वीडियो पहले से जुड़ी है।';return}
  let name='YouTube वीडियो';try{const r=await fetch('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent('https://www.youtube.com/watch?v='+id));if(r.ok)name=(await r.json()).title||name}catch(e){}
  await put({id:crypto.randomUUID(),kind:'yt',ytId:id,name,category:$('uploadCategory').value,added:Date.now(),fav:false});
  $('ytUrl').value='';st.textContent='✅ YouTube वीडियो फीड में जुड़ गई। चलाने के लिए इंटरनेट चाहिए।';await refresh();return;
 }
 if(allVideos.some(v=>v.kind==='instagram'&&v.url===instagram)){st.textContent='यह लिंक पहले से जुड़ा है।';return}
 await put({id:crypto.randomUUID(),kind:'instagram',url:instagram,name:'Instagram Reel',category:$('uploadCategory').value,added:Date.now(),fav:false});
 $('ytUrl').value='';st.textContent='✅ Instagram लिंक फीड में जुड़ गया। सार्वजनिक Reel और embed अनुमति जरूरी है।';await refresh();
};

/* ---------- Import from phone ---------- */
$('videoFiles').onchange=async e=>{
  const files=[...e.target.files];let n=0;
  for(const f of files){if(!f.type.startsWith('video/'))continue;
    await put({id:crypto.randomUUID(),name:f.name.replace(/\.[^.]+$/,''),category:$('uploadCategory').value,blob:f,added:Date.now(),fav:false});n++}
  e.target.value='';await refresh();toast(n+' वीडियो सेव हुईं। अब ऑफलाइन चलेंगी।');
};

/* ---------- Record video with the phone camera ---------- */
let cameraStream=null, cameraRecorder=null, cameraChunks=[];
function stopCameraTracks(){if(cameraStream){cameraStream.getTracks().forEach(t=>t.stop());cameraStream=null}}
$('cameraStart').onclick=async()=>{
  const status=$('cameraStatus'),preview=$('cameraPreview');
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){
    status.textContent='इस ब्राउज़र में लाइव कैमरा रिकॉर्डिंग उपलब्ध नहीं है। नीचे फोन के कैमरा ऐप वाला विकल्प इस्तेमाल करें।';return;
  }
  try{
    cameraStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:true});
    preview.srcObject=cameraStream;preview.classList.remove('hidden');
    const types=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm','video/mp4'];
    const mimeType=types.find(t=>MediaRecorder.isTypeSupported(t));
    cameraRecorder=new MediaRecorder(cameraStream,mimeType?{mimeType}:undefined);cameraChunks=[];
    cameraRecorder.ondataavailable=e=>{if(e.data&&e.data.size)cameraChunks.push(e.data)};
    cameraRecorder.onerror=()=>{status.textContent='रिकॉर्डिंग में समस्या आई। कैमरा अनुमति जाँचें।';stopCameraTracks()};
    cameraRecorder.onstop=async()=>{
      const blob=new Blob(cameraChunks,{type:cameraRecorder.mimeType||'video/webm'});
      cameraChunks=[];stopCameraTracks();preview.pause();preview.srcObject=null;preview.classList.add('hidden');
      $('cameraStart').disabled=false;$('cameraStop').classList.add('hidden');
      if(!blob.size){status.textContent='वीडियो रिकॉर्ड नहीं हुई। दोबारा कोशिश करें।';return}
      const ext=blob.type.includes('mp4')?'mp4':'webm';
      try{await put({id:crypto.randomUUID(),name:'Camera Video '+new Date().toLocaleString('hi-IN'),category:$('uploadCategory').value,blob,added:Date.now(),fav:false});await refresh();status.textContent='✅ कैमरे की वीडियो Baby Reels में सेव हो गई।';toast('कैमरा वीडियो सेव हो गई।')}
      catch(err){status.textContent='वीडियो सेव नहीं हो सकी: '+(err.message||err)}
    };
    cameraRecorder.start(1000);$('cameraStart').disabled=true;$('cameraStop').classList.remove('hidden');status.textContent='🔴 रिकॉर्डिंग चालू है…';
  }catch(err){stopCameraTracks();status.textContent='कैमरा नहीं खुला: '+(err.message||err)+'. साइट को कैमरा अनुमति दें और HTTPS पर खोलें।'}
};
$('cameraStop').onclick=()=>{if(cameraRecorder&&cameraRecorder.state!=='inactive')cameraRecorder.stop()};
$('cameraFile').onchange=async e=>{
  const f=e.target.files?.[0];e.target.value='';if(!f)return;
  if(!f.type.startsWith('video/')){toast('कृपया वीडियो रिकॉर्ड करें।');return}
  try{await put({id:crypto.randomUUID(),name:f.name.replace(/\.[^.]+$/,'')||'Camera Video',category:$('uploadCategory').value,blob:f,added:Date.now(),fav:false});await refresh();$('cameraStatus').textContent='✅ कैमरा ऐप की वीडियो Baby Reels में सेव हो गई।';toast('कैमरा वीडियो सेव हो गई।')}
  catch(err){$('cameraStatus').textContent='वीडियो सेव नहीं हुई: '+(err.message||err)}
};
window.addEventListener('pagehide',stopCameraTracks);

/* ---------- Download from direct link ---------- */
const BLOCKED=/(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com|instagram\.com|facebook\.com|fb\.watch|tiktok\.com)$/i;
async function downloadFromUrl(){
  const status=$('dlStatus'),bar=$('dlBar'),wrap=$('dlProgress'),btn=$('dlBtn');
  let u;try{u=new URL($('dlUrl').value.trim())}catch(e){status.textContent='सही लिंक डालें (https://…)';return}
  if(u.protocol!=='https:'){status.textContent='सिर्फ https लिंक चलेंगे।';return}
  if(BLOCKED.test(u.hostname)){status.textContent='YouTube/Instagram लिंक से फाइल डाउनलोड समर्थित नहीं है। ऊपर वाले लिंक बॉक्स में डालकर YouTube वीडियो या सार्वजनिक Instagram Reel को फीड में जोड़ें; ऑफलाइन के लिए अपनी वीडियो Import करें या सीधा MP4 लिंक दें।';return}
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
$('saveSettings').onclick=async()=>{
  const s=settings(),pin=$('newPin').value;
  if(pin&&!/^\d{4,8}$/.test(pin)){toast('PIN 4 से 8 अंकों का रखें।');return}
  save({...s,childName:$('childName').value.trim(),bedStart:$('bedStart').value,bedEnd:$('bedEnd').value,limit:Math.max(5,Math.min(180,Number($('dailyLimit').value)||30)),
        breakEvery:Math.max(0,Math.min(60,Number($('breakEvery').value)||0)),
        autoNext:$('autoNext').checked,quality:$('qualityPref').value});
  if(pin)await setPin(pin);
  if(!overLimit())document.querySelectorAll('.pause-screen:not(.break-screen)').forEach(p=>p.remove());
  greet();$('newPin').value='';toast('सेटिंग सेव हो गई।');render(true);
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
if(/[?&]shared=/.test(location.search)){const n=Number((location.search.match(/shared=(-?\d+)/)||[])[1]);setTimeout(()=>toast(n>0?n+' वीडियो आई है। Parent Zone में मंज़ूरी दें।':n===0?'शेयर में कोई वीडियो/YouTube लिंक नहीं मिला।':'शेयर जोड़ने में दिक्कत हुई।'),600);history.replaceState(null,'',location.pathname)}
(async()=>{greet();renderChips();$('timeLeft').textContent=fmtLeft();try{await openDB();await refresh();if(overLimit())showLimit()}catch(e){toast('इस ब्राउज़र में लोकल स्टोरेज उपलब्ध नहीं है।')}})();
