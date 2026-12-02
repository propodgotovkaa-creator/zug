'use strict';
const $ = id => document.getElementById(id);
const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
const sprite = new Image();
sprite.src = 'assets/train.png';
const W = 1000, H = 562.5, start = 246, fork = 365;
let phase = 'menu', up = false, blend = 0, distance = start, started = 0;
let enabled = true, audio, lastBeat = 0, previous = performance.now();
const smoke = [];
// Both vehicles sample the same path by distance, including through each bend.
function makeRoute(endY) {
  const points = [];
  let length = 0;
  for (let x = 0; x <= 981; x++) {
    const t = Math.max(0, Math.min(1, (x-fork)/365));
    const y = 263 + (endY-263)*t*t*(3-2*t);
    const slope = (endY-263)*6*t*(1-t)/365;
    if (x) length += Math.hypot(1, y-points[x-1].y);
    points.push({x,y,a:Math.atan(slope),d:length});
  }
  return points;
}
const routes = [makeRoute(449),makeRoute(184)];
function at(route,d) {
  let lo=0, hi=route.length-1;
  while(lo<hi){const m=(lo+hi)>>1;if(route[m].d<d)lo=m+1;else hi=m;}
  const p=route[lo], q=route[Math.max(0,lo-1)];
  const t=Math.max(0,Math.min(1,(d-q.d)/(p.d-q.d||1)));
  return {x:q.x+(p.x-q.x)*t,y:q.y+(p.y-q.y)*t,a:q.a+(p.a-q.a)*t};
}
function stroke(context,pts,offset,color,width) {
  context.beginPath();
  pts.forEach((p,i)=>{const x=p.x-Math.sin(p.a)*offset,y=p.y+Math.cos(p.a)*offset;
    if(i)context.lineTo(x,y);else context.moveTo(x,y);});
  context.strokeStyle=color;context.lineWidth=width;context.stroke();
}
const bed=document.createElement('canvas');bed.width=1600;bed.height=900;
const ground=bed.getContext('2d');ground.scale(1.6,1.6);
const tracks=[routes[0],routes[1].slice(fork)];
for(const track of tracks)stroke(ground,track,0,'#88785b',17);
for(const track of tracks){
  for(let d=track[0].d;d<track.at(-1).d;d+=8){
    const p=at(track,d);ground.save();ground.translate(p.x,p.y);ground.rotate(p.a);
    ground.fillStyle='#51412e';ground.fillRect(-2,-7.7,4.5,15.4);
    ground.fillStyle='#b38a5f';ground.fillRect(-2,-7.7,1.4,15.4);ground.restore();
  }
}
for(const track of tracks)for(const o of [-5,5]){
  stroke(ground,track,o,'#4c463f',2.6);stroke(ground,track,o-.5,'#e2dcce',1.15);
}
function tone(freq,seconds,type='sine',volume=.04){
  if(!enabled||!audio)return;
  const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
  osc.type=type;osc.frequency.value=freq;gain.gain.setValueAtTime(.001,now);
  gain.gain.exponentialRampToValueAtTime(volume,now+.018);
  gain.gain.exponentialRampToValueAtTime(.001,now+seconds);
  osc.connect(gain);gain.connect(audio.destination);osc.start(now);osc.stop(now+seconds);
}
function unlock(){try{audio ||= new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{});}catch{}}
function notice(msg){$('notice').textContent=msg;$('notice').hidden=!msg;}
function controls(){
  $('go').disabled=phase!=='ready';$('lever').disabled=phase!=='ready';
  $('reset').disabled=phase==='menu';$('hint').disabled=phase!=='ready';
  $('lever').classList.toggle('up',up);
  $('lever').setAttribute('aria-label','Перевести стрелку на '+(up?'нижний':'верхний')+' путь');
}
function reset(){phase='ready';distance=start;up=false;blend=0;smoke.length=0;
  $('overlay').hidden=true;notice('');controls();}
$('lever').onclick=()=>{if(phase!=='ready')return;up=!up;notice('');tone(220,.07);controls();};
$('go').onclick=()=>{if(phase!=='ready')return;unlock();phase='moving';started=performance.now();lastBeat=started;notice('');tone(540,.28);controls();};
$('hint').onclick=()=>notice('Найди красную крышу. Проследи рельсы до развилки и нажми на рычаг.');
$('reset').onclick=reset;
$('action').onclick=()=>{unlock();reset();};
$('sound').onclick=()=>{enabled=!enabled;unlock();$('sound').textContent=enabled?'Звук вкл.':'Звук выкл.';$('sound').setAttribute('aria-pressed',String(enabled));$('sound').setAttribute('aria-label',enabled?'Выключить звук':'Включить звук');};
function finish(){
  phase=up?'success':'retry';controls();
  $('tag').className=up?'win':'';$('tag').textContent=up?'★ ★ ★':'Первый рейс';
  $('title').textContent=up?'Отлично!':'Это не та станция!';
  $('copy').textContent=up?'Красный поезд у красной платформы. Первый рейс завершён!':'Попробуй ещё раз. К какой платформе ведёт другая ветка?';
  $('action').textContent=up?'Сыграть ещё раз':'Попробовать снова';
  $('overlay').hidden=false;if(up){tone(620,.45);tone(930,.42,'sine',.018);}
}
function vehicle(p,engine){
  if(!sprite.complete||!sprite.naturalWidth)return;
  ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.a);
  if(engine)ctx.drawImage(sprite,57,37,513,258,-33,-26,66,33);
  else ctx.drawImage(sprite,18,333,590,265,-31,-22,62,28);
  ctx.restore();
}
function frame(now){
  const dt=Math.min(60,now-previous);previous=now;
  const route=routes[Number(up)], target=route[up?924:695].d;
  if(phase==='moving'){
    const t=Math.min(1,(now-started)/6200);
    distance=start+(target-start)*t*t*(3-2*t);
    if(now-lastBeat>240){lastBeat=now;const p=at(route,distance+20);
      smoke.push({x:p.x,y:p.y-22,age:0});tone(85,.05,'triangle',.035);}
    if(t===1)finish();
  }
  blend += (Number(up)-blend)*(1-Math.exp(-dt/68));
  ctx.setTransform(1.6,0,0,1.6,0,0);ctx.clearRect(0,0,W,H);ctx.drawImage(bed,0,0,W,H);
  const blades=routes[0].slice(fork,fork+54).map((p,i)=>{const q=routes[1][fork+i];return {x:p.x,y:p.y+(q.y-p.y)*blend,a:p.a+(q.a-p.a)*blend};});
  for(const o of [-4,4]){stroke(ctx,blades,o,'#513e2f',3.4);stroke(ctx,blades,o,'#f1d58e',1.7);}
  ctx.fillStyle='#3b4238';ctx.fillRect(339,266,3,16);ctx.fillStyle='#202920';ctx.beginPath();ctx.arc(340,266,5.7,0,7);ctx.fill();
  ctx.fillStyle=phase==='ready'||(phase==='moving'&&distance<fork)?'#95f581':'#ff594a';ctx.beginPath();ctx.arc(340,266,3.4,0,7);ctx.fill();
  vehicle(at(route,distance-128),false);vehicle(at(route,distance-65),false);vehicle(at(route,distance),true);
  for(let i=smoke.length-1;i>=0;i--){const s=smoke[i];s.age+=dt;if(s.age>880){smoke.splice(i,1);continue;}
    ctx.fillStyle='rgba(255,249,227,'+(.58*(1-s.age/880))+')';ctx.beginPath();ctx.arc(s.x-s.age*.016,s.y-s.age*.028,3+s.age*.008,0,7);ctx.fill();}
  requestAnimationFrame(frame);
}
controls();requestAnimationFrame(frame);
