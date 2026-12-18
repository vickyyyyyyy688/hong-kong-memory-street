import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function paint(w,h,fn){
 const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}
export function basic(color,more={}){
 return new T.MeshBasicMaterial({color,toneMapped:false,...more});
}
export function add(parent,geo,mat,x=0,y=0,z=0){
 const o=new T.Mesh(geo,mat);o.position.set(x,y,z);parent.add(o);return o;
}
const box=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,12,8);
function block(parent,m,x,y,z,w,h,d){
 const o=add(parent,box,m,x,y,z);o.scale.set(w,h,d);return o;
}
function ball(parent,m,x,y,z,w,h=w,d=w){
 const o=add(parent,sphere,m,x,y,z);o.scale.set(w,h,d);return o;
}
// Batch the static architecture by material; the windows switch off in separate sections.
function batch(root){
 const bins=new Map();
 for(const child of [...root.children]){
  child.updateMatrix();
  const geo=child.geometry.clone().applyMatrix4(child.matrix);
  if(!bins.has(child.material))bins.set(child.material,[]);
  bins.get(child.material).push(geo);root.remove(child);
 }
 for(const [mat,gs] of bins){
  const joined=mergeGeometries(gs.map(g=>g.index?g.toNonIndexed():g));
  add(root,joined,mat);
  for(const g of gs)g.dispose();
 }
}
function panel(p,map,x,y,z,w,h){
 return add(p,new T.PlaneGeometry(w,h),basic(0xffffff,{map,transparent:true}),x,y,z);
}
// Preserve the brushwork of the traditional 珍寶海鮮舫 signs even on devices without Chinese fonts.
const signs=new Map([1320,420].map(w=>{
 const image=new Image();image.src=new URL('./jumbo-'+w+'.png',import.meta.url).href;
 return [w,image];
}));
export function restaurant(){
 const g=new T.Group(),lights=[],mats=[];
 const mat=color=>{const m=basic(color,{side:T.DoubleSide});mats.push(m);return m};
 const rose=mat(0xc92f61),plum=mat(0x69214e),dark=mat(0x412b70),jade=mat(0x007f81),aqua=mat(0x57d9d3);
 const amber=mat(0xffb636),gold=mat(0xffde7c),lilac=mat(0xbb92e4),porcelain=mat(0xfff6d9);
 const lamp=Array.from({length:12},(_,i)=>mat([0xffed9b,0xffb759,0xff91aa,0xfff8d2][i%4]));
 const b=(m,...a)=>block(g,m,...a);
 function roof(cx,y,z,w,d,h){
  const curve=(u,v)=>y+h*(1-v)+.39*h*Math.pow(Math.abs(u),5)*(.5+v);
  for(const side of [1,-1]){
   const vs=[],idx=[];
   for(let j=0;j<=4;j++)for(let k=0;k<=40;k++){
    const u=k/20-1,v=j/4;
    vs.push(cx+u*w*(.39+.11*v),curve(u,v),z+side*d*.5*v);
    const n=j*41+k;if(j&&k)idx.push(n,n-1,n-42,n,n-42,n-41);
   }
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vs,3));geo.setIndex(idx);
   geo.computeVertexNormals();geo.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(vs.length/3*2),2));
   add(g,geo,jade);
   for(let i=-20;i<=20;i++){
    const u=i/20;
    b(i%5===0?gold:aqua,cx+u*w*.5,curve(u,1),z+side*d*.5,w/39,.072,.08).rotation.z=2.5*h*Math.pow(u,5)/w;
    if(side>0){
     const from=new T.Vector3(cx+u*w*.39,curve(u,0)+.015,z);
     const to=new T.Vector3(cx+u*w*.50,curve(u,1)+.015,z+d*.5);
     const line=to.clone().sub(from),mid=from.lerp(to,.5);
     b(i%4?dark:gold,...mid.toArray(),.025,.03,line.length()).quaternion.setFromUnitVectors(new T.Vector3(0,0,1),line.normalize());
    }
   }
  }
  b(gold,cx,y+h+.04,z,.8*w,.077,.085);
  for(const s of [-1,1])ball(g,amber,cx+s*w*.5,y+.64*h,z+d*.5,.085);
 }
 function lantern(x,y,z,k){
  b(amber,x,y+.16,z,.026,.27,.025);ball(g,rose,x,y,z,.135,.165,.135);
  ball(g,lamp[k%12],x,y,z+.055,.094,.135,.104);b(gold,x,y-.186,z,.026,.105,.026);
 }

 // Long low hull, three galleries, and a two-storey pagoda over the central entrance.
 b(jade,0,.16,0,19.5,.34,4.55);b(gold,0,.32,0,19.55,.07,4.66);
 const glass=mat(0x446895);
 function gallery(w,y,z,n,h){
  const dx=w/n;
  b(dark,0,y+h/2,0,w,h,2*z);
  for(let i=0;i<n;i++){
   const x=(i+.5)*dx-w/2;
   b(rose,x-dx/2,y+h/2,z+.045,.086,h,.115);
   b(gold,x-dx/2,y+h*.81,z+.05,.123,.09,.16);
   b(glass,x,y+.5*h,z+.04,dx-.124,.77*h,.07);
   for(const side of [-1,1]){
    b(lamp[(i*5+Math.round(y*3)+(side>0?1:0))%12],x+side*dx*.215,y+h*.46,z+.084,.38*dx,.52*h,.016);
    b(plum,x+side*dx*.215,y+.51*h,z+.102,.379*dx,.029,.025);
   }
   b(jade,x,y+.855*h,z+.072,dx-.09,.136,.085);
   for(let k=-1;k<2;k++)b(k?amber:porcelain,x+k*.22*dx,y+.85*h,z+.129,.078,.078,.017).rotation.z=.785;
   b(porcelain,x,y+.11,z+.12,dx,.092,.07);
   if(w>10&&i%4===1)lantern(x,y+.78*h,z+.33,i);
  }
  b(gold,0,y+h-.09,z+.135,w,.039,.085);
  b(rose,0,y+.015,z+.135,w,.068,.13);
 }
 for(let j=0;j<3;j++){
  const y=.41+j*1.065,z=1.97-j*.028,w=18.94-j*.08;
  gallery(w,y,z,24,1.06);
  roof(0,y+1.015,0,w+.59,z*2+1.07,.24);
  b(rose,0,y+.98,z+.49,w+.52,.075,.067);
  for(let i=-38;i<=38;i++)ball(g,porcelain,i*w/76,y+.98,z+.55,.028);
 }
 for(const y of [.35,3.65]){
  const z=y<1?2.49:2.28;
  for(let j=0;j<2;j++)b(j?gold:rose,0,y+.10+j*.19,z,19.43,.047,.06);
  for(let i=-22;i<=22;i++){
   b(rose,i*.437,y+.16,z,.051,.34,.063);
   ball(g,porcelain,i*.437,y+.352,z,.043);
  }
 }
 gallery(15.03,3.70,1.32,21,.64);roof(0,4.3,0,15.84,3.43,.39);
 gallery(4.51,4.39,1.66,7,.76);roof(0,5.12,0,5.57,4.34,.52);
 gallery(3.18,5.19,1.31,6,.76);roof(0,5.94,0,4.37,3.62,.64);
 roof(0,6.31,0,2.01,2.01,.42);
 b(rose,0,6.95,0,.047,.77,.05);ball(g,gold,0,6.92,0,.097,.16,.097);
 for(const side of [-1,1]){
  const x=side*8.74;
  b(rose,x,3.89,0,1.08,.58,3.14);roof(x,4.14,0,1.92,3.58,.43);
  for(let k=0;k<3;k++)b(lamp[k+2],x-.35+k*.35,3.89,1.59,.23,.34,.03);
  // Elaborate street-side dragon pillars and globe lights on the landing.
  b(rose,side*1.54,1.53,2.66,.25,2.32,.28);
  for(let j=0;j<33;j++)ball(g,j%3?gold:amber,side*(1.54+.126*Math.sin(j*.53)),.51+.067*j,2.8+.117*Math.cos(j*.53),.069);
  for(let j=0;j<4;j++){
   const x=side*(2.05+2.12*j);
   b(amber,x,.715,2.53,.046,.735,.054);
   ball(g,porcelain,x,1.108,2.53,.075);
   for(let k of [-1,1])ball(g,porcelain,x+.098*k,1.014,2.53,.068);
  }
 }
 b(plum,0,1.45,2.29,3.12,2.02,.74);
 b(dark,0,1.03,2.7,1.8,1.32,.133);
 for(const side of [-1,1]){
  for(let i=0;i<6;i++)b(i%2?amber:rose,side*1.161,.58+i*.192,2.75,.39,.173,.11);
  lantern(side*.56,1.47,2.91,4);
 }
 roof(0,2.62,1.98,4.88,2.78,.54);
 for(let j=0;j<5;j++)b(j%2?rose:porcelain,0,.39-j*.07,2.78+j*.147,2.13,.09,.20);
 // Open frames support the two different rooftop signs.
 function frame(x,y,w,h){
  for(let i=0;i<=4;i++)b(dark,x+w*(i/4-.5),y,.42,.028,h,.027);
  for(let i=0;i<=3;i++)b(dark,x,y+h*(i/3-.5),.42,w,.024,.028);
  for(const k of [-1,1])b(glass,x,y,.425,Math.hypot(w,h),.03,.03).rotation.z=k*Math.atan2(h,w);
 }
 frame(-4.6,4.98,3.32,1.14);frame(4.5,5.44,1.59,2.24);
 batch(g);
 function signboard(w,h,x,y,z,width,height,draw){
  const image=signs.get(w);
  const tex=paint(w,h,c=>image?.naturalWidth?c.drawImage(image,0,0):draw(c));
  if(image&&!image.naturalWidth)image.addEventListener('load',()=>{
    const ctx=tex.image.getContext('2d');ctx.clearRect(0,0,w,h);ctx.drawImage(image,0,0);tex.needsUpdate=true;
  },{once:true});
  const obj=panel(g,tex,x,y,z,width,height);obj.material.alphaTest=.035;mats.push(obj.material);
 }
 signboard(1320,342,0,2.15,2.922,3.56,.92,c=>{
  c.fillStyle='#ffc755';c.fillRect(0,0,1320,342);c.fillStyle='#951a36';c.fillRect(13,13,1294,316);
  c.strokeStyle='#ec8153';c.lineWidth=6;c.strokeRect(28,28,1264,286);
  c.fillStyle='#fff3a8';c.textAlign='center';c.font='900 191px "Kaiti TC","STKaiti","Songti TC",serif';
  c.shadowColor='#ff932a';c.shadowBlur=10;c.fillText('舫 鮮 海 寶 珍',660,184,1190);
  c.font='bold 62px Helvetica,Arial,sans-serif';c.fillText('JUMBO FLOATING RESTAURANT',660,292,1182);
 });
 signboard(1200,340,-4.6,5.18,.53,3.75,1.03,c=>{
  c.textAlign='center';c.font='1000 300px Helvetica,Arial,sans-serif';c.lineWidth=25;c.strokeStyle='#075350';c.strokeText('JUMBO',600,278,1108);
  c.lineWidth=10;c.strokeStyle='#baffc4';c.strokeText('JUMBO',600,278,1108);c.fillStyle='#16cd9e';c.fillText('JUMBO',600,278,1108);
 });
 signboard(420,790,4.5,5.615,.54,1.37,2.43,c=>{
  c.textAlign='center';c.font='900 359px "Kaiti TC","STKaiti","Songti TC",serif';
  for(let i=0;i<2;i++){
   c.lineWidth=33;c.strokeStyle='#8f274b';c.strokeText('珍寶'[i],210,327+i*374);
   c.lineWidth=18;c.strokeStyle='#fff2c0';c.strokeText('珍寶'[i],210,327+i*374);
   c.fillStyle='#fb4261';c.fillText('珍寶'[i],210,327+i*374);
  }
 });
 for(const m of mats){m.transparent=true;m.depthWrite=true;m.userData.orig=m.color.clone();}
 const glow=paint(128,128,c=>{const gr=c.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'#fff3bacc');gr.addColorStop(.32,'#ffbd7255');gr.addColorStop(1,'#ff789000');c.fillStyle=gr;c.fillRect(0,0,128,128)});
 for(let i=-8;i<=8;i++){
  const o=new T.Sprite(new T.SpriteMaterial({map:glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  o.position.set(i*1.06,1.53+(i%2===0?1.21:0),3.07);o.scale.setScalar(1.52);g.add(o);lights.push(o);
 }
 const cold=new T.Color(0x655a99);
 return {obj:g,light(fade,opacity){
  g.visible=opacity>.008;
  for(const m of mats){m.opacity=opacity;m.color.copy(m.userData.orig).lerp(cold,fade*.42);}
  lamp.forEach((m,i)=>m.color.copy(m.userData.orig).lerp(cold,T.MathUtils.smoothstep(fade,i*.065,.25+i*.065)));
  lights.forEach((o,i)=>o.material.opacity=opacity*.45*(1-T.MathUtils.smoothstep(fade,(i%6)*.12,.36+(i%6)*.12)));
 }};
}
