import {THREE as T,GLTFLoader,cloneSkeleton} from './vendor/three-runtime.mjs';
import {PLAYERS,STRIDE,createDrill,snapshot} from './motion.mjs';
const $=id=>document.getElementById(id);
const viewport=$('viewport'), status=$('status'), loading=$('loading');
const state={loadedCount:0,simTicks:0,positions:[],paused:false,fps:0,p95:0,draws:0,triangles:0,quality:'auto',camera:'wide',assetLoads:0};
window.__FORZA_3D_TEST__=state;
let renderer,scene,camera,worker,players=[],shadows,ball,ready=false,rate=1,running=true,hidden=document.hidden;
let latest=snapshot(createDrill()),prev=latest,receivedAt=performance.now(),lastFrame=performance.now(),metricAt=lastFrame,frameTimes=[],scale=1,slowWindows=0,fastWindows=0,frameCount=0;
let cameraMode='wide',qualityMode='auto';
const V=(x,y,z)=>new T.Vector3(x,y,z);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const cameraAim=V(0,0,0), cameraTarget=V(0,0,0), positionTarget=V(0,0,0), tmp=new T.Object3D();
const pitchW=105,pitchH=68;
function setStatus(message,mode='ready'){status.className='stage-status '+mode;status.lastElementChild.textContent=message;}
function fail(err){console.error(err);state.error=String(err);setStatus('로드 실패','error');loading.hidden=false;loading.querySelector('strong').textContent='3D 테스트를 실행할 수 없습니다';loading.querySelector('small').textContent=String(err.message||err).slice(0,160);loading.querySelector('.spinner').style.display='none';}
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
  scene.background=new T.Color(0x899b9f);scene.fog=new T.Fog(0x899b9f,145,320);
  scene.add(new T.HemisphereLight(0xf1f5ff,0x71805b,2.15));
  const sun=new T.DirectionalLight(0xfff2db,2.05);sun.position.set(-62,78,-42);scene.add(sun);
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
  // Flat alternating grass stripes, with shared geometries/materials.
  const base=new T.MeshStandardMaterial({color:0x38682c,roughness:1});
  mesh(new T.BoxGeometry(127,.12,88),base,0,-.08,0);
  const stripeGeo=new T.PlaneGeometry(8.75,68);stripeGeo.rotateX(-Math.PI/2);
  const stripeMats=[0x4c8130,0x3e752c].map(color=>new T.MeshStandardMaterial({color,roughness:1}));
  for(let i=0;i<12;i++)mesh(stripeGeo,stripeMats[i%2],-52.5+4.375+i*8.75,.008,0);
  const paintMat=new T.MeshBasicMaterial({color:0xe2e7d0,side:T.DoubleSide});
  const paintVertices=[];
  const mark=(x1,z1,x2,z2,w=.125)=>{
    const dx=x2-x1,dz=z2-z1,len=Math.hypot(dx,dz),nx=-dz/len*w/2,nz=dx/len*w/2;
    const a=[x1+nx,.026,z1+nz],b=[x1-nx,.026,z1-nz],c=[x2-nx,.026,z2-nz],d=[x2+nx,.026,z2+nz];
    paintVertices.push(...a,...b,...c,...a,...c,...d);
  };
  const rect=(x1,z1,x2,z2)=>{mark(x1,z1,x2,z1);mark(x2,z1,x2,z2);mark(x2,z2,x1,z2);mark(x1,z2,x1,z1);};
  const arc=(x,z,r,start,end)=>{const n=32;for(let i=0;i<n;i++){const a=start+(end-start)*i/n,b=start+(end-start)*(i+1)/n;mark(x+r*Math.cos(a),z+r*Math.sin(a),x+r*Math.cos(b),z+r*Math.sin(b));}};
  const spot=(x,z)=>{const g=new T.CircleGeometry(.17,12);g.rotateX(-Math.PI/2);mesh(g,paintMat,x,.029,z);};
  rect(-52.5,-34,52.5,34);mark(0,-34,0,34);arc(0,0,9.15,0,Math.PI*2);spot(0,0);
  for(const s of [-1,1]){rect(s*52.5,-20.16,s*36,20.16);rect(s*52.5,-9.16,s*47,9.16);spot(s*41.5,0);const a=Math.acos(5.5/9.15);arc(s*41.5,0,9.15,s===-1?-a:Math.PI-a,s===-1?a:Math.PI+a);}
  for(const sx of [-1,1])for(const sz of [-1,1])arc(sx*52.5,sz*34,1,sx===1?(sz===1?Math.PI:Math.PI/2):(sz===1?-Math.PI/2:0),sx===1?(sz===1?Math.PI*1.5:Math.PI):(sz===1?0:Math.PI/2));
  const paintGeo=new T.BufferGeometry();paintGeo.setAttribute('position',new T.Float32BufferAttribute(paintVertices,3));mesh(paintGeo,paintMat);
  const white=new T.MeshStandardMaterial({color:0xf6f6f2,roughness:.7});
  const bar=(a,b,r=.06)=>{const d=b.clone().sub(a),g=new T.CylinderGeometry(r,r,d.length(),8),m=mesh(g,white);m.position.copy(a.clone().add(b).multiplyScalar(.5));m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());};
  for(const s of [-1,1]){
    const x=s*52.5,back=s*54.8,half=3.66,h=2.44;
    for(const z of [-half,half]){bar(V(x,0,z),V(x,h,z));bar(V(x,h,z),V(back,h,z),.045);bar(V(back,0,z),V(back,h,z),.045);}
    bar(V(x,h,-half),V(x,h,half));bar(V(back,h,-half),V(back,h,half),.045);
    const lines=[],line=(a,b)=>lines.push(...a,...b);
    for(let i=0;i<=24;i++){let z=-half+i*half*2/24;line([back,0,z],[back,h,z]);line([x,h,z],[back,h,z]);}
    for(let i=0;i<=8;i++){let y=h*i/8;line([back,y,-half],[back,y,half]);for(const z of [-half,half])line([x,y,z],[back,y,z]);}
    for(let i=0;i<=8;i++){let gx=x+(back-x)*i/8;for(const z of [-half,half])line([gx,0,z],[gx,h,z]);}
    const ng=new T.BufferGeometry();ng.setAttribute('position',new T.Float32BufferAttribute(lines,3));scene.add(new T.LineSegments(ng,new T.LineBasicMaterial({color:0xf0f1dc,transparent:true,opacity:.6})));
  }
  // Low-cost original stadium: stepped concrete, seating tiers and perimeter boards.
  const concrete=new T.MeshStandardMaterial({color:0x82918d,roughness:1}), seatMat=new T.MeshStandardMaterial({color:0x334b56,roughness:1}), rail=new T.MeshStandardMaterial({color:0x1a3038,roughness:.85});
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
  const crowdGeo=new T.BoxGeometry(.33,.55,.30), crowdMat=new T.MeshLambertMaterial({color:0xffffff});
  const crowd=new T.InstancedMesh(crowdGeo,crowdMat,4*7*76);const palette=[0x344c5c,0x8a9c9e,0xd3c5aa,0x273841,0x637c72,0x52627a];let n=0;
  for(const s of [-1,1])for(let row=0;row<7;row++)for(let i=0;i<76;i++){
    const y=.55+row*.62+.39;
    for(const end of [false,true]){const a=(i-37.5)*(end?1.02:1.65);tmp.position.set(end?s*(61+row*1.65):a,y,end?a:s*(41+row*1.65));tmp.rotation.set(0,0,0);tmp.updateMatrix();crowd.setMatrixAt(n,tmp.matrix);crowd.setColorAt(n,new T.Color(palette[(n*13+row*3)%palette.length]));n++;}
  }
  crowd.instanceMatrix.needsUpdate=true;scene.add(crowd);
  batchStatic();
  const shadowGeo=new T.CircleGeometry(1,16);shadowGeo.rotateX(-Math.PI/2);
  shadows=new T.InstancedMesh(shadowGeo,new T.MeshBasicMaterial({color:0x132815,transparent:true,opacity:.25,depthWrite:false}),PLAYERS);shadows.frustumCulled=false;scene.add(shadows);
  ball=mesh(new T.SphereGeometry(.13,12,8),new T.MeshStandardMaterial({color:0xf4f2df,roughness:.65}),0,.15,0);
  // Mark the drill's ball visually; no physics or scoring is inferred.
  const ballShadow=new T.CircleGeometry(.16,12);ballShadow.rotateX(-Math.PI/2);
  ball.userData.shadow=mesh(ballShadow,new T.MeshBasicMaterial({color:0x172511,transparent:true,opacity:.35}),0,.03,0);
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
  while(head<tail){const k=queue[head++],x=k%w,y=Math.floor(k/w);for(const j of [x>0?k-1:-1,x<w-1?k+1:-1,y>0?k-w:-1,y<h-1?k+w:-1]){if(j<0||!marked[j])continue;marked[j]=0;const i=j*4,q=k*4;d[i]=d[q];d[i+1]=d[q+1];d[i+2]=d[q+2];d[i+3]=255;queue[tail++]=j;}}
  ctx.putImageData(img,0,0);return makeTexture(canvas,original);
}
function recolor(source,kit){
  const m=source.clone();
  if(!source.map)return m;
  const original=source.map,im=original.image,canvas=document.createElement('canvas');canvas.width=im.width;canvas.height=im.height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0);const img=ctx.getImageData(0,0,canvas.width,canvas.height),d=img.data;
  const targets={away:[1.65,.58,.33],homeGK:[.52,1.45,.64],awayGK:[1.4,1.15,.32]},target=targets[kit];
  for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2];if(b>r*1.09&&b>g*1.04&&b-r>7){const l=.24*r+.46*g+.30*b;d[i]=Math.min(255,l*target[0]+(kit==='away'?60:20));d[i+1]=Math.min(255,l*target[1]+(kit==='homeGK'?36:14));d[i+2]=Math.min(255,l*target[2]+10);}}
  ctx.putImageData(img,0,0);m.map=makeTexture(canvas,original);m.needsUpdate=true;return m;
}
async function loadPlayers(){
  state.assetLoads++;
  const gltf=await new GLTFLoader().loadAsync('./assets/player-03.glb'),model=gltf.scene;
  let material;model.traverse(o=>{if(o.isSkinnedMesh&&!material)material=o.material;});if(!material)throw Error('스킨 메시 없음');
  const clips=Object.fromEntries(gltf.animations.map(x=>[x.name,x]));
  if(!clips.Idle||!clips.Run)throw Error('Idle / Run 애니메이션 없음');
  material=material.clone();material.map=cleanAtlas(material.map);material.needsUpdate=true;
  const kits={home:material,away:recolor(material,'away'),homeGK:recolor(material,'homeGK'),awayGK:recolor(material,'awayGK')};
  for(let i=0;i<PLAYERS;i++){
    const avatar=cloneSkeleton(model);const kit=i===0?'homeGK':i===11?'awayGK':i<11?'home':'away';
    avatar.traverse(o=>{if(o.isSkinnedMesh){o.material=kits[kit];o.frustumCulled=false;}});
    const root=new T.Group();root.add(avatar);scene.add(root);root.position.set(latest.positions[i*STRIDE],.03,latest.positions[i*STRIDE+1]);root.rotation.y=latest.positions[i*STRIDE+2];
    const mixer=new T.AnimationMixer(avatar),idle=mixer.clipAction(clips.Idle),run=mixer.clipAction(clips.Run);
    idle.play();idle.time=(i*.097)%clips.Idle.duration;run.play();run.time=(i*.137)%clips.Run.duration;run.setEffectiveWeight(0);
    players.push({root,mixer,idle,run,blend:0,heading:root.rotation.y});
  }
  state.loadedCount=players.length;state.positions=Array.from(latest.positions);$('count').textContent=players.length+' / 22';
  ready=true;metricAt=lastFrame=performance.now();frameCount=0;frameTimes=[];document.body.dataset.ready='true';loading.hidden=true;setStatus('이동 테스트 실행 중');
  $('play').disabled=false;$('reset').disabled=false;
}
function applyScale(){
  const dpr=window.devicePixelRatio||1;
  const factors={high:Math.min(dpr,1.5),medium:Math.min(dpr,1),low:Math.min(dpr,.65)};
  if(qualityMode!=='auto')scale=factors[qualityMode];else scale=clamp(scale,.6,Math.min(dpr,1.5));
  renderer.setPixelRatio(scale);resize();$('scale').textContent=scale.toFixed(2)+'×';
}
function resize(){if(!renderer)return;const w=viewport.clientWidth,h=viewport.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
function updateCamera(dt,instant=false){
  const aspect=camera.aspect||1,fit=Math.max(1,1.65/aspect),x=latest.ballX,z=latest.ballZ;
  if(cameraMode==='wide'){positionTarget.set(0,65*fit,70*fit);cameraTarget.set(0,0,0);}
  else if(cameraMode==='broadcast'){positionTarget.set(x*.66,40*fit,52*fit+z*.3);cameraTarget.set(x*.8,0,z*.7);}
  else{positionTarget.set(x*.94,17*fit,25*fit+z*.9);cameraTarget.set(x,0,z);}
  const a=instant?1:1-Math.exp(-dt*3.6);
  camera.position.lerp(positionTarget,a);cameraAim.lerp(cameraTarget,a);camera.lookAt(cameraAim);
}
function syncRun(){worker?.postMessage({type:'run',value:ready&&running&&!hidden});state.paused=!running;$('play').textContent=running?'일시정지':'계속하기';if(ready)setStatus(running?'이동 테스트 실행 중':'일시정지');}
function updatePlayers(dt,now){
  const alpha=clamp((now-receivedAt)/50,0,1);
  for(let i=0;i<players.length;i++){
    const p=players[i],k=i*STRIDE,a=prev.positions,b=latest.positions;
    p.root.position.x=T.MathUtils.lerp(a[k],b[k],alpha);p.root.position.z=T.MathUtils.lerp(a[k+1],b[k+1],alpha);
    const goal=a[k+2]+angleDelta(a[k+2],b[k+2])*alpha;p.heading+=angleDelta(p.heading,goal)*(1-Math.exp(-dt*10));p.root.rotation.y=p.heading;
    const speed=T.MathUtils.lerp(a[k+3],b[k+3],alpha),weight=clamp((speed-.15)/1.45,0,1);
    p.blend=T.MathUtils.lerp(p.blend,weight,1-Math.exp(-dt*8));
    p.idle.setEffectiveWeight(1-p.blend);p.run.setEffectiveWeight(p.blend);p.run.setEffectiveTimeScale(clamp(speed/3.5,.4,1.65));p.mixer.update(dt*rate);
    tmp.position.set(p.root.position.x,.031,p.root.position.z);tmp.rotation.set(0,p.heading,0);tmp.scale.set(.49,1,.33);tmp.updateMatrix();shadows.setMatrixAt(i,tmp.matrix);
  }
  shadows.instanceMatrix.needsUpdate=true;
  ball.position.x=T.MathUtils.lerp(prev.ballX,latest.ballX,alpha);ball.position.z=T.MathUtils.lerp(prev.ballZ,latest.ballZ,alpha);ball.userData.shadow.position.set(ball.position.x,.032,ball.position.z);
}
function showMetrics(now){
  const elapsed=now-metricAt;if(elapsed<1000)return;
  const fps=frameCount*1000/elapsed,sorted=frameTimes.slice().sort((a,b)=>a-b),p95=sorted[Math.max(0,Math.ceil(sorted.length*.95)-1)]||0;
  state.fps=Number(fps.toFixed(1));state.p95=Number(p95.toFixed(1));state.draws=renderer.info.render.calls;state.triangles=renderer.info.render.triangles;
  $('fps').textContent=state.fps.toFixed(1);$('p95').textContent=state.p95.toFixed(1)+' ms';$('draws').textContent=state.draws.toLocaleString();$('triangles').textContent=state.triangles.toLocaleString();$('ticks').textContent=state.simTicks.toLocaleString()+' ticks';
  const t=Math.floor(latest.time);$('clock').textContent=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
  if(ready&&running&&qualityMode==='auto'){
    slowWindows=fps<43?slowWindows+1:0;fastWindows=fps>57?fastWindows+1:0;
    if(slowWindows>=3&&scale>.61){scale=Math.max(.6,scale-.2);slowWindows=0;applyScale();}
    if(fastWindows>=10&&scale<Math.min(window.devicePixelRatio||1,1.5)){scale=Math.min(Math.min(window.devicePixelRatio||1,1.5),scale+.10);fastWindows=0;applyScale();}
  }
  frameTimes=[];frameCount=0;metricAt=now;
}
function frame(now){
  requestAnimationFrame(frame);if(hidden){lastFrame=now;return;}const raw=now-lastFrame,dt=clamp(raw/1000,0,.1);lastFrame=now;
  if(ready&&running)updatePlayers(dt,now);updateCamera(Math.min(raw/1000,.5));renderer.render(scene,camera);
  if(raw>0&&raw<2000){frameTimes.push(raw);frameCount++;}showMetrics(now);
}
async function init(){
  renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:false});renderer.outputColorSpace=T.SRGBColorSpace;viewport.appendChild(renderer.domElement);
  scene=new T.Scene();camera=new T.PerspectiveCamera(48,1,.1,400);
  scale=Math.min(window.devicePixelRatio||1,1.25);applyScale();buildPitch();updateCamera(0,true);
  new ResizeObserver(resize).observe(viewport);
  worker=new Worker('./motion-worker.mjs',{type:'module'});worker.onmessage=({data})=>{prev=latest;latest=data;receivedAt=performance.now();state.simTicks=data.tick;state.positions=Array.from(data.positions);};worker.onerror=e=>fail(e);
  $('play').onclick=()=>{running=!running;syncRun();};
  $('reset').onclick=()=>{const initial=snapshot(createDrill());prev=latest=initial;receivedAt=performance.now();for(const p of players){p.mixer.setTime(0);p.blend=0;}worker.postMessage({type:'reset'});running=true;syncRun();};
  $('camera').onchange=e=>{cameraMode=state.camera=e.target.value;};
  $('quality').onchange=e=>{qualityMode=state.quality=e.target.value;slowWindows=fastWindows=0;if(qualityMode==='auto')scale=Math.min(window.devicePixelRatio||1,1.25);applyScale();};
  $('rate').onchange=e=>{rate=Number(e.target.value);worker.postMessage({type:'rate',value:rate});};
  document.addEventListener('visibilitychange',()=>{hidden=document.hidden;lastFrame=metricAt=performance.now();frameCount=0;frameTimes=[];syncRun();});
  requestAnimationFrame(frame);await loadPlayers();syncRun();
}
init().catch(fail);
