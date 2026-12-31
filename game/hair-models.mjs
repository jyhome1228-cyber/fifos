import {THREE as T} from './3d-test/vendor/three-runtime.mjs';
export const styles=['crop','crew','left part','right part','textured','swept','flat top',
 'curls','afro','waves','long','bun','ponytail','cornrows','braids','twists','locs','fringe','high curls','bob'];

// Sweep tapered rings along each lock in bind space. One indexed mesh per cut.
export function makeHair(cut,distantIndex){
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
    const light=shade*(.72+.32*cos(a*2)+.16*sin(a)+.16*sin(i*.8)+.13*cos(5*a+i*.3)+4*(y-1.74));
    // Limit strong strand glints; no blown-out plastic highlights.
    const value=Math.max(.30,Math.min(1.30,light));
    rgb.push(value,value,value);
    if(i){
     const m=start+(i-1)*sides+j,n=start+(i-1)*sides+(j+1)%sides;
     idx.push(m,n,m+sides,n,n+sides,m+sides);
    }
   }
  }
  // The whole head is only a few pixels across on the broadcast camera.
  // Keep every lock, including both ends, but skip subpixel rings and facets.
  // Reuse the exact positions and colour samples from the close camera.
  if(distantIndex){
   const rings=steps===7?4:Math.max(3,Math.ceil(steps/3)),facets=sides===12?8:Math.max(4,Math.ceil(sides/2));
   let bottom=start;
   for(let i=1;i<=rings;i++){
    const top=start+Math.round(i*steps/rings)*sides;
    for(let j=0;j<facets;j++){
     const m=Math.round(j*sides/facets),n=Math.round((j+1)*sides/facets)%sides;
     distantIndex.push(bottom+m,bottom+n,top+m,bottom+n,top+n,top+m);
    }
    bottom=top;
   }
  }
 }
 const oval=(x,y,z,w,h,d,shade=1)=>strand(7,12,t=>[x,y-h*cos(PI*t),z,w*sin(PI*t),d/w],shade);
 if([7,8,18].includes(cut)){
  const big=cut===8,high=cut===18,w=big?.099:high?.073:.079,h=big?.084:high?.058:.044;
  oval(0,1.763,.014,w,h,w*1.1);
  for(let i=0;i<90;i++){
   const a=i*2.4,b=(i+.5)/90*1.32-.32,f=Math.sqrt(1-b*b),r=(big?.019:.012)*(1+.2*sin(i*12));
   const x=w*f*cos(a),z=w*1.1*f*sin(a)+.014;
   strand(6,5,t=>[x+.006*cos(6*t+i),1.766+h*b+r*(2*t-1),z+.005*sin(6*t+i),r*sin(PI*t)],.91+.19*sin(i));
  }
 }else if(cut===11||cut===12){
  oval(0,1.754,-.068,.061,.055,.048);
  if(cut===11)oval(0,1.797,-.091,.047,.045,.047);
  else for(let i=-3;i<=3;i++)strand(10,6,t=>[i*.008+.008*sin(6*t+i),1.76-.21*t*t,-.088-.079*sin(t*2),.013*(1-t**5)]);
 }else if(cut===13||cut===14){
  for(let i=-4;i<=4;i++){
   const f=Math.sqrt(1-(i*.19)**2);
   strand(24,6,t=>{
    const a=t*2.85-.96;
    return [i*.016*f**.35+.002*sin(44*t),1.705+.102*f*cos(a),.013-.109*f*sin(a),(.009+.0016*cos(t*52))*Math.min(1,10*t,10-10*t)];
   });
   if(cut===14)strand(20,6,t=>[i*.016+.003*sin(38*t+i),1.717-.185*t,-.073-.045*t+.002*i*i+.003*cos(t*38),(.008+.002*sin(t*32))*(1-t**6)]);
  }
 }else{
  const short=cut===9||cut===17,twist=cut===15,locks=cut===16;
  const count=twist||locks?26:25;
  for(let i=0;i<count;i++){
   const a=2*PI*i/count,front=cos(a),length=(cut===10?.235:cut===19?.154:locks?.196:twist?.078:cut===17?.081:.055);
   const drop=length*(1+.095*sin(i*13))*(front>.42?Math.min(1,(cut===10||cut===19?.046:.078)/length):1);
   strand(12,7,t=>{
    const u=Math.min(1,t*(short||twist?1.08:1.57))*PI/2,wave=(twist||locks?.006:.009)*sin(9*t+i)*t;
    const reach=sin(u)*(.078+wave+(twist?.007*t:0));
    return [sin(a)*reach+(cut===10||cut===19?.018*Math.sign(sin(a))*Math.max(0,front)*t:0)+.009*sin(4*t+i)*t,1.796+.008*sin(PI*t)-drop*t**1.65+.006*sin(i*3.7)*t,
     .012+front*reach*1.2-(short?.022:0)*sin(PI*t)-.021*t*t*(front<0?1:0),
     (twist||locks?.009:short?.017:.019)*(1-t**(locks?12:short?6:10)),.91];
   },.95+.2*cos(i*4));
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 geo.setIndex(idx);geo.computeVertexNormals();
 return geo;
}

// Paired pinnae in the head bind frame. Concentric rings model the
// bowl, inner ridge, helix and the edge that tucks into the scalp.
function ears(){
 const pos=[],rgb=[],idx=[],segments=24;
 for(const side of [-1,1]){
  // Recess the concha, roll the helix into the skull and taper the
  // lobe towards the cheek. The last ring sits beneath the skin.
  const start=pos.length/3;
  const rings=[[.04,.071,.53],[.27,.072,.61],[.45,.075,.85],[.62,.074,.69],
   [.78,.078,.95],[.91,.078,.99],[1,.075,.88],[.97,.064,.83],[.78,.049,.76]];
  for(const [radius,width,shade] of rings){
   for(let i=0;i<segments;i++){
    const a=i*2*Math.PI/segments,y=radius*Math.cos(a),f=radius*Math.sin(a);
    const lobe=Math.max(0,-y),tragus=Math.max(0,f)*(1-Math.abs(y));
    const z=f*(.0125+.0028*y)-.004*y;
    const ridge=Math.max(0,1-Math.abs(radius-.44)*5);
    // The forward notch and fork of the antihelix break up an oval rim.
    const notch=Math.max(0,f)*Math.exp(-42*(y+.24)**2);
    const fork=Math.exp(-54*(f+.18-.52*y)**2)*Math.max(0,1-Math.abs(y-.42)*3);
    const bend=Math.max(y,0);
    const attachment=Math.max(0,-y)*Math.max(0,f);
    const x=width-.004*bend**3-.008*lobe*lobe-.002*f+.003*tragus
     + .0020*ridge*(1-f)+.002*fork-.0035*notch-.0018*attachment;
    pos.push(side*x,1.659+.025*y,.009+z+.002*(1-radius)-.003*notch);
    const light=Math.max(.50,Math.min(1.06,(shade+.11*ridge*(y-f)+(.96-shade)*lobe*lobe
     +.15*fork-.16*notch+.12*tragus)*(.95+.055*y+.04*f-.10*Math.max(0,-f))));
    // Concha and antihelix keep a subtle warm bounce. Match the head
    // complexion through the existing per-player colour, not a pink cap.
    const warm=.025*(1-radius)+.018*lobe;
    rgb.push(light+warm,light*(.985-.04*warm),light*(.965-.10*warm));
    const j=pos.length/3-1,k=i+1===segments?j+1-segments:j+1;
    if(j>=start+segments)idx.push(j-segments,j,k,k,k-segments,j-segments);
    else if(i>=2)idx.push(start,j-1,j);
   }
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 g.setIndex(idx);return g;
}
export function hairDetail(slot,pixels,close){
 const mesh=slot.hair;
 if(!mesh||!slot.hasHairModel)return;
 mesh.visible=pixels>=(mesh.visible?24:27);
 if(!mesh.visible)return;
 const detailed=close||pixels>=(mesh.geometry===slot.fullHair?58:68);
 mesh.geometry=detailed?slot.fullHair:slot.fieldHair;
}
export function hairFitter(collect){
 let pair;
 const cache=new Map();
 return (slot,look)=>{
  const cut=look.cut;
  if(slot.hair)slot.hair.visible=false;
  slot.hasHairModel=false;
  const skeleton=slot.skin.skeleton,i=skeleton.bones.findIndex(b=>b.name==='head');
  if(i<0)return;
  if(!slot.ears){
   pair??=collect(ears());
   const mat=collect(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
   const mesh=slot.ears=new T.Mesh(pair,mat);
   mesh.matrixAutoUpdate=false;
   mesh.matrix.multiplyMatrices(skeleton.boneInverses[i],slot.skin.bindMatrix);
   skeleton.bones[i].add(mesh);
  }
  // Fit both ears to the sculpted temples once per player. An identical
  // width leaves the concha inside wider heads and floats on narrow ones.
  if(slot.positions&&slot.earRevision!==slot.positions.version){
   const p=slot.positions;
   let width=0;
   for(let k=0;k<p.count;k++){
    if(Math.abs(p.getY(k)-1.664)<.012&&Math.abs(p.getZ(k)-.01)<.011)
     width=Math.max(width,Math.abs(p.getX(k)));
   }
   const scale=Math.max(.91,Math.min(1.18,(width+.002)/.072));
   slot.ears.matrix.multiplyMatrices(skeleton.boneInverses[i],slot.skin.bindMatrix);
   slot.ears.matrix.scale(new T.Vector3(scale,1,1));
   slot.ears.matrixWorldNeedsUpdate=true;
   slot.earRevision=p.version;
  }
  const skin=look.skin||[194,138,108];
  slot.ears.material.color.setRGB(skin[0]/255,skin[1]/255,skin[2]/255,T.SRGBColorSpace);
  if(look.bald||!(cut>=7&&cut<styles.length))return;
  if(!cache.has(cut)){
   const index=[],full=collect(makeHair(cut,index)),field=collect(new T.BufferGeometry());
   field.setAttribute('position',full.attributes.position);
   field.setAttribute('color',full.attributes.color);
   field.setIndex(index);
   full.computeBoundingSphere();
   field.boundingSphere=full.boundingSphere;
   cache.set(cut,{full,field});
  }
  const {full,field}=cache.get(cut);
  slot.fullHair=full;slot.fieldHair=field;
  if(!slot.hair){
   const material=collect(new T.MeshBasicMaterial({vertexColors:true}));
   const mesh=slot.hair=new T.Mesh(full,material);
   mesh.matrixAutoUpdate=false;
   mesh.matrix.multiplyMatrices(skeleton.boneInverses[i],slot.skin.bindMatrix);
   skeleton.bones[i].add(mesh);
  }
  slot.hair.geometry=full;
  const [r,g,b]=look.hair||[52,38,30];
  slot.hair.material.color.setRGB(r/255,g/255,b/255,T.SRGBColorSpace);
  slot.hasHairModel=slot.hair.visible=true;
 };
}
