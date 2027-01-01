// Close-up hands keep the field mesh's palm, web and terminal ring.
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

export function handDetailSize({attributes:a}){
 return a.position.count===6035&&a.nailCoord&&a.skinIndex.getX(5439)===21&&
  a.skinIndex.getX(5787)===26?count:0;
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
export function fitNails(attr){
 for(const {start,width} of digits){
  for(let k=0;k<width;k++){
   surfaceCoord(attr,start+2*width+k,k,width,.08,start>=5687);
   surfaceCoord(attr,start+3*width+k,k,width,.95,start>=5687);
  }
 }
}

const contact=[.91,1,.95,.87,1,.94,.97,.99];
export function roundHandJoints(g,first,body){
 const {position:p,normal,uv,color,nailCoord,skinIndex:j,skinWeight:w}=g.attributes;
 const ids=new Uint32Array(body.length+count*6);
 let out=0;
 for(let i=0;i<body.length;i+=3){
  const a=body[i],local=a-(a<5687?5339:5687);
  if(local>=100&&local<348){
   const width=local>=292?14:12;
   const start=a-(local>=292?local-292:(local-100)%48);
   if(Math.max(a,body[i+1],body[i+2])>=start+width)continue;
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
  const begin=out;
  for(let row=0;row<=8;row++){
   const next=row===8?tip:first+offset+width*row;
   const s=sections[row];
   for(let k=0;k<width;k++){
    const l=(k+1)%width,dst=next+k;
    ids[out++]=prev+k;ids[out++]=prev+l;ids[out++]=next+l;
    ids[out++]=prev+k;ids[out++]=next+l;ids[out++]=dst;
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
  // Rebuild just the changed strip normals, preserving the smoothed
  // connections at the collar and the wrist on the same geometry.
  const n=normal.array;
  for(let a=first+offset;a<=pole;a++)normal.setXYZ(a,0,0,0);
  for(let a=tip;a<tip+width;a++)normal.setXYZ(a,0,0,0);
  for(let i=begin;i<out;i+=3){
   const a=3*ids[i],b=3*ids[i+1],c=3*ids[i+2];
   const ux=base[b]-base[a],uy=base[b+1]-base[a+1],uz=base[b+2]-base[a+2];
   const vx=base[c]-base[a],vy=base[c+1]-base[a+1],vz=base[c+2]-base[a+2];
   const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
   for(let q=i;q<i+3;q++){
    const at=3*ids[q];
    if(at<3*tip)continue;
    n[at]+=x;n[at+1]+=y;n[at+2]+=z;
   }
  }
  for(let i=-width;i<=8*width;i++){
   const at=(i<0?tip+width+i:first+offset+i)*3;
   const len=Math.hypot(n[at],n[at+1],n[at+2])||1;
   for(let c=0;c<3;c++)n[at+c]/=len;
  }
 }
 return ids.subarray(0,out);
}
