// The portrait uses the full body index. Bevel the two exposed bends
// on each digit without changing the shared field or huddle vertices.
// Reserve space alongside the fitted head so no buffers need resizing.
const digits=[];
let count=0;
for(const start of [5339,5687]){
 for(const offset of [100,148,196,244,292]){
  const width=offset===292?14:12;
  digits.push({start:start+offset,width,offset:count});
  count+=4*width;
 }
}

export function handDetailSize({attributes:a}){
 return a.position.count===6035&&a.color&&a.skinIndex.getX(5439)===21&&
  a.skinIndex.getX(5787)===26?count:0;
}

// Cut the corners along each lengthwise strip. Retain the original
// web and pad, including their end caps. Each adjacent pair of new
// rings straddles one joint, sharing the same two skinning influences.
export function roundHandJoints(g,first,body){
 const {position,normal,uv,color,skinIndex:j,skinWeight:w}=g.attributes;
 // Two additional spans, two triangles per edge.
 const ids=new Uint32Array(body.length+count*3);
 let out=0;
 for(let i=0;i<body.length;i+=3){
  const a=body[i],local=a-(a<5687?5339:5687);
  if(local>=100&&local<348){
   const width=local>=292?14:12;
   const start=a-(local>=292?local-292:(local-100)%48);
   const low=Math.min(a,body[i+1],body[i+2])-start;
   const high=Math.max(a,body[i+1],body[i+2])-start;
   if(high>=width&&low<3*width)continue;
  }
  ids[out++]=a;ids[out++]=body[i+1];ids[out++]=body[i+2];
 }
 for(const {start,width,offset} of digits){
  let prev=start;
  for(let row=0;row<=4;row++){
   const next=row===4?start+3*width:first+offset+width*row;
   for(let k=0;k<width;k++){
    const l=(k+1)%width;
    ids[out++]=prev+k;ids[out++]=prev+l;ids[out++]=next+l;
    ids[out++]=prev+k;ids[out++]=next+l;ids[out++]=next+k;
    if(row===4)continue;
    const from=start+[0,1,1,2][row]*width+k,to=from+width;
    const dst=next+k,t=[.78,.19,.81,.24][row];
    for(const attr of [position,normal,uv,color]){
     const n=attr.itemSize,a=attr.array;
     for(let c=0;c<n;c++)a[dst*n+c]=a[from*n+c]*(1-t)+a[to*n+c]*t;
    }
    // Never blend joint IDs. The thumb opposes as a single bone,
    // the other digits turn around two successive hinges.
    const thumb=width===14;
    const ref=thumb?from:start+(row?width:0)+k;
    const weight=thumb?w.getX(from)*(1-t)+w.getX(to)*t:[.91,.27,.79,.96][row];
    j.setXYZW(dst,j.getX(ref),j.getY(ref),0,0);
    w.setXYZW(dst,weight,1-weight,0,0);
   }
   prev=next;
  }
 }
 return ids.subarray(0,out);
}
