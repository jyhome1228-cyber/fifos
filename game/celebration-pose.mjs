import {THREE as T} from './3d-test/vendor/three-runtime.mjs';

const rigs=new WeakMap();
const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
const target=new T.Quaternion(),angles=new T.Euler();

// Only override the upper body. The lower body keeps the existing gait and
// identity, and restoration also covers a camera change or a skipped frame.
function bind(slot){
 const bones=['upper_arm.R','forearm.R','hand.R','upper_arm.L','forearm.L','hand.L','head']
   .map(name=>slot.avatar.getObjectByName(T.PropertyBinding.sanitizeNodeName(name)));
 const saved=bones.map(()=>new T.Quaternion());
 const rig={bones,saved,active:false,height:0,restore(){
   if(!rig.active)return;
   for(let i=0;i<bones.length;i++)if(bones[i])bones[i].quaternion.copy(saved[i]);
   slot.root.position.y=rig.height;
   rig.active=false;
 }};
 rigs.set(slot,rig);
 return rig;
}

export function resetCelebration(slot){rigs.get(slot)?.restore();}

export function celebratePose(slot,seconds,primary){
 const rig=rigs.get(slot)||bind(slot);
 rig.restore();
 if(!(seconds>0&&seconds<3))return rig.restore;
 const {bones,saved}=rig;
 rig.active=true;
 rig.height=slot.root.position.y;
 const stagger=primary?0:((slot.number||0)*7%11)*.03;
 const t=seconds-stagger;
 const weight=smooth(0,.36,t)*(1-smooth(2.52,3,seconds));
 const wave=Math.sin(6*t);
 const raise=primary?smooth(.72,1.1,t)*(1-smooth(1.75,2.38,t)):1;
 // The rig's arms point along local +Y. Turn the shoulder from its hanging
 // position into a spread, then lift it and bend the elbow for the cheer.
 function pose(i,x,y,z){
   if(!bones[i])return;
   const q=bones[i].quaternion;
   saved[i].copy(q);
   q.slerp(target.setFromEuler(angles.set(x,y,z,'ZXY')),weight);
 }
 for(let i=0;i<6;i+=3){
   const s=i===0?-1:1;
   const elevation=1.60+raise*(.69+.14*wave)+.06*s*Math.sin(4*t);
   pose(i,Math.PI+.06,s*.43,s*elevation);
   pose(i+1,-.14-.14*raise,0,-s*(.08+.53*raise));
   pose(i+2,0,-s*.64,0);
 }
 pose(6,-.08-.13*raise,.1*wave,0);
 if(primary){
   const u=T.MathUtils.clamp((t-.89)/.43,0,1);
   slot.root.position.y+=.91*u*(1-u);
 }
 return rig.restore;
}
