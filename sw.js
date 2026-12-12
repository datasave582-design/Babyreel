const CACHE='baby-reels-shell-v12-profiles';
const ASSETS=['./','./index.html','./style.css','./app.js','./play.js','./ui.js','./privacy.html','./library.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./firebase-config.js','./cloud-admin.js'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)))});
self.addEventListener('message',e=>{if(e.data&&e.data.type==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));

function ytId(s){const m=String(s||'').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtube-nocookie\.com\/embed\/)([A-Za-z0-9_-]{11})/);return m?m[1]:null}
function openDb(){return new Promise((res,rej)=>{const r=indexedDB.open('baby-reels-db',1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('videos'))r.result.createObjectStore('videos',{keyPath:'id'})};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}

async function handleShare(req){
  let n=0;
  try{
    const fd=await req.formData(),items=[];
    for(const f of fd.getAll('videos')){if(f&&f.type&&f.type.startsWith('video/'))items.push({id:crypto.randomUUID(),name:f.name.replace(/\.[^.]+$/,''),category:'Other',blob:f,added:Date.now(),fav:false,pending:true})}
    const url=String(fd.get('url')||''),text=String(fd.get('text')||''),title=String(fd.get('title')||'');
    const id=ytId(url+' '+text);
    if(id){const nm=(title||text.replace(/https?:\/\/\S+/g,'')).trim()||'YouTube video';items.push({id:crypto.randomUUID(),kind:'yt',ytId:id,name:nm.slice(0,120),category:'Other',added:Date.now(),fav:false,pending:true})}
    if(items.length){const db=await openDb();await new Promise((res,rej)=>{const tx=db.transaction('videos','readwrite');items.forEach(i=>tx.objectStore('videos').put(i));tx.oncomplete=res;tx.onerror=()=>rej(tx.error)});n=items.length}
  }catch(e){n=-1}
  return Response.redirect(new URL('./?shared='+n,self.registration.scope).href,303);
}

self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method==='POST'&&u.origin===location.origin&&u.pathname.endsWith('/share-target')){e.respondWith(handleShare(r));return}
  // Only handle our own files; never cache outside links (YouTube, downloads).
  if(r.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith(fetch(r).then(res=>{const copy=res.clone();caches.open(CACHE).then(c=>c.put(r,copy));return res}).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match('./index.html'))));
});
