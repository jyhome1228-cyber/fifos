"use strict";
(function(root){
 const types=['clear','cloud','rain','downpour','snow','blizzard'];
 const labels=['맑음','흐림','비','폭우','눈','폭설'];
 const climate=[2,5,10,15,19,23,26,25,20,14,8,4];
 function random(seed){
  let n=2166136261;
  for(const c of seed)n=Math.imul(n^c.charCodeAt(0),16777619);
  return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};
 }
 function forecast(date,home,away,competition){
  const day=new Date(date).toISOString().slice(0,10),m=Number(day.slice(5,7));
  const seed=[day,home.id,away,competition].join('|'),rng=random(seed);
  const city=home.stadium?.city||home.city||'',warm=/Sevilla|Seville|Malaga|Málaga|Valencia|Barcelona|Naples|Palermo|Nice|Marseille|Lisbon|Alicante|Cadiz|Cádiz/i.test(city);
  const chances=m===11?[30,31,23,5,10,1]:m===12||m===1?[25,30,10,5,23,7]:
   m===2?[31,40,25,4]:m<=5?[40,25,28,7]:m<=8?[65,20,12,3]:[30,28,32,10];
  let roll=rng()*100,i=chances.findIndex(x=>(roll-=x)<0);
  if(i>=4&&warm)i=2;
  const temp=i>=4?Math.round(1-rng()*5-(i===5?2:0)):Math.round(climate[m-1]+rng()*6-3+(warm?5:0)-(i>=2?2:0));
  return {...schedule(day,seed),kind:types[i],day,seed,temp,wind:Math.round(3+rng()*12+([3,5].includes(i)?12:0))};
 }
 function markup(w){
  const i=types.indexOf(w.kind);
  const icons=['M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0','M6 15a4 4 0 0 1 0-8 6 6 0 0 1 11.5 1A3.6 3.6 0 1 1 18 15H6','M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3'];
  const path=i>=4?icons[2]:i===0?icons[0]:icons[1]+(i===2?'M9 18l-1 3m7-3-1 3':i===3?'M6 17l-2 5m7-5-2 5m7-5-2 5m7-5-2 5':'');
  return '<div class="pm-forecast" data-period="'+w.period+'" data-weather="'+w.kind+'" style="display:flex;align-items:center;flex-wrap:wrap;gap:6px 14px;margin:12px 0;padding:10px 12px;background:#edf4f9;color:#203e59;font-size:13px;letter-spacing:-.03em"><svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="'+path+'"/></svg><strong>'+labels[i]+'　'+w.temp+'°C</strong><span>풍속 '+w.wind+' km/h</span><time style="margin-left:auto" datetime="'+w.day+'">'+w.day.replaceAll('-','.')+' · '+w.kickoff+' '+({day:'주간',dusk:'노을',night:'야간'})[w.period]+'</time></div>';
 }
 // Modify only the mounted texture. The stadium cache is shared across games.
 function surface(texture,snow,heavy,rng){
  const src=texture.image,c=document.createElement('canvas'),w=c.width=src.width,h=c.height=src.height;
  const ctx=c.getContext('2d');ctx.drawImage(src,0,0);
  const pixels=ctx.getImageData(0,0,w,h),d=pixels.data;
  const noise=Float32Array.from({length:256*256},rng);
  function field(x,y){
   const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b,k=(b&255)*256+(a&255);
   return (noise[k]*(1-u)+noise[(k+1)&65535]*u)*(1-v)+(noise[(k+256)&65535]*(1-u)+noise[(k+257)&65535]*u)*v;
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const k=4*(y*w+x),r=d[k],g=d[k+1],b=d[k+2];
   if(r>135&&b>120)continue;
   const u=x/w,v=y/h,n=.55*field(14*u,10*v)+.29*field(54*u,36*v)+.16*field(215*u,148*v);
   if(snow){
    const cover=Math.min(.93,Math.max(0,(n-(heavy?.13:.39))*1.85+(rng()-.5)*.18));
    const white=186+g*.23;
    d[k]=r*(1-cover)+white*cover;d[k+1]=g*(1-cover)+(white+6)*cover;d[k+2]=b*(1-cover)+(white+12)*cover;
   }else{
    const sheen=Math.max(0,n-.48)*(heavy?98:42);
    d[k]=r*.78+sheen;d[k+1]=g*(heavy?.72:.85)+sheen;d[k+2]=b*.93+sheen*1.4+10;
   }
  }
  ctx.putImageData(pixels,0,0);texture.image=c;texture.needsUpdate=true;
 }
 // Local stadium time. Winter fixtures move earlier as daylight shortens.
 function schedule(day,seed){
  const m=Number(day.slice(5,7)),slot=random(seed+'|kickoff')();
  const dusk=[16,17,18,19,20,20,20,19,18,17,16,16][m-1];
  return slot<.46?{period:'day',kickoff:Math.min(15,dusk-2)+':00'}:
   slot<.70?{period:'dusk',kickoff:dusk+':15'}:{period:'night',kickoff:Math.max(20,dusk+1)+':45'};
 }
 // Paired banks at the upper parapet and the lower tier lip. One draw call.
 function lamps(T,scene,power){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
  const c=canvas.getContext('2d');
  if(power){
   c.save();c.scale(4,1);
   const halo=c.createRadialGradient(64,64,3,64,64,64);
   halo.addColorStop(0,'#e8faffbd');halo.addColorStop(.55,'#95d3ff50');halo.addColorStop(1,'#77c8ff00');
   c.fillStyle=halo;c.fillRect(0,0,128,128);c.restore();
  }
  c.fillStyle='#182539';c.fillRect(93,51,326,26);
  c.shadowBlur=power*14;c.shadowColor='#cbeaff';
  c.fillStyle=power?'#fcffff':'#81929f';
  for(let j=0;j<2;j++)for(let k=0;k<32;k++)c.fillRect(97+10*k,54+j*11,8,9);
  const xyz=[],uv=[];
  for(const side of [-1,1])for(const end of [true,false])for(const high of [true,false]){
   const d=(end?48:29.5)+(high?36.8:24.12),y=high?21.9:10.15;
   const n=end?2:3;
   for(let j=-n;j<=n;j++){
    for(const [u,v] of [[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]){
     const along=j*14+(u-.5)*(high?14:8),h=y+(v-.5)*(high?4:2);
     xyz.push(...(end?[d*side,h,along]:[along,h,d*side]));uv.push(u,v);
    }
   }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,opacity:power||.63,fog:false});
  mat.forceSinglePass=true;scene.add(new T.Mesh(geo,mat));
 }
 function lighting(T,scene,host,w,i){
  const night=w.period==='night',dusk=w.period==='dusk',wet=i===2||i===3,snow=i>=4;
  const direct=[1,.38,.24,.1,.33,.12][i];
  host.dataset.period=w.period;host.dataset.kickoff=w.kickoff;
  const power=night?1:dusk?.78:i===3||i===5?.58:0;
  lamps(T,scene,power);
  if(night||dusk){
   const sky=night?0x0a1629:0xe19472;
   scene.background.setHex(sky);
   scene.fog=new T.FogExp2(night?0x253a58:snow?0xdccecb:0xe7aa8c,[.002,.0027,.003,.005,.0038,.0056][i]);
  }
  for(const o of scene.children){
   if(o.isHemisphereLight){
    o.color.setHex(night?0xc5d9ff:dusk?0xffecdb:0xf3f9ff);
    o.groundColor.setHex(snow?0xd6e2ea:0x87927b);o.intensity=night?1.37:dusk?1.65:2.18;
   }
   if(o.isDirectionalLight){
    const key=o.position.x<0;
    if(key){
     o.position.set(-44,night?82:dusk?29:73,-34);
     o.color.setHex(night?0xf2f9ff:dusk?(snow?0xffdac0:0xffb472):i?0xddeaff:0xfff5df);
     o.intensity=night?2.12:dusk?1.25+direct*1.42:1.12+direct*1.63;
    }else{
     o.position.set(42,70,38);o.color.setHex(0xd5e8ff);o.intensity=night?1.75:dusk?1.12:.66;
    }
   }
   if(o.isGroup&&(night||dusk))o.traverse(m=>{
    // Spill from the floodlights picks out the first rows under the dark upper deck.
    const {position,color}=m.geometry?.attributes||{};
    if(night&&color&&position&&m.material?.map&&m.material.map.image.height>128){
     for(let k=0;k<position.count;k++){
      const y=position.getY(k),light=Math.max(0,1-y/10);
      const gain=.72+1.92*light;
      color.setXYZ(k,color.getX(k)*gain,color.getY(k)*gain,color.getZ(k)*gain);
     }
     color.needsUpdate=true;
    }
    if(m.material?.isMeshBasicMaterial&&m.material.map?.image?.width!==1920)m.material.color.setHex(night?0x849ab9:snow?0xd6c9c1:0xe4bcac);
   });
   if(o.geometry?.parameters?.width!==115||!o.material?.map)continue;
   // Use the view vector in pitch space. Reflections move with the camera,
   // and the existing turf grain breaks up the broad stadium highlights.
   const mat=o.material;
   // The sun and the floodlight pattern never appear together. Bake only
   // the active lighting into this variant, including on software WebGL.
   mat.customProgramCacheKey=()=>'weather5-'+w.period+'-'+w.kind;
   const sunlight=night?'':`
      float sun=max(dot(bounce,normalize(vec3(-44.,${dusk?'29.':'73.'},-34.))),0.);
      float sun2=sun*sun;
      float sun6=sun2*sun2*sun2;
      float gloss=sun6*sun6;`;
   mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 turfPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nturfPoint=position;');
    shader.fragmentShader='varying vec3 turfPoint;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec2 turf=turfPoint.xz;
      vec3 bounce=normalize((cameraPosition-turfPoint)*vec3(-1.,1.,-1.));
      float falloff=clamp(dot(turf/vec2(61.,43.),turf/vec2(61.,43.))*.55,0.,1.);
      float grain=clamp(diffuseColor.g*3.5,.15,1.);
      ${night?'float pools=.5+.5*cos(turf.x*.135)*cos(turf.y*.12);':sunlight}
      // Both banks have the same x and y. Square the positive projection
      // before dividing by distance squared to avoid two normalizations.
      vec2 bankXY=vec2(0.,24.)-turfPoint.xy;
      vec2 bankZ=vec2(-48.,48.)-turfPoint.z;
      vec2 facing=max(dot(bounce.xy,bankXY)+bounce.z*bankZ,vec2(0.));
      vec2 bank2=facing*facing/(dot(bankXY,bankXY)+bankZ*bankZ);
      vec2 bank4=bank2*bank2;
      float bank=dot(bank4,bank4);
      diffuseColor.rgb *= ${night?'vec3(.57,.78,.92)*(1.14-.62*falloff+.25*pools)':dusk&&snow?'vec3(1.02,.98,.95)*(1.02-.17*falloff-.045*turf.x/58.)':dusk?'vec3(1.13,.84,.67)*(1.04-.22*falloff+.09*turf.x/-58.)':'vec3(1.-.08*falloff)'};
      diffuseColor.rgb += grain*(${night?'':'gloss*vec3(1.,.71,.37)*'+((dusk?.14:.048)*direct).toFixed(4)+' + '}
           bank*vec3(.65,.83,1.)*${((wet?(i===3?.153:.109):snow?.01:.033)*(power||.32)).toFixed(4)});
    `);
   };
  }
 }
 function mount(T,scene,ball,host,compact){
  const w=host._fixtureWeather;
  if(!w)return;
  const i=types.indexOf(w.kind),snow=i>=4,heavy=i===3||i===5,rng=random(w.seed);
  host.dataset.weather=w.kind;
  if(i===0){lighting(T,scene,host,w,i);return}
  scene.background.setHex(snow?0xb7c4ce:0x738798);
  scene.fog=new T.FogExp2(snow?0xd8e4ec:0x96abba,heavy?.006:snow?.0038:.0025);
  for(const o of scene.children){
   if(o.isDirectionalLight&&o.intensity>2){o.intensity=heavy?1.15:1.65;o.color.setHex(0xe0edff)}
   if(o.isHemisphereLight)o.intensity=2.28;
   if(o.geometry?.parameters?.width===115&&o.material?.map){
    if(i===1)o.material.color.setHex(0xdde8ee);
    else surface(o.material.map,snow,heavy,rng);
   }
  }
  lighting(T,scene,host,w,i);
  if(i===1)return;
  if(snow){ball.material.color.setHex(0xff700d);ball.material.emissive.setHex(0x7e2400)}
  // A single depth-tested draw across the pitch. Wrap each flake/drop at turf level.
  const count=(compact?900:2900)*(heavy?2:1),stride=snow?3:6;
  const xyz=new Float32Array(count*stride),speed=new Float32Array(count);
  for(let j=0;j<count;j++){
   const k=j*stride;xyz[k]=rng()*128-64;xyz[k+1]=rng()*35;xyz[k+2]=rng()*100-50;
   speed[j]=(snow?1.55:15)*(.7+rng()*.65);
  }
  const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(xyz,3);
  geo.setAttribute('position',pos.setUsage(T.DynamicDrawUsage));
  const shared={transparent:true,depthWrite:false,opacity:snow?.86:heavy?.36:.27,color:snow?0xffffff:0xc7e1fa};
  let particles;
  if(snow){
   const flake=document.createElement('canvas');flake.width=flake.height=32;
   const c=flake.getContext('2d'),g=c.createRadialGradient(16,16,1,16,16,16);
   g.addColorStop(0,'white');g.addColorStop(.48,'#ffffffda');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,32,32);
   particles=new T.Points(geo,new T.PointsMaterial({...shared,map:new T.CanvasTexture(flake),size:compact?.38:.29}));
   particles.material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <logdepthbuf_vertex>','gl_PointSize=min(gl_PointSize,7.);\n#include <logdepthbuf_vertex>');
   };
  }else particles=new T.LineSegments(geo,new T.LineBasicMaterial(shared));
  particles.frustumCulled=false;scene.add(particles);
  let prev=0,time=0,lastUpload=-Infinity,initialized=false;
  host.dataset.precipitation=String(count);
  return (now,paused)=>{
   // Keep visible weather but avoid redundant dynamic GPU uploads on paused
   // or high-refresh compact frames. Carry elapsed time into the next update.
   if(paused&&initialized){prev=now;return;}
   if(compact&&initialized&&now-lastUpload<1000/24)return;
   const dt=paused||!prev?0:Math.min(.13,Math.max(0,(now-prev)/1000));prev=now;time+=dt;lastUpload=now;initialized=true;
   const wind=w.wind*(snow?.065:.13)*(1+.24*Math.sin(time*1.36));
   for(let j=0;j<count;j++){
    const k=j*stride;
    xyz[k]+=dt*(wind+(snow?Math.sin(time*1.9+j)*.55:0));
    if(xyz[k]>64)xyz[k]-=128;
    xyz[k+1]-=speed[j]*dt;if(xyz[k+1]<0)xyz[k+1]+=35;
    if(!snow){const t=heavy?.042:.03;xyz[k+3]=xyz[k]-wind*t;xyz[k+4]=xyz[k+1]+speed[j]*t;xyz[k+5]=xyz[k+2]}
   }
   pos.needsUpdate=true;
  };
 }
 // Fixed ring buffers. Foot poses are read after the existing skeleton update.
 function contacts(T,scene,host,compact){
  const kind=host._fixtureWeather?.kind;
  const grip={rain:.62,downpour:1,snow:.74,blizzard:.92}[kind];
  if(!grip)return null;
  const snow=kind==='snow'||kind==='blizzard',limit=snow?(compact?540:900):240;
  const geo=new T.BufferGeometry(),v=new T.Vector3(),tmp=new T.Object3D();
  const clock={value:0};
  let mesh,cursor=0,total=0,slides=0;
  if(snow){
   const canvas=document.createElement('canvas');canvas.width=32;canvas.height=64;
   const c=canvas.getContext('2d');c.fillStyle='#fff';c.shadowBlur=3;c.shadowColor='#fff';
   for(const [y,r] of [[20,17],[48,11]]){c.beginPath();c.ellipse(16,y,11,r,0,0,Math.PI*2);c.fill()}
   const mat=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),color:0x294637,opacity:.44,transparent:true,depthWrite:false});
   mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),mat,limit);
   mesh.count=0;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }else{
   for(const key of ['position','velocity'])geo.setAttribute(key,new T.BufferAttribute(new Float32Array(limit*3),3).setUsage(T.DynamicDrawUsage));
   const mat=new T.ShaderMaterial({uniforms:{time:clock},transparent:true,depthWrite:false,
    vertexShader:`uniform float time;attribute vec3 velocity;varying float alpha;
     void main(){
      float t=clamp(time-position.y,0.,.55);
      vec3 p=vec3(position.x,.04,position.z)+velocity*t;
      p.y-=4.9*t*t;
      alpha=step(.01,p.y)*smoothstep(0.,.11,velocity.y)*(1.-smoothstep(.12,.48,t));
      vec4 view=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*view;
      gl_PointSize=clamp(52./max(1.,-view.z),1.3,5.);
     }`,
    fragmentShader:`varying float alpha;void main(){
      gl_FragColor=vec4(.80,.93,1.,alpha*.76*(1.-smoothstep(.15,.5,length(gl_PointCoord-.5))));
    }`});
   mesh=new T.Points(geo,mat);
  }
  mesh.frustumCulled=false;scene.add(mesh);
  function stamp(x,z,yaw,speed,skid){
   total++;
   if(snow){
    tmp.position.set(x,.016,z);tmp.rotation.y=yaw;tmp.scale.set(.18,1,skid?.54:.34);tmp.updateMatrix();
    mesh.setMatrixAt(cursor,tmp.matrix);cursor=(cursor+1)%limit;mesh.count=Math.min(limit,total);mesh.instanceMatrix.needsUpdate=true;
   }else{
    const {position,velocity}=geo.attributes;
    for(let i=0;i<(skid?11:grip>.8?7:4);i++){
     const angle=yaw+Math.PI+Math.sin(i*17+total)*1.46,force=Math.min(2.25,.25+speed*.19)*(.62+.05*i);
     position.setXYZ(cursor,x,clock.value,z);
     velocity.setXYZ(cursor,Math.sin(angle)*force,(.9+.94*Math.abs(Math.sin(i*31+total)))*grip,Math.cos(angle)*force);
     cursor=(cursor+1)%limit;
    }
    position.needsUpdate=velocity.needsUpdate=true;
   }
  }
  let prior=null;
  return {
   begin(dt){clock.value+=Math.min(dt,.15)},
   pose(slot,p,dt,turn,run,reset){
    if(reset||!run){slot.skid=0;slot.wetSpeed=0;return}
    if(dt<=0)return;
    const last=slot.wetSpeed||0;slot.wetSpeed=p.speed;
    slot.skidDelay=Math.max(0,(slot.skidDelay||0)-dt);
    if(!slot.skidDelay&&last>4.4&&(Math.abs(turn)>4.6/grip||last-p.speed>1.65/grip)&&dt<.42){
     slot.skid=.49;slot.skidSide=turn<0?-1:1;slot.skidDelay=5.5;slides++;
    }
    if(slot.skid>0){
     const u=1-slot.skid/.49,bend=Math.sin(Math.PI*u);
     slot.avatar.rotation.z+=slot.skidSide*.17*bend;
     slot.avatar.rotation.x-=.115*bend;
     const shift=.13*grip*bend*slot.skidSide;
     slot.root.position.x+=shift*Math.cos(slot.heading);slot.root.position.z-=shift*Math.sin(slot.heading);
     slot.skid=Math.max(0,slot.skid-Math.min(.11,dt));
    }
   },
   step(slot,p,scale,reset){
    const bones=slot.skin.skeleton.bones;
    for(const index of [13,16]){
     const key=index===13?'leftPlant':'rightPlant';
     v.set(0,.15,.055).applyMatrix4(bones[index].matrixWorld);
     if(reset||v.y>.24*scale){slot[key]=false;continue}
     if(v.y>.17*scale||slot[key]||p.speed<1.1)continue;
     slot[key]=true;
     if(snow||p.speed>2.65)stamp(v.x,v.z,slot.heading,p.speed,slot.skid>0);
    }
   },
   end(b,dt,cut){
    if(!snow&&!cut&&dt>0&&prior&&b.y<.21&&clock.value-prior.at>.105){
     const d=Math.hypot(b.x-prior.x,b.z-prior.z);
     if(d>.55&&d<6&&d/dt>6){stamp(b.x,b.z,Math.atan2(b.x-prior.x,b.z-prior.z),4,false);prior.at=clock.value}
    }
    prior={x:b.x,z:b.z,at:prior?.at??0};
    if(total!==Number(host.dataset.surfaceContacts||0))host.dataset.surfaceContacts=String(total);
    if(slides!==Number(host.dataset.surfaceSlips||0))host.dataset.surfaceSlips=String(slides);
   }
  };
 }
 root.ForzaWeather={forecast,markup,mount,contacts};
})(globalThis);
