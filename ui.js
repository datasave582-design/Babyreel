/* Full screen UI: आवाज़, side buttons, 5 सेकंड बाद auto-hide */
(()=>{
const slides=document.getElementById('slides');
let soundOn=true,volume=Number(localStorage.getItem('br-vol')??1),timer,swallow=false;
const apply=v=>{v.volume=volume;v.muted=!soundOn};
const icons=()=>{slides.querySelectorAll('.sound').forEach(b=>b.textContent=soundOn&&volume>0?'🔊':'🔇');slides.querySelectorAll('.vol').forEach(r=>r.value=volume)};
/* browser पहले touch से पहले आवाज़ रोक सकता है: तब muted चलाएँ, touch पर आवाज़ चालू */
window.playWithSound=v=>{apply(v);v.play().catch(()=>{v.muted=true;v.play().catch(()=>{})})};
const button=(label,text,fn)=>{const b=document.createElement('button');b.className='round';b.textContent=text;b.setAttribute('aria-label',label);b.onclick=fn;return b};
function fullScreen(){
  const d=document,r=d.documentElement;
  if(d.fullscreenElement)d.exitFullscreen();else if(r.requestFullscreen)r.requestFullscreen().catch(()=>{});else toast('पूरी screen के लिए app को Home screen पर जोड़ें।');
}
function enhance(slide){
  const actions=slide.querySelector('.video-actions'),vid=slide.querySelector('video');
  if(vid){
    apply(vid);
    vid.addEventListener('loadedmetadata',()=>{vid.style.objectFit=vid.videoWidth>vid.videoHeight?'contain':'cover'});
    actions.querySelector('.sound').onclick=()=>{soundOn=!(soundOn&&volume>0);if(soundOn&&!volume)volume=.5;apply(vid);icons()};
    const range=document.createElement('input');range.type='range';range.className='vol';range.min=0;range.max=1;range.step=.05;range.value=volume;range.setAttribute('aria-label','आवाज़ कम-ज़्यादा');
    range.oninput=()=>{volume=Number(range.value);soundOn=volume>0;localStorage.setItem('br-vol',volume);apply(vid);icons()};
    actions.append(range,button('बड़ा या पूरा दिखाएँ','⤢',()=>vid.style.objectFit=vid.style.objectFit==='cover'?'contain':'cover'));
  }
  actions.append(button('पूरी screen','⛶',fullScreen),button('अगली वीडियो','⏭',()=>{stopAll();(slide.nextElementSibling||slides.firstElementChild).scrollIntoView({behavior:'smooth'})}));
  icons();
}
new MutationObserver(list=>list.forEach(m=>m.addedNodes.forEach(n=>{if(n.classList?.contains('slide'))enhance(n)}))).observe(slides,{childList:true});

function wake(){
  document.body.classList.remove('idle');clearTimeout(timer);
  timer=setTimeout(()=>document.body.classList.add('idle'),5000);
}
/* छिपे buttons पर पहला touch सिर्फ उन्हें वापस लाता है */
document.addEventListener('pointerdown',e=>{
  swallow=document.body.classList.contains('idle')&&!!e.target.closest('#feed .slide');wake();
  if(soundOn)slides.querySelectorAll('video').forEach(v=>{if(!v.paused)v.muted=false});
},true);
document.addEventListener('click',e=>{if(swallow&&e.target.tagName==='VIDEO')e.stopPropagation();swallow=false},true);
['input','keydown'].forEach(t=>document.addEventListener(t,wake,true));
document.getElementById('wakeBtn').onclick=wake;
wake();
})();
