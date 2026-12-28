// A single character pilot. Native body/rig are unchanged; the head has a
// separate continuous circumferential UV island and a rounded cranial dome.
export const PILOT_ID='ENG1-P-20', HEAD_MIN=1.548, HEAD_MAX=1.7968912;
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
const native=[
 [1.548,.0723,-.057,.037],[1.56839,.0598,-.054,.032],[1.58860,.0598,-.055,.0395],
 [1.61192,.0598,-.062,.0561],[1.63057,.0614,-.070,.0764],[1.64611,.0801,-.072,.0859],
 [1.66166,.0832,-.072,.091],[1.67720,.0832,-.076,.0872],[1.69275,.0769,-.082,.0801],
 [1.70829,.0785,-.088,.072],[1.73161,.0801,-.089,.067],[1.75026,.0769,-.085,.061],
 [1.77047,.0661,-.078,.054],[1.78756,.0443,-.052,.028],[HEAD_MAX,.01943,-.022,.006]
];
const target=[
 [1.548,.0723,-.057,.037],[1.56839,.060,-.054,.034],[1.58860,.051,-.054,.040],
 [1.61192,.060,-.061,.063],[1.63057,.068,-.069,.069],[1.64611,.075,-.076,.071],
 [1.66166,.078,-.080,.072],[1.67720,.079,-.085,.070],[1.69275,.079,-.090,.072],
 [1.70829,.080,-.091,.071],[1.73161,.079,-.091,.065],[1.75026,.074,-.084,.057],
 [1.77047,.062,-.070,.048],[1.78756,.043,-.049,.025],[HEAD_MAX,.016,-.025,.005]
];
const g=(v,c,w)=>Math.exp(-(((v-c)/w)**2));
function at(rows,y){
 let i=1;while(i<rows.length-1&&y>rows[i][0])i++;
 const a=rows[i-1],b=rows[i],t=clamp((y-a[0])/(b[0]-a[0]));
 return a.slice(1).map((v,j)=>v+(b[j+1]-v)*t);
}
export function nativeSection(y){const [rx,back,front]=at(native,y);return {rx,rz:(front-back)/2,c:(front+back)/2};}
export function headUV(x,y,z){
 const {rx,rz,c}=nativeSection(y);
 const a=Math.atan2(x/Math.max(.008,rx),(z-c)/Math.max(.008,rz));
 return [a/(2*Math.PI)+.5,1-clamp((y-HEAD_MIN)/(HEAD_MAX-HEAD_MIN))];
}
export function roundHead(raw,fitted){
 const [x,y,z]=raw;
 if(y<1.54821)return fitted.slice();
 const n=nativeSection(y),[rx,back,front]=at(target,y),c=(back+front)/2,rz=(front-back)/2;
 const t=Math.atan2(x/n.rx,(z-n.c)/n.rz),face=Math.max(0,Math.cos(t)),ax=Math.abs(t);
 const mix=smooth(1.5482,1.606,y),dome=smooth(1.718,HEAD_MAX,y);
 // Compress the upper skull instead of stretching the forehead. Use a
 // smooth parametric face contour with discrete brow, nose, lips and chin.
 const height=y-.020*smooth(1.678,HEAD_MAX,y);
 const cheek=g(ax,.72,.29)*g(y,1.652,.019)*.004;
 const socket=g(ax,.46,.22)*g(y,1.678,.009)*-.005;
 const brow=g(ax,.40,.23)*g(y,1.690,.007)*.004;
 const nose=(g(y,1.657,.012)*.010+g(y,1.675,.023)*.005)*g(t,0,.24);
 const nostrils=g(ax,.16,.11)*g(y,1.648,.006)*.004;
 const lips=g(t,0,.32)*g(y,1.627,.008)*.005;
 const chin=g(t,0,.48)*g(y,1.607,.010)*.004;
 const frontZ=c+rz*Math.cos(t)+(Math.sqrt(face)-face)*rz*.42+cheek+socket+brow+nose+nostrils+lips+chin;
 const px=rx*Math.sin(t),pz=frontZ;
 const originalZ=c+(z-n.c)*rz/n.rz,originalX=x*rx/n.rx;
 return [fitted[0]*(1-mix)+(px*(1-dome)+originalX*dome)*mix,
   fitted[1]*(1-mix)+height*mix,
   fitted[2]*(1-mix)+(pz*(1-dome)+originalZ*dome)*mix];
}
export function isHeadFace(raw,a,b,c){return Math.min(raw[a*3+1],raw[b*3+1],raw[c*3+1])>=HEAD_MIN-.00003;}
const mixVec=(a,b)=>a.map((v,i)=>(v+b[i])*.5);
const get=(a,i,n)=>Array.from(a.subarray(i*n,i*n+n));
const norm=v=>{const len=Math.hypot(...v)||1;return v.map(x=>x/len);};
const keyOf=p=>p.map(v=>Math.round(v*1000000)).join(',');
// Generate a genuine subdivided surface, with a single UV seam opposite the
// face. Welding in position space makes vertex normals continuous at the seam.
export function pilotMeshData(raw,fitted,index){
 const body=[],positions=[],uv=[],cornerSources=[],triangles=[],weld=new Map();
 function corner(i){return {r:get(raw,i,3),f:get(fitted,i,3),src:[i,i,0]};}
 function mid(a,b){return {r:mixVec(a.r,b.r),f:mixVec(a.f,b.f),src:[a.src[0],b.src[0],.5]};}
 function emit(corners){
  const ids=[],us=corners.map(c=>headUV(...c.r));
  if(Math.max(...us.map(x=>x[0]))-Math.min(...us.map(x=>x[0]))>.5)for(const q of us)if(q[0]<.5)q[0]+=1;
  // The original tiny crown cap has a triangle spanning the angular pole.
  // Map that cap to the adjacent hair patch instead of crossing the seam.
  if(Math.max(...us.map(x=>x[0]))-Math.min(...us.map(x=>x[0]))>.5){
   for(let k=0;k<3;k++)us[k][0]=.5+corners[k].r[0]*3;
  }
  for(let k=0;k<3;k++){
   const p=roundHead(corners[k].r,corners[k].f),i=positions.length/3;
   positions.push(...p);uv.push(...us[k]);cornerSources.push(corners[k].src);ids.push(i);
  }
  triangles.push(...ids);
 }
 for(let i=0;i<index.length;i+=3){
  const [a,b,c]=[index[i],index[i+1],index[i+2]];
  if(!isHeadFace(raw,a,b,c)){body.push(a,b,c);continue;}
  const A=corner(a),B=corner(b),C=corner(c);
  // Don't split the collar seam: its original shared vertices meet the
  // body exactly, avoiding T-junctions at the skinned neck.
  if(Math.min(A.r[1],B.r[1],C.r[1])<1.5683){emit([A,B,C]);continue;}
  const AB=mid(A,B),BC=mid(B,C),CA=mid(C,A);
  emit([A,AB,CA]);emit([AB,B,BC]);emit([CA,BC,C]);emit([AB,BC,CA]);
 }
 // Add real ear silhouettes. An outer helix and a recessed concha are
 // modeled into each oval fan; the original body/head skin joint is reused.
 const seed=corner(index.find(i=>raw[i*3+1]>1.64&&raw[i*3+1]<1.67));
 for(const side of [-1,1]){
  const center=[side*.071,1.657,-.008],N=32;
  const rings=[{r:0,x:.007},{r:.3,x:.009},{r:.62,x:.013},{r:.82,x:.012},{r:1,x:-.005}];
  function earPoint(k,j){const a=j/N*2*Math.PI,{r,x}=rings[k],dy=Math.sin(a)*r,dz=Math.cos(a)*r;
   return {p:[center[0]+side*(x-.003*dy+.002*dz-.006*dy*dy),center[1]+dy*.0205,center[2]+dz*(.013-.003*dy)+dy*.004],
     uv:[(side<0?.25:.75)+dz*.027,.56-dy*.094]};}
  function earTri(a,b,c){const list=side<0?[a,b,c]:[a,c,b];for(const q of list){triangles.push(positions.length/3);positions.push(...q.p);uv.push(...q.uv);cornerSources.push(seed.src);}}
  for(let k=0;k<rings.length-1;k++)for(let j=0;j<N;j++){const A=earPoint(k,j),B=earPoint(k+1,j),C=earPoint(k+1,j+1),D=earPoint(k,j+1);
    earTri(A,B,C);if(k>0)earTri(A,C,D);}
 }
 for(let i=0;i<triangles.length;i+=3){
  const a=positions.slice(i*3,i*3+3),b=positions.slice((i+1)*3,(i+2)*3),c=positions.slice((i+2)*3,(i+3)*3);
  const e=b.map((v,j)=>v-a[j]),f=c.map((v,j)=>v-a[j]);
  const n=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]];
  for(const p of [a,b,c]){const key=keyOf(p),total=weld.get(key)||[0,0,0];for(let j=0;j<3;j++)total[j]+=n[j];weld.set(key,total);}
 }

 const normals=[];for(let i=0;i<positions.length;i+=3){
  const p=positions.slice(i,i+3),n=norm(weld.get(keyOf(p))||[0,1,0]);
  // On the cylindrical neck, suppress little triangle-strip normal spikes
  // at the retained atlas/body boundary without altering any vertex.
  const k=1-smooth(1.568,1.602,p[1]),radial=norm([p[0]/.060,0,(p[2]+.011)/.044]);
  normals.push(...norm(n.map((v,j)=>v*(1-k)+radial[j]*k)));
 }
 return {body,positions,uv,normals,cornerSources,triangles};
}
// Build a single skinned body mesh with independent material index for the
// textured head. At most one pilot buffer is allocated; all other players
// continue using the existing LOD and face animation path.
export function buildPilotGeometry(T,base,source){
 const raw=source.attributes.position.array, fit=base.attributes.position.array;
 const d=pilotMeshData(raw,fit,base.index.array),n=base.attributes.position.count,extra=d.positions.length/3;
 const g=new T.BufferGeometry();
 for(const [name,a] of Object.entries(base.attributes)){
  const size=a.itemSize,arr=new a.array.constructor((n+extra)*size);arr.set(a.array);
  for(let i=0;i<extra;i++){
   const [p,q,t]=d.cornerSources[i];
   for(let k=0;k<size;k++)arr[(n+i)*size+k]=name==='position'?d.positions[i*3+k]:name==='normal'?d.normals[i*3+k]:name==='uv'?d.uv[i*2+k]:name==='skinIndex'||name==='skinWeight'?a.array[p*size+k]:a.array[p*size+k]*(1-t)+a.array[q*size+k]*t;
  }
  g.setAttribute(name,new T.BufferAttribute(arr,size,a.normalized));
 }
 g.setIndex([...d.body,...d.triangles.map(i=>n+i)]);
 g.addGroup(0,d.body.length,0);g.addGroup(d.body.length,d.triangles.length,1);
 g.boundingSphere=base.boundingSphere?.clone()||null;
 return g;
}
