/* Standalone, dependency-free. No image filters, no crop, no network services. */
(() => {
'use strict';
const config=window.PHOTO_CONFIG||{}, canvas=document.querySelector('#scene'),ctx=canvas.getContext('2d',{alpha:false});
const TAU=Math.PI*2,clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*x*(x*(x*6-15)+10)},lerp=(a,b,t)=>a+(b-a)*t;
let W=innerWidth,H=innerHeight,dpr=1,time=0,last=0,phase='wide',phaseStart=0,cycle=0,hero=null,next=null,flight=null,returnFrom=null,pan=0,ready=false;
const events=[],slots=[],cache=new Map(),bad=new Set();
const urls=[...new Set(config.photos||[])];
const collection=urls.filter(id=>typeof id==='string' && id.trim());
let holidayOnly=false, standaloneLogo=null;
const holiday={id:'holiday',kind:'holiday',ratio:1.5};
const logo=config.logo?{id:config.logo,kind:'photo'}:null;
function shuffled(a){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const fullImageKeys=[];
function load(item,full=false){if(item.kind==='holiday')return Promise.resolve(item);const url=full?item.id:(config.thumbnails?.[item.id]||item.id);const key=url;if(cache.has(key))return cache.get(key);const p=new Promise(resolve=>{const img=new Image();img.onload=()=>{item.img=img;item.ratio=img.naturalWidth/img.naturalHeight;if(document.createElement){
 const thumbnail=document.createElement('canvas');
 const scale=Math.min(1,320/Math.max(img.naturalWidth,img.naturalHeight));
 thumbnail.width=Math.max(1,Math.round(img.naturalWidth*scale));
 thumbnail.height=Math.max(1,Math.round(img.naturalHeight*scale));
 thumbnail.getContext('2d').drawImage(img,0,0,thumbnail.width,thumbnail.height);
 item.thumb=thumbnail;
 }resolve(item)};img.onerror=()=>{bad.add(item.id);console.warn('Пропущен недоступный файл:',item.id);resolve(null)};img.src=url;});cache.set(key,p);
if(full){fullImageKeys.push(key);while(fullImageKeys.length>6)cache.delete(fullImageKeys.shift());}
return p}
let sceneQueue=[], lastPhoto=null, cardCursor=0;
function buildRound(order){
 const queue=[];
 const first=config.firstCard&&!bad.has(config.firstCard)?{id:config.firstCard,kind:'card'}:null;
 const cards=(config.cards||[]).filter(id=>!bad.has(id));
 const interval=Math.max(1,Number(config.cardEvery)||20);
 let sinceCard=0,firstPlaced=false;
 order.forEach((id,index)=>{
   queue.push({id,kind:'photo'});
   sinceCard++;
   if(first&&index===Math.min(1,order.length-1)){
     queue.push(first);firstPlaced=true;sinceCard=0;
   }else if((firstPlaced||!first)&&sinceCard>=interval&&cards.length){
     queue.push({id:cards[cardCursor++%cards.length],kind:'card'});sinceCard=0;
   }
 });
 if(logo&&!bad.has(logo.id))queue.push(logo);
 return queue;
}
async function nextValid(){
 if(!sceneQueue.length){
   const order=shuffled(collection.filter(id=>!bad.has(id)));
   if(!order.length)return null;
   if(order.length>1&&order[0]===lastPhoto)[order[0],order[1]]=[order[1],order[0]];
   lastPhoto=order[order.length-1];
   sceneQueue=buildRound(order);
 }
 while(sceneQueue.length){
   const item=await load(sceneQueue.shift(),true);
   if(item)return item;
 }
 return nextValid();
}
function resize(){W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
addEventListener('resize',resize);resize();
function pose(s){const drift=Math.sin(time*.28+s.seed)*.09+Math.sin(time*.12+s.seed*.7)*.11;const angle=s.angle+time*.095+drift;const z=Math.cos(angle);const depth=(z+1)/2;const perspective=.52+.78*depth;
// Constant-radius helix; y also contains perspective of its pitched circular orbit.
const x=W/2+Math.sin(angle)*W*.51+W*.026*Math.sin(time*.38+s.seed);
const band=H*1.32;const y=((s.level*band-time*H*.04)%band+band)%band-H*.16-Math.cos(angle)*H*.10;
const width=Math.min(W*(W<H?.32:.23),H*.34)*s.size*perspective;
return{x:x-pan*(.2+depth)*W,y:y+H*.038*Math.sin(time*.31+s.seed),w:width,h:width/(s.item.ratio||1.5),angle:Math.sin(angle)*.055,depth};}
function fit(item){const r=item.kind==='group'?(W<H?.68:2.15):(item.ratio||1.5);let w=Math.min(W*.88,H*.83*r);return{x:W/2,y:H/2,w,h:w/r,angle:0,depth:3}}
function mix(a,b,t){const p={};for(const k of ['x','y','w','h','angle','depth'])p[k]=lerp(a[k],b[k],t);return p}
function postcard(p,lights){ctx.fillStyle='#092f40';ctx.fillRect(-p.w/2,-p.h/2,p.w,p.h);const g=ctx.createRadialGradient(0,0,0,0,0,p.w*.65);g.addColorStop(0,'#1a5360');g.addColorStop(1,'#062032');ctx.fillStyle=g;ctx.fillRect(-p.w/2,-p.h/2,p.w,p.h);ctx.strokeStyle='#d6ba7855';ctx.lineWidth=1;ctx.strokeRect(-p.w*.46,-p.h*.44,p.w*.92,p.h*.88);
ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#f7e5bd';ctx.font=`${p.w*.065}px Georgia,serif`;ctx.fillText('С Новым',0,-p.h*.19);ctx.font=`${p.w*.18}px Georgia,serif`;ctx.fillText('2027',0,p.h*.03);ctx.font=`${p.w*.065}px Georgia,serif`;ctx.fillText('годом!',0,p.h*.26);
for(let i=0;i<44;i++){const a=i/44*TAU;const x=Math.cos(a)*p.w*.48,y=Math.sin(a)*p.h*.46;ctx.fillStyle=i<lights*44?'#ffe4a1':'#8e865950';ctx.shadowColor='#ffc66a';ctx.shadowBlur=0;ctx.beginPath();ctx.arc(x,y,Math.max(1,p.w*.003),0,TAU);ctx.fill()}ctx.shadowBlur=0;}
// A narrow polished bevel surrounds the print; the wider bottom rail catches the light.
function metalFrame(p) {
  const edge=Math.max(.65,Math.min(p.w,p.h)*.021);
  const left=-p.w/2-edge, top=-p.h/2-edge;
  const width=p.w+2*edge, height=p.h+edge*4.4;
  const finish=ctx.createLinearGradient(left,top,left+width,top+height*.35);
  for(const [offset,color] of [[0,'#59626e'],[.18,'#d6dce2'],[.35,'#808895'],[.58,'#eef0f2'],[.81,'#929aa4'],[1,'#515966']])finish.addColorStop(offset,color);
  ctx.fillStyle=finish;
  ctx.fillRect(left,top,width,edge);ctx.fillRect(left,top+edge,edge,p.h);
  ctx.fillRect(p.w/2,top+edge,edge,p.h);ctx.fillRect(left,p.h/2,width,edge*3.4);
  ctx.strokeStyle='#f5f7fa9a';ctx.lineWidth=Math.max(.5,edge*.14);ctx.strokeRect(left,top,width,height);
  ctx.strokeStyle='#26303bd9';ctx.strokeRect(-p.w/2,-p.h/2,p.w,p.h);
  if(p.glint>0 && p.glint<1){
    const x=left+width*p.glint, y=top;
    const reach=Math.min(90,width*.16), strength=Math.sin(Math.PI*p.glint);
    const shine=ctx.createRadialGradient(x,y,0,x,y,reach);
    shine.addColorStop(0,'#ffffff');shine.addColorStop(.12,'#cee0ffdf');shine.addColorStop(1,'#9abaff00');
    ctx.save();ctx.globalAlpha=strength;ctx.translate(x,y);ctx.scale(1,.07);
    const ray=ctx.createRadialGradient(0,0,0,0,0,reach);
    ray.addColorStop(0,'#fff');ray.addColorStop(.18,'#dbe8ffed');ray.addColorStop(1,'#89a9ff00');
    ctx.fillStyle=ray;ctx.fillRect(-reach,-reach,reach*2,reach*2);ctx.restore();
  }
}
function draw(item,p,lights=0){
  if(!item)return;
  ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle);
  if(p.tilt)ctx.transform(Math.cos(p.tilt),.09*Math.sin(p.tilt),0,1,0,0);
  if(item.kind==='holiday')postcard(p,lights);
  else if(item.img){
    ctx.drawImage(p.depth<=1 && item.thumb ? item.thumb : item.img,-p.w/2,-p.h/2,p.w,p.h);
    if(item.id!==config.logo&&item.kind!=='card'){
      if(p.w>70)metalFrame(p);
      else{ctx.strokeStyle='#bdc5d1a0';ctx.lineWidth=.8;ctx.strokeRect(-p.w/2,-p.h/2,p.w,p.h);}
    }
  }
  ctx.restore();
}
function setPhase(name){phase=name;phaseStart=time;events.push({phase:name,time,cycle,id:hero?.item.id});if(events.length>160)events.shift()}
let sequence=[];
async function prepare(){
 const length=[2,3,1,3,2,1][cycle%6];
 const items=[];
 for(let i=0;i<length;i++){
   const item=await nextValid();
   if(!item)break;
   items.push(item);
   if(item.id===config.logo)break;
 }
 if(!items.length)return;
 sequence=items.map(item=>({item,slot:ensureSlot(item)}));
 hero=sequence.shift();next=sequence.shift()||null;
 phaseStart=time;ready=true;
}
function update(){const elapsed=time-phaseStart;if(phase==='wide'&&elapsed>=4.4&&ready){flight=pose(hero.slot);setPhase('fly')}
else if(phase==='fly'&&elapsed>=1.35){setPhase('hold1')}
else if(phase==='hold1'&&elapsed>=4.6){if(next)setPhase('transition');else{returnFrom=fit(hero.item);setPhase('return')}}
else if(phase==='transition'&&elapsed>=2.6){hero=next;next=sequence.shift()||null;pan=0;setPhase('hold1')}
else if(phase==='hold2'&&elapsed>=4.6){returnFrom=fit(hero.item);setPhase('return')}
else if(phase==='return'&&elapsed>=2.4){cycle++;ready=false;hero=null;next=null;pan=0;setPhase('wide');prepare()}}
function backdrop(){const g=ctx.createRadialGradient(W*.5,H*.45,0,W*.5,H*.45,W*.85);g.addColorStop(0,'#092d46');g.addColorStop(.6,'#041c32');g.addColorStop(1,'#020e20');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
// Very restrained ambient dust, always behind prints.
for(let i=0;i<18;i++){const x=((i*137.51)%1)*W;const y=(i*.618033+time*.002)%1*H;ctx.fillStyle=`rgba(194,219,233,${.04+.04*Math.sin(i+time*.3)})`;ctx.fillRect(x,y,1,1)}
const t=time%91;if(t>60&&t<66){ctx.save();ctx.globalAlpha=Math.sin((t-60)/6*Math.PI)*.48;ctx.translate(W*.83,H*.22);ctx.strokeStyle='#c9bd7c';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,-14);ctx.lineTo(-8,8);ctx.lineTo(8,8);ctx.closePath();ctx.stroke();ctx.restore()}}
function ornament(index,x,y,size,tilt){
 ctx.save();ctx.translate(x,y);ctx.rotate(tilt);ctx.scale(size,size);
 if(index%2===0){
   ctx.fillStyle='#c59262';ctx.fillRect(-.11,.38,.22,.28);
   for(let tier=0;tier<3;tier++){
     const base=.45-tier*.28,half=.56-tier*.12;
     ctx.fillStyle=['#368976','#53a88a','#84cba6'][tier];
     ctx.beginPath();ctx.moveTo(0,base-.67);ctx.lineTo(half,base);
     ctx.quadraticCurveTo(0,base+.15,-half,base);ctx.closePath();ctx.fill();
   }
   for(const [px,py] of [[0,-.8],[-.17,.05],[.18,.27]]){
     ctx.fillStyle='#ffd58a';ctx.beginPath();ctx.arc(px,py,.066,0,TAU);ctx.fill();
   }
 }else{
   ctx.fillStyle='#edc074';ctx.beginPath();
   for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=i%2?.25:.55;
     if(i)ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);else ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r)}
   ctx.closePath();ctx.fill();
 }
 ctx.restore();
}
function render(){update();const e=time-phaseStart;pan=phase==='transition'?Math.sin(clamp(e/2.6)*Math.PI)*(.21+.10*Math.sin(e*3.4))*(cycle%2?1:-1):0;backdrop();const poses=slots.map(s=>({s,p:pose(s)})).sort((a,b)=>a.p.depth-b.p.depth);
for(const {s,p} of poses){if(hero?.slot===s&&phase!=='wide')continue;if(next?.slot===s&&phase==='transition')continue;if(p.y+p.h/2<0||p.y-p.h/2>H||p.x+p.w/2<0||p.x-p.w/2>W)continue;draw(s.item,p)}
if(phase==='wide'&&slots.length){
 const t=e/4.4;
 for(let i=0;i<3;i++){
   const v=(t*.74+i*.34)%1;
   ornament(0,W*(.12+v*.77),H*(.23+i*.24-.08*Math.sin(v*Math.PI)),Math.min(W,H)*(.024+.017*v),Math.sin(time+i)*.18);
 }
}
if(holidayOnly){
 const item=standaloneLogo && time%16>10 ? standaloneLogo : holiday;
 const p=fit(item);p.w*=.72;p.h*=.72;p.y+=Math.sin(time*.4)*4;
 draw(item,p,1);return;
}
if(!hero||phase==='wide')return;
const f=fit(hero.item);if(phase==='fly'){const t=smooth(e/1.35);const arc=mix(flight,f,t);arc.x+=W*.10*Math.sin(t*Math.PI);arc.angle+=.17*Math.sin(t*Math.PI);draw(hero.item,arc,t)}
else if(phase==='hold1'||phase==='hold2'){f.angle=Math.sin(e*.55)*.003;draw(hero.item,f,1)}
else if(phase==='return'){draw(hero.item,mix(returnFrom,pose(hero.slot),smooth(e/2.4)),1)}
else if(phase==='transition'){
  const u=clamp(e/2.6), direction=cycle%2?-1:1, variant=cycle%3;
  const lift=smooth((u-.045)/.36), landing=smooth((u-.37)/.53);
  const a={...f}, b=fit(next.item);
  // The outgoing print lifts out through the top. The next frame rises past the lens and settles.
  a.y-=H*1.45*lift; a.x+=direction*W*.24*lift;
  a.angle+=direction*.18*lift;a.tilt=lift*.37;a.glint=clamp(u/.29);
  if(variant===1){a.x=f.x-direction*W*1.6*lift;a.y=f.y-H*.12*lift;a.angle=-direction*.32*lift;}
  if(variant===2){a.x=f.x+direction*W*.9*lift;a.y=f.y+H*1.2*lift;a.angle=direction*.5*lift;}

  const vertical=variant!==2;
  b.y+=H*(vertical?1.27:.22)*(1-landing);
  b.x-=direction*W*(vertical?.18:1.4)*(1-landing);
  const zoom=1+.42*(1-landing);b.w*=zoom;b.h*=zoom;
  b.angle=-direction*.17*(1-landing);b.tilt=.39*(1-landing);
  b.glint=clamp((u-.55)/.38);
  draw(hero.item,a,1);
  const bridge=smooth((u-.11)/.49);
  if(bridge>0&&bridge<1){
    const size=Math.min(W,H)*(.10+.14*Math.sin(Math.PI*bridge));
    ornament(0,W*(.5+direction*(bridge-.5)*1.5),H*(.79-.62*bridge),
      size,direction*(.44-.72*bridge));
  }
  if(u>.36)draw(next.item,b,landing);

}}
function frame(now){if(last&&!document.hidden)time+=Math.min((now-last)/1000,.25);last=now;render();requestAnimationFrame(frame)}
document.addEventListener('visibilitychange',()=>{last=0;if(audioContext){document.hidden?audioContext.suspend():soundOn&&audioContext.resume()}});
// Decode the supplied PCM loop once. AudioBufferSourceNode loops sample-accurately.
let audioContext,source,gain,soundOn=false;const button=document.querySelector('#sound');button.addEventListener('click',async()=>{button.disabled=true;try{if(!audioContext){audioContext=new (window.AudioContext||window.webkitAudioContext)();const res=await fetch(config.audio||'assets/audio/winter-bells.wav');if(!res.ok)throw Error('audio');const buffer=await audioContext.decodeAudioData(await res.arrayBuffer());gain=audioContext.createGain();gain.gain.value=0;gain.connect(audioContext.destination);source=audioContext.createBufferSource();source.buffer=buffer;source.loop=true;source.connect(gain);source.start()}await audioContext.resume();soundOn=!soundOn;gain.gain.setTargetAtTime(soundOn?(config.volume??.22):0,audioContext.currentTime,.1);button.setAttribute('aria-pressed',String(soundOn));button.setAttribute('aria-label',soundOn?'Выключить музыку':'Включить музыку');button.title=button.getAttribute('aria-label')}catch(err){console.warn('Музыка не загружена',err);audioContext?.close();audioContext=null;button.title='Не удалось загрузить музыку. Нажмите, чтобы повторить.'}finally{button.disabled=false}});
function ensureSlot(item){
 const existing=slots.find(slot=>slot.item.id===item.id);
 if(existing)return existing;
 const index=collection.includes(item.id)?collection.indexOf(item.id):slots.length;
 const fraction=(index+.5)/Math.max(1,collection.length);
 const slot={seed:index*1.754,angle:fraction*TAU*4+Math.sin(index*17)*.42,
   level:fraction+Math.sin(index*2.4)*.025,size:(index%11===0?1.04:index%5===0?.80:.46+(index%4)*.075)*Math.min(1.1,Math.sqrt(95/Math.max(1,collection.length))),item};
 if(item.thumb)slot.item={...item,img:item.thumb};
 slots.push(slot);
 return slot;
}
(async()=>{
 const loaded=new Array(collection.length);
 let cursor=0;
 async function worker(){
   while(cursor<collection.length){
     const index=cursor++;
     loaded[index]=await load({id:collection[index],kind:'photo'});
   }
 }
 await Promise.all(Array.from({length:6},worker));
 const items=loaded.filter(Boolean);
 if(!items.length){standaloneLogo=logo?await load(logo):null;holidayOnly=true;requestAnimationFrame(frame);return;}
 // Reveal the complete unique spiral together after the lightweight previews are ready.
 for(const item of items)ensureSlot(item);
 time=0;phaseStart=0;last=0;
 requestAnimationFrame(frame);
 await prepare();
})();
// Read-only diagnostics; deterministic stepping is available only to tests via ?test=1.
window.__scene={get state(){return{phase,time,cycle,events:[...events],count:slots.length,slotIds:slots.map(s=>s.item.id),hero:hero?.item.id,ready}},get projection(){return hero?fit(hero.item):null}};
if(new URLSearchParams(location.search).has('test'))window.__scene.step=seconds=>{time+=seconds;render()};
})();
