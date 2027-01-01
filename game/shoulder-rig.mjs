// Player 03 has separate shirt and sleeve surfaces. Give the outer chest
// and sleeve cap a common moving support, without reparenting the IK arms.
import {THREE as T} from './3d-test/vendor/three-runtime.mjs';
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
const direction=new T.Vector3();

// Run once on the source before cloning, LOD packing or palette creation.
// The existing 17 joints keep their indices for the clips, gloves and shadows.
export function prepareShoulders(skin){
 const {bones,boneInverses}=skin.skeleton;
 if(bones.length!==17||bones[3].name!=='chest'||bones[5].name!=='upper_armR'||bones[8].name!=='upper_armL')return;
 const chest=bones[3],joints=bones.slice(),inverse=boneInverses.slice();
 for(const arm of [bones[5],bones[8]]){
  const cap=new T.Bone();
  cap.name=arm===bones[5]?'clavicleR':'clavicleL';
  cap.position.copy(arm.position);
  chest.add(cap);
  joints.push(cap);
  inverse.push(new T.Matrix4().makeTranslation(-cap.position.x,-cap.position.y,-cap.position.z).multiply(boneInverses[3]));
 }
 skin.skeleton=new T.Skeleton(joints,inverse);
 const {position:p,skinIndex:j,skinWeight:w}=skin.geometry.attributes;
 for(let i=0;i<p.count;i++){
  const y=p.getY(i),x=Math.abs(p.getX(i));
  if(y<1.30||y>1.54||x<.042)continue;
  const arm=p.getX(i)<0?5:8,cap=arm===5?17:18;
  if(j.getX(i)===arm||j.getY(i)===arm){
   // Let the upper sleeve ride with the clavicle before handing off to
   // the arm. Keep the same two-influence layout on every detail level.
   const t=smooth(1.432,1.488,y);
   const side=p.getX(i)<0?-1:1;
   // The scanned sleeve centre sits outside the arm axis by about 3 cm
   // after sculpting. Centre the upper rings and tilt them perpendicular
   // to the upper arm, tapering to zero before the cuff.
   const roll=smooth(1.28,1.38,y)*(1-smooth(1.442,1.486,y));
   const d=x-(.186+.40*(1.435-y));
   p.setXYZ(i,side*(x+roll*(.13*d-.031)),y+roll*d*.30,p.getZ(i));
   j.setXY(i,arm,cap);w.setXY(i,1-t,t);
  }else if(j.getX(i)===3&&w.getX(i)===1){
   const t=smooth(.043,.181,x)*smooth(1.31,1.465,y);
   j.setXY(i,3,cap);w.setXY(i,1-t,t);
  }
 }
}

export function poseShoulders(slot){
 const b=slot.skin.skeleton.bones;
 if(b.length!==19||b[17].name!=='clavicleR')return;
 for(let i=0;i<2;i++){
  const arm=b[i?8:5],cap=b[17+i],side=i?1:-1;
  // Arm +Y points at the elbow. Use the final chest-local direction,
  // never the previous frame, so replays and substitutions do not drift.
  direction.set(0,1,0).applyQuaternion(arm.quaternion);
  const lift=smooth(-.93,.50,direction.y);
  const reach=direction.z;
  cap.position.copy(arm.position);
  cap.position.y+=lift*.049;
  cap.position.z+=reach*.023;
  cap.position.x+=side*(.006*lift-.008*reach*reach);
  cap.rotation.set(-reach*.09,-side*.13*reach,side*.16*lift);
 }
}
