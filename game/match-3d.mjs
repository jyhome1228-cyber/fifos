// FORZA ELEVEN career match renderer. Presentation only: never starts a worker,
// calls a simulator, owns a match clock, or returns a match result.
import {THREE as T,GLTFLoader,cloneSkeleton} from './3d-test/vendor/three-runtime.mjs';
const PLAYERS=22,FIELD_X=52.5,GOAL_HALF=3.66,GOAL_HEIGHT=2.44,GOAL_DEPTH=2.2,BALL_RADIUS=.11;
const GAITS=['Idle','Walk','Jog','Sprint'];
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const files=name=>new URL('./3d-test/assets/'+name,import.meta.url).href;
let assetsPromise=null;
const get=async (name,binary=false)=>{const r=await fetch(files(name));if(!r.ok)throw Error(name+' '+r.status);return binary?r.arrayBuffer():r.json();};
export function preload(){
 if(!assetsPromise)assetsPromise=Promise.all([new GLTFLoader().loadAsync(files('player-03.glb')),get('player-03-lod.json'),get('player-03-lod.bin',true),get('player-03-gaits.json'),get('player-03-actions.json')]).catch(error=>{assetsPromise=null;throw error;});
 return assetsPromise;
}
// A frame's x/y are normalized pitch coordinates; height is 4 display units/metre.
// Velocities are normalized per physics second, not wall-clock playback speed.
export function worldFrame(model){
 return {players:model.players.map(p=>({...p,worldX:(p.x-.5)*105,worldZ:(p.y-.5)*68,speed:Math.hypot((p.vx||0)*105,(p.vy||0)*68)})),ball:{...model.ball,worldX:(model.ball.x-.5)*105,worldY:Math.max(BALL_RADIUS,(model.ball.height||0)/4),worldZ:(model.ball.y-.5)*68}};
}
function gaitWeights(speed,out){
 const locomotion=smooth(.10,.85,speed),jog=smooth(1.55,2.8,speed),sprint=smooth(3.2,5.25,speed);
 out[0]=1-locomotion;out[1]=locomotion*(1-jog);out[2]=locomotion*jog*(1-sprint);out[3]=locomotion*jog*sprint;
}
export async function mount(host,{onSelect,onError,colors,quality='auto'}={}){
 const [gltf,meta,lodBytes,gaitData,actionData]=await preload();
 if(!host.isConnected)throw Error('경기장 연결이 종료되었습니다.');
 let renderer,scene,camera,shadows,ball,ownerMarker,ballMarker,crowd,crowdLow,teamMarkers;
 const tmp=new T.Object3D(),resources=new Set(),players=[],currentById=new Map();
 let disposed=false,observer,mode='wide',lastDraw=-Infinity,lastSampleTime=null,lastModel=null,lastOwnHome=true,lastClock=null,lastWall=null,metricAt=performance.now(),frameTimes=[],rendered=0,pixelRatio=0;
 let highQuality=false,force=true,metrics={fps:0,p95:0,draws:0,triangles:0,players:0,rendered:0};
 const aim=V(),target=V(),cameraPos=V(),ray=V(),rollAxis=V();
 const collect=r=>(resources.add(r),r);
 function mesh(geo,mat,x=0,y=0,z=0){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);scene.add(m);return m;}
// Batch static field and stadium meshes by material (no repeated draw per marking/step).
function batchStatic(){
  const groups=new Map();
  for(const o of scene.children){if(o.isMesh&&!o.isInstancedMesh){const list=groups.get(o.material)||[];list.push(o);groups.set(o.material,list);}}
  for(const [mat,list] of groups){
    if(list.length<2)continue;
    const positions=[],normals=[],p=new T.Vector3(),n=new T.Vector3(),nm=new T.Matrix3();
    for(const o of list){
      o.updateMatrix();nm.getNormalMatrix(o.matrix);
      const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry,a=g.attributes.position,b=g.attributes.normal;
      for(let i=0;i<a.count;i++){p.fromBufferAttribute(a,i).applyMatrix4(o.matrix);positions.push(p.x,p.y,p.z);if(b)n.fromBufferAttribute(b,i).applyMatrix3(nm).normalize();else n.set(0,1,0);normals.push(n.x,n.y,n.z);}
      if(g!==o.geometry)g.dispose();scene.remove(o);
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));geo.computeBoundingSphere();mesh(geo,mat);
  }
}
function buildPitch(){
  scene.background=new T.Color(0x263e4b);scene.fog=new T.Fog(0x263e4b,145,320);
  scene.add(new T.HemisphereLight(0xf1f5ff,0x71805b,2.15));
  const sun=new T.DirectionalLight(0xfff2db,2.05);sun.position.set(-62,78,-42);scene.add(sun);
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
  // A single mipmapped pitch atlas keeps the white lines stable on distant/mobile views,
  // unlike subpixel geometry strips. Geometry, markings and grass share one draw call.
  mesh(new T.BoxGeometry(127,.12,88),new T.MeshLambertMaterial({color:0x38682c}),0,-.08,0);
  const pitchCanvas=document.createElement('canvas');pitchCanvas.width=2048;pitchCanvas.height=1328;
  const pitchCtx=pitchCanvas.getContext('2d');pitchCtx.scale(pitchCanvas.width/105,pitchCanvas.height/68);pitchCtx.translate(52.5,34);
  for(let i=0;i<12;i++){pitchCtx.fillStyle=i%2?'#3e752c':'#4c8130';pitchCtx.fillRect(-52.5+i*8.75,-34,8.76,68);}
  // The fine mowing texture averages out through mipmaps at distance.
  let seed=123456;
  for(let i=0;i<12000;i++){seed=(1664525*seed+1013904223)>>>0;const x=seed/4294967296*105-52.5;seed=(1664525*seed+1013904223)>>>0;const z=seed/4294967296*68-34;pitchCtx.fillStyle=i%2?'rgba(12,29,11,.045)':'rgba(220,233,173,.04)';pitchCtx.fillRect(x,z,.12,.26);}
  pitchCtx.strokeStyle='#e4e9d8';pitchCtx.fillStyle='#e4e9d8';pitchCtx.lineWidth=.18;pitchCtx.lineJoin='round';
  const rect=(x1,z1,x2,z2)=>pitchCtx.strokeRect(Math.min(x1,x2),Math.min(z1,z2),Math.abs(x2-x1),Math.abs(z2-z1));
  const mark=(x1,z1,x2,z2)=>{pitchCtx.beginPath();pitchCtx.moveTo(x1,z1);pitchCtx.lineTo(x2,z2);pitchCtx.stroke();};
  const arc=(x,z,r,start,end)=>{pitchCtx.beginPath();pitchCtx.arc(x,z,r,start,end);pitchCtx.stroke();};
  const spot=(x,z)=>{pitchCtx.beginPath();pitchCtx.arc(x,z,.17,0,Math.PI*2);pitchCtx.fill();};
  rect(-52.41,-33.91,52.41,33.91);mark(0,-34,0,34);arc(0,0,9.15,0,Math.PI*2);spot(0,0);
  for(const sx of [-1,1]){rect(sx*52.41,-20.16,sx*36,20.16);rect(sx*52.41,-9.16,sx*47,9.16);spot(sx*41.5,0);const a=Math.acos(5.5/9.15);arc(sx*41.5,0,9.15,sx===-1?-a:Math.PI-a,sx===-1?a:Math.PI+a);}
  for(const sx of [-1,1])for(const sz of [-1,1])arc(sx*52.41,sz*33.91,1,sx===1?(sz===1?Math.PI:Math.PI/2):(sz===1?-Math.PI/2:0),sx===1?(sz===1?Math.PI*1.5:Math.PI):(sz===1?0:Math.PI/2));
  const pitchTexture=new T.CanvasTexture(pitchCanvas);pitchTexture.colorSpace=T.SRGBColorSpace;pitchTexture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  const pitchGeo=new T.PlaneGeometry(105,68);pitchGeo.rotateX(-Math.PI/2);mesh(pitchGeo,new T.MeshLambertMaterial({map:pitchTexture}),0,.01,0);
  const white=new T.MeshLambertMaterial({color:0xf6f6f2});
  const bar=(a,b,r=.06)=>{const d=b.clone().sub(a),g=new T.CylinderGeometry(r,r,d.length(),8),m=mesh(g,white);m.position.copy(a.clone().add(b).multiplyScalar(.5));m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());};
  for(const s of [-1,1]){
    const x=s*FIELD_X,back=s*(FIELD_X+GOAL_DEPTH),half=GOAL_HALF,h=GOAL_HEIGHT;
    for(const z of [-half,half]){bar(V(x,0,z),V(x,h,z));bar(V(x,h,z),V(back,h,z),.045);bar(V(back,0,z),V(back,h,z),.045);}
    bar(V(x,h,-half),V(x,h,half));bar(V(back,h,-half),V(back,h,half),.045);
    const lines=[],line=(a,b)=>lines.push(...a,...b);
    for(let i=0;i<=24;i++){let z=-half+i*half*2/24;line([back,0,z],[back,h,z]);line([x,h,z],[back,h,z]);}
    for(let i=0;i<=8;i++){let y=h*i/8;line([back,y,-half],[back,y,half]);for(const z of [-half,half])line([x,y,z],[back,y,z]);}
    for(let i=0;i<=8;i++){let gx=x+(back-x)*i/8;for(const z of [-half,half])line([gx,0,z],[gx,h,z]);}
    const ng=new T.BufferGeometry();ng.setAttribute('position',new T.Float32BufferAttribute(lines,3));scene.add(new T.LineSegments(ng,new T.LineBasicMaterial({color:0xf0f1dc,transparent:true,opacity:.6})));
  }
  // Low-cost original stadium: stepped concrete, seating tiers and perimeter boards.
  const concrete=new T.MeshLambertMaterial({color:0x82918d}), seatMat=new T.MeshLambertMaterial({color:0x334b56}), rail=new T.MeshLambertMaterial({color:0x1a3038});
  for(const s of [-1,1]){
    mesh(new T.BoxGeometry(127,1.25,.24),rail,0,.625,s*37.5);
    mesh(new T.BoxGeometry(.24,1.25,70),rail,s*58,.625,0);
    for(let n=0;n<7;n++){
      const z=s*(41+n*1.65),x=s*(61+n*1.65),h=.55+n*.62;
      mesh(new T.BoxGeometry(133+2*n,h,1.65),concrete,0,h/2-.02,z);
      mesh(new T.BoxGeometry(132+2*n,.20,.83),seatMat,0,h+.1,z);
      mesh(new T.BoxGeometry(1.65,h,80+2*n),concrete,x,h/2-.02,0);
      mesh(new T.BoxGeometry(.83,.20,79+2*n),seatMat,x,h+.1,0);
    }
  }
  // Instanced low-detail audience (one draw per color-shaded geometry).
  // Crossed upright quads retain crowd silhouettes while using 4 instead of 12 triangles per instance.
  crowdLow=new T.BufferGeometry();crowdLow.setAttribute('position',new T.Float32BufferAttribute([-.165,-.275,0,.165,-.275,0,.165,.275,0,-.165,-.275,0,.165,.275,0,-.165,.275,0,0,-.275,-.15,0,-.275,.15,0,.275,.15,0,-.275,-.15,0,.275,.15,0,.275,-.15],3));crowdLow.computeVertexNormals();
  const crowdMat=new T.MeshLambertMaterial({color:0xffffff,side:T.DoubleSide});
  crowd=new T.InstancedMesh(crowdLow,crowdMat,4*7*36);const palette=[0x344c5c,0x8a9c9e,0xd3c5aa,0x273841,0x637c72,0x52627a];let n=0;
  for(const s of [-1,1])for(let row=0;row<7;row++)for(let i=0;i<36;i++){
    const y=.55+row*.62+.39;
    for(const end of [false,true]){const a=(i-17.5)*(end?2.15:3.45);tmp.position.set(end?s*(61+row*1.65):a,y,end?a:s*(41+row*1.65));tmp.rotation.set(0,0,0);tmp.updateMatrix();crowd.setMatrixAt(n,tmp.matrix);crowd.setColorAt(n,new T.Color(palette[(n*13+row*3)%palette.length]));n++;}
  }
  crowd.instanceMatrix.needsUpdate=true;scene.add(crowd);
  batchStatic();
  const shadowGeo=new T.CircleGeometry(1,16);shadowGeo.rotateX(-Math.PI/2);
  shadows=new T.InstancedMesh(shadowGeo,new T.MeshBasicMaterial({color:0x132815,transparent:true,opacity:.25,depthWrite:false}),PLAYERS);shadows.frustumCulled=false;scene.add(shadows);
  // One instanced ground rim makes the two kits readable even from the wide camera.
  const teamRing=new T.RingGeometry(.55,.69,14);teamRing.rotateX(-Math.PI/2);
  teamMarkers=new T.InstancedMesh(teamRing,new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.84,depthWrite:false,side:T.DoubleSide}),PLAYERS);teamMarkers.frustumCulled=false;
  for(let i=0;i<PLAYERS;i++){const color=new T.Color(i<11?colors?.home||'#b8333b':colors?.away||'#4475a9');teamMarkers.setColorAt(i,color.lerp(new T.Color(0xffffff),.24));}scene.add(teamMarkers);
  // Original white/charcoal football panel texture, actual physical diameter 22 cm.
  const bc=document.createElement('canvas');bc.width=256;bc.height=128;const ctx=bc.getContext('2d');
  ctx.fillStyle='#f1f0e9';ctx.fillRect(0,0,256,128);ctx.fillStyle='#262b31';
  for(const y of [10,45,83,118])for(let i=0;i<5;i++){
    const x=i*51.2+(y===45||y===118?25.6:0);
    for(const shift of [-256,0,256]){ctx.beginPath();for(let k=0;k<5;k++){const a=k*Math.PI*2/5-Math.PI/2,px=x+shift+9*Math.cos(a),py=y+9*Math.sin(a);if(k===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);}ctx.closePath();ctx.fill();}
  }
  const bt=new T.CanvasTexture(bc);bt.colorSpace=T.SRGBColorSpace;
  ball=mesh(new T.SphereGeometry(BALL_RADIUS,16,12),new T.MeshLambertMaterial({map:bt}),0,BALL_RADIUS,0);
  const ballShadow=new T.CircleGeometry(.16,12);ballShadow.rotateX(-Math.PI/2);
  ball.userData.shadow=mesh(ballShadow,new T.MeshBasicMaterial({color:0x172511,transparent:true,opacity:.35}),0,.03,0);
  const ringGeo=new T.RingGeometry(.43,.52,24);ringGeo.rotateX(-Math.PI/2);
  ownerMarker=mesh(ringGeo,new T.MeshBasicMaterial({color:0xf0ecb0,transparent:true,opacity:.83,depthWrite:false,side:T.DoubleSide}),0,.04,0);ownerMarker.visible=false;
  const ballRing=new T.RingGeometry(.34,.44,20);ballRing.rotateX(-Math.PI/2);
  ballMarker=mesh(ballRing,new T.MeshBasicMaterial({color:0xf2edc8,transparent:true,opacity:.58,depthWrite:false,side:T.DoubleSide}),0,.038,0);ballMarker.visible=false;

}

 function makeTexture(canvas,original){
  const tex=new T.CanvasTexture(canvas);tex.flipY=original.flipY;tex.colorSpace=original.colorSpace;tex.wrapS=original.wrapS;tex.wrapT=original.wrapT;tex.magFilter=original.magFilter;tex.minFilter=original.minFilter;tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return tex;
}
function cleanAtlas(original){
  // Player 03's photographic atlas uses a magenta key background. Extend nearest
  // foreground texels into that key region so UV edges and mipmaps never turn pink.
  const im=original.image,canvas=document.createElement('canvas');canvas.width=im.width;canvas.height=im.height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0);
  const w=canvas.width,h=canvas.height,img=ctx.getImageData(0,0,w,h),d=img.data,count=w*h;
  const marked=new Uint8Array(count),queue=new Int32Array(count);let tail=0,head=0;
  for(let k=0;k<count;k++){const i=k*4,r=d[i],g=d[i+1],b=d[i+2];if(r>160&&b>150&&r-g>90&&b-g>90)marked[k]=1;else queue[tail++]=k;}
  const fill=(j,q)=>{if(!marked[j])return;marked[j]=0;const i=j*4;d[i]=d[q];d[i+1]=d[q+1];d[i+2]=d[q+2];d[i+3]=255;queue[tail++]=j;};
  while(head<tail){const k=queue[head++],x=k%w,q=k*4;if(x>0)fill(k-1,q);if(x<w-1)fill(k+1,q);if(k>=w)fill(k-w,q);if(k<count-w)fill(k+w,q);}
  ctx.putImageData(img,0,0);return makeTexture(canvas,original);
}
function geometryLod(source,indices){
  // Keep the exact original positions, UVs, skin indices and weights. Only change triangle indices.
  const geo=new T.BufferGeometry();for(const [key,attr] of Object.entries(source.attributes))geo.setAttribute(key,attr);
  geo.setIndex(new T.BufferAttribute(indices,1));geo.boundingSphere=source.boundingSphere?.clone()||null;return geo;
}
function buildLods(source,meta,bytes){
  if(meta.version!==1||source.attributes.position.count!==meta.vertexCount||source.index.count/3!==meta.baseTriangles)throw Error('LOD does not match Player 03');
  source.computeBoundingSphere();const levels={high:source};
  for(const name of ['medium','low']){
    const x=meta.levels[name],indices=new Uint16Array(bytes,x.offset,x.count);
    if(indices.length%3||indices.some(i=>i>=meta.vertexCount))throw Error('Invalid LOD index');
    levels[name]=geometryLod(source,indices);
  }
  return levels;
}
function buildClips(data,names){
  if(data.version!==1)throw Error('Unknown animation data');
  const clips={};
  for(const name of names){
    const d=data.clips[name];if(!d)throw Error('Missing gait '+name);
    const tracks=d.tracks.map(([bone,prop,times,values])=>{
      const node=T.PropertyBinding.sanitizeNodeName(bone);
      return prop==='rotation'?new T.QuaternionKeyframeTrack(node+'.quaternion',times,values):new T.VectorKeyframeTrack(node+'.'+(prop==='translation'?'position':'scale'),times,values);
    });
    clips[name]=new T.AnimationClip(name,d.duration,tracks).optimize();
  }
  return clips;
}
function applyConstants(avatar,constants){
  for(const [bone,prop,values] of constants){
    const node=avatar.getObjectByName(T.PropertyBinding.sanitizeNodeName(bone));
    if(!node)throw Error('Animation bind node missing: '+bone);
    if(prop==='rotation')node.quaternion.fromArray(values).normalize();else node[prop==='translation'?'position':'scale'].fromArray(values);
  }
}

 function kitTexture(source,hex){
  const im=source.image,canvas=document.createElement('canvas'),s=Math.min(1,512/Math.max(im.width,im.height));
  canvas.width=Math.round(im.width*s);canvas.height=Math.round(im.height*s);
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0,canvas.width,canvas.height);
  const img=ctx.getImageData(0,0,canvas.width,canvas.height),d=img.data;
  const rgb=/^#[0-9a-f]{6}$/i.test(hex||'')?[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)):[40,78,126];
  for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2];
   if(b>r*1.09&&b>g*1.04&&b-r>7){const l=clamp((.24*r+.46*g+.30*b)/100,.45,1.55);for(let j=0;j<3;j++)d[i+j]=clamp(rgb[j]*l+12,0,255);}
  }
  ctx.putImageData(img,0,0);return collect(makeTexture(canvas,source));
 }
 function material(tex){return collect(new T.MeshLambertMaterial({map:tex,color:0xffffff,side:T.FrontSide}));}
 function refreshSize(){
  if(disposed||!renderer)return;
  const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();force=true;
 }
 function resolution(r){
  const value=Math.min(window.devicePixelRatio||1,r);
  if(value===pixelRatio)return;pixelRatio=value;renderer.setPixelRatio(value);refreshSize();
 }
 function cameraUpdate(w,dt,instant=false){
  const b=w.ball,fit=Math.max(1,1.68/camera.aspect);
  if(mode==='broadcast'){cameraPos.set(b.worldX*.66,40*fit,52*fit+b.worldZ*.25);target.set(b.worldX*.82,0,b.worldZ*.65);}
  else if(mode==='follow'){const p=w.players.find(p=>p.id===b.carrierId);const x=p?.worldX??b.worldX,z=p?.worldZ??b.worldZ;cameraPos.set(x+5,16*fit,z+22*fit);target.set(x,.8,z);}
  else {cameraPos.set(0,78*fit,50*fit);target.set(0,0,0);}
  const a=instant?1:1-Math.exp(-Math.max(.02,dt)*5);
  camera.position.lerp(cameraPos,a);aim.lerp(target,a);camera.lookAt(aim);camera.updateMatrixWorld();
 }
 function click(e){
  if(!lastModel||!onSelect)return;const r=renderer.domElement.getBoundingClientRect();
  let best=null,d=30;
  for(const p of lastModel.players){if((p.side==='home')!==lastOwnHome)continue;
   ray.set(p.worldX,.8,p.worldZ).project(camera);if(ray.z<-1||ray.z>1)continue;
   const dist=Math.hypot((ray.x*.5+.5)*r.width-(e.clientX-r.left),(.5-ray.y*.5)*r.height-(e.clientY-r.top));
   if(dist<d){d=dist;best=p;}
  }if(best)onSelect(best.id);
 }
 function lost(e){e.preventDefault();if(!disposed)onError?.(Error('WebGL 그래픽 연결이 종료되었습니다.'));}
 function dispose(){
  if(disposed)return;disposed=true;observer?.disconnect();
  if(renderer){renderer.domElement.removeEventListener('click',click);renderer.domElement.removeEventListener('webglcontextlost',lost);}
  for(const p of players){p.mixer.stopAllAction();p.mixer.uncacheRoot(p.avatar);}
  scene?.traverse(o=>{if(o.geometry&&!o.userData.careerAvatar)resources.add(o.geometry);const mats=Array.isArray(o.material)?o.material:[o.material];for(const m of mats)if(m){resources.add(m);if(m.map)resources.add(m.map);}});
  // All rendered avatar materials and LOD geometry belong to this mount.
  for(const r of resources)r?.dispose?.();
  renderer?.dispose();renderer?.forceContextLoss?.();renderer?.domElement.remove();
 }
 try{
  renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance',alpha:false});
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.domElement.setAttribute('aria-label','실시간 3D 경기장');renderer.domElement.setAttribute('role','img');host.append(renderer.domElement);
  scene=new T.Scene();camera=new T.PerspectiveCamera(48,1,.1,400);
  buildPitch();resolution(.78);refreshSize();observer=new ResizeObserver(refreshSize);observer.observe(host);
  renderer.domElement.addEventListener('click',click);renderer.domElement.addEventListener('webglcontextlost',lost);
  let sourceMesh;gltf.scene.traverse(o=>{if(o.isSkinnedMesh&&!sourceMesh)sourceMesh=o;});if(!sourceMesh)throw Error('선수 모델을 찾을 수 없습니다.');
  const lods=buildLods(sourceMesh.geometry,meta,lodBytes);collect(lods.medium);collect(lods.low);
  const clips=buildClips(gaitData,GAITS),actions=buildClips(actionData,['Kick_R','Trap','SaveLeft','SaveRight']);
  const cleaned=collect(cleanAtlas(sourceMesh.material.map));
  const kits={home:material(kitTexture(cleaned,colors?.home||'#173b70')),away:material(kitTexture(cleaned,colors?.away||'#ebebe9')),homeGK:material(kitTexture(cleaned,'#dbad32')),awayGK:material(kitTexture(cleaned,'#388d65'))};
  for(let i=0;i<PLAYERS;i++){
   const avatar=cloneSkeleton(gltf.scene),root=new T.Group(),kit=i===0?'homeGK':i===11?'awayGK':i<11?'home':'away';
   let skin;avatar.traverse(o=>{if(o.isSkinnedMesh){skin=o;o.userData.careerAvatar=true;o.material=kits[kit];o.geometry=lods.low;o.frustumCulled=false;}});
   avatar.scale.multiplyScalar(1.27);root.add(avatar);root.visible=false;scene.add(root);applyConstants(avatar,gaitData.constants);
   const mixer=new T.AnimationMixer(avatar),gaits=GAITS.map(n=>{const a=mixer.clipAction(clips[n]);a.play();a.paused=true;a.setEffectiveWeight(n==='Idle'?1:0);return a;});
   const skills=Object.values(actions).map(c=>{const a=mixer.clipAction(c);a.play();a.paused=true;a.setEffectiveWeight(0);return a;});
   mixer.update(0);
   players.push({root,avatar,skin,mixer,gaits,skills,id:null,phase:(i*.371)%1,heading:0,x:0,z:0,nextPose:0,weights:new Float32Array(4),action:null});
  }
  function draw(model,{ownHome=true,clock=0,now=performance.now(),paused=false,forceFrame=false}={}){
   if(disposed||!model||document.hidden)return;
   const sameClock=lastClock===clock;
   if(!force&&!forceFrame&&(paused&&sameClock||now-lastDraw<32))return;
   const snap=worldFrame(model);
   const dt=lastWall===null?0:Math.min(.25,Math.max(0,(now-lastWall)/1000));
   const physicsDt=lastSampleTime===null?0:Math.max(0,Math.min(.35,(clock-lastSampleTime)*5));
   const discontinuity=lastSampleTime===null||clock<lastSampleTime||clock-lastSampleTime>.36||Math.floor(clock)!==Math.floor(lastSampleTime)&&model.phase==='킥오프';
   lastWall=now;lastSampleTime=clock;lastClock=clock;lastOwnHome=ownHome;lastModel=snap;
   currentById.clear();
   for(const p of snap.players)currentById.set((p.side==='home'?0:11)+p.index,p);
   cameraUpdate(snap,dt,force||forceFrame||discontinuity);
   let active=0;
   for(let i=0;i<players.length;i++){
    const slot=players[i],p=currentById.get(i);slot.root.visible=!!p;
    if(!p){slot.id=null;tmp.scale.setScalar(0);tmp.position.set(0,0,0);tmp.updateMatrix();shadows.setMatrixAt(i,tmp.matrix);teamMarkers.setMatrixAt(i,tmp.matrix);continue;}
    active++;
    const fresh=slot.id!==p.id||discontinuity,dx=p.worldX-slot.x,dz=p.worldZ-slot.z,dist=Math.hypot(dx,dz);
    const vx=(p.vx||0)*105,vz=(p.vy||0)*68;
    // Exact engine x/z. Orientation and gait are presentation only.
    const face=p.speed>.25?Math.atan2(vx,vz):Math.atan2(snap.ball.worldX-p.worldX,snap.ball.worldZ-p.worldZ);
    slot.heading=fresh?face:slot.heading+clamp(angleDelta(slot.heading,face),-Math.max(.12,physicsDt*8),Math.max(.12,physicsDt*8));
    if(!fresh&&dist<5&&physicsDt>0){const stride=p.speed>5?3.12:p.speed>2.8?2.4:1.4;slot.phase+=dist/stride;}
    slot.id=p.id;slot.x=p.worldX;slot.z=p.worldZ;
    slot.root.position.set(p.worldX,.03,p.worldZ);slot.root.rotation.y=slot.heading;
    const detail=highQuality&&mode!=='wide'&&Math.hypot(camera.position.x-p.worldX,camera.position.z-p.worldZ)<45;
    const geo=detail?lods.medium:lods.low;if(slot.skin.geometry!==geo)slot.skin.geometry=geo;
    // A contact cue is inferred only from the authoritative carrier change;
    // it never changes player or ball trajectories.
    const prior=slot.wasCarrier,carrier=p.id===snap.ball.carrierId;
    if(!fresh&&!sameClock&&prior&&!carrier&&model.trail)slot.action={kind:0,start:clock};
    if(!fresh&&!sameClock&&!prior&&carrier)slot.action={kind:1,start:clock};
    if(fresh)slot.action=null;slot.wasCarrier=carrier;
    if(force||forceFrame||fresh||now>=slot.nextPose){
     gaitWeights(p.speed,slot.weights);const a=slot.action,elapsed=a?(clock-a.start)*5:0,duration=a?slot.skills[a.kind].getClip().duration:0,blend=a&&elapsed>=0&&elapsed<duration?Math.min(.85,elapsed/.08,(duration-elapsed)/.16):0;
     if(a&&elapsed>=duration)slot.action=null;
     for(let j=0;j<4;j++){const act=slot.gaits[j],len=act.getClip().duration;act.time=j===0?(clock*5+i*.143)%len:((slot.phase%1+1)%1)*len;act.setEffectiveWeight(slot.weights[j]*(1-blend));}
     for(let j=0;j<slot.skills.length;j++){const act=slot.skills[j];act.time=a?.kind===j?clamp(elapsed,0,act.getClip().duration-.00001):0;act.setEffectiveWeight(a?.kind===j?blend:0);}
     slot.mixer.update(0);slot.nextPose=now+(highQuality?50:metrics.fps>0&&metrics.fps<19?140:85)+(fresh?(i%4)*16:0);
    }
    tmp.position.set(p.worldX,.031,p.worldZ);tmp.rotation.set(0,slot.heading,0);tmp.scale.set(.62,1,.42);tmp.updateMatrix();shadows.setMatrixAt(i,tmp.matrix);
    tmp.position.set(p.worldX,.046,p.worldZ);tmp.rotation.set(0,0,0);tmp.scale.set(1,1,1);tmp.updateMatrix();teamMarkers.setMatrixAt(i,tmp.matrix);
   }
   shadows.instanceMatrix.needsUpdate=true;teamMarkers.instanceMatrix.needsUpdate=true;
   const b=snap.ball,dx=b.worldX-ball.position.x,dz=b.worldZ-ball.position.z,travel=Math.hypot(dx,dz);
   if(!discontinuity&&travel>.001&&travel<4){rollAxis.set(dz,0,-dx).multiplyScalar(1/travel);ball.rotateOnWorldAxis(rollAxis,travel/BALL_RADIUS);}
   else if(discontinuity)ball.rotation.set(0,0,0);
   ball.position.set(b.worldX,b.worldY,b.worldZ);
   // A small ground marker makes the regulation-sized ball readable at wide angle.
   ball.userData.shadow.position.set(b.worldX,.032,b.worldZ);ballMarker.visible=true;ballMarker.position.set(b.worldX,.038,b.worldZ);
   const holder=snap.players.find(p=>p.id===b.carrierId);ownerMarker.visible=!!holder;if(holder)ownerMarker.position.set(holder.worldX,.04,holder.worldZ);
   const before=performance.now();renderer.render(scene,camera);const after=performance.now();
   rendered++;metrics.players=active;metrics.rendered=rendered;metrics.draws=renderer.info.render.calls;metrics.triangles=renderer.info.render.triangles;metrics.clock=clock;
   if(!paused&&lastDraw>-Infinity&&now-lastDraw<500)frameTimes.push(now-lastDraw);
   lastDraw=now;force=false;
   host.dataset.players=String(active);host.dataset.clock=clock.toFixed(4);host.dataset.draws=String(metrics.draws);host.dataset.triangles=String(metrics.triangles);
   if(now-metricAt>=1200){
    if(frameTimes.length){const times=frameTimes.slice().sort((a,b)=>a-b);metrics.fps=1000/(times.reduce((a,b)=>a+b,0)/times.length);metrics.p95=times[Math.min(times.length-1,Math.ceil(times.length*.95)-1)];
     if(quality==='auto'){if(metrics.fps<19||metrics.p95>75){highQuality=false;resolution(Math.max(.5,pixelRatio-.12));}else if(metrics.fps>28&&metrics.p95<48){highQuality=true;resolution(Math.min(1,pixelRatio+.08));}}
     host.dataset.fps=metrics.fps.toFixed(1);host.dataset.p95=metrics.p95.toFixed(1);
    }frameTimes=[];metricAt=now;
   }
   host.dataset.renderMs=(after-before).toFixed(1);
  }
  return {draw,destroy:dispose,setCamera(value){if(['wide','broadcast','follow'].includes(value)){mode=value;force=true;}},metrics:()=>({...metrics}),canvas:renderer.domElement};
 }catch(error){dispose();throw error;}
}
