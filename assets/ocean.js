import * as T from 'three';

// Periodic slope field. Using integer wave vectors makes the tile seamless,
// and mipmaps remove subpixel ripples in the distance.
function slopeTile(){
  const n=256, data=new Uint8Array(n*n*4);
  let seed=1979;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const field=new Float32Array(n*n*2);
  for(let k=0;k<58;k++){
    const a=(rand()-.5)*2.65, frequency=3+rand()**1.4*31;
    const u=Math.round(Math.sin(a)*frequency),v=Math.round(Math.cos(a)*frequency);
    const offset=rand()*6.283, weight=(.75+rand()*.5)*Math.pow(9/frequency,.34)/Math.hypot(u,v);
    const lut=Float32Array.from({length:n},(_,j)=>Math.sin(j*Math.PI*2/n+offset)*weight);
    for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++){
      const wave=lut[(u*x+v*y)&255];
      field[i++]+=wave*u;
      field[i++]+=wave*v;
    }
  }
  for(let i=0;i<n*n;i++){
    data[i*4]=T.MathUtils.clamp(128+field[i*2]*11,0,255);
    data[i*4+1]=T.MathUtils.clamp(128+field[i*2+1]*9,0,255);
    data[i*4+3]=255;
  }
  const texture=new T.DataTexture(data,n,n);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.generateMipmaps=true;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.magFilter=T.LinearFilter;
  texture.anisotropy=4;
  texture.needsUpdate=true;
  return texture;
}

export function harbour(scene,renderer,camera,sky,road,keepRoad,memory=false){
  const level=memory?0:new T.Box3().setFromObject(road).min.y-.085;
  if(road)road.visible=keepRoad;
  const reflection=new T.WebGLRenderTarget(768,432);
  const mirror=new T.PerspectiveCamera(),look=new T.Vector3();
  const uniforms={
    story:{value:memory?1:0},seconds:{value:0},waves:{value:slopeTile()},image:{value:reflection.texture},
    reflectedVP:{value:new T.Matrix4()}
  };
  const material=new T.ShaderMaterial({
    uniforms,toneMapped:false,
    vertexShader:`
      uniform float seconds;
      varying vec3 world;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        vec2 xz=world.xz;
        world.y+=.026*sin(dot(xz,vec2(.75,1.89))+seconds*1.24)
                +.018*sin(dot(xz,vec2(-1.56,2.73))-seconds*1.78)
                +.009*sin(dot(xz,vec2(3.12,4.43))+seconds*2.15);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      varying vec3 world;
      uniform float seconds;
      uniform float story;
      uniform sampler2D waves,image;
      uniform mat4 reflectedVP;
      vec2 slope(vec2 p){return texture2D(waves,p).rg-vec2(128./255.);}
      void main(){
        vec3 view=normalize(cameraPosition-world);
        float dist=length(world-cameraPosition);
        vec2 p=world.xz;
        float t=seconds;
        mat2 spin=mat2(.8,.6,-.6,.8);
        vec2 a=slope(p*.087+vec2(.006,.019)*t);
        vec2 b=spin*slope(p*spin*.166+vec2(.017,-.028)*t+a*.043);
        vec2 c=slope(p*.382+vec2(-.028,.039)*t+b*.065);
        vec2 d=spin*slope(p*spin*.713+vec2(-.047,-.055)*t+c*.03);
        vec2 ripple=(a*.49+b*.35+c*.24+d*.14);
        vec3 normal=normalize(vec3(ripple.x,1.,ripple.y));
        float ndv=clamp(dot(normal,view),0.,1.);
        float fresnel=pow(1.-ndv,3.);
        vec4 projected=reflectedVP*vec4(world,1.);
        vec2 base=projected.xy/projected.w*.5+.5;
        vec2 uv=base+ripple*mix(vec2(.12,.28),vec2(.075,.137),story)*smoothstep(0.,.08,min(base.y,1.-base.y));
        vec2 tap=vec2(.0016,.001);
        vec3 reflection=texture2D(image,uv).rgb*.4+
             .3*(texture2D(image,uv+tap).rgb+texture2D(image,uv-tap).rgb);
        float deep=smoothstep(.03,.55,view.y);
        vec3 turquoise=mix(vec3(.008,.164,.62),vec3(.002,.68,.71),deep);
        vec3 sea=turquoise*(.72+.54*normal.z+.33*a.y+.32*b.x);
        sea=mix(sea,vec3(.112,.53,.99),.37*fresnel);
        float bands=smoothstep(.025,.26,abs(ripple.y)+.3*abs(ripple.x));
        sea+=vec3(.036,.145,.16)*bands;
        float visible=smoothstep(0.,.035,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
        sea=mix(sea,sea*vec3(.95,.89,1.06)+vec3(.05,.025,.09),story);
        float ghost=mix(1.,smoothstep(-1.7,4.9,world.z),story);
        sea=mix(sea,reflection,visible*mix(.31+.29*fresnel,.61+.21*fresnel,story)*ghost);
        // Narrow glints break up the reflected sky and the shop colours.
        vec3 sun=normalize(vec3(-.99,.36,-.86));
        float shine=max(0.,dot(reflect(-view,normal),sun));
        float sparkle=smoothstep(.27,.42,ripple.y-.42*c.y+.27*d.y);
        sea+=vec3(1.,.9,.64)*(pow(shine,265.)*.31+pow(shine,1350.)*.80);
        sea=mix(sea,vec3(.91,1.,1.),sparkle*.87);
        float haze=1.-exp(-max(dist-17.,0.)*.0095);
        sea=mix(sea,vec3(.61,.828,1.),haze);
        gl_FragColor=vec4(sea,1.);
        #include <colorspace_fragment>
      }`
  });
  // Concentrate geometry around the street while keeping the horizon distant.
  const geometry=new T.PlaneGeometry(2,2,224,224);
  const pos=geometry.attributes.position;
  const spread=x=>x*19+Math.pow(x,7)*330;
  for(let i=0;i<pos.count;i++)pos.setXY(i,spread(pos.getX(i)),spread(pos.getY(i)));
  const water=new T.Mesh(geometry,material);
  water.name='Harbour water';
  water.rotation.x=-Math.PI/2;
  water.position.set(memory?0:-33.33,level,1);
  water.frustumCulled=false;
  scene.add(water);
  const prev=new T.Matrix4();
  const stars=scene.getObjectByName('Street glints');
  let last=-Infinity;
  return (time,now=time)=>{
    uniforms.seconds.value=time;
    water.visible=camera.position.y>level+.01;
    if(!water.visible)return;
    // Reuse the projected image between updates. Wave distortion runs every frame.
    const moving=!prev.equals(camera.matrixWorld);
    if(now-last<(memory?.045:moving?.066:.32))return;
    prev.copy(camera.matrixWorld);last=now;
    mirror.copy(camera,false);
    mirror.position.y=level*2-camera.position.y;
    camera.getWorldDirection(look);look.y*=-1;
    mirror.up.set(0,1,0).applyQuaternion(camera.quaternion);mirror.up.y*=-1;
    mirror.lookAt(look.add(mirror.position));mirror.updateMatrixWorld();
    uniforms.reflectedVP.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    const target=renderer.getRenderTarget();
    water.visible=false;sky.visible=false;stars.visible=false;
    try{
      renderer.setRenderTarget(reflection);renderer.render(scene,mirror);
    }finally{
      renderer.setRenderTarget(target);
      water.visible=true;sky.visible=true;stars.visible=true;
    }
  };
}
