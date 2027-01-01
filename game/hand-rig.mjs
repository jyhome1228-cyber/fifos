// Player 03 has a palm and five separate digit islands, all bound to
// the same wrist. Keep the original field and huddle indices.
import {THREE as T} from './3d-test/vendor/three-runtime.mjs';
import {fitPalmAndNails} from './hand-detail.mjs?v=nails8-pad9-flex10';
import {fitHandBack} from './hand-back.mjs?v=nails8';
const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
const hands=[-1,1].map((side,i)=>({
 hand:i?10:7, start:i?5687:5339, suffix:i?'L':'R',
 // Express the hinges in the scanned palm's frame, not the world frame.
 across:new T.Vector3(.932568,0,side*.360994).normalize(),
 normal:new T.Vector3(-.360994,0,side*.932568).normalize()
}));

// The original four rings run from the web to the pad. Keep the
// winding, UVs and triangles (including the compact index buffers).
// Each entry is little, ring, middle, index. Distances in mm in the
// palm plane, with increasing depth toward the inside of the hand.
const fingers=[
 {u:[-21.9,-23.2,-22.9,-22.15],y:[71,90,109,118.6],z:[-1,3,16,27.7],width:.91},
 {u:[-7.3,-7.8,-7.6,-7.3],y:[74,94,115.3,126.45],z:[-2,3,17,29],width:1},
 {u:[7.6,8.15,8,7.5],y:[75,96,118.2,127.89],z:[-2,3,18,31.2],width:1.04},
 {u:[22.5,24.1,23.8,23.1],y:[73,93,113,121.8],z:[-1,3,18,32.3],width:.99}
];

// Keep the ten existing finger joints in clip order. Each hand uses
// two for the middle, ring and little fingers together, two for the
// independently extended index finger, and one opposing thumb.
export function fitHands(geometry,bones,inverse){
 const {position:p,skinIndex:j,skinWeight:w}=geometry.attributes;
 if(p.count!==6035||bones.length!==21)return;
 for(const {hand,start} of hands){
  for(let i=start;i<start+348;i++)if(j.getX(i)!==hand||w.getX(i)!==1)return;
 }
 // Bake contact shadows at fit time. White is neutral on the rest of
 // the kit, including any later head swap. No per-frame texture work.
 const color=new T.BufferAttribute(new Uint8Array(3*p.count).fill(255),3,true);
 geometry.setAttribute('color',color);
 // The palm and nails share this detail channel. Keep the original
 // complexion and kit texture coordinates on both surfaces.
 geometry.setAttribute('nailCoord',new T.BufferAttribute(new Uint8Array(2*p.count),2,true));
 fitPalmAndNails(geometry.attributes.nailCoord);
 const shade=(i,s)=>color.setXYZ(i,s,.94*s+.06*s*s,.9*s+.1*s*s);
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
   v.set(0,.024,0).addScaledVector(across,dx*.758)
     .addScaledVector(normal,(hand===7?1:-1)*dz*.852).applyMatrix4(bind);
   p.setXYZ(i,v.x,v.y,v.z);
   // Spread pronation across the last two forearm sections, the wrist
   // and the palm heel. Equal weights on each UV pair keep both sides
   // of the seam together without turning the hand or the glove.
   j.setXY(i-78,hand-1,hand);w.setXY(i-78,.962,.038);
   j.setXY(i-52,hand-1,hand);w.setXY(i-52,.795,.205);
   j.setXY(i-26,hand,hand-1);w.setXY(i-26,.575,.425);
   j.setXY(i,hand,hand-1);w.setXY(i,.84,.16);
  }
  const sign=suffix==='R'?1:-1;
  const thumbStrip=p.array.slice((start+292)*3,(start+348)*3);
  for(let k=0;k<348;k++){
   const i=start+k;
   if(k>=100&&k<292){
    const d=fingers[Math.floor((k-100)/48)],row=Math.floor((k-100)%48/12);
    const a=2*Math.PI*((k-100)%12)/12,edge=sign*Math.cos(a),back=Math.sin(a);
    // Round off the nail and the pad, with a thicker section over the
    // middle joint. Lean each section with the flexor side of the finger.
    // Tuck the first ring inside the palm so the edge of the closed
    // base stays below the skin as the knuckle turns.
    const angle=[.14,.48,.94,1.29][row];
    const radius=[8.65,8.97,7.08,3.84][row]*d.width;
    const u=d.u[row]*(row===0?.897:1)+edge*[5.7,7.39,7.01,3.94][row]*d.width;
    const y=d.y[row]-(row===0?2:0)+radius*back*Math.sin(angle);
    const z=d.z[row]-radius*back*Math.cos(angle);
    v.set(0,y*.001,0).addScaledVector(across,sign*u*.001)
      .addScaledVector(normal,-sign*z*.001).applyMatrix4(bind);
    p.setXYZ(i,v.x,v.y,v.z);
    const joint=k>=244?index:root;
    const t=[.32,.14,.825,1][row];
    j.setXY(i,row===0?joint:joint+1,row===0?hand:joint);
    w.setXY(i,t,1-t);
    // Ease the occlusion up the shaft from a broad, skin-coloured web.
    shade(i,[.97,.99,.90,.96][row]*(1-[.075,.18,.28,.29][row]*edge*edge-.06*Math.max(0,-back)));
    continue;
   }
   if(k>=292){
    // Reflect the scanned thumb into the palm and reverse each ring
    // to keep the outward-facing winding on mirrored hands.
    const r=(k-292)%14;
    v.fromArray(thumbStrip,3*(k-292+(r?14-2*r:0))).applyMatrix4(inverse[hand]).reflect(normal);
   }else v.fromBufferAttribute(p,i).applyMatrix4(inverse[hand]);
   // Carry a little forearm roll through the broad heel of the palm.
   // The tucked first row follows the radius; the next row bridges the
   // wrist and knuckles. Leave the digit pivots and thumb pad untouched.
   if(k<40){
    const heel=k>=20;
    const acrossPalm=v.dot(across),depth=v.dot(normal);
    v.set(0,heel?.013:-.021,0)
     .addScaledVector(across,acrossPalm*(heel?1.09:.843))
     .addScaledVector(normal,depth*(heel?1.23:.992)).applyMatrix4(bind);
    p.setXYZ(i,v.x,v.y,v.z);
    const t=heel?.73:.345;
    j.setXY(i,hand,hand-1);w.setXY(i,t,1-t);
    continue;
   }
   const f=smooth(.004,.050,v.y);
   if(f>0){
    v.addScaledVector(across,.105*f*v.dot(across));
    v.x*=1+.115*f;v.z*=1+.115*f;v.y*=1+.16*f;
   }
   if(k<100){
    fitHandBack(v,across,normal,sign,k,shade,i,j,w,hand,root,index);
    // Only the palmar arc bears pressure. Leave the wrist, dorsal
    // ridges and web free of the pad's expansion.
    const column=Math.abs(k%20-15);
    if(k<80&&column<=5){
     const t=(k<60?[1,.69,.93,1,.69,.41]:[.49,.42,.51,.66,.37,.19])[column];
     j.setXY(i,hand,hand===7?31:32);
     w.setXY(i,1-t,t);
    }
   }else{
    const row=Math.floor((k-292)/14),edge=Math.cos((k-292)*Math.PI/7);
    const u=sign*v.dot(across);
    if(row===3)v.addScaledVector(across,-sign*(u-.0366)*.23);
    if(row===1)v.addScaledVector(across,sign*(u-.0386)*.2);
    v.addScaledVector(across,sign*[0,.0014,.0055,-.0009][row]);
    v.y-=[0,.001,.006,.003][row];
    v.addScaledVector(normal,sign*[0,-.005,-.002,.0070][row]);
    const t=[.24,.65,1,1][row];
    j.setXY(i,thumb,hand);w.setXY(i,t,1-t);
    shade(i,[.85,.94,.99,.95][row]*(1-.26*edge*edge));
   }
   v.applyMatrix4(bind);
   p.setXYZ(i,v.x,v.y,v.z);
  }
 }
 // One soft pad under each palm. Its Z axis follows the hand normal
 // even as the forearm turns. Scale about the contact patch, not the
 // wrist, to let the sides spread without stretching the fingers.
 for(const {hand,suffix} of hands){
  const pad=new T.Bone();
  pad.name='palmPad'+suffix;
  pad.position.y=.047;
  pad.rotation.y=(hand===7?1:-1)*Math.asin(.360994);
  bones[hand].add(pad);
  pad.updateMatrix();
  inverse.push(pad.matrix.clone().invert().multiply(inverse[hand]));
  bones.push(pad);
 }
}

// The base of the thumb travels with opposition. Always derive it from
// the bind pose so rewinding or ending mid-gesture leaves no drift.
const roll=new T.Quaternion(),along=new T.Vector3(0,1,0);
function thumbBase(bone,i,reach){
 const {across}=hands[i];
 bone.position.copy(across).multiplyScalar((i?-1:1)*(.023+.0131*reach));
 bone.position.y=.031-.0095*reach;
}
function curl(bones,j,axis,g){
 // Zero is the model's half-open running hand. Negative grip flattens
 // the pads for a tap. The second joint finishes closing slightly later.
 bones[j].quaternion.setFromAxisAngle(axis,g>0?1.018*g:.175*g);
 bones[j+1].quaternion.setFromAxisAngle(axis,g>0?1.30*g*(.71+.29*g)+.017*smooth(.90,1,g):.662*g);
}

export function poseHands(slot,style,t,weight,variant,primary,contact=0){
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
  const index=g-point*1.94*amount;
  curl(b,j+2,across,index>0?index*(.8+.2*index):index);
  // The curled pads settle into the soft tissue at the very end of
  // closure. Compression comes off immediately when reaching to pat.
  const tension=smooth(.90,1,g);
  const tap=contact*amount;
  const pad=b[31+i];
  if(pad)pad.scale.set(1+.042*tension+.068*tap,1+.012*tension+.025*tap,1-.063*tension-.049*tap);
  // Flatten the thumb against its own palm plane at clap contact.
  const flat=style==='clap'||(!primary&&variant===1);
  const close=g>0?smooth(.04,1,g):g*(flat?.38:.22);
  // Open the thumb web while the fingers pass, then lay the thumb
  // across the outside of the fist. Reverse that order on release.
  const lay=smooth(.78,1,g);
  thumbBase(b[j+4],i,smooth(.12,.95,close));
  // Clear the index pad on the way in, then settle on the curled fingers.
  const lift=.022*smooth(.84,.94,g)*(1-smooth(.97,.999,g));
  b[j+4].quaternion.setFromAxisAngle(across,.385*close+.446*lay*(1-lay)+lift)
    .multiply(roll.setFromAxisAngle(normal,.052*(flat?Math.max(close,0):close)-.504*lay))
    .multiply(roll.setFromAxisAngle(along,(i?1:-1)*.397*lay));
 }
}

export function relaxHands(slot){
 const b=slot.skin?.skeleton?.bones;
 if(b?.[21]?.name!=='knucklesR')return;
 thumbBase(b[25],0,0);thumbBase(b[30],1,0);
 for(let i=31;i<=32;i++)b[i]?.scale.set(1,1,1);
 for(let j=21;j<31;j++)b[j].quaternion.identity();
}
