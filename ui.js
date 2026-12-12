/* Full screen UI: sound, side buttons, auto-hide after 5 seconds */
(()=>{
const slides=document.getElementById('slides');
let soundOn=true,volume=Number(localStorage.getItem('br-vol')??1),timer,swallow=false;
const apply=v=>{v.volume=volume;v.muted=!soundOn};
const icons=()=>{slides.querySelectorAll('.sound').forEach(b=>b.textContent=soundOn&&volume>0?'🔊':'🔇');slides.querySelectorAll('.vol').forEach(r=>r.value=volume)};
/* browsers may block sound before the first touch */
window.playWithSound=v=>{apply(v);v.play().catch(()=>{v.muted=true;v.play().catch(()=>{})})};
const button=(label,text,fn)=>{const b=document.createElement('button');b.className='round';b.textContent=text;b.setAttribute('aria-label',label);b.onclick=fn;return b};
function fullScreen(){
  const d=document,r=d.documentElement;
  if(d.fullscreenElement)d.exitFullscreen();else if(r.requestFullscreen)r.requestFullscreen().catch(()=>{});else toast('Add the app to your Home screen for full screen.');
}
function enhance(slide){
  const actions=slide.querySelector('.video-actions'),vid=slide.querySelector('video');
  if(vid){
    apply(vid);
    vid.addEventListener('loadedmetadata',()=>{vid.style.objectFit=vid.videoWidth>vid.videoHeight?'contain':'cover'});
    actions.querySelector('.sound').onclick=()=>{soundOn=!(soundOn&&volume>0);if(soundOn&&!volume)volume=.5;apply(vid);icons()};
    const range=document.createElement('input');range.type='range';range.className='vol';range.min=0;range.max=1;range.step=.05;range.value=volume;range.setAttribute('aria-label','Volume');
    range.oninput=()=>{volume=Number(range.value);soundOn=volume>0;localStorage.setItem('br-vol',volume);apply(vid);icons()};
    actions.append(range,button('Fill or fit','⤢',()=>vid.style.objectFit=vid.style.objectFit==='cover'?'contain':'cover'));
  }
  actions.append(button('Full screen','⛶',fullScreen),button('Next video','⏭',()=>{stopAll();(slide.nextElementSibling||slides.firstElementChild).scrollIntoView({behavior:'smooth'})}));
  icons();
}
new MutationObserver(list=>list.forEach(m=>m.addedNodes.forEach(n=>{if(n.classList?.contains('slide'))enhance(n)}))).observe(slides,{childList:true});

function wake(){
  document.body.classList.remove('idle');clearTimeout(timer);
  timer=setTimeout(()=>document.body.classList.add('idle'),5000);
}
/* first touch on hidden buttons only brings them back */
document.addEventListener('pointerdown',e=>{
  swallow=document.body.classList.contains('idle')&&!!e.target.closest('#feed .slide');wake();
  if(soundOn)slides.querySelectorAll('video').forEach(v=>{if(!v.paused)v.muted=false});
},true);
document.addEventListener('click',e=>{if(swallow&&e.target.tagName==='VIDEO')e.stopPropagation();swallow=false},true);
['input','keydown'].forEach(t=>document.addEventListener(t,wake,true));
document.getElementById('wakeBtn').onclick=wake;
wake();
})();
