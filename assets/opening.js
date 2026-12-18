// Keep the title timeline independent of the 3D loader. Only advance on painted frames.
(()=>{
 'use strict';
 const panel=document.getElementById('prologue'),button=document.getElementById('startHit');
 const screen=document.getElementById('typeMotion'),c=screen.getContext('2d');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const art=new Image(),dust=new Image();
 const ease=v=>{v=Math.min(1,Math.max(0,v));return v*v*(3-2*v);};
 let release,leave,queued=false,finished=false,passed=false,visibleTime=0,cycle=0,previous=null;
 let fraction=0,loaded=0;
 let titleReady=false,atlas=false,atlasError=false,wait=0,paintKey='',lastPaint=0;
 const firstPass=new Promise(resolve=>{release=resolve;});
 function fit(){
  const width=Math.min(2700,Math.max(600,Math.ceil(screen.getBoundingClientRect().width*Math.min(devicePixelRatio,2))));
  screen.width=width;screen.height=Math.round(width*1452/2700);
  c.setTransform(width/2700,0,0,screen.height/1452,0,0);
  paintKey='';
 }
 function line(y,h,portion,up=0){
  if(portion<=0)return;
  const width=Math.min(2160,Math.ceil(2160*portion));
  c.drawImage(art,0,y,width,h,500,660+y-up,width,h);
 }
 function draw(first,second,progress){
  const frame=progress<0?-1:Math.min(48,Math.floor(48*progress));
  const drift=frame<0?0:Math.round(38*ease((frame-17)/24));
  const key=[frame,Math.round(first*2160),Math.round(second*2160),drift].join('/');
  if(paintKey===key)return;
  paintKey=key;
  c.clearRect(0,0,2700,1452);
  if(frame<0)line(0,396,first);
  else if(frame<48){
   if(atlas&&!reduced){
    c.drawImage(dust,(frame%6)*640,Math.floor(frame/6)*292,640,292,0,0,2320,1056);
   }else{
    c.globalAlpha=1-ease(progress);line(0,396,1);c.globalAlpha=1;
   }
  }
  line(396,376,second,reduced?0:drift);
 }
 function progress(){
  const pct=Math.round(70*loaded+24*fraction);
  document.getElementById('ldPct').textContent=pct+'%';
  document.getElementById('ldFill').style.width=pct+'%';
 }
 function completeFirst(){
  if(passed)return;
  passed=true;fraction=1;progress();panel.dataset.pass='complete';release();
 }
 function enter(){
  if(finished||!leave)return;
  finished=true;panel.classList.add('depart');leave();
  window.removeEventListener('resize',fit);
  const clear=()=>{panel.hidden=true;panel.replaceChildren();screen.width=1;screen.height=1;dust.removeAttribute('src');};
  if(reduced)clear();else setTimeout(clear,730);
 }
 function start(){
  if(button.disabled||queued||finished||!leave)return;
  queued=true;button.disabled=true;
  if(cycle<3.87||cycle>=9.2||reduced)enter();
  else cycle=Math.max(cycle,6.9);
 }
 function tick(now){
  if(finished)return;
  if(document.hidden){previous=null;requestAnimationFrame(tick);return;}
  const dt=previous==null?0:Math.min(.052,Math.max(0,(now-previous)/1000));
  previous=now;
  if(titleReady){
   if(!passed){
    // Do not jump over the breakup on a dropped frame or on returning to the tab.
    if(visibleTime>=2.94&&!atlas&&!atlasError&&!reduced&&wait<1.4)wait+=dt;
    else visibleTime+=dt;
    const t=visibleTime;
    const step=Math.min(1,t/(reduced?1.98:5.49));
    if(step-fraction>.032){fraction=step;progress();}
    const p=reduced?(t-.94)/.85:(t-3.02)/2.28;
    draw(reduced?1:ease(t/1.22),reduced?1:ease((t-.82)/1.38),p<0?-1:Math.min(1,p));
    if(p>=1){
     if(!lastPaint)lastPaint=t;
     if(t-lastPaint>.19)completeFirst();
    }
   }else if(leave){
    cycle+=(queued?1.8:1)*dt;
    if(cycle>=10.4)cycle=0;
    if(!reduced){
     if(cycle<2.65)draw(0,1,1);
     else if(cycle<6.9)draw(ease((cycle-2.65)/1.23),1,-1);
     else draw(1,1,Math.min(1,(cycle-6.9)/2.28));
    }
    if(queued&&(cycle>=9.31||cycle<2.65))enter();
   }
  }
  if(!finished)requestAnimationFrame(tick);
 }
 button.addEventListener('click',start);
 window.addEventListener('keydown',e=>{
  if(!finished&&!button.disabled&&(e.code==='Enter'||e.code==='Space')){e.preventDefault();start();}
 });
 document.addEventListener('visibilitychange',()=>{previous=null;});
 window.addEventListener('resize',fit);
 window.streetOpening={reduced,firstPass,download(v){loaded=v;progress();},ready(fn){
  leave=fn;
  requestAnimationFrame(()=>{panel.classList.add('live');button.disabled=false;});
 }};
 art.onload=()=>{fit();titleReady=true;};
 art.onerror=()=>{
  const fallback=document.createElement('div');fallback.textContent='A film fades, An object stays';
  fallback.style.cssText='color:#fb059f;font:italic 5vw Georgia,serif';screen.replaceWith(fallback);
  completeFirst();
 };
 dust.onload=()=>{atlas=true;};dust.onerror=()=>{atlasError=true;};
 art.src='./assets/title-clean.png';
 if(!reduced)dust.src='./assets/title-dissolve.webp';
 requestAnimationFrame(tick);
})();
