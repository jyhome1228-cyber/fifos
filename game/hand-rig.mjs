// Player 03 has a palm and five separate digit islands, all bound to
// the same wrist. Reuse the original indices at every detail level.
import {THREE as T} from './3d-test/vendor/three-runtime.mjs';
const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
const hands=[-1,1].map((side,i)=>({
 hand:i?10:7, start:i?5687:5339, suffix:i?'L':'R',
 // Express the hinges in the scanned palm's frame, not the world frame.
 across:new T.Vector3(.932568,0,side*.360994).normalize(),
 normal:new T.Vector3(-.360994,0,side*.932568).normalize()
}));

// The stock palette accepts up to 32 joints. Each hand needs five:
// two for the middle, ring and little fingers together, two for the
// independently extended index finger, and one opposing thumb.
export function fitHands(geometry,bones,inverse){
 const {position:p,skinIndex:j,skinWeight:w}=geometry.attributes;
 if(p.count!==6035||bones.length!==21)return;
 for(const {hand,start} of hands){
  for(let i=start;i<start+348;i++)if(j.getX(i)!==hand||w.getX(i)!==1)return;
 }
 const v=new T.Vector3();
 for(const {hand,start,suffix,across,normal} of hands){
  const mount=(name,parent,x,y,z)=>{
   const bone=new T.Bone();
   bone.name=name+suffix;
   bone.position.set(x,y,z);
   bones[parent].add(bone);
   inverse.push(new T.Matrix4().makeTranslation(-x,-y,-z).multiply(inverse[parent]));
   return bones.push(bone)-1;
  };
  const root=mount('knuckles',hand,0,.073,0);
  mount('fingertips',root,0,.021,.002);
  const index=mount('indexBase',hand,0,.073,0);
  mount('indexTip',index,0,.021,.002);
  const pad=suffix==='R'?.023:-.023;
  const thumb=mount('thumb',hand,across.x*pad,.031,across.z*pad);
  const bind=inverse[hand].clone().invert();
  // The wrist has two separate overlapping shells. Rotate the last
  // forearm row into the hand plane and bury it below the metacarpals.
  // The thumb side and the little-finger side now end at the same depth.
  const seam=hand===7?2536:3041;
  for(let i=seam;i<seam+26;i++){
   const dx=p.getX(i)+(hand===7?.40725:-.40725),dz=p.getZ(i)+.006;
   v.set(0,.024,0).addScaledVector(across,dx*.80)
     .addScaledVector(normal,(hand===7?1:-1)*dz*.90).applyMatrix4(bind);
   p.setXYZ(i,v.x,v.y,v.z);
   j.setXY(i,hand,hand-1);w.setXY(i,.88,.12);
   j.setXY(i-52,hand-1,hand);w.setXY(i-52,.94,.06);
  }
  // The curled pads in the scan face the back of each hand. Reflect
  // just the digit strips through the palm, reversing each ring to
  // preserve triangle winding (including the decimated index sets).
  const source=p.array.slice(start*3,(start+348)*3);
  for(let k=0;k<348;k++){
   const i=start+k;
   // Broaden the metacarpals from the existing wrist seam. Scale the
   // short fingers around the same joint without changing arm length.
   const n=k>=292?14:12,r=(k-(k>=292?292:100))%n;
   const read=k<100||r===0?k:k+n-2*r;
   v.fromArray(source,read*3).applyMatrix4(inverse[hand]);
   if(k>=100){
    v.reflect(normal);
    if(k<292&&(k-100)%48>=36){
     // Ease the tip towards the nail so the extended index ends
     // in line with the first joint and the closed pad tucks in.
     const sign=suffix==='R'?-1:1;
     v.addScaledVector(normal,-sign*.0035);
     v.y+=.003;
    }
   }
   // Carry a little forearm roll through the broad heel of the palm.
   // The tucked first row follows the radius; the next row bridges the
   // wrist and knuckles. Leave the digit pivots and thumb pad untouched.
   if(k<40){
    const heel=k>=20;
    const acrossPalm=v.dot(across),depth=v.dot(normal);
    v.set(0,heel?.013:-.021,0)
     .addScaledVector(across,acrossPalm*(heel?1.09:.97))
     .addScaledVector(normal,depth*(heel?1.23:1.04)).applyMatrix4(bind);
    p.setXYZ(i,v.x,v.y,v.z);
    const t=heel?.73:.18;
    j.setXY(i,hand,hand-1);w.setXY(i,t,1-t);
    continue;
   }
   const f=smooth(.004,.050,v.y);
   if(f>0){
    v.addScaledVector(across,.105*f*v.dot(across));
    v.x*=1+.115*f;v.z*=1+.115*f;v.y*=1+.16*f;
    v.applyMatrix4(bind);
    p.setXYZ(i,v.x,v.y,v.z);
   }
   // Palm (5 x 20), four fingers (4 x 12 each), thumb (4 x 14).
   // Both sides have the same strip order, mirrored across the body.
   if(k<100)continue;
   if(k>=292){
    const t=[.24,.65,1,1][Math.floor((k-292)/14)];
    j.setXY(i,thumb,hand);w.setXY(i,t,1-t);
   }else{
    const row=Math.floor((k-100)%48/12),joint=k>=244?index:root;
    // Pin the web to the palm, then roll the pad over the knuckle.
    const t=[.38,.16,.90,1][row];
    j.setXY(i,row===0?joint:joint+1,row===0?hand:joint);
    w.setXY(i,t,1-t);
   }
  }
 }
}

const roll=new T.Quaternion();
function curl(bones,j,axis,g){
 // Zero is the model's half-open running hand. Negative grip flattens
 // the pads for a tap. The second joint finishes closing slightly later.
 bones[j].quaternion.setFromAxisAngle(axis,g>0?.872*g:.175*g);
 bones[j+1].quaternion.setFromAxisAngle(axis,g>0?1.205*g*(.72+.28*g):.662*g);
}

export function poseHands(slot,style,t,weight,variant,primary){
 const b=slot.skin?.skeleton?.bones;
 if(b?.[21]?.name!=='knucklesR'||slot.gloves?.length)return;
 const rise=smooth(.16,.65,t);
 const drop=!primary&&variant===1?1:style==='clap'?1-smooth(2.24,2.51,t):1-smooth(1.88,2.38,t);
 for(let i=0;i<2;i++){
  const {across,normal}=hands[i],j=21+5*i;
  const pat=(i?slot.celebrationPatL:slot.celebrationPatR)||0;
  let grip=0,point=0;
  if(!primary){
   grip=variant===1?-.94:.42;
  }else if(style==='fists'||style==='punch'||style==='jump'){
   const punch=style==='punch',jump=style==='jump';
   const close=jump?smooth(.82,1.19,t):smooth(.23+.045*i,.66+.045*i,t);
   const tension=jump?1-smooth(1.56,1.94,t):1;
   grip=close*tension*(i&&(punch||jump)?.76:1);
   if(punch&&i===0)grip*=1-.19*smooth(1.1,1.32,t)*(1-smooth(1.32,1.59,t));
  }else if(style==='sky'){
   grip=.94*rise;point=rise;
  }else if(style==='clap'||style==='badge'||style==='ear'){
   grip=style==='clap'?-.97:i?-.42:style==='ear'?-.56:-.81;
  }else grip=style==='corner'?.81:-.58;
  const amount=weight*drop*(1-smooth(.04,.84,pat));
  const g=grip*amount-.70*pat;
  curl(b,j,across,g);
  curl(b,j+2,across,g-point*1.94*amount);
  const close=g>0?smooth(.04,1,g):g*.21;
  b[j+4].quaternion.setFromAxisAngle(across,.544*close)
    .multiply(roll.setFromAxisAngle(normal,-.494*close));
 }
}

export function relaxHands(slot){
 const b=slot.skin?.skeleton?.bones;
 if(b?.[21]?.name!=='knucklesR')return;
 for(let j=21;j<31;j++)b[j].quaternion.identity();
}
