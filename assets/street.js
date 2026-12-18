import * as THREE from 'three';
import {harbour} from './ocean.js?v=stories3';
import {memories} from './memories.js?v=hop2';
import {streetMotion} from './object-motion.js?v=hop2';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {lightStreet,surfacePass,sampleStreet,floatingStreet,bakeReflection,streetSparkles,treasureHalo} from './street-look.js?v=hop2';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

const $=s=>document.querySelector(s);
const stage=$('#stage'), tagbox=$('#tagbox');
const tbNum=tagbox.querySelector('.tb-num'), tbTitle=tagbox.querySelector('.tb-title');
const tbBody=tagbox.querySelector('.tb-body'), tbFound=tagbox.querySelector('.tb-found');
const foundNum=$('#foundNum'), counter=$('#counter'), win=$('#win');

const clamp=THREE.MathUtils.clamp;
const collected=new Set(), TOTAL=6;

/* ── Interaction data (all English) ── */
const SIGNS=[
 {k:'s2',num:'01 / STREET',title:'Garden Jewellery',body:'Four lavender-blue glass panels catch the light above the shopfronts.',node:'sign2'},
 {k:'s3',num:'02 / NEON',title:'Galaxy Arcade',body:'A little gold lettering below the clapperboard marks the arcade entrance.',node:'sign3'},
 {k:'s5',num:'03 / NEON',title:'Cha Chaan Teng',body:'A pink restaurant sign hangs between the old apartment blocks.',node:'sign5'},
 {k:'s6',num:'04 / STREET',title:'The Music Shop',body:'Look for the faded gold sign behind the neon lights.',node:'sign6'},
 {k:'s7',num:'05 / NEON',title:'Pawn Shop',body:'A pink bat and coin hang over the pavement, a familiar shape on Hong Kong streets.',node:'sign7'},
 {k:'s8',num:'06 / NEON',title:'Amber Glass',body:'A honey-coloured sign catches the light high above the shops.',node:'sign8'},
 {k:'g1',num:'01 / NEON',title:'YAU MA TEI Neon Sign',body:'Big yellow neon characters hang over the street corner — a memory coordinate of Hong Kong, glowing in countless films.',node:'HKC_large_neon_sign_YAU_MA_TEI_fantasy_label'},
 {k:'g2',num:'02 / NEON',title:'MONG KOK Market Neon',body:'Pink neon like a line from an ad you never forgot, layered into the street\'s depth and the density of memory.',node:'HKC_neon_sign_MONG_KOK_market_label'},
 {k:'g3',num:'03 / MTR',title:'MTR Station Red Sign',body:'Red board, white letters — a portal to another after-school afternoon.',node:'HKC_MTR_sign_red_square'},
 {k:'g4',num:'04 / HARBOUR',title:'VICTORIA HARBOUR Sign',body:'Cyan neon reflecting off the water — promises are always made under this light.',node:'HKC_harbour_text_sign_VICTORIA_HARBOUR'},
 {k:'g5',num:'05 / MTR TEXT',title:'MTR Text Sign',body:'MTR lettering — the city\'s most familiar navigation.',node:'HKC_MTR_text_sign'},
];
const TREASURES=[
 {key:'cj7',root:'T_CJ7',num:'01',title:'Alien Dog',body:'CJ7 (2008)'},
 {key:'rice',root:'T_RICE',num:'04',title:'Char Siu Rice',body:'The God of Cookery (1996)'},
 {key:'ticket',root:'T_TICKET',num:'06',title:'Ferry Ticket',body:'In the Mood for Love (2000)'},
 {key:'cd',root:'T_CD',num:'★',title:'Mystery CD',body:'Which film is it from?'},
 {key:'lolli',root:'T_LOLLI',num:'05',title:'Lollipop',body:'Kung Fu Hustle (2004)'},
 {key:'can',root:'T_CAN',num:'02',title:'Pineapple Can',body:'Chungking Express (1994)'},
];

/* ── 布局 ── */
let renderer, camera, scene, model;
const opening=window.streetOpening;
const webkit=/AppleWebKit/.test(navigator.userAgent)&&(!/Chrome|Chromium|Edg\//.test(navigator.userAgent)||/iPad|iPhone/.test(navigator.userAgent));
const light=webkit||matchMedia('(pointer:coarse)').matches;
const waitForInk=opening?.firstPass||Promise.resolve();
const yieldPaint=()=>new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
let gate=!!opening,enabled=false;
function coverFraming(mix=1){
  const aspect=camera.aspect;
  const portrait=1-THREE.MathUtils.smoothstep(aspect,.60,1.17);
  const scale=Math.min(1,1.78/aspect)*(1+portrait*.61);
  const coverAngle=THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(cover.hfov*.5)/(aspect*scale)));
  camera.fov=THREE.MathUtils.lerp(fov(front),coverAngle,mix);
  camera.updateProjectionMatrix();
  camera.projectionMatrix.elements[8]=mix*(.653*portrait-.43*(1-Math.min(1,1.78/aspect))-.056*(1-portrait));
  camera.projectionMatrix.elements[9]=mix*(.065*portrait+.027);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}
// The stage always fills the viewport. Only the lens and camera move on Start.
let renderedWidth=0,renderedHeight=0;
function layout(){
  if(!renderer||!camera)return;
  const w=stage.clientWidth,h=stage.clientHeight;
  if(!w||!h||(w===renderedWidth&&h===renderedHeight))return;
  renderedWidth=w;renderedHeight=h;
  renderer.setSize(w,h,false);
  camera.aspect=w/h;
  if(enabled)endFov=camera.fov=fov(viewName==='front'?front:cover);
  camera.updateProjectionMatrix();
}
new ResizeObserver(layout).observe(stage);
// Safari can finish its toolbar or rotation animation after window.resize.
const viewport=window.visualViewport;
let viewportFrame=0,settleTimer=0;
function fitScreen(){
  viewportFrame=0;
  if(viewport&&Math.abs(viewport.scale-1)>.01)return;
  const w=Math.ceil(viewport?.width||innerWidth),h=Math.ceil(viewport?.height||innerHeight);
  if(!w||!h)return;
  const css=document.documentElement.style;
  if(css.getPropertyValue('--screen-w')!==w+'px')css.setProperty('--screen-w',w+'px');
  if(css.getPropertyValue('--screen-h')!==h+'px')css.setProperty('--screen-h',h+'px');
}
function scheduleFit(){
  if(!viewportFrame)viewportFrame=requestAnimationFrame(fitScreen);
  clearTimeout(settleTimer);
  settleTimer=setTimeout(()=>{if(!viewportFrame)viewportFrame=requestAnimationFrame(fitScreen);},360);
}
for(const event of ['resize','orientationchange','pageshow'])window.addEventListener(event,scheduleFit);
viewport?.addEventListener('resize',scheduleFit);
viewport?.addEventListener('scroll',scheduleFit,{passive:true});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleFit();});
fitScreen();

/* ── 加载 ── */
const gltfLoader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

const frameP=fetch('assets/frame84.json').then(r=>r.json());
const skyP=new THREE.TextureLoader().loadAsync('assets/sky-5504.jpg').catch(()=>new THREE.TextureLoader().loadAsync('assets/sky.jpg'));
window.__errs=[];
const packages=light?{"street":[["assets/lite-street-0-bbc4ef8f.bin",0,5926831,8388608],["assets/lite-street-1-5b7ffc19.bin",8388608,3567809,8388608],["assets/lite-street-2-17fafd96.bin",16777216,4996679,8388608],["assets/lite-street-3-0b05e91f.bin",25165824,2300994,5032056]],"treasures":[["assets/lite-treasures-0-fad659a2.bin",0,6967722,8388608],["assets/lite-treasures-1-3e67259c.bin",8388608,56312,78724]]}:{"street":[["assets/street-0-8ec0f515e1.bin",0,7792195,8388608],["assets/street-1-45948ade8f.bin",8388608,6855918,8388608],["assets/street-2-b77610b65c.bin",16777216,3043284,8388608],["assets/street-3-18b31d3920.bin",25165824,3097250,8388608],["assets/street-4-8f50d9277c.bin",33554432,4122726,8388608],["assets/street-5-e67c2e98b4.bin",41943040,2843091,7302828]],"treasures":[["assets/treasures-0-ebbad591cc.bin",0,7305382,8388608],["assets/treasures-1-e1b336fb0e.bin",8388608,1669229,2046164]]};
const totalBytes=Object.values(packages).flat().reduce((n,p)=>n+p[2],0);
let completeBytes=0;
async function loadModel(name){
  const list=packages[name];
  const out=new Uint8Array(list.reduce((n,p)=>n+p[3],0));
  async function getPart([url,start,size,unpacked]){
    for(let a=0;a<3;a++){
      try{
        const response=await fetch(url,{cache:a?'reload':'default'});
        if(!response.ok)throw Error('Asset HTTP '+response.status);
        const data=new Uint8Array(await response.arrayBuffer());
        if(data.byteLength!==size)throw Error('Incomplete download');
        const part=typeof DecompressionStream==='function'?
          new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()):
          (await import('./vendor/fflate.module.js')).gunzipSync(data);
        if(part.length!==unpacked)throw Error('Incomplete 3D data');
        out.set(part,start);
        completeBytes+=size;
        if(opening){opening.download(completeBytes/totalBytes);return;}
        const pct=Math.round(completeBytes/totalBytes*94);
        $('#ldPct').textContent=pct+'%';$('#ldFill').style.width=pct+'%';
        return;
      }catch(err){if(a===2)throw err;await new Promise(resolve=>setTimeout(resolve,500*(a+1)));}
    }
  }
  // Bound parallel inflate buffers on WebKit.
  if(light){for(let i=0;i<list.length;i+=2)await Promise.all(list.slice(i,i+2).map(getPart));}
  else await Promise.all(list.map(getPart));
  await waitForInk;
  return new Promise((resolve,reject)=>gltfLoader.parse(out.buffer,'',resolve,reject));
}
const gltfP=loadModel('street');
const treasuresP=loadModel('treasures');
const clock=new THREE.Clock();
const raycaster=new THREE.Raycaster();
const treasureMeshes=[];
const glowGroups=[];  // {meshes, intensity, goal, flick}
let hoverSign=null, hoverTreas=null, mouseNX=0, mouseNY=0;

window.__stage='awaiting';
const [FRAME,gltf,treasuresGlb,skyTex]=await Promise.all([frameP,gltfP,treasuresP,skyP]);
$('#ldPct').textContent='96%'; $('#ldFill').style.width='96%';
await yieldPaint();

window.__stage='renderer';
renderer=new THREE.WebGLRenderer({antialias:true});
window.__stage='renderer-ok';
renderer.setPixelRatio(Math.min(devicePixelRatio,light?1.35:2));
if(light)renderer.transmissionResolutionScale=.65;
renderer.toneMapping=THREE.NeutralToneMapping;
renderer.toneMappingExposure=.9;
renderer.outputColorSpace=THREE.SRGBColorSpace;
stage.insertBefore(renderer.domElement, stage.firstChild);

scene=new THREE.Scene();
scene.background=new THREE.Color(0x8ed0ff);
camera=new THREE.PerspectiveCamera(40,16/9,.045,650);
const sky=lightStreet(scene,renderer,skyTex);
model=gltf.scene;
const treasuresRoot=treasuresGlb.scene;
scene.add(model,treasuresRoot);
// Scale about each mesh's visual centre, leaving the Blender placements intact.
for(const t of TREASURES){
  const item=treasuresRoot.getObjectByName(t.root);
  if(!item)continue;
  const before=new THREE.Box3().setFromObject(item).getCenter(new THREE.Vector3());
  item.scale.multiplyScalar(t.key==='cj7'?1.10:1.06);
  const after=new THREE.Box3().setFromObject(item).getCenter(new THREE.Vector3());
  item.position.add(item.parent.worldToLocal(before).sub(item.parent.worldToLocal(after)));
}
treasuresRoot.updateMatrixWorld(true);
surfacePass(model,renderer);surfacePass(treasuresRoot,renderer,true);
const animateArrows=sampleStreet(model,gltf,FRAME);
animateArrows(0);
window.__stage='reflections';
await yieldPaint();
bakeReflection(scene,renderer,sky);
$('#ldPct').textContent='98%';$('#ldFill').style.width='98%';
await yieldPaint();
const floatStreet=floatingStreet(model);
const moveItems=streetMotion(treasuresRoot,TREASURES);

/* 收集交互 mesh（六件物件，来自 treasures 子树） */
for(const t of TREASURES){
  treasuresRoot.traverse(o=>{ if(o.isMesh && (o.name===t.root || o.name.startsWith(t.root+'_'))) treasureMeshes.push(o); });
}
// 招牌发光：匹配交付版里的真实霓虹招牌对象（raycast 检测）
const signMeshes=[];   // {sign, meshes}
for(const s of SIGNS){
  if(!s.node) continue;
  let root=model.getObjectByName(s.node);
  if(!root){ s.node=null; continue; }
  const meshes=[]; root.traverseVisible(o=>{ if(o.isMesh) meshes.push(o); });
  if(!meshes.length){ s.node=null; continue; }
  signMeshes.push({sign:s, meshes});
  glowGroups.push({sign:s, meshes, intensity:0, goal:0, base:1});
}
// 让霓虹招牌默认微微常亮（还原霓虹效果）
for(const g of glowGroups){
  if(!g.sign) continue;
  g.goal=0.025;   // 默认底亮，hover 时升到 1
}
// 物件发光组：每个物件 root 一个 glow 组
for(const t of TREASURES){
  const root=treasuresRoot.getObjectByName(t.root)||treasuresRoot.getObjectByName(t.root+'_m0');
  if(!root) continue;
  const meshes=[]; root.traverseVisible(o=>{ if(o.isMesh) meshes.push(o); });
  if(meshes.length) glowGroups.push({treas:t, meshes, intensity:0, goal:0});
}
// 为所有发光组的 mesh 挂叠加发光层（hover / 底亮都通过它显现）
for(const g of glowGroups){
  for(const m of g.meshes) m.userData.glowOverlay=makeGlowOverlay(m,!!g.treas);
}
scene.updateMatrixWorld(true);

// Move four percent of the distance to the centrepiece along the frame-84 sightline.
const source=FRAME.camera;
const heroCentre=new THREE.Box3().setFromObject(treasuresRoot.getObjectByName('T_CJ7')).getCenter(new THREE.Vector3());
const advance=new THREE.Vector3().fromArray(source.position).distanceTo(heroCentre)*.04;
const shift=new THREE.Vector3(0,0,-advance).applyQuaternion(new THREE.Quaternion().fromArray(source.quaternion));
// Ease the eye level down a little to keep the near clapperboard in frame.
shift.y-=.119;
const front={...source,position:new THREE.Vector3().fromArray(source.position).add(shift).toArray(),distance:source.distance-advance};
const cover={position:[-25.68,2.418,22.18],distance:22.8,hfov:1.033,
  quaternion:new THREE.Quaternion().setFromEuler(new THREE.Euler(-.01924,.57,0,'YXZ')).toArray()};
const flyTarget=new THREE.Vector3(),targetGoal=new THREE.Vector3();
const orbit=new THREE.Spherical(),orbitGoal=new THREE.Spherical();
const pos=v=>new THREE.Vector3().fromArray(v.position);
const quat=v=>new THREE.Quaternion().fromArray(v.quaternion).normalize();
const center=v=>new THREE.Vector3(0,0,-v.distance).applyQuaternion(quat(v)).add(pos(v));
const drawHalo=treasureHalo(renderer,camera,glowGroups);
const sparkle=streetSparkles(scene,camera,front,cover,treasuresRoot,sky);
const keepRoad=true;
const ocean=harbour(scene,renderer,camera,sky,model.getObjectByName('Plane'),keepRoad);
// Keep the eye above the wave crests while preserving free horizontal orbit.
const minEyeY=scene.getObjectByName('Harbour water').position.y+.65;
function limitSeaOrbit(state,target){
  target.y=Math.max(minEyeY,target.y);
  const boundary=Math.acos(clamp((minEyeY-target.y)/state.radius,-1,1));
  state.phi=clamp(state.phi,.04,Math.min(boundary,Math.PI/2+.17));
}
const homeOrbit=new THREE.Spherical().setFromVector3(pos(front).sub(center(front)));

const fov=v=>THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(v.hfov*.5)/Math.min(1.79,camera.aspect)*(1-.12*(1-THREE.MathUtils.smoothstep(camera.aspect,.48,1.12)))));
const roll=v=>new THREE.Euler().setFromQuaternion(quat(v),'YXZ').z;
let currentRoll=roll(front),endRoll=currentRoll,endFov=fov(front);
let travel=0,viewName='front';
const choose=$('#switchView');
function setView(v,immediate=false){
  targetGoal.copy(center(v));orbitGoal.setFromVector3(pos(v).sub(targetGoal));
  orbitGoal.theta+=Math.round((orbit.theta-orbitGoal.theta)/(Math.PI*2))*Math.PI*2;
  endRoll=roll(v);endFov=fov(v);
  if(immediate){
    flyTarget.copy(targetGoal);orbit.copy(orbitGoal);currentRoll=endRoll;camera.fov=endFov;
    camera.position.copy(pos(v));camera.quaternion.copy(quat(v));camera.updateProjectionMatrix();
  }
  viewName=v===front?'front':'wide';
  choose.textContent=viewName==='front'?'WIDE':'FRONT';
}
function finishFly(){
 enabled=true;setView(front,true);choose.disabled=false;
 document.documentElement.classList.remove('opening');
 document.body.classList.add('playing');
 story.chapters.hidden=false;
 const entry=new URLSearchParams(location.search).get('memory');
 if(TREASURES.some(t=>t.key===entry&&entry!=='cd'))requestAnimationFrame(()=>enterMemory(entry));
}
function resetView(){
  if(gate)return;
  if(!enabled)finishFly();else setView(front);
}
choose.addEventListener('click',()=>setView(viewName==='front'?cover:front));
const path=new THREE.CubicBezierCurve3(pos(cover),new THREE.Vector3(-29.9,2.45,20.68),
    new THREE.Vector3(-33.32,1.38,15.2),pos(front));
const aim=new THREE.CubicBezierCurve3(center(cover),new THREE.Vector3(-35.6,2.02,1.1),
    new THREE.Vector3(-33.55,1.99,-1.85),center(front));
function updateView(dt){
  if(!enabled){
    if(gate){
      camera.position.copy(pos(cover));camera.quaternion.copy(quat(cover));
      coverFraming();return;
    }
    travel+=dt;
    const t=clamp((travel-.35)/4.60,0,1);
    const u=t*t*t*(10+t*(-15+6*t));
    camera.position.copy(path.getPoint(u));camera.lookAt(aim.getPoint(u));
    camera.rotateZ(roll(front)*u);
    coverFraming(1-u);
    if(t===1)finishFly();
  }else{
    const k=1-Math.exp(-dt*12);
    const ease=(a,b)=>Math.abs(a-b)<.000005?b:THREE.MathUtils.lerp(a,b,k);
    for(const key of ['theta','phi','radius'])orbit[key]=ease(orbit[key],orbitGoal[key]);
    flyTarget.lerp(targetGoal,k);
    if(flyTarget.distanceToSquared(targetGoal)<1e-10)flyTarget.copy(targetGoal);
    limitSeaOrbit(orbit,flyTarget);
    currentRoll=ease(currentRoll,endRoll);
    if(camera.fov!==endFov){camera.fov=ease(camera.fov,endFov);camera.updateProjectionMatrix();}
    camera.position.setFromSpherical(orbit).add(flyTarget);
    camera.position.y=Math.max(minEyeY,camera.position.y);

    camera.lookAt(flyTarget);camera.rotateZ(currentRoll);
  }
  camera.updateMatrixWorld();
}
const canvas=renderer.domElement;
let dragging=false,dragMoved=0,lastPX=0,lastPY=0,dragPan=false;
let pointerInside=false,needsPick=true,activeId=null;
function point(e){
  const r=canvas.getBoundingClientRect();
  mouseNX=(e.clientX-r.left)*100/r.width;mouseNY=(e.clientY-r.top)*100/r.height;
  pointerInside=mouseNX>=0&&mouseNX<=100&&mouseNY>=0&&mouseNY<=100;needsPick=true;
}
function orbitBy(dx,dy){
  orbitGoal.theta-=dx*.0042;

  orbitGoal.phi-=dy*.0038;
  limitSeaOrbit(orbitGoal,targetGoal);
}
function panView(dx,dy){
  const s=2*orbitGoal.radius*Math.tan(camera.fov*Math.PI/360)/canvas.clientHeight;
  targetGoal.addScaledVector(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0),-dx*s)
    .addScaledVector(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,1),dy*s);

  // Stop downward panning at the same waterline, even from a low angle.
  targetGoal.y=Math.max(targetGoal.y,minEyeY-orbitGoal.radius*Math.cos(orbitGoal.phi));
  limitSeaOrbit(orbitGoal,targetGoal);
}
function zoom(factor){orbitGoal.radius=clamp(orbitGoal.radius*factor,.7,65);orbitBy(0,0);}
canvas.addEventListener('pointerdown',e=>{
  if(story.active||!enabled||activeId!==null)return;
  e.preventDefault();point(e);dragging=true;dragMoved=0;activeId=e.pointerId;
  lastPX=e.clientX;lastPY=e.clientY;dragPan=e.shiftKey||e.button===2;
  canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing';
});
canvas.addEventListener('pointermove',e=>{
  point(e);if(!dragging||activeId!==e.pointerId)return;
  const dx=e.clientX-lastPX,dy=e.clientY-lastPY;
  lastPX=e.clientX;lastPY=e.clientY;dragMoved+=Math.abs(dx)+Math.abs(dy);
  if(dragPan||e.shiftKey)panView(dx,dy);else orbitBy(dx,dy);
});
function endPointer(e){
  if(activeId!==e.pointerId)return;
  dragging=false;activeId=null;canvas.style.cursor='grab';needsPick=true;
}
canvas.addEventListener('pointerup',endPointer);
canvas.addEventListener('lostpointercapture',endPointer);
canvas.addEventListener('pointercancel',endPointer);
canvas.addEventListener('pointerleave',()=>{pointerInside=false;needsPick=true;});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('auxclick',e=>e.preventDefault());
let lastWheel=-Infinity,device='pad',pinching=false;
canvas.addEventListener('wheel',e=>{
  e.preventDefault();if(story.active||!enabled||pinching)return;
  const dx=e.deltaX,dy=e.deltaY,d=Math.abs(dy);
  if(e.ctrlKey){zoom(Math.exp(clamp(dy*.009,-.55,.55)));return;}
  if(e.shiftKey){panView(dx||dy,dx?dy:0);return;}
  // Latch wheel type for the whole gesture, including kinetic scrolling.
  if(e.timeStamp-lastWheel>160)device=e.deltaMode!==0||(!dx&&Number.isInteger(d)&&d>=80&&d%20===0)?'wheel':'pad';
  if(dx!==0)device='pad';
  lastWheel=e.timeStamp;
  if(device==='wheel')zoom(Math.exp(.115*Math.sign(dy)));
  else orbitBy(dx,dy);
},{passive:false});
let gestureScale=1;
canvas.addEventListener('gesturestart',e=>{e.preventDefault();pinching=true;gestureScale=e.scale;},{passive:false});
canvas.addEventListener('gesturechange',e=>{
  e.preventDefault();if(enabled)zoom(gestureScale/Math.max(e.scale,.01));gestureScale=e.scale;
},{passive:false});
canvas.addEventListener('gestureend',e=>{e.preventDefault();pinching=false;},{passive:false});
$('#zoomIn').onclick=()=>{if(enabled)zoom(.84);};
$('#zoomOut').onclick=()=>{if(enabled)zoom(1/.84);};
$('#zoomHome').onclick=resetView;
window.addEventListener('keydown',e=>{
  if(story.active)return;
  if(e.key==='0'||e.key==='Escape')resetView();
  else if(enabled&&['+','='].includes(e.key))zoom(.84);
  else if(enabled&&['-','_'].includes(e.key))zoom(1/.84);
});

/* ── 标注框：锚定在每个物件自己的旁边（跟随物件屏幕位置）── */
function placeTag(ax,ay){
  const w=stage.clientWidth,h=stage.clientHeight;
  const wPct=tagbox.offsetWidth*100/w,hPct=tagbox.offsetHeight*100/h;
  const gap=Math.min(6,52*100/w);
  const x=clamp(ax+wPct+gap<99?ax+gap:ax-wPct-gap,1,99-wPct);
  const y=clamp(ay>62?ay-hPct-3:ay+4,2,Math.max(2,98-hPct));
  tagbox.style.left=x+'%'; tagbox.style.top=y+'%';
}
// Use the visible bounds rather than Blender origins, which can lie below the model.
const itemBounds=new Map();
for(const {treas,meshes} of glowGroups){
  if(!treas)continue;
  itemBounds.set(treas,{meshes,box:new THREE.Box3()});
}
function placeItemTag(item){
  const w=stage.clientWidth,h=stage.clientHeight;
  const tw=tagbox.offsetWidth,th=tagbox.offsetHeight;
  const vp=new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const areas=[];
  let anchor;
  for(const [key,{meshes,box:bounds}] of itemBounds){
    bounds.makeEmpty();
    for(const mesh of meshes)bounds.expandByObject(mesh);
    const {min,max}=bounds.clone().applyMatrix4(vp);
    if(min.z>1||max.z< -1)continue;
    const area={l:(1+min.x)*w/2,r:(1+max.x)*w/2,t:(1-max.y)*h/2,b:(1-min.y)*h/2};
    if(key===item)anchor=area;
    areas.push(area);
  }
  if(!anchor)return;
  const {l,r,t,b}=anchor, cx=(l+r-tw)/2,cy=(t+b-th)/2;
  const gap=Math.min(14,w*.028);
  const choices=[[r+gap,cy],[l-gap-tw,cy],[cx,t-gap-th],[cx,b+gap]];
  let best=Infinity;
  for(const [left,top] of choices){
    const x=clamp(left,7,w-tw-7),y=clamp(top,7,h-th-7);
    let score=Math.abs(x-left)+Math.abs(y-top);
    for(const a of areas){
      const dx=Math.max(0,Math.min(x+tw,a.r+5)-Math.max(x,a.l-5));
      const dy=Math.max(0,Math.min(y+th,a.b+5)-Math.max(y,a.t-5));
      score+=dx*dy*(a===anchor?10:1);
    }
    if(score<best){
      best=score;
      tagbox.style.left=x+'px';tagbox.style.top=y+'px';
    }
    if(best===0)break;
  }
}
function showTag(sign,ax,ay){
  tagbox.classList.toggle('treasure',!!sign.treas);
  const collectedAlready=sign.treas&&collected.has(sign.treas.key);
  tagbox.classList.toggle('collected',!!collectedAlready);
  tbNum.textContent=sign.num.split(' / ')[0]; tbTitle.textContent=sign.title; tbBody.textContent=sign.body;
  if(sign.treas){
    tbFound.textContent=sign.treas.key!=='cd'?(collectedAlready?'↺ REPLAY':'▶ OPEN MEMORY'):(collectedAlready?'✓ COLLECTED':'+ COLLECT');
    tbFound.style.display='inline-block';
  }else tbFound.style.display='none';
  if(sign.treas)placeItemTag(sign.treas);
  else if(ax!==undefined)placeTag(ax,ay);
  tagbox.classList.add('show');
}
function hideTag(){ tagbox.classList.remove('show'); }

function updateCount(){
  foundNum.textContent=collected.size;
  counter.style.setProperty('--fill',100*collected.size/TOTAL+'%');
}
function refresh(){
  updateCount();
  counter.classList.toggle('all',collected.size===TOTAL);
  if(collected.size===TOTAL) setTimeout(()=>{if(story.active)revealWin=true;else win.classList.add('show');},420);
}

/* ── 悬停时用滤色混合，避免亮部叠加到纯白。
   旧方案把 material.color 向白色插值，但贴图材质的 color 本来就是白，
   白化后毫无变化 → 招牌 hover 完全不亮。叠加发光层与原材质共用贴图/颜色，
   opacity 由发光强度驱动，贴图与素色都能明显亮起来。 */
function makeGlowOverlay(m,warm){
  const orig=Array.isArray(m.material)?m.material[0]:m.material;
  if(!orig) return null;
  const om=new THREE.MeshBasicMaterial({
    map:orig.map||null,
    color:warm?0xffe790:(orig.color||new THREE.Color(1,1,1)).clone(),
    transparent:true, opacity:0,
    blending:THREE.CustomBlending,premultipliedAlpha:true,
    blendSrc:THREE.OneMinusDstColorFactor,blendDst:THREE.OneFactor,
    depthWrite:false
  });
  if(orig.vertexColors) om.vertexColors=true;
  const ov=new THREE.Mesh(m.geometry,om);
  if(m.morphTargetInfluences)ov.morphTargetInfluences=m.morphTargetInfluences;
  ov.renderOrder=2;
  m.add(ov);
  return ov;
}
function applyGlow(m,k){
  const ov=m.userData.glowOverlay;
  if(ov) ov.material.opacity=clamp(k,0,1)*0.34;
}
function setGlow(group,on){ group.goal=on?1.0:.025; }

/* ── 拾取（物件优先，其次招牌 raycast）── */
function pick(){
  if(!enabled||!pointerInside||dragging){
    for(const g of glowGroups)g.goal=g.sign?.025:0;
    hoverSign=null;hoverTreas=null;hideTag();
    if(!dragging)canvas.style.cursor='grab';
    return;
  }
  raycaster.setFromCamera(new THREE.Vector2(mouseNX/50-1,1-mouseNY/50),camera);
  // 物件 raycast（优先）
  let hits=raycaster.intersectObjects(treasureMeshes,false);
  // Allow a few screen pixels of tolerance around the narrow candy stick
  // and the edge-on disc, without enlarging their visible geometry.
  if(!hits.length){
    const r=canvas.getBoundingClientRect();
    const thin=treasureMeshes.filter(m=>{
      if(!/^T_(LOLLI|CD)/.test(m.name))return false;
      if(!m.geometry.boundingSphere)m.geometry.computeBoundingSphere();
      const sphere=m.geometry.boundingSphere.clone().applyMatrix4(m.matrixWorld);
      const margin=16*camera.position.distanceTo(sphere.center)*Math.tan(camera.fov*Math.PI/360)/r.height;
      sphere.radius+=margin;
      return raycaster.ray.intersectsSphere(sphere);
    });
    if(thin.length)for(const [dx,dy] of [[4,0],[-4,0],[0,-5],[0,5],[7,0],[-7,0]]){
      raycaster.setFromCamera(new THREE.Vector2(mouseNX/50-1+2*dx/r.width,1-mouseNY/50-2*dy/r.height),camera);
      hits=raycaster.intersectObjects(thin,false);
      if(hits.length)break;
    }
    if(!hits.length)raycaster.setFromCamera(new THREE.Vector2(mouseNX/50-1,1-mouseNY/50),camera);
  }
  let treas=null;
  if(hits.length){
    const nm=hits[0].object.name;
    treas=TREASURES.find(t=>nm===t.root||nm.startsWith(t.root+'_'))||null;
  }
  // 招牌 raycast
  let sign=null, signScreen=null;
  if(!treas){
    const allSignMeshes=[]; for(const sm of signMeshes) allSignMeshes.push(...sm.meshes);
    const sh=raycaster.intersectObjects(allSignMeshes,false);
    if(sh.length){
      const nm=sh[0].object.name;
      const sm=signMeshes.find(s=>s.meshes.some(m=>m.name===nm||nm.startsWith(m.name)));
      if(sm){ sign=sm.sign; const v=sh[0].point.clone().project(camera);
        signScreen=[clamp(v.x*50+50,1,99), clamp(-v.y*50+50,1,99)]; }
    }
  }
  // 招牌 glow 状态
  if(sign && hoverSign!==sign){
    if(hoverSign) setGlowBySign(hoverSign,false);
    setGlowBySign(sign,true);
  } else if(!sign && hoverSign){
    setGlowBySign(hoverSign,false);
  }
  hoverTreas=treas; hoverSign=sign;
  canvas.style.cursor=treas?'pointer':'grab';
  if(treas){
    showTag({...treas,treas});
    const g=glowGroups.find(g=>g.treas===treas);
    for(const other of glowGroups)if(other.treas)other.goal=other===g?.9:0;
  } else {
    for(const g of glowGroups) if(g.treas) g.goal=0;
  }
  if(treas){} else if(sign){
    let ax,ay;
    if(signScreen){ ax=signScreen[0]; ay=signScreen[1]; }
    showTag({num:sign.num,title:sign.title,body:sign.body},ax,ay);
  }
  else hideTag();
}
function setGlowBySign(sign,on){
  const g=glowGroups.find(g=>g.sign===sign);
  if(g) setGlow(g,on);
}

/* ── 点击收集（拖动后松手不算点击）── */
let revealWin=false;
const story=memories({street:scene,camera,renderer,map:skyTex,items:treasureMeshes,finish:key=>{
  needsPick=true;pointerInside=false;
  if(revealWin){win.classList.add('show');revealWin=false;}
}});
function enterMemory(key){
 if(!enabled||story.active||dragging||win.classList.contains('show'))return;
 if(!collected.has(key)){
  collected.add(key);updateCount();
  revealWin=collected.size===TOTAL;counter.classList.toggle('all',revealWin);
 }
 hoverTreas=hoverSign=null;hideTag();canvas.style.cursor='grab';
 for(const g of glowGroups){g.goal=g.sign?.025:0;g.intensity=g.goal;for(const m of g.meshes)applyGlow(m,g.goal);}
 story.open(TREASURES.find(t=>t.key===key));
}
const more=$('#moreMemories'),list=$('#memoryList');
function menu(open){list.hidden=!open;more.setAttribute('aria-expanded',String(open));}
more.onclick=()=>menu(list.hidden);
for(const b of list.querySelectorAll('button'))b.onclick=()=>{
 menu(false);more.focus({preventScroll:true});enterMemory(b.dataset.episode);
};
document.addEventListener('pointerdown',e=>{if(!story.chapters.contains(e.target))menu(false);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!list.hidden){menu(false);more.focus();}});
canvas.addEventListener('click',e=>{
  if(!enabled||e.shiftKey)return;
  point(e);pick();
  if(!hoverTreas)return;
  if(dragMoved>8) return;   // 刚拖动完，不视为点击
  if(hoverTreas.key!=='cd'){enterMemory(hoverTreas.key);return;}
  if(collected.has(hoverTreas.key)) return;
  collected.add(hoverTreas.key);
  updateCount();
  counter.classList.toggle('all',collected.size===TOTAL);
  tbFound.textContent='✓ COLLECTED';
  tagbox.classList.add('collected');
  if(collected.size===TOTAL) setTimeout(()=>{if(story.active)revealWin=true;else win.classList.add('show');},420);
});
$('#closeWin').addEventListener('click',()=>win.classList.remove('show'));
$('#replay').addEventListener('click',()=>{
  collected.clear();
  updateCount(); counter.classList.remove('all');
  win.classList.remove('show'); hideTag();
});

/* ── 渲染循环（定格姿态 + 可拖动环绕 + 拾取 + 发光动画）── */
layout();
let start=null,lastCoverFrame=-Infinity;
const pickMatrix=new THREE.Matrix4();
let lastMotionPick=-Infinity;
function tick(now){
  requestAnimationFrame(tick);
  if(start===null)start=now;
  if(gate&&now-lastCoverFrame<32)return;
  lastCoverFrame=now;
  const dt=Math.min(clock.getDelta(),.1),t=(now-start)/1000;
  if(story.active&&story.tick(dt))return;
  if(!story.active)updateView(dt);
  animateArrows(t);floatStreet(t);sky.position.copy(camera.position);
  if(!story.active)moveItems(dt,hoverTreas,dragging&&dragMoved<8);
  if(enabled&&!story.active){
    // A moving prop can cross a stationary pointer. Keep click picking exact.
    if(needsPick||!pickMatrix.equals(camera.matrixWorld)||(pointerInside&&!dragging&&t-lastMotionPick>.09)){
      lastMotionPick=t;
      pick();needsPick=false;pickMatrix.copy(camera.matrixWorld);
    }
    // 发光动画（颜色增亮版）
    for(const g of glowGroups){
      g.intensity+=(g.goal-g.intensity)*Math.min(1,dt*6);
      let k=g.intensity;
      if(g.sign){
        // 招牌：底亮 + hover 增强带闪烁
        k=g.intensity*(0.8+0.2*Math.sin(t*13));
      } else {
        // 物件保持稳定的柔光，外沿轻微呼吸。
        k=g.intensity*.63;
      }
      for(const m of g.meshes) applyGlow(m,k);
    }
  }
  sparkle(t,dt,hoverTreas);
  ocean(t);
  renderer.render(scene,camera);
  if(!story.active)drawHalo(t);
}
window.__stage='first-view';
updateView(0);sky.position.copy(camera.position);
if(light){await renderer.compileAsync(scene,camera);await yieldPaint();}
ocean(0);
if(light)await yieldPaint();
renderer.render(scene,camera);
window.__stage='ready';
$('#ldPct').textContent='100%';$('#ldFill').style.width='100%';
clock.start();
$('#loader').classList.add('off');
if(opening)opening.ready(()=>{
  gate=false;
  if(opening.reduced)finishFly();
});
requestAnimationFrame(tick);
window.__ready=true;
