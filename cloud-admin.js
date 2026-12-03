import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-app.js';
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-auth.js';
import { getFirestore, doc, getDoc, setDoc, collection, addDoc, onSnapshot, query, where, orderBy, serverTimestamp, updateDoc } from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-firestore.js';
import { firebaseConfig, firebaseReady } from './firebase-config.js';

const $ = id => document.getElementById(id);
const status = (s, bad=false) => { const el=$('cloudStatus'); if(el){el.textContent=s;el.style.color=bad?'#b42318':'';} };
const ADMIN_EMAIL='admin@gmail.com';
let app, auth, db, stopAds=null;
const APP_VERSION='7.1.0';
const configured=()=>firebaseReady;
function startFirebase(){
 app=initializeApp(firebaseConfig);
 auth=getAuth(app);db=getFirestore(app);
}

function ensureOverlay(){
 let el=$('brAdOverlay'); if(el)return el;
 el=document.createElement('div');el.id='brAdOverlay';el.style.cssText='position:fixed;inset:0;z-index:99999;background:#101827ee;display:none;align-items:center;justify-content:center;padding:18px';
 el.innerHTML='<div style="background:white;color:#182230;border-radius:20px;max-width:440px;width:100%;padding:16px;position:relative"><button id="brAdClose" style="position:absolute;right:12px;top:10px;border:0;background:#eee;border-radius:20px;padding:8px 12px">बंद करें ✕</button><div id="brAdBody" style="padding-top:30px"></div></div>';
 document.body.append(el);$('brAdClose').onclick=()=>el.style.display='none';return el;
}
function showAd(data){
 const overlay=ensureOverlay(),body=$('brAdBody');body.replaceChildren();
 if(data.mediaType==='video'){
  const v=document.createElement('video');v.src=data.mediaUrl;v.controls=true;v.autoplay=true;v.playsInline=true;v.style.cssText='width:100%;max-height:55vh;border-radius:12px';body.append(v);
 }else{const img=document.createElement('img');img.src=data.mediaUrl;img.alt=data.title||'विज्ञापन';img.style.cssText='width:100%;max-height:55vh;object-fit:contain;border-radius:12px';body.append(img)}
 const h=document.createElement('h3');h.textContent=data.title||'जानकारी';body.append(h);
 if(data.linkUrl){const a=document.createElement('a');a.href=data.linkUrl;a.target='_blank';a.rel='noopener noreferrer';a.textContent='अधिक जानकारी';a.style.cssText='display:inline-block;background:#2563eb;color:white;padding:10px 16px;border-radius:10px;text-decoration:none';body.append(a)}
 overlay.style.display='flex';
}
function activeNow(a){const now=Date.now();const start=a.startAt?.toMillis?.()??new Date(a.startAt).getTime();const end=a.endAt?.toMillis?.()??new Date(a.endAt).getTime();return a.enabled===true&&start<=now&&end>=now}
function watchAds(){
 if(stopAds)stopAds();
 const q=query(collection(db,'advertisements'),where('enabled','==',true));
 stopAds=onSnapshot(q,snap=>{const now=Date.now();const list=snap.docs.map(d=>({id:d.id,...d.data()})).filter(activeNow).sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0));
  if(!list.length)return;const ad=list[0];const key='br-ad-seen-'+ad.id+'-'+new Date().toDateString();if(!sessionStorage.getItem(key)){sessionStorage.setItem(key,'1');showAd(ad)}
 },err=>console.warn('Ads listener',err));
}
async function checkMandatoryUpdate(){
 try{
  const snap=await getDoc(doc(db,'appConfig','release'));
  if(!snap.exists())return;
  const cfg=snap.data();if(!cfg.forceUpdate||!cfg.minVersion)return;
  const cmp=(a,b)=>{const x=String(a).split('.').map(Number),y=String(b).split('.').map(Number);for(let i=0;i<Math.max(x.length,y.length);i++){if((x[i]||0)!==(y[i]||0))return (x[i]||0)-(y[i]||0)}return 0};
  if(cmp(APP_VERSION,cfg.minVersion)>=0)return;
  let screen=$('brUpdateGate');if(!screen){screen=document.createElement('div');screen.id='brUpdateGate';screen.style.cssText='position:fixed;inset:0;z-index:100000;background:#101827;color:white;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px';screen.innerHTML='<div><div style="font-size:48px">⬆️</div><h2>Baby Reels अपडेट जरूरी है</h2><p id="brUpdateMsg">नया संस्करण तैयार हो रहा है।</p><button id="brUpdateBtn" style="padding:12px 20px;border:0;border-radius:12px;background:#fbbf24;font-weight:bold">अपडेट करें</button></div>';document.body.append(screen)}
  $('brUpdateMsg').textContent=cfg.message||'ऐप का नया संस्करण उपलब्ध है। पहले अपडेट करें।';
  $('brUpdateBtn').onclick=async()=>{try{const reg=await navigator.serviceWorker?.getRegistration();if(reg){await reg.update();if(reg.waiting){reg.waiting.postMessage({type:'SKIP_WAITING'});}else{location.reload();}}else location.reload();}catch(e){$('brUpdateMsg').textContent='अपडेट नहीं हो सका। इंटरनेट चालू करके दोबारा कोशिश करें।'}};
 }catch(e){console.warn('Version check failed',e)}
}
async function init(){
 if(!configured()){status('Firebase सेटअप बाकी है। पहले firebase-config.js में Project की जानकारी भरें।',true);return}
 startFirebase();
 onAuthStateChanged(auth,user=>showAdmin(user));
 watchAds();await checkMandatoryUpdate();
}
function showAdmin(user){
 const isAdmin=!!user && String(user.email||'').toLowerCase()===ADMIN_EMAIL;
 $('cloudAdminControls').classList.toggle('hidden',!isAdmin);
 $('cloudLoginBox').classList.toggle('hidden',isAdmin);
 if(isAdmin){status('Admin सुरक्षित रूप से लॉगिन है।');watchAds();checkMandatoryUpdate();}
}
$('cloudLoginBtn')?.addEventListener('click',async()=>{
 try{
  if(!configured())throw new Error('Firebase config भरना बाकी है।');
  const email=$('cloudAdminEmail').value.trim().toLowerCase();
  const password=$('cloudAdminPassword').value;
  if(email!==ADMIN_EMAIL)throw new Error('यह Admin Email अधिकृत नहीं है।');
  if(!password)throw new Error('Admin Password डालें।');
  if(!app)startFirebase();
  const credential=await signInWithEmailAndPassword(auth,email,password);
  if(String(credential.user.email||'').toLowerCase()!==ADMIN_EMAIL){await signOut(auth);throw new Error('यह Admin Email अधिकृत नहीं है।');}
  $('cloudAdminPassword').value='';showAdmin(credential.user);
 }catch(e){status(e.code==='auth/invalid-credential'?'Email या Password गलत है।':(e.message||'लॉगिन नहीं हुआ।'),true)}
});
$('cloudLogoutBtn')?.addEventListener('click',async()=>{if(auth)await signOut(auth);$('cloudAdminControls').classList.add('hidden');$('cloudLoginBox').classList.remove('hidden');status('Admin लॉगआउट हो गया।')});
$('adPublishBtn')?.addEventListener('click',async()=>{
 try{
  if(!auth?.currentUser || String(auth.currentUser.email||'').toLowerCase()!==ADMIN_EMAIL)throw new Error('पहले अधिकृत Admin लॉगिन करें।');
  const title=$('adTitle').value.trim();if(!title)throw new Error('विज्ञापन का नाम लिखें।');
  const mediaUrl=$('adMediaUrl').value.trim();let media;
  try{media=new URL(mediaUrl)}catch(e){throw new Error('सही HTTPS Media URL डालें।')}
  if(media.protocol!=='https:')throw new Error('Media URL HTTPS होना चाहिए।');
  const start=new Date($('adStart').value),end=new Date($('adEnd').value);if(!Number.isFinite(+start)||!Number.isFinite(+end)||end<=start)throw new Error('सही शुरू और समाप्ति समय चुनें।');
  const linkUrl=$('adLink').value.trim();if(linkUrl){const u=new URL(linkUrl);if(u.protocol!=='https:')throw new Error('विज्ञापन लिंक HTTPS होना चाहिए।')}
  await addDoc(collection(db,'advertisements'),{title,mediaType:$('adMediaType').value,mediaUrl:media.href,linkUrl,startAt:start,endAt:end,enabled:true,createdAt:serverTimestamp(),createdBy:auth.currentUser.uid});
  status('विज्ञापन Cloud में प्रकाशित हो गया।');$('adTitle').value='';$('adMediaUrl').value='';
 }catch(e){status(e.message||'विज्ञापन प्रकाशित नहीं हुआ।',true)}
});
$('releasePublishBtn')?.addEventListener('click',async()=>{
 try{
  if(!auth?.currentUser)throw new Error('पहले Admin लॉगिन करें।');
  const version=$('releaseVersion').value.trim();if(!/^\d+\.\d+\.\d+$/.test(version))throw new Error('Version 7.0.1 जैसे format में लिखें।');
  await setDoc(doc(db,'appConfig','release'),{minVersion:version,forceUpdate:$('forceUpdate').checked,message:$('releaseMessage').value.trim(),updatedAt:serverTimestamp(),updatedBy:auth.currentUser.uid});
  status('नया Version नियम प्रकाशित हुआ। अगली बार ऐप खुलने/online होने पर जाँच होगी।');
 }catch(e){status(e.message||'Version publish नहीं हुआ।',true)}
});
init().catch(e=>status(e.message||'Firebase initialize नहीं हुआ।',true));
