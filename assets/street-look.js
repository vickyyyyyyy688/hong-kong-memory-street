import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

const glintTime={value:0};
export function lightStreet(scene,renderer,skyTex){
  const sky=new T.Mesh(new T.SphereGeometry(420,96,48),new T.MeshBasicMaterial({
    map:skyTex,side:T.BackSide,depthWrite:false,toneMapped:false,color:0xf4f7ff
  }));
  skyTex.colorSpace=T.SRGBColorSpace;
  skyTex.wrapS=T.RepeatWrapping; skyTex.repeat.set(-2,1.34);skyTex.offset.set(.957,-.102);
  // Crossfade the two joins in the original panorama without blurring the dots.
  sky.material.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      vec2 uvSky=vec2(fract(vMapUv.x),vMapUv.y);
      float joinDistance=min(abs(uvSky.x-.24),abs(uvSky.x-.748));
      float blend=1.-smoothstep(.004,.048,joinDistance);
      uvSky.y=.53+.395*tanh((uvSky.y-.53)/.395);
      vec4 clouds=texture2D(map,uvSky);
      vec4 cloudFill=texture2D(map,uvSky+vec2(.158,.012));
      diffuseColor*=mix(clouds,cloudFill,blend);
      float mist=1.-smoothstep(.566,.620,vMapUv.y);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.61,.828,1.),mist);`);
  };
  skyTex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  sky.renderOrder=-100;sky.frustumCulled=false;
  scene.add(sky);
  const pmrem=new T.PMREMGenerator(renderer), room=new RoomEnvironment();
  const env=pmrem.fromScene(room,.025);
  scene.environment=env.texture;scene.environmentIntensity=.32;
  room.dispose();pmrem.dispose();
  scene.add(new T.HemisphereLight(0xfffbff,0xc6ccff,1.27));
  const key=new T.DirectionalLight(0xfff6eb,1.35);
  key.position.set(-6,9,5);scene.add(key);
  const rim=new T.DirectionalLight(0x9ceaff,1.02);
  rim.position.set(5,3,-4);scene.add(rim);
  const bounce=new T.DirectionalLight(0xfff5ff,.31);
  bounce.position.set(1,1,6);scene.add(bounce);
  return sky;
}

// The exported GLB bakes the node colours, but not the Fresnel and glass layers.
const facade=/^Material\.(001|003|004|006|038|057)$/;
const glass=/玻璃|透明|材质\.019|^Transparent$|translucent_acrylic|electric_blue_acrylic|^黄色$/;
export function surfacePass(root,renderer,treasure=false){
  const cache=new Map();
  function convert(src){
    if(cache.has(src))return cache.get(src);
    const name=src.name, isGlass=glass.test(name), isPrint=facade.test(name);
    const isRoad=name.includes('Glitch_Repeating_Floor');
    const isArrow=name.startsWith('Neon_Yellow_Chevron');
    const tex=isArrow?src.emissiveMap:src.map||src.emissiveMap;
    if(tex)tex.anisotropy=Math.min(isRoad?16:8,renderer.capabilities.getMaxAnisotropy());
    const base=src.color?.clone()||new T.Color();
    let m;
    if(isArrow){
      m=new T.MeshBasicMaterial({map:tex,color:0xffffff,side:T.DoubleSide});
    } else if(isGlass||isPrint||name==='Material.012'){
      const pane=isPrint||name==='Material.012',tile=name.includes('cyan_translucent');
      const tint=name.includes('粉色')?0xff86b6:name==='黄色'||name.includes('黄色透明')?0xffcb46:
        name.includes('electric_blue')?0x5680ff:tile?0x48ceff:name.includes('菲涅尔')?0x85dbff:0xc1dcff;
      m=new T.MeshPhysicalMaterial({
        map:tex,color:pane?0xffffff:tint,side:T.FrontSide,
        metalness:pane?.09:.035,roughness:pane?.155:.074,
        transmission:isPrint?.29:pane?.21:tile?.32:.74,
        thickness:pane?.09:tile?.025:.38,ior:pane?1.38:1.46,
        attenuationDistance:1.45,attenuationColor:pane?0xcdeeff:tint,
        clearcoat:1,clearcoatRoughness:.09,iridescence:pane?.18:.43,
        iridescenceIOR:1.34,iridescenceThicknessRange:[220,465],
        specularIntensity:1,envMapIntensity:.82
      });
      m.envMap=environment;
      m.emissiveMap=tex;m.emissive.copy(m.color).multiplyScalar(isPrint?.092:.045);
      if(!tile){
        // Thin polished edges, projected on the real box faces.
        m.onBeforeCompile=s=>{
          s.vertexShader='varying float vPhase; varying vec3 vLocal;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vLocal=position;vPhase=dot(modelMatrix[3].xz,vec2(2.33,1.89));');
          s.fragmentShader='uniform float clockSeconds; varying float vPhase; varying vec3 vLocal;\nuniform vec3 boxMid,boxExtent; uniform samplerCube streetscape;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
            vec3 a=abs((vLocal-boxMid)/boxExtent);
            float second=max(min(a.x,a.y),min(max(a.x,a.y),a.z));
            float edge=smoothstep(.959,.998,second);
            float grazing=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
            vec3 pearl=mix(vec3(.34,.79,1.),vec3(1.,.42,.77),.5+.5*sin(a.y*8.+normal.x*5.));
            vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
            vec3 reflected=textureCube(streetscape,r,.65).rgb;
            float fresnel=.105+.48*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
            outgoingLight=mix(outgoingLight,reflected*vec3(.97,1.,1.08),fresnel);
            outgoingLight+=pearl*(edge*.63+grazing*.10);
            // A short silver glint along a polished edge every few seconds.
            vec3 local=(vLocal-boxMid)/boxExtent;
            float sweep=fract(clockSeconds*.102+vPhase)*6.8-1.55;
            float streak=1.-smoothstep(.0,.135,abs(local.y+.16*local.x+.09*local.z-sweep));
            outgoingLight+=edge*streak*vec3(.43,.56,.62);
            outgoingLight*=1.-.19*smoothstep(.79,.99,-(vLocal.y-boxMid.y)/boxExtent.y);
            #include <opaque_fragment>`);
          s.uniforms.clockSeconds=glintTime;s.uniforms.streetscape={value:streetProbe.texture};s.uniforms.boxMid={value:m.userData.mid};s.uniforms.boxExtent={value:m.userData.extent};
        };
      }
    } else {
      const metal=T.MathUtils.clamp(src.metalness??0,.025,.55);
      m=new T.MeshStandardMaterial({
        map:tex,color:base,metalness:isRoad?.12:metal,
        roughness:isRoad?.41:T.MathUtils.clamp(src.roughness??.55,.29,.8),
        side:src.side,alphaTest:src.alphaTest||0,normalMap:src.normalMap||null,
        roughnessMap:src.roughnessMap||null,metalnessMap:src.metalnessMap||null,
        vertexColors:src.vertexColors,alphaMap:src.alphaMap||null
      });
      if(src.transparent&&!isRoad){m.transparent=true;m.opacity=src.opacity;m.depthWrite=false;}
      if(src.emissiveMap&&src.emissive?.getHex()){
        m.emissiveMap=src.emissiveMap;m.emissive.copy(src.emissive).multiplyScalar(.24);
      }else if(tex){
        m.emissiveMap=tex;m.emissive.copy(base).multiplyScalar(treasure?.32:isRoad?.075:.18);
      }
      if(!tex && m.color.r>.92 && m.color.g>.92 && m.color.b>.92)m.color.set(0xdce5f1);
      if(isRoad){m.transparent=false;m.depthWrite=true;m.color.set(0xcdc8dd);}
    }
    if(!isArrow){
      // Keep the key light on the skyline soft. The small props get their
      // own view-facing fill that follows the camera as the player orbits.
      const doll=treasure&&name.startsWith('tripo_mat_0a41');
      const ink=name==='Material.012';
      const configure=m.onBeforeCompile;
      const grade=doll?'doll':treasure?'objects':ink?'letters':isPrint?'facade':isGlass?'glass':isRoad?'film':'street';
      m.customProgramCacheKey=()=>grade+(name.includes('cyan_translucent')?'-tile':'');
      if(treasure){
        m.metalness=Math.min(m.metalness,.14);
        m.roughness=T.MathUtils.clamp(m.roughness,.36,.58);
        if(src.normalScale)m.normalScale.copy(src.normalScale);
      }
      m.onBeforeCompile=(shader,renderer)=>{
        configure.call(m,shader,renderer);
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          ${treasure?`
            vec3 eyeDir=normalize(vViewPosition);
            float wrapLight=.5+.5*dot(normal,normalize(vec3(.28,.34,1.)));
            float rimLight=pow(1.-max(0.,dot(normal,eyeDir)),2.);
            vec3 bounceTint=vec3(.94,1.,1.);
            outgoingLight+=diffuseColor.rgb*bounceTint*(.17+.35*wrapLight);
            outgoingLight+=vec3(.057,.092,.11)*rimLight;
            ${doll?`
              // Separate the lime body from the warmer ivory fur by hue.
              float lime=smoothstep(.70,.95,(diffuseColor.g-diffuseColor.b)/max(.035,diffuseColor.g));
              float coatMask=1.-smoothstep(.025,.105,diffuseColor.b);
              float body=lime*coatMask*smoothstep(.018,.11,diffuseColor.g);
              outgoingLight*=mix(vec3(1.10,1.025,1.32),vec3(.98,1.36,1.),body);
            `:''}
          `:''}
          float top=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
          float lift=1.-smoothstep(.06,1.04,top);
          outgoingLight*=1.+lift*${doll?'.29':treasure?'.23':ink?'.0':isPrint?'.21':isGlass?'.18':'.16'};
          float grey=dot(outgoingLight,vec3(.2126,.7152,.0722));
          outgoingLight=max(vec3(.0),mix(vec3(grey),outgoingLight,${doll?'.96':treasure?'1.115':isPrint?'1.17':isGlass?'1.13':'1.085'}));
          ${ink?'outgoingLight*=vec3(.89,.81,.89);':''}
          // Smooth highlight shoulder. Leave saturated midtones and black ink alone.
          float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
          float extra=max(0.,peak-.76);
          outgoingLight*=min(1.,(.76+extra/(1.+extra*.84))/max(.001,peak));
          #include <opaque_fragment>`);
      };
    }
    m.name=name;cache.set(src,m);return m;
  }
  const environment=root.parent.environment;
  root.traverse(o=>{
    if(o.isLight){o.visible=false;return;}
    if(!o.isMesh)return;
    function assign(src){
      const m=convert(src);
      if(m.isMeshPhysicalMaterial&&!m.userData.mid){
        const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();
        m.userData.mid=g.boundingBox.getCenter(new T.Vector3());
        m.userData.extent=g.boundingBox.getSize(new T.Vector3()).multiplyScalar(.5).max(new T.Vector3(.0001,.0001,.0001));
      }
      return m;
    }
    o.material=Array.isArray(o.material)?o.material.map(assign):assign(o.material);
  });
}

// Static local reflection probe for the polished facades. Opaque proxies
// avoid recursive glass sampling while recording the opposite shopfronts.
const streetProbe=new T.WebGLCubeRenderTarget(384,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
export function bakeReflection(scene,renderer,sky){
  const probe=new T.CubeCamera(.14,600,streetProbe),restore=[];
  probe.position.set(-33.3,1.51,1.65);sky.position.copy(probe.position);
  scene.traverseVisible(o=>{
    if(o.isMesh&&o.material.isMeshPhysicalMaterial){
      const m=o.material;restore.push([o,m]);
      o.material=new T.MeshBasicMaterial({color:m.color,map:m.map,side:T.DoubleSide});
    }
  });
  probe.update(renderer,scene);
  for(const [o,m] of restore){o.material.dispose();o.material=m;}
}

export function sampleStreet(model,gltf,frame){
  const clip=gltf.animations[0], mixer=new T.AnimationMixer(model);
  const tracks=clip.tracks.filter(t=>! /^(Root\.|Aim\.|MCH-Aim|Camera\.|Camera_Offset\.|Dolly_|MCP_|Road_Chevron_|Falling_Paper_|Hero_Lens_Paper)/.test(t.name));
  const action=mixer.clipAction(new T.AnimationClip('Street still',-1,tracks));
  action.play();mixer.setTime((frame.frame-1)/frame.fps);action.paused=true;
  model.updateMatrixWorld(true);
  // Snap GLB origins to the evaluated Blender rig, including nested signs.
  for(const [key,p] of Object.entries(frame.anchors)){
    const o=model.getObjectByName(T.PropertyBinding.sanitizeNodeName(key));
    if(!o)continue;
    o.position.copy(o.parent.worldToLocal(new T.Vector3().fromArray(p)));
    o.updateMatrixWorld(true);
  }
  // The GLB also contains a separate model collection well above the active set.
  model.traverse(o=>{
    if(!o.isMesh)return;
    const b=new T.Box3().setFromObject(o);
    if(b.min.y>18||b.max.y<-5||b.min.x>-19||b.max.x<-48)o.visible=false;
  });
  const arrows=frame.arrows.map((samples,i)=>{
    const o=model.getObjectByName('Road_Chevron_0'+(i+1));
    const mats=[];o.traverse(child=>{if(child.isMesh)mats.push(child.material);});
    return {o,mats,samples};
  });
  return seconds=>{
    for(const {o,mats,samples} of arrows){
      const phase=(seconds*frame.fps)%samples.length, i=Math.floor(phase);
      const a=samples[i],b=samples[(i+1)%samples.length];
      const value=k=>T.MathUtils.lerp(a[k],b[k],phase-i);
      o.scale.setScalar(value(0));o.position.y=value(1);
      const pulse=T.MathUtils.clamp((value(2)-2.2)/12.8,0,1);
      for(const m of mats)m.color.setRGB(.86+pulse*1.44,.68+pulse*1.74,.095+pulse*.3);
    }
  };
}

// The two GLB exports use the same joined, quantized sign mesh. Keep the
// actual brush strokes and separate their extrusions from the pane and truss.
function jewelSign(model){
  const sign=model.getObjectByName('sign2');
  const source=sign?.getObjectByProperty('isMesh',true);
  if(!source)return;
  const g=source.geometry,p=g.getAttribute('position'),index=g.index;
  if(!index||p.count!==29782)return;
  const truss=[],panes=[],trim=[],letters=[];
  // Depth rings in original signed 16-bit model coordinates. At depth 416
  // the four pane corners sit just beyond the tallest strokes.
  function part(i){
    const z=Math.round(p.getZ(i)*32767);
    if(z===-868||z===968||(z===416&&Math.abs(p.getY(i))*32767>5750))return panes;
    if(z===1312||z===1672)return trim;
    return z<0?truss:letters;
  }
  for(let i=0;i<index.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2),set=part(a);
    if(set!==part(b)||set!==part(c))return;
    set.push(a,b,c);
  }
  const geometry=indices=>{
    const out=new T.BufferGeometry();
    for(const [name,attribute] of Object.entries(g.attributes))out.setAttribute(name,attribute);
    out.setIndex(indices);
    return out;
  };
  source.geometry=geometry(truss);
  const piece=(name,indices,mat)=>{
    const mesh=new T.Mesh(geometry(indices),mat);
    mesh.name=name;source.add(mesh);
  };
  const pane=new T.MeshPhysicalMaterial({
    color:0xbacfff,roughness:.177,transmission:.89,thickness:.065,ior:1.4,
    clearcoat:1,clearcoatRoughness:.095,metalness:0,envMapIntensity:.6,
    attenuationColor:0x9e95ff,attenuationDistance:1.35,side:T.FrontSide,transparent:true,opacity:.855,depthWrite:false
  });
  pane.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vPane;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vPane=position;');
    shader.fragmentShader='varying vec3 vPane;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 V=normalize(vViewPosition);
      float h=clamp(vPane.y*2.66+.5,0.,1.);
      vec3 tint=mix(vec3(.60,.45,1.),vec3(.27,.66,1.),h);
      float stripe=abs(h+.16*vPane.x-.64-.22*V.x);
      float sheen=.222*(1.-smoothstep(.0,.135,stripe));
      outgoingLight=mix(outgoingLight*.91,tint,.34)+vec3(.067,.094,.14)+sheen*vec3(.8,.93,1.);
      #include <opaque_fragment>`);
  };
  piece('Jewel panes',panes,pane);
  const silver=new T.MeshPhysicalMaterial({
    color:0xccdfff,metalness:.63,roughness:.19,clearcoat:.94,clearcoatRoughness:.10,
    envMapIntensity:1.08,side:T.DoubleSide
  });
  silver.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vMetal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vMetal=position;');
    shader.fragmentShader='varying vec3 vMetal;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 V=normalize(vViewPosition);
      float face=smoothstep(.49,.94,abs(dot(normal,V)));
      float gleam=.5+.5*cos(48.*vMetal.y+7.8*vMetal.x+3.*V.x);
      vec3 bevel=vec3(.125,.11,.42)+.34*outgoingLight;
      vec3 pearl=mix(vec3(.34,.39,.92),vec3(1.1,1.16,1.48),gleam);
      outgoingLight=mix(bevel,.48*outgoingLight+.9*pearl,face);
      #include <opaque_fragment>`);
  };
  piece('Jewel lettering',letters,silver);
  const rim=new T.MeshPhysicalMaterial({
    color:0xb7baff,metalness:.6,roughness:.16,clearcoat:1,envMapIntensity:.95,
    emissive:0x7772c6,side:T.DoubleSide
  });
  rim.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vRim;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vRim=position;');
    shader.fragmentShader='varying vec3 vRim;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float wave=.5+.5*cos(42.*vRim.x+19.*vRim.y+3.*normalize(vViewPosition).x);
      float bevel=abs(fract((vRim.x+.4001)/.369)-.5);
      float edge=max(abs(vRim.y)*5.33,2.*bevel*1.046);
      float thread=1.-smoothstep(.001,.016,abs(edge-.984));
      outgoingLight=outgoingLight*.83+vec3(.67,.78,1.)*(.42*wave+.84*thread);
      #include <opaque_fragment>`);
  };
  piece('Jewel rims',trim,rim);
}


// Blender Z is world Y in the exported GLB. Use absolute offsets from frame 84,
// never incremental translations, so the objects cannot drift sideways.
export function floatingStreet(model){
  const node=name=>model.getObjectByName(T.PropertyBinding.sanitizeNodeName(name));
  const buildings=['楼2','Cube.003','Cube.007','楼1','Cube','Cube.005','Cube.009','Cube.004',
    ...['','.024','.025','.017'].map(n=>'HKC_dense_translucent_tong_lau_acrylic_block'+n)];
  const groups=buildings.map((name,i)=>{
    const body=node(name);
    const at=body.getWorldPosition(new T.Vector3());
    return {parts:[body],at,period:5.6+((i*7)%11)*.26,
      amplitude:.041+(i*3%7)*.005,phase:i*2.39996};
  });
  // The balconies and windows are siblings in the GLB, not children of the
  // acrylic blocks. Match them in plan so each building lifts as one piece.
  const blocks=groups.slice(8);
  model.traverse(o=>{
    if(!o.isMesh||!o.visible||!/^HKC_(tiny_cyan_window_tile|thin_candy_balcony)/.test(o.name))return;
    const p=o.getWorldPosition(new T.Vector3());
    const dist=g=>Math.hypot(p.x-g.at.x,p.z-g.at.z);
    const nearest=blocks.reduce((a,b)=>dist(a)<dist(b)?a:b);
    if(dist(nearest)<1.55)nearest.parts.push(o);
  });
  // Keep the sign mesh, its mounting hardware and its hover surface on
  // the same vertical offset as the facade supporting it. sign1 is off set.
  jewelSign(model);
  const mounts=[
    ['Cube.003',['sign2','sign3','sign5']],
    ['Cube',['sign4','sign8']],
    ['Cube.005',['sign6']],
    ['楼2',['sign7']]
  ];
  for(const [facade,names] of mounts){
    const group=groups[buildings.indexOf(facade)];
    for(const name of names){
      const sign=node(name);
      if(sign)group.parts.push(sign);
    }
  }
  // The traffic-light warning and Give Way faces each include their pole.
  groups.push({parts:[node('_gltfNode_438')],amplitude:.046,period:4.85,phase:.28},
              {parts:[node('_gltfNode_430')],amplitude:.077,period:5.38,phase:3.18});
  for(const group of groups){
    group.nodes=group.parts.map(o=>{
      const inverse=o.parent.matrixWorld.clone().invert();
      const vertical=new T.Vector3(0,1,0).applyMatrix4(inverse)
        .sub(new T.Vector3().applyMatrix4(inverse));
      return {o,base:o.position.clone(),vertical};
    });
  }
  return seconds=>{
    for(const {nodes,period,phase,amplitude} of groups){
      const t=seconds*2*Math.PI/period+phase;
      const rise=amplitude*(.9*Math.sin(t)+.1*Math.sin(1.73*t+.43));
      for(const {o,base,vertical} of nodes)o.position.copy(base).addScaledVector(vertical,rise);
    }
  };
}

// The glints are tiny four-point billboards with world-space depth.
// Locations are composed in the two camera views once, then fixed in 3D.
export function streetSparkles(scene,camera,front,cover,treasures,sky){
  const group=new T.Group();group.name='Street glints';scene.add(group);
  const plane=new T.PlaneGeometry(1,1);
  // Continuous 1 degree per second, independent of user-controlled orbit.
  const skyRate=Math.PI/180;
  sky.name='Halftone sky';
  const colours=[0x50dcff,0xff83da,0xffdc63,0xb5a6ff];
  function makeStar(index){
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,toneMapped:false,
      uniforms:{tint:{value:new T.Color(colours[index])},strength:{value:0}},
      vertexShader:`
        varying vec2 tex;
        void main(){
          tex=uv*2.-1.;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform vec3 tint;
        uniform float strength;
        varying vec2 tex;
        void main(){
          vec2 p=abs(tex);
          float a=pow(p.x,.475)+pow(p.y,.475);
          float aa=clamp(fwidth(a)*.48,.014,.11);
          float star=1.-smoothstep(1.-aa,1.+aa,a);
          float core=1.-smoothstep(.74-aa,.74+aa,a);
          float shine=exp(-5.8*length(p));
          float glimmer=exp(-3.9*a);
          vec3 spectrum=mix(tint,vec3(.29,.84,1.),smoothstep(-.38,.67,tex.y));
          vec3 colour=mix(spectrum,vec3(1.),.12+.88*core);
          float opacity=star+.77*shine+glimmer;
          gl_FragColor=vec4(colour,strength*min(1.,opacity));
          #include <colorspace_fragment>
        }`
    });
    const mesh=new T.Mesh(plane,material);
    mesh.renderOrder=3;group.add(mesh);return mesh;
  }
  function place(v,u,y,depth){
    const width=2*depth*Math.tan(v.hfov/2);
    return new T.Vector3((u-.5)*width,(.5-y)*width*9/16,-depth)
      .applyQuaternion(new T.Quaternion().fromArray(v.quaternion))
      .add(new T.Vector3().fromArray(v.position));
  }
  // x, y, depth, size as fraction of frame width, phase, spectrum.
  const points=[
    [front,.086,.305,4.6,.041,1.2,0],
    [front,.241,.163,3.3,.027,3.9,2],
    [front,.366,.775,4.3,.028,2.7,1],
    [front,.459,.502,8.2,.024,5.1,2],
    [front,.537,.211,7.8,.033,.45,1],
    [front,.727,.665,4.6,.025,3.1,0],
    [front,.886,.491,2.9,.039,4.6,3],
    [front,.057,.109,3.7,.021,2.85,1],
    [front,.115,.263,4.1,.019,4.19,2],
    [front,.079,.603,3.9,.036,.23,2],
    [front,.155,.848,3.5,.023,4.18,1],
    [front,.311,.332,4.9,.030,1.92,0],
    [front,.390,.811,4.5,.015,.7,2],
    [front,.428,.631,7.3,.031,3.77,3],
    [front,.555,.164,7,.017,2.07,2],
    [front,.642,.395,5.6,.021,5.38,2],
    [front,.617,.865,6.5,.033,1.69,1],
    [front,.808,.768,3.8,.023,4.02,2],
    [front,.905,.441,2.7,.017,2.67,1],
    [front,.945,.221,2.5,.032,1.66,0],
    [cover,.094,.206,14,.030,4.1,2],
    [cover,.149,.716,17,.035,2.3,0],
    [cover,.208,.396,14,.022,.5,2],
    [cover,.278,.596,15,.044,1.4,3],
    [cover,.371,.450,13,.026,3.6,2],
    [cover,.478,.141,16,.036,5.3,1],
    [cover,.500,.604,12,.022,4.2,2],
    [cover,.773,.881,14,.032,2.2,0],
    [cover,.183,.435,14,.049,2.1,1],
    [cover,.322,.219,12,.033,4.4,2],
    [cover,.407,.692,15,.041,.25,0]
  ].map(([v,x,y,d,size,phase,index])=>{
    const mesh=makeStar(index);
    mesh.position.copy(place(v,x,y,d));
    return {mesh,phase,span:size*2*d*Math.tan(v.hfov/2),d};
  });
  const focus=[makeStar(2),makeStar(2)],bounds=new Map();
  for(const part of treasures.children){
    const box=new T.Box3().setFromObject(part);
    bounds.set(part.name,{part,at:part.worldToLocal(box.getCenter(new T.Vector3())),radius:box.getSize(new T.Vector3()).length()*.43});
  }
  const q=new T.Quaternion(),right=new T.Vector3(),up=new T.Vector3();
  function draw(mesh,span,alpha,angle){
    mesh.visible=alpha>.01;
    mesh.material.uniforms.strength.value=alpha;
    mesh.quaternion.copy(camera.quaternion).multiply(q.setFromAxisAngle(up.set(0,0,1),angle));
    mesh.scale.set(span*.74,span,1);
  }
  let hoverAge=0,previous=null;
  return (time,dt,hover)=>{
    glintTime.value=time;
    sky.rotation.y=(time*skyRate)%(Math.PI*2);
    for(const {mesh,phase,span,d} of points){
      const wave=.5+.5*Math.sin(time*(1.03+.14*phase)+phase);
      const pulse=wave*wave;
      const distance=mesh.position.distanceTo(camera.position);
      const visibility=T.MathUtils.smoothstep(distance/d,.34,.81);
      draw(mesh,span*(.85+.32*pulse),visibility*(.68+.32*pulse),.105*Math.sin(phase*3.));
    }
    if(hover!==previous){previous=hover;hoverAge=0;}
    hoverAge+=dt;
    const object=hover&&bounds.get(hover.root);
    for(const [i,mesh] of focus.entries()){
      if(!object){mesh.visible=false;continue;}
      const t=hoverAge-i*.15;
      const pulse=t>0&&t<1.2?Math.sin(Math.PI*t/1.2):0;
      right.setFromMatrixColumn(camera.matrixWorld,0);
      up.setFromMatrixColumn(camera.matrixWorld,1);
      mesh.position.copy(object.at).applyMatrix4(object.part.matrixWorld)
        .addScaledVector(right,(i?-.78:.87)*object.radius)
        .addScaledVector(up,(i?.27:.67)*object.radius);
      draw(mesh,object.radius*(i?.46:.68)*(.45+.55*pulse),pulse*.94,i?.13:-.09);
    }
  };
}


// Draw just the selected silhouette into an offscreen mask. A compact glow
// around the edge keeps dark eyes, lettering and texture detail readable.
export function treasureHalo(renderer,camera,groups){
  const mask=new T.WebGLRenderTarget(1,1,{
    minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true,depthBuffer:false
  });
  const silhouettes=new T.Scene();
  silhouettes.background=new T.Color(0);
  const matte=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide,
    depthTest:false,depthWrite:false,toneMapped:false});
  const objects=groups.filter(g=>g.treas).map(g=>{
    const proxies=g.meshes.map(source=>{
      const copy=new T.Mesh(source.geometry,matte);
      if(source.morphTargetInfluences)copy.morphTargetInfluences=source.morphTargetInfluences;
      copy.matrixAutoUpdate=false;copy.frustumCulled=false;
      silhouettes.add(copy);
      return {source,copy};
    });
    return {g,proxies};
  });
  const film=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const uniforms={silhouette:{value:mask.texture},power:{value:0},pixel:{value:new T.Vector2()}};
  const glow=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,transparent:true,toneMapped:false,
    vertexShader:`
      varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      varying vec2 vUv;
      uniform sampler2D silhouette;
      uniform vec2 pixel;
      uniform float power;
      float blurAt(float level,float width){
        vec2 delta=pixel*width;
        return .25*(textureLod(silhouette,vUv+delta,level).r+
                    textureLod(silhouette,vUv-delta,level).r+
                    textureLod(silhouette,vUv+vec2(delta.x,-delta.y),level).r+
                    textureLod(silhouette,vUv+vec2(-delta.x,delta.y),level).r);
      }
      void main(){
        float body=textureLod(silhouette,vUv,0.).r;
        float nearEdge=blurAt(1.25,1.15);
        float inner=blurAt(2.45,2.6);
        float outer=blurAt(3.65,5.6);
        float haze=blurAt(4.45,9.);
        float edge=clamp(nearEdge*1.48+inner*.81,0.,1.);
        float aura=clamp(edge*.64+outer*.85+haze*.58,0.,.95);
        vec3 gold=mix(vec3(1.,.57,.035),vec3(1.,.94,.52),edge);
        float opacity=mix(aura,.26*(1.-nearEdge),body);
        gl_FragColor=vec4(gold,opacity*power);
        #include <colorspace_fragment>
      }`
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),glow);
  quad.frustumCulled=false;film.add(quad);
  const lastView=new T.Matrix4();
  let previous=null;
  return time=>{
    const active=objects.reduce((a,b)=>a.g.intensity>b.g.intensity?a:b);
    if(active.g.intensity<.012)return;
    const w=renderer.domElement.clientWidth,h=renderer.domElement.clientHeight;
    if(!w||!h)return;
    const changedSize=w!==mask.width||h!==mask.height;
    const moved=active.proxies.some(({source,copy})=>!copy.matrix.equals(source.matrixWorld));
    if(changedSize||moved||active!==previous||!camera.matrixWorld.equals(lastView)){
      mask.setSize(w,h);uniforms.pixel.value.set(1/w,1/h);
      for(const item of objects)for(const {copy,source} of item.proxies){
        copy.visible=item===active;
        if(copy.visible){copy.matrix.copy(source.matrixWorld);copy.matrixWorldNeedsUpdate=true;}
      }
      renderer.setRenderTarget(mask);renderer.render(silhouettes,camera);
      renderer.setRenderTarget(null);lastView.copy(camera.matrixWorld);previous=active;
    }
    uniforms.power.value=active.g.intensity*(.93+.07*Math.sin(time*3.1));
    const clear=renderer.autoClear;
    renderer.autoClear=false;renderer.render(film,flat);renderer.autoClear=clear;
  };
}
