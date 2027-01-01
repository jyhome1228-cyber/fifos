// A sideline jib follows the shared ball. Camera metres and player metres use
// the same scale. A deadband allows short touches without constant re-framing.
import {THREE as T} from './3d-test/vendor/three-runtime.mjs';
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
const ease=t=>t*t*(3-2*t);
const vec=()=>new T.Vector3();
// Exact critically damped step for a stationary target. The intermediate
// position retains momentum so even a reversal starts and ends gently.
function settle(current,lead,goal,step){
 const decay=Math.exp(-step);
 current.lerp(lead,step/(1+step)).lerp(goal,1-(1+step)*decay);
 lead.lerp(goal,1-decay);
}
function penaltyView(p,ball,aspect,zoom,eye,target,tmp){
 // Keep the touchline side of the action at either end. Follow the hands
 // without bobbing with the ball, then pull back as the taker steps away.
 const {phase,phaseT,dir,spotY=.5,refY=spotY}=p;
 const sx=(p.spotX-.5)*105,sz=(spotY-.5)*68;
 const run=phase==='run'?ease(phaseT):phase==='shot'?1:0;
 const opening=phase==='approach'||phase==='pickup'||phase==='carry'||phase==='place';
 const step=opening?0:phase==='retreat'?ease(phaseT):1;
 const framing=Math.max(1,1.6/aspect);
 if(step<1){
  const dx=(p.x-.5)*105-ball.x,dz=(p.y-.5)*68-ball.z;
  const depth=Math.max(1,1.15/aspect)/zoom+Math.hypot(dx,dz)*.23*framing;
  target.set(ball.x+dx*.5,.94,ball.z+dz*.5);
  eye.set(target.x-dir*3.5*depth,1+2.3*depth,target.z+6*depth);
  if(!step)return;
 }
 // Frame the referee and both posts through the signal. Cap the zoom
 // here so a near-side referee remains visible even on narrow screens.
 const spread=framing/Math.min(1,zoom);
 const pan=clamp((refY-spotY)*68,-8,8)*.42*(1-run);
 const tx=sx+dir*(-.6+3.2*run),tz=sz+pan;
 tmp.set(tx,.9,tz);
 if(step===1)target.copy(tmp);else target.lerp(tmp,step);
 tmp.set(tx-dir*(21-5*run)*spread,.9+(5.1-2*run)*spread,tz+(10.8-run-pan)*spread);
 if(step===1)eye.copy(tmp);else eye.lerp(tmp,step);
}
// Frame the real spot, the three-metre run-up and the receiving line.
// Solve the four edges of the viewing cone in pitch metres. This keeps
// both posts visible from either wing even on a narrow touch display.
function deliveryView(k,ball,aspect,zoom,eye,target){
 const x=(k.x-.5)*105,z=(k.y-.5)*68,side=x>0?1:-1,box=side*43;
 const span=Math.max(10,Math.hypot(box-x,z));
 const t=ease(clamp(Math.hypot(ball.x-x,ball.z-z)/span,0,1));
 const tx=box+(x-box)*.49*(1-t),tz=z*.47*(1-t)+ball.z*.26*t;
 target.set(tx,1.14,tz);
 const yaw=-side*(.56+.46*Math.abs(z)/34)*(1-.54*t);
 const ex=Math.sin(yaw),ez=Math.cos(yaw),sin=.45,cos=Math.sqrt(1-sin*sin);
 const h=Math.tan(16*Math.PI/180),w=h*aspect;
 let range=34;
 function include(px,py,pz){
  const dx=px-tx,dz=pz-tz,dy=py-1.14,along=dx*ex+dz*ez;
  range=Math.max(range,along*cos+dy*sin+Math.max(
   Math.abs(dx*ez-dz*ex)/(.88*w),Math.abs(dy*cos-along*sin)/(.83*h)));
 }
 const approachX=(x-box)*(1+3.2/span)*(1-t),approachZ=z*(1+3.2/span)*(1-t);
 include(box+approachX,0,approachZ);include(box+approachX,2,approachZ);
 for(let flank=-1;flank<=1;flank+=2){
  include(side*52.5,2.44,flank*3.66);include(side*52.5,0,flank*3.66);
  include(side*34,0,flank*9);include(side*44,2,flank*10);
 }
 range*=1/Math.min(1+.10*t,zoom);
 eye.set(tx+ex*range*cos,1.14+range*sin,tz+ez*range*cos);
}
export function matchCamera(camera) {
 const aim=vec(), eye=vec(), target=vec(), ball=vec(), projected=vec(), safe=vec(), prev=vec();
 const aimLead=vec(),orbit=vec(),orbitLead=vec(),wanted=vec();
 let currentMode='',end=1,focusX=0,focusZ=0,oldAspect=0,oldZoom=0;
 return function update(frame,mode,dt,reset,zoom=1,celebrate=0) {
  const b=frame.ball,x=b.worldX,z=b.worldZ,aspect=camera.aspect;
  ball.set(x,b.worldY,z);
  const kick=mode==='broadcast'&&frame.freeKick;
  const corner=mode==='broadcast'&&frame.corner;
  const penalty=mode==='broadcast'&&frame.penalty;
  const changed=currentMode!==mode||oldAspect!==aspect||oldZoom!==zoom;
  if(mode==='goal'&&(currentMode!=='goal'||x*end < -19)) {
   end=x<0?-1:1;reset=true;
  }
  reset=reset||changed||Math.hypot(prev.x-x,prev.z-z)>28;
  currentMode=mode;oldAspect=aspect;oldZoom=zoom;prev.copy(ball);
  if(!reset&&!dt)return;
  const follow=mode==='follow',wide=mode==='wide',behind=mode==='goal';
  const limit=follow?.65:1.8;
  focusX=reset?x:clamp(focusX,x-limit,x+limit);
  focusZ=reset?z:clamp(focusZ,z-limit*.7,z+limit*.7);
  const fov=wide?48:behind?40:follow?34.5:32;
  const fit=Math.max(1,1.6/aspect)/(wide?1:zoom);
  if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
  if(wide){
   eye.set(0,78*fit,50*fit);target.set(0,0,0);
  }else if(penalty){
   penaltyView(penalty,ball,aspect,zoom,eye,target,safe);
  }else if(mode==="broadcast"&&frame.chip){
   // Keep the runner, keeper and crossbar in one low sideline shot.
   // Anchor on the release so the camera doesn't chase the rising ball.
   const sx=(frame.chip.x-.5)*105,sz=(frame.chip.y-.5)*68;
   const end=sx>0?52.5:-52.5,scale=Math.max(1,1.6/aspect)/Math.min(1,zoom);
   const depth=Math.max(22,Math.abs(end-sx)*1.34)*scale;
   target.set((sx+end)*.5,1.3,sz*.45);
   eye.set(target.x-Math.sign(end)*depth*.36,1.3+depth*.29,target.z+depth);
  }else if(mode==="broadcast"&&frame.delivery){
   deliveryView(frame.delivery,ball,aspect,zoom,eye,target);
  }else if(corner){
   // Start above the touchline with both posts and the run-up in frame.
   // Swing in the same direction as the cross, without flipping ends when
   // the kick is taken at the far flag.
   const side=corner.x>.5?1:-1,near=corner.y>.5;
   const travel=clamp(Math.abs(z-(corner.y-.5)*68)/32,0,1);
   const u=travel*travel*(3-2*travel);
   // Cap close-ups only until the ball leaves the flag. Restore the
   // selected zoom continuously as the cross travels into the area.
   const spread=fit*(1-.19*u)*(1+Math.max(0,zoom/(near?1.025:1.1)-1)*(1-u));
   target.set(side*(44-2*u),1,(near?17:-11)*(1-u)+z*.28*u);
   eye.set(target.x-side*((near?41:42)-20*u)*spread,22*spread,
    target.z+((near?31:18)*(1-u)+42*u)*spread);
  }else if(kick){
   // Keep the run-up, the wall and both posts in the same shot. Track
   // the original spot through impact instead of panning with the strike.
   const sx=(kick.x-.5)*105,sz=(kick.y-.5)*68;
   const goalX=sx>0?52.5:-52.5,dist=Math.hypot(goalX-sx,sz);
   const dx=(goalX-sx)/dist,dz=-sz/dist,side=Math.sign(dx);
   const depth=fit*(26+Math.max(0,dist-20)*.42),offset=side*depth*.62;
   target.set(sx+dx*dist*.39,.85,sz+dz*dist*.39);
   eye.set(target.x-dx*depth-dz*offset,9.5*fit,target.z-dz*depth+dx*offset);
  }else if(behind){
   // Stay behind one end through turnovers around halfway. Cut to the other
   // goal only after the build-up has crossed firmly into its final third.
   const attackX=clamp(end*focusX,-20,46),depth=Math.max(0,(attackX-25)/21);
   const centerZ=focusZ*(.80-.15*depth);
   target.set(end*attackX,.7,centerZ);
   eye.set(end*(attackX+30*fit),15*fit+depth*2,centerZ*.84+3);
  }else if(follow){
   const tx=clamp(focusX,-46,46),tz=clamp(focusZ*.85,-28,28);
   eye.set(tx*.94,10.2*fit,tz+22.3*fit);target.set(tx,.75,tz);
  }else{
   // Longer lens and a lower camera show the receiving runs behind the ball.
   const tx=clamp(focusX*.86,-37,37),tz=clamp(focusZ*.67,-20,21);
   target.set(tx,.7,tz);
   eye.set(tx*.78,19.8*fit,37.8*fit+tz*.90);
  }
  // Give aerial passes headroom without losing sight of the landing area.
  if(!wide){
   // Keep the horizon steady on lofted passes. Let the ball move within
   // the frame first, then make room for the highest arcs.
   const lift=Math.min(5,Math.max(0,ball.y-2.5));
   eye.y+=lift*(corner?.46:mode==='broadcast'?.54:.70);
   target.y+=lift*.38;
  }
  if(celebrate&&!behind&&!wide){
   // Hold the original tracking shot through the slide. Once the group
   // gathers, move to eye level without changing the wide or goal lens.
   const together=frame.huddle||0;
   eye.lerp(safe.set(x,3.85*fit+(1.78-3.85*fit)*together,z+(12.2-8.46*together)*fit),celebrate);
   target.lerp(safe.set(x,1.03+.37*together,z),celebrate);
  }
  // Travel around the action for set pieces. A straight chord between
  // opposing camera positions would push in, whip round and pull out again.
  // Track play faster than the orbit, especially on the close follow lens.
  const dx=eye.x-target.x,dz=eye.z-target.z;
  const yaw=Math.atan2(dx,dz);
  wanted.set(reset?yaw:orbit.x+Math.atan2(Math.sin(yaw-orbit.x),Math.cos(yaw-orbit.x)),eye.y-target.y,Math.hypot(dx,dz));
  if(reset){
   aim.copy(target);aimLead.copy(target);orbit.copy(wanted);orbitLead.copy(wanted);
   camera.position.copy(eye);
  }else{
   const seconds=Math.min(.08,dt);
   // A distant taker and the penalty spot must both enter the frame
   // promptly. Limit the yaw lead separately for large changes of axis.
   const distant=penalty?.phase==='approach'&&Math.hypot((penalty.x-.5)*105-x,(penalty.y-.5)*68-z)>16;
   const rate=distant?12:follow?10:6;
   settle(aim,aimLead,target,seconds*(distant?12:follow?13:9));
   wanted.x=orbitLead.x+clamp(wanted.x-orbitLead.x,-1.5/rate,1.5/rate);
   settle(orbit,orbitLead,wanted,seconds*rate);
   camera.position.set(Math.sin(orbit.x)*orbit.z,orbit.y,Math.cos(orbit.x)*orbit.z).add(aim);
  }
  camera.lookAt(aim);camera.updateMatrixWorld();
  if(wide)return;
  // Guard rails handle fast switches of play, deep corners and 4x playback.
  // Project then lift the outer safe region back into pitch space, translating
  // both eye and target. The simulation and ball position are never adjusted.
  // A sudden restart can put the ball behind the interpolated camera.
  // Cut to the current rig before projecting so the pitch ray faces forward.
  if(safe.copy(ball).applyMatrix4(camera.matrixWorldInverse).z>=-camera.near){
   camera.position.copy(eye);aim.copy(target);aimLead.copy(target);
   orbit.copy(wanted);orbit.x=yaw;orbitLead.copy(orbit);
   camera.lookAt(aim);camera.updateMatrixWorld();
  }
  projected.copy(ball).project(camera);
  if(ball.y>2&&(Math.abs(projected.x)>.76||Math.abs(projected.y)>.7)){
   // A high ball can rise above the eye. Correct in the image plane at
   // positive depth, avoiding a ray intersection behind the camera.
   const depth=Math.max(12,-safe.copy(ball).applyMatrix4(camera.matrixWorldInverse).z);
   const halfHeight=depth*Math.tan(camera.fov*Math.PI/360);
   safe.set(clamp(projected.x,-.76,.76)*halfHeight*aspect,clamp(projected.y,-.7,.7)*halfHeight,-depth).applyMatrix4(camera.matrixWorld);
   safe.subVectors(ball,safe);aim.add(safe);camera.position.add(safe);camera.updateMatrixWorld();
  }else if(Math.abs(projected.x)>.76||Math.abs(projected.y)>.7){
   safe.set(clamp(projected.x,-.76,.76),clamp(projected.y,-.7,.7),projected.z).unproject(camera);
   safe.sub(camera.position);
   if(safe.y<-.0001){
    safe.multiplyScalar((ball.y-camera.position.y)/safe.y).add(camera.position);
    safe.subVectors(ball,safe);safe.y=0;aim.add(safe);camera.position.add(safe);camera.updateMatrixWorld();
   }
  }
  // Keep both ends of the sightline in the same coordinate space.
  // Updating only the eye would introduce a reverse pan on the next tick.
  if(follow&&b.carrierId){
   const owner=frame.players?.find(p=>p.id===b.carrierId);
   if(owner&&Math.hypot(owner.worldX-x,owner.worldZ-z)<4){
    projected.set(owner.worldX,1.95,owner.worldZ).project(camera);
    if(Math.abs(projected.x)>.8||Math.abs(projected.y)>.74){
     safe.set(clamp(projected.x,-.8,.8),clamp(projected.y,-.74,.74),projected.z).unproject(camera);
     projected.unproject(camera).sub(safe);
     aim.add(projected);camera.position.add(projected);camera.updateMatrixWorld();
    }
   }
  }
 };
}
