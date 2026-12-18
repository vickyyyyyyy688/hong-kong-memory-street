import * as T from 'three';
import {createWorld} from './memory-world.js?v=hop2';
const $=id=>document.getElementById(id);
const smooth=T.MathUtils.smoothstep,clamp=x=>T.MathUtils.clamp(x,0,1);

// Local synthesis only. Soft cutlery and glass gradually leave the sound of water.
function sounds(){
 let ctx,master,sea,room,timer=0,muted=false;
 const level=(node,v,t=.08)=>node.gain.setTargetAtTime(v,ctx.currentTime,t);
 function bus(parent){const b=ctx.createGain();b.gain.value=0;b.connect(parent);return b;}
 function tone(hz,length,volume,dest,delay=0){
  const at=ctx.currentTime+delay,o=ctx.createOscillator(),g=bus(dest);
  o.frequency.value=hz;o.connect(g);g.gain.setValueAtTime(0,at);
  g.gain.linearRampToValueAtTime(volume,at+.006);g.gain.exponentialRampToValueAtTime(.0001,at+length);
  o.start(at);o.stop(at+length+.01);o.onended=()=>g.disconnect();
 }
 function init(){
  ctx=new AudioContext();master=bus(ctx.destination);room=bus(master);
  const buf=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate),data=buf.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  function noise(hz,q,dest){
   const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=bus(dest);
   src.buffer=buf;src.loop=true;src.connect(filter);filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=q;
   filter.connect(g);g.gain.value=.09;src.start();return g;
  }
  sea=noise(430,.55,master);noise(960,3,room);noise(320,2,room);
 }
 return {
  start(){
   if(!window.AudioContext)return;
   if(!ctx)init();ctx.resume().catch(()=>{});level(master,muted?0:.48);timer=0;
   tone(1240,.21,.12,master);tone(1960,.3,.07,master,.064);
  },
  tick(p,t,dt){
   if(!ctx)return;
   level(sea,.122+.054*Math.cos(t*1.47),.28);level(room,.53*(1-smooth(p,.25,.83)));
   if((timer-=dt)>0||p>.85)return;
   const f=900+Math.random()*800;tone(f,.28,.09,room);tone(f*1.48,.21,.065,room,.12);
   tone(f*.91,.16,.063,room,.175);
   for(let j=0;j<3;j++)tone(280+Math.random()*150,.36,.014,room,j*.15);
   timer=.55+Math.random()*1.22;
  },
  bell(hz=740){if(ctx){tone(hz,.62,.115,master);tone(hz*1.5,.52,.07,master,.081);}},
  off(){if(ctx)level(master,0,.06);},
  mute(){muted=!muted;if(ctx){ctx.resume().catch(()=>{});level(master,muted?0:.48);}return muted;}
 };
}
export function memories({street,camera,renderer,map,items,finish}){
 // Close-up copies start in the authored pose, independent of the click frame.
 const stillItems=items.map(source=>{
   source.updateWorldMatrix(true,false);
   const rest=new T.Mesh(source.geometry,source.material);
   source.matrixWorld.decompose(rest.position,rest.quaternion,rest.scale);
   rest.name=source.name;
   return rest;
 });
 const stage=$('stage'),deck=$('memory'),shine=$('shine'),chapters=$('chapters');
 const play=$('playTime'),range=$('timeline'),caption=$('caption');
 const hint=document.querySelector('.note'),heading=document.querySelector('.h-right');
 const originalHint=hint.textContent,originalHeading=heading.textContent;
 const sound=sounds();
 let active=false,world,age=0,p=0,elapsed=0,playing=false,closing=-1,seek=false,from,returnTo;
 const at=new T.Vector3(),dest=new T.PerspectiveCamera();
 const actions=$('actions');
 let state={},drag=null;
 const chaptersData={
  rice:['The God of Cookery','1996','Char Siu Rice · Jumbo Floating Restaurant','Drag the timeline or scroll through the years','有些地方，後來只能在電影裡重遊。','Some places can only be revisited through a film.'],
  cj7:['CJ7','2008','Alien Dog','Hold the stars button or press and hold the sky','你走了以後，我每晚都抬頭。','Ever since you left, I look up every night.'],
  can:['Chungking Express','APR 25','Pineapple Can','Scroll or drag the date to May 1','罐頭到期了。我還沒忘記你。','The date on the tin has passed. I still remember you.'],
  lolli:['Kung Fu Hustle','2004','Lollipop','Drag the pieces together or tap a piece to fit it','糖早就化了。還記得你遞過來的手。','The candy melted long ago. I still remember your hand.'],
  ticket:['In the Mood for Love','2000','Ferry Ticket','Board the ferry or watch it leave','']
 };
 function updateButton(){play.textContent=p>=1?'↺ REPLAY':playing?'Ⅱ PAUSE':'▶ PLAY';}
 function message(zh,en){
  const line=document.createElement('span');line.lang='en';line.textContent=en;
  caption.replaceChildren(zh,line);
 }
 function button(id,text,fn){
  const b=document.createElement('button');b.id=id;b.textContent=text;b.onclick=fn;actions.append(b);return b;
 }
 function date(day){
  day=T.MathUtils.clamp(Math.round(day),0,6);
  if(day!==state.day)sound.bell(500+day*61);
  state.day=day;p=day/6;
  const label=day===6?'MAY 01':'APR '+(25+day);
  $('year').textContent=label;$('dateDial').value=day;$('dateDial').setAttribute('aria-valuetext',label);
  $('nextDay').textContent=day===6?'↺ REPLAY':'NEXT DAY ›';
 }
 function fit(i){
  const piece=state.offsets[i];if(!piece||piece.fixed)return;
  piece.fixed=true;state.count++;p=state.count/3;
  sound.bell(450+state.count*150);
  $('join').textContent=p===1?'↺ REPLAY':'FIT PIECE · '+state.count+'/3';
 }
 function sail(choice){
  if(state.choice)return;
  state.choice=choice;sound.bell(156);
  if(choice==='board')message('船開了。回頭看，岸上的燈還亮着。','As we pulled away, the lights on shore were still on.');
  else message('我留在岸上，等那道水痕慢慢消失。','I stayed on the pier until the last ripple faded.');
  actions.replaceChildren();button('again','↺ CHOOSE AGAIN',reset);
 }
 function reset(){
  p=0;age=0;drag=null;seek=false;playing=state.key==='rice';
  state={key:state.key,after:0,day:0,held:false,choice:null,count:0,
   offsets:[{x:-1.64,y:-.22},{x:1.62,y:.07},{x:0,y:-.31}]};
  $('year').textContent=chaptersData[state.key][1];
  caption.classList.remove('visible');
  actions.replaceChildren();actions.hidden=playing;$('deck').hidden=!playing;
  if(playing){range.value=0;updateButton();return;}
  if(state.key==='can'){
   const d=document.createElement('input');d.type='range';d.min=0;d.max=6;d.id='dateDial';
   d.setAttribute('aria-label','April 25 to May 1');d.oninput=()=>date(+d.value);actions.append(d);
   button('nextDay','NEXT DAY ›',()=>date((state.day+1)%7));date(0);
  }
  if(state.key==='cj7'){
   const b=button('gather','HOLD ✦ STARS',e=>{
    if(state.replayReady||(!e.detail&&p===1))reset();
    else if(!e.detail&&p<1)state.held=!state.held;
   });
   b.setAttribute('aria-label','Hold to gather stars, or press Enter to toggle');
  }
  if(state.key==='lolli')button('join','FIT PIECE · 0/3',()=>p===1?reset():fit(state.offsets.findIndex(o=>!o.fixed)));
  if(state.key==='ticket'){button('board','BOARD  ▶',()=>sail('board'));button('stay','STAY  ♡',()=>sail('stay'));}
 }
 function open({key,num,root}){
  if(active)return;
  active=true;elapsed=0;closing=-1;state={key};returnTo=document.activeElement;
  sound.start();from=camera.clone();
  new T.Box3().setFromObject(items.find(o=>o.name.startsWith(root))).getCenter(at);
  dest.copy(camera);dest.lookAt(at);dest.position.lerp(at,.59);
  const [film,,title,note,zh,en]=chaptersData[key];
  $('filmName').textContent=num+'  ✦  '+film;
  heading.textContent=num+' / '+title.toUpperCase();
  hint.textContent=note+'  ·  Esc to return';
  message(zh,en||'');reset();
  stage.classList.add('remembering');deck.hidden=false;deck.style.opacity='0';
  deck.dataset.story=key;deck.style.pointerEvents='auto';
  if(!world)world=createWorld(renderer,street,map,stillItems);
 }
 function close(){
  if(!active||closing>=0)return;
  drag=null;state.held=false;sound.off();closing=0;deck.style.pointerEvents='none';
 }
 $('leave').onclick=close;
 $('sound').onclick=()=>{$('sound').textContent=sound.mute()?'SOUND OFF':'SOUND ON'};
 play.onclick=()=>{
  if(p===1){p=0;playing=true;age=.56;seek=false;}else playing=!playing;
  updateButton();
 };
 const setTime=v=>{p=clamp(v);playing=false;seek=true;updateButton();};
 range.oninput=()=>setTime(Number(range.value)/1000);
 deck.addEventListener('wheel',e=>{
  e.preventDefault();const d=e.deltaX+e.deltaY;
  if(state.key==='rice')setTime(p+T.MathUtils.clamp(d*.0013,-.08,.08));
  if(state.key==='can'){
   state.scroll=(state.scroll||0)+d*(e.deltaMode?18:1);
   if(Math.abs(state.scroll)>=36){date(state.day+Math.sign(state.scroll));state.scroll=0;}
  }
 },{passive:false});
 deck.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary||closing>=0||e.target.closest('#memory-actions'))return;
  if(state.key==='cj7'){
   state.replayReady=p===1;
   if(p===1)return;
   state.held=true;e.target.setPointerCapture(e.pointerId);return;
  }
  if(state.key!=='lolli'||e.target.closest('button')||!state.hit)return;
  const r=deck.getBoundingClientRect();
  const i=state.hit((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height);
  if(i<0||state.offsets[i].fixed)return;
  deck.setPointerCapture(e.pointerId);
  drag={i,id:e.pointerId,px:e.clientX,py:e.clientY,k:state.dragSpan/r.height,...state.offsets[i]};
 };
 deck.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const part=state.offsets[drag.i];
  part.x=T.MathUtils.clamp(drag.x+(e.clientX-drag.px)*drag.k,-3.6,3.6);
  part.y=T.MathUtils.clamp(drag.y-(e.clientY-drag.py)*drag.k,-1.6,1.4);
 };
 deck.onpointerup=e=>{
  state.held=false;
  if(!drag||e.pointerId!==drag.id)return;
  const part=state.offsets[drag.i];
  if(Math.hypot(e.clientX-drag.px,e.clientY-drag.py)<7||Math.hypot(part.x,part.y)<.68)fit(drag.i);
  drag=null;
 };
 deck.onpointercancel=()=>{state.held=false;drag=null;};
 window.addEventListener('blur',deck.onpointercancel);
 window.addEventListener('keyup',e=>{if(e.code==='Space')state.held=false;});
 window.addEventListener('keydown',e=>{
  if(!active||closing>=0)return;
  if(e.key==='Escape'){e.preventDefault();close();}
  if(e.code==='Space'&&state.key==='cj7'&&(e.target===$('gather')||!deck.contains(e.target))){
   e.preventDefault();if(!e.repeat){if(p===1)reset();else state.held=true;}
  }else if(e.code==='Space'&&!deck.contains(e.target)&&state.key==='rice'){e.preventDefault();play.click();}
  if(e.key==='Tab'){
   const options=[...deck.querySelectorAll('button,input')].filter(o=>o.offsetWidth);
   const i=options.indexOf(document.activeElement);
   e.preventDefault();options[(i<0?(e.shiftKey?options.length-1:0):i+(e.shiftKey?-1:1)+options.length)%options.length].focus();
  }
 });
 function progress(dt){
  if(state.key==='rice'){
   if(age>3.45&&playing)p=clamp(p+dt/11.2);
   range.value=Math.round(1000*p);
   const year=String(Math.round(1996+26*p));
   if($('year').textContent!==year){$('year').textContent=year;range.setAttribute('aria-valuetext',year);}
   if(p>=1&&playing){playing=false;updateButton();}
  }else if(state.key==='cj7'&&p<1){
   const old=p;p=clamp(p+dt*(state.held ? .43 : -.18));
   if(Math.floor(p*6)>Math.floor(old*6))sound.bell(525+510*p);
   $('gather').style.setProperty('--amount',p*100+'%');
   if(p===1){$('gather').textContent='↺ REPLAY';state.held=false;}
  }else if(state.key==='can'){
   state.page=T.MathUtils.damp(state.page||0,p,8,dt);
  }else if(state.key==='lolli'){
   for(const o of state.offsets)if(o.fixed){o.x*=Math.exp(-14*dt);o.y*=Math.exp(-14*dt);}
  }else if(state.key==='ticket'&&state.choice)p=clamp(p+dt/5.8);
  state.after=p===1?state.after+dt:0;
  caption.classList.toggle('visible',state.key==='rice'?p>.956:state.after>(state.key==='cj7' ? .66 : .13));
 }

 function tick(dt){
  if(!active)return false;
  if(closing>=0){
   closing+=dt;
   if(closing>.74){
    camera.position.copy(from.position);camera.quaternion.copy(from.quaternion);camera.updateMatrixWorld();deck.hidden=true;
    stage.classList.remove('remembering');shine.style.opacity=0;
    hint.textContent=originalHint;heading.textContent=originalHeading;
    active=false;finish(state.key);returnTo?.focus({preventScroll:true});return false;
   }
   if(closing>=.32){
    camera.position.copy(from.position);camera.quaternion.copy(from.quaternion);camera.updateMatrixWorld();
    shine.style.opacity=1-smooth(closing,.32,.74);deck.style.opacity=0;return false;
   }
  }
  elapsed+=dt;
  if(elapsed<1.04&&closing<0){
   const s=smooth(elapsed,0,1.04);
   camera.position.lerpVectors(from.position,dest.position,s);
   camera.quaternion.slerpQuaternions(from.quaternion,dest.quaternion,s);
   camera.updateMatrixWorld();shine.style.opacity=smooth(elapsed,.64,1.04);return false;
  }
  age+=dt;
  const reveal=closing>=0?1-smooth(closing,0,.32):smooth(age,0,.43);
  deck.style.opacity=reveal;shine.style.opacity=1-reveal;
  progress(dt);
  sound.tick(state.key==='rice'?p:1,elapsed,dt);
  world(p,elapsed,seek?Math.max(2.5,age):age,state);
  return true;
 }
 return {open,tick,get active(){return active},chapters};
}
