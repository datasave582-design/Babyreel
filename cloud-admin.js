import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-app.js';
import { getFirestore, doc, getDoc, setDoc, collection, addDoc, onSnapshot, query, where, orderBy, serverTimestamp, updateDoc } from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-firestore.js';
import { firebaseConfig, firebaseReady } from './firebase-config.js';

const $ = id => document.getElementById(id);
let app, db, stopAds=null;
const APP_VERSION='8.0.0';
const configured=()=>firebaseReady;
function startFirebase(){
 app=initializeApp(firebaseConfig);
 db=getFirestore(app);
}

function ensureOverlay(){
 let el=$('brAdOverlay'); if(el)return el;
 el=document.createElement('div');el.id='brAdOverlay';el.style.cssText='position:fixed;inset:0;z-index:99999;background:#101827ee;display:none;align-items:center;justify-content:center;padding:18px';
 el.innerHTML='<div style="background:white;color:#182230;border-radius:20px;max-width:440px;width:100%;padding:16px;position:relative"><button id="brAdClose" style="position:absolute;right:12px;top:10px;border:0;background:#eee;border-radius:20px;padding:8px 12px">बंद करें ✕</button><div id="brAdBody" style="padding-top:30px"></div></div>';
 document.body.append(el);$('brAdClose').onclick=()=>{el.style.display='none';$('brAdBody').replaceChildren()};return el;
}
function showAd(data){
 if(!/^https:\/\//i.test(data.mediaUrl||''))return;
 const overlay=ensureOverlay(),body=$('brAdBody');body.replaceChildren();
 if(data.mediaType==='video'){
  const v=document.createElement('video');v.src=data.mediaUrl;v.controls=true;v.autoplay=true;v.playsInline=true;v.style.cssText='width:100%;max-height:55vh;border-radius:12px';body.append(v);
 }else{const img=document.createElement('img');img.src=data.mediaUrl;img.alt=data.title||'विज्ञापन';img.style.cssText='width:100%;max-height:55vh;object-fit:contain;border-radius:12px';body.append(img)}
 const h=document.createElement('h3');h.textContent=data.title||'जानकारी';body.append(h);
 if(/^https:\/\//i.test(data.linkUrl||'')){const p=document.createElement('p');p.textContent='माता-पिता के लिए: '+data.linkUrl;p.style.cssText='font-size:12px;word-break:break-all';body.append(p)}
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
 if(!configured())return;
 startFirebase();watchAds();await checkMandatoryUpdate();
}
init().catch(e=>console.warn(e));
