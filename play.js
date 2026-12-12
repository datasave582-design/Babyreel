(()=>{
const g=id=>document.getElementById(id);
let stars=Number(localStorage.getItem('br-stars')||0),answer=0,busy=false;
const rnd=n=>Math.floor(Math.random()*n);
function question(){
  busy=false;answer=1+rnd(9);const e=['🍎','🐥','🎈','🐠','🌼'][rnd(5)];
  g('qItems').textContent=e.repeat(answer);g('qMsg').textContent='';g('stars').textContent=stars;
  const set=new Set([answer]);while(set.size<3)set.add(1+rnd(9));
  g('qOpts').replaceChildren(...[...set].sort().map(n=>{const b=document.createElement('button');b.className='primary';b.textContent=n;
    b.onclick=()=>{if(busy)return;if(n!==answer){g('qMsg').textContent='Count again 🙂';return}
      busy=true;localStorage.setItem('br-stars',++stars);g('stars').textContent=stars;g('qMsg').textContent='Great job! 🎉';setTimeout(question,1200)};return b}));
}
const pad=g('pad'),x=pad.getContext('2d');let color='#e11d48',last=null;
const pos=e=>{const r=pad.getBoundingClientRect();return [(e.clientX-r.left)*pad.width/r.width,(e.clientY-r.top)*pad.height/r.height]};
pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);last=pos(e)};
pad.onpointermove=e=>{if(!last)return;const p=pos(e);x.strokeStyle=color;x.lineWidth=18;x.lineCap='round';x.beginPath();x.moveTo(...last);x.lineTo(...p);x.stroke();last=p};
pad.onpointerup=pad.onpointercancel=()=>last=null;
['#e11d48','#f59e0b','#16a34a','#2563eb','#9333ea','#111827',null].forEach(c=>{const b=document.createElement('button');b.className='dot';
  if(c){b.style.background=c;b.setAttribute('aria-label','Color');b.onclick=()=>color=c}else{b.textContent='🗑';b.setAttribute('aria-label','Clear');b.onclick=()=>x.clearRect(0,0,pad.width,pad.height)}
  g('colors').append(b)});
const tab=d=>{g('draw').classList.toggle('hidden',!d);g('quiz').classList.toggle('hidden',d);g('tabDraw').classList.toggle('on',d);g('tabQuiz').classList.toggle('on',!d)};
g('tabDraw').onclick=()=>tab(true);g('tabQuiz').onclick=()=>tab(false);
g('playBtn').onclick=()=>{stopAll();g('play').classList.remove('hidden');question()};
g('playClose').onclick=()=>g('play').classList.add('hidden');
})();
