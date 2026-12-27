import {THREE as T} from './3d-test/vendor/three-runtime.mjs';
export const styles=['crop','crew','left part','right part','textured','swept','flat top',
 'curls','afro','waves','long','bun','ponytail','cornrows','braids','twists','locs','fringe','high curls','bob'];

// Sweep tapered rings along each lock in bind space. One indexed mesh per cut.
export function makeHair(cut){
 const pos=[],rgb=[],idx=[],{sin,cos,PI}=Math;
 function strand(steps,sides,path,shade=1){
  const start=pos.length/3,points=Array.from({length:steps+1},(_,i)=>path(i/steps));
  let normal=new T.Vector3(1,0,0);
  for(let i=0;i<=steps;i++){
   const [x,y,z,r,flat=1]=points[i];
   const tangent=new T.Vector3().fromArray(points[Math.min(steps,i+1)]).sub(new T.Vector3().fromArray(points[Math.max(i-1,0)])).normalize();
   if(Math.abs(tangent.dot(normal))>.99)normal.set(0,0,1);
   const bin=new T.Vector3().crossVectors(tangent,normal).normalize();
   normal.crossVectors(bin,tangent).normalize();
   for(let j=0;j<sides;j++){
    const a=2*PI*j/sides,v=normal.clone().multiplyScalar(r*cos(a)).addScaledVector(bin,r*flat*sin(a));
    pos.push(x+v.x,y+v.y,z+v.z);
    const light=shade*(.78+.28*cos(a*2)+.19*sin(a)+.12*sin(i*.8));
    rgb.push(light,light,light);
    if(i){
     const m=start+(i-1)*sides+j,n=start+(i-1)*sides+(j+1)%sides;
     idx.push(m,n,m+sides,n,n+sides,m+sides);
    }
   }
  }
 }
 const oval=(x,y,z,w,h,d,shade=1)=>strand(7,12,t=>[x,y-h*cos(PI*t),z,w*sin(PI*t),d/w],shade);
 if([7,8,18].includes(cut)){
  const big=cut===8,high=cut===18,w=big?.102:high?.071:.084,h=big?.097:high?.065:.052;
  oval(0,1.763,.014,w,h,w*1.12);
  for(let i=0;i<58;i++){
   const a=i*2.4,b=(i+.5)/58,f=Math.sqrt(1-b*b),r=(big?.022:.014)*(1+.2*sin(i*12));
   const x=w*f*cos(a),z=w*1.1*f*sin(a)+.014;
   strand(6,5,t=>[x+.006*cos(6*t+i),1.759+h*b+r*(2*t-1),z+.005*sin(6*t+i),r*sin(PI*t)],.91+.19*sin(i));
  }
 }else if(cut===11||cut===12){
  oval(0,1.754,-.068,.061,.055,.048);
  if(cut===11)oval(0,1.797,-.091,.047,.045,.047);
  else for(let i=-3;i<=3;i++)strand(10,6,t=>[i*.008+.008*sin(6*t+i),1.76-.21*t*t,-.088-.079*sin(t*2),.013*(1-t*t)]);
 }else if(cut===13||cut===14){
  for(let i=-4;i<=4;i++){
   const f=Math.sqrt(1-(i*.19)**2);
   strand(24,6,t=>{
    const a=t*2.85-.96;
    return [i*.016*f**.35+.002*sin(44*t),1.705+.102*f*cos(a),.013-.109*f*sin(a),(.009+.0016*cos(t*52))*Math.min(1,10*t,10-10*t)];
   });
   if(cut===14)strand(20,6,t=>[i*.016+.003*sin(38*t+i),1.717-.185*t,-.073-.045*t+.002*i*i+.003*cos(t*38),(.009+.002*sin(t*32))*(1-t**6)]);
  }
 }else{
  const short=cut===9||cut===17,twist=cut===15,locks=cut===16;
  const count=twist||locks?24:17;
  for(let i=0;i<count;i++){
   const a=2*PI*i/count,front=cos(a),length=(cut===10?.235:cut===19?.154:locks?.196:twist?.061:cut===17?.081:.055);
   const drop=length*(1+.095*sin(i*13))*(front>.42?Math.min(1,.078/length):1);
   strand(12,7,t=>{
    const u=Math.min(1,t*1.85)*PI/2,wave=(twist||locks?.006:.009)*sin(9*t+i)*t;
    const reach=sin(u)*(.077+wave+(twist?.025*t:0));
    return [sin(a)*reach+.009*sin(4*t+i)*t,1.798+.016*sin(PI*t)-drop*t**1.65,
     .012+front*reach*1.2-(short?.022:0)*sin(PI*t)-.035*t*t*(front<0?1:0),
     (twist||locks?.011:short?.021:.023)*(1-t**4),.85];
   },.95+.2*cos(i*4));
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 geo.setIndex(idx);geo.computeVertexNormals();
 return geo;
}

export function hairFitter(collect){
 const cache=new Map();
 return (slot,look)=>{
  const cut=look.cut;
  if(slot.hair)slot.hair.visible=false;
  slot.hasHairModel=false;
  if(look.bald||!(cut>=7&&cut<styles.length))return;
  const skeleton=slot.skin.skeleton,i=skeleton.bones.findIndex(b=>b.name==='head');
  if(i<0)return;
  if(!cache.has(cut))cache.set(cut,collect(makeHair(cut)));
  if(!slot.hair){
   const material=collect(new T.MeshBasicMaterial({vertexColors:true}));
   const mesh=slot.hair=new T.Mesh(cache.get(cut),material);
   mesh.matrixAutoUpdate=false;
   mesh.matrix.multiplyMatrices(skeleton.boneInverses[i],slot.skin.bindMatrix);
   skeleton.bones[i].add(mesh);
  }
  slot.hair.geometry=cache.get(cut);
  const [r,g,b]=look.hair||[52,38,30];
  slot.hair.material.color.setRGB(r/255,g/255,b/255,T.SRGBColorSpace);
  slot.hasHairModel=slot.hair.visible=true;
 };
}
