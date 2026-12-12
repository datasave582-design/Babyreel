import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-app.js';
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-auth.js';
import { getFirestore, doc, getDoc, setDoc, collection, addDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-firestore.js';
import { firebaseConfig, firebaseReady } from './firebase-config.js';

const $ = id => document.getElementById(id);
const status = (s, bad=false) => { const el=$('cloudStatus'); if(el){el.textContent=s;el.style.color=bad?'#b42318':'';} };
let app, auth, db;
const configured=()=>firebaseReady;
function startFirebase(){app=initializeApp(firebaseConfig);auth=getAuth(app);db=getFirestore(app)}
async function isAdminUser(user){if(!user)return false;try{return (await getDoc(doc(db,'admins',user.uid))).exists()}catch(e){return false}}
async function showAdmin(user){
 const isAdmin=await isAdminUser(user);
 $('cloudAdminControls').classList.toggle('hidden',!isAdmin);
 $('cloudLoginBox').classList.toggle('hidden',isAdmin);
 if(isAdmin){status('Admin सुरक्षित रूप से लॉगिन है।');}
}
$('cloudLoginBtn')?.addEventListener('click',async()=>{
 try{
  if(!configured())throw new Error('Firebase config भरना बाकी है।');
  const email=$('cloudAdminEmail').value.trim().toLowerCase();
  const password=$('cloudAdminPassword').value;
  if(!password)throw new Error('Admin Password डालें।');
  if(!app)startFirebase();
  const credential=await signInWithEmailAndPassword(auth,email,password);
  if(!await isAdminUser(credential.user)){await signOut(auth);throw new Error('यह खाता Admin नहीं है।');}
  $('cloudAdminPassword').value='';showAdmin(credential.user);
 }catch(e){status(e.code==='auth/invalid-credential'?'Email या Password गलत है।':(e.message||'लॉगिन नहीं हुआ।'),true)}
});
$('cloudLogoutBtn')?.addEventListener('click',async()=>{if(auth)await signOut(auth);$('cloudAdminControls').classList.add('hidden');$('cloudLoginBox').classList.remove('hidden');status('Admin लॉगआउट हो गया।')});
$('adPublishBtn')?.addEventListener('click',async()=>{
 try{
  if(!auth?.currentUser)throw new Error('पहले अधिकृत Admin लॉगिन करें।');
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
if(configured()){startFirebase();status('Admin लॉगिन करें।');onAuthStateChanged(auth,showAdmin)}else status('Firebase config अधूरी है।',true);
