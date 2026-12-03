import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-app.js';
import { getAuth, signInWithCustomToken, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-auth.js';
import { getFirestore, doc, setDoc, collection, addDoc, onSnapshot, query, orderBy, serverTimestamp, updateDoc } from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-firestore.js';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-storage.js';
import { getFunctions, httpsCallable } from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-functions.js';
import { initializeAppCheck, ReCaptchaEnterpriseProvider, ReCaptchaV3Provider } from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-app-check.js';
import { firebaseConfig, firebaseReady, appCheckSiteKey, appCheckProvider } from './firebase-config.js';

const $ = id => document.getElementById(id);
const say = (m, bad=false) => { const e=$('st'); e.textContent=m; e.style.color=bad?'#f87171':'#86efac'; };
let auth, db, storage, functions, stopList=null;

function start(){
  if(!firebaseReady || String(appCheckSiteKey).includes('PASTE_')) throw new Error('firebase-config.js अधूरी है।');
  const app=initializeApp(firebaseConfig);
  if(['localhost','127.0.0.1'].includes(location.hostname)&&localStorage.getItem('br-appcheck-debug'))self.FIREBASE_APPCHECK_DEBUG_TOKEN=true;
  const provider=appCheckProvider==='enterprise'?new ReCaptchaEnterpriseProvider(appCheckSiteKey):new ReCaptchaV3Provider(appCheckSiteKey);
  initializeAppCheck(app,{provider,isTokenAutoRefreshEnabled:true});
  auth=getAuth(app);db=getFirestore(app);storage=getStorage(app);functions=getFunctions(app);
}
const fmt = t => { const d=t?.toDate?t.toDate():new Date(t); return d.toLocaleString('hi-IN',{dateStyle:'medium',timeStyle:'short'}); };

function watchList(){
  if(stopList)stopList();
  stopList=onSnapshot(query(collection(db,'advertisements'),orderBy('createdAt','desc')),snap=>{
    const box=$('adList');box.replaceChildren();
    if(snap.empty){box.textContent='अभी कोई विज्ञापन नहीं।';return}
    snap.docs.forEach(d=>{
      const a=d.data(),row=document.createElement('div');row.className='ad';
      const info=document.createElement('div'),t=document.createElement('b'),s=document.createElement('small');
      t.textContent=a.title||'(बिना नाम)';s.textContent=fmt(a.startAt)+' → '+fmt(a.endAt)+(a.enabled?'':' · बंद');
      info.append(t,s);
      const b=document.createElement('button');b.className='sm'+(a.enabled?' warn':'');b.textContent=a.enabled?'बंद करें':'चालू करें';
      b.onclick=async()=>{try{await updateDoc(doc(db,'advertisements',d.id),{enabled:!a.enabled});}catch(e){say(e.message,true)}};
      row.append(info,b);box.append(row);
    });
  },e=>say('सूची नहीं मिली: '+e.message,true));
}
async function showPanel(){
  $('login').classList.add('hidden');$('panel').classList.remove('hidden');watchList();
}
function showLogin(){
  if(stopList){stopList();stopList=null}
  $('panel').classList.add('hidden');$('login').classList.remove('hidden');
}

$('loginBtn').onclick=async()=>{
  const btn=$('loginBtn');
  try{
    const pin=$('pin').value.trim();
    if(!/^\d{6,12}$/.test(pin))throw new Error('PIN 6 से 12 अंकों का रखें।');
    btn.disabled=true;say('जाँच हो रही है…');
    const r=await httpsCallable(functions,'verifyAdminPin')({pin});
    await signInWithCustomToken(auth,r.data.token);
    $('pin').value='';say('Login सफल।');await showPanel();
  }catch(e){say(e.message||'Login नहीं हुआ।',true)}
  finally{btn.disabled=false}
};
$('pin').onkeydown=e=>{if(e.key==='Enter')$('loginBtn').click()};
$('logoutBtn').onclick=async()=>{await signOut(auth);showLogin();say('Logout हो गया।')};

$('adBtn').onclick=async()=>{
  const btn=$('adBtn');
  try{
    if(!auth.currentUser)throw new Error('पहले login करें।');
    const file=$('adFile').files[0];if(!file||!/^(image|video)\//.test(file.type))throw new Error('फोटो या वीडियो चुनें।');
    const title=$('adTitle').value.trim();if(!title)throw new Error('नाम लिखें।');
    const start=new Date($('adStart').value),end=new Date($('adEnd').value);
    if(!Number.isFinite(+start)||!Number.isFinite(+end)||end<=start)throw new Error('सही शुरू/समाप्ति समय चुनें।');
    const link=$('adLink').value.trim();if(link&&!/^https:\/\//i.test(link))throw new Error('लिंक https:// से शुरू होना चाहिए।');
    btn.disabled=true;say('अपलोड हो रहा है…');
    const path='advertisements/'+Date.now()+'-'+file.name.replace(/[^a-zA-Z0-9._-]/g,'_');
    const fr=ref(storage,path);await uploadBytes(fr,file);const mediaUrl=await getDownloadURL(fr);
    await addDoc(collection(db,'advertisements'),{title,mediaType:file.type.startsWith('video/')?'video':'image',mediaUrl,storagePath:path,linkUrl:link,startAt:start,endAt:end,enabled:true,createdAt:serverTimestamp(),createdBy:auth.currentUser.uid});
    $('adTitle').value='';$('adFile').value='';$('adLink').value='';say('✅ विज्ञापन publish हो गया।');
  }catch(e){say(e.message||'Publish नहीं हुआ।',true)}
  finally{btn.disabled=false}
};
$('relBtn').onclick=async()=>{
  try{
    if(!auth.currentUser)throw new Error('पहले login करें।');
    const v=$('relVer').value.trim();if(!/^\d+\.\d+\.\d+$/.test(v))throw new Error('Version 7.0.1 जैसे format में लिखें।');
    if($('relForce').checked&&!confirm('सभी पुराने Version ब्लॉक हो जाएँगे। पक्का?'))return;
    await setDoc(doc(db,'appConfig','release'),{minVersion:v,forceUpdate:$('relForce').checked,message:$('relMsg').value.trim(),updatedAt:serverTimestamp(),updatedBy:auth.currentUser.uid});
    say('✅ Update rule publish हुआ।');
  }catch(e){say(e.message||'Publish नहीं हुआ।',true)}
};

try{
  start();
  onAuthStateChanged(auth,async u=>{
    if(!u){showLogin();return}
    const t=await u.getIdTokenResult();
    if(t.claims.admin===true)showPanel();else{await signOut(auth);showLogin()}
  });
}catch(e){say(e.message,true);$('loginBtn').disabled=true}
