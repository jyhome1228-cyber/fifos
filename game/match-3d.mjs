import {applyTechnique,resetTechnique} from './keeper-technique.mjs?v=motion11-motion10-motion9-gk8-gk7';
import {keeperSkillsPose,resetKeeperSkills} from './keeper-skills.mjs?v=motion7-skills50r2-1';
import {skillDribblePose,resetSkillDribble} from './skill-dribbles.mjs?v=rhythm3-carry9-skills50r2-1';
import {skillShotPose,resetSkillShot} from './skill-shots.mjs?v=skills50r2-1';
import {fieldSkillPose,resetFieldSkill} from './skill-field.mjs?v=skills50r2-1';
import {runLoad as sampleRun,runPose,resetRunPose} from './run-balance.mjs?v=2';
import {gatherStride,touchdown} from './plant-step.mjs?v=1';
import {sidePassHeading,sidePassPose,resetSidePass} from './side-pass-pose.mjs?v=plant1-side1b';
import {dribblePose,resetDribble,rememberSlideFeet,strikePlant,resetStrikePlant,escapeStep} from './dribble-pose.mjs?v=pivot5-control4-rhythm3-run2-plant1-setplay5-touch3-detail14-duel8-landing5-impact4-motion7-skills50r2-weight2-flow18-guard16-duel15-12-strike1';
import {readPass,followPass,turnTouch,runningPass,trapTime,trapWeight,meetInstep} from './receive-pose.mjs?v=trapcarry1-setplay5-balltouch2-flow18-13';
import {buildApprovedGeometry,attachApprovedGeometry} from './approved-head.mjs?v=live07-live6-motion10-fit3-approved-head1-shirt5-fe5';
import {selectFace,loadFace} from './face-library.mjs?v=f50d';
import {applyAppearancePreset,applyAppearanceHair} from './head-presets.mjs?v=approved-head1';
import {portraitMesh,crop} from './portrait-mesh.mjs?v=relax67-expression69-group70-anatomy73-identity3';
import {impact,followShot} from './goal-net.mjs?v=balance7-net1-live4';
import {pitchSupply} from './spare-balls.mjs?v=impact4-gk7-1';
import {hairDetail,hairFitter} from './hair-models.mjs?v=landing5-hair20b-heads66-side68-surface74';
import {medicalUnit} from './medical-scene.mjs?v=live08-shoulder1-elbow2-hands3-collar4-shirt5-flow18-med55-form60b-assist62-care71-sync28-arms6-grip7b-nails8-pad9-flex10-drape11-sidechest1';
// FORZA ELEVEN career match renderer. Workers prepare only static artwork.
// The renderer never simulates play, owns the clock or computes the result.
import {THREE as T,GLTFLoader,cloneSkeleton} from './3d-test/vendor/three-runtime.mjs';
import {getPalette,warmPalettes} from './portrait-palette.mjs?v=2-boot17-cardtone1-cardhair3-hair20-identity3-faceuv1-headwrap2-fra-lower-live1-ita34live2-ger34live1-nedqa17';
import {prepareLook,applyLook,faceSource,prepareFaceMath,paintExpression,expressionLevel,celebrationSmile} from './player-look.mjs?v=1-ready16-corner19-neck36-ear37-face40-frame41-volley43-cardhair2-hair20-profile63-face64-detail65-heads66-relax67-side68-expression69-group70-tabs71-anatomy73-surface74-flowhuman1-identity3-motionface7b-motionface7b-faceuv1-headwrap2-shirt5-arms6-grip7-drape11';
import {buildFor,sculpt,fitHeadUV,smoothNeck,smoothKitSeams} from './player-shape.mjs?v=athlete8-face35-neck36-ear37-face40-frame41-volley43-arm45-rebound49-sight51-carry52-cardhair2-boot57-hair20-form60-profile63-profile64-detail65-heads66-relax67-anatomy73-flowhuman1-identity3-shoulder1-elbow2-hands3-collar4-shirt5-arms6-drape11';
import {strikePose,resetStrike} from './strike-pose.mjs?v=plant1-carry9-motion7-motion6-skills50r2-motion5b';
import {contactPose,resetContact,uprightFoulReaction} from './contact-pose.mjs?v=foul-contact15-carry9-grip8-motion12-duel8-balance7-motion11-motion10-motion9-motion6-motion5-drive4-flow18-book11-flow10b-recovery17-duel26-tackle38-contact54-step56-boot57-head58-lens59';
import {resetThrow,throwPose,keeperOutletPose} from './throw-in.mjs?v=live07-pose7-outlet17-gloves19';
import {aerialPose,resetAerial} from './aerial-pose.mjs?v=air18-corner19-aerial20-run32-finish48-rebound49-cross12';
import {duelPose,resetDuel,appealPose,recoveryPose} from './duel-pose.mjs?v=rhythm3-duel11-carry9-duel15-read13-recovery12-realism6-duel18-dribble39-contact54';
import {passCallPose,resetPassCall,celebratePose,resetCelebration,fieldBalancePose,resetFieldBalance,hasFieldBalance,clearFieldBalance} from './celebration-pose.mjs?v=live07-carry9-cheer13b-motion12-motion11-motion9-wing12-wing4-goal58-knees5b-tempo64-huddle6-surface74-flowhuman1-motionface7b-shoulder1-elbow2-hands3-release1-arms6-grip7b-nails8-pad9-flex10';
import {savePose,attemptPose,braceLanding,gloveInfluence,claimGloves,supportCatch,resetCatch,reboundStance,applyReboundStance,blockFloor} from './keeper-save.mjs?v=live07-smother7-motion11-motion10-landing5-impact4-motion9-motion7-gk8-gk7-read13-book11-flow10b-keeper53-3-touch20-rebound21-balance22-claim18-high19-aerial20-rebound49-lens59-box13';
import {matchCamera} from './match-camera.mjs?v=setplay5-flow18-athlete8-keeper8-duels9-wall18-corner19-pk22-scan42-group70-tabs71';
import {applyPenaltyPose,resetPenaltyPose,applyWhistlePose} from './penalty-pose.mjs?v=live07-pose7-pk22-pk57';
import {buildGround,buildShadows,makeFootball,lightTurf} from './pitch-details.mjs?v=press2-pace11-stream6-balance7-smooth6-impact4-turf6-athlete8-goal11-touch3-ref12-crew14-ready16-bench1-stadium18-corner19-pitch21-wx2-net1-detail65-live4';
import {prepareStadium,takeStadium} from './stadium-surfaces.mjs?v=live6-drive4-stadium18-memory24';
import {refineGaits} from './gait-pose.mjs?v=1-motionface4';
import {extendKitEdges,workerAtlas} from './kit-atlas.mjs';
import {prepareShoulders,poseShoulders} from './shoulder-rig.mjs?v=live08-shoulder1-elbow2-hands3-collar4-shirt5-arms6-grip7b-nails8-pad9-flex10-drape11-sidechest1';
import {finishKit} from './kit-finish.mjs?v=1-volley43-detail65-shoulder1-collar4-shirt5-drape11';
const PLAYERS=22,BALL_RADIUS=.11;
// The visibility radius is larger than the physical ball in wide shots.
// During a turf rebound offset the centre by that difference, otherwise
// the second, low hop disappears inside the oversized ball.
export function visibleBallY(worldY,radius,turfBlend=0){
 return Math.max(radius,worldY+(radius-BALL_RADIUS)*Math.max(0,Math.min(1,turfBlend)));
}
const GAITS=['Idle','Walk','Jog','Sprint'];
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
// Use the footprint on the grass to keep the ball legible on a distant
// camera. The same ball should not swell as it rises on a lofted pass.
export function ballRadius(mode,pixelsPerMetre){
 if(mode==='wide')return .15+.016*(1-smooth(4,8.5,pixelsPerMetre));
 if(mode==='broadcast')return .123+.022*(1-smooth(8,19,pixelsPerMetre));
 return BALL_RADIUS+.006*(1-smooth(5,13,pixelsPerMetre));
}
// A subpixel ball can fall between all four samples in a non-MSAA view.
// Shift only the draw matrix by the shortfall to the nearest sample.
export function coverBallPixel(matrix,point,camera,width,height,radius){
 point.setFromMatrixPosition(matrix).applyMatrix4(camera.matrixWorldInverse);
 const density=-.5*height*camera.projectionMatrix.elements[5]/point.z;
 const r=.93*radius*density;
 if(!(r>0&&r<Math.SQRT1_2))return;
 const x=width*.5+point.x*density,y=height*.5+point.y*density;
 const dx=Math.floor(x)+.5-x,dy=Math.floor(y)+.5-y,d=Math.hypot(dx,dy);
 if(d<=r)return;
 const shift=(1-r/d)/density;
 point.x+=dx*shift;point.y+=dy*shift;
 matrix.setPosition(point.applyMatrix4(camera.matrixWorld));
}
// Write one world-space axis, so the bank of a curl does not depend on
// how many frames were rendered. Ground roll follows the actual footprint.
export function ballRotation(axis,dx,dz,radius,air,dt,trail,turf){
 const travel=Math.hypot(dx,dz);
 if(!(dt>0&&travel>.001&&travel<Math.max(8,dt*38)))return 0;
 axis.set(dz,0,-dx).multiplyScalar(1/travel);
 // Flutter comes from the flight path. The panels turn only a fraction
 // of a revolution during the shot, even at full pace.
 if(trail?.knuckle)return Math.min(.45,1.5*dt);
 let angle=travel/radius;
 if(trail?.shot&&trail.bend&&Number.isFinite(trail.goalX-trail.x)){
  const side=Math.sign(trail.bend*(trail.goalX-trail.x));
  axis.multiplyScalar(5.5);
  axis.y=side*(10+3.2*Math.min(4.8,Math.abs(trail.bend)));
  const rate=axis.length();
  axis.multiplyScalar(1/rate);
  angle=rate*dt;
 }else if(turf&&!turf.settled&&turf.speed>0){
  // The turf transfers forward spin at impact. Retain it over each
  // rebound instead of slowing and speeding up with every change of height.
  const grip=turf.count===1?.49:turf.count===2?.76:.91;
  angle*=grip+(1-grip)*smooth(turf.speed/4.9-.055,turf.speed/4.9,turf.age);
 }else if(air>0){
  const lift=smooth(.008,.16,air);
  angle+=(Math.min(angle*.30,dt*23)-angle)*lift;
 }
 // Compress only undersampled steps to prevent apparent backward spin.
 return angle<=1.45?angle:1.45+.75*Math.tanh((angle-1.45)/.75);
}
// Use the world vertical, independent of the ball's spinning local axes.
// Preserve volume and the point of contact. Only the draw matrix changes.
export function turfCompression(matrix,radius,turf){
 if(!turf||turf.age<0||turf.age>=.036||!(turf.down>1.6))return;
 const squash=.065*smooth(1.6,9,turf.down)*(1-smooth(.003,.036,turf.age));
 const flat=1-squash,wide=1/Math.sqrt(flat),e=matrix.elements;
 for(let i=0;i<12;i+=4){e[i]*=wide;e[i+1]*=flat;e[i+2]*=wide;}
 e[13]-=radius*squash;
}
// The first runner opens the hip into the drop and protects the ball.
// The late runner brakes over the planted leg and turns to follow.
export function secondBallStep(cue,p,yaw){
 const first=cue.id===p.id,t=cue.age;
 if((!first&&cue.otherId!==p.id)||t< -cue.lead||t>=.44)return null;
 const side=(first?1:-1)*(cue.nx*Math.cos(yaw)-cue.ny*Math.sin(yaw));
 const hop=cue.bounce?Math.max(0,cue.bounce.age+t):0;
 const lean=smooth(-cue.lead,-.04,t)*(1-smooth(.04,.29,t));
 const readDrop=cue.bounce?smooth(-cue.lead,-.08,t)*(1-smooth(.02,.32,t)):0;
 // Watch the bounce before reaching. The losing runner braces on the
 // ground; the receiver advances the boot only on the contact step.
 const brace=readDrop*(first?.6:1),scan=cue.bounce?clamp(cue.bounce.speed-9.8*hop,-3,3)*.045:0;
 const pressure=1-smooth(1.25,3.3,cue.gap);
 const brake=first?0:smooth(-.13,.07,t)*(1-smooth(cue.kind==="tackle"?.17:.1,.44,t))*smooth(.3,5.4,cue.closing);
 const recover=cue.kind==="tackle";
 // A deflected tackle needs one more controlled support step. The
 // winner shields the roll; the late runner brakes rather than
 // snapping straight onto the new owner's feet.
 const protect=first?smooth(-.09,.08,t)*(1-smooth(recover?.23:.18,.44,t))*pressure:0;
 const target=Math.atan2((cue.x-.5)*105-p.worldX,(cue.y-.5)*68-p.worldZ);
 const open=clamp(angleDelta(yaw,target),-.78,.78)*smooth(-cue.lead,-.14,t)*(1-smooth(-.12,.04,t));
 return {first,open,lean,side,brake,protect,brace,scan};
}
const files=name=>new URL('./3d-test/assets/'+name,import.meta.url).href;
// scheduler.yield() can run multiple expensive continuations before a
// paint. Give the intro a frame, with a fallback for backgrounded tabs.
function loadingFrame(){
 return new Promise(resolve=>{
  if(document.hidden||!globalThis.requestAnimationFrame)return setTimeout(resolve,0);
  const frame=requestAnimationFrame(()=>{clearTimeout(timer);setTimeout(resolve,0);});
  const timer=setTimeout(()=>{cancelAnimationFrame(frame);resolve();},48);
 });
}
// Idle preloading and the first mount share one job, even when the user
// skips the intro. The source bitmap is released only after the final copy.
let neutralAtlas,portraitSource;
function cleanAtlas(original){
 return neutralAtlas??=prepareAtlas(original).catch(error=>{neutralAtlas=null;throw error;});
}
async function prepareAtlas(original){
  const sliced=constrainedStart(window.navigator,document.wasDiscarded);
  const im=original.image;
  portraitSource=faceSource(im);
  if(sliced){
   const ready=await workerAtlas(im);
   if(ready){original.image=ready;im.close?.();return ready;}
  }
  // The same key and first-seen pixel order on browsers without worker
  // canvases. Limit the size of each main-thread job on slow devices.
  const canvas=document.createElement('canvas');canvas.width=im.width;canvas.height=im.height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0);
  const w=canvas.width,h=canvas.height,img=ctx.getImageData(0,0,w,h);
  if(sliced)await loadingFrame();
  let start=performance.now();
  for(const _ of extendKitEdges(img.data,w,h,sliced?65536:w*h)){
   if(sliced&&performance.now()-start>12){await loadingFrame();start=performance.now();}
  }
  ctx.putImageData(img,0,0);
  // No jersey uses the full-resolution atlas after colour-key cleanup.
  const atlas=document.createElement('canvas');
  atlas.width=512;atlas.height=Math.round(h*atlas.width/w);
  atlas.getContext('2d',{willReadFrequently:true}).drawImage(canvas,0,0,atlas.width,atlas.height);
  canvas.width=0;
  original.image=atlas;
  im.close?.();
  return atlas;
}
let assetsPromise=null;
// Keep transient load and the current scale local to one pitch. Only a
// real WebGL fault warrants a conservative cap in the next match.
// Only the broadcast and follow cameras actually move in for a huddle.
// Other lenses can still see a detailed face if the player is close.
export function huddleZoom(mode,reduced){
 return !reduced&&mode!=='wide'&&mode!=='goal';
}
// Never retry a large backing store on the next match after a lost context.
let graphicsFault=false,smallSurface=null;
function touchScreen(){
 return window.navigator.maxTouchPoints>0&&Math.min(window.innerWidth,window.innerHeight)<760;
}
// Only the three runners already selected by goalRun can enter this
// close-up. Start with the closest; never read a future event or an
// outgoing player's slot. Selection does not change the shot or its LOD.
export function nextHuddleFace(players,snap){
 let best=null,rank=4;
 for(const p of snap.players){
  if(p.cheer!==1||!(p.cheerSlot>0&&p.cheerSlot<rank))continue;
  const slot=players[(p.side==='home'?0:11)+p.index];
  if(slot?.look?.id!==p.id||!slot.look.faceId||slot.faceRequested)continue;
  best=slot;rank=p.cheerSlot;
 }
 return best;
}
export function constrainedStart(device,discarded=false){
 return discarded||graphicsFault||
  (device?.deviceMemory>0&&device.deviceMemory<=4)||
  (device?.hardwareConcurrency>0&&device.hardwareConcurrency<=4);
}
export function renderBudget(width,slow){
 // Keep enough pixels for the ball on narrow screens. Large monitors
 // need an absolute cap as well as a device-pixel-ratio limit.
 return Math.min(slow?.82:1.25,(slow?548:1152)/Math.max(width,1));
}
const get=async (name,binary=false)=>{const r=await fetch(files(name));if(!r.ok)throw Error(name+' '+r.status);return binary?r.arrayBuffer():r.json();};
export function warmPortraits(players){
 warmPalettes(players);
}
export function warmStadium(colors,quality='auto'){
 const compact=constrainedStart(window.navigator,document.wasDiscarded)||touchScreen()||quality==='auto'&&window.innerWidth<640;
 return prepareStadium(colors,compact);
}
// Fetch only the self-contained GLB during simulation. Starting the loader
// here would overlap image decode and atlas scratch space with match AI.
let modelBytes=null,motionFiles=null;
function motions(){
 return motionFiles??=Promise.all([get('player-03-lod.json'),get('player-03-lod.bin',true),get('player-03-gaits.json'),get('player-03-actions.json')]).catch(e=>{motionFiles=null;throw e});
}
export function fetchModel(){
 if(assetsPromise)return Promise.resolve();
 motions().catch(()=>{});
 return modelBytes??=get('player-03.glb',true).catch(error=>{modelBytes=null;throw error;});
}
async function decodeModel(){
 const bytes=await fetchModel();
 modelBytes=null;
 return new GLTFLoader().parseAsync(bytes,files(''));
}
export function preload(quality="auto"){
 if(!assetsPromise)assetsPromise=Promise.all([decodeModel(),motions()]).then(([model,files])=>[model,...files]).catch(error=>{assetsPromise=null;throw error;});
 // Prepare the jersey atlas before the live clock starts, when possible.
 if(typeof document!=='undefined'&&!preload.scheduled){
  preload.scheduled=true;
  const idle=fn=>window.requestIdleCallback?window.requestIdleCallback(fn,{timeout:320}):window.setTimeout(fn,0);
  assetsPromise.then(([gltf])=>idle(()=>gltf.scene.traverse(o=>{
   if(o.isSkinnedMesh&&o.material.map)cleanAtlas(o.material.map).catch(()=>{preload.scheduled=false;});
  })),()=>{preload.scheduled=false;});
 }
 return assetsPromise;
}
// The live renderer owns one scratch row per displayed player. Only the
// interpolated channels of spatialFrame change within a lineup. Replace
// the row on a roster, role or direction change so a lingering passer and
// a delayed kit callback can never refer to the next wearer of a slot.
function liveWorldPlayers(rows,out){
 for(let i=0;i<rows.length;i++){
  const p=rows[i];
  let q=out[i];
  if(!q||!p.profile||q.id!==p.id||q.profile!==p.profile||q.side!==p.side||
     q.index!==p.index||q.row!==p.row||q.position!==p.position||q.number!==p.number||
     q.name!==p.name||q.dir!==p.dir||q.own!==p.own||q.receiving!==p.receiving||
     q.spill!==undefined||q.spillYaw!==undefined){
   q=out[i]={...p};
  }else{
   q.x=p.x;q.y=p.y;q.vx=p.vx;q.vy=p.vy;
   q.active=p.active;q.duel=p.duel;q.carryCue=p.carryCue;
  }
  q.worldX=(p.x-.5)*105;q.worldZ=(p.y-.5)*68;
  q.speed=Math.hypot((p.vx||0)*105,(p.vy||0)*68);
 }
 out.length=rows.length;
 return out;
}
// A frame's x/y are normalized pitch coordinates; height is 4 display units/metre.
// Velocities are normalized per physics second, not wall-clock playback speed.
export function worldFrame(model,stageCache,liveRows){
 // Bounce heights are clearance above the grass. Preserve sub-radius
 // hops and ease back to normal boot/glove height at the sample edges.
 const h=Math.max(0,(model.ball.height||0)/4);
 const y=Math.max(BALL_RADIUS,h)+Math.min(BALL_RADIUS,h)*(model.turfBlend||0);
 const cache=model.penalty?.staging&&stageCache;
 let players=cache&&cache.get(model.players);
 if(players){
  // A penalty setup only changes the four motion channels of each
  // roster entry. Don't retain the source frame in the world copy.
  for(let i=0;i<players.length;i++){
   const p=model.players[i],q=players[i];
   q.x=p.x;q.y=p.y;q.vx=p.vx;q.vy=p.vy;
   q.worldX=(p.x-.5)*105;q.worldZ=(p.y-.5)*68;
   q.speed=Math.hypot((p.vx||0)*105,(p.vy||0)*68);
  }
 }else if(liveRows&&!model.penalty){
  players=liveWorldPlayers(model.players,liveRows);
 }else{
  players=model.players.map(p=>({...p,worldX:(p.x-.5)*105,worldZ:(p.y-.5)*68,speed:Math.hypot((p.vx||0)*105,(p.vy||0)*68)}));
  if(cache)cache.set(model.players,players);
 }
 return {players,ball:{...model.ball,worldX:(model.ball.x-.5)*105,worldY:y,worldZ:(model.ball.y-.5)*68}};
}
// Apply a goal reaction to the display copy only. The engine's next packet
// is the restart, not a backwards pass from inside the net.
// Two reciprocating hands must not try to reach one another's
// shoulders across the same line. A quick pat, a release, then a reply.
export function huddleExchange(seconds,slot){
 const offset=slot===2?.085:0;
 return {arriving:1-smooth(2.12+offset,2.40+offset,seconds),
  reply:smooth(2.43+offset,2.68+offset,seconds)*(1-smooth(3.02+offset,3.42+offset,seconds))};
}
export function celebrationBodyWidth(p){
 const profile=p.profile||p,height=clamp(profile.heightCm||p.heightCm||179,150,215),kg=profile.weightKg??p.weightKg;
 const mass=Number.isFinite(kg)?clamp(kg,45,125):23*(height/100)**2;
 const width=clamp(1+(mass/(height/100)**2-23)*.018,.91,1.11);
 return clamp(height/179*width,.84,1.26);
}
export function goalRun(snap,celebration,reduce=false){
 const {event:e,elapsedMs}=celebration,t=elapsedMs/1000;
 const scorer=snap.players.find(p=>p.id===e.playerId);
 if(!scorer||!e.end)return null;
 const hit=snap.netHit=impact(e),{side}=hit,b=snap.ball;
 followShot(b,hit,t,reduce);
 b.carrierId=null;
 if(reduce)return scorer;
 const sx=scorer.worldX,sz=scorer.worldZ;
 const distance=(p,x,z)=>Math.hypot(p.worldX-x,p.worldZ-z);
 // Keep just the three nearest teammates. The order of equal distances
 // determines the shoulder and portrait slot, so ties stay in lineup order.
 const mates=[],gaps=[];
 for(const p of snap.players){
  if(p===scorer||p.side!==e.side||p.position==='GK')continue;
  const d=distance(p,sx,sz);
  let i=mates.length;
  while(i>0&&d<gaps[i-1]){
   if(i<3){mates[i]=mates[i-1];gaps[i]=gaps[i-1];}
   i--;
  }
  if(i<3){mates[i]=p;gaps[i]=d;}
 }
 // Read the frozen defensive line before the scorer and markers coast.
 // Keep the first marker and at most one nearby cover player, never the
 // keeper. A spot kick or a direct free kick has no runner to flag.
 let marker,cover,best=Infinity,next=Infinity;
 if(e.restart!=='penalty'&&e.restart!=='freekick'&&!e.ownGoal){
  for(const p of snap.players){
   if(p.side===e.side||p.position==='GK'||p.row===0)continue;
   const cost=distance(p,sx,sz)+.22*distance(p,side*52,0)+(p.row>1?3:0);
   if(cost<best){cover=marker;next=best;marker=p;best=cost;}
   else if(cost<next){cover=p;next=cost;}
  }
 }
 const style=celebration.style||"wings",corner=style==="corner";
 const planted=style==="fists"||style==="badge"||style==="sky"||style==="clap"||style==="jump";
 const slide=style==="knees",lane=(Math.abs(sz)>.4?Math.sign(sz):side);
 const span=corner?(celebration.motionMs||celebration.durationMs||7500)/1000:0;
 const travel=corner&&celebration.durationMs?t*span*1000/celebration.durationMs:t;
 // Delay the shoulder exchange and the close camera until the run ends.
 const arrival=span-2.45;
 const poseTime=corner?Math.max(0,travel-arrival+1.05):t;
 const tx=corner?side*50.9:planted?sx:clamp(sx-side*(style==="punch"?5.1:3.2),-48,48);
 const tz=corner?lane*32.55:planted?sz:clamp(sz+(Math.abs(sz)>23?-lane:lane)*(style==="ear"?3.3:5.3),-30,30);
 const group=[scorer,...mates];
 const down=slide?smooth(.48,.86,t)*(1-smooth(1.54,2.17,t)):0;
 scorer.celebrationStyle=style;
 // Approach the scorer from the near shoulder first, leaving the
 // camera-facing side open for the final salute.
 // Assign opposite shoulders by approach order, avoiding crossed paths.
 const flank=Math.sign((mates[0]?.worldX??sx)-(mates[1]?.worldX??tx))||side;
 const outer=corner?-side:Math.sign((mates[2]?.worldX??sx)-tx)||flank;
 const targets=[[tx,tz],[tx+flank*.86,tz-.13],[tx-flank*.88,tz-.15],[tx+outer*1.72,tz-.86]];
 let trailing=0;
 const decay=Math.exp(-t*4.4),coast=(1-decay)/4.4;
 for(const p of snap.players){
  const i=group.indexOf(p);
  if(i<0&&corner&&p.side===e.side&&p.position!=="GK"){
   // A second wave follows from midfield. Keep the three close partners
   // as the only portrait subjects, and leave the flag clear.
   const n=trailing++,x=tx-side*(1.5+1.85*(n%3)),z=tz-lane*(2.7+1.8*Math.floor(n/3));
   const dx=x-p.worldX,dz=z-p.worldZ,d=Math.hypot(dx,dz)||.001;
   const u=clamp((travel-.35-.09*n)/Math.max(1.3,d/5.1,arrival+.65),0,1);
   const f=u*u*(3-2*u),v=6*u*(1-u)/Math.max(1.3,d/5.1,arrival+.65);
   p.worldX+=dx*f;p.worldZ+=dz*f;
   p.vx=dx*v/105;p.vy=dz*v/68;p.speed=d*v;
   continue;
  }
  if(i<0){
   p.worldX+=p.vx*105*coast;p.worldZ+=p.vy*68*coast;
   p.speed*=decay;p.vx*=decay;p.vy*=decay;
   if(p.side!==e.side){
    p.regret=p.position==='GK'?4:1+Math.abs(Number(p.number)||0)%3;
    p.delay=p.regret===4?(e.attempt?.rise?e.attempt.rise+.49:e.attempt||e.restart==='penalty'?1.18:.38):
     .18+Math.min(.82,distance(p,side*52,0)*.027)+p.regret*.075;
    if(p===marker||p===cover&&next<16){
     p.delay=(p===marker?.055:.235)+.025*p.regret;
     p.offsideAppeal=side;
    }
   }
   continue;
  }
  const [x,z]=targets[i],primary=i===0;
  const dx=x-p.worldX,dz=z-p.worldZ,d=Math.hypot(dx,dz)||.001;
  const glide=primary&&slide;
  const delay=primary?.09:.17+.09*i;
  const pace=corner?Math.min(8.5,d/Math.max(.55,arrival+.23*i-delay-.31)):primary?glide?5.65:4.9:7.3;
  const v=Math.min(pace,d/.52),ramp=.31;
  // Integrate a long friction tail after the knees land.
  const brake=glide?Math.min(.94,d/v):ramp;
  const u=Math.max(0,travel-delay),stop=d/v+(ramp+brake)*.5;
  // Integrate the same speed envelope used by the gait. The tangent
  // falls to zero at arrival even for a teammate already beside the scorer.
  const a=clamp(u/ramp,0,1),b=clamp((stop-u)/brake,0,1);
  const f=clamp(u<ramp?.5*v*ramp*a*a/d:u>stop-brake?1-.5*v*brake*b*b/d:v*(u-ramp*.5)/d,0,1);
  const bend=corner?(primary?-.65*side:(x-tx)*.82)*Math.min(1,d/8):(primary?(slide?-.23:-.73)*side:i===3?0:Math.sign(x-tx)*(slide?.92:.56))*Math.min(1,d/4);
  p.worldX+=dx*f+bend*Math.sin(Math.PI*f);p.worldZ+=dz*f;
  p.vx=(dx+bend*Math.PI*Math.cos(Math.PI*f))*v*a*b/d/105;
  p.vy=dz*v*a*b/d/68;p.speed=Math.hypot(p.vx*105,p.vy*68);
  if(glide){
   p.knees=down;
   p.slideYaw=Math.atan2(dx+bend*Math.PI*Math.cos(Math.PI*f),dz);
  }
  p.cheerSlot=i;
  p.poseTime=poseTime;
  p.cheer=primary?2:1;p.cheerVariant=primary?0:i-1;
 }
 // Resolve shoulder space on the disposable frame, never the recorded XI.
 // Cache per-player envelopes and per-frame easing; reject distant pairs
 // by squared distance before computing a square root.
 const landing=slide||style==="jump";
 const settle=smooth(landing?1.68:1.28,landing?2.17:1.92,poseTime),separate=smooth(0,.46,t);
 const ax=slide?Math.sin(scorer.slideYaw||0):0,az=slide?Math.cos(scorer.slideYaw||0):0;
 for(const p of snap.players)p.huddleWidth=celebrationBodyWidth(p);
 for(let pass=0;pass<5;pass++){
  let changed=false;
  for(const p of group)for(const q of snap.players){
   if(q===p||q===scorer)continue;
   let cx=p.worldX,cz=p.worldZ;
   if(p===scorer&&down>0){
    const along=clamp((q.worldX-cx)*ax+(q.worldZ-cz)*az,-.63*down,.24*down);
    cx+=along*ax;cz+=along*az;
   }
   const dx=cx-q.worldX,dz=cz-q.worldZ,d2=dx*dx+dz*dz;
   // Each width is clamped to 1.26, so 1.04 * 1.26 is the
   // largest possible collision distance, even before the hug.
   if(d2>1.72)continue;
   const pair=p===scorer&&q!==mates[2];
   const bodySpace=(p.huddleWidth+q.huddleWidth)*.5;
   const space=(p.cheer&&q.cheer?1.04-(pair?.19:.12)*settle:1.02)*bodySpace;
   if(d2>=space*space||separate===0)continue;
   const d=Math.sqrt(d2),delta=(space-d)*separate/(d||1);
   const x=(d?dx:1)*delta,z=dz*delta;
   if(p===scorer&&q.position!=='GK'){q.worldX-=x;q.worldZ-=z;}
   else if(q!==scorer&&q.position!=='GK'){p.worldX+=x*.5;p.worldZ+=z*.5;q.worldX-=x*.5;q.worldZ-=z*.5;}
   else {p.worldX+=x;p.worldZ+=z;}
   changed=true;
  }
  if(!changed)break;
 }
 // Use the actual neighbouring torsos for the hand approach. No contact
 // animation is allowed to reach through a third player's body.
 const target=(p,weight)=>({id:p.id,x:p.worldX,z:p.worldZ,height:p.profile?.heightCm||p.heightCm||179,width:p.huddleWidth,weight});
 // Avoid a square root for distant pairs, preserving the exact near test.
 const nearby=snap.players.filter(q=>group.some(p=>Math.abs(q.worldX-p.worldX)<2.2&&
  Math.abs(q.worldZ-p.worldZ)<2.2&&distance(q,p.worldX,p.worldZ)<2.2)).map(q=>target(q,1));
 for(const p of group){
  let gap=Infinity;
  for(const q of nearby)if(q.id!==p.id)gap=Math.min(gap,Math.hypot(q.x-p.worldX,q.z-p.worldZ)/((q.width+p.huddleWidth)*.5));
  p.crowd=.92*(1-smooth(.85,1.50,gap))*smooth(.44,1.18,poseTime);
  p.huddleObstacles=nearby.filter(q=>q.id!==p.id);
 }
 scorer.huddle=[];
 for(const p of mates){
  const d=distance(p,scorer.worldX,scorer.worldZ)/((p.huddleWidth+scorer.huddleWidth)*.5);
  p.inside=p===mates[0]?flank:-flank;
  const aligned=smooth(.12,.43,(p.worldX-scorer.worldX)*p.inside);
  p.join=p===mates[2]?0:aligned*(1-smooth(.85,1.28,d))*smooth(landing?1.82:1.53,landing?2.29:2.06,poseTime);
  const exchange=huddleExchange(poseTime,p.cheerSlot);
  p.huddle=p.join>0?[target(scorer,p.join*exchange.arriving)]:[];
  p.gaze=target(scorer,1);
  if(p.join>0)scorer.huddle.push(target(p,p.join*exchange.reply));
  if(p!==mates[2]&&(!scorer.gaze||p.join>(scorer.gaze.weight||0)))scorer.gaze=target(p,p.join);
  if(p.join)scorer[p.inside>0?'rightHug':'leftHug']=p.join;
  if(p===mates[2])p.cheerVariant=1;
  if(p.join>(scorer.join||0)){scorer.join=p.join;scorer.flank=p.inside;}
 }
 // Use the same turn as the scorer's standing pose. Sample the intent
 // after selecting the closest teammate, independent of avatar draw order.
 for(const p of mates)if(p.huddle.length)p.huddle[0].yaw=.58*scorer.flank*scorer.join;
 return scorer;

}

// Keep the approach line from the setup through the release packet.
// A stationary taker must not turn to face a previous stride or the ball.
export function freeKickFacing(slot,id,kick){
 const setup=kick.kind==="freekick";
 const yaw=setup?kick.yaw:kick.wallYaw;
 if(!Number.isFinite(yaw))return false;
 if(id===(setup?kick.takerId:kick.playerId)){
  if(setup||kick.age<-.12)slot.heading=yaw;
  if(setup&&!kick.run){slot.runSpeed=0;slot.action=null;}
  slot.open=0;
  return false;
 }
 if(!kick.wall?.includes(id))return false;
 slot.heading=yaw+Math.PI;
 slot.runSpeed=slot.open=slot.lean=slot.bank=0;
 return true;
}

// The wall protects the body, bends together and leaves the grass just
// after impact. Drive the jump from match time, including paused frames.
export function freeKickWallPose(slot,age,index=0,arrival=.28,setupAge=2){
 const delay=[.012,-.018,.005,.027][index%4]||0;
 const peak=arrival+delay;
 const airborne=(age-peak)/.202;
 const shuffle=1-smooth(.08,.87,setupAge);

 const weight=1-smooth(.43,.56,age);
 if(!weight)return;
 const joints=slot.wallBones??=["spine","head","upper_armR","forearmR","thighR","shinR","footR",
  "upper_armL","forearmL","thighL","shinL","footL"].map(name=>{
   const joint=slot.avatar.getObjectByName(name);
   return [joint,joint.quaternion.clone()];
  });
 // The normal per-slot restore pass runs before mixing the next gait.
 for(let i=0;i<joints.length;i++)joints[i][1].copy(joints[i][0].quaternion);
 slot.groundPose=joints;
 const lift=Math.max(0,1-airborne*airborne);
 const crouch=smooth(peak-.47,peak-.30,age)*(1-smooth(peak-.30,peak-.18,age));
 const land=smooth(peak+.165,peak+.21,age)*(1-smooth(peak+.21,.56,age));
 const bend=.29*crouch+.19*land-.055*lift;
 const step=shuffle*Math.sin(15*setupAge+index*.76);
 joints[0][0].rotateZ(.062*step);
 joints[1][0].rotateY(.16*step+.095*lift*(index%2?1:-1));
 joints[0][0].rotateX(.085*weight+.48*bend);
 joints[1][0].rotateX(.075*weight-.48*bend);
 for(let i=2;i<=7;i+=5){
  const side=i===2?-1:1;
  joints[i][0].rotateX(-.405*weight);
  // Brace with both hands side by side. Let the elbows open slightly
  // on the rise so the wrists do not cross as the chest pitches back.
  joints[i+1][0].rotateZ(side*.18*weight);
  joints[i][0].rotateZ(side*(.02*crouch-.015*lift));
  joints[i+1][0].rotateX(-.24*weight-.085*lift);
  joints[i+2][0].rotateZ(.105*step);
  joints[i+2][0].rotateX(-bend-.13*Math.max(0,side*step));
  joints[i+3][0].rotateX(2*bend);
  joints[i+4][0].rotateX(-bend);
 }
 // Compensate both leg links as the knees load to keep the boots planted.
 slot.root.position.y+=(.247+.021*(index%3))*lift+slot.avatar.scale.x*.768*(Math.cos(.27+bend)-Math.cos(.27));
}

// Save and trap slots retain the indices used by the keeper rig.
const LEFT_CROSS=4,LEFT_TRAP=5;
export function isLeftCross(release){
 return release?.kind==="pass"&&release.foot==="L"&&!!release.cross&&!release.restart&&!release.header;
}
export function leftFootRelease(release){
 return release?.foot==="L"&&(release.kind==="shot"||release.keeperMethod==="punt"||
  release.kind==="pass"&&!release.header&&(!release.restart||release.through||release.passSkill==="outsidePass"||release.restart==="freekick"&&release.cross));
}
// Fold both leg links while keeping the laces level under a dropping
// pass. The trap clip already raises one boot, so solve only the gap.
export function cushionBoot(toe,height,bootY,scale,weight){
 const lift=Math.max(0,(height-bootY)/scale-.065);
 const flex=Math.min(.76,Math.sqrt(.16+3*lift)-.4)*weight;
 toe.parent.parent.rotateX(-flex);toe.parent.rotateX(2*flex);toe.rotateX(-flex);
}
// Reflect the motion in the local sagittal plane. Swap the limb targets,
// preserving positive bone scales and the avatar's original mesh winding.
export function mirrorKickClip(right,name='Kick_L'){
 const tracks=right.tracks.map(source=>{
  const track=source.clone(),q=track.values;
  track.name=source.name.replace(/([LR])(?=\.)/,s=>s==="R"?"L":"R");
  if(track.name.endsWith('.quaternion')){
   // Reflecting a rotation about X maps (x,y,z,w) to (x,-y,-z,w).
   for(let i=0;i<q.length;i+=4){q[i+1]=-q[i+1];q[i+2]=-q[i+2];}
  }else if(track.name.endsWith('.position')){
   for(let i=0;i<q.length;i+=3)q[i]=-q[i];
  }
  return track;
 });
 return new T.AnimationClip(name,right.duration,tracks);
}
// Reconcile the runner's final touch with a cross played across the body.
// Apply the residual relative to the release point, not the moving ball.
export function crossContact(ball,instep,release,scale,radius){
 const weight=1-smooth(.011,.16,Math.abs(release.age));
 if(!weight)return;
 const gap=radius+.045*scale;
 const dx=instep.x+Math.sin(release.yaw)*gap-(release.x-.5)*105;
 const dz=instep.z+Math.cos(release.yaw)*gap-(release.y-.5)*68;
 const shift=weight*Math.min(1,.32/Math.max(.001,Math.hypot(dx,dz)));
 ball.x+=dx*shift;
 ball.z+=dz*shift;
}
const setDelivery=release=>release?.kind==="pass"&&(release.restart==="corner"||
 release.restart==="freekick"&&release.cross);
export function goalCameraFocus(seconds,contact,durationMs){
 // Keep the net in view for the pocket, spring-back and first drop.
 // The players start their celebration on time, before we pan to them.
 const start=clamp((contact?.at??.1)+.49,.59,.87);
 const end=Math.max(start+.34,Math.min(start+.87,(durationMs||2200)*.00086));
 return smooth(start,end,seconds);
}
// Keep the authored .45 s contact key. Accelerate the preparation
// only, then leave room for the follow-through of a first-time shot.
export function kickTime(release){
 const t=release.age;
 if(release.sidePass)return t*(t<0?1.56:1.32);
 if(release.kind==="pass"&&release.quick&&!release.restart)return t*(t<0?2.05:1.65);
 if(release.runPass)return t*((t<0?1.48:1.34)+.46*smooth(1.45,5.8,release.runPass.speed));
 if(release.kind==="shot"&&release.direct)return t*(t<0?1.85:1.22);
 return release.placed&&!release.farDrive?t*(t<0?1.55:1.28):t;
}
// The receiving ankle can yield briefly before a second impulse.
// A first-time redirect already has the approaching boot in the kick.
export function receiveWeight(cue,release){
 if(!release)return 1;
 if(release.direct)return 0;
 const interval=cue.age-release.age;
 if(interval<=.05)return 0;
 const fade=Math.min(.225,interval-.012);
 // A longer backswing can start well before the old ground touch
 // expires at .35 s. Ease out of the trap before the cue disappears.
 const trap=release.kind==='shot'?1-smooth(.12,.32,cue.age):1;
 return trap*(1-smooth(-fade,-Math.min(.074,fade*.38),release.age));
}
// Ease out of the ground trap while the first measured push takes
// over. Preserve the receiving contact and the kick/rebound timelines.
export function carryHandoff(cue,tap){
 if(tap?.receipt==null||cue&&(!cue.ground||cue.spill||cue.time!==tap.receipt))return 0;
 return smooth(-.12,-.012,tap.age)*(cue?smooth(.035,.095,cue.age):1);
}
// Player 03's local arm axes are mirrored. Positive rotation on the
// right moves the elbow away from the ribs. The left turns oppositely.
export function openReceivingArms(joints,amount){
 joints[2][0].rotateZ(amount);
 joints[4][0].rotateZ(-amount);
}

// Meet a lofted ball face-on. Only the instant of impact needs the
// exact angle. Give the next stride back as the ball approaches the boot.
export function chestHeading(heading,trap,next=null){
 // On an immediate return, choose the outgoing turn once from the two
 // recorded directions. A wrapped run heading can reverse the turn mid-drop.
 if(next&&trap.age>=.065&&trap.age-next.age<trap.duration+.18)
  return trap.yaw+angleDelta(trap.yaw,next.yaw)*smooth(.065,trap.duration,trap.age);
 const weight=smooth(-.35,-.038,trap.age)*(1-smooth(.065,trap.duration,trap.age));
 return heading+angleDelta(heading,trap.yaw)*weight;
}

// Apply the separation between the two *contact points*. Interpolating
// toward the body from the moving ball would draw it in before impact
// and hold it against the chest during the drop.
export function fitChestContact(ball,target,cue){
 const dx=target.x-(cue.x-.5)*105,dz=target.z-(cue.y-.5)*68,dy=target.y-cue.height;
 const weight=smooth(-.135,0,cue.age)*(1-smooth(0,.205,cue.age));
 const k=weight*Math.min(1,.32/Math.max(.001,Math.hypot(dx,dy,dz)));
 ball.x+=k*dx;ball.y+=k*dy;ball.z+=k*dz;
}

export function strikeHeading(heading,release){
 if(release.sidePass)return sidePassHeading(heading,release);
 if(release.kind==="shot"&&!release.header||setDelivery(release)){
  // Commit the hips through the follow-through. Blending back to a
  // stationary pre-shot heading makes the striker turn around on contact.
  const windup=1-smooth(-.48,-.12,release.age);
  const recover=smooth(release.placed?.22:.31,.56,release.age);
  return release.yaw+angleDelta(release.yaw,heading)*(windup+recover);
 }
 if(release.passSkill==="heel"){
  const weight=smooth(-.28,-.04,release.age)*(1-smooth(.06,.36,release.age));
  return heading+angleDelta(heading,release.yaw+Math.PI)*weight;
 }
 if(release.kind==="pass"&&release.quick&&!release.restart){
  const turn=smooth(-.28-.12*Math.abs(angleDelta(heading,release.yaw))/Math.PI,-.035,release.age)*(1-smooth(.06,.32,release.age));
  return heading+angleDelta(heading,release.yaw)*turn;
 }
 const amount=(release.restart==="throw"?smooth(-1.60,-.98,release.age):smooth(-.60,-.06,release.age))*(1-smooth(.17,.55,release.age));
 return heading+angleDelta(heading,release.yaw)*amount;
}
// Ease the approaching swing toward the measured instant of the tap.
// Limit the correction to a fraction of this step: no foot swap, backward
// gait or extra motion while paused. Engine +1 means right, rig +1 left.
export function carryFootPhase(phase,previous,dt,tap){
 if(!tap||tap.age>0||dt<=0||dt>.14)return phase;
 const step=(phase-previous+1)%1;
 const target=(tap.foot===1?.40:.90)+tap.age*step/dt;
 const error=(target-phase+1.5)%1-.5;
 const gain=dt/(dt-tap.age)*(1-smooth(.16,.38,Math.abs(error)));
 return (phase+clamp(error*gain,-step*.38,Math.min(.45-step,step*.38))+1)%1;
}
// A tap may be half a step or a whole stride away. Prefer the recorded
// instep, but don't freeze the planted leg or skip a stride to reach it.
export function gatherControl(phase,previous,dt,next){
 if(!next||!(dt>0&&dt<=.14)||next.until<0||next.until>.42)return phase;
 const step=(phase-previous+1)%1;
 if(step<1e-6||step>=.45)return phase;
 const {foot,until,side=0}=next;
 // On a wide cut, favour the near boot instead of crossing the legs.
 // Prefer a small increase in cadence over stalling at toe-off.
 const distance=until*step/dt;
 const wide=smooth(.16,.29,Math.abs(side));
 const right=wide>.5?side<0:foot===1;
 const aim=(right?.35:.85)-phase-distance;
 let error=aim-Math.round(aim);
 const alternate=error-Math.sign(error)*.5;
 const bias=Math.min(.065,until*.2)+wide*smooth(.18,.36,until)*.105;
 const lead=Math.min(.028,.05*distance);
 if(Math.abs(error-lead)>Math.abs(alternate-lead)+bias)error=alternate;
 const adjust=error*dt/Math.max(.065,until+dt)*1.28;
 return (phase+clamp(adjust,-step*.255,Math.min(.45-step,step*.33))+1)%1;
}
// Fit the next free swing to the run-up. Keep the distance clock and
// modify only this frame's increment, including across the phase seam.
export function approachBeat(phase,previous,dt,beat){
 if(!beat||!(dt>0&&dt<=.14)||beat.until<0||beat.until>.68)return phase;
 const step=(phase-previous+1)%1;
 if(step<1e-6||step>=.45)return phase;
 const {until,foot,cut}=beat;
 const rate=step/dt;
 // The final short steps accelerate into a knock-on, but check
 // slightly before a side cut. Converge to measured cadence at impact.
 const forecast=rate+smooth(0,.4,until)*((cut?1.43:1.69)-rate)*.72;
 const target=(foot>0?.88:.38)-(cut?.061:0)-until*forecast;
 let error=target-phase-Math.round(target-phase);
 // If a long check would freeze a leg in mid-air, use a quicker
 // gathering step instead. Choose while there is still time for it.
 if(cut&&until>.34&&error<-.34)error+=1;
 const adjust=error*dt/(Math.max(.075,until)+dt)*1.65;
 return (phase+clamp(adjust,-step*.33,Math.min(.45-step,step*.55))+1)%1;
}

// A short tap feeds one continuous sweep into open space. Leave the
// airborne / coasting ball alone. The cut clock is normalised to the duel.
export function carryContact(ball,beat,weight){
 const {age,cut,foot}=beat;
 const reach=cut?smooth(.156,.285,age)*(1-smooth(.317,.43,age)):
  smooth(-.23,-.098,age)*(1-smooth(.004,.086,age));
 if(!reach)return;
 const lastTap=ball.touchFoot===foot&&age<-.1?ball.touchWeight:0;
 ball.touchFoot=foot;
 ball.touchWeight=Math.max(lastTap,weight*reach);
 ball.outside=cut?reach:0;
}
export function carryTouch(p,players,heading,phase,speed,scale=1,radius=.14,tap=null){
 const sin=Math.sin(heading),cos=Math.cos(heading);
 const skill=clamp(((p.profile?.stats?.dribbling??p.profile?.overall??65)-50)/49,0,1);
 let pressure=0,shield=0;
 for(const q of players){
  if(q.side===p.side)continue;
  const dx=q.worldX-p.worldX,dz=q.worldZ-p.worldZ;
  const near=1-smooth(.85,3.4,Math.hypot(dx,dz));
  pressure=Math.max(pressure,near);
  shield-=near*clamp((dx*cos-dz*sin)/1.1,-1,1);
 }
 // The left/right insteps swing through at .90/.40 in the gait clip.
 // Time taps from distance travelled, so a slow pivot cannot kick in place.
 const run=smooth(.6,5.5,speed),cycle=(phase+.10)%1,beat=cycle*2%1;
 const touchFoot=cycle<.25||cycle>=.75?1:-1;
 const delta=Math.min(beat,1-beat)*.5;
 const contact=1-smooth(.012,.09,delta);
 // Open the gap a little earlier for a runner in space. A marker
 // within tackling distance restores the second touch at any pace.
 const space=(1-pressure)*smooth(3,5.15,speed);
 // A kick adds velocity at the instep. Let the ball coast and slow
 // continuously until the runner catches up, with no stop at mid-stride.
 // Both curves meet the boot at phase zero. A sprint skips the other tap.
 const coast=t=>4*t*(1-t)*(1.12-.24*t);
 const base=.44*scale+radius;
 const short=coast(beat)*(1-space),long=coast(cycle)*space;
 const rolling=short+long*1.72;
 const forward=base+(.075+.215*run)*(1-.64*pressure)*(1.12-.24*skill)*rolling;
 // A skipped tap must not steer the ball across to the idle foot.
 const lateral=space+(1-space)*Math.cos(cycle*2*Math.PI);
 const side=lateral*scale*(.092-.03*pressure)+clamp(shield,-1,1)*(.06+.05*skill);
 return {forward,side,sin,cos,pressure,touchFoot:tap?-tap.foot:touchFoot,touchPhase:beat,roll:short+long,
  touchWeight:tap?1-smooth(.012,.085,Math.abs(tap.age)):contact*(touchFoot===1?1:1-space),push:space};
}
// Follow the recorded path with the feet. Only the shoulders look back at
// the ball, then the outside leg takes the load before the first long step.
export function offballStep(cue,p,heading,bx,bz,speed,drive,cut){
 if(!cue||cue.runner!==p.id||!p.row||p.id===cue.owner||!(cue.weight>0))return null;
 const {check,bend,burst}=cue;
 const moving=smooth(.22,1.55,speed),brake=clamp(-drive,0,1);
 const plant=check*(.54+.46*brake)+bend*(.66+.34*cut);
 const launch=moving*(.36*bend+burst)*clamp(.24+drive,0,1);
 // Pitch +Z projected on the avatar's local +X. A runner already facing
 // down this lane needs no extra roll, even on a fast burst.
 const bank=-cue.side*Math.sin(heading)*moving*(.82*bend-.42*check+.18*burst);
 // As the ball passes directly behind, keep looking over the shoulder
 // facing the passer's side of the lane through the +/- pi seam.
 const angle=angleDelta(heading,Math.atan2(bx,bz)),rear=smooth(2.65,3.05,Math.abs(angle));
 const shoulder=cue.side*(p.dir||Math.sign(Math.sin(heading))||1);
 const glance=(clamp(angle,-1.42,1.42)*(1-rear)+1.3*shoulder*rear)*(check+.74*bend+.22*burst);
 return {glance,bank,plant,launch,drop:.047*plant+.012*launch,lateral:.026*bank,step:.039*plant};
}
// Separate the direction of travel from the hips. Face the carrier through
// a retreat, open on the inside shoulder, then let the sprint take over.
// All velocities here are pitch metres / second, with +Z down the touchline.
export function guardStride(slot,p,runner,pair,vx,vz,dt,fresh){
 const role=pair&&runner?.id===pair.runner&&p.row&&runner.side!==p.side?
  p.id===pair.beatenId?"chase":p.id===pair.id?"press":p.id===pair.otherId?"cover":null:null;
 if(!role){slot.guard=null;return null;}
 const x=runner.worldX-p.worldX,z=runner.worldZ-p.worldZ,range=Math.hypot(x,z);
 if(range>12){slot.guard=null;return null;}
 const cover=role==="cover",caught=role==="chase";
 const weight=cover?pair.coverWeight??pair.weight:caught?pair.chaseWeight??pair.weight:pair.weight;
 const toward=Math.atan2(x,z),pace=Math.hypot(vx,vz);
 const ahead=x*p.dir,closing=(x*vx+z*vz)/Math.max(.1,range);
 const room=smooth(.1,1.55,ahead)*(1-smooth(cover?6.8:4.7,cover?10:7,range));
 const settle=weight*room*(1-smooth(2.5,4.9,pace))*(1-smooth(1.05,3.5,closing));
 const hold=caught?0:settle;
 const run=weight*smooth(.9,4.9,pace)*(1-room)*(caught||pair.mode==="chase"&&!cover?1:0);
 const open=clamp(angleDelta(toward,p.dir*Math.PI/2),-.68,.68)*(cover?.63:.29);
 // The inside foot points up the line, so a cut does not require a full
 // half-turn. Keep a separate clock for the upper body and planted stud.
 let g=slot.guard;
 if(fresh||!g||g.runner!==runner.id){
  g=slot.guard={runner:runner.id,weight:hold,drive:run,forward:0,side:0,yaw:toward+open};
 }else if(dt>0){
  g.weight+=(hold-g.weight)*(1-Math.exp(-dt*(hold>g.weight?13:17)));
  g.drive+=(run-g.drive)*(1-Math.exp(-dt*8));
  g.yaw+=clamp(angleDelta(g.yaw,toward+open),-dt*6.5,dt*6.5);
 }
 return g;
}
// A checked run can reverse while the distance-driven gait barely moves.
// Open the trunk first, pivot over the outside boot and push into the exit.
// The turn clock is shared by the head, pelvis and both feet.
export function carryTurn(cue){
 if(!cue)return null;
 const {age,arc,entry,speed}=cue;
 const strength=smooth(1.16,2.16,Math.abs(arc))*(1-smooth(1.6,2.6,speed));
 const weight=strength*smooth(-.4,-.17,age)*(1-smooth(.18,.4,age));
 if(!weight)return null;
 const side=Math.sign(arc);
 const load=weight*(1-smooth(.035,.235,age));
 const drive=weight*smooth(-.035,.19,age);
 const facing=entry+arc*smooth(-.24,.29,age);
 const scan=arc*(smooth(-.36,.16,age)-smooth(-.24,.29,age))*weight;
 return {age,side,weight,load,drive,facing,scan,x:cue.x,z:cue.z,mid:entry+.5*arc};
}
export function carryBalance(slot,cue,dt,reset=false,pivot=null){
 const state=slot.carryBalance??={brake:0,launch:0,turn:0,drop:0,lateral:0,forward:0,step:0};
 if(reset)state.brake=state.launch=state.turn=0;
 if(dt>0){
  const pace=slot.runSpeed,drive=slot.drive||0;
  const along=cue?cue.vx*Math.sin(slot.heading)+cue.vz*Math.cos(slot.heading):pace;
  const across=cue?cue.vx*Math.cos(slot.heading)-cue.vz*Math.sin(slot.heading):0;
  const stop=Math.max(-drive,smooth(.32,2.25,pace-along))*smooth(.12,1.45,pace);
  const push=Math.max(drive,smooth(.4,2.2,along-pace))*(1-stop);
  // Lower the outside hip on the approach, then unload through the
  // existing turn filter. Small straight-line taps keep neutral balance.
  const next=cue?.next,side=next?.side||0;
  const reach=side?clamp(side*1.15,-.38,.38)*smooth(.12,.32,Math.abs(side))*
   (1-smooth(.04,.32,next.until)):0;
  const turn=clamp(across*.37+(slot.bank||0)*4+reach,-1,1)*smooth(.3,1.9,pace);
  // The hips remain low for a beat after coming to rest. Never rotate
  // away from the planted leg in response to tiny velocity corrections.
  state.brake+=(stop-state.brake)*(1-Math.exp(-dt*(stop>state.brake?16:6.5)));
  state.launch+=(push-state.launch)*(1-Math.exp(-dt*11));
  state.turn+=(turn-state.turn)*(1-Math.exp(-dt*13));
 }
 const {brake,launch,turn}=state;
 const load=Math.min(1,brake+.7*Math.abs(turn));
 state.drop=.061*load+.019*launch;
 state.lateral=.044*turn;
 state.forward=.041*launch-.046*brake;
 state.step=.032*load;
 state.pivot=pivot;
 if(pivot){
  state.ramp=Math.min(1,(reset?0:state.ramp||0)+dt*8);
  const ramp=smooth(0,1,state.ramp);
  pivot.weight*=ramp;pivot.load*=ramp;pivot.drive*=ramp;pivot.scan*=ramp;
  state.drop=Math.max(state.drop,.106*pivot.load+.051*pivot.drive);
  state.lateral=state.lateral*(1-pivot.weight)+pivot.side*(.065*pivot.drive-.057*pivot.load);
  state.forward+=.044*pivot.drive-.026*pivot.load;
 }else state.ramp=0;
 return state;
}

// Match the dummy shoulder and the outside touch to the carrier's recorded
// move. A longer knock-on has its own clock and returns to a neutral stride.
export function carryPlant(duel,weight=1){
 const drop=duel?.kind==="feint"&&duel.shoulder;
 const load=drop?weight*smooth(.027,.161,duel.age)*(1-smooth(.195,.35,duel.age)):0;
 const push=drop?weight*smooth(.212,.414,duel.age)*(1-smooth(.45,.70,duel.age)):0;
 // The hips lead a long touch. Unload just before the boot gathers
 // the next one, even when a defender cuts the chase short.
 const duration=duel?.knockDuration;
 const chase=duration?weight*smooth(0,Math.min(.26,.39*duration),duel.knockAge)*
  (1-smooth(Math.max(duration*.51,duration-.32),duration,duel.knockAge)):0;
 if(load+push+chase<.001)return null;
 // Keep the dummy foot loaded until the hips start to reverse. Unpin
 // before the real change of direction so the knee can drive through.
 const plant=drop?weight*smooth(.036,.128,duel.age)*(1-smooth(.196,.302,duel.age)):0;
 return {load,push,chase,plant,plantSide:plant?Math.sign(duel.exit):0,
  lateral:(duel.exit||0)*(.091*load-.061*push),
  drop:.082*load+.034*push+.014*chase,forward:.039*chase+.055*push-.024*load,step:.035*load};
}

// Long touches open the stride after the instep releases the ball.
// Close control keeps quicker steps. Both are measured in pitch metres.
export function carryStride(speed,duel,turn=0){
 const pace=smooth(3.2,6.25,speed)*(1-clamp(turn,0,1));
 if(!pace||duel?.kind==='shield')return 0;
 if(duel?.kind==='feint'){
  if(!duel.shoulder)return 0;
  return pace*(-.11*(1-smooth(.15,.34,duel.age))+.064*smooth(.29,.50,duel.age)*(1-smooth(.55,.87,duel.age)));
 }
 if(!duel?.knockDuration)return -.048*pace;
 const t=duel.knockAge,end=duel.knockDuration;
 // One compact step after contact, open up in the chase and gather
 // before the next touch. Scale the envelope for shorter bursts.
 const open=smooth(.035,Math.min(.29,end*.43),t);
 const gather=smooth(Math.max(end*.54,end-.29),end,t);
 return pace*(.143*open*(1-gather)-.048);
}
export function advanceRun(slot,dx,dz,seconds,scale,speed,face,reset,load=0,withBall=false,guard=null,duel=null,steer=true){
 const hold=guard?.weight||0;
 if(reset){slot.runSpeed=speed;slot.heading=hold>.5?guard.yaw:face;slot.drive=slot.cutLoad=slot.yawSpeed=0;return;}
 if(seconds<=0)return;
 let distance=Math.hypot(dx,dz);
 const prev=slot.runSpeed;
 // A shoulder impulse displaces the body sideways over the support foot.
 // That displacement is not a sprint step or a new running direction.
 if(load>0)distance=Math.min(distance,seconds*((prev+speed)*.5+.28));
 const actual=Math.min(10,distance/seconds);
 // The reported velocity is the next sample's. Follow the displayed segment.
 // A planted foot must not keep jogging in place when the body
 // brakes. Suppress sub-centimetre corrections around a stationary pose.
 const target=actual*smooth(.10,.55,actual);
 slot.runSpeed=prev+(target-prev)*(1-Math.exp(-seconds*(target>prev?12:19)));
 const running=actual>.36;
 // Don't spin towards a distant ball every time lateral speed crosses
 // the idle threshold. Follow the short arc into the waiting stance.
 if(!running&&speed<.5)face=slot.heading+angleDelta(slot.heading,face)*.46;
 // A stationary dribbler settles on the last heading instead of
 // swivelling toward the ball as the control point crosses the toes.
 if(withBall&&!running&&speed<.5)face=slot.heading;
 const yaw=load>0?(speed>.45?face:slot.heading):running?Math.atan2(dx,dz):face;
 // Blend angular errors from the current heading to avoid flipping the
 // turn direction as the backwards component crosses the centre line.
 const travel=angleDelta(slot.heading,yaw);
 const delta=hold?travel*(1-hold)+angleDelta(slot.heading,guard.yaw)*hold:travel;
 const pivot=smooth(1.1,2.6,Math.abs(delta));
 const limit=seconds*(running?7.5-2*smooth(3,7,slot.runSpeed)+(withBall?1.5:3)*pivot:3.8)*(1-.32*load);
 const blendTurn=steer&&seconds<.14&&!hold&&!load&&!withBall&&running;
 const step=clamp(delta*(1-Math.exp(-(blendTurn?19:running?16:7)*seconds)),-limit,limit);
 // The planted step takes a few frames to redirect the pelvis. Smooth
 // angular velocity over match time without introducing a long tail
 // in the approach to a mark, a challenge or a ball contact.
 if(blendTurn){
  const rate=slot.yawSpeed||0;
  slot.yawSpeed=rate+(step/seconds-rate)*(1-Math.exp(-seconds*34));
  slot.heading+=clamp(slot.yawSpeed*seconds,-limit,limit);
 }else{
  slot.yawSpeed=0;
  slot.heading+=step;
 }
 if(target===0&&slot.runSpeed<.08)slot.runSpeed=0;
 const acceleration=(slot.runSpeed-prev)/seconds;
 const response=1-Math.exp(-seconds*12);
 slot.drive=(slot.drive||0)+(clamp(acceleration/9,-1,1)-(slot.drive||0))*response;
 const cut=smooth(.42,2.2,Math.abs(delta))*smooth(.5,3,prev);
 slot.cutLoad=(slot.cutLoad||0)+(cut-(slot.cutLoad||0))*response;
 const pace=target*.67+(prev+slot.runSpeed)*.165;
 // Gather the feet before changing direction, then open the stride as
 // the hips align. Only shorten steps while the runner is moving.
 const gather=withBall?smooth(.5,2.5,pace)*(.17*slot.cutLoad+.13*Math.max(0,-slot.drive)
  +.045*Math.max(0,slot.drive)*(1-smooth(2,5,pace))):
  steer&&!hold&&!load?smooth(.55,2.6,pace)*(.058*Math.max(0,-slot.drive)+.034*slot.cutLoad):0;
 const cycle=scale*(1-.13*slot.cutLoad-.07*Math.abs(slot.drive)-gather)*(1.45+.95*smooth(1.55,2.8,pace)+.72*smooth(3.2,5.25,pace));
 const stride=hold?cycle*(1-hold)+scale*(1.03+.32*smooth(.55,2.9,pace))*hold:
  cycle*(1+(withBall?carryStride(pace,duel,slot.cutLoad):0));
 // Limit only undersampled steps to avoid a backwards-looking cycle.
 slot.phase=(slot.phase+Math.min(distance*smooth(.08,.4,actual)/stride,.45))%1;
}
// Sample the sole at the laces and at the two front studs. The ankle
// itself rises before toe-off, particularly in the sprint clip.
export function sole(foot,out,scale,updatedPelvis=null){
 // The first boot updates the shared parent chain. The opposite boot and
 // the knee-flex correction follow before the pelvis or root move again.
 // A different hierarchy must take the full path.
 if(updatedPelvis&&foot.parent.parent.parent===updatedPelvis){
  foot.parent.parent.updateWorldMatrix(false,false);
  foot.parent.updateWorldMatrix(false,false);
  foot.updateWorldMatrix(false,false);
 }else foot.updateWorldMatrix(true,false);
 const m=foot.matrixWorld.elements;
 out.set(0,.19,.035).applyMatrix4(foot.matrixWorld);
 out.y=Math.min(out.y-.01*scale,m[13]+.068*m[5]+.139*m[9]-.005*scale,
  m[13]+.225*m[5]+.012*m[9]-.008*scale);
 return out;
}
// The save clip draws the feet up while rolling onto the landing hip.
// A fixed take-off height leaves both studs floating as the keeper rises.
// Re-evaluate from the current pose so a replay can seek or pause here.
export function settleKeeper(slot,pose,scale){
 const t=pose.seconds;
 if(t<=.10||t>=1.44)return;
 const high=pose.high??smooth(.55,2.1,pose.point?.y??1.1);
 const settle=smooth(.10+.07*high,.32+.13*high,t)*(1-smooth(1.12,1.44,t));
 if(!settle)return;
 const feet=slot.supportFeet??=["footL","footR"].map(n=>slot.avatar.getObjectByName(n));
 const sample=slot.landingPoint??=slot.root.position.clone();
 // At full roll the outer row of studs sits below the centre line.
 const outer=.035*scale*smooth(.12,.96,Math.abs(pose.roll));
 let floor=Infinity;
 for(const foot of feet){
  floor=Math.min(floor,sole(foot,sample,scale).y-outer,foot.matrixWorld.elements[13]-.072*scale,
   foot.parent.matrixWorld.elements[13]-.078*scale,foot.parent.parent.matrixWorld.elements[13]-.115*scale);
 }
 floor=Math.min(floor,slot.chest.getWorldPosition(sample).y-.15*scale);
 // Correct the root before solving the gloves so a retained ball moves
 // with the catch. No correction applies to the incoming flight.
 slot.root.position.y+=clamp(.006-floor,-.85*scale,.20*scale)*settle;
}
function gaitWeights(speed,out){
 const locomotion=smooth(.10,.85,speed),jog=smooth(1.55,2.8,speed),sprint=smooth(3.2,5.25,speed);
 out[0]=1-locomotion;out[1]=locomotion*(1-jog);out[2]=locomotion*jog*(1-sprint);out[3]=locomotion*jog*sprint;
}
// Idle is a paused clip sampled solely from the match clock and the
// fixed slot index. The celebration runs on a separate clock. Keep
// applying the moving upper-body layers even when that base is unchanged.
export function mixGait(slot,clock,action,fresh){
 const w=slot.weights;
 const idle=!action&&w[0]===1&&w[1]===0&&w[2]===0&&w[3]===0;
 if(idle&&!fresh&&slot.idleClock===clock)return;
 slot.mixer.update(0);
 slot.idleClock=idle?clock:null;
}
// MSAA must be chosen when creating the context, before the first FPS
// sample. On constrained hardware start near the adaptive width target,
// retaining the full initial pixel ratio on narrow, high-DPI screens.
// Bound full-screen buffers on very large external displays. The
// normal high-quality preset remains intact below the full-HD budget.
export function manualRatio(w,h,dpr=1){
 return Math.min(dpr||1,1.25,1920/Math.max(1,w),Math.sqrt(2200000/Math.max(1,w*h)));
}
export function kickoffQuality(width,device,quality='auto'){
 const limited=value=>Number.isFinite(value)&&value>0&&value<=2;
 const compact=quality==='auto'&&(limited(device?.hardwareConcurrency)||limited(device?.deviceMemory));
 return {antialias:!compact,pixelRatio:compact?clamp(690/Math.max(1,width),.63,1.25):1.25};
}
// All ratios are backing pixels per CSS pixel. Apply the same bounds on
// mount, fullscreen changes, orientation changes and subsequent samples.
export function pitchResolution(w,h,dpr,{mobile=false,full=false,guarded=false,software=false,recovery=false,previous=null}={}){
 w=Math.max(1,w);h=Math.max(1,h);
 const cap=(density,maxWidth,area)=>Math.min(dpr||1,density,maxWidth/w,Math.sqrt(area/(w*h)));
 if(recovery){
  // A previously rendered, small inset can keep its exact density on
  // the first retry. Never reuse a fullscreen, rotated or discarded buffer.
  const same=previous?.w===w&&previous.h===h&&previous.ratio>0&&previous.ratio<=cap(1,500,150000);
  const safe=same?previous.ratio:Math.min(renderBudget(w,true),cap(1,460,mobile?420000:600000));
  return {start:safe,floor:safe,top:safe};
 }
 if(software){
  // Readbacks on a software context serialize the entire command queue.
  // Use a stable baseline and only grow it after sustained spare capacity.
  const top=cap(1.25,620,270000),start=Math.min(top,1,500/w);
  return {start,floor:start,top};
 }
 const top=mobile?cap(guarded?1.35:1.6,1152,420000):
  guarded?cap(1.25,1280,1100000):full?cap(1.5,1920,2200000):cap(1.35,1600,1650000);
 const start=guarded?Math.min(top,mobile?1.1:1,1024/w):top;
 // A standard inset pitch already fits the draw budget. Reallocating a
 // small buffer costs a frame and blurs pitch markings for little gain.
 // Larger displays keep adaptive headroom above native CSS density.
 const inset=!guarded&&start*start*w*h<=(mobile?300000:1050000);
 const floor=inset?start:Math.min(start,Math.max(1,start*(guarded?.78:.84)));
 return {start,floor,top};
}
// Render timing and quality are deliberately separate. Only repeated GPU
// waits or expensive draw submissions can justify a smaller framebuffer.
export function resolutionSample(sample,{fps,p95,frames,busy,protectedView}){
 if(protectedView||frames<3){
  sample.stable=sample.strained=0;
  return 0;
 }
 const stressed=(fps<24||p95>78)&&busy>=2&&busy*3>=frames;
 sample.strained=stressed?sample.strained+1:0;
 sample.stable=fps>=28&&p95<55&&!stressed?sample.stable+1:0;
 if(sample.strained>=3){sample.strained=0;return -1;}
 if(sample.stable>=4){sample.stable=0;return 1;}
 return 0;
}
export function resolutionStep(ratio,direction,bounds){
 if(!direction)return ratio;
 // A restored pitch can be below its ordinary floor. Never leap up to
 // that floor on a slow frame. Return in the same bounded steps as usual.
 const next=direction<0?Math.max(Math.min(ratio,bounds.floor),ratio*.94):Math.min(bounds.top,ratio*1.06);
 return Math.abs(next-ratio)>1e-6?next:ratio;
}
export function canRestoreDetail(rendered,elapsed,healthy,discarded){
 return !discarded&&rendered>=450&&elapsed>=30000&&healthy>=4;
}
export function holdResolution(model,options,closeView){
 return !!(options.paused||options.forceFrame||options.orderPending||options.medical||
  options.celebration||options.ruling||options.save||closeView||model.trail?.shot||
  model.release?.kind==="shot"||model.penalty);
}

// Far-away players share a 25 or 42 ms mixer deadline. After a camera
// cut they would all become due on the same frame. Pull just one group
// forward on cheaper frames. Never postpone a pose past its old deadline.
export function backgroundGaitDue(now,deadline,frame,index,wide){
 if(now>=deadline)return true;
 const groups=wide?3:2;
 return deadline-now<=(wide?28:11)&&index%groups===frame%groups;
}

// Limit only additional full-detail portraits. The scorer never waits
// behind a teammate. A distant head is smaller than the jersey number.
export function closeMate(pixels,near,limited,shown){
 const threshold=limited?(shown?70:84):(shown?42:48);
 return pixels>=threshold||near&&(!limited||pixels>=(shown?48:58));
}
// The field mesh has 0.0081 relative geometric error. Even at 56 px
// this costs under half a pixel. Hold the selection across small pans.
export function softwareDetail(pixels,background,shown){
 return pixels>=(background?(shown?48:56):(shown?34:40));
}
// If the GPU missed its last deadline or just promoted a teammate, keep
// the current index buffer until its projected error reaches half a pixel.
// Never delay a larger close-up or demote an already detailed face.
export function keepHuddleLOD(pixels,compact,defer){
 return pixels<(compact?(defer?205:175):155);
}
// Map the timed run onto the shoulder gesture. A second player joins a
// step later, with the other hand leading. Keep old saved replays usable.
export function protestCue(model,p,challenge){
 const cue=model.protest;
 if(!cue)return challenge?.foul&&challenge.appealId===p.id&&challenge.age>=.5&&
  challenge.age<1.23&&!model.restart?challenge:null;
 const rank=cue.ids.indexOf(p.id);
 if(rank<0||!p.row||p.position==='GK'||p.id===model.restart?.takerId||p.id===challenge?.id||
    p.id===challenge?.victim||model.restart?.wall?.includes(p.id))return null;
 const delay=rank*.18,t=(cue.age-delay)/(cue.duration-delay);
 if(!(t>=0&&t<1))return null;
 return {age:.5+.73*t,penalty:cue.penalty,card:cue.card,lead:rank?1:-1};
}
// Avoid all distant mixers hitting the same deadline after a long frame.
// Positions, headings, contacts and the ball are always sampled live.
// A held skeleton is still translated on every frame. Never reuse it for
// contact, a receiving run, a signal, a cut or the first view of a new kit.
export function holdBackgroundPose(slot,p,model,now,frame,i){
 if(!slot.canHold||slot.id!==p.id||!p.row||p.cheer||p.knees||p.duel||p.regret||p.receiving||
    !slot.root.visible||now-slot.posedAt>64||((frame+i)&1)===0)return false;
 const id=p.id,c=model.challenge,t=model.contact;
 if(model.ball.carrierId===id||model.release?.playerId===id||model.trail?.receiver===id||
    model.offball?.runner===id||model.passCall?.id===id||model.recovery?.id===id||model.protest?.ids.includes(id)||
    c?.id===id||c?.victim===id||t?.id===id||t?.otherId===id||model.motions?.some(m=>m.id===id))return false;
 const dx=p.worldX-slot.x,dz=p.worldZ-slot.z;
 return dx*dx+dz*dz<.55*.55;
}
export function recoveryGaitDue(now,last,frame,index){
 return !Number.isFinite(last)||now-last>=96||((frame+index)&1)===0;
}

// On a slow GPU, resubmitting all player textures while the previous
// frame is still executing can stall input. Poll only on a later tick,
// never wait, and always allow a camera change or the final paused pose.
// Only specialize rigs whose last two influence channels are identically
// zero. Retain Three's stock position, normal and tangent transforms.
export function twoJointRig(weights){
 if(!weights||weights.itemSize!==4||!weights.count)return false;
 for(let i=0;i<weights.count;i++){
  if(weights.getZ(i)!==0||weights.getW(i)!==0)return false;
 }
 return true;
}
export function bindTwoJoints(shader){
 const base=T.ShaderChunk.skinbase_vertex;
 if(!base.includes('skinIndex.z')||!base.includes('skinIndex.w'))return;
 const slim=base.replace(/getBoneMatrix\(\s*skinIndex\.[zw]\s*\)/g,'mat4( 0.0 )');
 // twoJointRig checked every vertex before installing this hook. Remove
 // only the zero-weight accumulations: the stock bind-space conversions,
 // position w, normal/tangent transforms and both live products stay intact.
 // A software backend cannot always fold a zero matrix times a variable.
 const active=chunk=>T.ShaderChunk[chunk].replace(/^[ \t]*(?:skinned|skinMatrix) \+= [^;\n]*boneMat[ZW][^;\n]*;/gm,'');
 shader.vertexShader=shader.vertexShader
  .replace('#include <skinning_vertex>',active('skinning_vertex'))
  .replace('#include <skinnormal_vertex>',active('skinnormal_vertex'));
 // Share one varying across disjoint surfaces. Positive coverage is
 // palm skin, negative coverage is the sleeve. A zero value preserves
 // the original nail coordinates. No additional vertex attributes.
 shader.vertexShader=`
#ifdef USE_COLOR
 attribute vec2 nailCoord;
 varying vec4 feNail;
#endif
`+shader.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
#ifdef USE_COLOR
 feNail=vec4(nailCoord,0.,0.);
#endif`);
 if(typeof shader.fragmentShader==='string')shader.fragmentShader=`
#ifdef USE_COLOR
 varying vec4 feNail;
 // Height runs up from the elbow. The folds gather on the flexor
 // side and open diagonally away from it. Fade before the binding.
 float feSleeveFold(vec4 cloth,float footprint){
  float h=cloth.x,load=-cloth.y,wrap=cloth.w;
  float phase=h-.163-.014*load+.023*wrap;
  vec2 d=vec2(phase,phase-.031+.014*wrap);
  vec2 width=vec2(.014,.011)+min(.01,footprint*.46);
  vec2 valley=1.-smoothstep(vec2(0.),width,abs(d));
  vec2 ridge=1.-smoothstep(vec2(0.),width,abs(d-.72*width));
  float mask=smoothstep(.13,.151,h)*(1.-smoothstep(.186,.216,h));
  return mask*(1.-smoothstep(.013,.044,footprint))*(.48+.62*load)*
   dot(.79*ridge-valley,vec2(.242,.165));
 }
 // A soft trough and a thinner lit lip, blended out below pixel scale.
 float feFold(float d,float width){
  float valley=1.-smoothstep(.0,width,abs(d));
  float lip=1.-smoothstep(.0,width*.83,abs(d-width*.88));
  return valley-.38*lip;
 }
#endif
`+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
#ifdef USE_COLOR
 // Evaluate derivatives before diverging at the palm silhouette.
 vec2 pixel=fwidth(feNail.xy);
 if(feNail.z<-.85){
  diffuseColor.rgb*=1.+feSleeveFold(feNail,pixel.x);
 }else if(feNail.z>.75){
  vec2 p=vec2(feNail.x,-feNail.y);
  float visible=smoothstep(.76,.998,feNail.z)*(1.-smoothstep(.024,.098,max(pixel.x,pixel.y)));
  float x=p.x,y=p.y;
  float w=.0145+min(.021,.42*(pixel.x+pixel.y));
  // The two transverse flexion folds converge toward the index.
  // The thenar fold sweeps around the thumb pad, ending at the heel.
  float upper=y-(.726+.033*x+.39*(x-.236)*(x-.236));
  float middle=y-(.398+.482*x-.024*smoothstep(.23,.51,x));
  float radial=x-(.471+.083*y+1.27*(y-.308)*(y-.308));
  float outer=smoothstep(.047,.222,x);
  float inner=1.-smoothstep(.60,.778,x);
  float span=smoothstep(.182,.371,y)*(1.-smoothstep(.633,.763,y));
  float folds=feFold(upper,w)*outer*(1.-smoothstep(.49,.755,x));
  folds+=feFold(middle,w*.96)*smoothstep(.121,.352,x)*inner;
  folds+=feFold(radial,w*1.18)*span;
  float branch=radial-.026-.24*(.51-y);
  folds+=.34*feFold(branch,w*.74)*smoothstep(.21,.39,y)*(1.-smoothstep(.41,.58,y));
  folds+=.42*feFold(upper-.038+.23*(x-.16),w*.70)*outer*(1.-smoothstep(.15,.32,x));
  float full=1.-smoothstep(.09,.37,abs(radial-.24));
  float hollow=(1.-smoothstep(.01,.27,abs(x-.413)))*(1.-smoothstep(.02,.25,abs(y-.53)));
  float pressure=feNail.w;
  float gain=.137*full*span*inner-.104*hollow-.089*span*(1.-smoothstep(.0,.115,abs(radial)));
  gain-=(.188+.141*pressure)*folds;
  float tint=outer*(1.-smoothstep(.56,.85,x))*smoothstep(.122,.32,y)*(1.-smoothstep(.78,.96,y));
  diffuseColor.rgb*=vec3(1.)+visible*(gain*vec3(.88,1.,1.04)+tint*vec3(.071,.020,.013));
 }else if(feNail.y>.04){
  float s=feNail.x*1.69;
  float q=s*s;
  float bottom=.31+.081*q;
  float top=.905-.064*q;
  float y=feNail.y-.58;
  float edge=min(min(feNail.y-bottom,top-feNail.y),.29*(1.-q)-.30*y*y);
  float bed=smoothstep(-.025,.036,edge);
  float arc=1.-smoothstep(.021,.10,top-feNail.y);
  float groove=1.-smoothstep(.00,.064,abs(edge+.012));
  vec3 skin=diffuseColor.rgb;
  vec3 plate=skin*vec3(1.02,.90,.90)+vec3(.064,.042,.041);
  plate+=vec3(.070,.065,.059)*arc;
  plate+=.026*(1.-smoothstep(.0,.58,s));
  diffuseColor.rgb=mix(skin,plate,bed)-skin*(.14*groove);
 }
#endif`);
 // Measure flexion in the upper arm's frame. The elbow helper takes
 // half the bend, so the biceps and hem can deform without a third
 // joint, vertex uploads, per-player uniforms or changing hand IK.
 shader.vertexShader=shader.vertexShader.replace('#include <skinbase_vertex>',slim+`
#ifdef USE_SKINNING
 #ifdef USE_COLOR
 if(nailCoord.y>0. && (skinIndex.x==7. || skinIndex.x==10.)){
  feNail.y=-nailCoord.y;
  feNail.z=1.;
  if(skinIndex.y==31. || skinIndex.y==32.){
   // Ratio cancels the player's uniform scale. The rest-pose palm
   // normal is parallel to the third column of the bind-space matrix.
   float rest=dot(boneMatX[2].xyz,boneMatX[2].xyz);
   float pad=dot(boneMatY[2].xyz,boneMatY[2].xyz);
   feNail.w=smoothstep(.012,.12,1.-pad/max(.0001,rest));
  }
 }
 #endif
 vec3 feBiceps=vec3(0.0);
 if(skinIndex.x==5. || skinIndex.x==8.){
  float side=sign(position.x);
  vec3 axis=vec3(-side*.409,.9125,-.0067);
  vec3 limb=position-vec3(.28523*side,1.16425,-.006);
  float h=dot(limb,axis);
  vec3 radial=normalize(limb-h*axis);
  if(skinIndex.y==19. || skinIndex.y==20.){
   // Read the hinge in the upper arm frame. Its longitudinal
   // component separates flexion from forearm rotation.
   vec3 fore=normalize((mat3(boneMatY)*(-axis))*mat3(boneMatX));
   float bend=smoothstep(.020,.49,1.+dot(fore,axis));
   float inner=smoothstep(-.24,.63,dot(radial,fore));
   float load=bend*(.27+.73*inner);
   float arc=clamp((h-.088-.017*bend)/.100,-1.,1.);
   float bell=1.-arc*arc;
   float rise=bend*(.0012+.0068*inner);
   float cloth=smoothstep(.087,.109,h);
   float wrap=.67*side*radial.x+.58*radial.z;
   float tuck=cloth*load*(1.-smoothstep(.142,.209,h));
   // Lift the binding with the contracting belly. Keep a separate
   // fabric allowance as the tendon narrows on the way to the elbow.
   float hem=tuck*(.0012-.0017*smoothstep(.111,.142,h));
   float pull=.0058*tuck+.0013*bell*bend;
   feBiceps=(bell*bell*rise+hem)*radial+pull*axis;
   objectNormal+=axis*(40.*arc*bell*rise+.046*tuck);
   #ifdef USE_COLOR
    feNail=vec4(h,-load,-1.,wrap);
    float edge=smoothstep(.047,.084,h)*(1.-smoothstep(.092,.11,h));
    vColor.rgb*=1.+.082*load*bell-edge*(.066+.058*bend);
   #endif
  }else if((skinIndex.y==17. || skinIndex.y==18.) && skinWeight.y<.15){
   // Follow actual elevation relative to the moving clavicle. The
   // underside shortens while the outer deltoid rolls over the seam.
   vec3 down=normalize((mat3(boneMatX)*(-axis))*mat3(boneMatY));
   float raised=smoothstep(-.895,.45,down.y);
   float outer=side*radial.x;
   float dome=1.-smoothstep(.005,.066,abs(h-.271));
   float gain=dome*raised;
   feBiceps=radial*gain*(.001+.0056*outer);
   #ifdef USE_COLOR
    vColor.rgb*=1.+gain*(.05+.14*outer);
    feNail=vec4(h,-raised,-1.,.67*outer+.58*radial.z);
   #endif
  }
 }
#endif`).replace('#include <begin_vertex>',`#include <begin_vertex>
#ifdef USE_SKINNING
 transformed+=feBiceps;
#endif`);
}
// An approved head has its own colour map. Ease only its last neck
// rows into the wearer’s jersey-atlas skin colour. Hair and other
// islands below the neck strip in UV space must retain their texture.
// Share the decoded image, but not the tint or the player's bone palette.
export function fittedHeadMaterial(kit,map,skin){
 const material=kit.clone(),slim=kit.onBeforeCompile===bindTwoJoints;
 material.map=map;
 material.side=T.DoubleSide;
 const tone=new T.Color().setRGB(.915*skin[0]/255,.915*skin[1]/255,.915*skin[2]/255,T.SRGBColorSpace);
 material.customProgramCacheKey=()=>'fitted-neck-1-'+Number(slim);
 material.onBeforeCompile=shader=>{
  if(slim)bindTwoJoints(shader);
  shader.uniforms.feNeckTone={value:tone};
  shader.fragmentShader='uniform vec3 feNeckTone;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   float neckBlend=smoothstep(0.676,0.728,vMapUv.y)*(1.0-step(0.744,vMapUv.y));
   diffuseColor.rgb=mix(diffuseColor.rgb,feNeckTone,neckBlend);`);
 };
 return material;
}
// The fitted player has 33 bones. Software WebGL otherwise uploads
// a floating point texture for each visible player on every draw and
// fetches four texels for each bone of each vertex. Keep the same pose
// matrices, bind transforms and weights in a small per-kit uniform array.
export function kitPalette(material,rig,maxVectors,slim){
 const count=rig?.bones?.length;
 if(!count||count>33||!(maxVectors>=count*4+64)||!rig.computeBoneTexture)return false;
 // Three replaces boneMatrices with a padded array on first use. Make
 // that change once before taking a view, even for a later head swap.
 if(!rig.boneTexture)rig.computeBoneTexture();
 const matrices=rig.boneMatrices.subarray(0,count*16);
 material.customProgramCacheKey=()=>'kit-joints-'+count+'-'+Number(slim);
 material.onBeforeCompile=shader=>{
  if(slim)bindTwoJoints(shader);
  shader.uniforms.feJoints={value:matrices};
  shader.vertexShader=shader.vertexShader.replace('#include <skinning_pars_vertex>',`
#ifdef USE_SKINNING
 uniform mat4 bindMatrix;
 uniform mat4 bindMatrixInverse;
 uniform mat4 feJoints[${count}];
 mat4 getBoneMatrix(const in float i){return feJoints[int(i)];}
#endif`);
 };
 return true;
}
// Three traverses invisible children during the scene matrix update. A
// rejected player has no shadow or labels that need fresh bone matrices.
// Force a full traversal on the first visible frame, even after a seek.
export class PitchRig extends T.Group{
 updateMatrixWorld(force){
  if(!this.visible){this.sleeping=true;return;}
  super.updateMatrixWorld(force||this.sleeping);
  this.sleeping=false;
 }
}
// Compare display timestamps, not the time spent preparing each pose.
// Admit 60/75/90 Hz one-for-one, 120/144 Hz every other refresh.
// Irregular callbacks still have to pass the GPU fence below.
export function displayDue(stamp,last){
 return stamp<last||stamp-last>=9.5;
}
// Only rely on automatic presentation while the renderer is keeping up.
// Push the fence before a late frame yields control to a busy browser.
export function presentationReady(gap,work,recovering,software){
 return !software&&!recovering&&gap+work<33;
}
// Keep one property layout for starters, substitutes and officials. Adding
// dozens of pose fields as different players first kick, slide or celebrate
// makes hot reads in stagePlayer switch to dictionary lookups. These fields
// reserve references only. Meshes, textures and pose rigs stay lazy.
export class PitchSlot{
 root;avatar;skin;gloves;arms;chest;positions;shapes;shape;
 kit;jersey;standardMaterial;standardMap;look;profileReady;number;id;
 hair;hasHairModel;fullHair;fieldHair;ears;earRevision;
 faceRequested;faceGeometry;faceOwner;faceMaterials;portraitMaterials;shownHead;requestAt;
 fullKit;wasCloseMate;groupLOD;viewHead;regretNear;

 mixer;gaits;skills;weights;nextPose;lastMixed;canHold;posedAt;action;
 x;z;phase;heading;yawSpeed;runSpeed;drive;cutLoad;lean;open;bank;guard;balanced;
 ran;runRig;runLoad;idleClock;sidePassRig;trapDuration;
 markYaw;markSet;watchYaw;watchPitch;scanMarker;checkShoulder;firstTurn;spill;
 anchor;stepX;stepY;stepZ;supportFeet;stancePose;stanceBones;landingPoint;
 skid;wetSpeed;skidDelay;skidSide;leftPlant;rightPlant;

 wasCarrier;lastLoft;receivedAt;receiveSet;cushion;carryBalance;carryPose;carryBones;
 trapPose;trapLegs;trapStamp;trapLeft;pushAt;pushLeft;strikeSupport;leftScoopBones;volleyBones;
 groundPose;markBones;wallBones;blockArms;setBones;gatherBones;
 gathered;heldPalms;spillPose;bracedArm;claimRig;spillRig;keeperSkillRig;
 aerialRig;dribbleRig;duelRig;techniqueRig;skillDribble;fieldSkill;
 celebrationContacts;celebrationGaze;celebrationPatL;celebrationPatR;cheerVariant;
 pointing;signalBones;signalHand;lineYaw;lift;
 constructor(initial){Object.assign(this,initial);}
}
export function frameBudget(gl,timeout=250,onFailure,pipeline=false,serial=false,resumeGrace=0){
 if(!gl.fenceSync||!gl.clientWaitSync||!gl.deleteSync)return null;
 let queued=null,queuedAt=0,fence=null,submitted=0,misses=0,failed=false;
 let nextPoll=0,lastPoll=null,confirmUntil=0,resuming=false;
 let presentPending=false,overlapUntil=0;
 function submit(present){
  // Visible RAF draws are flushed with presentation. Upload-only work,
  // pauses and forced redraws can run outside a presentation callback.
  presentPending=present;
  if(!present)gl.flush?.();
 }
 // A lost context or exhausted driver can return a null sync object
 // without throwing. Do not silently turn off backpressure in that case.
 function fail(){
  if(failed||!onFailure)return;
  failed=true;
  queueMicrotask(onFailure);
 }
 function release(){
  nextPoll=0;lastPoll=null;confirmUntil=0;resuming=false;
  overlapUntil=0;presentPending=false;
  if(queued)gl.deleteSync(queued);
  queued=null;
  if(fence)gl.deleteSync(fence);
  fence=null;
 }
 return {
  busy:function poll(now,drain=false,warming=false){
   if(failed)return true;
   if(!fence)return false;
   // A delayed callback does not mean the previous GPU frame finished.
   // Poll even on a late tick, but bound the lifetime of a lost fence.
   // When the GPU has stopped keeping up, avoid issuing duplicate
   // driver calls from draw, resize and the clock on every tick. A new
   // fence always gets its own poll, with no delay on normal frames.
   if(now<nextPoll)return true;
   // match-display probes before interpolation and draw() probes again.
   // Reuse only a recent timeout, never a positive completion. Re-evaluate
   // drain and queue state even within the very same display callback.
   if(!drain&&now<overlapUntil)return !!queued||now-submitted>40;
   overlapUntil=0;
   const status=gl.clientWaitSync(fence,0,0);
   const late=status===gl.TIMEOUT_EXPIRED;
   const age=now-submitted;
   if(late&&presentPending&&(age>=40||drain))submit(false);
   if(late&&pipeline&&!drain&&!queued&&age<Math.min(40,timeout)-1)overlapUntil=now+1;
   // Check at most once per display refresh on a stalled serial frame.
   // A long backoff could miss a resolved fence for another full frame.
   nextPoll=late&&(serial||drain)&&age>=100?now+8:0;
   const absent=now-(lastPoll??submitted);
   lastPoll=now;
   // A browser scheduling gap can outlast the GPU watchdog. Keep the
   // same fence and give a late first poll one bounded confirmation.
   // Shorter gaps at the timeout still get the legacy 120 ms allowance.
   if(late){
    if(!confirmUntil){
     resuming=resumeGrace>0&&absent>=timeout;
     if(resuming||age>=(serial||drain?timeout*3:timeout)&&absent>Math.min(timeout,180)){
      if(onFailure&&gl.isContextLost?.()){fail();return true;}
      confirmUntil=resuming?Math.max(submitted+3*timeout,now+resumeGrace):now+Math.min(timeout,120);
     }
    }
    if(now<confirmUntil){nextPoll=now+8;return true;}
    if(resuming)drain=true;
    if(age<timeout)return drain||!pipeline||!!queued||age>40;
   }
   // Software rasterizers can spend more than one budget window
   // finishing a frame. Keep polling that fence instead of adding work.
   // A cold pipeline may still be compiling shaders before kickoff.
   // Give uploads the software warmup allowance without extending the
   // live timeout or masking a context loss or WAIT_FAILED.
   if((serial||drain)&&late&&age<(warming&&drain?Math.max(2400,timeout):timeout)*3)return true;
   nextPoll=0;lastPoll=null;confirmUntil=0;resuming=false;
   misses=late?(serial||drain?3:misses+1):0;
   gl.deleteSync(fence);fence=queued;submitted=queuedAt;queued=null;
   // Do not keep enqueuing frames on a wedged driver. A single long
   // frame can recover normally. Tear down only outside the draw stack.
   if(onFailure&&(status===gl.WAIT_FAILED||misses>=3)){
    fail();
    return true;
   }
   // A late callback can find both queued submissions complete. Check
   // the second fence now only if it would block this tick. The queue was
   // emptied above, so this adds at most one more zero-timeout poll.
   if(!fence||!drain&&now-submitted<=40)return false;
   return late||status===gl.WAIT_FAILED||poll(now,drain);
  },
  mark(now,present=false){
   if(failed)return;
   // One additional frame can overlap GPU execution. Never grow the queue.
   if(pipeline&&fence){
    if(queued)gl.deleteSync(queued);
    queued=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);queuedAt=now;
    if(!queued)return fail();
    submit(present);overlapUntil=0;
    return;
   }
   release();
   fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
   if(!fence)return fail();
   submit(present);
   submitted=lastPoll=now;
  },
  release
 };
}

// The shaft and four panels move as one rigid object. Both assistants
// share the buffers and material, with one submission per visible flag.
function assistantFlag(){
 const points=[],colors=[],unit=new T.BoxGeometry(1,1,1),box=unit.attributes.position;
 function block(x,y,w,h,hex){
  const tint=new T.Color(hex);
  for(const i of unit.index.array){
   points.push(x+w*box.getX(i),y+h*box.getY(i),.025*box.getZ(i));
   colors.push(tint.r,tint.g,tint.b);
  }
 }
 block(0,.32,.03,.69,0x181920);
 for(let j=0;j<4;j++)block(.11+.21*(j%2),.42+.16*(j>>1),.211,.161,j===1||j===2?0xff6000:0xffee00);
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 return new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true}));
}

// At broadcast distance a 175 px player has a face about 25 px high.
// The jersey and limbs are separate islands from the head and neck. Reuse
// the medium body (error < .42 px) without changing any collar vertices,
// UV seams, skeletal weights, expressions or the fitted player's identity.
export function huddleLayout(medium){
 const cache=new WeakMap(),body=[];
 // The lower neck also follows the chest. Include it with the head
 // so both sides of its last strip use the same index resolution.
 const headIsland=(geo,i)=>geo.attributes.skinIndex.getX(i)===4;
 function select(geo,head,out){
  const ids=geo.index.array,end=geo.groups[0]?.count??ids.length;
  for(let i=0;i<end;i+=3){
   const a=ids[i],b=ids[i+1],c=ids[i+2];
   if(headIsland(geo,a)!==head)continue;
   out.push(a,b,c);
  }
 }
 select(medium,false,body);
 return source=>{
  let geo=cache.get(source);
  if(geo)return geo;
  const indices=body.slice(),ids=source.index.array;
  select(source,true,indices);
  geo=new T.BufferGeometry();
  for(const [key,attr] of Object.entries(source.attributes))geo.setAttribute(key,attr);
  if(source.groups.length){
   const start=indices.length,face=source.groups[1];
   geo.addGroup(0,start,0);
   let i=face.start;
   if(source.userData.approvedHead){
    // Merge pairs of regular latitude strips. Keep the complete first
    // and last rings, and every non-grid triangle (hair, ears, collar).
    const width=ids[i+1]-ids[i],stride=6*(width-1);
    const strip=offset=>{
     if(width<3||offset+stride>ids.length)return false;
     for(let j=offset,a=ids[offset];j<offset+stride;j+=6,a++)
      if(ids[j]!==a||ids[j+1]!==a+width||ids[j+2]!==a+width+1||
         ids[j+3]!==a||ids[j+4]!==a+width+1||ids[j+5]!==a+1)return false;
     return true;
    };
    // Preserve sharp contours (crown, nostrils, chin) and discontinuous
    // texture coordinates even when the topology is a regular grid.
    const {position,uv}=source.attributes;
    function shallow(first){
     for(let a=first;a<first+width;a++){
      const b=a+width,c=b+width;
      const x=position.getX(a)+position.getX(c)-2*position.getX(b);
      const y=position.getY(a)+position.getY(c)-2*position.getY(b);
      const z=position.getZ(a)+position.getZ(c)-2*position.getZ(b);
      if(x*x+y*y+z*z>.008**2||Math.abs(uv.getX(a)+uv.getX(c)-2*uv.getX(b))>.0001||
         Math.abs(uv.getY(a)+uv.getY(c)-2*uv.getY(b))>.0001)return false;
     }
     return true;
    }
    while(strip(i)&&strip(i+stride)&&ids[i+stride]===ids[i]+width){
     if(!shallow(ids[i])){
      const end=i+stride;
      for(;i<end;i++)indices.push(ids[i]);
      continue;
     }
     for(let j=0;j<width-1;j++){
      const a=ids[i]+j,b=a+2*width;
      indices.push(a,b,b+1,a,b+1,a+1);
     }
     i+=stride*2;
    }
   }
   for(;i<ids.length;i++)indices.push(ids[i]);
   geo.addGroup(start,indices.length-start,1);
  }
  geo.setIndex(indices);
  source.addEventListener('dispose',()=>geo.dispose());
  cache.set(source,geo);
  return geo;
 };
}

// Broadcast meshes reference a fraction of the portrait vertices scattered
// across the full player buffer. Keep the exact triangles, winding, UV seams
// and weights but put the referenced vertices together in first-use order.
// Only the positions vary between players. Never compact the source itself:
// head fitting and the close camera still use the original vertex IDs.
export function fieldLayout(source){
 const original=source.index.array,ids=[],lookup=new Int32Array(source.attributes.position.count).fill(-1);
 const index=new Uint16Array(original.length);
 for(let i=0;i<original.length;i++){
  const id=original[i];
  if(lookup[id]<0){lookup[id]=ids.length;ids.push(id);}
  index[i]=lookup[id];
 }
 function copy(attr,out){
  const n=attr.itemSize,a=attr.array,b=out.array;
  for(let i=0;i<ids.length;i++){
   const start=ids[i]*n;
   for(let j=0;j<n;j++)b[i*n+j]=a[start+j];
  }
 }
 const shared={},elements=new T.BufferAttribute(index,1);
 for(const [key,attr] of Object.entries(source.attributes)){
  if(key==='position')continue;
  const data=new attr.array.constructor(ids.length*attr.itemSize);
  shared[key]=new T.BufferAttribute(data,attr.itemSize,attr.normalized);
  copy(attr,shared[key]);
 }
 return {
  create(positions){
   const geo=new T.BufferGeometry(),xyz=new T.BufferAttribute(new Float32Array(ids.length*3),3);
   geo.setIndex(elements);geo.setAttribute('position',xyz);
   for(const key in shared)geo.setAttribute(key,shared[key]);
   copy(positions,xyz);
   return geo;
  },
  refit(geo,positions){
   const xyz=geo.attributes.position;
   copy(positions,xyz);xyz.needsUpdate=true;
  }
 };
}

// The stadium maps and fitted WebP faces never change after upload.
// Three's onUpdate runs after texImage / mip generation. Context loss
// always rebuilds this pitch, including its source maps. Keep the texture
// itself, the original filtering and the animated crowd UV transforms.
// Never use for mutable jerseys, expression patches or shared source artwork.
export function releaseStaticSource(map,metrics){
 if(!map?.image||map.onUpdate)return;
 function release(){
  map.removeEventListener('dispose',release);
  map.onUpdate=null;
  const source=map.image;
  metrics.releasedSourcePixels+=source.width*source.height;
  if(map.isCanvasTexture)source.width=0;
  else source.close?.();
  map.image=null;
 }
 map.onUpdate=release;
 // A substitute can leave before a queued close-up ever reaches GL.
 map.addEventListener('dispose',release);
}
export function releaseStadiumSources(stands,dryGrass,metrics){
 const turf=stands.userData.turf.map;
 // Rain and snow finish compositing a replacement canvas before upload.
 if(dryGrass!==turf.image){
  metrics.releasedSourcePixels+=dryGrass.width*dryGrass.height;
  dryGrass.width=0;
 }
 releaseStaticSource(turf,metrics);
 for(const part of stands.children){
  const map=part.material?.map;
  if(map?.isCanvasTexture)releaseStaticSource(map,metrics);
 }
}

// The 25 field kits are mutable, but only a teammate portrait reads
// their pixels after upload. Keep that small region before the shared
// paint buffer is reused, without reading back a canvas or the GPU.
// Closely framed kits and animated expressions own separate canvases.
export function fieldKitSources(metrics){
 let sources=new WeakMap(),scratch;
 function attach(map,face){
  const jersey=map.image;
  sources.set(jersey,face?{}:null);
  map.onUpdate=()=>{
   if(!jersey.width)return;
   metrics.releasedKitPixels=(metrics.releasedKitPixels||0)+jersey.width*jersey.height;
   jersey.width=0;
  };
 }
 function remember(jersey,paint){
  const entry=sources.get(jersey);
  if(!entry)return;
  const {width,height,data}=paint;
  // Include a two-texel border for linear filtering. The shirt number
  // is printed on the opposite side of this atlas, outside the patch.
  const x=Math.max(0,Math.floor(crop.left*width/1312)-2);
  const w=Math.min(width,Math.ceil((crop.left+crop.width)*width/1312)+2)-x;
  const h=Math.min(height,Math.ceil(crop.height*height/1199)+2);
  const image=entry.image??=new ImageData(w,h);
  entry.width=width;entry.x=x;
  for(let row=0;row<h;row++){
   const start=(row*width+x)*4;
   image.data.set(data.subarray(start,start+w*4),row*w*4);
  }
 }
 function source(jersey){
  if(jersey.width)return jersey;
  const entry=sources.get(jersey);
  if(!entry?.image)throw Error('Missing field kit portrait');
  // Restore only the sampled rectangle into one scratch surface with
  // the original image dimensions. Keep drawImage's transform identical.
  scratch??=document.createElement('canvas');
  if(scratch.width!==entry.width||scratch.height!==jersey.height){
   scratch.width=entry.width;scratch.height=jersey.height;
  }
  scratch.getContext('2d',{willReadFrequently:true}).putImageData(entry.image,entry.x,0);
  return scratch;
 }
 return {attach,remember,source,dispose(){if(scratch)scratch.width=0;scratch=sources=null;}};
}

export async function mount(host,{onSelect,onError,colors,model:opening,quality='auto',retrying=false,cancelled=()=>false}={}){
 const [gltf,meta,lodBytes,gaitData,actionData]=await preload(quality);
 if(cancelled())return null;
 if(!host.isConnected)throw Error('경기장 연결이 종료되었습니다.');
 host.dataset.contactHands="0";host.dataset.gazePlayers="0";
 // Finish the full-size atlas scratch work before allocating the pitch,
 // WebGL buffers and player geometry. A cancelled mount needs no context.
  let sourceMesh;gltf.scene.traverse(o=>{if(o.isSkinnedMesh&&!sourceMesh)sourceMesh=o;});if(!sourceMesh)throw Error('선수 모델을 찾을 수 없습니다.');
 const atlas=await cleanAtlas(sourceMesh.material.map);
 if(cancelled()||!host.isConnected)return null;
 const initial=kickoffQuality(host.clientWidth,window.navigator,quality);
 let budget,sharedPaint,stands,renderer,scene,camera,shadows,ball,supply,updateCamera,observer,disposed=false;
 const pendingLooks=new Map();
 const resources=new Set(),players=[],liveRows=[],currentById=new Array(PLAYERS+3);
 // A manual detail preference cannot increase the mobile allocation
 // limit or bypass recovery after a discarded tab or a GPU reset.
 const guarded=retrying||constrainedStart(window.navigator,document.wasDiscarded);
 const mobile=touchScreen();
 let auto=quality==='auto'||guarded||mobile;
 let compact=auto&&(mobile||guarded||host.clientWidth<640||!initial.antialias);
 let stableWindows=0,slowWindows=0,recoverUntil=0,overruns=0,severe=false;
 const samples={stable:0,strained:0};
 let gpuFrames=0,waitedGPU=false,heldWindow=false,firstPresented=null;
 let bounds;
 const measure=(w,h)=>pitchResolution(w,h,window.devicePixelRatio,{
  mobile,guarded,full:!!host.closest?.(".fe-focus"),software:fallbackGPU,
  recovery:graphicsFault||document.wasDiscarded,
  previous:retrying&&!document.wasDiscarded&&!host.closest?.(".fe-focus")?smallSurface:null
 });
 // A delayed animation callback can be caused by JS, layout or the OS.
 // Spread nonessential work now, without clearing the drawing buffer.
 function backOff(now){
  if(!auto)return;
  recoverUntil=now+2200;
  if(pendingRatio>pixelRatio)pendingRatio=0;
 }
 let lastStaging=null,lastCheer=0,lastMinute=0,mode='broadcast',zoom=1,lastDraw=-Infinity,lastSampleTime=null,lastModel=null,lastOwnHome=true,lastClock=null,lastWall=null,metricAt=0,frameTimes=[],rendered=0,pixelRatio=0;
 let fallbackGPU=false,benchSeconds=0;
 let clearUntil=-1;
 let peakPrep=0,peakSubmit=0,peakFence=0,peakResize=0,lastSubmit=0,windowGap=0,windowPrep=0,windowSubmit=0,windowFence=0;
 let pendingRatio=0,highQuality=false,force=true,metrics={fps:0,p95:0,draws:0,triangles:0,players:0,rendered:0,releasedSourcePixels:0};
 let width=0,height=0,resizeFrame=0,layoutFrame=0,lastInput=null,lastPasser=null,passAt=0,hoverId=null;
 const ray=V(),rollAxis=V(),glovePoint=V(),displayBall=V(),collect=r=>(resources.add(r),r);
 const fitHair=hairFitter(collect);
 // One compressed face per selected match identity. Queue fitting off the
 // draw path and discard stale work after a substitution or renderer reset.
 const library=new Map(),fitQueue=[],stageCache=new WeakMap();
 let groupLayout=null;
 // Decode a single close-up asset at a time. A cut to a goal huddle
 // should never start several large image decodes on the same frame.
 let decodeTail=Promise.resolve(),faceStarts=0,faceUploads=0,nextHeadStart=0,nextHeadUpload=0;
 function queueFace(id){
  const job=decodeTail.then(()=>{
   if(disposed)return;
   return loadFace(id,faceAbort.signal);
  });
  decodeTail=job.then(()=>{},()=>{});
  return job;
 }
 let pilotRefreshPaused=null,scheduled=false,fitHandle=0;
 const faceAbort=new AbortController();
 // One fit in flight. Keep copies of the common bind pose in the worker
 // and never transfer a live skin or the shared decoded identity out of GL.
 let fitter=null,fitBusy=false,fitDisabled=false,fitTimer=0;
 function stopFitter(){
  clearTimeout(fitTimer);
  if(!fitter)return;
  fitter.onmessage=fitter.onerror=fitter.onmessageerror=null;
  fitter.terminate();fitter=null;
 }
 // Start the module and copy the common rig during stadium loading.
 // No player portraits are fetched or uploaded by this step.
 function startFitter(base){
  fitter=new Worker(new URL('./head-fit-worker.mjs?v=live07-live6-fe5-motion10-fit3',import.meta.url),{type:'module'});
  fitter.onerror=e=>{e.preventDefault();fitDisabled=true;stopFitter();};
  fitter.postMessage({raw:sourceMesh.geometry.attributes.position.array,index:base.index.array});
 }
 function scheduleFit(){
  if(disposed||scheduled||fitBusy||!fitQueue.length)return;
  scheduled=true;
  const run=deadline=>{
   scheduled=false;if(disposed||!fitQueue.length)return;
   const job=fitQueue.shift(),{slot,look,entry}=job;
   const valid=()=>!disposed&&slot.look===look&&slot.faceRequested===look;
   if(!valid()){scheduleFit();return;}
   const base=slot.shapes.high;
   function complete(mesh){
    if(disposed)return;
    try{
     if(valid()){
      const g=collect(mesh?attachApprovedGeometry(T,base,mesh):
       buildApprovedGeometry(T,base,sourceMesh.geometry,entry.data));
      if(slot.faceGeometry){resources.delete(slot.faceGeometry);slot.faceGeometry.dispose();}
      groupLayout?.(g);
      slot.faceGeometry=g;slot.faceOwner=look;
      const face=collect(fittedHeadMaterial(slot.standardMaterial,entry.map,look.skin));
      slot.faceMaterials=[slot.standardMaterial,face];
      if(lastInput?.options.paused)pilotRefreshPaused?.();
     }
    }catch(e){console.warn('Face fit fallback',look.faceId,e);}
    fitBusy=false;scheduleFit();
   }
   if(fitDisabled||typeof Worker==='undefined'){complete();return;}
   fitBusy=true;
   const retry=()=>{
    if(!fitBusy||disposed)return;
    stopFitter();fitDisabled=true;fitBusy=false;
    // Retry only the current identity, outside the error callback.
    if(valid())fitQueue.unshift(job);
    scheduleFit();
   };
   try{
    if(!fitter)startFitter(base);
    fitter.onmessage=({data})=>{
     clearTimeout(fitTimer);
     // The event target outlives each fit. Release the completed job's
     // closure, including its look, mesh buffers and slot.
     if(fitter)fitter.onmessage=fitter.onmessageerror=fitter.onerror=null;
     if(!data)return retry();
     complete(data);
    };
    fitter.onerror=e=>{e.preventDefault();retry();};
    fitter.onmessageerror=retry;
    fitTimer=setTimeout(retry,4000);
    fitter.postMessage({fit:base.attributes.position.array,face:entry.data});
   }catch{retry();return;}
   // Decoding the WebP does not put it on the GPU. Use the idle time
   // while the worker fits this exact head to separate its texture upload
   // from its first mesh upload. With a busy fence or an expired deadline
   // leave the normal first-use path intact. A shared map only needs this once.
   if(!entry.uploaded&&deadline&&!deadline.didTimeout&&deadline.timeRemaining()>3&&
      !document.hidden&&!host.hidden&&budget&&!budget.busy(performance.now(),true)){
    try{
     renderer.initTexture(entry.map);
     entry.uploaded=true;
     metrics.facePrefetches=(metrics.facePrefetches||0)+1;
    }catch{/* An optional upload must not invalidate a successful fit. */}
   }
  };
  // A worker dispatch only copies the current fit. A 180 ms idle
  // timeout per player used to outlast the entire close-up run-in on
  // slow phones. Keep the longer idle window for the CPU fallback.
  const delay=fitter&&!fitDisabled?32:180;
  fitHandle=window.requestIdleCallback?window.requestIdleCallback(run,{timeout:delay}):setTimeout(run,24);
 }
 function pilotLook(profile,look){
  const fitted=applyAppearanceHair(profile,look);
  if(!look.id||/^(match-official|assistant-)/.test(look.id))return fitted;
  const germanCard=/^(?:PACK-)?GER[34]-/.test(String(profile?.id||look.id))||/\/ger[34]\//.test(profile?.portrait?.path||profile?.face?.path||"");
  const face=selectFace(germanCard?{...profile,hairStyle:fitted.cut,bald:fitted.bald}:profile,look);
  return {...fitted,faceId:face.id,cut:germanCard?fitted.cut:face.cut,bald:germanCard?fitted.bald:face.bald,skin:look.skin||face.skin};
 }
 function fitPilotHair(slot,look){
  fitHair(slot,look);
 }
 // The normal hair and kit stay resident. Only decode a head when it can
 // enter the close camera, and coalesce requests across repeated frames.
 // A replacement inherits the slot, never the departing player's
 // fitted mesh. Only the last user may release a shared face texture.
 function retireFace(slot){
  const id=slot.faceRequested?.faceId;
  const material=slot.faceMaterials?.[1];
  if(material&&resources.delete(material))material.dispose();
  slot.faceRequested=slot.faceOwner=slot.faceMaterials=slot.shownHead=null;
  for(let i=fitQueue.length-1;i>=0;i--)if(fitQueue[i].slot===slot)fitQueue.splice(i,1);
  slot.requestAt=null;
  if(slot.faceGeometry){
   if(slot.skin.geometry===slot.faceGeometry)slot.skin.geometry=slot.shapes.low;
   slot.skin.material=slot.standardMaterial;
   resources.delete(slot.faceGeometry);slot.faceGeometry.dispose();slot.faceGeometry=null;
  }
  if(!id||players.some(p=>p.faceRequested?.faceId===id))return;
  const task=library.get(id);
  library.delete(id);
  task?.then(entry=>{
   if(!entry||disposed)return;
   if(resources.delete(entry.map))entry.map.dispose();
  });
 }
 function requestFace(slot,look,preloadOnly=false){
  if(!look.faceId||slot.faceRequested===look)return;
  if(slot.faceRequested)retireFace(slot);
  // A speculative start must not consume the visible fallback timeout.
  slot.faceRequested=look;slot.requestAt=preloadOnly?null:performance.now();
  const id=look.faceId;
  let task=library.get(id);
  if(!task)library.set(id,task=queueFace(id).then(result=>{
   if(!result)return;
   if(disposed){result.image.close?.();return;}
   const {image,data}=result;
   // Geometry fitting only uses the vertex arrays after decode.
   data.image=null;
   const map=collect(new T.Texture(image));
   releaseStaticSource(map,metrics);
   map.flipY=false;map.colorSpace=T.SRGBColorSpace;
   map.anisotropy=compact?1:Math.min(4,renderer.capabilities.getMaxAnisotropy());
   map.needsUpdate=true;
   return {map,data};
  }).catch(e=>{
   // An old request must not evict a substitute's same-ID replacement.
   if(library.get(id)===task)library.delete(id);
   if(!disposed)console.warn('Face asset fallback',id,e);
  }));
  task.then(entry=>{
   if(!disposed&&entry&&slot.look===look&&slot.faceRequested===look){fitQueue.push({slot,look,entry});scheduleFit();}
  });
 }
 function useFace(slot,scoring){
  // Sequence the first uploads instead of swapping four high meshes
  // and maps together at the cut. Reuse fitted heads on subsequent frames.
  if(!slot.faceRequested&&faceStarts<=0&&!scoring)return null;
  if(!slot.faceRequested)faceStarts--;
  requestFace(slot,slot.look);
  if(slot.faceRequested)slot.requestAt??=performance.now();
  if(!slot.faceGeometry||slot.faceOwner!==slot.look)return null;
  // A decoded identity can become ready together with several others
  // after a long frame. Sequence the first GL uploads as well as decodes.
  if(slot.shownHead!==slot.faceGeometry){
   if(!scoring&&faceUploads<=0)return null;
   faceUploads--;slot.shownHead=slot.faceGeometry;
   nextHeadUpload=performance.now()+150;
  }
  slot.skin.material=slot.faceMaterials;
  if(scoring&&host.dataset.facePlayer!==String(slot.look.id)){
   host.dataset.faceType=slot.look.faceId;
   host.dataset.facePlayer=slot.look.id;
   host.dataset.faceCollar=String(slot.faceGeometry.userData.approvedHead.collarPoints);
  }
  return slot.faceGeometry;
 }

 // A parry leaves the free arm out for balance. On a catch the second
 // glove closes around the ball and the leading arm comes in to the chest.
 const handStart=V(),handEnd=V(),aimDelta=new T.Quaternion(),identity=new T.Quaternion();
 const up=V(0,1,0),signalAim=V(),parentRotation=new T.Quaternion();
 function aimArm(glove,target,weight){
  if(weight<=0)return;
  const arm=glove.parent.parent.parent;
  arm.parent.worldToLocal(glove.getWorldPosition(handStart)).sub(arm.position).normalize();
  arm.parent.worldToLocal(handEnd.copy(target)).sub(arm.position).normalize();
  aimDelta.setFromUnitVectors(handStart,handEnd).slerp(identity,1-weight);
  arm.quaternion.premultiply(aimDelta);
 }
 function catchBall(slot,pose){
  const side=pose.kind-2,lead=slot.gloves[side],other=slot.gloves[1-side],t=pose.seconds;
  const gather=smooth(.02,.47,t)*(1-smooth(1.01,1.38,t));
  const close=smooth(-.28,.1,t)*(1-smooth(.88,1.32,t));
  if(close>0){
   slot.chest.getWorldPosition(ray);
   ray.add(handEnd.set(0,.08,.51).multiplyScalar(slot.avatar.scale.x).applyQuaternion(slot.root.quaternion));
   const opening=smooth(-.23,-.01,t)*(1-smooth(.01,.24,t));
   const {x,y,z}=pose.point;
   ray.lerp(glovePoint.set(x,y,z),opening);
   aimArm(lead,ray,Math.max(gather,opening));
   lead.getWorldPosition(glovePoint);
   // Keep the ball outside the rib cage as the wrists cross during
   // the landing roll. This point is rebuilt on every sample.
   glovePoint.lerp(ray,.78*gather);
   aimArm(other,glovePoint,close);
   return;
  }
  lead.getWorldPosition(glovePoint);
 }
 function makeLabel(kind){
  const span=document.createElement('span');span.className='pitch-name '+kind;
  span.setAttribute('aria-hidden','true');span.style.visibility='hidden';
  span.append(document.createTextNode(''));host.append(span);return span;
 }
 // Give the browser opportunities to paint skip controls and process a
 // camera change or teardown between heavy stages, including on WebKit.
 let sliceStart=performance.now();
 const sliceExpired=()=>performance.now()-sliceStart>(guarded||mobile?8:12);
 const yieldTask=async()=>{
  if(sliceExpired()){
   await loadingFrame();
   sliceStart=performance.now();
  }else await (globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0)));
 };
 const stopped=()=>disposed||failed||!host.isConnected||cancelled();
 let volleyId=null,volleyAt=-Infinity;
 const reduceMotion=globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
 const ownerName=makeLabel('ball-owner'),hoverName=makeLabel('hover-player');
 function label(el,p,top=2.28){
  if(!p){if(el.firstChild.data)el.firstChild.data='';if(el.style.visibility!=='hidden')el.style.visibility='hidden';return;}
  ray.set(p.worldX,top,p.worldZ).project(camera);
  const x=(ray.x+1)*width*.5,y=(1-ray.y)*height*.5;
  if(x<8||x>width-8||y<19||y>height-2||Math.abs(ray.z)>1){if(el.style.visibility!=='hidden')el.style.visibility='hidden';return;}
  const text=p.name||String(p.number);
  if(el.firstChild.data!==text)el.firstChild.data=text;
  el.style.transform='translate('+Math.round(clamp(x,55,width-55))+'px,'+Math.round(y-4)+'px) translate(-50%,-100%)';
  if(el.style.visibility)el.style.visibility='';
 }
 function makeTexture(canvas,original){
  const tex=new T.CanvasTexture(canvas);tex.flipY=original.flipY;tex.colorSpace=original.colorSpace;tex.wrapS=original.wrapS;tex.wrapT=original.wrapT;tex.magFilter=original.magFilter;tex.minFilter=original.minFilter;tex.anisotropy=compact?1:Math.min(4,renderer.capabilities.getMaxAnisotropy());
  if(compact){tex.minFilter=T.LinearFilter;tex.generateMipmaps=false;}
  return tex;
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

 // Recolour the shirt, shorts and socks separately. The source atlas contains
 // front/back UV islands, with a navy shirt at about 49/255 luminance.
 function kitSource(source,small=compact){
  const im=source,c=document.createElement('canvas');c.width=small?256:512;c.height=Math.round(im.height*c.width/im.width);
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0,c.width,c.height);
  // Read the pristine atlas once. Share the mask across all five strips.
  const img=ctx.getImageData(0,0,c.width,c.height);
  const regions=prepareLook(ctx,img);
  c.width=0;
  return {regions,img};
 }
 function kitTexture({regions,img:base},hex,shortHex){
  const img={width:base.width,height:base.height,data:base.data.slice()};
  const kit=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  finishKit(img,hex,shortHex);
  return {hex,shortHex,pixels:img.data,regions,width:img.width,height:img.height,ink:(kit[0]*.3+kit[1]*.59+kit[2]*.11)>159?'#101c31':'#fcfaf1'};
 }
 // Paint into one reusable buffer. Canvas readback per player can stall
 // rendering until all earlier draws on the GPU have completed.
 const shirtBuffers=new Map(),kitSources=fieldKitSources(metrics);let shirtPixels;
 function shirt(slot,n){
  if(slot.number===n)return;slot.number=n;
  const {pixels,regions,ink,width,height}=slot.kit;
  // An identity change or substitution reuses the same texture and canvas.
  if(!slot.jersey.width)slot.jersey.width=width;
  const ctx=slot.jersey.getContext('2d',{willReadFrequently:true});
  shirtPixels=shirtBuffers.get(width);
  if(!shirtPixels){shirtPixels=ctx.createImageData(width,height);shirtBuffers.set(width,shirtPixels);}
  shirtPixels.data.set(pixels);
  applyLook(ctx,slot.look,shirtPixels,regions);
  kitSources.remember(slot.jersey,shirtPixels);
  const scale=width/512;
  ctx.fillStyle=ink;ctx.font='900 '+(55*scale)+'px Arial, sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(n),384*scale,133*scale,74*scale);
  slot.skin.material.map.needsUpdate=true;
 }
 function refreshSize(){
  if(disposed||!renderer)return;
  const w=host.clientWidth,h=host.clientHeight;
  if(!w||!h)return;
  const canvas=renderer.domElement;
  if(w!==width||h!==height){
   const prev=bounds;
   bounds=measure(w,h);
   // Preserve the learned fraction of the budget across an actual layout
   // change. A sidebar opening after a hitch must not install a low preset.
   const learned=prev?pixelRatio/prev.top:1;
   pixelRatio=auto?clamp(learned*bounds.top,bounds.floor,bounds.top):manualRatio(w,h,window.devicePixelRatio);
   pendingRatio=gpuFrames=samples.strained=samples.stable=0;
   heldWindow=true;
  }
  const resize=canvas.width!==Math.floor(w*pixelRatio)||canvas.height!==Math.floor(h*pixelRatio);
  if(!resize&&w===width&&h===height)return;
  // setPixelRatio() resizes the canvas internally. Set both dimensions
  // and resolution in one pass to avoid clearing the WebGL buffer twice.
  width=w;height=h;if(resize)renderer.setDrawingBufferSize(w,h,pixelRatio);
  camera.aspect=w/h;camera.updateProjectionMatrix();force=true;
  return true;
 }
 function resolution(r){
  const value=clamp(r,Math.min(pixelRatio,bounds.floor),bounds.top);
  if(value===pixelRatio)return;
  const start=performance.now();pixelRatio=value;refreshSize();
  peakResize=Math.max(peakResize,performance.now()-start);
 }
 function pick(e,ownOnly){
  if(!lastModel)return null;const r=renderer.domElement.getBoundingClientRect();
  let best=null,d=ownOnly?24:14;
  for(const p of lastModel.players){
   if(ownOnly&&(p.side==='home')!==lastOwnHome)continue;
   ray.set(p.worldX,1,p.worldZ).project(camera);if(Math.abs(ray.z)>1)continue;
   const dist=Math.hypot((ray.x*.5+.5)*r.width-(e.clientX-r.left),(.5-ray.y*.5)*r.height-(e.clientY-r.top));
   if(dist<d){d=dist;best=p;}
  }return best;
 }
 function click(e){const p=pick(e,true);if(p)onSelect?.(p.id);}
 function hover(e){const p=e.type==='pointerleave'?null:pick(e,false);hoverId=p?.id;label(hoverName,p?.id===lastPasser?.id?null:p);}
 let failed=false;
 function lost(e){
  e?.preventDefault();
  if(disposed||failed)return;
  failed=true;
  // A fence can fail just before webglcontextlost is dispatched.
  // Check before disposal, which also invalidates a healthy context.
  const contextLost=!!e||renderer?.getContext().isContextLost()===true;
  // An overdue fence on a live context only guards this pitch's retry.
  // Reserve the persistent small recovery buffer for an actual loss.
  if(contextLost){
   smallSurface=!graphicsFault&&rendered&&!host.closest?.(".fe-focus")?{w:width,h:height,ratio:pixelRatio}:null;
   graphicsFault=true;
  }
  onError?.(Object.assign(Error(contextLost?'WebGL 그래픽 연결이 종료되었습니다.':'GPU 프레임 완료를 확인하지 못했습니다.'),{code:'PITCH_GPU_LOST',contextLost}));
 }
 let medics;
 function dispose(){
  if(disposed)return;disposed=true;medics?.dispose();observer?.disconnect();cancelAnimationFrame(layoutFrame);cancelAnimationFrame(resizeFrame);ownerName.remove();hoverName.remove();
  stopFitter();faceAbort.abort();library.clear();fitQueue.length=0;
  for(const slot of players){
   slot.faceRequested=slot.faceOwner=slot.shownHead=slot.faceMaterials=slot.portraitMaterials=null;
  }
  if(scheduled){
   if(window.cancelIdleCallback)window.cancelIdleCallback(fitHandle);else clearTimeout(fitHandle);
  }
  pendingLooks.clear();
  lastInput=null;lastModel=null;
  for(const slot of players){
   if(slot.faceGeometry)slot.faceGeometry=null;
   slot.look=null;
  }
  supply?.dispose();supply=null;
  stands?.userData.disposeBenches?.();
  budget?.release();
  if(renderer){renderer.domElement.removeEventListener('click',click);renderer.domElement.removeEventListener('pointermove',hover);renderer.domElement.removeEventListener('pointerleave',hover);renderer.domElement.removeEventListener('webglcontextlost',lost);}
  for(const p of players){
   p.mixer.stopAllAction();p.mixer.uncacheRoot(p.avatar);
   p.skin.skeleton?.dispose?.();
   p.jersey.width=0;
   p.kit=null;
  }
  scene?.traverse(o=>{if(o.geometry&&!o.userData.careerAvatar)resources.add(o.geometry);const mats=Array.isArray(o.material)?o.material:[o.material];for(const m of mats)if(m){resources.add(m);if(m.map)resources.add(m.map);}});
  // All rendered avatar materials and LOD geometry belong to this mount.
  for(const r of resources){
   // Static maps release their own source even if warmup was cancelled.
   if(r?.isCanvasTexture&&r.image&&!r.onUpdate&&r.image.width)r.image.width=0;
   r?.dispose?.();
  }
  if(renderer){
   const surface=renderer.domElement;
   renderer.dispose();
   if(!renderer.getContext().isContextLost())renderer.forceContextLoss?.();
   surface.remove();
   surface.width=surface.height=1;
   renderer=null;
  }
  if(sharedPaint)for(const canvas of Object.values(sharedPaint))if(canvas.width)canvas.width=0;
  // Release references even if an outstanding image promise still has
  // a closure over this mount. Do not touch the shared source skeleton.
  players.length=currentById.length=0;resources.clear();
  scene?.clear();scene=camera=medics=observer=budget=null;
  shirtBuffers.clear();kitSources.dispose();
  liveRows.length=0;
  sharedPaint=stands=shadows=ball=shirtPixels=lastInput=lastModel=lastPasser=null;
 }
 try{
  pilotRefreshPaused=refreshPaused;
  // Finish the compact worker before allocating a new drawing buffer.
  // Otherwise kickoff overlaps its CPU canvases with the GL context and
  // the local fallback may paint the same grass a second time.
  if(compact){
   sharedPaint=await takeStadium(prepareStadium(colors,true),1800);
   if(stopped()){dispose();return null;}
  }
  const paintedCompact=compact;
  // Allocate the backing store before requesting WebGL. Resizing a live
  // context here can wait on every previously queued upload and paint.
  const surface=document.createElement('canvas');
  width=host.clientWidth||1;height=host.clientHeight||1;
  bounds=measure(width,height);
  pixelRatio=auto?bounds.start:manualRatio(width,height,window.devicePixelRatio);
  surface.width=Math.max(1,Math.floor(width*pixelRatio));
  surface.height=Math.max(1,Math.floor(height*pixelRatio));
  // Request a hardware context first. A denied request has allocated
  // no drawing buffer, so the same canvas can retry without MSAA.
  const attrs={alpha:false,antialias:!auto&&initial.antialias&&!compact,powerPreference:'high-performance'};
  let context=surface.getContext('webgl2',{...attrs,failIfMajorPerformanceCaveat:true});
  if(!context){
   compact=auto=true;
   context=surface.getContext('webgl2',{...attrs,antialias:false});
  }
  if(!context)throw Error('WebGL 2 unavailable');
  const info=context.getExtension('WEBGL_debug_renderer_info');
  const software=fallbackGPU=info&&/swiftshader|llvmpipe|software rasterizer|softpipe/i.test(context.getParameter(info.UNMASKED_RENDERER_WEBGL));
  if(software){
   compact=auto=true;
   bounds=measure(width,height);
   pixelRatio=bounds.start;
   const w=Math.max(1,Math.floor(width*pixelRatio)),h=Math.max(1,Math.floor(height*pixelRatio));
   if(surface.width!==w)surface.width=w;
   if(surface.height!==h)surface.height=h;
   // Resizing a canvas after getContext does not reset the GL viewport.
   // Synchronize it before Three caches the initial rendering state.
   context.viewport(0,0,surface.width,surface.height);
  }
  // A virtual GPU can spend several seconds on one frame under CPU
  // contention. Keep at most one frame in flight during that interval.
  budget=frameBudget(context,software?2400:750,lost,!software&&!severe&&(!guarded||mobile),!!software,240);
  renderer=new T.WebGLRenderer({...attrs,canvas:surface,context});
  // A loss during stadium decoding must cancel the pending mount too.
  surface.addEventListener('webglcontextlost',lost);
  // Three checks both extensions on the first texture upload. Query while
  // the GL queue is empty, before uploads or material compilation can make
  // a synchronous capability check stall the loading animation.
  renderer.extensions.has('OES_texture_float_linear');
  renderer.extensions.has('EXT_texture_filter_anisotropic');
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.domElement.setAttribute('aria-label','실시간 3D 경기장');renderer.domElement.setAttribute('role','img');host.append(renderer.domElement);
  await yieldTask();
  if(stopped()){dispose();return null;}
  scene=new T.Scene();camera=new T.PerspectiveCamera(35,1,.3,400);updateCamera=matchCamera(camera);
  if(!paintedCompact)sharedPaint=await takeStadium(prepareStadium(colors,compact));
  if(stopped()){dispose();return null;}
  stands=buildGround(scene,renderer,colors,compact,sharedPaint);ball=makeFootball(scene);shadows=buildShadows(scene,host._fixtureWeather,stands.userData.poles);
  supply=pitchSupply(scene,ball);
  const turfFX=globalThis.ForzaWeather?.contacts?.(T,scene,host,compact);
  const dryGrass=stands.userData.turf.map.image;
  const weatherFrame=globalThis.ForzaWeather?.mount(T,scene,ball,host,compact);
  releaseStadiumSources(stands,dryGrass,metrics);
  // The CPU rasterizer already has the painted grass and the weather
  // shader. Skip the per-pixel blade normal and specular pass there.
  if(!software)resources.add(lightTurf(stands.userData.turf,host._fixtureWeather,compact));
  // The pitch and stands never move. Shadow projection updates each visible
  // avatar's complete rig after posing. Avoid a second traversal of all 25
  // rigs in WebGLRenderer.render(), including the ones outside the camera.
  scene.updateMatrixWorld(true);scene.matrixWorldAutoUpdate=false;
  camera.aspect=width/height;camera.updateProjectionMatrix();
  // ResizeObserver can fire on every frame of a panel transition. Keep
  // the old surface until the final dimensions and both fences settle.
  let resizeAfter=0;
  function commitLayout(now){
   layoutFrame=0;
   if(stopped()||host.hidden)return;
   if(now<resizeAfter||budget?.busy(performance.now(),true)){
    layoutFrame=requestAnimationFrame(commitLayout);return;
   }
   if(refreshSize())refreshPaused();
  }
  observer=new ResizeObserver(()=>{
   if(stopped()||host.hidden)return;
   resizeAfter=performance.now()+68;
   if(!layoutFrame)layoutFrame=requestAnimationFrame(commitLayout);
  });observer.observe(host);
  renderer.domElement.addEventListener('pointermove',hover);renderer.domElement.addEventListener('pointerleave',hover);
  renderer.domElement.addEventListener('click',click);
  await yieldTask();
  if(stopped()){dispose();return null;}
  // Sample our own club portraits ahead of fitting the skeletons.
  warmPortraits(opening?.players);
  prepareShoulders(sourceMesh);
  fitHeadUV(sourceMesh.geometry);
  const slimRig=twoJointRig(sourceMesh.geometry.attributes.skinWeight);
  const lods=buildLods(sourceMesh.geometry,meta,lodBytes);collect(lods.medium);collect(lods.low);
  // Unlit software kits use shared normals. Lit kits still rebuild their
  // normals on the original mesh after each appearance change.
  if(auto||software||guarded||mobile)groupLayout=huddleLayout(lods.medium);
  const field=software?{low:fieldLayout(lods.low),medium:fieldLayout(lods.medium)}:null;
  const clips=buildClips(refineGaits(gaitData),GAITS),actions=buildClips(actionData,['Kick_R','Trap','SaveLeft','SaveRight']);
  let leftKick,leftTrap;

  const cleaned=kitSource(atlas);
  // At most two jersey upgrades and four small face crops. Keep group
  // assignments fixed across occlusion, camera moves and shirt changes.
  const portraits=[],faces=[],heads=[];
  let fullSource;
  // Prepare the shared topology and four small CPU position/normal buffers
  // across loading tasks, not in the first crowded celebration frame. They
  // share indices, skin weights and UVs; GPU upload stays demand driven.
  const template=portraitMesh(T,sourceMesh.geometry);
  for(let i=0;i<4;i++){
   heads.push(i?template.fork():template);
   collect(heads[i].mesh);groupLayout?.(heads[i].mesh);
   await yieldTask();
   if(stopped()){dispose();return null;}
  }
  let portraitFits=0,portraitFitMax=0,portraitPaints=0,portraitPaintMax=0,portraitCacheHits=0,facePaintBudget=2,headWarmBudget=1;
  function portraitGeometry(slot,index=0){
   const head=heads[index];
   if(head.subject!==slot||head.revision!==slot.positions.version){
    const start=performance.now();
    head.fit(slot.positions,slot.shape);
    if(!software){smoothNeck(head.mesh);smoothKitSeams(head.mesh);}
    portraitFits++;
    portraitFitMax=Math.max(portraitFitMax,performance.now()-start);
    head.subject=slot;head.revision=slot.positions.version;
   }
   return head.mesh;
  }
  function prepareCloseTexture(slot,index){
   let entry=portraits[index];
   if(!entry){
    const jersey=document.createElement('canvas');
    fullSource??=kitSource(atlas,false);
    jersey.width=fullSource.img.width;jersey.height=fullSource.img.height;
    const map=collect(makeTexture(jersey,sourceMesh.material.map));
    entry=portraits[index]={jersey,skin:{material:{map}},number:null};
   }
   if(entry.look!==slot.look||entry.base!==slot.kit||entry.owner!==slot||entry.dirty){
    const base=slot.kit;
    entry.kit=base.width===fullSource.img.width?base:(base.full??=kitTexture(fullSource,base.hex,base.shortHex));
    entry.owner=slot;entry.base=base;entry.look=slot.look;entry.number=null;entry.dirty=false;
   }
   const repaint=entry.number!==slot.number;
   shirt(entry,slot.number);
   return {entry,repaint};
  }
  function closeTexture(slot,index,mood=0){
   const {entry,repaint}=prepareCloseTexture(slot,index);
   slot.skin.material.map=entry.skin.material.map;
   if(index===0)paintFace(slot,0,mood,entry.jersey,repaint);
  }
  function paintFace(slot,index,mood,jersey,repaint=false,attach=true){
   if(!portraitSource)return;
   if(slot.look?.headWrap)host.dataset.headWrapPortrait=slot.look.id;
   const entry=faces[index]??={};
   if(entry.owner!==slot||entry.look!==slot.look||entry.jersey!==jersey||entry.number!==slot.number){
    entry.owner=slot;entry.look=slot.look;entry.jersey=jersey;entry.number=slot.number;
    repaint=true;
   }
   if(!entry.detail){
    const c=document.createElement('canvas');c.width=crop.width;c.height=crop.height;
    const map=entry.detail=collect(makeTexture(c,sourceMesh.material.map));
    map.repeat.set(1312/c.width,1199/c.height);
    map.offset.set(-crop.left/c.width,0);
    map.wrapS=map.wrapT=T.ClampToEdgeWrapping;
    entry.face=collect(slot.skin.material.clone());
    entry.face.map=map;
    entry.ctx=c.getContext('2d',{willReadFrequently:true});
   }
   // Identity swaps always paint immediately; only stagger the tiny
   // expression steps. Avoid four synchronous atlas reads on a single
   // frame when the entire celebration group starts to smile.
   if(repaint||entry.mood!==mood&&facePaintBudget>0){
    if(!repaint)facePaintBudget--;
    const start=performance.now();
    // A face's neutral source is invariant until identity or jersey
    // changes. Reuse CPU pixels rather than forcing a GPU/canvas readback
    // on each quantised smile. Always begin with the neutral source.
    if(repaint||!entry.basePatch){
     entry.ctx.drawImage(kitSources.source(jersey),-crop.left,0,1312,1199);
     entry.basePatch=entry.ctx.getImageData(283-crop.left,8,88,156);
     entry.workPatch??=entry.ctx.createImageData(88,156);
     entry.expressionCache??=new Map();entry.expressionCache.clear();
    }
    if(paintExpression(entry.ctx,portraitSource,slot.look,mood,283-crop.left,entry.basePatch,entry.workPatch,entry.expressionCache))portraitCacheHits++;
    entry.detail.needsUpdate=true;
    entry.mood=mood;
    portraitPaints++;portraitPaintMax=Math.max(portraitPaintMax,performance.now()-start);
   }
   if(!attach)return;
   slot.portraitMaterials??=[slot.standardMaterial,entry.face];
   slot.portraitMaterials[1]=entry.face;
   slot.skin.material=slot.portraitMaterials;
  }
  const home=colors?.home||'#b52035',away=colors?.away||'#163469';
  const kits={};
  for(const [key,shirt,shorts] of [['home',home,'#f5f4ed'],['away',away,'#17243a'],['homeGK','#ffc640','#433826'],['awayGK','#35cc93','#17402c'],['referee','#d5ff05','#101722']]){
   await yieldTask();
   if(stopped()){dispose();return null;}
   kits[key]=kitTexture(cleaned,shirt,shorts);
  }
  const gloveGeometry=collect(new T.SphereGeometry(1,8,6)),gloveMaterial=collect(new T.MeshLambertMaterial({color:0xfcfcf4}));
  const refereeKit=kits.referee,flag=assistantFlag();
  // Pay the static UV-mask and ordinary home/away full-kit setup cost in
  // cancellable loading tasks, not when four faces first enter the camera.
  await yieldTask();
  if(stopped()){dispose();return null;}
  prepareFaceMath();
  await yieldTask();
  if(stopped()){dispose();return null;}
  fullSource=compact?kitSource(atlas,false):cleaned;
  if(compact)for(const key of ['home','away']){
   await yieldTask();if(stopped()){dispose();return null;}
   const base=kits[key];base.full=kitTexture(fullSource,base.hex,base.shortHex);
  }
  // Cloning a rig or fitting a jersey can consume a full frame on its own.
  // Keep the three-player cap but let expensive players end a batch early.
  for(let i=0;i<PLAYERS+3;i++){
   if(i%3===0||sliceExpired()){
    await yieldTask();
    if(stopped()){dispose();return null;}
   }
   const avatar=cloneSkeleton(gltf.scene),root=new PitchRig(),kit=i>=PLAYERS?refereeKit:i===0?kits.homeGK:i===11?kits.awayGK:i<11?kits.home:kits.away;
   const jersey=document.createElement('canvas');jersey.width=kit.width;jersey.height=kit.height;
   const tex=collect(makeTexture(jersey,sourceMesh.material.map));
   kitSources.attach(tex,portraitSource&&i<PLAYERS);
   const KitMaterial=software?T.MeshBasicMaterial:T.MeshLambertMaterial;
   const mat=collect(new KitMaterial({map:tex,vertexColors:!!sourceMesh.geometry.attributes.color}));
   if(slimRig)mat.onBeforeCompile=bindTwoJoints;
   let skin;avatar.traverse(o=>{
    if(!o.isSkinnedMesh)return;
    skin=o;o.userData.careerAvatar=true;o.material=mat;o.geometry=lods.low;o.frustumCulled=false;
    // We cull from the projected player position. Three still needs a
    // sort centre for opaque draws. Reuse the bind-space sphere to avoid
    // CPU skinning every vertex the first time each player enters view.
    o.boundingSphere=lods.high.boundingSphere.clone();
   });
   if(software||guarded||mobile)kitPalette(mat,skin.skeleton,renderer.capabilities.maxVertexUniforms,slimRig);
   const gloves=[];
   if(i===0||i===11)for(const name of ['hand.R','hand.L']){
    const glove=new T.Mesh(gloveGeometry,gloveMaterial);
    glove.scale.set(.085,.13,.068);glove.position.y=.074;
    avatar.getObjectByName(T.PropertyBinding.sanitizeNodeName(name)).add(glove);gloves.push(glove);
   }
   if(i>=PLAYERS){
    const prop=i===PLAYERS?new T.Mesh(new T.BoxGeometry(.145,.215,.025).translate(0,.105,0),new T.MeshBasicMaterial({color:0xffe500})):flag.clone();
    root.add(prop);root.userData.prop=prop;
   }
   root.add(avatar);root.visible=false;scene.add(root);applyConstants(avatar,gaitData.constants);
   const mixer=new T.AnimationMixer(avatar),gaits=GAITS.map(n=>{const a=mixer.clipAction(clips[n]);a.play();a.paused=true;a.setEffectiveWeight(n==='Idle'?1:0);return a;});
   const skills=Object.values(actions).map(c=>{const a=mixer.clipAction(c);a.play();a.paused=true;a.setEffectiveWeight(0);return a;});
   mixer.update(0);
   const arms=gloves.map(glove=>{
    const joint=glove.parent.parent.parent;
    return {joint,base:joint.quaternion.clone()};
   });
   // Unlit software kits have no light or environment map. They can
   // share the source normals instead of rebuilding 25 unused buffers.
   const positions=sourceMesh.geometry.attributes.position.clone(),normal=sourceMesh.geometry.attributes.normal;
   const normals=software?normal:normal.clone(),shapes={};
   for(const name of ['high','medium','low']){
    if(field?.[name]){shapes[name]=collect(field[name].create(positions));continue;}
    const source=lods[name],g=collect(new T.BufferGeometry());
    for(const [key,attr] of Object.entries(source.attributes))g.setAttribute(key,key==='position'?positions:key==='normal'?normals:attr);
    g.setIndex(source.index);shapes[name]=g;
   }
   players.push(new PitchSlot({standardMaterial:mat,positions,shapes,root,avatar,gloves,arms,chest:gloves.length?avatar.getObjectByName("chest"):null,skin,kit,jersey,number:null,mixer,gaits,skills,id:null,phase:(i*.371)%1,heading:0,x:0,z:0,nextPose:0,weights:new Float32Array(4),action:null}));
  }
  // A driver can still block on the first program log or uniform lookup
  // inside compileAsync. Separate unique materials, allowing input and paint
  // between them. The identical player shaders only need one representative.
  const materials=new Set(),meshes=[];
  let avatarShader=false;
  scene.traverse(mesh=>{
   if(!mesh.isMesh||materials.has(mesh.material))return;
   if(mesh.isSkinnedMesh){
    if(avatarShader)return;
    avatarShader=true;
   }
   meshes.push(mesh);materials.add(mesh.material);
  });
  // Batch shader readiness polls, keeping texture uploads and cancellation
  // bounded even on drivers without parallel compilation.
  const batchSize=mobile||guarded?1:compact?2:3;
  for(let i=0;i<meshes.length;i+=batchSize){
   if(stopped()){dispose();return null;}
   const batch=meshes.slice(i,i+batchSize);
   await Promise.all(batch.map(mesh=>renderer.compileAsync(mesh,camera,scene)));
   if(stopped()){dispose();return null;}
   for(const mesh of batch)if(!mesh.isSkinnedMesh&&mesh.material.map)renderer.initTexture(mesh.material.map);
   await yieldTask();
  }
  if(stopped()){dispose();return null;}
  for(const player of opening?.players||[]){
   const slot=players[(player.side==='home'?0:11)+player.index];
   if(!slot)continue;
   fitPlayer(slot,player);
   shirt(slot,player.number??player.index+1);
   // Upload the small kits in the same batches as fitting. This avoids
   // a burst of first-use canvas uploads when the camera starts moving.
   renderer.initTexture(slot.skin.material.map);
   if(player.index%3===2||sliceExpired())await yieldTask();
   if(stopped())break;
  }
  if(stopped()){dispose();return null;}
  // The officials are outside opening.players. Fit their kits now too
  // so a camera pan to the touchline cannot trigger a first-time upload.
  {
   for(let i=PLAYERS;i<players.length;i++){
    if(sliceExpired())await yieldTask();
    if(stopped()){dispose();return null;}
    const slot=players[i];
    fitPlayer(slot,{id:i===PLAYERS?'match-official':'assistant-'+i});
    shirt(slot,'');
    renderer.initTexture(slot.skin.material.map);
   }
  }
  // Compile alone does not initialize skinning textures or vertex buffers.
  // Draw tiny, isolated batches on the existing context before kickoff.
  // Restore scene state before yielding, including on a cancelled mount.
  const warmRoots=scene.children.filter(o=>o.visible&&!o.isLight&&!o.isTarget);
  const batchWidth=guarded||software||mobile?3:6;
  if(typeof Worker!=='undefined'&&!stopped()&&!fitter&&!fitDisabled){
   try{startFitter(players[0].shapes.high);}catch{stopFitter();fitDisabled=true;}
  }
  // Approved heads are double-sided and use the skeleton texture even
  // when the ordinary shirt uses a uniform palette. Keep one program
  // reference alive so the first goal does not compile it in live play.
  const headProgram=collect(players[0].standardMaterial.clone());
  headProgram.side=T.DoubleSide;
  if(players[0].standardMaterial.onBeforeCompile===bindTwoJoints)headProgram.onBeforeCompile=bindTwoJoints;
  // The expression patch in paintFace uses a single-sided clone, not
  // the per-player palette or the double-sided approved head program.
  // Prime it on another player in the existing one-pixel batch.
  const expressionProgram=portraitSource?collect(players[1].standardMaterial.clone()):null;
  for(let start=0;start<players.length;start+=batchWidth){
   if(stopped()){dispose();return null;}
   const group=players.slice(start,start+batchWidth);
   try{
    for(const obj of warmRoots)obj.visible=false;
    // Prime both goal buffers inside the existing one-pixel warmup. A
    // midfield kickoff can otherwise defer their first upload until a shot.
    if(start===0)for(const mesh of stands.userData.goalMeshes)mesh.visible=true;
    renderer.setScissor(0,0,1,1);
    renderer.setScissorTest(true);
    for(const slot of group){
     slot.root.visible=true;
     slot.root.updateMatrixWorld(true);
     slot.skin.geometry=slot.shapes.low;
    }
    renderer.render(scene,camera);
    for(const slot of group)slot.skin.geometry=slot.shapes.medium;
    if(start===0)group[0].skin.material=headProgram;
    if(start===0&&expressionProgram)group[1].skin.material=expressionProgram;
    renderer.render(scene,camera);
   }finally{
    if(start===0)group[0].skin.material=group[0].standardMaterial;
    if(start===0&&expressionProgram)group[1].skin.material=group[1].standardMaterial;
    for(const slot of group){
     slot.root.visible=false;
     slot.skin.geometry=lods.low;
    }
    for(const obj of warmRoots)obj.visible=true;
    renderer.setScissorTest(false);
   }
   // These are uploads, not presented frames. Drain before the next
   // batch even on phones that allow two frames during live playback.
   if(budget&&(software||guarded||mobile)){
    budget.mark(performance.now());
    while(!stopped()&&budget.busy(performance.now(),true,true))await loadingFrame();
   }
   await yieldTask();
  }
  if(stopped()){dispose();return null;}
  // The first draw also initializes GL buffers. Don't combine it with
  // the last batch of shirt uploads on a low-CPU device.
  if(guarded||mobile||software){
   await loadingFrame();
   if(stopped()){dispose();return null;}
  }
  // Hidden players still have the engine's coordinates. Only visible skeletons
  // need animation matrices and a draw call.
 function fitPlayer(slot,p){
  if(slot.look?.id===p.id&&(!p.profile||slot.profileReady))return;
  pendingLooks.delete(slot);
  if(slot.faceRequested)retireFace(slot);
  slot.profileReady=!!p.profile;
  const profile=p.profile||p;
  const reshape=look=>{
   slot.shape=applyAppearancePreset(profile,buildFor(profile,look?.identity));
   sculpt(sourceMesh.geometry.attributes.position,slot.positions,slot.shape,look);
   if(field){
    field.low.refit(slot.shapes.low,slot.positions);
    field.medium.refit(slot.shapes.medium,slot.positions);
   }else{
    slot.shapes.high.computeVertexNormals();
    smoothNeck(slot.shapes.high);smoothKitSeams(slot.shapes.high);
   }
  };
  slot.look=pilotLook(profile,getPalette(profile,look=>{
   look=pilotLook(profile,look);
   if(disposed||slot.look?.id!==look.id)return;
   // A late card identity or hair profile can require a localized head refit.
   // Keep the same rig and body scale.
   // Several teammates may share a portrait sheet. Avoid rebuilding
   // their meshes and re-uploading every jersey on the same frame.
   pendingLooks.set(slot,()=>{
    if(!!slot.look.bald!==!!look.bald||slot.look.cut!==look.cut||slot.look.identity!==look.identity)reshape(look);
    if(slot.faceRequested)retireFace(slot);
    slot.look=look;slot.number=null;
    fitPilotHair(slot,look);
   });
   if(lastInput?.options.paused)refreshPaused();
  }));
  slot.number=null;
  reshape(slot.look);
  fitPilotHair(slot,slot.look);
 }
 function refreshPaused(){
  // Coalesce portrait loads and resize notifications into one paused draw.
   cancelAnimationFrame(resizeFrame);
   resizeFrame=requestAnimationFrame(()=>{if(!disposed&&!host.hidden&&lastInput?.options.paused)draw(lastInput.model,{...lastInput.options,now:performance.now(),forceFrame:true});});
 }
  const viewProjection=new T.Matrix4(),playerFrustum=new T.Frustum(),playerBounds=new T.Box3();
  const rigEye=new T.Vector3(),rigAim=new T.Vector3(),rigRotation=new T.Quaternion();
  const framePoint=new T.Vector3();
  let clearanceLift=0,extraDepth=0,slide=0;
  // Limit framing corrections independently of render cadence. Redrawing
  // the same paused frame must not take another step towards the target.
  function followOffset(old,target,rate,limit,dt,cut){
   if(cut)return target;
   const step=Math.min(.08,dt);
   return old+clamp((target-old)*(1-Math.exp(-rate*step)),-limit*step,limit*step);
  }
  // Estimate the height needed to see over foreground shoulders. A real
  // marking duel stays intact. Only the render camera moves, never the rig.
  function clearSight(frame,subject,dt,cut){
   const eye=camera.position,ball=frame.ball;
   let wanted=0;
   if(subject&&mode!=='wide'){
    const dx=eye.x-subject.worldX,dz=eye.z-subject.worldZ;
    const distance=Math.hypot(dx,dz);
    if(distance>.5&&distance<32){
     const proximity=1-smooth(2.7,4.1,Math.hypot(ball.worldX-subject.worldX,ball.worldZ-subject.worldZ));
     const nearBall=proximity>0;
     for(const p of frame.players){
      if(p===subject)continue;
      for(let i=0;i<=(nearBall?1:0);i++){
       const x=i?ball.worldX:subject.worldX,z=i?ball.worldZ:subject.worldZ;
       const y=i?ball.worldY:1.12;
       const vx=eye.x-x,vz=eye.z-z,px=p.worldX-x,pz=p.worldZ-z;
       const u=(px*vx+pz*vz)/Math.max(.01,vx*vx+vz*vz);
       if(u<=0||u>=1)continue;
       const gap=Math.hypot(px-u*vx,pz-u*vz);
       if(gap>.95)continue;
       const depth=u*distance;
       const top=(p.heightCm||180)*.0108+.18;
       const rise=(top-y)/u+y-eye.y;
       const weight=(1-smooth(.32,.95,gap))*smooth(.85,2.25,depth);
       wanted=Math.max(wanted,Math.min(3.8,rise)*weight*(i?proximity:1));
      }
     }
     wanted*=1-smooth(21,32,distance);
    }
   }
   clearanceLift=followOffset(clearanceLift,wanted,wanted>clearanceLift?12:4,11,dt,cut);
   if(mode==='wide'){clearanceLift=extraDepth=slide=0;return;}
   if(clearanceLift<.005)clearanceLift=0;
   const tight=subject&&Math.hypot(eye.x-subject.worldX,eye.z-subject.worldZ)<13;
   if(!clearanceLift&&!extraDepth&&!slide&&!tight)return;
   rigEye.copy(eye);rigRotation.copy(camera.quaternion);
   camera.getWorldDirection(rigAim).multiplyScalar(Math.max(2,Math.hypot(
    eye.x-(subject?.worldX??ball.worldX),eye.y-1,eye.z-(subject?.worldZ??ball.worldZ)))).add(eye);
   if(clearanceLift){
    eye.y+=clearanceLift;
    camera.lookAt(rigAim);camera.updateMatrixWorld();
   }
   // Back the lens away along the same axis on tight portrait shots.
   // Leave room for both the glove and the first bounce.
   let margin=0;
   if(tight&&Math.hypot(ball.worldX-subject.worldX,ball.worldZ-subject.worldZ)<4){
    const half=Math.tan(camera.fov*Math.PI/360);
    for(let i=0;i<2;i++){
     framePoint.set(i?subject.worldX:ball.worldX,i?1.25:ball.worldY,i?subject.worldZ:ball.worldZ).applyMatrix4(camera.matrixWorldInverse);
     margin=Math.max(margin,framePoint.z+Math.max((Math.abs(framePoint.x)+.22)/camera.aspect,Math.abs(framePoint.y)+.24)/(.88*half));
    }
   }
   // Leave a small border so the lens does not pulse on each short touch.
   margin=Math.min(5,margin);
   if(tight&&ball.carrierId===subject.id&&margin>0){
    margin=Math.min(5,margin+.28);
    if(Math.abs(margin-extraDepth)<.26)margin=extraDepth;
   }
   extraDepth=followOffset(extraDepth,margin,margin>extraDepth?13:3,15,dt,cut);
   let lateral=0;
   if(extraDepth<.005)extraDepth=0;
   if(extraDepth){
    camera.translateZ(extraDepth);camera.updateMatrixWorld();
    // Centre the pair if portrait framing still clips the lateral deflection.
    if(tight&&camera.aspect<1){
     framePoint.set(ball.worldX,ball.worldY,ball.worldZ).applyMatrix4(camera.matrixWorldInverse);
     const edge=Math.max(0,-framePoint.z*camera.aspect*Math.tan(camera.fov*Math.PI/360)*.84-.15);
     const shift=framePoint.x-clamp(framePoint.x,-edge,edge);
     lateral=clamp(shift,-1.2,1.2)*smooth(0,3,extraDepth);
    }
   }
   // Ignore tiny reversals as the dribbler switches feet in portrait.
   if(!cut&&lateral*slide>0&&Math.abs(lateral-slide)<.055)lateral=slide;
   slide=followOffset(slide,lateral,Math.abs(lateral)>Math.abs(slide)?14:6,5,dt,cut);
   if(Math.abs(slide)<.003)slide=0;
   if(slide){camera.translateX(slide);camera.updateMatrixWorld();}
  }
  // A torso target cannot predict a header or the lean over a curling
  // finish. Fit the animated head after the pose, before labels and draw.
  const portraitEye=V(),headPoint=V();
  let portraitAdjusted=false,panX=0,panY=0,portraitId=null;
  // Only exclude near-lens bodies crossing the animated face. Frustum
  // visibility is recomputed every frame. Use a wider exit threshold.
  const sight=V(),blockPoint=V();
  function uncoverFace(id){
   if(mode==='wide'||id==null)return;
   const subject=players.find(s=>s.id===id&&s.root.visible);
   if(!subject||subject.root.position.distanceToSquared(camera.position)>100)return;
   const head=subject.viewHead??=subject.avatar.getObjectByName('head');
   if(!head)return;
   head.getWorldPosition(sight);sight.y+=.085;sight.sub(camera.position);
   const len=sight.length();
   if(len<.3)return;
   sight.divideScalar(len);
   for(const other of players){
    if(other===subject||!other.root.visible||other.root.position.distanceToSquared(camera.position)>(len+1)**2)continue;
    const margin=other.maskedFor===id?.09:0;
    other.maskedFor=null;
    for(const bone of [other.viewHead??=other.avatar.getObjectByName('head'),other.chest??=other.avatar.getObjectByName('chest')]){
     if(!bone)continue;
     bone.getWorldPosition(blockPoint);
     if(bone===other.viewHead)blockPoint.y+=.08;
     blockPoint.sub(camera.position);
     const d=blockPoint.dot(sight);
     if(d<=0||d>=len-.17)continue;
     const r=(bone===other.viewHead?.16:.29)+.135*d/len+margin;
     if(blockPoint.lengthSq()-d*d<r*r){
      other.maskedFor=id;other.root.visible=false;break;
     }
    }
   }
  }
  let headRoom=0;
  function frameHead(id,dt,cut){
   if(camera.aspect>=1||mode==='wide'||id==null){
    panX=panY=0;portraitId=null;return;
   }
   const slot=players.find(s=>s.id===id&&s.root.visible);
   if(!slot||slot.root.position.distanceToSquared(camera.position)>196){
    panX=panY=0;portraitId=null;return;
   }
   const head=slot.viewHead??=slot.avatar.getObjectByName('head');
   if(!head)return;
   head.getWorldPosition(headPoint).applyMatrix4(camera.matrixWorldInverse);
   if(headPoint.z>=-.35)return;
   const tangent=Math.tan(camera.fov*Math.PI/360);
   // Maintain enough width for both temples even when the lens is centered.
   const need=Math.max(0,.245*slot.avatar.scale.x/(tangent*camera.aspect)+headPoint.z);
   headRoom=Math.max(need,followOffset(headRoom,need,4,2,dt,cut||portraitId!==id));
   if(headRoom<.002)headRoom=0;
   const half=(headRoom-headPoint.z)*tangent;
   const scale=slot.avatar.scale.x;
   const x=headPoint.x,y=headPoint.y+.085*scale;
   const safeX=Math.max(0,half*camera.aspect*.88-.17*scale);
   const safeY=Math.max(0,half*.86-.21*scale);
   const reset=cut||portraitId!==id;
   portraitId=id;
   // Keep slack inside the safe rectangle, correcting an edge before
   // rendering this frame. Decay towards the original camera in clear space.
   panX=clamp(followOffset(panX,0,4,2,dt,reset),x-safeX,x+safeX);
   panY=clamp(followOffset(panY,0,4,2,dt,reset),y-safeY,y+safeY);
   if(Math.abs(panX)+Math.abs(panY)+headRoom<.001)return;
   portraitEye.copy(camera.position);portraitAdjusted=true;
   camera.translateZ(headRoom);camera.translateX(panX);camera.translateY(panY);camera.updateMatrixWorld();
  }
  let blockedAt=null,lastDisplay=-Infinity;
  const displayTime=now=>document.timeline?.currentTime??now;
  function waitingGPU(now){
   if(layoutFrame&&now>=resizeAfter)return true;
   // Once a frame has missed several refreshes, wait for all earlier
   // draws to complete even on hardware that normally pipelines two.
   const drain=blockedAt!==null&&now-blockedAt>=72||now<recoverUntil||!!pendingRatio||pendingLooks.size>0;
   if(!budget?.busy(now,drain)){
    if(blockedAt!==null){
     const waited=now-blockedAt;
     metrics.maxBlockedMs=Math.max(metrics.maxBlockedMs||0,Math.round(waited));
     if(waited>=20)waitedGPU=true;
     if(waited>72&&now>=recoverUntil)backOff(now);
    }
    blockedAt=null;
    return false;
   }
   blockedAt??=now;
   metrics.maxBlockedMs=Math.max(metrics.maxBlockedMs||0,Math.round(now-blockedAt));
   return true;
  }
  function draw(model,options={}){
   const {ownHome=true,clock=0,now=performance.now(),paused=false,forceFrame=false,save=null,celebration=null}=options;
   if(disposed||!model||document.hidden||host.hidden)return;
   // An idle callback may have requested another paused portrait while
   // the prior draw is still in flight. Never stack uploads or readbacks.
   if(forceFrame&&paused&&lastInput?.options.paused&&waitingGPU(now)){
    lastInput={model,options};refreshPaused();return;
   }
   const pk=model.penalty,staging=pk?.staging?pk.elapsed:null;
   const cheer=options.medical?1+options.medical.ms:celebration?.elapsedMs||0,sameClock=lastClock===clock&&lastCheer===cheer&&lastStaging===staging;
   // Referee decisions hold the exact play sample for readability. Give
   // the broadcast camera its own time without advancing ball or rig physics.
   const phase=options.decisionPhase||0;
   const cameraReduced=reduceMotion?.matches||document.documentElement.dataset.forzaReduceMotion==="true";
   const motion=mode==='broadcast'&&!cameraReduced;
   const lens=motion&&phase>0?1-.012*Math.sin(Math.PI*phase)**2:1;
   const lensChanged=camera.zoom!==lens;
   const stamp=displayTime(now);
   if(!force&&!forceFrame&&((paused||lastInput?.model===model)&&sameClock&&!lensChanged||!displayDue(stamp,lastDisplay)))return;
   const deadBall=pk||model.challenge?.penalty||model.restart?.kind==="freekick"||
    model.release?.restart==="freekick"||model.trail?.restart==="freekick";
   const groupShot=celebration&&huddleZoom(mode,cameraReduced);
   const closeView=!groupShot&&(deadBall||clock<=clearUntil);
   const protect=holdResolution(model,options,closeView)||!!lastInput?.options.ruling;
   if(protect){
    pendingRatio=0;
    heldWindow=true;
   }
   if(!force&&!forceFrame&&!paused&&waitingGPU(now))return;
   // When returning from a user pause the last draw belongs to the
   // previous interval. Keep full wall-clock gaps during active play.
   if(lastInput?.options.paused&&!paused)metricAt=0;
   const drawStarted=performance.now();
   const gapBefore=rendered?Math.max(0,drawStarted-lastSubmit):0;
   // A delayed callback may already have missed several frames before
   // entering draw. Don't compound it with a close-up buffer upgrade.
   if(auto&&rendered&&!paused&&!forceFrame&&!sameClock&&!lastInput?.options.paused&&
      drawStarted>=recoverUntil&&drawStarted-lastDraw>(compact||software?80:110))backOff(drawStarted);
   const recoveringGPU=auto&&drawStarted<recoverUntil;
   // Spend at most one live frame on a new face or jersey during recovery.
   if(pendingLooks.size){
    const deadline=performance.now()+2;
    for(const [slot,apply] of pendingLooks){
     pendingLooks.delete(slot);apply();
     if(recoveringGPU||compact||options.orderPending||performance.now()>=deadline)break;
    }
    if(paused&&pendingLooks.size)refreshPaused();
   }
   if(lensChanged){
    camera.zoom=lens;
    camera.updateProjectionMatrix();
   }
   const reviewBreak=options.ruling||lastInput?.options.ruling;
   if(deadBall)clearUntil=clock+.18;
   // The fence has drained here. Never resize on a cut, a shot, a forced
   // presentation or the first frame returning from a decision.
   if(!protect&&pendingRatio){
    const next=pendingRatio;pendingRatio=0;
    if(next<pixelRatio||!recoveringGPU)resolution(next);
   }
   lastInput={model,options};
   const chip=model.release?.chip?model.release:model.trail?.chip?model.trail:null;
   const reduce=(celebration||pk||chip||model.challenge?.penalty||model.official?.point)&&cameraReduced;
   stands?.userData.react(reduce?null:celebration);
   // Reactions mutate their own working copy. Never lend a reusable
   // setup buffer to open play, the kick itself, or a celebration.
   // A celebration mutates its own world copy. Keep those poses, medical
   // cutaways and penalty staging out of the ordinary playback roster.
   const rows=!celebration&&!options.medical&&!pk&&model.assistants&&model.eventProgress!=null?liveRows:null;
   const snap=worldFrame(model,staging!==null&&!celebration?stageCache:null,rows),scorer=celebration?goalRun(snap,celebration,reduce):null;
   stands?.userData.netFrame(celebration?.event,snap.netHit,cheer/1000,reduce);
   if(pk&&motion)snap.penalty=pk;
   // One marker mirrors the body feint. The cover defender keeps his line.
   const attacker=!scorer&&!model.restart&&snap.ball.carrierId&&snap.players.find(q=>q.id===snap.ball.carrierId);
   let marker=null,nearestGap=4.4;
   if(attacker?.duel&&attacker.duel.kind!=="shield"){
    // Keep the original match-up while a covering defender moves past.
    // Older replays without a marker still use the nearest opponent.
    const assigned=attacker.duel.markerId;
    for(const q of snap.players){
     if(q.side===attacker.side||q.position==="GK"||!q.row||assigned&&q.id!==assigned)continue;
     const dx=attacker.worldX-q.worldX,dz=attacker.worldZ-q.worldZ;
     const gap=Math.hypot(dx,dz);
     if(gap<nearestGap){marker=q;nearestGap=gap;}
    }
   }
   // Select one outfield runner per side on a live spill. The replay owns
   // the ball path and first touch; only anticipation and posture blend here.
   if(!scorer&&!model.restart&&!snap.ball.carrierId&&/쳐내기|펀칭|굴절|경합 · 세컨드볼/.test(model.phase)){
    const closest={};
    for(const runner of snap.players){
     if(runner.position==='GK'||runner.speed<.6)continue;
     const dx=snap.ball.worldX-runner.worldX,dz=snap.ball.worldZ-runner.worldZ;
     const gap=Math.hypot(dx,dz),closing=(dx*runner.vx*105+dz*runner.vy*68)/Math.max(.01,gap);
     if(gap>8||closing<-.35)continue;
     const cost=gap-.29*closing;
     if(!closest[runner.side]||cost<closest[runner.side].cost)closest[runner.side]={runner,gap,cost,dx,dz};
    }
    for(const {runner,gap,dx,dz} of Object.values(closest)){
     runner.spill=(1-smooth(3,8,gap))*smooth(.24,.9,gap);
     runner.spillYaw=Math.atan2(dx,dz);
    }
   }
   if(chip&&motion)snap.chip=chip;
   const direct=!scorer&&(model.release?.restart==="freekick"&&model.release.kind==="shot"?model.release:
    model.restart?.kind==="freekick"&&model.restart.direct?model.restart:null);
   // The release pose expires before a longer shot reaches the keeper.
   // Stay on the same axis until the flight actually ends.
   const angle=direct||(!scorer&&!model.restart&&model.trail?.restart==="freekick"&&model.trail.bend?model.trail:null);
   if(angle&&motion)snap.freeKick=angle;
   // Reuse the marker, runner and run-up poses. A delivery from the
   // half-space needs its own camera axis rather than the corner flag.
   const corner=!scorer&&(model.restart?.kind==="corner"||model.restart?.delivery?model.restart:
    model.trail?.restart==="corner"||model.trail?.restart==="freekick"&&model.trail.cross?model.trail:
    setDelivery(model.release)?model.release:null);
   if(corner&&motion){
    if(corner.delivery||corner.restart==="freekick")snap.delivery=corner;
    else snap.corner=corner;
   }
   const dt=lastWall===null||sameClock?0:clamp((now-lastWall)/1000,0,.25);
   const physicsDt=staging!==null?Math.max(0,staging-(lastStaging??0)):scorer?Math.max(0,(cheer-lastCheer)/1000):lastSampleTime===null?0:Math.max(0,(clock-lastSampleTime)*5);
   turfFX?.begin(physicsDt);
   const cut=lastSampleTime===null||clock<lastSampleTime||clock-lastSampleTime>1.5||model.minute===46&&lastMinute===45||lastCheer>0&&!scorer;
   lastStaging=staging;lastMinute=model.minute;lastCheer=cheer;
   lastWall=now;lastSampleTime=clock;lastClock=clock;lastOwnHome=ownHome;lastModel=snap;
   if(portraitAdjusted){camera.position.copy(portraitEye);camera.updateMatrixWorld();portraitAdjusted=false;}
   if(clearanceLift||extraDepth||slide){camera.position.copy(rigEye);camera.quaternion.copy(rigRotation);camera.updateMatrixWorld();}
   if(scorer&&mode!=='wide'){
    // Keep the chosen broadcast camera. A gentle post-goal pan follows the
    // scorer without a sudden zoom/camera cut at the instant of scoring.
    const focus=reduce?0:goalCameraFocus(cheer/1000,snap.netHit,celebration.durationMs);
    const x=snap.ball.worldX+(scorer.worldX-snap.ball.worldX)*focus;
    const z=snap.ball.worldZ+(scorer.worldZ-snap.ball.worldZ)*focus;
    const huddle=reduce?0:smooth(scorer.celebrationStyle==="jump"?1.49:1.04,2.32,scorer.poseTime??cheer/1000)*(scorer.celebrationStyle==="corner"?.68:1);
    updateCamera({huddle,penalty:snap.penalty,chip:snap.chip,ball:{worldX:x,worldY:snap.ball.worldY,worldZ:z}},mode,dt,cut,zoom,focus);
   }else if(!pk&&(model.challenge?.penalty||model.official?.point)&&motion){
    // Follow the contact while both bodies are still moving. Keep the
    // selected angle/zoom and ease back out in time for the run-up.
    const age=model.challenge?.age??1.3;
    const focus=smooth(-.07,.34,age)*(1-smooth(.82,1.26,age));
    // Leave room for the referee without a second close-up before the kick.
    const share=(model.official?.point||0)*(width<600?.45:.36);
    const view=share?{ball:{...snap.ball,
     worldX:snap.ball.worldX*(1-share)+(model.official.x-.5)*105*share,
     worldZ:snap.ball.worldZ*(1-share)+(model.official.y-.5)*68*share
    }}:snap;
    updateCamera(view,mode,dt,cut,zoom,focus*(width<600?.42:.35)*(1-share));
   }else updateCamera(snap,mode,dt,cut,zoom);
   const cameraScale=mode==='wide'?1.36:mode==='broadcast'?1.16:1.06;
   const focusId=save?.event?.keeperId??(model.release?.kind==='shot'?model.release.playerId:
    model.challenge?.kind==='tackle'&&Math.abs(model.challenge.age)<.18?model.challenge.id:snap.ball.carrierId);
   clearSight(snap,scorer||snap.players.find(p=>p.id===focusId),dt,cut);
   const projectedHeight=height*1.79/(2*Math.tan(camera.fov*Math.PI/360));
   const b=snap.ball;
   const ballDepth=-ray.set(b.worldX,0,b.worldZ).applyMatrix4(camera.matrixWorldInverse).z;
   const radius=ballRadius(mode,projectedHeight/(1.79*Math.max(1,ballDepth)));
   displayBall.set(b.worldX,visibleBallY(b.worldY,radius,model.turfBlend),b.worldZ);
   const supplyVisibility=supply.update(model,clock,displayBall,radius);
   displayBall.control=false;
   displayBall.touchWeight=displayBall.touchFoot=displayBall.touchPhase=displayBall.push=displayBall.outside=0;
   let onGlove=false;
   // Slot numbers are dense and fixed, including the three officials.
   // Clear empty slots too, so a dismissal cannot leave an old runner.
   currentById.fill(null);
   for(const p of snap.players)currentById[(p.side==='home'?0:11)+p.index]=p;
   viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
   playerFrustum.setFromProjectionMatrix(viewProjection);
   let portraitCount=0,portraitFaces=0,identityFaces=0,identityPlayers=0,contactHands=0,gazePlayers=0;
   facePaintBudget=software||severe||groupShot?1:2;headWarmBudget=1;
   const strained=auto&&(recoveringGPU||severe||slowWindows>=2);
   const modest=compact||strained||software||!!groupShot;
   faceStarts=faceUploads=modest?1:2;
   let promotedMate=false,goalFallbackBudget=1;
   // Start the scorer's own mesh before visiting any teammates. Avoid
   // generating a second temporary 512 px atlas while the fit is pending.
   if(scorer&&groupShot){
    const lead=players[(scorer.side==='home'?0:11)+scorer.index];
    if(lead?.look?.id===scorer.id&&lead.look.faceId){
     if(!lead.faceRequested){faceStarts--;requestFace(lead,lead.look);}
     if(!lead.shownHead&&lead.faceGeometry)faceUploads--;
    }
    // On a busy phone late frames may span the entire run-in. Issue at
    // most one queued decode per 110 ms before the first shoulder shot.
    // The actual mesh is still attached only by useFace at the same size.
    if(!paused&&!forceFrame&&faceStarts>0&&cheer<1500&&drawStarted>=nextHeadStart){
     const mate=nextHuddleFace(players,snap);
     if(mate){
      nextHeadStart=drawStarted+110;faceStarts--;
      requestFace(mate,mate.look,true);
      metrics.huddleStarts=(metrics.huddleStarts||0)+1;
     }
    }
   }
   // The kicker is already known when the referee awards the penalty.
   // Load only that identity during the walk, before the close camera.
   // Never inspect the outcome or attach a mesh before the normal LOD cut.
   if(staging!==null&&motion&&!scorer&&!paused&&!options.orderPending&&
      !recoveringGPU&&faceStarts>0&&pk.phase!=='approach'){
    const taker=snap.players.find(p=>p.id===pk.takerId);
    const lead=taker&&players[(taker.side==='home'?0:11)+taker.index];
    if(lead?.look?.faceId&&lead.look.id===pk.takerId&&!lead.faceRequested){
     faceStarts--;requestFace(lead,lead.look);
    }
   }
   // Pose work is bounded independently of display resolution. A delayed
   // callback must not queue more head uploads and distant rigs at once.
   const late=modest&&!paused&&!forceFrame&&rendered&&gapBefore>64;
   if(late){
    faceStarts=0;
    // A string of >64 ms frames previously starved even fully fitted
    // teammates. Only admit one ready map, and never over the scorer.
    if(!groupShot||!scorer||drawStarted<nextHeadUpload)faceUploads=0;
   }
   const reuse=(strained||software||guarded)&&!force&&!forceFrame&&!paused&&!cut&&
    !pk&&!options.medical&&!model.restart&&!model.shoulderSet&&!model.shoulderRecovery&&(!sameClock||!!scorer);
   const ref=model.official;
   if(ref)currentById[PLAYERS]={...ref,id:"match-official",number:"",worldX:(ref.x-.5)*105,worldZ:(ref.y-.5)*68,speed:Math.hypot(ref.vx*105,ref.vy*68)};
   for(const q of model.assistants||[]){
    const index=PLAYERS+(q.dir>0?1:2);
    let worldX=((q.trackX??q.x)-.5)*105,vx=q.speed??0;
    // Once the goal is given, the near assistant turns up the line.
    // Keep the route to the corner and the camera's view of the flag clear.
    if(scorer?.celebrationStyle==="corner"&&worldX*scorer.worldX>0&&Math.abs(worldX)>38&&!q.raised){
     const u=clamp((cheer/1000-.22)/3.6,0,1);
     const dx=Math.sign(worldX)*36-worldX;
     worldX+=dx*u*u*(3-2*u);
     vx=dx*6*u*(1-u)/3.6;
    }
    currentById[index]={...q,id:"assistant-"+index,number:"",vx:vx/105,vy:0,worldX,worldZ:(q.y-.5)*68,speed:Math.abs(vx)};
   }
   // A tackle or a fall takes precedence for both sides of a shoulder clash.
   let contact=!scorer&&!model.restart&&(model.contact||model.shoulderSet||model.shoulderRecovery);
   const separating=contact&&!!model.shoulderRecovery&&model.shoulderRecovery.time===contact.time;
   const tackle=model.challenge;
   if(contact&&tackle&&(tackle.id===contact.id||tackle.id===contact.otherId||tackle.victim===contact.id||tackle.victim===contact.otherId))contact=null;
   // Once apart only the recorded impulse may carry into the next step.
   let squeeze=0;
   if(contact){
    const a=snap.players.find(p=>p.id===contact.id),b=snap.players.find(p=>p.id===contact.otherId);
    if(a?.row&&b?.row&&a.side!==b.side&&contact.pressure!==0){
     squeeze=1-smooth(1.20,1.49,Math.hypot(a.worldX-b.worldX,a.worldZ-b.worldZ));
     if(!squeeze&&!separating)contact=null;
    }else contact=null;
   }
   const claim=model.ball.claim,impact=claim?.event.contact.impact;
   let active=0,visible=0,queued=false;
   // Separate the per-frame, per-slot and visible pose work. A single
   // monolithic draw exceeds V8's optimizing compiler bytecode budget.
   // Preserve slot order: ball contacts and shadows share frame state.
   for(let i=0;i<players.length;i++)stagePlayer(i);
   function stagePlayer(i){
    const slot=players[i],p=currentById[i];
    if(reuse&&p&&i<PLAYERS&&holdBackgroundPose(slot,p,model,now,rendered,i)){
     const dx=p.worldX-b.worldX,dz=p.worldZ-b.worldZ;
     if(dx*dx+dz*dz>196){
      // Preserve stride phase, heading and world coordinates. Keep the
      // last set of local bone rotations until this rig's next turn.
      const scale=cameraScale*slot.shape.scale;
      const yaw=slot.heading;
      advanceRun(slot,p.worldX-slot.x,p.worldZ-slot.z,physicsDt,scale,p.speed,slot.heading,false);
      slot.root.rotation.y+=slot.heading-yaw;
      slot.root.position.x+=p.worldX-slot.x;slot.root.position.z+=p.worldZ-slot.z;
      slot.x=p.worldX;slot.z=p.worldZ;
      slot.canHold=false;
      active++;visible++;if(slot.look?.identity)identityPlayers++;
      shadows.add(slot,scale,true);
      turfFX?.step(slot,p,scale,false);
      return;
     }
    }
    slot.canHold=false;
    // The instep correction is layered over the planted legs. Restore
    // it first so a paused redraw can't bake the turn into the gait.
    resetPassCall(slot);resetSidePass(slot);resetStrikePlant(slot);resetKeeperSkills(slot);resetCatch(slot);resetSkillShot(slot);resetFieldSkill(slot);resetStrike(slot);resetSkillDribble(slot);
    if(slot.trapPose){
     for(const [joint,q] of slot.trapPose)joint.quaternion.copy(q);
     slot.trapPose=null;
    }
    resetDribble(slot);
    resetFieldBalance(slot);
    if(slot.stancePose){
     for(const [joint,q] of slot.stancePose)joint.quaternion.copy(q);
     slot.stancePose=null;
    }
    if(slot.aerialRig?.active)resetAerial(slot);
    if(slot.pointing){
     for(const [bone,q] of slot.pointing)bone.quaternion.copy(q);
     slot.pointing=null;
    }
    if(slot.carryPose){
     for(const [joint,q] of slot.carryPose)joint.quaternion.copy(q);
     slot.carryPose=null;
    }
    if(slot.groundPose){
     for(const [joint,q] of slot.groundPose)joint.quaternion.copy(q);
     slot.groundPose=null;
    }
    resetRunPose(slot);
    resetContact(slot);
    if(slot.duelRig?.active)resetDuel(slot);
    resetThrow(slot);resetCelebration(slot);resetPenaltyPose(slot);
    if(!p){if(hasFieldBalance(slot))clearFieldBalance(slot);slot.root.visible=false;slot.id=null;return;}
    const official=i>=PLAYERS,assistant=i>PLAYERS,challenge=model.challenge;
    const preparing=pk?.staging&&pk.takerId===p.id;
    const signal=i===PLAYERS&&p.point>0;
    const card=i===PLAYERS&&!signal&&(p.card||!challenge?.penalty&&challenge?.age>.22&&challenge.card);
    const spotYaw=signal?Math.atan2((p.spotX-.5)*105-p.worldX,-p.worldZ):0;
    if(!official){
     active++;
     if(!queued&&slot.look?.id!==p.id){
      // Substitutes can enter together. Queue all unseen crops on the
      // worker before fitPlayer asks for any of the new palettes.
      warmPortraits(snap.players);queued=true;
     }
    }
    fitPlayer(slot,p);
    if(!official&&slot.look?.identity)identityPlayers++;
    const scale=cameraScale*slot.shape.scale;
    // Reject only distant outfield runners, with a wider margin than
    // the final pose bounds. Rebind the gait on re-entry.
    if(!official&&p.row&&!p.cheer&&!options.medical&&
       (scorer||!pk&&challenge?.id!==p.id&&challenge?.victim!==p.id&&contact?.id!==p.id&&contact?.otherId!==p.id)&&
       p.id!==b.carrierId&&p.id!==model.release?.playerId&&p.id!==model.trail?.receiver&&
       (scorer||Math.abs(p.worldX-b.worldX)+Math.abs(p.worldZ-b.worldZ)>16)){
     const pad=(scorer?3.7:3)*scale;
     playerBounds.min.set(p.worldX-pad,-.5,p.worldZ-pad);
     playerBounds.max.set(p.worldX+pad,4*scale,p.worldZ+pad);
     if(!playerFrustum.intersectsBox(playerBounds)){
      slot.root.visible=false;slot.id=null;slot.balanced=false;slot.nextPose=0;
      return;
     }
    }
    const dx=p.worldX-slot.x,dz=p.worldZ-slot.z,dist=Math.hypot(dx,dz);
    const fresh=slot.id!==p.id||cut||dist>Math.max(4,physicsDt*11);
    if(fresh){slot.lean=slot.bank=slot.open=0;slot.wasCarrier=false;}
    const vx=(p.vx||0)*105,vz=(p.vy||0)*68;
    const finishing=scorer===p&&model.release?.kind==="shot"&&!model.release.header&&model.release.age+cheer/1000<.43;
    const strikeCue=model.release?.playerId===p.id?(finishing?{...model.release,age:model.release.age+cheer/1000}:!scorer?model.release:null):null;
    const outlet=model.outlet?.id===p.id?model.outlet:null;
    const handPass=strikeCue?.keeperMethod==="throw"?strikeCue:null;
    // A second pass can already be visible in the 600 ms preview.
    // Don't replace the reception with a wind-up before the ball hits.
    const chestReturn=model.chest?.id===p.id&&model.chest.surface==="chest"&&strikeCue?.age<0;
    const release=handPass||chestReturn&&model.chest.age<.065?null:strikeCue;
    const miss=challenge?.kind==="missed-tackle"||challenge?.kind==="checked-reach";
    const defender=challenge&&challenge.id===p.id;
    const striking=defender&&challenge.violentConduct&&challenge.age<.62;
    const pulling=defender&&challenge.pull&&challenge.age<.51;
    const glide=defender&&!challenge.pull&&!challenge.standing&&(challenge.slide||challenge.slideWin||challenge.slideMiss);
    const tackleEnd=glide?(miss?.84:challenge.intercept?.66:.57):.55;
    const tackling=striking||pulling||defender&&!challenge.violentConduct&&!challenge.pull&&challenge.poke!==false&&
     (challenge.bodyBlock||challenge.stride==null||challenge.age<tackleEnd);
    // Slide through a missed interception only when the defender had
    // momentum. The runner stays upright and keeps possession.
    const chaseSlide=tackling&&glide&&miss&&challenge.age<tackleEnd&&!release&&p.id!==b.carrierId;
    const ballSlide=tackling&&glide&&challenge.kind==="tackle"&&!challenge.foul&&!challenge.bootBlock&&
     challenge.age<tackleEnd&&!model.restart;
    const sliding=tackling&&glide&&(challenge.slide||chaseSlide||ballSlide);
    // Only the tackler goes to ground when a runner evades a slide.
    // An old sliding challenge can survive into the next replay packet.
    // Once its victim has regained the ball and is running into a kick,
    // don't infer another fall from that lingering slide flag.
    const recovered=challenge?.spill&&!challenge.foul&&challenge.age>.58&&
     p.id===b.carrierId&&p.speed>1.45&&!p.knees;
    const falling=(challenge?.fall??(challenge?.slide&&!miss&&!challenge.intercept&&!recovered))&&challenge.victim===p.id&&
     !challenge.evade&&(!challenge.violentConduct||challenge.age>=.2)&&
     (challenge.kind!=="landing"||challenge.age>=0);
    const checkedVictim=challenge?.victim===p.id&&challenge.victimCheck>0&&!falling&&challenge.age>=0&&challenge.age<.46;
    const appeal=protestCue(model,p,challenge);
    const appealing=appeal&&!scorer&&!release&&!falling&&!sliding&&!checkedVictim&&!options.medical&&!official;
    const missed=tackling&&miss;
    // A ball under the defender's planted foot needs a trap, not a lunge.
    const reaching=striking||pulling||tackling&&challenge.bodyBlock&&challenge.age<1.065||
     tackling&&challenge.kind!=="handball"&&!sliding&&
     (challenge.poke||challenge.intercept||challenge.bootBlock||challenge.foul||challenge.reach==null||challenge.reach>.68&&challenge.closing>.55)&&
     (challenge.foul||(missed||challenge.kind==="tackle")&&challenge.age<.55);
    const throwing=release?.restart==="throw";
    let keeper=null;
    if(p.position==='GK'&&save?.event.keeperId===p.id&&!outlet&&!strikeCue?.keeperMethod){
     const diving=save.event.attempt||(save.event.restart==="penalty"&&save.event.type!=="save");
     if(diving&&(!scorer||celebration.event===save.event))
      keeper=attemptPose(save,p,scale,cheer/1000);
     else if(!scorer&&!diving)keeper=savePose(save,p,scale);
    }
    // Start the distribution backswing while both gloves still support
    // the ball. The claim only controls the arms during this overlap.
    const distributing=keeper&&!keeper.parry&&!keeper.attempt&&release?.kind==="pass"&&release.age<0;
    // A punch is not a headed release. Only the runner identified by
    // the physical contact shares its clock, never the ball correction.
    const collision=impact&&impact.rivalId===p.id&&!release&&!model.release?.aerial;
    const airCue=collision?{age:claim.seconds,height:claim.event.contact.height,hang:claim.event.contact.hang,impact}:model.release;
    const contest=collision?impact:model.release?.aerial;
    const rival=contest&&contest.rivalId===p.id;
    const leaping=(rival||release?.aerial||release?.header)&&!keeper&&!scorer&&!tackling&&!falling;
    const face=p.knees>.05?p.slideYaw:keeper?keeper.yaw:p.cheer&&p.speed<.45?(p.cheer===1&&scorer?Math.atan2(scorer.worldX-p.worldX,scorer.worldZ-p.worldZ):.58*(p.flank||0)*(p.join||0)):p.speed>.45?Math.atan2(vx,vz):Math.atan2(snap.ball.worldX-p.worldX,snap.ball.worldZ-p.worldZ);
    // Keep the passing stride under pressure. Shots and set pieces have
    // dedicated upper-body tracks which must take priority.
    const bracing=!p.cheer&&!leaping&&contact&&!official&&!keeper&&(contact.id===p.id||contact.otherId===p.id)&&
     !tackling&&!falling&&!options.medical&&model.recovery?.id!==p.id&&model.chest?.id!==p.id&&
     model.groundTouch?.id!==p.id&&(!release||contact.age<.4&&release.kind==="pass"&&!release.header&&!release.restart);
    const load=bracing&&contact.age>=0?(contact.id===p.id?contact.strength:contact.otherStrength)*
     squeeze*(contact.pressure??1)*(1-smooth(.12+.07*(contact.lock||0),.4,contact.age)):0;
    const priorYaw=slot.heading,beforeStride=slot.phase;
    const readyToGuard=attacker&&model.defense&&!bracing&&!release&&!leaping&&!official&&!keeper&&
     !model.trail&&!model.restart&&!model.secondBall&&!tackling&&!falling&&!appealing&&!options.medical&&
     model.recovery?.id!==p.id;
    const guard=guardStride(slot,p,attacker,readyToGuard?model.defense:null,vx,vz,sameClock?0:physicsDt,fresh);
    const jockey=guard?.weight||0,pursuit=guard?.drive||0;
    // A parry releases the feet as well as the gloves. Resetting the
    // gait on every scoop used to slide the keeper over the second step.
    const keeperChase=!scorer&&model.reboundKeeper?.id===p.id?model.reboundKeeper:null;
    const stepOut=keeperChase&&keeperChase.age>keeperChase.plant&&(!keeper||keeper.parry||keeper.seconds<0);
    advanceRun(slot,dx,dz,sameClock?0:physicsDt,scale,p.speed,face,fresh||!!keeper&&!keeper.claim&&!stepOut,load,p.id===b.carrierId&&!keeper&&!model.restart,guard,p.duel,
     !official&&p.row&&!keeper&&!model.restart&&!scorer&&!leaping&&!tackling&&!falling&&!release&&!options.medical);
    const tapping=p.id===b.carrierId&&!keeper&&!model.restart&&!release&&!tackling&&!falling&&
     (!p.duel||p.duel.kind==='burst'||p.duel.shoulder);
    const tap=tapping&&model.carryTap;
    const beat=tapping&&p.carryCue?.beat;
    if(!fresh&&!sameClock){
     if(beat)slot.phase=approachBeat(slot.phase,beforeStride,physicsDt,beat);
     else if(tapping&&p.carryCue?.next)slot.phase=gatherControl(slot.phase,beforeStride,physicsDt,p.carryCue.next);
     else if(tap)slot.phase=carryFootPhase(slot.phase,beforeStride,physicsDt,tap);
    }
    if(keeper?.claim){
     if(keeper.seconds>=-.27)slot.heading=keeper.yaw;
     slot.open=0;
    }
    // Sample once from locomotion so repeated frames don't accumulate kick yaw.
    // Open the body towards an approaching pass without reversing the run.
    const bx=b.worldX-p.worldX,bz=b.worldZ-p.worldZ,range=Math.hypot(bx,bz);
    const checking=!scorer&&!keeper&&model.trail?.receiver===p.id&&!release;
    const trap=model.chest?.id===p.id&&!scorer&&!keeper&&(!release||chestReturn)&&!bracing&&!tackling&&!falling&&!leaping?model.chest:null;
    const thighTrap=trap?.surface==="thigh";
    const chestLean=trap&&!thighTrap?smooth(-.29,-.042,trap.age)*(1-smooth(.09,trap.duration,trap.age)):0;
    const thighLift=thighTrap?smooth(-.2,-.02,trap.age)*(1-smooth(.02,.30,trap.age)):0;
    const receiving=checking&&model.incomingPace&&p.row&&!bracing&&!tackling&&!falling&&!leaping&&!official&&
     !model.restart&&!corner?readPass(p,snap.players,b,slot.heading,model.incomingPace,slot.open,fresh?null:slot.scanMarker,fresh?0:slot.watchYaw):null;
    slot.scanMarker=receiving?snap.players[receiving.index]?.id:null;
    slot.checkShoulder=receiving?.scan||0;
    const race=model.secondBall&&!official&&!keeper&&(!release||release.age<-.17)&&!bracing&&!tackling&&!falling&&!leaping&&
     !model.restart&&!scorer&&!options.medical&&model.recovery?.id!==p.id?secondBallStep(model.secondBall,p,slot.heading):null;
    const exitTurn=model.groundTouch?.id===p.id&&!race&&!trap&&!bracing&&!tackling&&!falling&&!leaping&&!official&&!keeper&&
     !model.restart&&!scorer&&!release&&!options.medical?turnTouch(model.groundTouch,slot.heading,slot.runSpeed):null;
    slot.firstTurn=exitTurn?.push||0;
    const turn=race?race.open:trap?clamp(angleDelta(slot.heading,trap.yaw),-1.35,1.35)*(1-smooth(.05,.4,trap.age)):receiving?receiving.open:exitTurn?exitTurn.open:checking?clamp(angleDelta(slot.heading,Math.atan2(bx,bz)),-1.15,1.15)*
     (1-smooth(3,11,range))*(1-.68*smooth(2,6,p.speed)):0;
    const easePose=fresh?1:1-Math.exp(-physicsDt*10);
    slot.open=fresh?turn:followPass(slot.open||0,turn,sameClock?0:physicsDt);
    const inWall=direct&&!official&&!keeper&&!tackling&&!falling&&freeKickFacing(slot,p.id,direct);
    const delivery=setDelivery(release);
    if(corner?.takerId===p.id&&Number.isFinite(corner.yaw)){
     slot.heading=corner.yaw;slot.open=0;
     if(!corner.run){slot.runSpeed=0;slot.action=null;}
    }
    if((release?.kind==="shot"&&!release.header||delivery)&&release.age>=-.12&&release.age<(release.placed?.22:.31))slot.heading=release.yaw;
    // Shuffle facing the pitch, opening into a sprint only on a fast break.
    const inward=p.dir>0?Math.PI:0;
    if(assistant){
     const desired=p.raised?inward:inward+angleDelta(inward,Math.sign(vx)*Math.PI/2)*smooth(.35,5.5,p.speed);
     slot.lineYaw=fresh?desired:slot.lineYaw+clamp(angleDelta(slot.lineYaw,desired),-physicsDt*6,physicsDt*6);
     const raised=p.raised?1:0;
     slot.lift=fresh?raised:slot.lift+clamp(raised-slot.lift,-physicsDt*3.6,physicsDt*4.5);
    }
    const passStep=release?.runPass&&!release.sidePass&&!trap&&!keeper&&!scorer&&!tackling&&!falling&&!leaping&&!model.restart?
     runningPass(release,slot.heading+slot.open):null;
    let poseHeading=assistant?slot.lineYaw:signal?slot.heading+angleDelta(slot.heading,spotYaw)*p.point:passStep?passStep.facing:release&&(!keeper||distributing)?strikeHeading(slot.heading+slot.open,release):slot.heading+slot.open;
    const pivot=tapping&&!beat&&!p.duel&&!bracing&&!leaping&&!trap&&!model.trail&&
     !options.medical&&!scorer&&carryTurn(p.carryCue?.pivot);
    if(pivot){
     const receipt=model.groundTouch?.id===p.id?model.groundTouch.age:1;
     // Give a sliding interceptor a moment to get the trailing leg
     // back under the hips before steering the torso into the cut.
     const upright=glide?smooth(.025,.17,challenge.age-tackleEnd):1;
     const guide=pivot.weight*smooth(.035,.26,receipt)*upright;
     poseHeading+=angleDelta(poseHeading,pivot.facing)*guide;
     // The receiver can still be facing the pass when the cut starts.
     // Limit the turn rate through that handoff, including on a pause.
     if(!fresh){
      const prior=slot.root.rotation.y,limit=9.4*physicsDt;
      poseHeading=prior+clamp(angleDelta(prior,poseHeading),-limit,limit);
     }
    }
    if(trap?.surface==="chest")poseHeading=chestHeading(poseHeading,trap,chestReturn?strikeCue:null);
    // Face the cross over the last strides. Do not accumulate the
    // wind-up rotation when a paused frame is redrawn.
    if(keeper?.claim&&keeper.seconds<-.27)
     poseHeading+=angleDelta(poseHeading,keeper.yaw)*smooth(-.55,-.27,keeper.seconds);
    // A marking defender opens his hips between the runner and the
    // delivery point. Let the feet follow the run as speed picks up.
    let lookAtBall=0,markShield=0;
    if(corner?.pairs&&p.row&&!release&&!leaping&&!bracing&&!tackling&&!falling){
     const pair=corner.pairs.find(pair=>pair.markerId===p.id||pair.runnerId===p.id);
     if(pair){
      const yaw=Math.atan2(bx,bz);
      const runner=p.id===pair.markerId&&snap.players.find(q=>q.id===pair.runnerId);
      const opponent=runner||snap.players.find(q=>q.id===pair.markerId);
      if(opponent){
       const dx=opponent.worldX-p.worldX,dz=opponent.worldZ-p.worldZ;
       const side=Math.sin(Math.atan2(dx,dz)-poseHeading);
       markShield=side*(1-smooth(.95,1.7,Math.hypot(dx,dz)))*(1-smooth(1,3.5,p.speed));
      }
      if(runner){
       const mark=Math.atan2(runner.worldX-p.worldX,runner.worldZ-p.worldZ);
       const open=mark+angleDelta(mark,yaw)*.44;
       poseHeading+=angleDelta(poseHeading,open)*(1-smooth(.5,3.2,p.speed));
      }
      lookAtBall=clamp(angleDelta(poseHeading,yaw),-1.05,1.05)*smooth(1.2,4,range);
     }
    }
    if(leaping&&release?.flying){
     poseHeading+=angleDelta(poseHeading,release.yaw)*smooth(-.37,-.11,release.age)*(1-smooth(.24,.87,release.age));
    }
    if(leaping&&rival){
     const t=airCue.age;
     poseHeading+=angleDelta(poseHeading,contest.yaw)*smooth(-.55,-.08,t)*(1-smooth(.10,.5,t));
    }
    // Shorten the last strides and widen the hands as the runner closes.
    // Blend back into the sampled dive instead of snapping upright.
    const guarding=p.position==="GK"&&p.worldX*p.dir< -35&&!scorer&&!model.restart&&!preparing&&!release&&
     !falling&&!tackling&&!leaping&&!bracing&&!keeper?.claim&&p.id!==b.carrierId&&
     (b.side!==p.side||keeper?.parry);
    // Set both feet as the taker accelerates. Directional commitment
    // still belongs to the recorded save or failed attempt.
    const screen=direct&&p.position==="GK"&&!scorer&&!keeper&&range<34&&
     p.dir*Math.sin(direct.wallYaw??direct.yaw)<0;
    const ready=screen?(direct.kind==="freekick"?
     .38*smooth(0,.75,direct.setupAge??1)+.42*smooth(1.1,1.56,direct.setupAge??1):
     (.78+.2*smooth(-.16,.04,direct.age))*(1-smooth(.10,.46,direct.age))):0;
    if(screen)poseHeading+=angleDelta(poseHeading,Math.atan2(bx,bz))*ready;
    const penaltySet=pk&&p.position==="GK"&&p.dir===-pk.dir&&!keeper&&!scorer;
    const poised=penaltySet?(pk.staging?.4+.34*smooth(0,.8,pk.phase==="signal"?pk.phaseT:0):
     .74+.2*smooth(.12,.82,pk.phaseT)):0;
    if(penaltySet)poseHeading=p.dir*Math.PI/2;
    // The split step is neutral on release. Load the pushing leg only
    // after the shot has been read, then let the save clip take over.
    const setting=guarding&&model.trail?.shot&&(!keeper||keeper.seconds<0);
    const anticipation=setting?.68*(1-smooth(12,26,range)):0;
    const resetStep=keeperChase?smooth(-.14,.21,keeperChase.age-keeperChase.plant)*(1-smooth(2.3,2.85,keeperChase.age))*
     (1-smooth(7,15,range))*(1-(keeper?.weight||0)):0;
    const loadSide=resetStep?clamp((bz+(b.vy||0)*68*.09)*p.dir/1.38,-1,1)*resetStep:0;
    const setFeet=Math.max(ready,poised,resetStep*(.82-.34*smooth(1.5,5,p.speed)),guarding?Math.max(anticipation,
     (1-smooth(5,16,range))*(1-.58*smooth(2,6,p.speed))*(1-smooth(1.9,3.1,b.worldY)))*(1-(keeper?.weight||0)):0);
    // A keeper retreating to the line shuffles while watching the ball.
    if(!scorer&&p.position==="GK"&&p.worldX*p.dir< -35&&p.id!==b.carrierId&&!release&&range<26&&range>.4){
     const facing=p.dir*Math.PI/2;
     const watch=facing+clamp(angleDelta(facing,Math.atan2(bx,bz+.07*(b.vy||0)*68*resetStep)),-1.08,1.08);
     const mix=(1-smooth(16,26,range))*(1-smooth(3.5,6.5,vx*p.dir));
     // Watch the loose ball as the keeper regains his feet.
     // Never change the calibrated wrist direction on the save itself.
     const free=keeper?(keeper.seconds<0&&!keeper.claim?1-keeper.weight:keeper.parry?smooth(.48,1.36,keeper.seconds):0):1;
     poseHeading+=angleDelta(poseHeading,watch)*mix*free;
    }
    const spill=keeperChase&&!keeper?.claim&&!keeper?.attempt&&!keeper?.smother&&!release&&!falling&&!tackling?
     reboundStance(poseHeading,keeperChase,p,b,keeper,scale):null;
    if(spill)poseHeading=spill.yaw;
    if(tackling||falling){
     let yaw=tackling?challenge.yaw:challenge.victimYaw;
     // A pass directly underfoot has no meaningful bearing. Keep the
     // current run heading and let the ankle open over the ball.
     if(tackling&&challenge.intercept&&challenge.reach<.2)yaw=poseHeading;
     else if(tackling&&challenge.sweep){
      // Keep the hips on the runner's incoming line. The leg closes
      // the remaining angle instead of swivelling the whole player.
      yaw+=clamp(angleDelta(yaw,challenge.approach),-.86,.86)*Math.abs(challenge.sweep)*.7;
     }
     const clean=(missed||challenge.kind==="tackle"||challenge.bodyBlock)&&!challenge.foul;
     if(Number.isFinite(yaw)){
      const delta=angleDelta(poseHeading,yaw);
      poseHeading+=striking?delta*smooth(0,.16,challenge.age)*(1-smooth(.31,.62,challenge.age)):
       falling&&challenge.violentConduct?delta*smooth(.20,.43,challenge.age)*(1-smooth(.96,1.32,challenge.age)):
       pulling?clamp(delta,-1,1)*smooth(0,.12,challenge.age)*(1-smooth(.25,.51,challenge.age)):
       clean?clamp(delta,-1.38,1.38)*smooth(-.14,.055,challenge.age)*(1-smooth(.16,.50,challenge.age)):
       delta*smooth(-.05,.2,challenge.age)*(1-smooth(.76,1.3,challenge.age));
     }
    }
    if(appealing&&model.official){
     const turn=Math.atan2((model.official.x-.5)*105-p.worldX,(model.official.y-.5)*68-p.worldZ);
     // Let the stride lead the turn. Only square up fully once braking.
     const limit=1.25-.91*smooth(.6,4.5,p.speed);
     poseHeading+=clamp(angleDelta(poseHeading,turn),-limit,limit)*smooth(.51,.78,appeal.age)*(1-smooth(.94,1.23,appeal.age));
    }
    if(preparing){
     poseHeading=slot.heading=pk.yaw;slot.open=0;
     if(pk.phase==="retreat")slot.phase=(beforeStride+1-Math.min(.45,(slot.phase-beforeStride+1)%1))%1;
    }
    // Bank into the turn and bring the next touch closer to the planted foot.
    // Derive angular speed from match time so replay speed has no effect.
    // A kick cue arrives 600ms before impact, while the last dribble
    // is still live. Fade it into the kick rather than dropping the stride.
    const groundLane=release?.kind==="pass"&&!release.cross&&!release.loft&&!release.keeperMethod&&
     (!release.passSkill||passStep||release.passSkill==="through")&&!(release.height>.035);
    const runIn=(release?.kind==="shot"||release?.sidePass||groundLane)&&!release.restart&&!release.header&&!release.volley&&
     !release.chip&&!leaping&&!tackling&&!falling&&p.id===b.carrierId;
    const gathering=runIn&&!release.direct&&!release.quick&&!p.receiving&&!bracing;
    if(gathering&&!p.duel&&!fresh&&!sameClock){
     const speed=release.runPass?.speed??release.sidePass?.speed??slot.runSpeed;
     const down=touchdown(release.kind==="pass",speed);
     slot.phase=gatherStride(beforeStride,slot.phase,physicsDt,release.age,leftFootRelease(release),down);
    }
    const carryWeight=runIn?1-smooth(-.47,-.19,release.age):release?0:1;
    const driving=p.id===b.carrierId&&carryWeight>0&&!keeper&&!scorer&&!model.restart&&!trap;
    const yawRate=!fresh&&!sameClock&&!keeper&&!model.restart&&!scorer&&physicsDt>0?angleDelta(priorYaw,slot.heading)/physicsDt:0;
    const bank=clamp(yawRate*.065,-.105,.105)*smooth(1.1,4.2,p.speed);
    slot.bank=fresh?0:(slot.bank||0)+(bank-(slot.bank||0))*easePose;
    // Sell the step with the shoulders, or brace over the protected foot.
    const duel=driving&&p.duel;
    // Blend the animated touches back in after a trap or shoulder challenge.
    // Reset on cuts and possession changes so a new player never inherits a lean.
    const cushion=driving&&(p.receiving||duel||bracing)?1:0;
    slot.cushion=fresh||!driving?cushion:(slot.cushion||0)+(cushion-(slot.cushion||0))*easePose;
    const feint=duel?.kind==="feint"&&!duel.fakeFoot;
    const drop=feint&&duel.shoulder;
    const circle=feint&&!drop&&duel.exit?smooth(0,.42,duel.age):0;
    const fake=feint?(duel.exit||0)*carryWeight*smooth(0,.135,duel.age)*(1-smooth(.135,.35,duel.age)):0;
    const arc=Math.sin(Math.PI*circle)*carryWeight;
    // On a step-over, the head checks the dummy lane before the outside
    // boot goes round the ball. The hips then open onto the real exit.
    const sell=feint&&!drop?fake*(1-smooth(.18,.32,duel.age)):0;
    const leave=feint&&!drop?duel.exit*carryWeight*smooth(.17,.34,duel.age)*(1-smooth(.34,.55,duel.age)):0;
    // Let the eyes lead the shoulder, then open the hips onto the exit.
    // Use the same normalised clock as the engine's touch, never wall time.
    const strideLoad=duel?carryPlant(duel,carryWeight):null;
    const loadDrop=strideLoad?.load||0,pushDrop=strideLoad?.push||0;
    const glance=drop?carryWeight*smooth(0,.086,duel.age)*(1-smooth(.106,.212,duel.age)):0;
    const shoulderStep=loadDrop+pushDrop+glance>.001;
    const burst=duel?.burstAge??-1;
    const runLoad=smooth(1.2,6.5,p.speed);
    const rush=smooth(.015,.24-.065*runLoad,burst)*(1-smooth(.26,.65,burst))*carryWeight;
    const shield=duel?.kind==="shield";
    const sway=duel?carryWeight*clamp(duel.lean*(feint?.44:shield?.32:.25),-.18,.18):0;
    let brace=-slot.bank-sway;
    if(!scorer&&!keeper&&!model.restart&&range<3&&b.worldY<2.5&&p.row){
     for(const q of snap.players){
      if(q.side===p.side||!q.row)continue;
      const sx=q.worldX-p.worldX,sz=q.worldZ-p.worldZ,gap=Math.hypot(sx,sz);
      if(gap>=1.95)continue;
      const lateral=sx*Math.cos(poseHeading)-sz*Math.sin(poseHeading);
      brace-=.095*clamp(lateral,-1,1)*(1-smooth(1.1,1.95,gap));
     }
    }
    // Once past the marker the run opens onto the exit. Do not
    // lean back into the dummy to shield against a defender behind us.
    if(drop){
     const clear=smooth(.24,.55,duel.age)*(1-smooth(.75,.98,duel.age));
     brace+=(.055*duel.exit-brace)*clear;
    }
    slot.lean=(slot.lean||0)+(clamp(brace,-.16,.16)-(slot.lean||0))*easePose;
    slot.id=p.id;slot.x=p.worldX;slot.z=p.worldZ;
    if(fresh||keeper||pk?.staging)slot.action=null;
    const prior=slot.wasCarrier,carrier=p.id===snap.ball.carrierId;
    if(fresh||!carrier)slot.lastLoft=null;
    if(carrier&&b.worldY>radius+.045)slot.lastLoft=clock;
    if(!keeper&&!fresh&&!sameClock&&prior&&!carrier&&model.trail)slot.action={kind:0,start:clock-.085};
    const gather=race?.first&&!model.secondBall.clear&&model.secondBall.age>=-.15?model.secondBall:model.groundTouch;
    const receipt=gather?.id===p.id?gather:null;
    const firstPush=tap?.receipt!=null&&(!receipt||receipt.time===tap.receipt)&&driving&&!race&&!duel&&!model.trail&&!p.knees&&!model.challenge&&
     !bracing&&!leaping&&!sliding&&!official&&!options.medical&&b.worldY<=radius+.015&&range<1.1;
    const transfer=firstPush?carryHandoff(receipt,tap):0;
    const handoff=receipt?receiveWeight(receipt,release)*(1-transfer):0;
    let yielding=null;
    const instepCue=handoff>0&&!bracing&&!tackling&&!official&&!keeper&&!model.restart&&!trap?gather:null;
    // Start the trap from replay time, even when a spill never changes
    // owner. A soft pass needs less boot lift than a driven one.
    if(instepCue){
     if(fresh||slot.trapStamp!==instepCue.time||slot.trapLeft==null){
      slot.trapStamp=instepCue.time;
      const dx=(instepCue.x-.5)*105-p.worldX,dz=(instepCue.y-.5)*68-p.worldZ;
      // Predict the impact side once. During a turn the torso can
      // still face away from the direction used by the simulation.
      const lateral=(dx+vx*instepCue.age)*Math.cos(poseHeading)-(dz+vz*instepCue.age)*Math.sin(poseHeading);
      slot.trapLeft=instepCue.ground&&!instepCue.spill&&Math.abs(lateral)>.21*scale?
       lateral>0:instepCue.foot?instepCue.foot==='L':lateral>0;
     }
     const elapsed=trapTime(instepCue.age);
     if(elapsed>=0)slot.action={kind:slot.trapLeft?LEFT_TRAP:1,start:clock-elapsed/5,weight:trapWeight(instepCue)*(1-transfer)};
    }
    else if(transfer===1){
     if(slot.action?.kind===1||slot.action?.kind===LEFT_TRAP)slot.action=null;
    }
    else if(!keeper&&!fresh&&!sameClock&&!prior&&carrier&&!trap&&!release?.direct)slot.action={kind:1,start:clock-.03};
    // For a side-foot finish shorten the backswing, keeping contact at
    // the measured 0.45 s frame and easing back into the running stride.
    const leftFoot=leftFootRelease(release);
    if(release&&(!keeper||distributing)&&!release.header&&!leaping){
     const quick=release.kind==="pass"&&release.quick&&!release.restart;
     const age=kickTime(release);
     if(age>=-.45&&age<.45){
      if(instepCue&&slot.action?.weight&&(slot.action.kind===1||slot.action.kind===LEFT_TRAP))yielding=slot.action;
      slot.action={kind:leftFoot?LEFT_CROSS:0,start:clock-(age+.45)/5,quick,weight:release.sidePass?.52:passStep?.weight};
     }
    }
    // Standing tackles use the contact rig, never a full shooting backswing.
    if(inWall||scorer&&!finishing||throwing||handPass||leaping||sliding||falling||reaching)slot.action=null;
    if(!carrier){slot.receivedAt=null;slot.trapDuration=0;}
    else if(instepCue){slot.receivedAt=clock-instepCue.age/5;slot.trapDuration=instepCue.duration??.25;}
    else if(fresh||!prior){slot.receivedAt=fresh?null:clock;slot.trapDuration=0;}
    slot.wasCarrier=carrier;
    // Test the full pose, including jumps, diving keepers and extended feet.
    const reach=(keeper||falling||sliding?2.35:1.04)*scale;
    playerBounds.min.set(p.worldX-reach,-.25,p.worldZ-reach);
    playerBounds.max.set(p.worldX+reach,scale*(keeper||leaping?3.45:2.22),p.worldZ+reach);
    slot.root.visible=playerFrustum.intersectsBox(playerBounds);
    slot.skin.material=slot.standardMaterial;
    if(!slot.root.visible)return;
    slot.standardMap??=slot.skin.material.map;
    slot.skin.material.map=slot.standardMap;
    if(slot.number===null)for(const entry of portraits)if(entry?.owner===slot)entry.dirty=true;
    shirt(slot,p.number??i%11+1);
    if(slot.avatar.scale.x!==scale)slot.avatar.scale.setScalar(scale);
    // Transfer weight to the standing leg before the strike,
    // then unwind the torso as the kicking leg completes the swing.
    const passKick=!keeper&&release?.kind==="pass"&&!release.restart&&!release.header&&!leaping&&!tackling&&!falling;
    const strike=(delivery||passKick||release?.kind==="shot"&&!release.header)&&!keeper?release:null;
    const groundPass=passKick&&!strike.sidePass&&!strike.volley&&groundLane;
    const age=strike?.age??0,placed=strike?.placed&&!strike.farDrive||passKick&&!release.cross;
    // Anchor the instep at age zero. The support knee loads before
    // contact and the opposite arm steadies the follow-through.
    const deadStrike=strike?.restart==="freekick"||strike?.restart==="penalty";
    const shotDrive=strike?.kind==="shot"&&(!strike.restart||deadStrike)&&!strike.volley&&!strike.chip&&
     !tackling&&!falling&&!leaping&&!inWall&&!preparing?(placed?.52:1):0;
    const loadLeg=shotDrive*smooth(-.39,-.17,age)*(1-smooth(-.17,-.015,age));
    const swingLeg=shotDrive*smooth(.012,.13,age)*(1-smooth(.13,.42,age));
    const braceArm=shotDrive*smooth(-.38,-.09,age)*(1-smooth(.035,.41,age));
    const plant=strike?smooth(placed?-.24:-.34,-.07,age)*(1-smooth(.03,placed?.26:.38,age)):0;
    // Both kick clips make contact at 0.45s. Mirror the lateral
    // support shift and torso rotation without reversing the ball flight.
    const kickSide=leftFoot?-1:1;
    const crossingBoot=passKick&&release.cross&&(leftFoot||release.foot==="R");
    const through=strike?smooth(-.06,.14,strike.age)*(1-smooth(.14,.43,strike.age)):0;
    // A lob is a short scoop, with the toes lifting under the ball and
    // the upper body opening back as the boot leaves the ground.
    const scoopBoot=strike?.chip||passKick&&release.through&&release.loft?
     (strike.chip?1:.68)*smooth(-.13,.025,age)*(1-smooth(.045,.27,age)):0;
    // Convert the world-space bend to the kicker's left/right side.
    const bendSide=strike?.curl&&!passKick?Math.sign(strike.curl)*(Math.sin(strike.yaw)>=0?1:-1):0;
    const wrap=bendSide*(deadStrike?1.24:1)*clamp(Math.abs(strike?.curl||0)/1.22,.5,1)*smooth(-.24,.025,age)*(1-smooth(.10,.42,age));
    const coil=strike?.volley?smooth(-.34,-.14,age)*(1-smooth(-.14,.015,age)):0;
    const highBoot=strike?.volley?clamp((strike.height-.12)*.94,.14,.96)*smooth(-.29,-.015,age)*(1-smooth(.08,.43,age)):0;
    // Track a lateral delivery with the chest before the boot sweeps
    // through it. Anchor the original contact instead of rotating the root.
    const volleyTurn=strike?.volley&&Number.isFinite(strike.incomingYaw)?
     clamp(angleDelta(strike.yaw,strike.incomingYaw),-1.35,1.35):0;
    const nod=release?.header?smooth(-.14,.06,release.age)*(1-smooth(.08,.33,release.age)):0;
    const freeRun=!keeper&&!scorer&&!inWall&&!preparing&&!leaping&&!tackling&&!falling&&!release&&!slot.action&&!model.restart;
    const chaseTouch=freeRun&&driving&&!bracing?(strideLoad?.chase||0):0;
    const fastCarry=freeRun&&driving&&!bracing&&!feint&&!shield?
     smooth(3.15,6.35,slot.runSpeed)*(1-slot.cutLoad)*(1-.66*chaseTouch):0;
    const shift=(freeRun||runIn&&driving)?slot.drive*smooth(.12,1,slot.runSpeed)*carryWeight:0;
    // Each Euler component assignment recomputes the avatar quaternion.
    // Finish the carry, marking and strike offsets before committing the pose.
    let torsoPitch=.089*shift+.048*fastCarry+Math.max(.095*rush,.128*chaseTouch)+.035*arc+(freeRun&&duel?Math.abs(sway)*.32:0)+.065*plant-.043*loadLeg+.068*swingLeg+(placed?.035:.09)*through-.19*highBoot-.06*coil+.08*nod-.14*scoopBoot;
    let torsoYaw=strike?kickSide*(placed?.09:.16)*(through-plant*.55)*(1-Math.max(highBoot,coil,Math.abs(wrap)))+
     .28*highBoot*through-.17*coil+.37*wrap*(through-.72*plant)+.075*wrap*smooth(.025,.16,age)*(1-smooth(.16,.38,age)):
      freeRun&&duel?clamp(slot.lean*(shield?1.45:1),-.22,.22):0;
    if(chaseTouch||fastCarry){
     const angle=(slot.phase+.055)*Math.PI*2;
     const swing=Math.sin(angle);
     torsoYaw+=(.074*chaseTouch+.032*fastCarry)*swing;
     // The carrying shoulder dips on each support step, then rises as
     // the trailing foot releases. Use travelled phase, never wall time.
     torsoPitch+=(.018*chaseTouch+.011*fastCarry)*Math.sin(2*angle);
    }
    const tracking=freeRun&&!bracing&&!carrier&&!official&&p.position!=="GK";
    // Read the shoulders first, then open the hips towards the real exit.
    // Ease out on a change of marker without moving either player's feet.
    const read=tracking&&p===marker&&model.recovery?.id!==p.id?(1-smooth(1.55,4.4,nearestGap)):0;
    // A defender plants earlier against a sprint, then turns after the touch.
    const closingStep=read?smooth(1.8,6.4,attacker.speed):0;
    const lag=sameClock?0:1-Math.exp(-physicsDt*(8+3*closingStep));
    const lead=.12*closingStep*smooth(.7,2.1,nearestGap);
    // Follow the decoy shoulder with the gaze before the ball exits.
    // Only the simulation can commit the defender to a recovery step.
    const cue=read&&attacker.duel?.kind==="feint"?attacker.duel:null;
    const decoy=cue?-.65*cue.exit*attacker.dir*smooth(0,.14,cue.age)*(1-smooth(.17,.37,cue.age)):0;
    const markFace=read?Math.atan2(attacker.worldX-p.worldX+lead*105*(attacker.vx||0),
     attacker.worldZ-p.worldZ+decoy+lead*68*(attacker.vy||0)):poseHeading;
    const response=read*clamp(angleDelta(poseHeading,markFace),-.88,.88);
    slot.markYaw=fresh||!tracking?0:(slot.markYaw||0)+(response-(slot.markYaw||0))*lag;
    slot.markSet=fresh||!tracking?0:(slot.markSet||0)+(read-(slot.markSet||0))*lag;
    torsoYaw+=.38*slot.markYaw;
    torsoPitch+=.077*slot.markSet*(1-jockey)+.065*jockey+
     .085*pursuit*clamp(.36+slot.drive,0,1);
    const chase=tracking?(p.spill||0):0;
    const blendSpill=1-Math.exp(-physicsDt*14);
    slot.spill=fresh||!tracking?0:(slot.spill||0)+(chase-(slot.spill||0))*blendSpill;
    if(slot.spill>.001){
     if(slot.spill>.32&&!host.dataset.spillChase)host.dataset.spillChase="1";
     const aim=clamp(angleDelta(poseHeading,p.spillYaw??poseHeading),-.82,.82);
     torsoYaw+=.29*aim*slot.spill;
     torsoPitch+=.064*slot.spill;
    }
    if(volleyTurn){
     torsoYaw+=volleyTurn*(.18*coil-.13*through);
    }
    const regain=missed?Math.sin(clamp(challenge.age/.54,0,1)*Math.PI*2)*.10:0;
    // Stay over the far foot, clear the converging leg, then plant
    // again. An immediate strike takes priority over the evasive step.
    const evade=challenge?.victim===p.id&&!keeper&&!scorer&&!model.restart&&
     !leaping&&!bracing&&!p.knees&&!falling&&!options.medical&&(p.id===b.carrierId||strike)?
     escapeStep(challenge,strike?1-smooth(-.21,-.04,age):1,p.dir):null;
    let torsoRoll=keeper?.roll??(slot.lean-.081*slot.markYaw-kickSide*(.085*plant+.042*loadLeg)+.09*arc*(duel?.exit||0)+(drop?-.085:.125-.028*runLoad)*fake-(drop?0:.05+.034*runLoad)*rush*(duel?.exit||0)+kickSide*(.052*swingLeg-.22*highBoot)+regain+.115*wrap);
    if(evade){
     torsoRoll-=evade.lean;
     torsoYaw+=evade.turn;
    }
    slot.avatar.rotation.set(torsoPitch,torsoYaw,torsoRoll);
    slot.root.position.set(p.worldX+(keeper?.offsetX||0),.004+(keeper?.lift||0),p.worldZ+(keeper?.offsetZ||0));
    // Approach the standing leg on a moving tangent. Pulling the body
    // straight to the impact location over the last few samples causes
    // a lunge and a pause even when the boot itself is pinned.
    const runningKick=(shotDrive||groundPass)&&!strike.direct&&!strike.quick&&!strike.restart&&
     !strike.chip&&!passStep?smooth(.9,2.6,p.speed):0;
    if(strike&&!strike.sidePass&&!passStep&&(plant>0||runningKick&&age>-.47&&age<.29)&&Number.isFinite(strike.x+strike.y)){
     const sx=Math.sin(strike.yaw),sz=Math.cos(strike.yaw);
     const heel=passKick&&strike.passSkill==="heel",lateral=heel?-.07:.12;
     const reach=heel?-.25:crossingBoot?.526+.045+radius/scale:.56;
     const dx=(strike.x-.5)*105-p.worldX-(reach*sx-lateral*sz*kickSide)*scale;
     const dz=(strike.y-.5)*68-p.worldZ-(reach*sz+lateral*sx*kickSide)*scale;
     // Release the support foot promptly after impact. Holding the
     // root at the old contact while the runner advances creates a hitch.
     const unlock=smooth(.01,placed?.13:.19,age);
     const lock=plant*(1-unlock)*Math.min(1,(heel?.32:passKick&&!crossingBoot?.135:.38)/Math.max(.001,Math.hypot(dx,dz)));
     const set=smooth(-.47,-.105,age)*(1-smooth(.01,.29,age))*runningKick;
     const along=.21*p.speed*age+.012*scale;
     const leadX=dx+vx*age*.46+sx*along,leadZ=dz+vz*age*.46+sz*along;
     const gain=set/Math.hypot(1,leadX/(.56*scale),leadZ/(.56*scale));
     slot.root.position.x+=dx*lock*(1-runningKick)+leadX*gain;
     slot.root.position.z+=dz*lock*(1-runningKick)+leadZ*gain;
    }
    if(outlet||handPass){
     const aim=outlet?.yaw??handPass.yaw;
     poseHeading+=angleDelta(poseHeading,aim)*(outlet?.ready??(1-smooth(.16,.52,handPass.age)));
    }
    slot.root.rotation.y=poseHeading;
    if(!official)turfFX?.pose(slot,p,physicsDt,yawRate,freeRun&&!carrier&&!duel&&!options.medical,fresh);
    const depth=slot.root.position.distanceTo(camera.position);
    // Choose the mesh by its on-screen size, including the current zoom.
    // Hardware close-ups keep the same face, kit and hair thresholds
    // even when the backing store has eased down a few percent.
    const pixels=projectedHeight*scale*(software||graphicsFault||document.wasDiscarded?Math.min(1,pixelRatio):1)/depth;
    // The reduced-motion, wide and behind-goal views hold their lens.
    // Don't decode and fit multiple heads for distant players there.
    const portraitView=groupShot||pixels>=(slot.fullKit?82:94);
    // Reserve the close camera for the scorer first. A teammate on
    // the far side of the pitch still uses the regular distance LOD.
    const companion=scorer&&portraitView&&p.cheer===1;
    const toScorer=companion?Math.hypot(p.worldX-scorer.worldX,p.worldZ-scorer.worldZ):Infinity;
    const groupMember=companion&&closeMate(pixels,toScorer<6,modest,slot.wasCloseMate);
    slot.wasCloseMate=!!groupMember;
    let mate=scorer&&groupMember&&mode!=='wide'&&cheer>=450+90*p.cheerSlot&&toScorer<5;
    if(slot.ears)slot.ears.visible=!!mate||!!(scorer&&scorer.id===p.id&&cheer>=450)||pixels>=(slot.ears.visible?93:110);
    if(slot.hair)hairDetail(slot,pixels,!!(options.medical||pk||scorer&&(!modest||p.cheer===2)));
    const visibleRegret=p.regret&&(p.offsideAppeal||pixels>=(slot.regretNear?40:52));
    slot.regretNear=!!visibleRegret;
    const recovering=model.recovery?.id===p.id&&freeRun&&!bracing&&!appealing&&
     !p.cheer&&!visibleRegret&&!p.knees&&!options.medical&&!official&&p.row>0&&p.id!==b.carrierId;
    const breaking=model.offball&&model.offball.runner===p.id&&model.offball.owner===b.carrierId&&tracking&&
     !guard&&!race&&!trap&&!checking&&!model.trail&&!p.knees&&!visibleRegret&&!options.medical;
    const skillCue=!official&&model.motions?.find(m=>m.id===p.id);
    const featured=model.passCall?.id===p.id||skillCue||recovering||visibleRegret||penaltySet||inWall||screen||appealing||preparing||signal||carrier||keeper||leaping||throwing||release||p.cheer||tackling||falling||checkedVictim;
    const detail=mode!=='wide'&&(highQuality||pixels>(slowWindows>=2?48:32)||featured);
    // Preserve the face silhouette when a close shot fills the frame,
    // including software WebGL. Keep the broadcast budget unchanged.
    // Prevent repeated mesh and atlas swaps around a crowded goalmouth.
    const hold=slot.skin.geometry===slot.shapes.high&&!fresh?.90:1;
    const close=pixels>=(software?235:165)*hold||(!software&&mode!=='wide'&&slowWindows<2&&pixels>(featured?58:highQuality?72:96)*hold);
    // Avoid medium meshes on tiny subjects even when they have possession.
    const enough=software?softwareDetail(pixels,scorer&&!p.cheer,slot.skin.geometry===slot.shapes.medium):
     !(auto&&severe)||pixels>=(featured?23:42);
    const medium=detail&&(!recoveringGPU||featured)&&(!options.orderPending||featured||highQuality)&&(!software||featured&&!severe)&&enough;
    const mainFace=p.id===(scorer?.id??focusId);
    // Small screens can put the entire huddle below the normal LOD threshold.
    const portraitShot=!options.medical&&mainFace&&
     ((scorer&&portraitView&&mode!=='wide'&&cheer>=450)||(close&&pixels>(slot.fullKit?121:135)));
    // Skip the temporary face only for an identity that actually exists.
    // Fall back on a stalled request, and always satisfy paused inspection.
    const pendingHead=!paused&&!forceFrame&&scorer&&slot.look?.faceId&&
     (slot.faceGeometry?slot.shownHead!==slot.faceGeometry:
      slot.faceRequested===slot.look?(slot.requestAt==null||drawStarted-slot.requestAt<600):cheer<450);
    if(!pendingHead&&!slot.faceGeometry&&scorer&&portraitView&&mode!=='wide'&&cheer<450&&headWarmBudget&&
       (mainFace||groupMember&&p.cheerSlot>0&&p.cheerSlot<4)){
     const i=mainFace?0:p.cheerSlot,head=heads[i];
     // Stage only one expensive close asset per frame before the camera
     // settles. No prewarm canvas is attached to a distant player.
     if(mainFace&&(portraits[0]?.owner!==slot||portraits[0]?.look!==slot.look||portraits[0]?.number!==slot.number)){
      prepareCloseTexture(slot,0);headWarmBudget--;
     }else if(portraitSource&&(faces[i]?.owner!==slot||faces[i]?.look!==slot.look||faces[i]?.number!==slot.number||
       faces[i]?.jersey!==(mainFace?portraits[0]?.jersey:slot.jersey))){
      const source=mainFace?portraits[0]?.jersey:slot.jersey;
      if(source){
       // Warm the actual identity patch at neutral expression on a
       // separate frame. Keep the distant jersey material untouched.
       paintFace(slot,i,0,source,false,false);headWarmBudget--;
      }
     }else if(head.subject!==slot||head.revision!==slot.positions.version){
      portraitGeometry(slot,i);headWarmBudget--;
     }
    }
    // A fitted head can finish loading during the wide run-in. The
    // scorer is already queued above. Keep this first distant shot on
    // the field mesh until the pan or a paused inspection needs the face.
    const openingPan=software&&groupShot&&mainFace&&!forceFrame&&!paused&&cheer<450&&pixels<48;
    const customHead=!openingPan&&!official&&mode!=='wide'&&(portraitView&&mainFace&&!!scorer||groupMember||portraitShot||close)?useFace(slot,mainFace&&!!scorer):null;
    // Limit NEW fallback portraits as well as expression repaints.
    // A jersey/face swap can force a synchronous canvas read and upload.
    // Keep the existing correctly identified field mesh for a teammate
    // for a frame rather than repainting the entire huddle together.
    let mateDeferred=false;
    if(groupShot&&auto&&!paused&&!forceFrame&&mate&&!customHead&&!pendingHead){
     const f=faces[p.cheerSlot],ready=f?.owner===slot&&f.look===slot.look&&f.jersey===slot.jersey&&f.number===slot.number;
     if(!ready||heads[p.cheerSlot]?.subject!==slot){
      if(goalFallbackBudget<=0){mate=false;mateDeferred=true;}
      else goalFallbackBudget--;
     }
    }
    if(customHead){
     if(slot.ears)slot.ears.visible=false;
     if(slot.hair)slot.hair.visible=false;
     slot.fullKit=false;
    }else if(pendingHead){
     slot.fullKit=false;
    }else if(mate){
     const mood=celebrationSmile(cheer,celebration.durationMs,p.cheerSlot,p.number,reduce,p.id);
     paintFace(slot,p.cheerSlot,mood,slot.jersey);
     slot.fullKit=false;
    }else if(portraitShot||(!mateDeferred&&!options.medical&&!mainFace&&close&&pixels>(slot.fullKit?121:135)&&slot.kit.width<512&&portraitCount<1)){
     closeTexture(slot,mainFace?0:1,scorer?.id===p.id?celebrationSmile(cheer,celebration.durationMs,0,p.number,reduce,p.id):0);
     if(!mainFace)portraitCount++;
     slot.fullKit=true;
    }else slot.fullKit=false;
    const fullGeo=customHead|| (pendingHead&&(mate||portraitShot)?slot.shapes.high:mate?portraitGeometry(slot,p.cheerSlot):portraitShot?portraitGeometry(slot):mateDeferred?slot.shapes.medium:close?slot.shapes.high:medium?slot.shapes.medium:slot.shapes.low);
    const groupSubject=groupLayout&&scorer&&p.cheer&&!options.medical&&(customHead||mate||portraitShot);
    const defer=!paused&&!forceFrame&&(strained||promotedMate);
    // Keep the scorer's fitted head and fingers. On a constrained renderer the
    // secondary player's medium-body layout is indistinguishable at
    // this backing-buffer size, and avoids several thousand triangles
    // being promoted during the same pan.
    const groupPixels=groupShot&&auto&&(software||strained)&&!mainFace?pixels*.82:pixels;
    const groupLOD=groupSubject&&!(mainFace&&customHead)&&keepHuddleLOD(groupPixels,slot.groupLOD,defer);
    if(groupSubject&&slot.groupLOD&&!groupLOD)promotedMate=true;
    slot.groupLOD=!!groupLOD;
    const geo=groupLOD?groupLayout(fullGeo):fullGeo;
    if(mate||portraitShot){portraitFaces++;if(slot.look?.identity)identityFaces++;}
    if(slot.skin.geometry!==geo)slot.skin.geometry=geo;
    const stagger=budget&&(!detail||options.orderPending||(severe||recoveringGPU)&&pixels<44)&&!featured&&!slot.action&&p!==marker;
    const staggerFar=strained&&stagger&&pixels<44&&range>10&&!checking&&!release&&!bracing&&!race&&!breaking&&!receiving&&!instepCue;
    if(force||forceFrame||fresh||slot.techniqueRig?.active||(driving||breaking)&&!sameClock||preparing||p.cheer||visibleRegret||keeper||throwing||slot.action||
       (staggerFar?recoveryGaitDue(now,slot.lastMixed,rendered,i):stagger?backgroundGaitDue(now,slot.nextPose,rendered,i,mode==='wide'):now>=slot.nextPose)){
     gaitWeights(preparing&&pk.crouch>.1?0:keeper?.claim?slot.runSpeed*(1-keeper.weight):slot.runSpeed,slot.weights);
     const block=distributing?null:keeper;
     // Bind a mirrored clip only when the recorded action needs it.
     if(!slot.action||block)yielding=null;
     const mirrored=slot.action?.kind;
     if((mirrored===LEFT_TRAP||yielding?.kind===LEFT_TRAP)&&!slot.skills[LEFT_TRAP]){
      const act=slot.mixer.clipAction(leftTrap??=mirrorKickClip(actions.Trap,'Trap_L'));
      act.play();act.paused=true;act.setEffectiveWeight(0);
      slot.skills[LEFT_TRAP]=act;
     }
     if(mirrored===LEFT_CROSS&&!slot.skills[mirrored]){
      const clip=leftKick??=mirrorKickClip(actions.Kick_R);
      const act=slot.mixer.clipAction(clip);
      act.play();act.paused=true;act.setEffectiveWeight(0);
      slot.skills[mirrored]=act;
     }
     const a=block||slot.action,elapsed=block?block.time:a?(clock-a.start)*5:0,duration=a?slot.skills[a.kind].getClip().duration:0;
     const primary=block?(block.gather?0:block.weight):a&&elapsed>=0&&elapsed<duration?Math.min(a.weight??(a.quick?.72:.92),elapsed/.16,(duration-elapsed)/.20):0;
     // Crossfade the recorded trap and kick directly. Dropping to
     // the neutral gait in the middle would reset the receiving leg.
     const trapElapsed=yielding?(clock-yielding.start)*5:0;
     const secondary=yielding?handoff*Math.max(0,Math.min(yielding.weight,trapElapsed/.16,
      (slot.skills[yielding.kind].getClip().duration-trapElapsed)/.2)):0;
     const blend=yielding?primary*(1-handoff):primary;
     if(a&&elapsed>=duration)slot.action=null;
     for(let j=0;j<4;j++){
      const act=slot.gaits[j],len=act.getClip().duration,weight=slot.weights[j]*(1-blend-secondary);
      act.enabled=weight>.001;
      if(act.enabled){act.time=j===0?(clock*5+i*.143)%len:slot.phase*len;act.setEffectiveWeight(weight);}
     }
     for(let j=0;j<slot.skills.length;j++){
      const act=slot.skills[j];if(!act)continue;
      if(yielding?.kind===j&&secondary>0){
       act.enabled=true;act.time=trapElapsed;act.setEffectiveWeight(secondary);continue;
      }
      act.enabled=a?.kind===j&&blend>0;
      if(act.enabled){act.time=clamp(elapsed,0,act.getClip().duration-.00001);act.setEffectiveWeight(blend);}
     }
     // Undo procedural changes before mixing (also on a paused redraw).
     if(slot.gathered){
      for(const arm of slot.arms)arm.joint.quaternion.copy(arm.base);
      slot.gathered=false;
     }
     resetTechnique(slot);
     slot.lastMixed=now;
     mixGait(slot,clock,a,fresh);
     const distant=(software||guarded||auto&&severe||recoveringGPU)&&!featured&&pixels<(recoveringGPU||severe?52:32);
     slot.nextPose=now+(distant?(recoveringGPU||severe?61:45)+(i%5)*6:slot.runSpeed>2.5&&detail?0:mode==='wide'?42:carrier||detail?14:25);
    }
    // Enter the procedural pose only for visible, freshly sampled rigs.
    (function poseVisiblePlayer(){
    // Track the incoming pass with the eyes and shoulders before the hips
    // open. Special action rigs own the upper body during their clips.
    const canScan=!recovering&&!appealing&&!official&&!keeper&&setFeet<=.001&&!scorer&&!leaping&&!throwing&&!preparing&&!inWall&&
     !bracing&&!tackling&&!falling&&!release&&!model.restart&&!highBoot&&!scoopBoot&&!p.cheer;
    // During a first-touch turn, the receiving clip continues to own
    // impact. Start loading the other leg as the instep gives.
    const pivotStep=pivot&&!p.knees&&(!instepCue||instepCue.age>.045)&&
     !inWall&&!throwing&&!preparing&&(!slot.action||slot.action.kind===1||slot.action.kind===LEFT_TRAP);
    const balancing=driving&&(freeRun&&!p.receiving||pivotStep)&&canScan&&!sliding&&!model.trail&&!slot.carryPose&&!duel&&!evade;
    const weightShift=balancing?carryBalance(slot,p.carryCue,sameClock?0:physicsDt,fresh||!slot.balanced,pivot):null;
    slot.balanced=balancing;
    // Layer movement before gaze and contact rigs so a head turn cannot
    // disable ground support. Release smoothly into the next kick.
    const running=freeRun&&canScan&&!sliding&&!p.knees&&!p.receiving&&!race&&!exitTurn&&!breaking&&!receiving&&
     (!duel||drop||duel.kind==='burst'&&duel.knockDuration)&&!evade&&!trap&&!instepCue&&!options.medical&&jockey<.02;
    const incoming=runIn&&driving&&!duel&&!p.receiving&&!bracing&&!instepCue&&!evade&&!trap&&
     !options.medical&&!official&&release.age<-.405;
    const amount=running?1-.66*Math.max(loadDrop,pushDrop,chaseTouch):incoming?1-smooth(-.59,-.405,release.age):0;
    const strideState=amount?sampleRun(slot,sameClock?0:physicsDt,fresh||!slot.ran,yawRate,vx,vz):null;
    slot.ran=amount>0;
    if(strideState&&(strideState.effort>.003||slot.runSpeed>.25||strideState.stop>.005))
     runPose(slot,strideState,amount,driving);
    const offball=breaking&&canScan?offballStep(model.offball,p,poseHeading,bx,bz,slot.runSpeed,slot.drive,slot.cutLoad):null;
    if(canScan&&!lookAtBall){
     const relative=angleDelta(poseHeading,Math.atan2(bx,bz));
     const attention=smooth(.55,1.8,range)*(1-smooth(8,checking?25:16,range))*
      (1-smooth(1.55,2.65,Math.abs(relative)));
     const watch=receiving?clamp(receiving.gaze-slot.open,-1.35,1.35):exitTurn?clamp(exitTurn.gaze-slot.open,-1.12,1.12)*slot.firstTurn:
      driving?slot.bank*1.7:(offball?.glance||0)+clamp(relative,-1.15,1.15)*attention*(checking?.78:.44)*(offball?1-model.offball.weight:1);
     const pitch=receiving?receiving.pitch:exitTurn?.055+.21*exitTurn.plant:driving?.055:clamp(Math.atan2(1.47-b.worldY,Math.max(3,range)),-.24,.15)*attention;
     const blend=1-Math.exp(-Math.min(.12,physicsDt)*(receiving?14:checking||offball?10:7));
     if(fresh||slot.watchYaw==null){slot.watchYaw=watch;slot.watchPitch=pitch;}
     else if(!sameClock){
      const maxYaw=(receiving||offball?5.2:3.2)*physicsDt;
      slot.watchYaw+=clamp((watch-slot.watchYaw)*blend,-maxYaw,maxYaw);
      slot.watchPitch+=(pitch-slot.watchPitch)*blend;
     }
    }else slot.watchYaw=slot.watchPitch=0;
    // Let the checking stride release into the existing first-touch clip.
    const loadTrap=Math.max(receiving?.set||0,instepCue?instepCue.load*smooth(-.15,0,instepCue.age)*(1-smooth(.02,.26,instepCue.age)):0);
    slot.receiveSet=!canScan?0:fresh?loadTrap:followPass(slot.receiveSet||0,loadTrap,sameClock?0:physicsDt);
    if(passStep||weightShift||chestLean||thighLift||markShield||lookAtBall||offball||canScan&&(jockey>.02||race||receiving||exitTurn||slot.receiveSet>.01||detail&&(Math.abs(slot.watchYaw)+Math.abs(slot.watchPitch)>.005))){
     // Restore these joints before the next mix, including paused redraws.
     const joints=slot.markBones??=["chest","head","upper_armR","forearmR","upper_armL","forearmL","thighR","shinR","thighL","shinL"].map(name=>{
      const bone=slot.avatar.getObjectByName(name);return [bone,bone.quaternion.clone()];
     });
     for(const [bone,base] of joints)base.copy(bone.quaternion);
     slot.groundPose=joints;
     if(markShield){
      // Fold the near elbow and brace through the ribs. Release on separation.
      const arm=markShield<0?2:4;
      joints[arm][0].rotateZ(-.46*markShield);
      joints[arm+1][0].rotateX(-.57*Math.abs(markShield));
      joints[0][0].rotateZ(-.09*markShield);
      joints[1][0].rotateZ(.055*markShield);
     }
     if(chestLean){
      // Present the chest, give on impact, then tip the chin down to
      // follow the ball. Widen both elbows without reaching for the ball.
      const load=smooth(6,23,trap.pace??14),give=smooth(-.025,.082,trap.age);
      const drop=smooth(.054,trap.duration*.8,trap.age);
      const brace=(.30+.13*load-.095*drop)*chestLean;
      joints[0][0].rotateX((-.17-(.065+.12*load)*give+.28*drop)*chestLean);
      joints[1][0].rotateX((.09+.35*drop+.08*give)*chestLean);
      openReceivingArms(joints,brace);
     }else if(thighLift){
      // Lift just one thigh to cushion the ball, while the opposite
      // supporting leg keeps the player's weight over the grass.
      const leg=trap.leg==="R"?6:8;
      joints[leg][0].rotateX(-.93*thighLift);
      joints[leg+1][0].rotateX(1.03*thighLift);
      joints[0][0].rotateX(-.07*thighLift);
      joints[1][0].rotateX(.23*thighLift);
      openReceivingArms(joints,.24*thighLift);
     }else if(slot.receiveSet>.01){
      // Lean into the trap and raise the arms just enough for balance.
      // The existing trap clip still owns the foot and ball positions.
      const brace=slot.receiveSet;
      joints[0][0].rotateX(.085*brace);
      openReceivingArms(joints,.17*brace);
     }
     if(exitTurn&&canScan){
      const {bank,plant}=exitTurn;
      joints[0][0].rotateX(.094*slot.firstTurn);
      joints[0][0].rotateZ(-.14*bank);
      joints[1][0].rotateZ(.068*bank);
      joints[2][0].rotateZ(-.08*plant-.22*Math.max(0,bank));
      joints[4][0].rotateZ(.08*plant+.22*Math.max(0,-bank));
     }
     if(offball){
      const {plant,bank,launch}=offball;
      joints[0][0].rotateX(.068*plant+.115*launch);
      joints[0][0].rotateZ(-.116*bank);
      joints[1][0].rotateX(-.06*launch);
      joints[2][0].rotateZ(-.18*plant-.12*Math.max(0,bank));
      joints[4][0].rotateZ(.18*plant+.12*Math.max(0,-bank));
     }
     if(race&&canScan){
      const {side,lean,protect,brake,brace,scan}=race,guard=side*(protect+.65*brake);
      if(brace){joints[0][0].rotateX(.11*brace);joints[1][0].rotateX(.13*brace-(scan||0));}
      joints[0][0].rotateX(.13*lean-.24*brake);
      joints[0][0].rotateZ(-.18*guard);
      joints[1][0].rotateX(.12*lean+.15*brake);
      joints[2][0].rotateZ(-.18*lean-.24*brake-.25*Math.max(0,guard));
      joints[4][0].rotateZ(.18*lean+.24*brake+.25*Math.max(0,-guard));
      joints[3][0].rotateX(-.35*Math.max(0,guard));
      joints[5][0].rotateX(-.35*Math.max(0,-guard));
     }
     if(jockey>.02&&canScan){
      const shift=clamp((vx*Math.cos(poseHeading)-vz*Math.sin(poseHeading))*.31,-1,1);
      joints[0][0].rotateZ(-.08*jockey*shift);
      joints[0][0].rotateX(.047*jockey);
      joints[1][0].rotateX(-.063*jockey);
      joints[2][0].rotateZ(-(.26+.1*shift)*jockey);
      joints[4][0].rotateZ((.26-.1*shift)*jockey);
      joints[3][0].rotateX(-.16*jockey);
      joints[5][0].rotateX(-.16*jockey);
     }
     if(weightShift){
      const {turn,launch,brake}=weightShift;
      // Keep eyes level as the chest folds over the loading knee.
      const pitch=.105*launch+.079*brake;
      joints[0][0].rotateX(pitch);
      joints[0][0].rotateY(.19*turn);
      joints[0][0].rotateZ(-.074*turn);
      joints[1][0].rotateX(-.65*pitch);
      joints[1][0].rotateY(.10*turn);
      joints[1][0].rotateZ(.047*turn);
      if(pivot){
       const {scan,side,load,drive}=pivot;
       joints[0][0].rotateY(.34*scan);
       joints[1][0].rotateY(.54*scan);
       joints[0][0].rotateX(.082*load+.093*drive);
       joints[1][0].rotateX(-.062*load-.074*drive);
       // Spread the outside arm while braking, then swing it through.
       const arm=side>0?2:4;
       joints[arm][0].rotateZ(-side*.32*load);
       joints[arm][0].rotateX(.22*load-.34*drive);
       joints[arm+1][0].rotateX(-.26*load);
      }
     }
     const glance=lookAtBall||slot.watchYaw;
     const shoulder=.12*slot.checkShoulder+.08*slot.firstTurn;
     joints[0][0].rotateY((lookAtBall?.32:.23+shoulder)*glance);
     joints[1][0].rotateY((lookAtBall?.54:.69-.5*shoulder)*glance);
     if(!lookAtBall)joints[1][0].rotateX(slot.watchPitch);
     if(passStep){
      joints[0][0].rotateY(passStep.chest);
      joints[1][0].rotateY(passStep.head);
      joints[1][0].rotateX(passStep.pitch);
     }
    }
    // Lift the striking boot relative to the planted leg, then restore the
    // original pose before the next mixer update, including paused redraws.
    if(tackling&&challenge.kind==="handball"&&!slot.groundPose){
     const joints=slot.blockArms??=["upper_armR","upper_armL"].map(name=>{const joint=slot.avatar.getObjectByName(name);return [joint,joint.quaternion.clone()];});
     for(const [bone,base] of joints)base.copy(bone.quaternion);
     slot.groundPose=joints;
     const index=challenge.arm>0?0:1;
     joints[index][0].rotateZ(challenge.arm*.80*(1-smooth(.08,.46,challenge.age)));
    }
    if((highBoot>0||coil>0||wrap||scoopBoot>0||braceArm>0)&&!slot.groundPose&&!inWall&&!leaping&&!tackling&&!falling){
     const key=leftFoot?'leftScoopBones':'volleyBones';
     const joints=slot[key]??=(leftFoot?["thigh.L","shin.L","foot.L","upper_armR","upper_armL"]:
      ["thigh.R","shin.R","foot.R","upper_armL","upper_armR"]).map(name=>{
      const bone=slot.avatar.getObjectByName(T.PropertyBinding.sanitizeNodeName(name));
      return [bone,bone.quaternion.clone()];
     });
     for(const [bone,base] of joints)base.copy(bone.quaternion);
     slot.groundPose=joints;
     // The shin folds after extension as the ankle turns across the body.
     const recoil=smooth(.075,.21,age)*(1-smooth(.21,.395,age));
     const follow=smooth(.035,.18,age)*(1-smooth(.18,.4,age));
     joints[0][0].rotateX(-.78*highBoot-.09*scoopBoot-.18*coil+.11*loadLeg-.16*swingLeg);
     joints[0][0].rotateZ(.19*wrap*(1-2*through)+volleyTurn*(.13*coil-.09*follow));
     joints[2][0].rotateY(-.16*volleyTurn*highBoot);
     joints[3][0].rotateX(.23*volleyTurn*(coil-follow));
     joints[1][0].rotateX(.13*highBoot+.16*scoopBoot+.43*coil+.24*loadLeg+.10*swingLeg+.16*recoil*shotDrive+follow*(.34*highBoot+.15*Math.abs(wrap)));
     joints[2][0].rotateX(-.16*highBoot-.31*scoopBoot+.09*loadLeg-.07*swingLeg);
     joints[2][0].rotateY((.34+.24*follow)*wrap);
     joints[3][0].rotateX(-.18*coil+.22*highBoot*follow-.32*wrap*through-.09*wrap*recoil+.18*swingLeg-.12*loadLeg);
     joints[4][0].rotateX(.12*loadLeg-.14*swingLeg-.13*highBoot*follow);
     joints[3][0].rotateZ(-kickSide*(.32*highBoot+.19*coil+.22*Math.abs(wrap)+.31*braceArm));
     joints[4][0].rotateZ(kickSide*(.19*highBoot+.12*coil+.11*Math.abs(wrap)+.17*braceArm));
     // The opposite arm returns after the boot, not at contact.
     joints[3][0].rotateX(-.14*recoil*shotDrive);
     joints[4][0].rotateZ(.10*kickSide*recoil*shotDrive);
     joints[2][0].rotateX(.09*recoil*shotDrive);
    }
    if((freeRun||runIn&&!slot.groundPose&&!inWall)&&driving&&!bracing&&!sliding&&(arc>.001||rush>0||strideLoad?.chase>0||shoulderStep||Math.abs(leave)>.001)){
     const joints=slot.carryBones??=["thighR","shinR","footR","thighL","shinL","footL","upper_armR","upper_armL","spine","chest","head"].map(name=>{
      const bone=slot.avatar.getObjectByName(name);
      return [bone,bone.quaternion.clone()];
     });
     for(const [bone,base] of joints)base.copy(bone.quaternion);
     slot.carryPose=joints;
     // Sweep inside to outside over the ball, then drive off the other leg.
     const sign=duel.exit||1,k=sign>0?0:3;
     if(shoulderStep){
      // Pitch +Z is local -X when facing +X. The supporting foot on the
      // fake side takes the load as the opposite boot turns into the gap.
      const lean=sign*(loadDrop-.78*pushDrop);
      // Check the way out while the hips still load the dummy leg.
      const lookOut=sign*carryWeight*smooth(.134,.264,duel.age)*(1-smooth(.356,.58,duel.age));
      joints[8][0].rotateZ(-.133*lean);
      joints[8][0].rotateX(.084*loadDrop+.044*pushDrop);
      joints[9][0].rotateZ(-.105*lean);
      joints[9][0].rotateY(.18*lean+.074*sign*glance);
      joints[10][0].rotateZ(.172*lean);
      joints[10][0].rotateY(.29*sign*glance-.34*lookOut);
      joints[3-k][0].rotateZ(-.14*sign*loadDrop);
      joints[3-k][0].rotateX(-.14*loadDrop);
      joints[4-k][0].rotateX(.22*loadDrop);
      joints[k+2][0].rotateY(-.18*sign*pushDrop);
      // The far arm counters the planted leg; reverse on the exit.
      joints[6][0].rotateZ(-.16*loadDrop-.152*Math.max(0,lean));
      joints[7][0].rotateZ(.16*loadDrop+.152*Math.max(0,-lean));
      joints[6][0].rotateX(-.14*lean);
      joints[7][0].rotateX(.14*lean);
     }
     if(sell||leave){
      const transfer=sell-.7*leave;
      joints[8][0].rotateZ(-.14*transfer);
      joints[9][0].rotateY(.22*transfer);
      joints[9][0].rotateZ(-.095*transfer);
      joints[10][0].rotateY(.105*sell-.22*leave);
      joints[10][0].rotateZ(.13*transfer);
      joints[k+2][0].rotateY(-.20*leave);
      joints[6][0].rotateZ(-.12*Math.abs(leave));
      joints[7][0].rotateZ(.12*Math.abs(leave));
     }
     const sweep=arc*Math.cos(Math.PI*circle)*(1.13-.23*runLoad);
     const transfer=drop?0:carryWeight*smooth(.21,.35,duel.age??-1)*(1-smooth(.35,.53,duel.age??-1));
     const cross=arc*smooth(.24,.66,circle);
     const driveOff=carryWeight*smooth(0,.115,burst)*(1-smooth(.115,.33,burst))*(.76+.24*runLoad);
     joints[k][0].rotateX(-.52*arc-.18*cross-.13*driveOff);
     joints[k][0].rotateZ(sign*.81*sweep);
     joints[k+1][0].rotateX(.53*arc+.35*cross+.15*driveOff);
     joints[k+2][0].rotateY(-sign*.46*arc);
     joints[4-k][0].rotateX(.12*arc+.13*driveOff);
     joints[3-k][0].rotateX(-.15*driveOff-.14*transfer);
     joints[4-k][0].rotateX(.15*transfer);
     joints[6][0].rotateZ(-.14*arc);
     joints[7][0].rotateZ(.14*arc);
     // Counter-rotate the shoulders through the chase. Keep the gaze
     // upstream of the trunk and release the swing before the trap.
     const sprint=Math.max(rush,(strideLoad?.chase||0)*runLoad);
     const swing=sprint*Math.sin(slot.phase*2*Math.PI);
     joints[9][0].rotateY(.083*swing);
     joints[10][0].rotateY(-.064*swing);
     joints[10][0].rotateX(-.065*sprint);
     const pump=.13*fake+sign*.12*transfer+.19*swing+sign*.22*arc;
     joints[6][0].rotateX(pump);
     joints[7][0].rotateX(-pump);
    }
    if(inWall)freeKickWallPose(slot,direct.kind==="freekick"?-1:direct.age,
     direct.wall.indexOf(p.id),direct.wallTime,direct.setupAge);
    if(leaping){
     if(!rival&&release?.flying)contactPose(slot,release,false,false,scale);
     else aerialPose(slot,airCue,scale,displayBall,rival);
    }
    if((p.cheer||visibleRegret)&&!finishing&&(!keeper||keeper.weight<.08))
    {
     celebratePose(slot,p.poseTime??cheer/1000,p.cheer===2,p,cameraScale);
     contactHands+=slot.celebrationContacts||0;
     gazePlayers+=Number(!!slot.celebrationGaze);
     if(p.knees>.85&&cheer>=1130&&host.dataset.kneeSlide!=="1")host.dataset.kneeSlide="1";
     if(p.join>.95&&cheer>=2230&&host.dataset.teamHug!=="1")host.dataset.teamHug="1";
    }
    if(preparing)onGlove=applyPenaltyPose(slot,pk,displayBall,radius)||onGlove;
    if(throwing)onGlove=throwPose(slot,release,displayBall,radius)||onGlove;
    let shoulderBrace=null;
    if(bracing){
     // The gaze and shoulders find the new lane ahead of the planted foot.
     const look=slot.bank*4+(p.speed>.45?angleDelta(poseHeading,face)*.55:0);
     shoulderBrace=duelPose(slot,contact,p,snap.players,poseHeading,clamp(look,-1,1),separating&&freeRun);
    }
    const settling=firstPush||instepCue||p.receiving||slot.receivedAt!=null&&(clock-slot.receivedAt)*5<slot.trapDuration;
    if(carrier&&!settling&&!sliding&&!reaching&&(!release||release.age<0&&!release.header)&&!scorer&&b.worldY<=radius+.015&&!keeper&&!throwing&&p.position!=='GK'&&!model.restart&&!model.trail&&p.speed>.6&&Math.hypot(p.worldX-b.worldX,p.worldZ-b.worldZ)<1.1){
     // The engine already provides alternating pushes and the free roll.
     // Let a measured impulse bring the swinging boot to that path once.
     // Never pull the rendered ball back to the stride oscillator.
     const touch=carryTouch(p,snap.players,poseHeading,slot.phase,slot.runSpeed,scale,radius,tap);
     if(!host.dataset.carryTouch)host.dataset.carryTouch="1";
     const receive=slot.receivedAt==null||tap?1:smooth(0,.32,(clock-slot.receivedAt)*5-slot.trapDuration);
     const approach=runIn?1-smooth(-.43,-.085,release.age):release?1-smooth(-.55,-.04,release.age):1;
     displayBall.touchFoot=touch.touchFoot;
     displayBall.touchPhase=touch.touchPhase;
     displayBall.touchWeight=touch.touchWeight*receive*approach*(tap?1:1-(b.coast||0));
     if(tap&&!beat&&!duel){
      displayBall.control=true;
      // Follow the free leg through the tap, including the recovery
      // across phase zero. Never ask the pinned boot to reach out.
      const swing=(slot.phase+(tap.foot===1?.5:0))%1;
      if(swing<.5)displayBall.touchFoot=tap.foot;
      // A dropping ball may first advertise a tap at ground contact.
      // Blend the reach in over the first tenth of a second.
      const settled=slot.lastLoft==null?1:smooth(0,.1,(clock-slot.lastLoft)*5);
      displayBall.touchWeight=settled*receive*approach*smooth(tap.shortEntry?-.05:-.12,-.012,tap.age)*(1-smooth(.006,.096,tap.age));
     }
     if(drop&&!tap)displayBall.touchWeight=0;
     if(beat)carryContact(displayBall,beat,receive*approach);
     displayBall.push=touch.push;
     if(driving&&duel?.knockDuration&&duel.knockAge>=0){
      const age=duel.knockAge;
      displayBall.push=smooth(0,.075,age)*(1-smooth(duel.knockDuration-.15,duel.knockDuration,age));
      displayBall.touchWeight*=1-displayBall.push;
     }
    }
    if(keeper&&!keeper.smother)applyTechnique(slot,keeper,save);
    if((setFeet>.001||keeper?.push>0||keeper?.drive>0)&&!slot.groundPose&&!keeper?.gather){
     const joints=slot.setBones??=["thigh.R","thigh.L","shin.R","shin.L","spine","upper_armL","upper_armR","foot.R","foot.L"].map(name=>{
      const bone=slot.avatar.getObjectByName(T.PropertyBinding.sanitizeNodeName(name));
      return [bone,bone.quaternion.clone()];
     });
     for(const [bone,base] of joints)base.copy(bone.quaternion);
     slot.groundPose=joints;
     // Counterbalance the lateral shuffle. The opposite boot drives
     // across, then the hands open as the next shot is read.
     if(resetStep){
      joints[4][0].rotateZ(.15*loadSide);
      joints[4][0].rotateY(-.21*loadSide);
      joints[5][0].rotateX(-.24*resetStep);
      joints[6][0].rotateX(-.24*resetStep);
     }
     const push=keeper?.push||0,drive=keeper?.drive||0,inside=keeper?.side===1?0:1;
     for(let leg=0;leg<2;leg++){
      const flex=.29*setFeet+.12*Math.max(0,loadSide*(leg?1:-1))+push*(leg===inside?.34:.10)+drive*(leg===inside?.19:.05);
      joints[leg][0].rotateX(-flex);
      joints[leg+2][0].rotateX(1.6*flex);
      joints[leg][0].rotateZ((leg?-1:1)*.075*setFeet);
     }
     joints[4][0].rotateX(.19*setFeet+.13*push+.07*drive);
     joints[5][0].rotateZ(-.38*setFeet);
     joints[6][0].rotateZ(.38*setFeet);
     if(setFeet>.001){
      // getWorldPosition updates the boot's chain, including the root.
      // Shadows refresh the full rig once the floor offset is applied.
      const floor=Math.min(joints[7][0].getWorldPosition(ray).y,joints[8][0].getWorldPosition(ray).y);
      slot.root.position.y+=clamp(.17*scale-floor,-.08,.08)*setFeet;
     }
    }
    if(keeper&&!keeper.claim&&!keeper.gather)settleKeeper(slot,keeper,scale);
    if(keeper?.smother){
     contactPose(slot,keeper,false,false,scale);
     // During the dive the ball stays on the engine path. Only the
     // keeper's palms move onto it, including on an interpolated frame.
     if(keeper.seconds<0)glovePoint.set(keeper.point.x,radius,keeper.point.z);
     else glovePoint.copy(displayBall);
     supportCatch(slot,glovePoint,radius,keeper);
     onGlove=carrier;
    }else if(keeper?.claim){
     onGlove=claimGloves(slot,keeper,displayBall,radius,carrier)||onGlove;
    }else if(keeper&&!keeper.attempt){
     if(keeper.gather){
      // Bend at the hips and knees, with the feet supporting the catch.
      const joints=slot.gatherBones??=["thigh.R","thigh.L","shin.R","shin.L","spine","foot.R","foot.L"].map(n=>{
       const j=slot.avatar.getObjectByName(T.PropertyBinding.sanitizeNodeName(n));
       return [j,j.quaternion.clone()];
      });
      for(const [bone,base] of joints)base.copy(bone.quaternion);
      slot.groundPose=joints;
      const bend=keeper.crouch*(1+(.27-.06*smooth(.21,.42,keeper.point.y))*keeper.low)+.29*setFeet;
      for(let k=0;k<5;k++)joints[k][0].rotateX(bend*(k<2?-.86:k<4?1.47:.65));
      if(keeper.brace){
       // Reach across with the torso while the outer boot stays wide.
       joints[4][0].rotateZ(-.31*keeper.brace);
       joints[keeper.brace>0?1:0][0].rotateZ(.21*keeper.brace);
      }
      const floor=blockFloor(joints[5][0],joints[6][0]);
      slot.root.position.y+=(.004*scale-floor)*Math.min(1,bend);
      glovePoint.set(keeper.point.x,keeper.point.y,keeper.point.z);
      slot.chest.getWorldPosition(ray);
      ray.add(handEnd.set(0,.02,.44).multiplyScalar(scale).applyQuaternion(slot.root.quaternion));
      if(keeper.parry){
       const angle=save.event.contact.reboundAngle;
       if(Number.isFinite(angle)){
        const push=.31*smooth(0,.15,keeper.seconds);
        glovePoint.x+=p.dir*Math.cos(angle)*push;
        glovePoint.z+=Math.sin(angle)*push;
       }
      }else glovePoint.lerp(ray,smooth(.04,.42,keeper.seconds));
      for(const arm of slot.arms)arm.base.copy(arm.joint.quaternion);
      for(const glove of slot.gloves)aimArm(glove,glovePoint,keeper.weight);
      slot.gathered=true;
     }else if(keeper.parry){
      // Reach with the leading hand, then deflect in the measured spill
      // direction. The ball remains entirely on the engine trajectory.
      const t=keeper.seconds;
      const touch=smooth(-.32,-.02,t)*(1-smooth(.055,.27,t));
      if(touch>0){
       for(const arm of slot.arms)arm.base.copy(arm.joint.quaternion);
       const angle=save.event.contact.reboundAngle;
       const follow=Number.isFinite(angle)?.32*smooth(0,.17,t):0;
       const point=keeper.point;
       glovePoint.set(point.x+p.dir*follow*Math.cos(angle||0),point.y+.06*follow,point.z+follow*Math.sin(angle||0));
       aimArm(slot.gloves[keeper.kind-2],glovePoint,touch);
       slot.gathered=true;
      }
     }else if(!keeper.parry){
      for(const arm of slot.arms)arm.base.copy(arm.joint.quaternion);
      catchBall(slot,keeper);
      slot.gathered=true;
     }
     // The match view already interpolates through the measured impact.
     // Do not pull an incoming or deflected ball back to the gloves.
     const w=keeper.seconds>=0&&!keeper.parry&&(carrier||Math.abs(keeper.seconds)<1e-6)?
      gloveInfluence(keeper,carrier):0;
     if(w>0){
      // Pin the exact impact, then blend the recorded cradle onto the wrist.
      const {x,y,z}=keeper.point;
      if(keeper.seconds<=0||keeper.parry||!carrier)glovePoint.set(x,y,z);
      else glovePoint.lerp(ray.set(x,y,z),1-smooth(0,.10,keeper.seconds));
      displayBall.lerp(glovePoint,w);displayBall.y=Math.max(radius,displayBall.y);onGlove=true;
     }
    }
    if(keeper)braceLanding(slot,keeper,scale);
    if((outlet||handPass)&&!model.restart&&!scorer){
     keeperOutletPose(slot,outlet,handPass||release,displayBall,radius);
     if(outlet)onGlove=true;
    }else if((carrier||keeper?.secondBlock&&!keeper.parry&&Math.abs(keeper.seconds)<1e-6)&&p.position==="GK"&&!keeper?.smother&&!model.restart&&!throwing&&!scorer)
     supportCatch(slot,displayBall,radius,keeper);
    else if(spill?.hands>.001)applyReboundStance(slot,spill,scale,radius);
    if((sliding||falling||reaching)&&!keeper&&!scorer){
     if(challenge.bodyBlock){
      // Push into the lane before impact, carry the hip past it, then
      // recover on the planted knee. Do not drag the deflected ball.
      const age=challenge.age,side=challenge.leadLeft?-1:1;
      const drive=smooth(15,28,challenge.closing||0)*smooth(.40,.96,challenge.height||0);
      const weight=smooth(-.20,.105,age)*(1-smooth(.35+.16*drive,.79+.24*drive,age));
      const lateral=side*scale*Math.min(.19+.19*drive,(challenge.reach??.65)*.78)*weight;
      // Plant into the line, then yield backwards with the ball.
      const forward=scale*weight*(.19-drive*.28*smooth(.01,.31,age));
      slot.root.position.x+=Math.cos(challenge.yaw)*lateral+Math.sin(challenge.yaw)*forward;
      slot.root.position.z-=Math.sin(challenge.yaw)*lateral-Math.cos(challenge.yaw)*forward;
     }
     if((reaching||chaseSlide||ballSlide)&&!challenge.foul&&!challenge.bodyBlock&&Number.isFinite(challenge.reach)){
      const t=challenge.age,reach=smooth(.68,1.62,challenge.reach);
      const speed=smooth(.55,5,challenge.closing||0);
      const push=ballSlide?smooth(-.12,.02,t)*(1-smooth(.11,.56,t)):chaseSlide?smooth(-.11,.16,t)*(1-smooth(.25,.83,t)):
       smooth(-.12,.045,t)*(1-smooth(.10,.49,t));
      const step=reach*push*(challenge.standing?.048:ballSlide?.09:chaseSlide?.24:challenge.kind==="checked-reach"?.10:.15+.13*speed);
      const side=(challenge.leadLeft?1:-1)*reach*push*(challenge.standing?.025:chaseSlide?.12:.065);
      const sx=Math.sin(challenge.yaw),sz=Math.cos(challenge.yaw);
      slot.root.position.x+=sx*step+sz*side;
      slot.root.position.z+=sz*step-sx*side;
     }
     contactPose(slot,challenge,sliding,falling,scale,pulling||striking?snap.players.find(q=>q.id===challenge.victim):null);
     // Fit the winning boot to the rendered ball, never attract a loose
     // ball to a miss or displace the player who was tackled.
     // Anchor a blocked shot to its recorded impact. Following the ball
     // after it has bounced would drag the standing foot across the grass.
     const boot=tackling&&challenge.bootBlock;
     const fixed=tackling&&Number.isFinite(challenge.ballX)&&Number.isFinite(challenge.ballY);
     if((boot||ballSlide||reaching)&&challenge.kind==="tackle"&&!challenge.foul&&
        challenge.age>-.10&&challenge.age<.19&&(boot||fixed||b.worldY<.28)&&(!release||release.age<-.16)){
      const feet=slot.supportFeet??=["foot.L","foot.R"].map(n=>slot.avatar.getObjectByName(T.PropertyBinding.sanitizeNodeName(n)));
      const toe=feet[challenge.leadLeft?0:1];
      toe.updateWorldMatrix(true,false);
      ray.set(0,.19,.035).applyMatrix4(toe.matrixWorld);
      const dx=(fixed?(challenge.ballX-.5)*105:boot?(boot.x-.5)*105:displayBall.x)-ray.x;
      const dz=(fixed?(challenge.ballY-.5)*68:boot?(boot.y-.5)*68:displayBall.z)-ray.z,d=Math.hypot(dx,dz);
      const weight=smooth(-.1,0,challenge.age)*(1-smooth(.025,.19,challenge.age));
      const align=weight*clamp(d-radius-.068,-.18,.29)/Math.max(.01,d);
      slot.root.position.x+=dx*align;
      slot.root.position.z+=dz*align;
     }
    }
    if(checkedVictim&&!keeper&&!scorer)uprightFoulReaction(slot,challenge);
    if(appealing&&!bracing&&!leaping&&!inWall&&model.official)appealPose(slot,appeal,poseHeading,model.official,p);
    if(official)slot.root.userData.prop.visible=!!(assistant||card);
    if(i===PLAYERS&&p.whistle)applyWhistlePose(slot,p.whistle);
    if(signal||card||assistant){
     // Point the right arm at the spot in avatar space, restoring the gait
     // before the next mixer evaluation (including paused camera redraws).
     // The two assistants carry their flags throughout the match.
     // Cache their joints, but save the current gait on each frame.
     slot.pointing=slot.signalBones??=["upper_arm.R","forearm.R"].map(n=>[
      slot.avatar.getObjectByName(T.PropertyBinding.sanitizeNodeName(n)),new T.Quaternion()
     ]);
     for(const [j,base] of slot.pointing){
      base.copy(j.quaternion);
      j.parent.getWorldQuaternion(parentRotation);
      if(signal){
       const aim=spotYaw;
       signalAim.set(Math.sin(aim)*p.point,-1+.76*p.point,Math.cos(aim)*p.point);
      }
      else if(assistant){
       const angle=2.75*(1-smooth(0,1,slot.lift));
       signalAim.set(p.dir*Math.sin(angle),Math.cos(angle),-.14*p.dir);
      }else signalAim.set(.12,1,.08);
      signalAim.normalize().applyQuaternion(parentRotation.invert());
      j.quaternion.setFromUnitVectors(up,signalAim);
     }
    }
    if(card||assistant){
     const prop=slot.root.userData.prop;
     const hand=slot.signalHand??=slot.avatar.getObjectByName(T.PropertyBinding.sanitizeNodeName("hand.R"));
     slot.root.worldToLocal(hand.getWorldPosition(prop.position));
     prop.rotation.set(0,-poseHeading,assistant?-p.dir*2.57*(1-smooth(0,1,slot.lift)):0);
     prop.scale.setScalar(scale);
     if(card)prop.material.color.setHex(card==="red"?0xff1821:0xffe500);
    }
    // Balance the upper body without changing the simulation, support-foot
    // lock or existing special-action rigs. Only one or two nearby active
    // players need the extra arm layer, even in a crowded goal area.
    if(!official&&!keeper&&!scorer&&!p.cheer&&!visibleRegret&&!bracing&&!leaping&&!throwing&&!tackling&&!falling&&!sliding&&!preparing&&!inWall&&!appealing&&!model.restart&&!options.medical){
     let balance=null,actionAge=0;
     if(strike&&!strike.restart&&!strike.header&&!strike.volley&&age>=-.40&&age<=.43){
      balance=strike.kind==='shot'?'shot':'pass';actionAge=age;
     }else if((slot.action?.kind===1||slot.action?.kind===LEFT_TRAP)&&carrier){
      balance='receive';actionAge=(clock-slot.action.start)*5;
     }else if(driving&&freeRun&&!release)balance='dribble';
     if((balance||hasFieldBalance(slot))&&fieldBalancePose(slot,balance,{age:actionAge,speed:slot.runSpeed,phase:slot.phase,drive:slot.drive,chaseTouch,fastCarry,cut:slot.cutLoad,bank:slot.bank,quick:!!strike?.quick,placed:!!placed,leftFoot,weight:balance==='dribble'?carryWeight:1,dt:physicsDt,fresh})&&balance){
      const key='field'+balance[0].toUpperCase()+balance.slice(1);
      if(!host.dataset[key])host.dataset[key]='1';
     }
    }else if(hasFieldBalance(slot))clearFieldBalance(slot);
    let correction=recovering&&!slot.groundPose&&recoveryPose(slot,model.recovery,poseHeading);
    // A marker who reads the move keeps a wide, low stance and waits
    // for the ball. Only the beaten marker commits to a lateral catch.
    if(tracking&&!race&&!model.trail&&slot.markSet>.01&&!p.cheer&&!visibleRegret&&
     !appealing&&(!slot.groundPose||slot.groundPose===slot.markBones)){
     // Let the guard fade under the start of the decoy rather than
     // straightening the knees for a frame between the two poses.
     correction||={drop:0,lateral:0,step:0};
     correction.drop+=slot.markSet*(.034+.013*closingStep);
     correction.step+=.058*slot.markSet;
    }
    // Anchor a stud in pitch space, then release as the foot rolls up.
    if(jockey>.015&&canScan&&freeRun&&(!slot.groundPose||slot.groundPose===slot.markBones)){
     const sn=Math.sin(poseHeading),cs=Math.cos(poseHeading);
     // Use the displayed displacement for the boots. Sample velocity is
     // the upcoming step and can point the other way during a sharp cut.
     if(!sameClock||fresh){
      const measured=!fresh&&physicsDt>.001&&physicsDt<.14;
      const mx=measured?dx/physicsDt:vx,mz=measured?dz/physicsDt:vz;
      guard.forward=mx*sn+mz*cs;
      guard.side=mx*cs-mz*sn;
     }
     correction||={drop:0,lateral:0,step:0};
     correction.drop=correction.drop*(1-jockey)+.061*jockey;
     correction.step=correction.step*(1-jockey)+.047*jockey;
     correction.jockey=guard;
    }
    if(offball&&slot.groundPose===slot.markBones)correction=offball;
    const cutStep=exitTurn&&canScan&&instepCue&&slot.groundPose===slot.markBones&&!slot.carryPose&&!p.knees&&!sliding;
    if(cutStep)correction=exitTurn;
    // Retain the previous plant through the preview, even on a burst.
    // The striking foot takes over after the last push from the turf.
    const control=((freeRun||gathering)&&!p.receiving&&!firstPush||pivotStep&&weightShift)&&driving&&!bracing&&!sliding&&!model.trail&&
     !p.knees&&(!slot.groundPose||slot.groundPose===slot.markBones)&&!options.medical&&!official&&p.row>0;
    // The gaze layer owns only chest, head and arms. Its presence must
    // not suppress ankle IK or the weight transfer during a carry.
    if(control&&weightShift&&weightShift.drop>.0005)correction=weightShift;
    // Use the same pitch-space ankle solver for nearby unopposed
    // runners. A marking or receiving action retains its own footwork.
    if(running&&!driving&&!correction&&!slot.carryPose&&(!slot.groundPose||slot.groundPose===slot.markBones)&&
       (slot.runSpeed>.38||strideState.stop>.045)&&(!budget||featured||pixels>19))correction=strideState;
    const braceStep=(freeRun||cutStep||pivotStep)&&!p.knees&&!slot.carryPose&&!options.medical&&
     (correction||!slot.groundPose&&shoulderBrace);
    const receiveStep=(receiving||race)&&canScan&&freeRun&&slot.groundPose===slot.markBones&&range<14;
    // Leg clearance takes priority over normal carry balance and the
    // feint plant. Keep the recorded shoulder/gaze layers and the ball.
    const avoidStep=evade&&!cutStep&&!receiveStep&&(!slot.groundPose||slot.groundPose===slot.markBones)&&
     (freeRun||strike&&!strike.volley&&!strike.restart&&age<-.04)?evade:null;
    const planted=(control||braceStep||receiveStep||avoidStep||slot.dribbleRig)&&dribblePose(slot,{
     enabled:control||braceStep||receiveStep||avoidStep,dt:physicsDt,fresh,sameClock,scale,ball:control?displayBall:null,radius,carry:gathering?1-smooth(-.38,-.20,age):1,brace:avoidStep||braceStep||control&&strideLoad
    });
    const support=!planted&&freeRun&&!p.knees&&!official&&!bracing&&!slot.groundPose&&!slot.carryPose&&!options.medical&&
     (slot.runSpeed>.38||slot.anchor&&slot.drive<-.12)&&!fresh&&physicsDt<.14&&(!budget||featured||pixels>19);
    if(!support){slot.anchor=null;slot.stepX=slot.stepZ=slot.stepY=0;}
    else{
     const feet=slot.supportFeet??=["footL","footR"].map(n=>slot.avatar.getObjectByName(n));
     const left=sole(feet[0],ray,scale);
     const pelvis=feet[0].parent.parent.parent;
     const right=sole(feet[1],handEnd,scale,pelvis);
     const anchor=slot.anchor;
     const side=left.y-right.y<(anchor?.side===0?.009:anchor?-.009:0)*scale?0:1;
     const point=side===0?left:right;
     const load=1-smooth(.032,.084,point.y/scale);
     const turn=Math.max(slot.cutLoad||0,Math.abs(slot.bank||0)*6);
     if(load>0&&!carrier){
      // Let the support knee absorb the turn while the boot stays level.
      const ankle=feet[side],knee=ankle.parent,hip=knee.parent;
      const joints=slot.stanceBones??=[];
      const pair=joints[side]??=[hip,knee,ankle].map(j=>[j,j.quaternion.clone()]);
      for(const [j,q] of pair)q.copy(j.quaternion);
      slot.stancePose=pair;
      const flex=load*(.018+.076*turn+.024*Math.max(0,-slot.drive));
      hip.rotateX(-flex);knee.rotateX(2*flex);
      ankle.rotateX(-flex+load*clamp(ankle.matrixWorld.elements[5]/scale,-.10,.10)*.42);
      sole(ankle,point,scale,pelvis);
     }
     if(!sameClock){
      const lock=load>.12&&anchor?.side===side&&clock-anchor.clock<.055;
      let x=0,z=0;
      if(lock){
       const ex=anchor.x-point.x,ez=anchor.z-point.z;
       const gain=load*Math.min(.98,(carrier?.075:.128)*scale/Math.max(.001,Math.hypot(ex,ez)));
       x=ex*gain;z=ez*gain;
      }else slot.anchor=load>.55?{side,x:point.x+(slot.stepX||0),z:point.z+(slot.stepZ||0),clock}:null;
      const k=1-Math.exp(-(lock?58:23)*physicsDt);
      slot.stepX=(slot.stepX||0)*(1-k)+k*x;
      slot.stepZ=(slot.stepZ||0)*(1-k)+k*z;
      const height=clamp(.005-point.y,-.041*scale,.055*scale)*load;
      slot.stepY=(slot.stepY||0)+(height-(slot.stepY||0))*(1-Math.exp(-46*physicsDt));
     }
    }
    slot.root.position.x+=slot.stepX||0;slot.root.position.z+=slot.stepZ||0;
    slot.root.position.y+=slot.stepY||0;
    if(chestLean){
     slot.markBones[0][0].getWorldPosition(ray);
     ray.add(handEnd.set(0,.09,.15+radius/scale).multiplyScalar(scale).applyQuaternion(slot.root.quaternion));
     fitChestContact(displayBall,ray,trap);
    }
    // The receiver cushions the recorded impact. Once the ball leaves,
    // release the boot without applying any offset to the ball itself.
    const push=transfer>0&&tap.age<.105&&(!instepCue||instepCue.age>=.095);
    if(push||instepCue&&!sliding&&!falling&&!leaping&&!scorer&&!inWall&&!throwing){
     if(push){
      // Commit to one leg for the complete swing. Only substitute the
      // near foot if the target would cross the weight-bearing leg.
      const stamp=clock-tap.age/5;
      if(fresh||slot.pushAt==null||Math.abs(stamp-slot.pushAt)>.001){
       slot.pushAt=stamp;
       const dx=(tap.x-.5)*105-p.worldX+vx*tap.age,dz=(tap.y-.5)*68-p.worldZ+vz*tap.age;
       const lateral=dx*Math.cos(poseHeading)-dz*Math.sin(poseHeading);
       slot.pushLeft=Math.abs(lateral)>.135*scale?lateral>0:tap.foot===-1;
      }
     }
     const cue=push?tap:instepCue,left=push?slot.pushLeft:slot.trapLeft;
     const t=cue.age,end=cue.spill?.095:clamp((cue.duration??.32)*.52,.12,.19);
     const weight=push?transfer*(1-smooth(.004,tap.shortExit?.05:.105,t))*(tap.shortEntry?smooth(-.05,0,t):1)*(receipt?smooth(.095,.145,receipt.age):1):
      smooth(-.15,-.006,t)*(1-smooth(.012,firstPush?Math.min(.095,end):end,t))*handoff;
     if(weight>0){
      const feet=slot.supportFeet??=["footL","footR"].map(n=>slot.avatar.getObjectByName(n));
      const toe=feet[left?0:1],legs=slot.trapLegs??=[];
      const saved=slot.trapPose=legs[+left]??=[toe.parent.parent,toe.parent,toe].map(j=>[j,j.quaternion.clone()]);
      for(const [joint,q] of saved)q.copy(joint.quaternion);
      if(cue.height>radius+.025){
       toe.updateWorldMatrix(true,false);
       ray.set(0,.19,.035).applyMatrix4(toe.matrixWorld);
       cushionBoot(toe,cue.height,ray.y,scale,weight);
      }
      meetInstep(toe,slot.root,cue,scale,radius,weight,left,push);
     }
    }
    // A successful sliding interception can run into the very first
    // feint. Finish getting up on the bent leg and use the free leading
    // boot for the return touch, without forcing a mid-slide foot swap.
    if(ballSlide&&challenge.intercept&&drop&&carrier&&!release&&!instepCue&&!model.trail&&
       !scorer&&!falling&&!options.medical&&b.worldY<=radius+.015){
     const left=!!challenge.leadLeft;
     const side=(displayBall.x-p.worldX)*Math.cos(poseHeading)-(displayBall.z-p.worldZ)*Math.sin(poseHeading);
     const reach=smooth(.39,.531,challenge.age)*(1-smooth(.543,.65,challenge.age))*
      smooth(.12,.245,duel.age)*(1-smooth(.32,.44,duel.age))*smooth(0,.16,left?side:-side);
     if(reach>0){
      const feet=slot.supportFeet??=["footL","footR"].map(n=>slot.avatar.getObjectByName(n));
      const toe=feet[left?0:1],legs=slot.trapLegs??=[];
      const saved=slot.trapPose=legs[+left]??=[toe.parent.parent,toe.parent,toe].map(j=>[j,j.quaternion.clone()]);
      for(const [joint,q] of saved)q.copy(joint.quaternion);
      meetInstep(toe,slot.root,{x:displayBall.x/105+.5,y:displayBall.z/68+.5,age:0},scale,radius,reach,left);
     }
    }
    if(skillCue&&!duel?.fakeFoot&&p.row&&(!release||release.age<-.29)&&!options.medical&&!scorer&&!model.restart&&
       !tackling&&!falling&&!leaping&&(carrier&&!model.trail||skillCue.key==="rainbow"||skillCue.key==="nutmeg"))
     skillDribblePose(slot,skillCue,p,scale,displayBall);
    if(!keeper&&!inWall&&!tackling&&!falling&&!leaping&&!scorer&&(strike||duel?.fakeFoot))
     strikePose(slot,strike,duel,scale,(groundPass||strike?.kind==="shot"&&!strike.volley&&!strike.header)&&!model.restart&&!sliding);
    if(crossingBoot&&Math.abs(age)<.16&&!scorer&&!model.restart&&Number.isFinite(strike.x+strike.y+strike.yaw)){
     const feet=slot.supportFeet??=["footL","footR"].map(name=>slot.avatar.getObjectByName(name));
     const foot=feet[leftFoot?0:1];
     foot.updateWorldMatrix(true,false);
     ray.set(0,.19,.035).applyMatrix4(foot.matrixWorld);
     crossContact(displayBall,ray,strike,scale,radius);
    }
    const applySkill=!official&&!scorer&&!options.medical&&!falling&&!preparing;
    if(applySkill&&p.row&&!model.restart&&!keeper&&!release?.sidePass&&!release?.flying&&!model.challenge?.bodyBlock&&(!release||release.passSkill||release.aerial||release.goalLine))
     fieldSkillPose(slot,release,skillCue,leftFoot,sliding);
    if(applySkill&&passKick&&release.passSkill==="heel"&&slot.fieldSkill?.active&&!model.restart&&Math.abs(age)<.16){
     // The heel travels back through contact, opposite the player's heading.
     const foot=slot.fieldSkill.joints[leftFoot?9:12];
     foot.updateWorldMatrix(true,false);
     ray.set(0,-.022,.025).applyMatrix4(foot.matrixWorld);
     crossContact(displayBall,ray,strike,scale,radius);
    }
    const skillStrike=applySkill&&!release?.flying&&release?.shotSkill&&!model.restart&&!keeper&&!tackling&&
     skillShotPose(slot,release,p,scale,displayBall);
    if(applySkill&&skillCue&&!keeper?.smother&&!tackling&&p.position==="GK"&&(!model.restart||skillCue.key==="lastCorner"))
     keeperSkillsPose(slot,skillCue,p,scale,keeper);
    // Meet the recorded ground ball with the boot. The ball keeps its
    // simulated path, even when another action owns the legs.
    if(applySkill&&!model.restart&&!skillStrike&&!tackling&&!leaping&&!inWall&&
       (groundPass||strike?.kind==="shot"&&(!strike.volley||strike.halfVolley))&&!sliding)
     strikePlant(slot,strike,scale,leftFoot,radius,p);
    if(applySkill&&passKick&&release.sidePass&&!sliding&&!inWall&&!model.restart)
     sidePassPose(slot,release,scale,radius);
    // A shoulder collision can take over the torso during the exit
    // and depress a planted sole after the normal carry IK. Correct
    // only the remaining vertical penetration on the final pose.
    if(drop&&bracing&&freeRun&&!p.knees){
     const feet=slot.supportFeet??=["footL","footR"].map(n=>slot.avatar.getObjectByName(n));
     const floor=blockFloor(feet[1],feet[0]);
     if(floor<0)slot.root.position.y+=Math.min(-floor,.075*scale);
    }
    const strikingBoot=(leftFoot?slot.leftScoopBones:slot.volleyBones)?.[2][0];
    // Preserve incoming and outgoing velocity: shift by the residual
    // from the recorded strike point, never lerp a moving ball to the foot.
    if(!skillStrike&&strike?.volley&&!strike.halfVolley&&strikingBoot&&Math.abs(age)<.145&&!scorer&&!model.restart){
     const boot=strikingBoot;
     boot.updateWorldMatrix(true,false);
     ray.set(0,.14,.055).applyMatrix4(boot.matrixWorld);
     const weight=1-smooth(.008,.145,Math.abs(age));
     const sx=Math.sin(strike.yaw),sz=Math.cos(strike.yaw);
     const ex=ray.x+sx*radius-(strike.x-.5)*105,ez=ray.z+sz*radius-(strike.y-.5)*68;
     const shift=weight*Math.min(.32,.16/Math.max(.001,Math.hypot(ex,ez)));
     slot.root.position.x-=shift*ex;slot.root.position.z-=shift*ez;
     displayBall.x+=(weight-shift)*ex;
     displayBall.z+=(weight-shift)*ez;
     displayBall.y=Math.max(radius,displayBall.y+weight*(ray.y+.035-strike.height));
    }
    if(model.passCall?.id===p.id&&!official&&!scorer&&!options.medical&&!keeper&&!carrier&&!slot.action&&
       !tackling&&!falling&&!bracing&&!inWall&&!leaping&&!throwing&&!preparing&&!release&&!appealing&&!recovering){
     passCallPose(slot,model.passCall,poseHeading,snap.players.find(q=>q.id===model.passCall.owner),p);
    }
    poseShoulders(slot);
    if(sliding&&challenge.intercept&&carrier&&p.carryCue?.pivot&&challenge.age>tackleEnd-.15)
     rememberSlideFeet(slot,scale);
    if(!official&&modest&&!featured&&!bracing&&!driving&&!breaking&&!checking&&!race&&!trap&&!guard&&
       !instepCue&&!slot.action&&!slot.groundPose&&!slot.carryPose&&!p.duel&&range>14&&pixels<36&&
       p.id!==model.passCall?.id&&geo===slot.shapes.low&&!options.medical&&!model.restart){
     slot.posedAt=now;slot.canHold=true;
    }
    if(!options.medical)shadows.add(slot,scale,(guarded||software||slowWindows>=2)&&!featured&&pixels<(recoveringGPU?48:32));
    if(!official&&!options.medical)turfFX?.step(slot,p,scale,fresh||falling||!!keeper||!!model.restart);
    if(!official)visible++;
    })();
   }
   shadows.finish();
   if(!options.medical){
    const subject=scorer?.id??focusId;
    frameHead(subject,dt,cut);
    uncoverFace(subject);
   }
   // Keep the contact in the same world position as the winning boot.
   // A change of carrier otherwise swaps the cosmetic stride offset in
   // one frame, even with a continuous physical path through the ball.
   const touch=model.challenge;
   if(touch&&Number.isFinite(touch.ballX)&&!touch.foul&&!model.restart){
    const hold=smooth(-.135,-.015,touch.age)*(1-smooth(.04,.25,touch.age));
    displayBall.x+=(b.worldX-displayBall.x)*hold;
    displayBall.z+=(b.worldZ-displayBall.z)*hold;
   }
   // Add a measured boot skip only after fitting the grounded foot.
   // A glove, trap, set piece or goal has its own trajectory.
   if(model.skipHeight&&!cameraReduced&&!onGlove&&!scorer&&!model.restart&&!model.chest&&
      !model.ball.height&&!model.challenge?.foul&&!options.medical&&displayBall.y<=radius+.001)
    displayBall.y+=model.skipHeight;
   const air=Math.max(0,displayBall.y-radius),ground=ball.userData.shadow;
   if(cut)ball.rotation.set(0,0,0);
   else if(!sameClock&&!onGlove){
    const angle=ballRotation(rollAxis,displayBall.x-ball.position.x,displayBall.z-ball.position.z,radius,air,physicsDt,scorer?null:model.trail,scorer?null:model.turf);
    if(angle)ball.rotateOnWorldAxis(rollAxis,angle);
   }
   const visibility=supplyVisibility??b.visibility??1;ball.visible=visibility>0;
   ball.scale.setScalar(visibility*radius/BALL_RADIUS);
   ball.position.copy(displayBall);
   // The ball and players share the same light direction. Keep tight
   // contact at ground level, then soften progressively on a lofted pass.
   ground.position.set(displayBall.x+air*shadows.reach,.023,displayBall.z+air*shadows.reach*.77);
   const lift=smooth(0,.14,air);
   ground.scale.setScalar((.88+.27*lift+Math.min(1.1,air*.29))*radius/BALL_RADIUS);
   ground.material.opacity=visibility*(.68+.32*shadows.strength)*(.91-.23*lift)/(1+air*.84);
   ball.updateMatrixWorld(true);ground.updateMatrixWorld(true);
   if(!cameraReduced&&!onGlove&&!scorer&&visibility===1)turfCompression(ball.matrixWorld,radius,model.turf);
   if(visibility===1&&!options.medical&&!attrs.antialias)
    coverBallPixel(ball.matrixWorld,ray,camera,surface.width,surface.height,radius);
   const holder=snap.players.find(p=>p.id===b.carrierId);
   // A lingering name above the passer can cover a lob at its apex.
   const airborne=chip&&!scorer;
   if(airborne)lastPasser=null;
   else if(holder){lastPasser=holder;passAt=clock;}
   else if(cut||model.restart||clock-passAt>.19)lastPasser=null;
   const hit=model.challenge,duel=hit?.foul&&(hit.fall||hit.offenderFall||hit.penalty)&&hit.age>=.1&&hit.age<1.3&&!scorer;
   if(cut||model.restart||scorer||holder||save)volleyId=null;
   if(!scorer&&!model.restart&&model.release?.volley&&model.release.age>=-.24){
    volleyId=model.release.playerId;volleyAt=clock-model.release.age/5;
   }
   const volley=volleyId&&clock-volleyAt<.52&&!holder?snap.players.find(p=>p.id===volleyId):null;
   const shown=duel||airborne?null:scorer||volley||holder||lastPasser&&snap.players.find(p=>p.id===lastPasser.id);
   const labelHeight=p=>p?cameraScale*(players[(p.side==='home'?0:11)+p.index]?.shape?.scale??1)*1.87+.08:0;
   label(ownerName,shown,labelHeight(shown)+(scorer ? .58 : 0));
   const hovered=!duel&&!airborne&&hoverId!==shown?.id?snap.players.find(p=>p.id===hoverId):null;
   label(hoverName,hovered,labelHeight(hovered));
   turfFX?.end(displayBall,physicsDt,cut);
   weatherFrame?.(now,paused);
   const before=performance.now();
   if(options.medical){
    label(ownerName,null);label(hoverName,null);
    const injured=players.find(p=>p.id===options.medical.event.playerId);
    if(injured){
     injured.skin.material=injured.standardMaterial;
     shirt(injured,injured.number??1);
     injured.skin.geometry=portraitGeometry(injured);
     closeTexture(injured,0,expressionLevel(options.medical.ms,0,true,reduce));
    }
    if(!medics){
     fullSource??=kitSource(atlas,false);
     const kit=kitTexture(fullSource,'#f55024','#14293b');
     const jersey=document.createElement('canvas');jersey.width=kit.width;jersey.height=kit.height;
     const ctx=jersey.getContext('2d'),image=ctx.createImageData(kit.width,kit.height);
     image.data.set(kit.pixels);ctx.putImageData(image,0,0);
     const map=collect(makeTexture(jersey,sourceMesh.material.map));
     releaseStaticSource(map,metrics);
     const mat=collect(software?new T.MeshBasicMaterial({map}):new T.MeshLambertMaterial({map}));
     const staffShape=collect(lods.high.clone());
     sculpt(sourceMesh.geometry.attributes.position,staffShape.attributes.position,buildFor({id:'medical'}));
     if(!software){staffShape.computeVertexNormals();smoothNeck(staffShape);smoothKitSeams(staffShape);}
     medics=medicalUnit(scene,gltf.scene,staffShape,clips,a=>applyConstants(a,gaitData.constants),mat,collect,fitHair);
    }
   }
   // Head framing can change the final view after actor selection. A medical
   // cut uses its own lens, so leave both touchlines and both goals available.
   if(!options.medical){
    viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    playerFrustum.setFromProjectionMatrix(viewProjection);
   }
   const sceneryView=options.medical?null:playerFrustum;
   stands.userData.cullPitch(sceneryView,camera.projectionMatrix.elements[5]*renderer.domElement.height*.5);
   // Independent of accelerated match playback. Freeze on a held sample,
   // pause or tab switch and keep the two technical areas in sync.
   if(!paused&&!document.hidden&&!cameraReduced)benchSeconds+=dt;
   stands.userData.updateBenches?.(benchSeconds,b,cameraReduced,celebration);
   supply.cull(sceneryView);
   const submitStarted=performance.now();
   if(!options.medical||!medics.render(options.medical,players,camera,renderer,ball,ground))renderer.render(scene,camera);
   if(save?.event?.secondEffort&&save.event.type==="save"&&Math.abs(save.seconds)<.26&&!host.dataset.returnSave)host.dataset.returnSave="1";
   if(model.challenge?.kind==="tackle"&&Math.abs(model.challenge.age)<.24&&!host.dataset.tackleSeen)host.dataset.tackleSeen="1";
   if(marker&&nearestGap<3.6&&!host.dataset.markRead)host.dataset.markRead="1";
   if(model.phase==="골키퍼 쳐내기"&&snap.players.some(q=>q.side==="home"&&q.spill>.12)&&
      snap.players.some(q=>q.side==="away"&&q.spill>.12))host.dataset.spillRace=clock.toFixed(4);
   if(model.release?.secondEffort&&model.release.age>=0&&model.release.age<.5&&model.trail?.shot)
    host.dataset.spillShot=clock.toFixed(4);
   const after=performance.now();
   // Start the fence timeout at submission, after the CPU has prepared
   // the frame. A slow draw must not count as time spent waiting for it.
   budget?.mark(after,!!(rendered&&!forceFrame&&!paused&&!options.orderPending&&!document.hidden&&
    presentationReady(gapBefore,after-drawStarted,recoveringGPU,software)));
   // Distinguish pose/texture preparation, draw submission and GPU
   // fence/flush cost. Maxima are reported with the existing FPS window.
   if(auto&&!forceFrame&&!paused&&!sameClock&&!reviewBreak){
    overruns=(after-drawStarted>42||now-lastDraw>88&&rendered)?overruns+1:0;
    if((overruns>=2||after-drawStarted>95)&&now>=recoverUntil){backOff(now);overruns=0;}
   }
   peakPrep=Math.max(peakPrep,submitStarted-drawStarted);
   peakSubmit=Math.max(peakSubmit,after-submitStarted);
   lastSubmit=performance.now();
   peakFence=Math.max(peakFence,lastSubmit-after);
   if(paused||forceFrame||sameClock||reviewBreak||!metricAt){
    windowGap=windowPrep=windowSubmit=windowFence=0;
   }else{
    windowGap=Math.max(windowGap,gapBefore);
    windowPrep=Math.max(windowPrep,submitStarted-drawStarted);
    windowSubmit=Math.max(windowSubmit,after-submitStarted);
    windowFence=Math.max(windowFence,lastSubmit-after);
   }
   // A dataset assignment produces an attribute mutation even if the value
   // is unchanged. Keep the live clock exact and avoid redundant UI work.
   const {calls,triangles}=renderer.info.render;
   if(metrics.portraitFaces!==portraitFaces)host.dataset.portraitFaces=String(portraitFaces);
   if(metrics.identityFaces!==identityFaces){host.dataset.identityFaces=String(identityFaces);metrics.identityFaces=identityFaces;}
   if(metrics.identityPlayers!==identityPlayers){host.dataset.identityPlayers=String(identityPlayers);metrics.identityPlayers=identityPlayers;}
   // The simulation clock freezes while the goal camera animates. Record
   // the actual highest close-face count even between clock-based samples.
   if(scorer&&identityFaces>(metrics.celebrationIdentityFaces||0)){
    metrics.celebrationIdentityFaces=identityFaces;
    host.dataset.celebrationIdentityFaces=String(identityFaces);
   }
   if(metrics.portraitFits!==portraitFits){
    host.dataset.portraitFits=String(portraitFits);
    host.dataset.portraitFitMaxMs=portraitFitMax.toFixed(2);
   }
   if(metrics.portraitPaints!==portraitPaints){
    host.dataset.portraitPaints=String(portraitPaints);
    host.dataset.portraitPaintMaxMs=portraitPaintMax.toFixed(2);
    host.dataset.portraitCacheHits=String(portraitCacheHits);
    metrics.portraitPaints=portraitPaints;
   }
   if(metrics.currentContactHands!==contactHands){metrics.currentContactHands=contactHands;host.dataset.currentContactHands=String(contactHands);}
   if(scorer){
    if(contactHands>(metrics.contactHands||0)){metrics.contactHands=contactHands;host.dataset.contactHands=String(contactHands);}
    if(gazePlayers>(metrics.gazePlayers||0)){metrics.gazePlayers=gazePlayers;host.dataset.gazePlayers=String(gazePlayers);}
   }
   if(scorer?.celebrationStyle){
    if(host.dataset.goalStyle!==scorer.celebrationStyle)host.dataset.goalStyle=scorer.celebrationStyle;
   }else if(host.dataset.goalStyle)delete host.dataset.goalStyle;
   if(scorer&&portraitFaces){
    if(!metrics.celebrationFaces||portraitFaces>metrics.celebrationFaces)host.dataset.celebrationFaces=String(portraitFaces);
    host.dataset.celebrationMs=Math.round(cheer).toString();
    metrics.celebrationFaces=Math.max(metrics.celebrationFaces||0,portraitFaces);
   }else if(host.dataset.celebrationMs!==undefined)delete host.dataset.celebrationMs;
   metrics.portraitFaces=portraitFaces;metrics.portraitFits=portraitFits;
   if(!rendered||metrics.players!==active)host.dataset.players=String(active);
   if(!rendered||metrics.visible!==visible)host.dataset.visible=String(visible);
   if(!rendered||metrics.draws!==calls)host.dataset.draws=String(calls);
   if(!rendered||metrics.triangles!==triangles)host.dataset.triangles=String(triangles);
   if(!rendered||metrics.clock!==clock)host.dataset.clock=clock.toFixed(4);
   rendered++;metrics.players=active;metrics.visible=visible;metrics.rendered=rendered;metrics.draws=calls;metrics.triangles=triangles;metrics.clock=clock;
   if(paused||!metricAt||forceFrame||sameClock||reviewBreak){
    metricAt=now;frameTimes.length=0;gpuFrames=0;
    heldWindow=protect;samples.strained=samples.stable=0;
   }else if(lastDraw>-Infinity&&now>lastDraw){
    frameTimes.push(now-lastDraw);
    if(waitedGPU||after-submitStarted>=28)gpuFrames++;
   }
   waitedGPU=false;
   firstPresented??=now;
   lastDisplay=stamp;lastDraw=now;force=false;
   if(now-metricAt>=1200||auto&&frameTimes.length>=4&&now-metricAt>420){
    if(frameTimes.length){
     const times=frameTimes.slice().sort((a,b)=>a-b);
     metrics.fps=1000/(times.reduce((a,b)=>a+b,0)/times.length);metrics.p95=times[Math.ceil(times.length*.95)-1];
     if(auto){
      const healthy=metrics.fps>=28&&metrics.p95<55;
      stableWindows=healthy?stableWindows+1:0;
      slowWindows=metrics.fps<20?slowWindows+1:0;
      if(slowWindows>=3)highQuality=false;
      else if(stableWindows>=3&&!software&&!graphicsFault)highQuality=true;
      if(slowWindows>=3&&metrics.fps<14)severe=true;
      if(stableWindows>=3)severe=false;
      const direction=resolutionSample(samples,{fps:metrics.fps,p95:metrics.p95,
       frames:times.length,busy:gpuFrames,protectedView:heldWindow||protect});
      if(graphicsFault&&direction>0&&!recoveringGPU&&
         canRestoreDetail(rendered,now-firstPresented,stableWindows,document.wasDiscarded)){
       graphicsFault=false;smallSurface=null;
       bounds=measure(width,height);
      }
      if(direction&&!pendingRatio&&(direction<0||!recoveringGPU)){
       const next=resolutionStep(pixelRatio,direction,bounds);
       if(next!==pixelRatio)pendingRatio=next;
      }
     }
     // Match the four timings to this FPS sample. Preserve the
     // cumulative peaks separately for existing diagnostics.
     host.dataset.frameCosts=[windowGap,windowPrep,windowSubmit,windowFence].map(Math.round).join(',');
     windowGap=windowPrep=windowSubmit=windowFence=0;
     host.dataset.gpuWaitMaxMs=String(metrics.maxBlockedMs||0);
     host.dataset.fps=metrics.fps.toFixed(1);host.dataset.p95=metrics.p95.toFixed(1);
     host.dataset.prepMaxMs=peakPrep.toFixed(1);host.dataset.submitMaxMs=peakSubmit.toFixed(1);host.dataset.fenceMaxMs=peakFence.toFixed(1);host.dataset.resizeMaxMs=peakResize.toFixed(1);
    }
    frameTimes.length=0;metricAt=now;gpuFrames=0;heldWindow=false;
   }
   const renderTime=(after-before).toFixed(1);
   if(host.dataset.renderMs!==renderTime)host.dataset.renderMs=renderTime;
  }
  return {draw,destroy:dispose,
   // Reject a high-refresh tick before building a 22-player sample that
   // draw() would immediately discard. Forced transitions bypass this.
   busy:()=>{const now=performance.now();return !disposed&&((!force&&!displayDue(displayTime(now),lastDisplay))||waitingGPU(now));},
   setCamera(value){if(['wide','broadcast','follow','goal'].includes(value)){mode=value;force=true;}},
   setZoom(value){zoom=clamp(value,.85,1.30);force=true;},
   metrics:()=>({...metrics}),canvas:renderer.domElement};
 }catch(error){dispose();throw error;}
}
