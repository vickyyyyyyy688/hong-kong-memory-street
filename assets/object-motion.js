import * as T from 'three';

const {sin,cos}=Math, smooth=T.MathUtils.smoothstep;
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const beat=(t,center,width)=>Math.exp(-(((t-center)/width)**2));

// Centers and local horizontal, vertical and outward axes of the two eyes
// in the exported mesh. The eyelids follow the cheeks in 3D as the head turns.
const eyes=[
  [.496,.254,-.525, .633,.468,.617, -.564,.825,-.048, .531,.318,-.786],
  [.789,.329,.129, .022,-.272,.962, -.391,.884,.258, .920,.382,.087]
];
function eyelid(out,j,x,y,z){
  for(const e of eyes){
    const a=x-e[0],b=y-e[1],c=z-e[2];
    if(a*a+b*b+c*c>.09)continue;
    const h=a*e[3]+b*e[4]+c*e[5],v=a*e[6]+b*e[7]+c*e[8],n=a*e[9]+b*e[10]+c*e[11];
    const weight=(1-smooth(Math.abs(h),.152,.212))*(1-smooth(Math.abs(v),.123,.212))*(1-smooth(Math.abs(n),.058,.128));
    // Ease the dark area into a curved lash and take the roundness out of the lid.
    const dv=(-.883*v-.004-1.36*h*h)*weight, dn=(-.89*n-.009-1.5*h*h)*weight;
    for(let k=0;k<3;k++)out[j+k]=dv*e[6+k]+dn*e[9+k];
  }
}
function close(t,at){
  return smooth(t,at-.105,at)*(1-smooth(t,at+.042,at+.196));
}
function blink(time){
  const t=time%13.6;
  return close(t,1.85)+close(t,3.4)+close(t,3.76)+close(t,5.84)+close(t,8.72)+close(t,11.07)+close(t,12.66);
}


// CJ7 is a single textured mesh in both exports. Build four relative poses
// once, in its own coordinates. The tuft bends at its stem.
function preparePuppet(mesh){
  const g=mesh.geometry, p=g.attributes.position;
  const tip=new Float32Array(p.count*3),feet=new Float32Array(p.count*3),tuck=new Float32Array(p.count*3);
  const lids=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),j=3*i;
    eyelid(lids,j,x,y,z);
    const stem=smooth(y,.69,.89)*(1-smooth(Math.abs(x+.345),.125,.245));
    tip[j]=-.112*stem;
    tip[j+1]=(x+.34)*.32*stem;
    const foot=(1-smooth(y,-.91,-.57))*(1-smooth(x,.31,.57));
    const side=Math.tanh((x+.24)*5);
    feet[j]=.056*foot;
    feet[j+1]=.105*side*foot;
    feet[j+2]=-.115*side*foot;
    tuck[j]=-.092*side*foot;
    tuck[j+1]=.155*foot;
    tuck[j+2]=-.22*z*foot;
  }
  g.morphTargetsRelative=true;
  g.morphAttributes.position=[tip,feet,tuck,lids].map(data=>new T.BufferAttribute(data,3));
  mesh.updateMorphTargets();
}

// A small preparatory dip, a long leap with a quick echo, then a curious look.
function leap(t,at,duration){
  const u=T.MathUtils.clamp((t-at)/duration,0,1);
  const a=4*u*(1-u);
  return a*smooth(u,0,.13)*(1-smooth(u,.84,1));
}
function performancePose(target,t){
  const s=t%6.8, a=leap(s,.48,1.32), b=leap(s,1.96,.76), c=leap(s,4.22,1.56);
  const dip=beat(s,.43,.145)+.84*beat(s,1.84,.13)+.5*beat(s,2.76,.105)
           +.86*beat(s,4.17,.145)+beat(s,5.81,.15);
  const jump=a+.46*b+.86*c, look=beat(s,3.39,.42);
  const stride=(a-b-c);
  target.x=.066*stride+.018*sin(2.1*t);
  target.y=.26*jump-.062*dip+.038*sin(2.54*t);
  target.z=.30*a+.16*b+.44*c+.076*look;
  target.roll=.148*stride+.052*sin(2.7*t)+.205*look-.077*dip;
  target.turn=.19*sin(t*1.68)+.24*c-.1*a+.23*look;
  target.nod=.083*cos(3.45*t)+.112*dip-.097*jump;
  target.stretch=.048*jump-.092*dip+.013*sin(3.4*t);
  target.tip=.49*sin(6.3*t-.8)+.37*sin(12.2*t)*dip-.28*stride;
  target.kick=(.24+.72*jump)*sin(9.1*t);
  target.tuck=.72*dip+.41*jump;
  return target;
}

function flex(mesh,pose,time){
  const m=mesh.morphTargetInfluences;
  m[0]=pose.tip;m[1]=pose.kick;m[2]=pose.tuck;m[3]=blink(time);
}

export function streetMotion(treasures,items){
  const pose={},rotation=new T.Euler(0,0,0,'YXZ'),delta=new T.Quaternion(),offset=new T.Vector3();
  const actors=[];
  for(const item of items){
    if(item.key==='cd')continue;
    const body=treasures.getObjectByName(item.root),mesh=body.getObjectByProperty('isMesh',true);
    const pivot=mesh.position.clone();
    if(item.key==='lolli')pivot.y*=.34;
    const center=pivot.clone().applyMatrix4(body.matrix);
    actors.push({body,mesh,key:item.key,pivot,center,scale:body.scale.clone(),q:body.quaternion.clone(),time:0,attention:0});
    if(item.key==='cj7')preparePuppet(mesh);
  }
  let gazeTime=0;
  return (dt,hover,holding)=>{
    gazeTime+=dt; // Keep blinking when body motion pauses on hover.
    for(const actor of actors){
      const {body,mesh,key,scale,q,pivot,center}=actor;
      const selected=hover?.key===key;
      actor.attention+=((selected?1:0)-actor.attention)*(1-Math.exp(-dt*9));
      // Stop on a pointer press, ease into a slower hover, then continue in phase.
      if(!holding&&!reduce.matches)actor.time+=dt*(1-.96*actor.attention);
      const t=actor.time;
      let dx=0,dy=0,dz=0,pitch=0,turn=0,roll=0,stretch=0;
      if(key==='cj7'){
        const p=performancePose(pose,t);
        dx=p.x;dy=p.y;dz=p.z;pitch=p.nod;stretch=p.stretch;
        // Face the viewer for a beat when the pointer meets the puppet.
        turn=.14+p.turn*(1-.7*actor.attention)+.20*actor.attention;
        roll=p.roll*(1-.58*actor.attention)-.115*actor.attention;
        flex(mesh,p,gazeTime);
      }else if(key==='ticket'){
        dy=.058*sin(1.72*t+.38);roll=.103*sin(1.72*t-.72);pitch=.16*sin(2.3*t);turn=.13*cos(1.12*t);
      }else if(key==='rice'){
        dy=.044*sin(1.44*t+2.4);turn=.108*sin(1.24*t);roll=.029*sin(1.44*t+1.3);
      }else if(key==='lolli'){
        dy=.043*sin(1.84*t-1.3);roll=.153*sin(2.09*t+.43);turn=.22*sin(1.28*t);
      }else if(key==='can'){
        dy=.065*sin(1.36*t+.84);turn=.32*sin(1.12*t-.6);roll=.077*sin(1.36*t-.7);
      }
      if(reduce.matches){
        dx=dy=dz=pitch=turn=roll=stretch=0;
        if(key==='cj7')mesh.morphTargetInfluences.fill(0);
      }
      body.quaternion.copy(q).premultiply(delta.setFromEuler(rotation.set(pitch,turn,roll)));
      body.scale.copy(scale);
      if(stretch){
        body.scale.y*=1+stretch;
        const widen=1/Math.sqrt(1+stretch);
        body.scale.x*=widen;body.scale.z*=widen;
      }
      body.position.copy(center).sub(offset.copy(pivot).multiply(body.scale).applyQuaternion(body.quaternion));
      body.position.x+=dx;body.position.y+=dy;body.position.z+=dz;
      body.updateMatrixWorld(true);
    }
  };
}

// The close-up keeps a smaller arc to leave room for the captions and stars.
export function memoryPuppet(group){
  const mesh=group.children[0],scale=group.scale.x,pose={};
  return (t,p,state)=>{
    if(reduce.matches){
      group.position.set(0,.46+.25*p,0);group.rotation.set(0,.39,0);
      group.scale.setScalar(scale);mesh.morphTargetInfluences.fill(0);return;
    }
    const v=performancePose(pose,Math.max(0,t-1.04)),burst=p===1?leap(state.after,0,1.06):0;
    group.position.set(v.x*2.1,.40+.30*p+v.y*1.46+.29*burst,.55*v.z);
    group.rotation.set(v.nod*.68-.11*burst,.39+v.turn*.82,.76*v.roll-.13*burst,'YXZ');
    const stretch=1+v.stretch*.62;
    group.scale.set(scale/Math.sqrt(stretch),scale*stretch,scale/Math.sqrt(stretch));
    flex(mesh,v,t-1.04);
  };
}

