// A broadcast cutaway. Sampled from elapsed presentation time, never match RNG.
import {THREE as T,cloneSkeleton} from './3d-test/vendor/three-runtime.mjs';
import {contactPose,resetContact} from './contact-pose.mjs?v=recovery17-duel26-tackle38-contact54-step56-boot57-head58-lens59';
const ease=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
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
 for(const s of [-1,1]){
  box(bed,steel,s*.304,0,0,.035,.05,2.82);
  for(const k of [-1,1])box(bed,0x172838,s*.304,0,k*1.31,.049,.06,.24);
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
 function render(c,players,camera,renderer,ball,ground){
  const {event,point,opponent,severe}=c,t=c.ms/1000;
  const player=players.find(a=>a.id===event.playerId);
  if(!player)return false;
  const rival=players.find(a=>a.id===opponent);
  const near=!!rival&&t<2.3;
  const lift=severe?ease(4.8,5.58,t):0,leave=ease(5.6,6.15,t);
  const travel=severe?Math.max(0,t-5.6)*1.48*leave:0;
  // Cut to the touchline after the assessment, keeping the same screen direction.
  const exit=severe&&t>=5.6,sign=point.y>.5?1:-1;
  unit.rotation.y=sign>0?0:Math.PI;
  unit.position.set(T.MathUtils.clamp((point.x-.5)*105,-46,46),0,sign*(exit?32.15:Math.min(29,Math.abs(point.y-.5)*68)));
  const start=ease(0,.78,t),pain=ease(.78,1.43,t)*(severe?1:1-ease(3.76,4.54,t));
  const up=severe?0:ease(3.84,4.85,t),limp=severe?0:ease(4.85,5.22,t);
  const arrive=ease(.86,2.95,t),lower=ease(2.65,3.38,t);
  const height=.07+.69*(lift+1-lower)+.014*leave*Math.sin(11*t);
  const z=travel+1.45*(start-1)+limp*Math.max(0,t-4.85)*.96;
  patient.skin.material=player.skin.material;
  patient.skin.geometry=player.shapes.high;
  const scale=player.shape.scale;
  patient.avatar.scale.setScalar(scale);
  if(patient.look!==player.look){fitHair(patient,player.look);patient.look=player.look;}
  stride(patient,0,z,0,t,limp*.75,(1-start)*.82);
  const age=Math.min(.49,Math.max(0,t-.26))+.78*up;
  contactPose(patient,{kind:'slide',offenderFall:1,leadLeft:false,age},true,false,scale);
  if(pain){
   const flat=severe?ease(3.45,4.55,t):0,clutch=(1-flat)*(.94+.06*Math.sin(6*t));
   const sit=1-flat,rise=severe?0:ease(3.58,4.34,t);
   const lean=-1.57+sit*(1.24+.61*rise);
   bend(patient,'pelvis',lean,pain,.035*clutch);
   bend(patient,'spine',.32*clutch,pain);bend(patient,'head',.08+.14*clutch,pain);
   bend(patient,'chest',.065*clutch,pain);
   for(const s of [-1,1]){
    const side=s>0?'L':'R',k=s>0?clutch:.09*clutch;
    // World pitch of each leg segment. Subtract the parent rotation
    // so leaning into the knee doesn't pull the heel off the pitch.
    const thigh=1.57+sit*(s>0?-.53+.31*rise:.09-.46*rise);
    const shin=1.57+sit*(s>0?.98+.36*rise:.21+1.22*rise);
    const toe=.24+sit*(s>0?1.55-.09*rise:.46+.87*rise);
    bend(patient,'thigh'+side,thigh-lean,pain,.065*s);
    bend(patient,'shin'+side,shin-thigh,pain);
    bend(patient,'foot'+side,toe-shin,pain);
    bend(patient,'upper_arm'+side,Math.PI-.12-(s>0?.68:-.34)*clutch,pain,.17*s);
    bend(patient,'forearm'+side,-.12-.17*k,pain,-.26*s*clutch);
   }
   patient.root.updateMatrixWorld(true);
   const hip=patient.bones.pelvis.matrixWorld.elements[13];
   const support=scale*(.128-.027*clutch+.26*rise*rise)+(severe?ease(3.55,4.45,t)*(height+.05):0);
   patient.root.position.y+=(support-hip)*pain;
  }
  if(pain&&!severe){
   plant('L',pain,sign);plant('R',pain,sign);
  }
  patient.shade.scale.y=.29+.61*pain*(severe?ease(3.45,4.55,t):0);
  other.root.visible=other.shade.visible=near;
  if(near){
   other.skin.material=rival.skin.material;
   other.skin.geometry=rival.shapes.high;
   other.avatar.scale.setScalar(rival.shape.scale);
   if(other.look!==rival.look){fitHair(other,rival.look);other.look=rival.look;}
   stride(other,.44+1.5*ease(.38,1.45,t),.14-3.1*t,-2.93,t,0,1);
  }
  bed.visible=bedShadow.visible=severe&&t>.86;
  bed.position.set(-(.81+7*(1-arrive))*(1-ease(3.48,4.37,t)),height,travel);
  bedShadow.position.set(bed.position.x,.012,travel);
  for(let i=0;i<2;i++){
   const a=staff[i],s=i===0?1:-1;
   const run=severe?arrive:ease(.92+i*.19,2.86+i*.19,t),kneel=ease(2.65+i*.13,3.3+i*.13,t)*(1-ease(severe?4.8:3.85,severe?5.58:4.76,t));
   const ready=severe?ease(3.35,4.62,t):0;
   a.root.visible=a.shade.visible=t>.86;
   const x=severe?bed.position.x:(-.69-(1-run)*7),dz=s*(severe?1.29:.57);
   stride(a,x,dz+travel+limp*Math.max(0,t-4.85)*.96,severe?(1-ready)*(1.57+s*.82):(Math.PI/2+s*.52)*(1-limp),t,leave+limp,1-run);
   a.root.position.y-=.45*kneel;
   bend(a,'pelvis',.04,severe?1:kneel);
   bend(a,'spine',.34,kneel);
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
  const visible=players.map(p=>p.root.visible),showBall=ball.visible,showGround=ground.visible;
  players.forEach(p=>p.root.visible=false);ball.visible=ground.visible=false;unit.visible=true;
  lens.aspect=camera.aspect;lens.updateProjectionMatrix();
  const dist=Math.max(4.6,(severe?6.85:4.7-1.66*ease(.58,1.72,t))/lens.aspect)+(exit?1.15:0);
  lens.position.set(unit.position.x+sign*dist,exit?2.06:2.45,unit.position.z+sign*(.85+travel*.8));
  lens.lookAt(unit.position.x-.17*sign,exit?.96:.68,unit.position.z+sign*(travel*.75+z*.18));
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
