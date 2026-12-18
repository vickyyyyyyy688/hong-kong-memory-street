import * as T from 'three';
import {memoryPuppet} from './object-motion.js?v=hop2';
import {add,basic,paint} from './objects.js?v=jumbo3';
const smooth=T.MathUtils.smoothstep,pi=Math.PI;
// Reuse the archive meshes without moving or cutting the originals.
function prop(items,name,size,angle=0){
 const src=items.find(o=>o.name.startsWith('T_'+name));
 const group=new T.Group(),copy=add(group,src.geometry,src.material);
 src.updateWorldMatrix(true,false);
 src.matrixWorld.decompose(copy.position,copy.quaternion,copy.scale);
 if(angle)copy.quaternion.setFromAxisAngle(new T.Vector3(0,1,0),angle);
 copy.position.set(0,0,0);
 const box=new T.Box3().setFromObject(copy,true);
 copy.position.sub(box.getCenter(new T.Vector3()));
 group.scale.setScalar(size/Math.max(...box.getSize(new T.Vector3()).toArray()));
 return group;
}
function pieces(candy){
 const original=candy.children[0],g=original.geometry,v=g.attributes.position;
 const box=new T.Box3().setFromBufferAttribute(v),bins=[[],[],[]];
 // Split the triangles along a jagged seam, preserving original UVs and normals.
 const ix=i=>g.index?g.index.getX(i):i;
 for(let i=0;i<(g.index?.count??v.count);i+=3){
  const a=ix(i),b=ix(i+1),c=ix(i+2);
  const y=((v.getY(a)+v.getY(b)+v.getY(c))/3-box.min.y)/(box.max.y-box.min.y);
  const x=((v.getZ(a)+v.getZ(b)+v.getZ(c))/3-box.min.z)/(box.max.z-box.min.z);
  bins[y<.545?2:x<.5+.065*Math.sin(y*36)?0:1].push(a,b,c);
 }
 candy.remove(original);
 return bins.map(indices=>{
  const geo=new T.BufferGeometry();geo.setIndex(indices);
  for(const [key,value] of Object.entries(g.attributes))geo.setAttribute(key,value);
  const part=new T.Group(),mesh=original.clone(false);mesh.geometry=geo;part.add(mesh);candy.add(part);return part;
 });
}
function ferry(scene){
 const boat=new T.Group();scene.add(boat);
 const box=new T.BoxGeometry(),jade=basic(0x117571),cream=basic(0xfff4d8),rose=basic(0xfa5b89),navy=basic(0x26325e),gold=basic(0xffce63);
 const b=(m,x,y,z,w,h,d)=>{const o=add(boat,box,m,x,y,z);o.scale.set(w,h,d);return o;};
 const outline=new T.Shape();outline.moveTo(-4.15,.87);outline.lineTo(-3.43,-.15);outline.lineTo(3.43,-.15);outline.lineTo(4.15,.87);outline.closePath();
 add(boat,new T.ExtrudeGeometry(outline,{depth:1.95,bevelEnabled:false}),jade,0,0,-.975);
 b(rose,0,.16,0,7.36,.105,2);b(cream,0,.8,0,8.25,.125,2.1);
 for(let j=0;j<2;j++){
  const w=j?6.75:7.33,y=.86+j*.81;
  b(j?cream:jade,0,y+.34,0,w,.72,1.84);
  b(j?jade:cream,0,y+.756,0,w+.44,.135,2.22);
  for(let i=-7;i<=7;i++)b(i%3===0?gold:navy,i*(w/15.4),y+.39,.94,w/18,.43,.06);
  for(const sign of [-1,1])b(navy,sign*w*.501,y+.39,0,.03,.42,1.35);
  b(j?rose:cream,0,y+.11,1.061,w+.11,.044,.05);
 }
 for(const i of [-1,1]){
  b(cream,i*2.43,2.67,0,1.09,.5,1.6);b(navy,i*2.43,2.71,.81,.87,.27,.04);
  b(jade,i*2.43,2.955,0,1.31,.10,1.91);
  add(boat,new T.TorusGeometry(.19,.05,8,30),rose,i*2.55,1.68,1.17);
 }
 b(navy,0,2.86,0,.59,.78,.68);b(gold,0,3.02,0,.61,.15,.69);
 b(cream,1.24,3.17,0,.055,1.48,.06);b(rose,.9,3.69,0,.68,.35,.048);
 return boat;
}
export function moments(scene,props,items,spark){
 const dog=prop(items,'CJ7',3.04),can=prop(items,'CAN',2.62),ticket=prop(items,'TICKET',2.94,-pi/2),candy=prop(items,'LOLLI',3.6,pi/2);
 const parts=pieces(candy),boat=ferry(scene);
 const wake=new T.Group();scene.add(wake);
 const foam=basic(0xfff9e5,{transparent:true,depthWrite:false});
 for(let i=0;i<42;i++){
  const ring=add(wake,new T.RingGeometry(.96,1,28,1,.35,2.42),foam);
  ring.rotation.x=-Math.PI/2;
 }
 const playDog=memoryPuppet(dog);
 const models={cj7:dog,can,ticket,lolli:candy};
 props.add(...Object.values(models));
 const stars=new T.Group(),pages=new T.Group();props.add(stars,pages);
 const glint=paint(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#fffde9');g.addColorStop(.26,'#ffe773d9');g.addColorStop(1,'#ffae2100');c.fillStyle=g;c.fillRect(0,0,128,128);
  c.drawImage(spark.image,0,0);
 });
 const starMat=new T.SpriteMaterial({map:glint,depthWrite:false,toneMapped:false});
 for(let i=0;i<78;i++)stars.add(new T.Sprite(starMat));
 for(let i=0;i<7;i++){
  const map=paint(256,284,c=>{
   c.fillStyle='#f44b92';c.fillRect(0,0,256,284);c.fillStyle='#fff7d7';c.fillRect(7,76,242,201);
   c.textAlign='center';c.font='bold 45px Helvetica';c.fillText(i===6?'MAY':'APR',128,54);
   c.fillStyle='#522659';c.font='bold 146px Helvetica';c.fillText(i===6?'01':25+i,128,227);
  });
  add(pages,new T.PlaneGeometry(.84,.93),basic(0xffffff,{map,transparent:true,side:T.DoubleSide}));
 }
 const ray=new T.Raycaster();
 function hit(x,y,eye){
  ray.setFromCamera({x,y},eye);
  return parts.findIndex(part=>ray.intersectObject(part,true).length);
 }
 function frame(state,p,t,camera,eye){
  const {key,choice}=state;
  for(const [id,obj] of Object.entries(models))obj.visible=key===id;
  boat.visible=key==='ticket';wake.visible=boat.visible&&!!choice;pages.visible=key==='can';stars.visible=key!=='rice';
  if(!stars.visible)return;
  const bob=Math.sin(t*1.72)*.064;
  if(dog.visible)playDog(t,p,state);
  if(can.visible){
   can.position.y=.39+bob;can.rotation.set(.13,-.35+state.page*pi*2+.12*Math.sin(t),-.1+.2*p);
   pages.children.forEach((o,i)=>{
    const a=i-6*state.page;
    o.position.set((a<0?-1:1)*(1.94+Math.abs(a)*.54),.42+Math.sin(t*1.25+i)*.17+.20*Math.abs(a),-.13*Math.abs(a));
    o.rotation.z=-a*.075;o.material.opacity=Math.max(.24,1-Math.abs(a)*.13);
    o.scale.setScalar(1.18-Math.abs(a)*.072);
   });
  }
  if(candy.visible){
   candy.position.y=.38;
   state.hit=(x,y)=>hit(x,y,eye);
   parts.forEach((part,i)=>{
    const {x,y}=state.offsets[i];part.position.set(x/candy.scale.x,y/candy.scale.x,0);
   });
  }
  if(boat.visible){
   const go=smooth(p,0,1),board=choice==='board';
   boat.position.set(-1.5+(board?9:29)*go,bob*.69,-1.4-6*go);
   boat.rotation.set(.025,-.17-.16*go,.014*Math.sin(t*1.9));boat.scale.setScalar(1.32);
   foam.opacity=.64*smooth(p,0,.17)*(1-smooth(p,.77,1));
   wake.children.forEach((ring,i)=>{
    const k=i/42,rad=.62+k*1.45;
    ring.position.set(boat.position.x-(3.7+k*16)*go,.048,boat.position.z+go*(k*4.5+Math.sin(i*.94)*1.1));
    ring.scale.set(rad*1.65,rad+.13*Math.sin(4*t+i),1);
   });
   camera.position.set(1.2+(board?9*go:0),3.12+go*.62,24-(board?13.5*go:0));
   camera.lookAt(board?go*8:0,1.07+go*1.03,-1);camera.updateMatrixWorld();
   ticket.position.set(2.89-5.75*go,1.13+.08*Math.sin(t*1.9)-.34*go,0);
   ticket.rotation.set(.03,.14*Math.sin(t*.81),-.22+.48*go);ticket.scale.setScalar(ticket.userData.fullSize*(1-go*.49));
  }
  stars.children.forEach((o,i)=>{
   const angle=i*2.4+t*(.18+.02*(i%5)),k=(i*.618)%1;
   let r=1.65+3.7*k,cy=.42,scale=.11+.26*(i%7/7);
   if(dog.visible){
    const v=smooth(p,0,.87),burst=smooth(state.after,0,1.62);
    r=r*(1-v)+(.15+.45*k)*v+burst*(1.72+4*k);cy+=1.1*v*(1-burst);
    scale*=1+.52*v;
   }else if(i>=24&&p<1){o.visible=false;return;}
   o.visible=true;o.position.set(Math.cos(angle)*r,cy+Math.sin(angle)*r*.61,(i%3-1)*.94);
   o.scale.setScalar(scale*(.76+.37*Math.sin(i+t*3)));
  });
 }
 ticket.userData.fullSize=ticket.scale.x;
 return frame;
}
