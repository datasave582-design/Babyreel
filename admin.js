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
 if(isAdmin){status('Admin signed in.');}
}
$('cloudLoginBtn')?.addEventListener('click',async()=>{
 try{
  if(!configured())throw new Error('Fill in the Firebase config.');
  const email=$('cloudAdminEmail').value.trim().toLowerCase();
  const password=$('cloudAdminPassword').value;
  if(!password)throw new Error('Enter the admin password.');
  if(!app)startFirebase();
  const credential=await signInWithEmailAndPassword(auth,email,password);
  if(!await isAdminUser(credential.user)){await signOut(auth);throw new Error('This account is not an admin.');}
  $('cloudAdminPassword').value='';showAdmin(credential.user);
 }catch(e){status(e.code==='auth/invalid-credential'?'Wrong email or password.':(e.message||'Sign-in failed.'),true)}
});
$('cloudLogoutBtn')?.addEventListener('click',async()=>{if(auth)await signOut(auth);$('cloudAdminControls').classList.add('hidden');$('cloudLoginBox').classList.remove('hidden');status('Admin signed out.')});
$('adPublishBtn')?.addEventListener('click',async()=>{
 try{
  if(!auth?.currentUser)throw new Error('Sign in as admin first.');
  const title=$('adTitle').value.trim();if(!title)throw new Error('Enter an ad name.');
  const mediaUrl=$('adMediaUrl').value.trim();let media;
  try{media=new URL(mediaUrl)}catch(e){throw new Error('Enter a valid HTTPS media URL.')}
  if(media.protocol!=='https:')throw new Error('Media URL must be HTTPS.');
  const start=new Date($('adStart').value),end=new Date($('adEnd').value);if(!Number.isFinite(+start)||!Number.isFinite(+end)||end<=start)throw new Error('Choose valid start and end times.');
  const linkUrl=$('adLink').value.trim();if(linkUrl){const u=new URL(linkUrl);if(u.protocol!=='https:')throw new Error('Ad link must be HTTPS.')}
  await addDoc(collection(db,'advertisements'),{title,mediaType:$('adMediaType').value,mediaUrl:media.href,linkUrl,startAt:start,endAt:end,enabled:true,createdAt:serverTimestamp(),createdBy:auth.currentUser.uid});
  status('Ad published to the cloud.');$('adTitle').value='';$('adMediaUrl').value='';
 }catch(e){status(e.message||'Ad was not published.',true)}
});
$('releasePublishBtn')?.addEventListener('click',async()=>{
 try{
  if(!auth?.currentUser)throw new Error('Sign in as admin first.');
  const version=$('releaseVersion').value.trim();if(!/^\d+\.\d+\.\d+$/.test(version))throw new Error('Use a version format like 8.0.1.');
  await setDoc(doc(db,'appConfig','release'),{minVersion:version,forceUpdate:$('forceUpdate').checked,message:$('releaseMessage').value.trim(),updatedAt:serverTimestamp(),updatedBy:auth.currentUser.uid});
  status('Update rule published. It is checked the next time the app opens online.');
 }catch(e){status(e.message||'Version was not published.',true)}
});
if(configured()){startFirebase();status('Admin sign-in.');onAuthStateChanged(auth,showAdmin)}else status('Firebase config is incomplete.',true);
