import * as T from 'three';
import {restaurant,paint,add,basic} from './objects.js?v=jumbo3';
import {moments} from './moments.js?v=jumbo3';
import {harbour} from './ocean.js?v=stories3';

const smooth=T.MathUtils.smoothstep,lerp=T.MathUtils.lerp;
function skyline(){
 return paint(4096,768,(c,w,h)=>{
  let seed=1996;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let j=0;j<2;j++){
   c.fillStyle=['#afa8e7aa','#888bdba8'][j];c.beginPath();c.moveTo(0,h);
   for(let i=0;i<=w;i+=5)c.lineTo(i,525+65*j+70*Math.cos(i*.008+j)+39*Math.cos(i*.015)+14*Math.cos(i*.052)+rand()*6);
   c.lineTo(w,h);c.fill();
  }
  for(let i=0;i<w;){
   const bw=13+rand()*44,bh=20+rand()**2*195+65*Math.sin(i/480)**2;
   const y=h-bh;
   c.fillStyle=['#628bda','#92b6ee','#6e86de','#8497de','#8faae4'][Math.floor(rand()*5)];
   c.fillRect(i,y,bw,bh);c.fillRect(i+bw*.19,y-7,bw*.55,9);
   c.fillStyle='#a8effb';c.fillRect(i+1,y,2,bh);if(rand()<.24)c.fillRect(i+bw*.5,y-30,2,30);
   c.fillStyle=rand()<.5?'#ffa5d4':'#ffe9a9';c.fillRect(i,y,bw,3);
   for(let k=5;k<bw-4;k+=8)for(let a=12;a<bh;a+=8)if(rand()<.48){
    c.fillStyle=rand()<.46?'#d0f6ff':'#ffe6bc';c.fillRect(i+k,y+a,4,4);
   }
   i+=bw+2;
  }
  c.fillStyle='#fff3b3';c.fillRect(0,h-7,w,5);
 });
}

export function createWorld(renderer,street,map,items){
 const riceMesh=items.find(o=>o.name.startsWith('T_RICE'));
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,16/9,.05,650);
 scene.environment=street.environment;scene.environmentIntensity=.5;
 scene.background=new T.Color(0x8bc9ff);
 const sky=add(scene,new T.SphereGeometry(410,80,40),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,toneMapped:false,uniforms:{clouds:{value:map},late:{value:0}},
  vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D clouds;uniform float late;varying vec2 v;
    void main(){
     float u=smoothstep(.498,.626,v.y);
     vec3 c=mix(vec3(1.,.73,.69),vec3(.044,.47,.97),pow(u,.72));
     vec3 dotCloud=texture2D(clouds,vec2(fract(.957-v.x*2.),v.y*1.34-.102)).rgb;
     c=mix(c,dotCloud,.60*smoothstep(.508,.575,v.y));
     c=mix(c,c*vec3(.68,.65,.98)+vec3(.105,.025,.06),late);
     gl_FragColor=vec4(c,1.);
     #include <colorspace_fragment>
    }`
 }));sky.renderOrder=-100;
 const city=add(scene,new T.PlaneGeometry(153,28.6875),basic(0xffffff,{map:skyline(),transparent:true}),0,14.27,-58);
 city.renderOrder=-5;
 const group=new T.Group();group.name='Street glints';scene.add(group);
 const spark=paint(128,128,c=>{
  c.translate(64,64);c.beginPath();c.moveTo(0,-62);
  for(let i=0;i<4;i++){c.quadraticCurveTo(5,-5,62,0);c.rotate(Math.PI/2)}
  c.fillStyle='#fffde4';c.shadowBlur=12;c.shadowColor='#ffb5e8';c.fill();
 });
 for(let i=0;i<42;i++){
  const s=new T.Sprite(new T.SpriteMaterial({map:spark,toneMapped:false,depthWrite:false}));
  s.position.set(40*((i*.61803)%1-.5),.6+(i*.3197%1)*10,-8+i%4);group.add(s);
 }
 const water=harbour(scene,renderer,camera,sky,null,false,true);
 const palace=restaurant();scene.add(palace.obj);
 const props=new T.Scene(),eye=new T.PerspectiveCamera(36,16/9,.05,80);eye.position.z=10;
 props.environment=street.environment;props.environmentIntensity=.72;
 props.add(new T.HemisphereLight(0xfff9fa,0xffe4f4,1.45));
 const key=new T.DirectionalLight(0xfff9da,1.8);key.position.set(-4,5,5);props.add(key);

 const rice=new T.Group();props.add(rice);
 const copy=add(rice,riceMesh.geometry,riceMesh.material);
 riceMesh.updateWorldMatrix(true,false);riceMesh.matrixWorld.decompose(copy.position,copy.quaternion,copy.scale);
 copy.position.sub(new T.Box3().setFromObject(copy).getCenter(new T.Vector3()));
 const steam=paint(128,256,c=>{
  c.filter='blur(7px)';c.lineWidth=11;c.strokeStyle='#fff9e8';
  c.beginPath();c.moveTo(57,254);c.bezierCurveTo(147,163,-18,110,85,0);c.stroke();
 });
 const wisps=[];
 for(let i=0;i<5;i++){
  const s=new T.Sprite(new T.SpriteMaterial({map:steam,toneMapped:false,transparent:true,depthWrite:false}));wisps.push(s);props.add(s);
 }
 const extras=moments(scene,props,items,spark);
 const baseTan=Math.tan(Math.PI/10);
 const propWidths={rice:1.74,cj7:.87,can:1.72,lolli:1.02,ticket:1.5};
 function fitLens(lens,aspect,minWidth){
  const fov=T.MathUtils.radToDeg(2*Math.atan(baseTan*Math.max(1,minWidth/aspect)));
  if(lens.aspect===aspect&&lens.fov===fov)return;
  lens.aspect=aspect;lens.fov=fov;lens.updateProjectionMatrix();
 }
 return (p,time,age,state)=>{
  const meal=state.key==='rice';
  const aspect=renderer.domElement.width/renderer.domElement.height;
  fitLens(camera,aspect,meal?1.51:state.key==='ticket'?1.42:1.06);
  fitLens(eye,aspect,propWidths[state.key]);
  state.dragSpan=20*Math.tan(T.MathUtils.degToRad(eye.fov/2));
  const wind=time;
  const start=1-smooth(age,.89,2.48);
  const past=meal?p:({cj7:.96,can:.13,lolli:.58,ticket:.45+.51*p})[state.key];
  const fade=smooth(past,.35,.88),vanish=smooth(past,.70,.975);
  const offset=1.25*(1-smooth(age,0,4));
  camera.position.set(3.3-2.9*past,3.38+past*.45,25+offset+past*.6);
  camera.lookAt(0,1.4-.5*past,0);camera.updateMatrixWorld();
  extras(state,p,time,camera,eye);
  sky.position.copy(camera.position);sky.rotation.y=.51+wind*.019;
  sky.material.uniforms.late.value=fade*.88;
  scene.background.set(0x8bc9ff).lerp(new T.Color(0xffbadc),fade*.33);
  group.children.forEach((o,i)=>{
   const pulse=.5+.5*Math.sin(wind*1.68+i*7.56);
   o.scale.set(.8,1,1).multiplyScalar((.19+i%5*.11)*(.76+.42*pulse));
   o.material.opacity=.45+.53*pulse;o.position.y=.48+(i*.3197%1)*10+.42*Math.sin(wind*.52+i)+2.2*past;
  });
  palace.obj.position.y=.025*Math.sin(wind*1.13);palace.obj.rotation.z=Math.sin(wind*1.26)*.003;
  // A separate exposure in the reflection pass keeps the former lights on the sea.
  if(meal)palace.light(0,1);else palace.obj.visible=false;
  water(wind,performance.now()*.001);
  if(meal)palace.light(fade,1-vanish);
  renderer.render(scene,camera);
  const end=smooth(past,.929,1)*.48;
  rice.visible=meal&&(start>.001||end>.001);
  const amount=Math.max(start,end);
  rice.rotation.set(.29+.08*Math.sin(time),-.18+.13*Math.sin(time*.51),0);
  rice.scale.setScalar(5.3*amount);
  rice.position.set(-4.18*end*2,-.28-(1-start)*1.34+.06*Math.sin(time*2),0);
  wisps.forEach((s,i)=>{
   const k=(time*.59+i*.2)%1;
   s.visible=rice.visible;s.scale.set(.45*amount,(.6+k*.9)*amount,1);
   s.position.copy(rice.position);s.position.x+=amount*(.38*(i-2)+Math.sin(i+time*1.4)*.17);
   s.position.y+=amount*(.71+k*1.37);s.material.opacity=.53*Math.sin(k*Math.PI);
  });
  if(rice.visible||!meal){
   renderer.autoClear=false;renderer.clearDepth();renderer.render(props,eye);renderer.autoClear=true;
  }
 };
}
