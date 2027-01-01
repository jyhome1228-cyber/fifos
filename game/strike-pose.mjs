// Last layer over the sampled kick. All timings are simulation seconds.
import {THREE as T} from './3d-test/vendor/three-runtime.mjs';
const {clamp,smoothstep}=T.MathUtils;
const ramp=(a,b,t)=>smoothstep(t,a,b);
const axis=new T.Vector3(1,0,0),q=new T.Quaternion(),toe=new T.Vector3();
const rigCache=new WeakMap();
function bind(slot){
 const nodes=['thighR','shinR','footR','thighL','shinL','footL','spine','chest','upper_armR','upper_armL','head'].map(n=>slot.avatar.getObjectByName(n));
 const rig={nodes,base:nodes.map(n=>n.quaternion.clone()),start:new T.Vector3(),used:false};
 rigCache.set(slot,rig);
 return rig;
}
export function resetStrike(slot){
 const r=rigCache.get(slot);
 if(!r?.used)return;
 for(let i=0;i<r.nodes.length;i++)r.nodes[i].quaternion.copy(r.base[i]);
 slot.root.position.copy(r.start);r.used=false;
}
export function strikePose(slot,strike,duel,scale,plantIK=false){
 resetStrike(slot);
 // A shot preview can arrive while the player is still selling a fake.
 // Blend back into the real wind-up before its final plant.
 const fake=duel?.fakeFoot&&(!strike||strike.age<-.20)?duel.fakeFoot:null;
 const mix=fake&&strike?1-ramp(-.35,-.20,strike.age):1;
 const pass=strike?.kind==='pass';
 if(!fake&&(!strike||strike.header||strike.volley||strike.restart||pass&&!strike.through))return;
 const t=fake?duel.age-.245:strike.age;
 if(!Number.isFinite(t)||t<=(fake?-.245:-.39)||t>=.435)return;
 const rig=rigCache.get(slot)||bind(slot),j=rig.nodes;
 rig.used=true;rig.start.copy(slot.root.position);
 for(let i=0;i<j.length;i++)rig.base[i].copy(j[i].quaternion);
 const sign=(fake||strike.foot)==='L'?-1:1,k=sign<0?3:0,s=3-k;
 const plantTime=fake&&strike?strike.age+(t-strike.age)*mix:t;
 const brace=ramp(fake&&!strike?-.245:pass?-.23:-.31,-.085,plantTime)*(1-ramp(.048,pass?.20:.28,plantTime));
 const load=ramp(fake?-.245:-.39,-.17,t)*(1-ramp(-.14,.004,t));
 const follow=mix*ramp(-.018,.125,t)*(1-ramp(.16,.435,t));
 // The hip turns first. The shin and chest finish later, especially
 // when driving across goal after a sprint.
 const recoil=mix*ramp(.015,.158,t)*(1-ramp(.17,.435,t));
 const power=!!(strike?.longRange||strike?.farDrive);
 const curl=!!strike?.curl;
 const bend=(power?.18:pass?.078:.128)*brace;
 // Split the knee bend between hip and ankle to keep the sole flat.
 if(!plantIK){j[s].rotateX(-bend);j[s+1].rotateX(bend*2);j[s+2].rotateX(-bend);}
 // The grounded shot clip has already leaned the avatar and shifted
 // the hip over the stud. Counterbalance the chest during compression,
 // then let the shoulders travel across as the support heel lifts.
 const counter=plantIK&&!fake&&!pass?ramp(-.25,-.115,t)*(1-ramp(-.035,.105,t)):0;
 j[6].rotateZ(sign*(counter*(power?.085:.061)-brace*(curl?.105:.057)));
 j[7].rotateY(sign*((power?.255:.14)*load-(curl?.32:.155)*follow));
 if(!plantIK)j[sign>0?9:8].rotateZ(-sign*(brace*(power?.27:.15)+.13*follow));
 j[10].rotateY(sign*(.16*recoil-.09*load));
 if(!fake&&!pass){
  j[7].rotateX((strike.farDrive?.115:curl?.046:.028)*recoil);
  j[6].rotateZ(sign*(curl?.115:.065)*recoil);
  j[10].rotateX(-.065*recoil);
 }
 if(fake){
  // A checked swing never samples the impact frame. Tuck the heel,
  // arrest the shin and open the instep into the selected exit.
  const check=mix*ramp(-.245,-.11,t)*(1-ramp(.055,.29,t));
  const hook=mix*ramp(-.095,.055,t)*(1-ramp(.07,.34,t));
  const cut=mix*ramp(-.015,.16,t)*(1-ramp(.17,.41,t));
  j[k].quaternion.slerp(q.setFromAxisAngle(axis,Math.PI+.33-.92*hook),check*.89);
  j[k+1].quaternion.slerp(q.setFromAxisAngle(axis,1.48-1.02*hook),check);
  j[k+2].quaternion.slerp(q.setFromAxisAngle(axis,-1.72),check);
  j[k+2].rotateY(-duel.exit*(.47*hook+.27*cut));
  // Keep looking down the shooting line until the shin checks. Open
  // the shoulders after the ankle, counterbalancing the first exit step.
  j[sign>0?9:8].rotateZ(-sign*(.18*check+.10*cut));
  j[7].rotateX(.19*hook);
  j[6].rotateZ(duel.exit*(.13*check-.20*hook-.13*cut));
  j[10].rotateY(-duel.exit*(.15*check-.19*cut));
  j[7].rotateY(duel.exit*(.13*hook+.24*cut));
 }
 if(!fake&&pass){
  // Ground split passes open the ankle and push straight through.
  // The lofted version gets its scoop from the underlying kick.
  const open=strike.loft?.14:.42;
  j[k].rotateX(.095*load-(strike.loft?.11:.045)*follow);
  j[k+2].rotateY(sign*open*brace);
  j[k+1].rotateX((strike.loft?.14:.042)*recoil);
  j[7].rotateY(sign*(strike.loft?.08:.14)*recoil);
  j[k+2].rotateX((strike.loft?-.09:.05)*recoil);
  j[6].rotateX((strike.loft?-.11:.085)*brace);
 }else if(!pass&&strike){
  // Blend the actual striking leg in as the check yields. Its knee
  // must already be flexed on the last frame carrying the fake cue.
  const amount=fake?1-mix:1,side=strike.foot==='L'?-1:1,leg=side<0?3:0;
  const wind=fake?amount*ramp(-.39,-.17,strike.age):load;
  const drive=fake?0:follow,finish=fake?0:recoil;
  if(power){
   j[leg].rotateX(.22*wind-.18*drive);
   j[leg+1].rotateX(.30*wind+.19*finish);
   j[leg+2].rotateX(-.13*brace*amount);
   j[7].rotateX(.16*finish-.065*wind);
  }
  if(curl){
   j[leg].rotateZ(side*(.12*wind-.22*drive));
   j[leg+2].rotateY(side*.23*brace*amount);
   j[6].rotateY(side*(.21*wind-.18*drive));
  }
 }
 // The dedicated shot solver owns the supporting leg and root together.
 if(plantIK||!brace)return;
 const ankle=j[s+2];
 ankle.updateWorldMatrix(true,false);
 const m=ankle.matrixWorld.elements;
 toe.set(0,.135,.05).applyMatrix4(ankle.matrixWorld);
 const floor=m[13]+Math.min(-.022*m[5]+.025*m[9]-.013*scale,.068*m[5]+.139*m[9]-.005*scale,.225*m[5]+.012*m[9]-.008*scale);
 const root=slot.root.position;
 root.y+=clamp(.005-floor,-.145,.105)*brace;
 if(fake&&!strike||!Number.isFinite(strike.x+strike.y+strike.yaw))return;
 // Target a spot just behind the ball, independent of frame rate or
 // camera. Limit translation when a fast first-time strike is out of reach.
 const x=Math.sin(strike.yaw),z=Math.cos(strike.yaw);
 const back=(pass?.32:.37)*scale,side=sign*(curl?.285:.242)*scale;
 const dx=(strike.x-.5)*105-back*x+side*z-toe.x;
 const dz=(strike.y-.5)*68-back*z-side*x-toe.z;
 const lock=(fake?1-mix:1)*brace*(1-ramp(.03,.17,t))*Math.min(1,.235/Math.max(.001,Math.hypot(dx,dz)));
 root.x+=dx*lock;root.z+=dz*lock;
}
