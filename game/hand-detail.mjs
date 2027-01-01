// Close-up hands join the palm to four continuous finger roots.
// Trace a curved profile over both hinges and close the end with a
// rounded pad. The shared huddle and field indices remain unchanged.
const digits=[];
let count=0;
for(const start of [5339,5687]){
 for(const offset of [100,148,196,244,292]){
  const width=offset===292?14:12;
  digits.push({start:start+offset,width,offset:count});
  count+=8*width+1;
 }
}

// At the web, neighbours share the three samples on their facing
// sides. The outside of all four loops has 36 edges. Stitch that
// outline to the last 20-point palm ring, leaving no internal caps.
const webCount=4*12-3*3;
const rim=[0,1,3,5,7,9,11,13,15,17,18,19,21,23,25,27,29,31,33,35,36];
function joinPalm(a,ids,out,first,side){
 const {position:p,uv,color,skinIndex:j,skinWeight:w}=a;
 const palm=side?5687:5339,hand=side?10:7,root=side?26:21;
 const ring=palm+80,web=first+count+webCount*side;
 // Row 80 used to close the palm under four separate cylinders.
 // Draw it back to the knuckles, preserving a little fullness either
 // side of the metacarpals and easing into the finger shadows.
 for(let k=0;k<20;k++){
  const i=ring+k,prev=i-20;
  const back=k>0&&k<10;
  if(k>10&&k<20){
   p.setX(prev,p.getX(prev)+(side?-.0014:.0014));
   p.setY(prev,p.getY(prev)+.0037);
  }
  const x=.36*p.getX(prev)+.64*p.getX(i)+(back?0:(side?-.0012:.0012));
  const y=.52*p.getY(prev)+.48*p.getY(i)+(back?0:.0029);
  const z=.4*p.getZ(prev)+.6*p.getZ(i);
  p.setXYZ(i,x,y,z);
  const t=back?.38:.23;
  j.setXY(i,hand,(side?k>=7&&k<=13:k<=3||k>=17)?root+2:root);
  w.setXY(i,1-t,t);
  const light=back&&k%2?.87:.966;
  color.setXYZ(i,light,light*.995,light*.991);
 }
 // Winding follows the original scan, so the left hand visits the
 // little finger first. Each web is a saddle between two finger pads.
 const loops=new Uint16Array(48);
 const finger=d=>side?d:3-d;
 const base=d=>first+digits[5*side+finger(d)].offset;
 let index=web;
 for(let d=0;d<4;d++){
  const b=base(d);
  for(let k=0;k<12;k++){
   const slot=12*d+k;
   if(d&&(k===11||k<=1)){
    loops[slot]=loops[12*(d-1)+(18-k)%12];
    continue;
   }
   const i=loops[slot]=index++,v=b+k;
   const shared=d<3&&k>=5&&k<=7;
   const other=shared?base(d+1)+(18-k)%12:v;
   const back=Math.sin(k*Math.PI/6);
   // In the bind pose the shafts point down and out. Step back along
   // that axis and blend both neighbours at the bottom of the cleft.
   const length=shared?.0057:.0072+.0021*Math.min(0,back);
   const x=(p.getX(v)+p.getX(other))*.5+(side?-1:1)*.361*length;
   const y=(p.getY(v)+p.getY(other))*.5+.932568*length;
   const z=(p.getZ(v)+p.getZ(other))*.5+.0015+back*(shared?.0045:back>0?.0021:.001);
   p.setXYZ(i,x,y,z);
   uv.setXY(i,(uv.getX(v)+uv.getX(other))*.5,(uv.getY(v)+uv.getY(other))*.5);
   const strength=shared?.54:.59;
   j.setXYZW(i,hand,!shared&&finger(d)===3?root+2:root,0,0);
   w.setXYZW(i,1-strength,strength,0,0);
   const shade=shared?(k===6?.68:.82):.91+.067*Math.abs(back);
   color.setXYZ(i,shade,shade*.996,shade*.99);
  }
  for(let k=0;k<12;k++){
   const l=(k+1)%12,x=loops[12*d+k],y=loops[12*d+l];
   ids[out++]=x;ids[out++]=y;ids[out++]=b+l;
   ids[out++]=x;ids[out++]=b+l;ids[out++]=b+k;
  }
 }
 const edge=new Uint16Array(37);
 let end=0;
 for(let d=0;d<4;d++)for(let k=d?2:0;k<=(d===3?6:5);k++)edge[end++]=loops[12*d+k];
 for(let d=3;d>=0;d--)for(let k=d===3?7:8;k<=11;k++)edge[end++]=loops[12*d+k];
 edge[end]=edge[0];
 for(let k=0;k<20;k++){
  const x=ring+k,y=ring+(k+1)%20,l=rim[k],r=rim[k+1];
  const m=l+1;
  ids[out++]=x;ids[out++]=edge[m];ids[out++]=edge[l];
  if(m!==r){
   ids[out++]=y;ids[out++]=edge[r];ids[out++]=edge[m];
  }
  ids[out++]=x;ids[out++]=y;ids[out++]=edge[m];
 }
 return out;
}

// Open a five-by-two patch on the radial edge of the palm. Its
// perimeter has 14 samples, matching the opposing thumb. The left
// hand reverses both loops. Sweep the fleshy pad into the first joint.
const padArc=[0,0,0,.12,.24,.53,.79,.96,1,.79,.42,.16,.04,0];
// Follow the thenar pad from the web toward the heel of the hand.
// These samples share the same winding on both mirrored hand scans.
const thenar=[.53,.24,.05,0,0,0,0,0,0,0,0,1,.97,.78];
const webTension=[0,0,0,.06,.39,.75,1,.96,.73,.29,0,0,0,0];
const socket=[20,21,22,42,62,61,60,79,78,77,57,37,38,39];
function thumbRoot(side,k){
 if(!side)return socket[k];
 const v=socket[(21-k)%14];
 return v-v%20+(30-v%20)%20;
}
// Distances in mm in the scan's bind pose. Positive along moves
// toward the wrist. The flexion side clears the folded index pad.
function shapePad(p,i,side,amount,along,across,depth){
 const sign=side?-1:1;
 const x=sign*(.361*along+.932568*across);
 const y=.932568*along-.361*across;
 const f=.001*amount;
 p.setXYZ(i,p.getX(i)+f*x,p.getY(i)+f*y,p.getZ(i)+f*depth);
}
function fitThumb(a,palm,tip,side){
 const {position:p,skinIndex:j,skinWeight:w,uv,color}=a;
 const base=p.array;
 for(let k=0;k<14;k++){
  const i=palm+thumbRoot(side,k),x=tip+14+k,y=tip+28+k;
  const col=side?(21-k)%14:k;
  const inner=Math.max(0,-Math.cos(col*Math.PI/7));
  const pull=padArc[col];
  const mound=thenar[col],web=webTension[col];
  const strength=.40-0.771*inner;
  if(col>=6&&col<=9){
   shapePad(p,i,side,pull,-3,0,3.916);
  }
  for(let r=0;r<2;r++){
   const t=(r+1)/3,u=1-t,dst=tip+14*r+k;
   for(let c=0;c<3;c++){
    const from=base[3*i+c],to=base[3*y+c];
    const mid=base[3*x+c];
    base[3*dst+c]=u*from+t*to+4*u*t*strength*(mid-.5*(from+to));
   }
   const bend=4*t*u*pull;
   shapePad(p,dst,side,bend,8,.431,7.859);
   // Bow the inner pad around the base of the thumb. Transfer
   // weight toward the rotating thumb on the steep side of the fold.
   const fullness=mound*(r===0?1:.61);
   shapePad(p,dst,side,fullness,1.12,2.40,-2.2);
   shapePad(p,dst,side,web,r===0?-1.2:-.47,r===0?.67:.29,r===0?-.20:-.19);
   uv.setXY(dst,u*uv.getX(i)+t*uv.getX(y),u*uv.getY(i)+t*uv.getY(y));
   const flex=t*(.86-0.362*inner)+fullness*.092+web*(r===0?.084:.043);
   j.setXYZW(dst,side?30:25,side?10:7,0,0);
   w.setXYZW(dst,flex,1-flex,0,0);
   const light=.953-.076*inner-.048*t+fullness*.059-web*(r===0?.093:.038);
   color.setXYZ(dst,light,light*.994,light*.989);
  }
  // Feather the shadow toward the index. The heel keeps its wrist tint.
  if(col===9||col===10){
   const light=col===9?.934:.889;
   color.setXYZ(i,light,light*.994,light*.989);
  }
 }
}

export function handDetailSize({attributes:a}){
 return a.position.count===6035&&a.nailCoord&&a.skinIndex.getX(5439)===21&&
  a.skinIndex.getX(5787)===26?count+2*webCount:0;
}

// Parametric sections, little finger through thumb. The weighted
// corners preserve volume while the two phalanges flex separately.
// Columns are weights of the four scan rows, bend, width, nail length.
const sections=[
 [.32,.68,0,0, .84,1.03,0],
 [.07,.85,.08,0, .15,1,0],
 [0,.76,.24,0, .32,1,0],
 [0,.27,.73,0, .72,1,0],
 [0,.08,.83,.09, .89,1,.08],
 [0,0,.76,.24, .95,1.035,.25],
 [0,0,.47,.53, .985,1.10,.52],
 [0,0,.17,.83, 1,1.16,.78]
];

function surfaceCoord(attr,dst,k,width,along,left){
 // Thumb nail turns toward the outside of the closed fist. Both
 // thumbs share a mirrored profile; the other four face the dorsum.
 const theta=k*2*Math.PI/width;
 const centre=width===14?(left?Math.PI+.59:2*Math.PI-.59):Math.PI/2;
 const delta=Math.abs(theta-centre);
 const angle=Math.min(delta,2*Math.PI-delta);
 // Store distance rather than a wrapped angle. This keeps the edge
 // triangles on the underside of the pad outside the nail silhouette.
 attr.setXY(dst,Math.min(1,angle*.72),along);
}

// The medium huddle uses the original distal rings. Keep its partial
// silhouettes consistent with the new sections on the scorer.
// The skin atlas is shared, so keep the palm parameterisation on the
// existing two-byte detail channel. U increases toward the thumb, V
// toward the finger roots, independent of wrist roll or player build.
// Only the palm rings use the wrist joint as their first influence.
export function fitPalmAndNails(attr){
 const u=[.006,.048,.107,.195,.335,.5,.665,.805,.893,.952,.994];
 const v=[.01,.19,.55,.843,.981];
 // Offset the varying height of the pads at the finger bases.
 const rise=[-.012,-.059,-.03,-.021,.026,0,.029,.041,.066,.044,.076];
 for(const left of [false,true]){
  const start=left?5687:5339;
  for(let r=0;r<5;r++)for(let k=0;k<=10;k++){
   const i=start+20*r+(10+k)%20;
   const c=left?10-k:k;
   attr.setXY(i,u[c],v[r]+(r===3?rise[c]:0));
  }
 }
 for(const {start,width} of digits){
  for(let k=0;k<width;k++){
   surfaceCoord(attr,start+2*width+k,k,width,.08,start>=5687);
   surfaceCoord(attr,start+3*width+k,k,width,.95,start>=5687);
  }
 }
}

const contact=[.99,1,.95,.87,1,.94,.97,.99];
export function roundHandJoints(g,first,body){
 const {position:p,normal,uv,color,nailCoord,skinIndex:j,skinWeight:w}=g.attributes;
 const ids=new Uint32Array(body.length+(count+2*webCount)*6);
 let out=0;
 for(let i=0;i<body.length;i+=3){
  // Remove the old palm cap, digit islands and thumb socket faces.
  const a=body[i],local=a-(a<5687?5339:5687);
  if(local>=80&&local<100&&Math.min(a,body[i+1],body[i+2])>=a-local+80)continue;
  if(local>=100&&local<348)continue;
  if(local>=20&&local<60){
   const col=local%20;
   if(a<5687?col>=17||col<2:col>=8&&col<13)continue;
  }
  ids[out++]=a;ids[out++]=body[i+1];ids[out++]=body[i+2];
 }
 const base=p.array;
 for(const {start,width,offset} of digits){
  const thumb=width===14,left=start>=5687,tip=start+3*width;
  const middle=new Float32Array(12);
  for(let i=0;i<4*width;i++){
   const q=3*Math.floor(i/width),a=(start+i)*3;
   for(let c=0;c<3;c++)middle[q+c]+=base[a+c]/width;
  }
  let prev=start;

  for(let row=0;row<=8;row++){
   const next=row===8?tip:first+offset+width*row;
   const s=sections[row];
   for(let k=0;k<width;k++){
    const l=(k+1)%width,dst=next+k;
    if(!row&&thumb){
     const palm=start-292;
     const x=palm+thumbRoot(left,k),y=palm+thumbRoot(left,l);
     ids[out++]=x;ids[out++]=y;ids[out++]=next+l;
     ids[out++]=x;ids[out++]=next+l;ids[out++]=dst;
    }else if(row){
     ids[out++]=prev+k;ids[out++]=prev+l;ids[out++]=next+l;
     ids[out++]=prev+k;ids[out++]=next+l;ids[out++]=dst;
    }
    if(row===8)continue;
    const a=start+k,b=a+width,c=b+width,d=c+width;
    for(const attr of [p,uv,color]){
     const n=attr.itemSize,values=attr.array;
     for(let x=0;x<n;x++){
      let v=s[0]*values[a*n+x]+s[1]*values[b*n+x]+s[2]*values[c*n+x]+s[3]*values[d*n+x];
      if(attr===p&&s[5]!==1){
       const axis=middle[x]*s[0]+middle[3+x]*s[1]+middle[6+x]*s[2]+middle[9+x]*s[3];
       v=axis+(v-axis)*s[5];
      }
      if(attr===color)v*=contact[row];
      values[dst*n+x]=v;
     }
    }
    surfaceCoord(nailCoord,dst,k,width,s[6],left);
    const ref=thumb||row===0?a:b;
    const weight=thumb?s[0]*w.getX(a)+s[1]*w.getX(b)+s[2]+s[3]:s[4];
    j.setXYZW(dst,j.getX(ref),j.getY(ref),0,0);
    w.setXYZW(dst,weight,1-weight,0,0);
   }
   prev=next;
  }
  const pole=first+offset+8*width;
  // Close the pulp along its own distal axis, leaving a short rim of
  // skin beyond the nail. No separate nail shell or coincident faces.
  const length=thumb?.087:.110;
  for(let c=0;c<3;c++)base[3*pole+c]=middle[9+c]+length*(middle[9+c]-middle[6+c]);
  for(const attr of [j,w,uv])attr.copyAt(pole,attr,tip);
  color.setXYZ(pole,.90,.86,.84);
  nailCoord.setXY(pole,1,1);
  for(let k=0;k<width;k++){
   ids[out++]=tip+k;ids[out++]=tip+(k+1)%width;ids[out++]=pole;
  }
 }
 for(let side=0;side<2;side++){
  out=joinPalm(g.attributes,ids,out,first,side);
  fitThumb(g.attributes,side?5687:5339,first+digits[side*5+4].offset,side);
 }
 // Average only the connected hand surfaces. The collar, wrist
 // seam and face retain their fitted normals.
 const n=normal.array;
 const update=i=>{
  if(i>=first)return true;
  const k=i-(i<5687?5339:5687);
  if(k<20||k>=348)return false;
  // Keep normals for the medium huddle points that are no longer
  // referenced by the welded high-detail surface.
  if(k<100)return !(i<5687?k===40||k===41||k>=58&&k<=59:k>=49&&k<=52);
  return k>=334||k<292&&(k-100)%48>=36;
 };
 n.fill(0,3*first);
 for(let i=5359;i<6035;i++)if(update(i))normal.setXYZ(i,0,0,0);
 for(let i=0;i<out;i+=3){
  if(ids[i]<5339||ids[i]>=6035&&ids[i]<first)continue;
  const a=3*ids[i],b=3*ids[i+1],c=3*ids[i+2];
  const ux=base[b]-base[a],uy=base[b+1]-base[a+1],uz=base[b+2]-base[a+2];
  const vx=base[c]-base[a],vy=base[c+1]-base[a+1],vz=base[c+2]-base[a+2];
  const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
  for(let q=i;q<i+3;q++){
   const at=3*ids[q];
   if(!update(ids[q]))continue;
   n[at]+=x;n[at+1]+=y;n[at+2]+=z;
  }
 }
 for(let i=5359;i<p.count;i++){
  if(i===6035)i=first;
  if(!update(i))continue;
  const at=i*3;
  const len=Math.hypot(n[at],n[at+1],n[at+2])||1;
  for(let c=0;c<3;c++)n[at+c]/=len;
 }
 return ids.subarray(0,out);
}
