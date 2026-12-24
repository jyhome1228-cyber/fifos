import {refereeRoster,RULE_LABELS} from './match-rules.mjs';
import {THREE as T,GLTFLoader,cloneSkeleton} from './vendor/three-runtime.mjs';
import {PLAYERS,STRIDE,createDrill,snapshot,gaitWeights,clamp,angleDelta} from './motion.mjs';
import {createBallDrill,ballSnapshot,BALL_RADIUS,ACTION,actionDuration} from './ball-motion.mjs';
import {ROLES} from './tactics.mjs';
import {TEST_ROSTER} from './player-abilities.mjs';
import {createLineupUI} from './lineup-ui.mjs';
import {TACTIC_PRESETS} from './manager-tactics.mjs';
import {FIELD_X,GOAL_HALF,GOAL_HEIGHT,GOAL_DEPTH} from './shot-physics.mjs';
import {QUALITY,LEVELS,AdaptiveQuality,SnapshotBuffer,selectLod} from './render-policy.mjs';
const $=id=>document.getElementById(id);
const viewport=$('viewport'), status=$('status'), loading=$('loading');
const state={loadedCount:0,simTicks:0,positions:[],paused:false,fps:0,p95:0,draws:0,triangles:0,quality:'auto',profile:'medium',camera:'wide',assetLoads:0,lod:{high:0,medium:0,low:0,culled:0},poseUpdates:0,renderedFrames:0,playerTriangles:0,assetReadyMs:0,gaitClips:[],actionClips:[],mode:'ball',owner:-1,ballMode:'owned',event:null,stats:null,tactics:null,manager:null,managerAck:null,lineup:null,lineupAck:null,abilities:null,simTime:0,resetSerial:0,ballPosition:null,activeActions:0,actionSamples:0};
window.__FORZA_3D_TEST__=state;
let renderer,scene,camera,worker,players=[],shadows,ball,ownerMarker,ballMarker,crowd,crowdHigh,crowdLow,ready=false,running=true,hidden=document.hidden;
const buffer=new SnapshotBuffer(110),adaptive=new AdaptiveQuality(innerWidth<700?0:1);
let latest=ballSnapshot(createBallDrill({abilities:true,lineups:true,rules:true})),display=latest,lastFrame=performance.now(),metricAt=lastFrame,frameTimes=[],scale=1,frameCount=0,epoch=0,dirtyUntil=Infinity,forcePose=true,poseCounter=0;
let cameraMode='wide',qualityMode='auto',drillMode='ball',profile=adaptive.tier,rendererHeight=1,shownEvent=-1,ballReset=true;
const V=(x,y,z)=>new T.Vector3(x,y,z);
const cameraAim=V(0,0,0), cameraTarget=V(0,0,0), positionTarget=V(0,0,0), tmp=new T.Object3D();
const frustum=new T.Frustum(),projectionView=new T.Matrix4(),playerSphere=new T.Sphere(V(0,0,0),1.45),camSpace=V(0,0,0);
const managerButtons=Array.from(document.querySelectorAll('[data-manager-team]'));
let nextManagerOrder=0,pendingManager=[null,null],managerSyncKey='',managerShapeAt=-Infinity;
const labelProfile={low:'낮음',medium:'균형',high:'높음',original:'원본'};
const GAITS=['Idle','Walk','Jog','Sprint'];
const INTERACTIONS=['Kick_R','Trap','SaveLeft','SaveRight'];
const rollAxis=V(0,0,0);
const identityLabel=(i,identity=latest.lineup?.active[i])=>i<0||i==null?'—':(identity?.role??ROLES[i%11])+' '+String(identity?.shirt??i%11+1).padStart(2,'0');
const labelPlayer=(i,identity)=>i<0||i==null?'—':(i<11?'HOME ':'AWAY ')+identityLabel(i,identity);
const lineupUI=createLineupUI($('lineup-controls'),data=>worker?.postMessage({...data,epoch}));
let lineupHudRevision=-1,subOverlaySerial=-1;
const abilityLabels={pace:'주력',acceleration:'가속',passing:'패스',control:'볼 컨트롤',finishing:'골 결정력',defending:'수비',decisions:'판단력',stamina:'지구력',keeping:'골키퍼'};
const abilitySelect=$('ability-player');
for(let i=0;i<PLAYERS;i++){const option=document.createElement('option');option.value=String(i);option.textContent=labelPlayer(i);abilitySelect.append(option);}
let abilityAt=-Infinity,selectedAbility=-1,selectedIdentity=-1;
function syncAbilityHud(ability,force=false){
  const visible=drillMode==='ball'&&!!ability;
  $('ability-hud').hidden=!visible;if(!visible)return;
  const now=performance.now(),i=Number(abilitySelect.value);
  const a=latest.lineup?.active[i],identity=a?.id??i;
  if(force||selectedAbility!==i||selectedIdentity!==identity){
    selectedAbility=i;selectedIdentity=identity;const p=a?.profile??TEST_ROSTER[i];$('ability-ratings').replaceChildren(...Object.entries(abilityLabels).filter(([k])=>i%11===0||k!=='keeping').map(([k,name])=>{
      const span=document.createElement('span'),rating=document.createElement('strong');span.textContent=name+' ';rating.textContent=p[k];rating.dataset.band=p[k]>=90?'elite':p[k]>=80?'high':'normal';span.append(rating);return span;
    }));
  }else if(now-abilityAt<400)return;
  abilityAt=now;
  for(let t=0;t<2;t++){
    $('condition-'+t).textContent=ability.average[t].toFixed(1)+'%';$('condition-meter-'+t).value=ability.average[t];
  }
  $('player-condition').textContent=ability.energy[i].toFixed(1)+'%';
  $('player-speed').textContent=(latest.positions?.[i*STRIDE+3]??0).toFixed(1)+' m/s';
  $('player-distance').textContent=ability.distance[i].toLocaleString()+' m';
  const individual=ability.individual[i];$('player-passes').textContent=individual.completed+' / '+individual.passes;
  $('player-shots').textContent=individual.shots;$('player-steals').textContent=individual.steals;$('player-saves').textContent=individual.saves;
}
abilitySelect.onchange=()=>syncAbilityHud(state.abilities??latest.abilities,true);
const roleLabel=i=>identityLabel(i);
const phaseLabel={build:'빌드업',advance:'공격 전개',final:'파이널 서드',counter:'역습',counterpress:'전환 압박',defend:'수비 블록',contest:'볼 경합',restart:'재개'};
const labelEvent={...RULE_LABELS,dribble:'드리블',prepare:'패스 준비',pass:'패스',receive:'볼 트래핑',intercept:'패스 차단',recover:'볼 회수',loose:'루즈볼',out:'아웃 오브 플레이',restart:'재개',shotPrepare:'슛 준비',shot:'슈팅',save:'골키퍼 선방',block:'슈팅 차단',woodwork:'골대 강타',goal:'득점',kickoff:'킥오프',challenge:'볼 탈취'};
const markDirty=(ms=1500)=>{dirtyUntil=Math.max(Number.isFinite(dirtyUntil)?dirtyUntil:0,performance.now()+ms);};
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
  // A single mipmapped pitch atlas keeps the white lines stable on distant/mobile views,
  // unlike subpixel geometry strips. Geometry, markings and grass share one draw call.
  mesh(new T.BoxGeometry(127,.12,88),new T.MeshLambertMaterial({color:0x38682c}),0,-.08,0);
  const pitchCanvas=document.createElement('canvas');pitchCanvas.width=2048;pitchCanvas.height=1328;
  const pitchCtx=pitchCanvas.getContext('2d');pitchCtx.scale(pitchCanvas.width/105,pitchCanvas.height/68);pitchCtx.translate(52.5,34);
  for(let i=0;i<12;i++){pitchCtx.fillStyle=i%2?'#3e752c':'#4c8130';pitchCtx.fillRect(-52.5+i*8.75,-34,8.76,68);}
  // The fine mowing texture averages out through mipmaps at distance.
  let seed=123456;
  for(let i=0;i<24000;i++){seed=(1664525*seed+1013904223)>>>0;const x=seed/4294967296*105-52.5;seed=(1664525*seed+1013904223)>>>0;const z=seed/4294967296*68-34;pitchCtx.fillStyle=i%2?'rgba(12,29,11,.045)':'rgba(220,233,173,.04)';pitchCtx.fillRect(x,z,.12,.26);}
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
  crowdHigh=new T.BoxGeometry(.33,.55,.30);
  // Crossed upright quads retain crowd silhouettes while using 4 instead of 12 triangles per instance.
  crowdLow=new T.BufferGeometry();crowdLow.setAttribute('position',new T.Float32BufferAttribute([-.165,-.275,0,.165,-.275,0,.165,.275,0,-.165,-.275,0,.165,.275,0,-.165,.275,0,0,-.275,-.15,0,-.275,.15,0,.275,.15,0,-.275,-.15,0,.275,.15,0,.275,-.15],3));crowdLow.computeVertexNormals();
  const crowdMat=new T.MeshLambertMaterial({color:0xffffff,side:T.DoubleSide});
  crowd=new T.InstancedMesh(crowdLow,crowdMat,4*7*76);const palette=[0x344c5c,0x8a9c9e,0xd3c5aa,0x273841,0x637c72,0x52627a];let n=0;
  for(const s of [-1,1])for(let row=0;row<7;row++)for(let i=0;i<76;i++){
    const y=.55+row*.62+.39;
    for(const end of [false,true]){const a=(i-37.5)*(end?1.02:1.65);tmp.position.set(end?s*(61+row*1.65):a,y,end?a:s*(41+row*1.65));tmp.rotation.set(0,0,0);tmp.updateMatrix();crowd.setMatrixAt(n,tmp.matrix);crowd.setColorAt(n,new T.Color(palette[(n*13+row*3)%palette.length]));n++;}
  }
  crowd.instanceMatrix.needsUpdate=true;scene.add(crowd);
  batchStatic();
  const shadowGeo=new T.CircleGeometry(1,16);shadowGeo.rotateX(-Math.PI/2);
  shadows=new T.InstancedMesh(shadowGeo,new T.MeshBasicMaterial({color:0x132815,transparent:true,opacity:.25,depthWrite:false}),PLAYERS);shadows.frustumCulled=false;scene.add(shadows);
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
  const ballRing=new T.RingGeometry(.23,.29,20);ballRing.rotateX(-Math.PI/2);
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
function recolor(source,kit){
  const m=source.clone();
  if(!source.map)return m;
  const original=source.map,im=original.image,canvas=document.createElement('canvas');canvas.width=im.width;canvas.height=im.height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0);const img=ctx.getImageData(0,0,canvas.width,canvas.height),d=img.data;
  const targets={away:[1.65,.58,.33],homeGK:[.52,1.45,.64],awayGK:[1.4,1.15,.32]},target=targets[kit];
  for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2];if(b>r*1.09&&b>g*1.04&&b-r>7){const l=.24*r+.46*g+.30*b;d[i]=Math.min(255,l*target[0]+(kit==='away'?60:20));d[i+1]=Math.min(255,l*target[1]+(kit==='homeGK'?36:14));d[i+2]=Math.min(255,l*target[2]+10);}}
  ctx.putImageData(img,0,0);m.map=makeTexture(canvas,original);m.needsUpdate=true;return m;
}
async function getAsset(path,format){
  const response=await fetch(path);if(!response.ok)throw Error(path+' '+response.status);
  return format==='json'?response.json():response.arrayBuffer();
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
function liteMaterial(source){
  // Same atlas and skinning, with a cheaper shader and smaller texture at match-camera distance.
  const im=source.map.image,canvas=document.createElement('canvas'),ratio=Math.min(1,512/Math.max(im.width,im.height));
  canvas.width=Math.round(im.width*ratio);canvas.height=Math.round(im.height*ratio);canvas.getContext('2d').drawImage(im,0,0,canvas.width,canvas.height);
  return new T.MeshLambertMaterial({map:makeTexture(canvas,source.map),color:source.color,side:source.side});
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
async function loadPlayers(){
  const started=performance.now();state.assetLoads++;
  // One original model fetch; the additional files contain only reduced index buffers and animation channels.
  const [gltf,meta,lodBytes,gaitData,actionData]=await Promise.all([
    new GLTFLoader().loadAsync('./assets/player-03.glb'),getAsset('./assets/player-03-lod.json','json'),
    getAsset('./assets/player-03-lod.bin','arrayBuffer'),getAsset('./assets/player-03-gaits.json','json'),getAsset('./assets/player-03-actions.json','json')
  ]);
  const model=gltf.scene;let sourceMesh;model.traverse(o=>{if(o.isSkinnedMesh&&!sourceMesh)sourceMesh=o;});if(!sourceMesh)throw Error('스킨 메시 없음');
  const lods=buildLods(sourceMesh.geometry,meta,lodBytes),clips={...buildClips(gaitData,GAITS),...buildClips(actionData,INTERACTIONS)};
  let material=sourceMesh.material.clone();material.map=cleanAtlas(material.map);material.needsUpdate=true;
  const kits={home:material,away:recolor(material,'away'),homeGK:recolor(material,'homeGK'),awayGK:recolor(material,'awayGK')},lite={};
  for(const [name,mat] of Object.entries(kits))lite[name]=liteMaterial(mat);
  for(let i=0;i<PLAYERS;i++){
    const avatar=cloneSkeleton(model),kit=i===0?'homeGK':i===11?'awayGK':i<11?'home':'away';
    let skin;avatar.traverse(o=>{if(o.isSkinnedMesh){skin=o;o.material=lite[kit];o.geometry=lods.low;o.frustumCulled=false;}});
    applyConstants(avatar,gaitData.constants);
    const root=new T.Group();root.add(avatar);scene.add(root);root.position.set(latest.positions[i*STRIDE],.03,latest.positions[i*STRIDE+1]);root.rotation.y=latest.positions[i*STRIDE+2];
    const mixer=new T.AnimationMixer(avatar),actions=GAITS.map(name=>{
      const action=mixer.clipAction(clips[name]);action.play();action.paused=true;action.setEffectiveWeight(name==='Idle'?1:0);return action;
    });
    const interact=INTERACTIONS.map(name=>{const action=mixer.clipAction(clips[name]);action.play();action.paused=true;action.setEffectiveWeight(0);return action;});
    const weights=new Float32Array([1,0,0,0]);mixer.update(0);
    players.push({root,skin,avatar,mixer,actions,interact,actionKind:0,weights,kit,highMat:kits[kit],liteMat:lite[kit],lods,lod:'low',nextPose:0,visible:true,heading:root.rotation.y});
  }
  state.loadedCount=players.length;state.positions=Array.from(latest.positions);state.gaitClips=GAITS.slice();state.actionClips=INTERACTIONS.slice();state.assetReadyMs=Math.round(performance.now()-started);$('count').textContent=players.length+' / 22';
  ready=true;applyProfile();metricAt=lastFrame=performance.now();frameCount=0;frameTimes=[];document.body.dataset.ready='true';loading.hidden=true;setStatus(drillMode==='ball'?'볼 플레이 실행 중':'이동 테스트 실행 중');
  $('play').disabled=false;$('reset').disabled=false;
}
function applyProfile(){
  const dpr=window.devicePixelRatio||1;
  profile=qualityMode==='auto'?adaptive.tier:qualityMode;
  state.profile=profile;
  scale=Math.min(dpr,QUALITY[profile].resolution);
  renderer.setPixelRatio(scale);resize();$('scale').textContent=scale.toFixed(2)+'×';
  if(crowd)crowd.geometry=QUALITY[profile].crowd==='high'?crowdHigh:crowdLow;
  if($('profile'))$('profile').textContent=(qualityMode==='auto'?'자동 · ':'')+labelProfile[profile];
  forcePose=true;markDirty();
}
function resize(){if(!renderer)return;const w=viewport.clientWidth,h=viewport.clientHeight;if(!w||!h)return;rendererHeight=h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();markDirty();}
function updateCamera(dt,instant=false){
  const aspect=camera.aspect||1,fit=Math.max(1,1.65/aspect),x=display.ballX,z=display.ballZ;
  if(cameraMode==='wide'){positionTarget.set(0,65*fit,70*fit);cameraTarget.set(0,0,0);}
  else if(cameraMode==='broadcast'){positionTarget.set(x*.66,40*fit,52*fit+z*.3);cameraTarget.set(x*.8,0,z*.7);}
  else if(cameraMode==='close'){positionTarget.set(x*.94,17*fit,25*fit+z*.9);cameraTarget.set(x,0,z);}
  else{
    // Fixed sideline-style tracking angle: inspect a full-size avatar without chasing every yaw change.
    const follow=display.owner>=0?display.owner:display.receiver>=0?display.receiver:display.ballMode==='shot'||display.ballMode==='goal'?(display.ballX>0?11:0):9;
    const k=follow*STRIDE,px=display.positions[k],pz=display.positions[k+1];
    positionTarget.set(px+3.5*fit,2.65*fit,pz+4.9*fit);cameraTarget.set(px,.94,pz);
  }
  const a=instant?1:1-Math.exp(-dt*(cameraMode==='player'?6:3.6));
  camera.position.lerp(positionTarget,a);cameraAim.lerp(cameraTarget,a);camera.lookAt(cameraAim);camera.updateMatrixWorld();
  projectionView.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(projectionView);
}
function syncRun(){
  worker?.postMessage({type:'run',value:ready&&running&&!hidden});state.paused=!running;$('play').textContent=running?'일시정지':'계속하기';if(ready)setStatus(running?(drillMode==='ball'?'볼 플레이 실행 중':'이동 테스트 실행 중'):'일시정지');
  if(running){buffer.clear();lastFrame=metricAt=performance.now();frameCount=0;frameTimes=[];}
  forcePose=true;markDirty();
}
function updateTransforms(sample){
  const coords=sample.positions;
  for(let i=0;i<players.length;i++){
    const p=players[i],k=i*STRIDE;
    p.root.position.set(coords[k],.03,coords[k+1]);p.root.rotation.y=coords[k+2];p.heading=coords[k+2];
    tmp.position.set(coords[k],.031,coords[k+1]);tmp.rotation.set(0,p.heading,0);tmp.scale.set(sample.rules?.dismissed[i]?0:.49,1,sample.rules?.dismissed[i]?0:.33);tmp.updateMatrix();shadows.setMatrixAt(i,tmp.matrix);
  }
  shadows.instanceMatrix.needsUpdate=true;
  const dx=sample.ballX-ball.position.x,dz=sample.ballZ-ball.position.z,travel=Math.hypot(dx,dz);
  if(!ballReset&&travel>.0001&&travel<3){rollAxis.set(dz,0,-dx).multiplyScalar(1/travel);ball.rotateOnWorldAxis(rollAxis,travel/BALL_RADIUS);}
  if(ballReset){ball.rotation.set(0,0,0);ballReset=false;}
  ball.position.set(sample.ballX,sample.ballY??BALL_RADIUS,sample.ballZ);
  ball.userData.shadow.position.set(ball.position.x,.032,ball.position.z);
  ball.userData.shadow.scale.setScalar(1+Math.max(0,ball.position.y-BALL_RADIUS)*.6);
  const owned=sample.mode==='ball'&&sample.owner>=0;
  ownerMarker.visible=owned;ballMarker.visible=sample.mode==='ball';
  if(owned){const k=sample.owner*STRIDE;ownerMarker.position.set(coords[k],.04,coords[k+1]);}
  ballMarker.position.set(sample.ballX,.038,sample.ballZ);
  updatePlayHud(sample);
}
function syncManagerControls(manager,force=false){
  $('manager-controls').hidden=drillMode!=='ball';
  const enabled=ready&&drillMode==='ball'&&!!manager&&!['fulltime','abandoned'].includes(latest.rules?.phase);
  const key=JSON.stringify([enabled,manager?.presets,manager?.revision,pendingManager.map(x=>x?.id)]);
  if(force||key!==managerSyncKey){
    managerSyncKey=key;
    for(const button of managerButtons){
      const t=Number(button.dataset.managerTeam),id=button.dataset.preset;
      button.disabled=!enabled;
      button.setAttribute('aria-pressed',String((manager?.presets?.[t]??'balanced')===id));
      button.dataset.pending=String(pendingManager[t]?.preset===id);
    }
    for(let t=0;t<2;t++){
      const id=manager?.presets?.[t]??'balanced',p=TACTIC_PRESETS[id];
      $('manager-description-'+t).textContent=p.line+' 수비 라인 · '+p.pressure+' 압박';
      $('manager-ack-'+t).textContent=pendingManager[t]?'지시 전달 중':manager?.changes[t]>0?p.label+' 적용 완료':p.label;
      $('manager-ack-'+t).dataset.pending=String(!!pendingManager[t]);
    }
  }
  // Player positions are sampled by the worker; throttle text updates separately from rendering.
  const now=performance.now();
  if(manager&&(force||now-managerShapeAt>=400)){
    managerShapeAt=now;
    for(let t=0;t<2;t++){
      const shape=manager.shape[t];
      $('manager-shape-'+t).textContent='수비 라인 '+shape.line.toFixed(1)+'m · 폭 '+shape.width.toFixed(1)+'m';
    }
  }
}
function syncLineupHud(force=false){
  const l=latest.lineup;
  lineupUI.sync(l,latest.abilities,ready&&drillMode==='ball'&&!['fulltime','abandoned'].includes(latest.rules?.phase),force);
  if(l&&(force||l.revision!==lineupHudRevision)){
    lineupHudRevision=l.revision;
    for(let t=0;t<2;t++)$('live-formation-'+t).textContent=l.formations[t];
    for(let i=0;i<PLAYERS;i++)abilitySelect.options[i].textContent=labelPlayer(i);
    syncAbilityHud(latest.abilities,true);
  }
}
function showSubOverlay(sample){
  const batch=sample.lineup?.lastBatch,box=$('sub-overlay'),visible=sample.mode==='ball'&&batch&&sample.time-batch.time<4;
  box.hidden=!visible;if(!visible)return;
  if(subOverlaySerial===batch.serial)return;subOverlaySerial=batch.serial;
  const items=[0,1].map(t=>{
    const team=batch.items.filter(e=>e.team===t);if(!team.length)return null;
    const node=document.createElement('div');node.className='sub-overlay-team';const label=document.createElement('b');label.textContent=t===0?'HOME':'AWAY';node.append(label);
    for(const e of team){const span=document.createElement('span');span.textContent=String(e.outShirt).padStart(2,'0')+' OUT  →  '+String(e.inShirt).padStart(2,'0')+' IN · '+e.role;node.append(span);}return node;
  }).filter(Boolean);
  $('sub-overlay-items').replaceChildren(...items);box.classList.remove('sub-enter');void box.offsetWidth;box.classList.add('sub-enter');
}
let rulesHudKey='',resultKey='';
function updateRulesHud(sample){
 const r=sample.rules;$('rules-controls').hidden=!r;if(!r)return;
 const time=Math.floor((r.half-1)*r.halfSeconds+Math.min(r.elapsed,r.halfSeconds)),plus=Math.max(0,Math.floor(r.elapsed-r.halfSeconds));
 $('clock').textContent=String(Math.floor(time/60)).padStart(2,'0')+':'+String(time%60).padStart(2,'0')+(plus?' +'+Math.floor(plus/60)+':'+String(plus%60).padStart(2,'0'):'');
 $('match-period').textContent=({first:'전반전',second:'후반전',halftime:'하프타임 · 진영 교대',fulltime:'경기 종료',abandoned:'경기 중단'})[r.phase]+(r.added&&['first','second'].includes(r.phase)?' · 추가 +'+r.added/60+'분':'');
 const key=JSON.stringify([r.referee,r.stats,r.last?.seq,r.active]);
 if(key!==rulesHudKey){rulesHudKey=key;
 $('referee-crew').textContent=r.crew[0].name+' · 엄격 '+r.referee.strictness+' / 경고 '+r.referee.warning+' / 파울 '+r.referee.foul+' · 부심 '+r.crew.slice(1).map(p=>p.name).join(', ');
 $('rule-counters').textContent='선수 '+r.active.join(' : ')+'  |  파울 '+r.stats.foul.join(' : ')+'  |  경고 '+r.stats.yellow.join(' : ')+'  |  퇴장 '+r.stats.red.join(' : ')+'  |  오프사이드 '+r.stats.offside.join(' : ')+'  |  코너 '+r.stats.corner.join(' : ')+'  |  PK '+r.stats.penalty.join(' : ');
 $('rule-incident').textContent=r.incidents.slice(-3).map(e=>e.minute+"′ "+(e.team<0?'':e.team===0?'HOME ':'AWAY ')+RULE_LABELS[e.type]).join('  ·  ')||'킥오프';}
 const box=$('match-result');box.hidden=!r.result;
 if(r.result){const k=JSON.stringify(r.result);if(k!==resultKey){resultKey=k;$('result-title').textContent='최종 '+r.result.score.join(' - ')+' · 선수 평점';$('result-ratings').textContent=r.result.ratings.map(a=>(a.team===0?'HOME':'AWAY')+' '+String(a.shirt??'—').padStart(2,'0')+' · '+a.rating.toFixed(1)).join('  |  ');box.open=true;}}else resultKey='';
}
function updatePlayHud(sample,force=false){
  const isBall=sample.mode==='ball';
  if(force){$('ball-stats').hidden=!isBall;$('tactical-hud').hidden=!isBall;syncManagerControls(state.manager??sample.manager);syncAbilityHud(sample.abilities,true);syncLineupHud();}
  showSubOverlay(sample);updateRulesHud(sample);
  if(!isBall){if(force){$('play-event').textContent='4-3-3 포메이션 · 이동 테스트';$('ball-owner').textContent='—';$('score').textContent='11 v 11';$('goal-celebration').hidden=true;}return;}
  const e=sample.event;
  const eventChanged=e?.seq!==shownEvent;
  if(force||eventChanged){
    shownEvent=e?.seq??-1;
    $('play-event').textContent=e?labelPlayer(e.player,e.playerIdentity)+(e.target>=0?' → '+labelPlayer(e.target,e.targetIdentity):'')+' · '+(labelEvent[e.type]||e.type):'볼 플레이';
    $('ball-owner').textContent=sample.owner>=0?labelPlayer(sample.owner):(sample.ballMode==='pass'?'패스 진행 중':sample.ballMode==='shot'?'슈팅 진행 중':sample.ballMode==='goal'?'득점 · 재개 대기':sample.ballMode==='restart'?'재개 대기':sample.ballMode==='interval'?'경기 중단':'루즈볼');
  }
  if((force||eventChanged)&&sample.stats){
    const st=sample.stats;
    $('score').textContent=st.goals.join(' - ');
    $('shots').textContent=st.shots.join(' : ');
    $('on-target').textContent=st.onTarget.join(' : ');
    $('saves').textContent=st.saves.join(' : ');
    $('goal-celebration').hidden=!sample.goal;
    if(sample.goal){$('goal-team').textContent=sample.goal.team===0?'HOME':'AWAY';$('goal-scorer').textContent=labelPlayer(sample.goal.scorer,sample.goal.scorerIdentity);}
  }
  if((force||eventChanged)&&sample.tactics){
    const a=sample.tactics;
    for(let t=0;t<2;t++){
      $('phase-'+t).textContent=phaseLabel[a.phase[t]]||'4-3-3';
      const i=a.press[t],c=a.cover[t],r=a.runs[t];
      $('intent-'+t).textContent=i>=0?'압박 '+roleLabel(i)+(c>=0?' · 커버 '+roleLabel(c):''):r>=0?'침투 '+roleLabel(r):'포메이션 유지';
      $('phase-'+t).dataset.phase=a.phase[t];
    }
    $('steals').textContent=sample.stats.steals.join(' : ');
  }
  if((force||eventChanged)&&sample.stats){const st=sample.stats;for(let i=0;i<2;i++)$('passes-'+i).textContent=st.completed[i]+' / '+st.attempts[i];$('intercepts').textContent=st.interceptions[0]+' : '+st.interceptions[1];}
}
function updatePresentation(sample,now){
  const coords=sample.positions,q=QUALITY[profile],counts={high:0,medium:0,low:0,culled:0};
  let tris=0,active=0;
  const pixels=rendererHeight/(2*Math.tan(T.MathUtils.degToRad(camera.fov*.5)));
  for(let i=0;i<players.length;i++){
    const p=players[i],k=i*STRIDE;
    playerSphere.center.copy(p.root.position);playerSphere.center.y+=.9;
    // Original comparison keeps all animation updates, while geometry outside the camera is still culled.
    const visible=!sample.rules?.dismissed[i]&&frustum.intersectsSphere(playerSphere),wasVisible=p.visible;
    p.root.visible=visible;p.visible=visible;
    if(!visible){counts.culled++;continue;}
    camSpace.copy(playerSphere.center).applyMatrix4(camera.matrixWorldInverse);
    const height=1.8*pixels/Math.max(.3,-camSpace.z);
    const lod=selectLod(height,profile,p.lod),changed=lod!==p.lod;
    if(changed){p.lod=lod;p.skin.geometry=p.lods[lod];p.skin.material=lod==='high'?p.highMat:p.liteMat;}
    counts[lod]++;tris+=p.skin.geometry.index.count/3;
    const code=sample.actions?.[i*2]||0,start=sample.actions?.[i*2+1]||0,elapsed=sample.time-start;
    const activeKind=code&&elapsed>=0&&elapsed<actionDuration(code)?code:0;
    if(activeKind)active++;
    const actionChanged=p.actionKind!==activeKind;
    if(forcePose||changed||!wasVisible||actionChanged||now>=p.nextPose){
      // Shared phase from actual integrated travel, never fixed playback speed independent of ground speed.
      gaitWeights(coords[k+3],coords[k+4],p.weights);
      const phase=((coords[k+6]%1)+1)%1;
      const duration=actionDuration(activeKind);
      // Keep the authored contact frame intact, softly blending out the legs and torso to gait.
      const blend=activeKind?Math.min(1,Math.max(0,elapsed/(activeKind===ACTION.trap?.07:.13)),Math.max(0,(duration-elapsed)/.16)):0;
      for(let j=0;j<4;j++){
        const action=p.actions[j],duration=action.getClip().duration;
        action.time=j===0?(sample.time+i*.143)%duration:phase*duration;
        action.setEffectiveWeight(p.weights[j]*(1-blend));
      }
      // The mixer evaluates the exact sampled phase, even after a missed render frame.
      for(let j=0;j<p.interact.length;j++){
        const a=p.interact[j],chosen=activeKind===j+1;
        a.time=chosen?clamp(elapsed,0,a.getClip().duration-1e-5):0;a.setEffectiveWeight(chosen?blend:0);
      }
      p.actionKind=activeKind;p.mixer.update(0);poseCounter++;if(activeKind)state.actionSamples++;
      p.nextPose=now+1000/(activeKind?Math.max(30,q.poseHz[LEVELS.indexOf(lod)]):q.poseHz[LEVELS.indexOf(lod)])-.5;
    }
  }
  state.lod=counts;state.playerTriangles=tris;state.activeActions=active;forcePose=false;
}
function showMetrics(now){
  const elapsed=now-metricAt;if(elapsed<1000)return;
  const fps=frameCount*1000/elapsed,sorted=frameTimes.slice().sort((a,b)=>a-b),p95=sorted[Math.max(0,Math.ceil(sorted.length*.95)-1)]||0;
  state.fps=Number(fps.toFixed(1));state.p95=Number(p95.toFixed(1));state.draws=renderer.info.render.calls;state.triangles=renderer.info.render.triangles;state.poseUpdates=Number((poseCounter*1000/elapsed).toFixed(0));
  $('fps').textContent=running?state.fps.toFixed(1):'—';$('p95').textContent=running?state.p95.toFixed(1)+' ms':'—';$('draws').textContent=state.draws.toLocaleString();$('triangles').textContent=state.triangles.toLocaleString();$('ticks').textContent=state.simTicks.toLocaleString()+' ticks';
  $('lod').textContent=state.lod.high+'/'+state.lod.medium+'/'+state.lod.low;$('visible').textContent=(PLAYERS-state.lod.culled)+' / '+PLAYERS;
  updatePlayHud(display,true);
  if(!display.rules){const t=Math.floor(display.time);$('clock').textContent=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');}
  if(ready&&running&&qualityMode==='auto'&&adaptive.update(fps,p95))applyProfile();
  frameTimes=[];frameCount=0;poseCounter=0;metricAt=now;
}
function frame(now){
  requestAnimationFrame(frame);
  if(hidden){lastFrame=now;return;}
  const raw=now-lastFrame;lastFrame=now;
  // Paused/hidden screens must not burn GPU cycles. Camera/quality/resize mark a short redraw window.
  if(ready&&!running&&now>dirtyUntil){$('fps').textContent='—';$('p95').textContent='—';return;}
  if(ready&&running){const result=buffer.sample(now);if(result)display=result;updateTransforms(display);}
  updateCamera(clamp(raw/1000,0,.5));
  if(ready)updatePresentation(display,now);
  renderer.render(scene,camera);state.renderedFrames++;
  if(raw>0&&Number.isFinite(raw)){frameTimes.push(raw);frameCount++;}showMetrics(now);
}
async function init(){
  // Avoid multisample overhead on low-end GPUs; high quality uses increased pixel density.
  renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance',alpha:false});renderer.outputColorSpace=T.SRGBColorSpace;viewport.appendChild(renderer.domElement);
  scene=new T.Scene();camera=new T.PerspectiveCamera(48,1,.1,400);
  applyProfile();buildPitch();updateCamera(0,true);
  new ResizeObserver(resize).observe(viewport);
  worker=new Worker('./motion-worker.mjs',{type:'module'});
  worker.onmessage=({data})=>{
    if(data.epoch!==epoch)return;
    if(data.mode==='ball'&&!Object.hasOwn(data,'lineup'))data.lineup=latest.lineup;
    latest=data;buffer.push(data,performance.now());state.simTicks=data.tick;state.positions=Array.from(data.positions);state.mode=data.mode;state.owner=data.owner??-1;state.ballMode=data.ballMode;state.ballPosition=[data.ballX,data.ballY??.11,data.ballZ];state.event=data.event||null;state.stats=data.stats||null;state.tactics=data.tactics||null;state.manager=data.manager||null;state.abilities=data.abilities||null;state.lineup=data.lineup||null;state.simTime=data.time;state.resetSerial=data.resetSerial??0;state.rules=data.rules??null;
    if(['fulltime','abandoned'].includes(data.rules?.phase)){display=data;updateTransforms(data);running=false;syncRun();$('play').disabled=true;setStatus(RULE_LABELS[data.rules.phase]);}
    if(data.orderAck){
      const ack=data.orderAck;if(ack.kind==='lineup'){state.lineupAck=ack;syncLineupHud();lineupUI.ack(ack);}else{state.managerAck=ack;
      if((ack.team===0||ack.team===1)&&pendingManager[ack.team]?.id===ack.id){pendingManager[ack.team]=null;syncManagerControls(state.manager,true);if(!ack.accepted)$('manager-ack-'+ack.team).textContent='지시 적용 실패';}}
    }
    syncManagerControls(state.manager);syncAbilityHud(state.abilities);syncLineupHud();
  };worker.onerror=e=>fail(e);
  for(const button of managerButtons)button.onclick=()=>{
    if(!ready||drillMode!=='ball')return;
    const t=Number(button.dataset.managerTeam),preset=button.dataset.preset;
    if(!pendingManager[t]&&state.manager?.presets[t]===preset)return;
    const id=++nextManagerOrder;pendingManager[t]={id,preset};
    syncManagerControls(state.manager,true);
    worker.postMessage({type:'manager',epoch,team:t,preset,id});
  };
  $('play').onclick=()=>{running=!running;syncRun();};
  function restart(){
    epoch++;buffer.clear();latest=display=drillMode==='ball'?ballSnapshot(createBallDrill({abilities:true,lineups:true,rules:true,referee:$('referee-choice').value,halfSeconds:Number($('match-length').value)})):{...snapshot(createDrill()),mode:'movement',ballY:.11,owner:-1,receiver:-1};state.simTicks=0;state.positions=Array.from(latest.positions);
    state.mode=drillMode;state.event=latest.event||null;state.stats=latest.stats||null;state.tactics=latest.tactics||null;state.manager=latest.manager||null;state.abilities=latest.abilities||null;state.lineup=latest.lineup||null;state.lineupAck=null;lineupUI.reset();lineupHudRevision=-1;subOverlaySerial=-1;abilityAt=-Infinity;state.managerAck=null;state.simTime=0;state.resetSerial=0;pendingManager=[null,null];managerSyncKey='';managerShapeAt=-Infinity;state.actionSamples=0;shownEvent=-1;ballReset=true;
    for(const p of players){p.nextPose=0;p.actionKind=0;}
    updateTransforms(display);updatePlayHud(display,true);worker.postMessage({type:'reset',epoch,mode:drillMode,referee:$('referee-choice').value,halfSeconds:Number($('match-length').value)});state.rules=latest.rules??null;$('play').disabled=false;running=true;syncRun();
  }
  for(const p of refereeRoster.profiles.filter(p=>p.role==='chief')){const o=document.createElement('option');o.value=p.id;o.textContent=p.nameKo;$('referee-choice').append(o);}
  $('reset').onclick=restart;
  $('drill').onchange=e=>{drillMode=e.target.value;restart();};
  $('camera').onchange=e=>{cameraMode=state.camera=e.target.value;forcePose=true;markDirty(2000);};
  $('quality').onchange=e=>{qualityMode=state.quality=e.target.value;if(qualityMode==='auto'){adaptive.level=innerWidth<700?0:1;adaptive.slow=adaptive.fast=0;}applyProfile();};
  $('rate').onchange=e=>{worker.postMessage({type:'rate',value:Number(e.target.value)});};
  document.addEventListener('visibilitychange',()=>{hidden=document.hidden;buffer.clear();lastFrame=metricAt=performance.now();frameCount=0;frameTimes=[];syncRun();});
  requestAnimationFrame(frame);await loadPlayers();syncManagerControls(state.manager??display.manager,true);updatePlayHud(display,true);syncRun();
}
init().catch(fail);
