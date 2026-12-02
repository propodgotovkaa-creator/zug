'use strict';
const $ = id => document.getElementById(id);
const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
const W=1000,H=562.5, clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
function imageAsset(file){const img=new Image();img.src='assets/'+file;return img;}
const meadow=imageAsset('meadow.jpg'), scenery=imageAsset('scenery.png'), sprite=imageAsset('train.png');
const names={red:'Красный',blue:'Синий',yellow:'Жёлтый',green:'Зелёный'};
const colors={red:'#ad322e',blue:'#245c94',yellow:'#a47212',green:'#477745'};
const hues={red:0,blue:208,yellow:45,green:100};
const whistle=new Audio('assets/whistle.mp3'), wheels=new Audio('assets/rolling.mp3');
whistle.volume=.44;wheels.volume=.42;wheels.loop=true;
let enabled=true, round=0, phase='menu', level, edges, switches,trains, automatic=false, previous=0, view={z:1,x:0,y:0};
let smoke=[], delayed=null, noticeUntil=0, finishTime=0;
function play(sound,restart=false){if(!enabled)return;if(restart)sound.currentTime=0;sound.play().catch(()=>{});}
function silence(){for(const s of [whistle,wheels]){s.pause();s.currentTime=0;}}
function notice(text){$('notice').textContent=text;$('notice').hidden=!text;noticeUntil=performance.now()+2700;}
function edgePoints(from,to){
  const [x,y]=level.nodes[from],[endX,endY]=level.nodes[to],points=[];
  let d=0;
  for(let i=0;i<=endX-x;i++){
    const t=i/(endX-x),py=y+(endY-y)*t*t*(3-2*t);
    if(i)d+=Math.hypot(1,py-points[i-1].y);
    points.push({x:x+i,y:py,a:Math.atan((endY-y)*6*t*(1-t)/(endX-x)),d});
  }
  return points;
}
function at(points,d){
  let lo=0,hi=points.length-1;
  while(lo<hi){const mid=(lo+hi)>>1;if(points[mid].d<d)lo=mid+1;else hi=mid;}
  const p=points[lo],q=points[Math.max(0,lo-1)],t=clamp((d-q.d)/(p.d-q.d||1),0,1);
  return {x:q.x+(p.x-q.x)*t,y:q.y+(p.y-q.y)*t,a:q.a+(p.a-q.a)*t};
}
function plan(train){
  let node=train.start,len=0,reason='',points=[],stops={};
  while(level.nodes[node].length>2){
    const next=level.nodes[node][2+(switches[node]?.value||0)],edge=edges[node+'-'+next];
    stops[node]=len;
    for(let i=points.length?1:0;i<edge.length;i++)points.push({...edge[i],d:len+edge[i].d});
    len+=edge.at(-1).d;node=next;
    if(node===level.tunnel&&train.color==='blue'){reason='Грузовой поезд слишком высок для тоннеля.';break;}
  }
  if(node===level.repair)reason='Мост закрыт на ремонт!';
  if(node===level.dead)reason='Впереди тупик!';
  if(!reason&&node!==train.dest)reason='Это не та станция!';
  const margin=node===level.tunnel?83:reason&&level.stations[node]?193:reason?77:47;
  return {points,stops,end:len-margin,reason,node};
}
function switchLocked(id){
  return phase!=='ready'||trains.some(t=>t.state==='moving'&&id in t.route.stops&&t.d<(t.route.stops[id]+t.tail+27));
}
function busy(){return trains.some(t=>t.state==='moving');}
function sync(){
  $('go').hidden=round>=3;$('go').disabled=phase!=='ready'||automatic||busy();
  $('reset').disabled=phase==='menu';
  for(const [id,s] of Object.entries(switches)){
    s.btn.disabled=switchLocked(id)||(round===1&&automatic);
    const exits=level.nodes[id].slice(2);
    s.btn.classList.toggle('up',level.nodes[exits[s.value]][1]<level.nodes[exits[1-s.value]][1]);
    s.btn.setAttribute('aria-pressed',String(Boolean(s.value)));
  }
  for(const t of trains)if(t.btn)t.btn.disabled=phase!=='ready'||t.state!=='parked';
}
function setup(index,menu=false){
  round=index;level=levels[index];phase=menu?'menu':'ready';automatic=false;delayed=null;finishTime=0;edges={};switches={};smoke=[];view={z:1,x:0,y:0};silence();notice('');
  $('overlay').hidden=!menu;$('overlay').classList.remove('final');$('switches').replaceChildren();$('departures').replaceChildren();
  $('name').textContent=level.name;$('progress').textContent=(index+1)+' / 5';$('task').textContent=level.task;
  canvas.setAttribute('aria-label',level.name+'. '+level.task);
  for(const [id,[x,y,...exits]] of Object.entries(level.nodes)){
    for(const next of exits)edges[id+'-'+next]=edgePoints(id,next);
    if(exits.length!==2)continue;
    const btn=document.createElement('button');btn.className='lever';btn.innerHTML='<i></i>';
    btn.setAttribute('aria-label','Перевести стрелку '+(Object.keys(switches).length+1));
    const s=switches[id]={value:0,blend:0,btn,x,y};
    btn.onclick=()=>{if(btn.disabled)return;s.value=1-s.value;notice('');sync();};
    $('switches').append(btn);
  }
  trains=level.trains.map(([color,start,dest])=>{
    const t={color,start,dest,state:'parked',d:round===0?198:143,tail:round===0?126:63,lastPuff:0};
    t.route=plan(t);
    if(index>=3){const btn=document.createElement('button');btn.className='dispatch';btn.textContent=names[color]+' ▶';btn.style.backgroundColor=colors[color];btn.style.backgroundImage='none';btn.onclick=()=>dispatch(t);t.btn=btn;$('departures').append(btn);}
    return t;
  });
  bake();sync();
}
function result(message=''){
  phase=message?'retry':'success';finishTime=performance.now();automatic=false;delayed=null;wheels.pause();
  const final=round===4&&!message;
  $('overlay').classList.toggle('final',final);$('tag').className=message?'':'win';$('tag').textContent=message?level.name:'★ ★ ★';
  $('title').textContent=message||(final?'Поздравляем! Ты настоящий железнодорожный диспетчер!':'Отлично!');
  $('copy').textContent=message?'Попробуй спланировать рейс ещё раз.':final?'Все три поезда у своих платформ.':'Все поезда прибыли на свои станции.';
  $('action').textContent=message?'Попробовать снова':final?'Играть снова':'Дальше';
  $('overlay').hidden=false;if(!message)play(whistle,true);sync();
}
function dispatch(t){
  if(phase!=='ready'||t.state!=='parked')return;
  const active=trains.filter(other=>other.state==='moving');
  if(active.length){
    const occupied=round!==3||active.some(o=>!('t' in o.route.stops)||o.d<o.route.stops.t+o.tail+30);
    if(occupied){notice('Путь занят! Подожди, пока первый поезд проедет.');return;}
  }
  if(round===4&&t.color==='yellow'&&trains.some(o=>o!==t&&o.state!=='arrived')){result('Жёлтый поезд должен прибыть последним!');return;}
  t.route=plan(t);t.begin=t.d;t.started=performance.now();t.duration=(t.route.end-t.d)*6+1500;t.state='moving';
  notice('');play(whistle,true);play(wheels);sync();
}
function arrive(t,now){
  t.state='arrived';
  if(t.route.reason){result(t.route.reason);return;}
  if(trains.every(o=>o.state==='arrived')){result();return;}
  if(!busy())wheels.pause();
  if(round===1)delayed=now+800;sync();
}
$('action').onclick=()=>setup(phase==='success'?(round+1)%5:round);
$('reset').onclick=()=>setup(round);
$('go').onclick=()=>{if($('go').disabled)return;automatic=round===1;dispatch(trains[0]);};
$('sound').onclick=()=>{enabled=!enabled;if(!enabled)silence();else if(busy())play(wheels);$('sound').textContent=enabled?'Звук вкл.':'Звук выкл.';$('sound').setAttribute('aria-pressed',String(enabled));};
const bed=document.createElement('canvas');bed.width=1600;bed.height=900;
const ground=bed.getContext('2d');
function rail(g,points,offset,color,width){
  g.beginPath();points.forEach((p,i)=>{const x=p.x-Math.sin(p.a)*offset,y=p.y+Math.cos(p.a)*offset;if(i)g.lineTo(x,y);else g.moveTo(x,y);});
  g.strokeStyle=color;g.lineWidth=width;g.stroke();
}
function object(g,part,x,y,w,h,hue=0){
  if(!scenery.naturalWidth)return;
  g.save();if(hue)g.filter='hue-rotate('+hue+'deg)';g.drawImage(scenery,(part%2)*310,Math.floor(part/2)*310,310,310,x,y,w,h);g.restore();
}
function bake(){
  ground.setTransform(1.6,0,0,1.6,0,0);ground.fillStyle='#99ac54';ground.fillRect(0,0,W,H);
  if(meadow.naturalWidth)ground.drawImage(meadow,0,0,W,H);
  for(const id of [level.bridge,level.repair].filter(Boolean)){const [x,y]=level.nodes[id];object(ground,1,x-55,y-56,110,106);}
  for(const track of Object.values(edges))rail(ground,track,0,'#988668',16);
  for(const track of Object.values(edges)){
    for(let d=0;d<track.at(-1).d;d+=7.8){
      const p=at(track,d);ground.save();ground.translate(p.x,p.y);ground.rotate(p.a);
      ground.fillStyle='#59412d';ground.fillRect(-2,-7.6,4,15.2);ground.fillStyle='#b89369';ground.fillRect(-2,-7.6,1.4,15.2);ground.restore();
    }
  }
  for(const track of Object.values(edges))for(const off of [-5,5]){rail(ground,track,off,'#514c42',2.7);rail(ground,track,off-.45,'#e5e0d2',1.2);}
  for(const [id,color] of Object.entries(level.stations)){
    const [x,y]=level.nodes[id];object(ground,0,x-162,y-111,159,120,hues[color]);
    ground.fillStyle=colors[color];ground.fillRect(x-87,y-42,18,12);ground.strokeStyle='#f7e8bf';ground.strokeRect(x-87,y-42,18,12);
  }
  if(level.repair){const [x,y]=level.nodes[level.repair];object(ground,3,x-23,y-66,77,77);}
  if(level.dead){const [x,y]=level.nodes[level.dead];ground.fillStyle='#985530';ground.fillRect(x-5,y-11,5,21);ground.fillStyle='#ffe7af';ground.fillRect(x-6,y-4,7,6);}
}
meadow.onload=()=>{if(level)bake();};scenery.onload=()=>{if(level)bake();};
function signal(x,y,red){
  ctx.fillStyle='#494b41';ctx.fillRect(x-1.6,y,3.2,13);ctx.fillStyle='#282d28';ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=red?'#ff6960':'#a9fa70';ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fill();
}
function vehicle(t,p,engine){
  if(!sprite.naturalWidth)return;
  ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.a);ctx.filter='hue-rotate('+hues[t.color]+'deg)';
  if(engine){
    ctx.drawImage(sprite,57,37,513,258,-32,-26,64,33);
    if(t.state==='moving'){
      ctx.strokeStyle='#cdab7c';ctx.lineWidth=1.3;ctx.beginPath();
      const angle=t.d/3.6;ctx.moveTo(-14+2*Math.cos(angle),2+2*Math.sin(angle));ctx.lineTo(12+2*Math.cos(angle),2+2*Math.sin(angle));ctx.stroke();
    }
  }else{
    ctx.drawImage(sprite,18,333,590,265,-31,-22,62,28);
    if(t.color==='blue'){ctx.fillStyle='#5a5144';ctx.fillRect(-25,-18,50,12);for(let i=0;i<5;i++){ctx.fillStyle=i%2?'#776543':'#8c7958';ctx.fillRect(-24+i*10,-17,8,10);}}
    if(t.color==='yellow'&&round===4){ctx.filter='none';ctx.fillStyle='#fff0bc';ctx.fillRect(-7,-13,14,9);ctx.strokeStyle='#765632';ctx.beginPath();ctx.moveTo(-7,-13);ctx.lineTo(0,-8);ctx.lineTo(7,-13);ctx.stroke();}
  }
  ctx.restore();
}
function puff(train,now){
  const p=at(train.route.points,train.d),x=p.x+19*Math.cos(p.a)+22*Math.sin(p.a),y=p.y+19*Math.sin(p.a)-22*Math.cos(p.a);
  for(let i=0;i<3;i++)smoke.push({x:x+Math.random()*3,y,age:0,life:950+Math.random()*550,wind:12+Math.random()*10,swirl:Math.random()*6,size:4+Math.random()*3});
  train.lastPuff=now;
}
function drawSmoke(dt){
  smoke=smoke.filter(s=>s.age<s.life);
  for(const s of smoke){
    s.age+=dt;const t=Math.min(1,s.age/s.life),x=s.x-s.wind*t+Math.sin(5*t+s.swirl)*5*t,y=s.y-45*t;
    const radius=s.size+15*t,opacity=.38*Math.pow(1-t,1.3),shade=Math.round(167+80*t);
    const g=ctx.createRadialGradient(x,y,0,x,y,radius);
    g.addColorStop(0,'rgba('+shade+','+shade+','+(shade-5)+','+opacity+')');g.addColorStop(.6,'rgba(236,235,223,'+opacity*.6+')');g.addColorStop(1,'rgba(241,240,231,0)');
    ctx.fillStyle=g;ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
  }
}
function follow(dt){
  const t=trains.find(t=>t.state==='moving'),moving=phase==='ready'&&t;
  const zoom=moving?(round>=3?1.24:1.48):1,rate=1-Math.exp(-dt/520);
  view.z+=(zoom-view.z)*rate;
  const p=moving?at(t.route.points,t.d):{x:500,y:H/2};
  view.x+=(clamp(p.x-W*.45/view.z,0,W-W/view.z)-view.x)*rate;
  view.y+=(clamp(p.y-H*.52/view.z,0,H-H/view.z)-view.y)*rate;
  view.x=clamp(view.x,0,W-W/view.z);view.y=clamp(view.y,0,H-H/view.z);
}
function place(btn,x,y,keepVisible=false){
  let px=(x-view.x)*view.z/W*100,py=(y-view.y)*view.z/H*100;
  if(keepVisible){px=clamp(px,11,89);py=clamp(py,7,93);}
  btn.style.left=px+'%';btn.style.top=py+'%';
}
function frame(now){
  const dt=clamp(now-previous,0,70);previous=now;
  if(phase==='ready'){
    if(delayed&&now>=delayed){delayed=null;dispatch(trains[1]);}
    for(const t of trains){
      if(t.state!=='moving')continue;
      const u=clamp((now-t.started)/t.duration,0,1);
      t.d=t.begin+(t.route.end-t.begin)*u*u*(3-2*u);
      if(now-t.lastPuff>145+120*Math.abs(2*u-1))puff(t,now);
      if(u===1){arrive(t,now);if(phase!=='ready')break;}
    }
  }
  if(!$('notice').hidden&&now>noticeUntil)notice('');
  follow(dt);
  ctx.setTransform(canvas.width/W*view.z,0,0,canvas.height/H*view.z,-view.x*canvas.width/W*view.z,-view.y*canvas.height/H*view.z);
  ctx.drawImage(bed,0,0,W,H);
  for(const [id,s] of Object.entries(switches)){
    s.blend+=(s.value-s.blend)*(1-Math.exp(-dt/80));
    const [x,y,f,g]=level.nodes[id],a=edges[id+'-'+f],b=edges[id+'-'+g];
    const pts=a.slice(0,Math.min(46,b.length)).map((p,i)=>({x:p.x,y:p.y+(b[i].y-p.y)*s.blend,a:p.a+(b[i].a-p.a)*s.blend}));
    for(const off of [-4.3,4.3]){rail(ctx,pts,off,'#5b4834',3.2);rail(ctx,pts,off,'#f3daa1',1.5);}
    signal(x-15,y-15,switchLocked(id));place(s.btn,x,y+35);
  }
  if(level.repair){const [x,y]=level.nodes[level.repair];signal(x-35,y-12,true);}
  for(const t of trains){
    if(t.btn){const p=at(t.route.points,143);place(t.btn,p.x,p.y+39,true);}
    for(let back=t.tail;back>=0;back-=63)vehicle(t,at(t.route.points,t.d-back),back===0);
  }
  if(level.tunnel){const [x,y]=level.nodes[level.tunnel];object(ctx,2,x-50,y-63,100,78);}
  drawSmoke(dt);
  if(phase==='success'&&round===4){const elapsed=now-finishTime;for(let i=0;i<60;i++){
    const y=((elapsed*.055+i*73)%H);ctx.fillStyle=['#fdd665','#f18567','#99c9eb'][i%3];ctx.fillRect((i*83+12*Math.sin(y*.04+i))%W,y,4,7);
  }}
  if(busy()&&phase==='ready')sync();requestAnimationFrame(frame);
}
setup(0,true);requestAnimationFrame(frame);
