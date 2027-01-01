// Player 03 has separate shirt and sleeve surfaces. Give the outer chest
// and sleeve cap a common moving support, without reparenting the IK arms.
import {THREE as T} from './3d-test/vendor/three-runtime.mjs';
import {fitHands} from './hand-rig.mjs?v=hands3-arms6-grip7b-nails8-pad9-flex10';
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
 // The rings straddling each elbow would flatten if blended directly
 // between the upper arm and a deeply bent forearm. A sibling at the
 // hinge follows half of that rotation. Its bind transform matches the
 // forearm's, and it never moves the hand, IK chain or animation tracks.
 for(const index of [6,9]){
  const fore=bones[index],hinge=new T.Bone();
  hinge.name=index===6?'elbowR':'elbowL';
  hinge.position.copy(fore.position);
  hinge.quaternion.copy(fore.quaternion);
  hinge.scale.copy(fore.scale);
  hinge.userData.rest=fore.quaternion.toArray();
  bones[index-1].add(hinge);
  joints.push(hinge);
  inverse.push(boneInverses[index].clone());
 }
 fitHands(skin.geometry,joints,inverse);
 skin.skeleton=new T.Skeleton(joints,inverse);
 const {position:p,skinIndex:j,skinWeight:w}=skin.geometry.attributes;
 for(let i=0;i<p.count;i++){
  const y=p.getY(i),x=Math.abs(p.getX(i));
  // Let the loose sleeve and the cuff read the elbow hinge in their
  // unused second slot. The weight stays zero. This keeps the sleeve
  // anchored to the upper arm while it responds to the biceps.
  if(p.count===6035&&((i>=2172&&i<2302)||(i>=2677&&i<2807))){
   const side=i<2302?-1:1,row=Math.floor((i-(side<0?2094:2599))/26);
   if(w.getY(i)===0)j.setY(i,side<0?19:20);
   if(row>=4){
    // The scan projects the front and back separately. Sample matching
    // distances from the common stripe so the two halves of the hem
    // meet at the UV split, including on the small mobile atlas.
    const uv=skin.geometry.attributes.uv,x=uv.getX(i)*1312;
    const centre=x>656?983:327,dx=x-centre;
    const d=163+Math.max(-9,Math.min(9,(Math.abs(dx)-155)*.25));
    const band=[321,346,366,391][row-4];
    uv.setXY(i,(centre+Math.sign(dx)*d)/1312,band/1199);
   }
   continue;
  }
  // Carry the hinge down the proximal forearm. Dropping its weight
  // straight to zero at the next row left a ledge on a bent arm.
  if(p.count===6035&&((i>=2406&&i<2484)||(i>=2911&&i<2989))){
   const right=i<2484,row=Math.floor((i-(right?2406:2911))/26);
   const t=row===0?.43:row===1?.21:.07;
   j.setY(i,right?19:20);w.setXY(i,1-t,t);
   continue;
  }
  if(y>1.10&&y<1.23){
   const upper=p.getX(i)<0?5:8,near=j.getX(i);
   if((near===upper&&j.getY(i)===upper+1)||(near===upper+1&&j.getY(i)===upper)){
    // Share flexion across both sides of the crease. The medium mesh
    // bridges the two outer rings directly, skipping the inner pair.
    const t=near===upper?(y>1.20?.43:.61):(y>1.13?.74:.60);
    j.setY(i,upper===5?19:20);
    w.setXY(i,1-t,t);
   }
   continue;
  }
  // The bottom of the neck sits behind the open shirt rim. Both move
  // together as the head turns, with the next neck ring fully on the
  // head for the shared portrait and approved face attachment.
  if(y>1.52&&y<1.547){
   if(j.getX(i)===4){
    j.setY(i,3);w.setXY(i,.28,.72);
    continue;
   }
   if(y>1.54&&j.getX(i)===3){
    j.setY(i,4);w.setXY(i,.72,.28);
    continue;
   }
  }
  if(y<1.30||y>1.54||x<.042)continue;
  const arm=p.getX(i)<0?5:8,cap=arm===5?17:18;
  if(j.getX(i)===arm||j.getY(i)===arm){
   // Carry the sleeve around the arm, easing in the pull of the
   // collar over four rows. Mixing nearly opposite rotations equally
   // would crush the fabric when the elbow goes above the head.
   const t=y>1.46?.165:.115*smooth(1.393,1.50,y);
   const side=p.getX(i)<0?-1:1;
   if(y>1.46){
    // Only tuck the hidden closing disk. A high disk swings out
    // through the back during a clap. Keep it close to the pivot
    // and taper inwards without narrowing the visible sleeve.
    const centre=side<0?.157:.160,rim=x-centre;
    p.setXYZ(i,side*(centre-.025+.24*rim),y-.037+.10*rim,(p.getZ(i)+.006)*.24-.006);
   }
   j.setXY(i,arm,cap);w.setXY(i,1-t,t);
  }else if(j.getX(i)===3&&w.getX(i)===1){
   // The clavicle hinges by the sternum. Pull the outer chest
   // and shoulder blade with it, fading toward the ribs and neck.
   const underarm=smooth(.112,.174,x)*(1-smooth(.030,.090,Math.abs(p.getZ(i)+.006)));
   const t=.91*smooth(.046,.191,x)*smooth(1.295-.035*underarm,1.47,y);
   j.setXY(i,3,cap);w.setXY(i,1-t,t);
  }
 }
}

export function poseShoulders(slot){
 const b=slot.skin.skeleton.bones;
 if(b.length<21||b[17].name!=='clavicleR'||b[19].name!=='elbowR')return;
 for(let i=0;i<2;i++){
  const arm=b[i?8:5],cap=b[17+i],side=i?1:-1;
  const hinge=b[19+i],fore=b[i?9:6];
  hinge.quaternion.fromArray(hinge.userData.rest).slerp(fore.quaternion,.5);
  // Round the inside of the elbow. Move only the skin support toward
  // the angle bisector. It is a sibling of the forearm, so fingers and
  // contacts keep their exact position. Twist alone does not drive it.
  direction.set(0,1,0).applyQuaternion(fore.quaternion);
  const bend=smooth(.12,1.63,1-direction.y);
  direction.y-=1;
  hinge.position.copy(fore.position).addScaledVector(direction,.0085*bend);
  // Arm +Y points at the elbow. Use the final chest-local direction,
  // never the previous frame, so replays and substitutions do not drift.
  direction.set(0,1,0).applyQuaternion(arm.quaternion);
  const lift=smooth(-.91,.33,direction.y);
  const reach=direction.z,across=Math.max(0,-side*direction.x);
  // Shrug on elevation, protract on forward / cross-body reaches.
  // Only the fabric moves. Hand contacts keep the original arm pivots.
  cap.position.copy(arm.position);
  cap.position.y+=lift*.045+reach*reach*.004;
  cap.position.z+=reach*(.030+.008*across);
  cap.position.x+=side*(.008*lift-.013*reach*reach-.008*across);
  cap.rotation.set(-reach*.12,-side*.17*reach,side*.20*lift);
 }
}
