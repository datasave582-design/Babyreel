/* पढ़ाई लाइब्रेरी: Wikimedia Commons से खोजें, पहले देखें, फिर फोन में सेव करें */
(()=>{
const API='https://commons.wikimedia.org/w/api.php';
const g=id=>document.getElementById(id);
let kind='video',run=0;
const plain=h=>new DOMParser().parseFromString(h||'','text/html').body.textContent.trim();
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};

/* parent की क्वालिटी पसंद के हिसाब से छोटी file चुनें */
function pick(info){
  const list=(info.derivatives||[]).filter(d=>d.src&&d.type);
  if(kind==='audio')return list.find(d=>d.type.startsWith('audio/mpeg'))||{src:info.url,type:info.mime};
  const max=Number(settings().quality)||480;
  const small=list.filter(d=>d.type.startsWith('video/')&&d.height&&d.height<=max).sort((a,b)=>b.height-a.height);
  return small[0]||{src:info.url,type:info.mime};
}
async function search(){
  const q=g('libQuery').value.trim(),st=g('libStatus'),box=g('libResults'),mine=++run;
  if(!q){st.textContent='कुछ लिखें, जैसे elephant';return}
  if(!navigator.onLine){st.textContent='खोजने के लिए इंटरनेट चाहिए।';return}
  st.textContent='खोज रहे हैं…';box.replaceChildren();
  const p=new URLSearchParams({action:'query',format:'json',origin:'*',generator:'search',gsrsearch:'filetype:'+kind+' '+q,gsrnamespace:'6',gsrlimit:'10',prop:'videoinfo',viprop:'url|mime|derivatives|extmetadata',viurlwidth:'240'});
  try{
    const r=await fetch(API+'?'+p);if(!r.ok)throw new Error('HTTP '+r.status);
    const data=await r.json();if(mine!==run)return;
    const pages=Object.values(data.query?.pages||{}).sort((a,b)=>a.index-b.index);
    st.textContent=pages.length?'पहले देखें/सुनें, फिर जोड़ें।':'कुछ नहीं मिला। अंग्रेज़ी में आसान शब्द लिखें।';
    pages.forEach(pg=>{const info=pg.videoinfo?.[0];if(info)box.append(card(pg,info))});
  }catch(e){if(mine===run)st.textContent='खोज नहीं हो सकी: '+e.message}
}
function card(pg,info){
  const name=pg.title.replace(/^File:/,'').replace(/\.[^.]+$/,'');
  const m=info.extmetadata||{},credit=[plain(m.Artist?.value).slice(0,60),m.LicenseShortName?.value,'Wikimedia Commons'].filter(Boolean).join(' · ');
  const d=el('div',null,'lib-item');
  if(kind==='video'&&info.thumburl){const i=el('img');i.src=info.thumburl;i.alt='';i.loading='lazy';d.append(i)}
  const see=el('button',kind==='audio'?'▶ सुनें':'▶ देखें','secondary'),add=el('button','⬇ जोड़ें','primary');
  add.disabled=true;
  see.onclick=()=>{
    document.querySelectorAll('#libResults video').forEach(v=>v.remove());
    const v=el('video');v.controls=true;v.playsInline=true;v.src=pick(info).src;d.insertBefore(v,see);v.play().catch(()=>{});
    v.onplaying=()=>add.disabled=false;
  };
  add.onclick=async()=>{
    if(allVideos.some(v=>v.source===info.descriptionurl)){toast('यह पहले से जुड़ी है।');return}
    add.disabled=true;add.textContent='डाउनलोड…';
    try{
      const f=pick(info),r=await fetch(f.src);if(!r.ok)throw new Error('HTTP '+r.status);
      const blob=new Blob([await r.blob()],{type:f.type.split(';')[0]});
      await put({id:crypto.randomUUID(),name,category:g('uploadCategory').value,blob,credit,source:info.descriptionurl,added:Date.now(),fav:false});
      add.textContent='✅ जुड़ गई';await refresh();
    }catch(e){add.textContent='⬇ फिर कोशिश करें';add.disabled=false;toast('सेव नहीं हुई: '+e.message)}
  };
  d.append(el('b',name),el('small',credit),see,add);return d;
}
g('libGo').onclick=search;
g('libQuery').onkeydown=e=>{if(e.key==='Enter')search()};
g('libType').onchange=e=>{kind=e.target.value;if(g('libQuery').value.trim())search()};
[['🐘 जानवर','elephant'],['🐦 पक्षी','bird song'],['🪐 ग्रह','solar system animation'],['🦋 तितली','butterfly'],['🔤 हिन्दी','Hindi alphabet']].forEach(([label,q])=>{
  const b=el('button',label,'chip');b.type='button';b.onclick=()=>{g('libQuery').value=q;search()};g('libTopics').append(b)});
g('pasteBtn').onclick=async()=>{try{g('dlUrl').value=(await navigator.clipboard.readText()).trim();g('dlUrl').focus()}catch(e){toast('लिंक बॉक्स को देर तक दबाकर Paste करें।')}};
g('closePanel').addEventListener('click',()=>{run++;g('libResults').replaceChildren();g('libStatus').textContent=''});
})();
