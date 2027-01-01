// A broadcast cutaway. Sampled from elapsed presentation time, never match RNG.
import {THREE as T,cloneSkeleton} from './3d-test/vendor/three-runtime.mjs';
import {poseShoulders} from './shoulder-rig.mjs?v=live08-shoulder1-elbow2-hands3-collar4-shirt5-arms6-grip7b-nails8-pad9-flex10-drape11-sidechest1';
import {contactPose,resetContact} from './contact-pose.mjs?v=flow18-recovery17-duel26-tackle38-contact54-step56-boot57-head58-lens59';
const ease=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
// Integral of smoothstep velocity. Multiplying distance by ease overshoots
// walking speed in the middle of the first step.
function walkDistance(age,ramp,speed){
 const u=T.MathUtils.clamp(age/ramp,0,1);
 return speed*(ramp*u*u*u*(1-.5*u)+Math.max(0,age-ramp));
}
const turn=new T.Quaternion(),angles=new T.Euler();
function bend(actor,name,x,w,z=0){
 const bone=actor.bones[name];
 bone.quaternion.slerp(turn.setFromEuler(angles.set(x,0,z)),w);
}
export function medicalUnit(scene,template,geometry,clips,init,uniform,collect,fitHair){
 const unit=new T.Group(),bed=new T.Group(),lens=new T.PerspectiveCamera(35,1,.08,240);
 scene.add(unit);unit.add(bed);unit.visible=false;
 const cube=collect(new T.BoxGeometry()),disk=collect(new T.CircleGeometry(1,20));
 const shade=collect(new T.MeshBasicMaterial({color:0x102218,transparent:true,opacity:.22,depthWrite:false}));
 function shadow(x,z){
  const mesh=new T.Mesh(disk,shade);mesh.rotation.x=-Math.PI/2;mesh.scale.set(x,z,1);unit.add(mesh);return mesh;
 }
 function box(parent,color,x,y,z,w,h,d){
  const mesh=new T.Mesh(cube,collect(new T.MeshLambertMaterial({color})));
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);
 }
 const steel=0xc1d2d6,orange=0xff711e;
 box(bed,orange,0,0,0,.63,.078,2.06);
 box(bed,0x223847,0,.046,0,.54,.028,1.98);
 box(bed,0x334b65,0,.083,-.747,.39,.057,.32);
 for(const s of [-1,1]){
  box(bed,steel,s*.304,0,0,.035,.05,2.82);
  for(const k of [-1,1]){
   box(bed,steel,s*.304,.092,k*1.21,.032,.19,.032);
   box(bed,0x172838,s*.304,.18,k*1.31,.049,.054,.24);
  }
 }
 // A material array draws only the indexed groups of its matching mesh.
 // The standard LOD has no face groups. Never mix the two layouts.
 function dress(actor,source){
  const mesh=source.skin.geometry,materials=source.skin.material;
  const portrait=Array.isArray(materials)&&mesh.groups.length>0&&
   mesh.groups.every(g=>materials[g.materialIndex]);
  actor.skin.geometry=portrait?mesh:source.shapes.high;
  actor.skin.material=portrait?materials:source.standardMaterial;
 }
 function actor(){
  const root=new T.Group(),avatar=cloneSkeleton(template),bones={};let skin;
  init(avatar);root.add(avatar);unit.add(root);
  avatar.traverse(o=>{
   if(o.isBone)bones[o.name]=o;
   if(o.isSkinnedMesh){skin=o;o.geometry=geometry;o.material=uniform;o.frustumCulled=false;o.userData.careerAvatar=true;}
  });
  const mixer=new T.AnimationMixer(avatar),gaits=['Idle','Walk','Jog'].map(n=>mixer.clipAction(clips[n]).play());
  const rest=Object.values(bones).map(b=>[b,b.quaternion.clone()]);
  return {root,avatar,bones,skin,mixer,gaits,rest,shade:shadow(.33,.29)};
 }
 const patient=actor(),other=actor(),staff=[actor(),actor()],actors=[patient,other,...staff];
 const bedShadow=shadow(.4,1.12);
 const pads=[shadow(.095,.139),shadow(.095,.139)],localFoot=new T.Vector3();
 // Measure heel and toe on the posed foot, in pitch space. Correct the
 // knee first, so the planted leg does not drag the pelvis off the turf.
 function plant(side,weight,signOfView){
  const ankle=patient.bones['foot'+side],shin=ankle.parent;
  ankle.updateWorldMatrix(true,false);
  const m=ankle.matrixWorld.elements,scale=patient.avatar.scale.x;
  const floor=Math.min(m[13]-.022*m[5]+.025*m[9]-.013*scale,
   m[13]+.068*m[5]+.139*m[9]-.005*scale,m[13]+.225*m[5]+.012*m[9]-.008*scale);
  const lever=m[14]-shin.matrixWorld.elements[14];
  if(Math.abs(lever)>.065)shin.rotateX(T.MathUtils.clamp((floor-.008)*signOfView/lever,-.14,.14)*weight);
 }

 function stride(a,x,z,yaw,t,walk,jog=0){
  resetContact(a);
  for(const [bone,q] of a.rest)bone.quaternion.copy(q);
  a.root.position.set(x,.006,z);a.root.rotation.y=yaw;
  a.shade.position.set(x,.014,z);
  a.gaits.forEach((g,i)=>{g.time=(t*(i===2?1.48:1.12))%g.getClip().duration;g.setEffectiveWeight([1-walk-jog,walk,jog][i]);});
  a.mixer.update(0);
  for(const [bone,q] of a.rest)q.copy(bone.quaternion);
 }
 // Solve a two-link arm towards a palm contact in world space.
 // Keep the elbow outside the rib cage and never stretch the skeleton.
 const vec=()=>new T.Vector3(),target=vec(),axis=vec(),pole=vec(),elbow=vec(),origin=vec(),dir=vec(),from=vec();
 const delta=new T.Quaternion(),neutral=new T.Quaternion();
 function aim(joint,child,point,w){
  joint.parent.worldToLocal(dir.copy(point)).sub(joint.position).normalize();
  from.copy(child.position).normalize().applyQuaternion(joint.quaternion);
  joint.quaternion.premultiply(delta.setFromUnitVectors(from,dir).slerp(neutral,1-w));
 }
 function reach(a,side,point,w){
  if(w<=0)return;
  const upper=a.bones['upper_arm'+side],fore=a.bones['forearm'+side],hand=a.bones['hand'+side];
  upper.getWorldPosition(origin);
  axis.copy(point).sub(origin);
  const s=a.avatar.scale.x,l=fore.position.length()*s,r=(hand.position.length()+.062)*s;
  const d=T.MathUtils.clamp(axis.length(),Math.abs(l-r)+.02,l+r-.002);
  axis.normalize();
  pole.set(side==='L'?1:-1,-.64,-.28).applyQuaternion(a.root.quaternion).applyQuaternion(unit.quaternion);
  pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  const along=(d*d+l*l-r*r)/(2*d);
  elbow.copy(origin).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,l*l-along*along)));
  aim(upper,fore,elbow,w);
  aim(fore,hand,point,w);
  hand.quaternion.slerp(neutral,w*.85);
 }
 function render(c,players,camera,renderer,ball,ground){
  const {event,point,opponent,severe}=c,t=c.ms/1000;
  const player=players.find(a=>a.id===event.playerId);
  if(!player)return false;
  const rival=players.find(a=>a.id===opponent);
  const near=!!rival&&t<2.3;
  const lift=severe?ease(4.8,5.58,t):0,leave=ease(5.6,6.15,t);
  const travel=severe?walkDistance(t-5.6,.55,1.48):0;
  const assist=severe?0:ease(3.34,4.58,t),walk=severe?0:ease(4.78,5.25,t);
  const step=2*Math.PI*1.12*t,flinch=ease(.46,1.12,t)*(1-ease(2.75,3.6,t));
  const wince=flinch*(.55+.45*Math.cos(7*(t-1.35)));
  const transfer=severe?ease(3.38,3.83,t)*(1-ease(4.25,4.64,t)):0;
  // Cut to the touchline after the assessment, keeping the same screen direction.
  const exit=severe&&t>=5.6,sign=point.y>.5?1:-1;
  unit.rotation.y=sign>0?0:Math.PI;
  unit.position.set(T.MathUtils.clamp((point.x-.5)*105,-46,46),0,sign*(exit?32.15:Math.min(29,Math.abs(point.y-.5)*68)));
  const start=ease(0,.78,t),pain=ease(.57,1.23,t)*(severe?1:1-ease(3.76,4.54,t));
  const up=severe?0:ease(3.84,4.85,t);
  const arrive=ease(.86,2.95,t),lower=ease(2.65,3.38,t);
  const height=.07+.69*(lift+1-lower)+.017*leave*Math.sin(step*2);
  const z=travel+1.45*(start-1)+(severe?0:walkDistance(t-4.78,.47,.88));
  dress(patient,player);
  const scale=player.shape.scale;
  patient.avatar.scale.setScalar(scale);
  if(patient.look!==player.look){fitHair(patient,player.look);patient.look=player.look;}
  patient.avatar.rotation.z=0;
  stride(patient,0,z,0,t,walk*.87,(1-start)*.82);
  const age=Math.min(.49,Math.max(0,t-.19))+.78*up;
  contactPose(patient,{kind:'slide',offenderFall:1,leadLeft:false,age},true,false,scale);
  if(pain){
   const flat=severe?ease(3.45,4.55,t):0,clutch=(1-flat)*(.94+.06*Math.sin(6*t));
   const sit=1-flat,rise=severe?0:ease(3.58,4.34,t);
   const lean=-1.57+sit*(1.24+.61*rise);
   bend(patient,'pelvis',lean,pain,.035*clutch);
   bend(patient,'spine',.39*clutch+.15*wince,pain);bend(patient,'head',.10+.17*clutch+.19*wince,pain,-.09*wince);
   bend(patient,'chest',.09*clutch+.08*wince,pain,.09*clutch);
   for(const s of [-1,1]){
    const side=s>0?'L':'R',k=s>0?clutch:.09*clutch;
    // World pitch of each leg segment. Subtract the parent rotation
    // so leaning into the knee doesn't pull the heel off the pitch.
    const thigh=1.57+sit*(s>0?-.59-.09*wince+.37*rise:.09-.46*rise);
    const shin=1.57+sit*(s>0?1.06+.09*wince+.28*rise:.21+1.22*rise);
    const toe=.24+sit*(s>0?1.55-.09*rise:.46+.87*rise);
    bend(patient,'thigh'+side,thigh-lean,pain,.065*s);
    bend(patient,'shin'+side,shin-thigh,pain);
    bend(patient,'foot'+side,toe-shin,pain);
    bend(patient,'upper_arm'+side,Math.PI-.12-(s>0?.68:-.34)*clutch,pain,.17*s);
    bend(patient,'forearm'+side,-.12-.17*k,pain,-.26*s*clutch);
   }
   patient.root.updateMatrixWorld(true);
   const hip=patient.bones.pelvis.matrixWorld.elements[13];
   const support=scale*(.128-.027*clutch+.26*rise*rise)+(severe?ease(3.55,4.45,t)*(height+.065)+.16*transfer:0);
   patient.root.position.y+=(support-hip)*pain;
  }
  if(pain&&!severe){
   plant('L',pain,sign);plant('R',pain,sign);
  }
  const hold=ease(.52,1.06,t)*(1-ease(3.18,3.86,t));
  if(hold){
   for(const side of ['L','R']){
    patient.bones.shinL.getWorldPosition(target);
    target.x+=sign*(side==='L'?.069:-.069)*scale;
    target.y+=.042*scale;
    target.z+=.035*sign*scale;
    reach(patient,side,target,side==='L'?hold:hold*ease(.83,1.38,t));
   }
  }
  if(assist){
   patient.bones.spine.rotateZ(-.09*assist-.046*walk*Math.sin(step));
   patient.bones.head.rotateX(.24*assist+.07*walk*Math.sin(step));
   patient.bones.shinL.rotateX(.24*walk*(.6+.4*Math.sin(step)));
   patient.root.position.y-=walk*.027*(1+Math.sin(step));
  }
  patient.avatar.rotation.z=transfer*.17;
  patient.shade.scale.y=.29+.61*pain*(severe?ease(3.45,4.55,t):0);
  other.root.visible=other.shade.visible=near;
  if(near){
   dress(other,rival);
   other.avatar.scale.setScalar(rival.shape.scale);
   if(other.look!==rival.look){fitHair(other,rival.look);other.look=rival.look;}
   stride(other,.44+1.5*ease(.38,1.45,t),.14-3.1*t,-2.93,t,0,1);
  }
  bed.visible=bedShadow.visible=severe&&t>.86;
  bed.position.set(-(.81+7*(1-arrive))*(1-ease(3.73,4.32,t)),height,travel);
  bedShadow.position.set(bed.position.x,.012,travel);
  for(let i=0;i<2;i++){
   const a=staff[i],s=i===0?1:-1;
   const run=severe?arrive:ease(.92+i*.19,2.86+i*.19,t),kneel=ease(2.65+i*.13,3.3+i*.13,t)*(1-ease(severe?4.8:3.85,severe?5.58:4.76,t));
   const ready=severe?ease(3.35,4.62,t):0;
   a.root.visible=a.shade.visible=t>.86;
   const x=severe?bed.position.x:-(1-run)*7-s*(.62-.16*assist),dz=s*(severe?1.29:.40*(1-assist));
   const facing=s*(Math.PI/2+.47*s)*(1-assist);
   stride(a,x,dz+z*assist+travel,severe?(1-ready)*(1.57+s*.82):facing,t+s*.045*(leave+walk),leave+walk,1-run);
   a.root.position.y-=.45*kneel;
   bend(a,'pelvis',.04,severe?1:kneel);
   bend(a,'spine',severe?.77:.34,kneel);
   if(severe)a.root.position.z-=.31*kneel*Math.cos(a.root.rotation.y);
   else{
    a.bones.head.rotateX(.21*kneel+.12*assist);
    a.bones.head.rotateY(s*(.37*kneel+.31*assist));
   }
   for(const k of [-1,1]){
    const side=k>0?'L':'R';
    const down=k===s;
    bend(a,'thigh'+side,down?2.89:1.39,kneel);
    bend(a,'shin'+side,down?1.85:1.76,kneel);
    bend(a,'foot'+side,down?-1.40:-1.58,kneel);
    bend(a,'upper_arm'+side,Math.PI-.65*kneel,severe?1:kneel,.12*k);
    bend(a,'forearm'+side,-.18-.45*kneel,severe?1:kneel);
   }
  }
  // Shoulder support crosses over as the patient regains his feet.
  // On the stretcher keep all four palms with the moving grips.
  for(let i=0;i<2;i++){
   const a=staff[i],s=i===0?1:-1;
   if(!a.root.visible)continue;
   if(severe){
    for(const k of [-1,1]){
     target.set(k*.304,.18,s*1.31);
     bed.localToWorld(target);
     reach(a,k>0?'L':'R',target,ease(.86,1.52,t));
    }
   }else{
    const inside=s>0?'L':'R',outside=s>0?'R':'L';
    const examine=ease(2.64,3.28,t)*(1-ease(3.36,3.91,t));
    patient.bones[i?'shinL':'upper_armR'].getWorldPosition(target);
    reach(a,inside,target,examine);
    patient.bones['upper_arm'+outside].getWorldPosition(target);
    target.y-=.095;
    reach(a,inside,target,assist);
    a.bones['upper_arm'+inside].getWorldPosition(target);
    target.x-=s*sign*.26;target.y+=.055;target.z+=sign*.075;
    reach(patient,outside,target,ease(3.7,4.68,t));
   }
  }
  for(const actor of actors)if(actor.root.visible)poseShoulders(actor);
  const visible=players.map(p=>p.root.visible),showBall=ball.visible,showGround=ground.visible;
  players.forEach(p=>p.root.visible=false);ball.visible=ground.visible=false;unit.visible=true;
  lens.aspect=camera.aspect;lens.updateProjectionMatrix();
  const dist=Math.max(4.6,(severe?6.85:4.7-1.66*ease(.58,1.72,t))/lens.aspect)+(exit?1.15:0);
  // Swing towards the approaching trio so neither attendant hides the patient.
  const arc=severe?0:ease(1.85,4.62,t);
  const angle=.18+1.14*arc,follow=severe?travel*.94:z*arc;
  const aimX=unit.position.x-sign*.17*(1-arc),aimZ=unit.position.z+sign*follow;
  lens.position.set(aimX+sign*dist*Math.cos(angle),exit?2.06:2.45-.56*arc,aimZ+sign*dist*Math.sin(angle));
  lens.lookAt(aimX,exit?.96:.68+.22*assist,aimZ);
  unit.updateMatrixWorld(true);
  pads.forEach((pad,i)=>{
   pad.visible=pain>.05&&(!severe||t<3.45);
   if(!pad.visible)return;
   const ankle=patient.bones[i?'footR':'footL'];
   localFoot.set(0,.064,.05).applyMatrix4(ankle.matrixWorld);
   unit.worldToLocal(localFoot);
   pad.position.set(localFoot.x,.015,localFoot.z);
   const contact=1-ease(.11,.26,localFoot.y);
   pad.scale.set(.093*contact,.138*contact,1);
  });
  try{renderer.render(scene,lens);}
  finally{unit.visible=false;players.forEach((p,i)=>p.root.visible=visible[i]);ball.visible=showBall;ground.visible=showGround;}
  return true;
 }
 return {render,dispose(){for(const a of actors){a.mixer.stopAllAction();a.skin.skeleton.dispose();}}};
}
