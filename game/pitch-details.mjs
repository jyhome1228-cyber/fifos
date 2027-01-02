import {netPanel,animateNet} from './goal-net.mjs?v=balance7-net1-live4';
// Static grounds equipment and inexpensive soft contact shadows.
import {THREE as T} from './3d-test/vendor/three-runtime.mjs';
import {createGrass} from './grass.mjs?v=turf18';
import {buildGrandstand} from './grandstand.mjs?v=pace11-impact4-stands18-corner19-bench2-live4';
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
function atlas(w,h,paint){
 const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'));
 const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;return texture;
}
function addNetting(scene,stands,posts){
 // A fine shaded strand and a small highlight on each knot. Mipmaps keep
 // the weave legible without turning several overlapping faces opaque.
 const net=atlas(256,256,ctx=>{
  ctx.beginPath();
  for(let i=16;i<256;i+=32){ctx.moveTo(i,0);ctx.lineTo(i,256);ctx.moveTo(0,i);ctx.lineTo(256,i);}
  ctx.strokeStyle='rgba(126,146,152,.60)';ctx.lineWidth=3.2;ctx.stroke();
  ctx.strokeStyle='#f3f6ef';ctx.lineWidth=1.7;ctx.stroke();
  ctx.fillStyle='#ffffff';
  for(let y=16;y<256;y+=32)for(let x=16;x<256;x+=32)ctx.fillRect(x-1.65,y-1.65,3.3,3.3);
 });
 net.wrapS=net.wrapT=T.RepeatWrapping;
 const vertices=[],uv=[],indices=[],panels={},bounds=[],flat={},grids={};
 const faces=[0,-1,1,2];
 for(const side of [-1,1]){
  panels[side]={};grids[side]={};flat[side]=[];
  for(const face of faces){
   const grid=grids[side][face]=[];
   const panel=panels[side][face]=netPanel(vertices,uv,grid,side,face);
   flat[side].push(...panel.flat);
  }
  // Allow a pocket to extend past the back, roof or either side curtain.
  bounds.push(new T.Box3().setFromPoints([vec(52.5*side,0,-4.4),vec(55.5*side,3.2,4.4)]));
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3).setUsage(T.DynamicDrawUsage));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 const mat=new T.MeshBasicMaterial({map:net,side:T.DoubleSide,transparent:true,opacity:.93,depthWrite:false,toneMapped:false});
 // One draw for either end or both. Each range includes only one fine
 // grid. The three unstruck faces and the other goal retain their flat quads.
 const rest=flat[1].length;
 function movingEnd(side,face){
  for(const other of faces)indices.push(...(other===face?grids[side][other]:panels[side][other].flat));
 }
 for(const face of faces){
  const start=indices.length;
  movingEnd(-1,face);
  const full=indices.length-start;
  indices.push(...flat[1],...flat[-1]);
  movingEnd(1,face);
  panels[-1][face].range=panels[1][face].range={start,full};
 }
 g.setIndex(indices);g.setDrawRange(panels[-1][0].range.full,2*rest);g.computeBoundingSphere();g.boundingSphere.radius+=.8;
 const netMesh=new T.Mesh(g,mat);
 // The two per-end boxes below replace the shared midfield sphere test.
 netMesh.frustumCulled=posts.frustumCulled=false;
 stands.userData.goalMeshes=[netMesh,posts];
 mat.forceSinglePass=true;scene.add(netMesh);
 const update=animateNet(g.attributes.position,panels,(event,power)=>globalThis.ForzaStadium?.netHit?.(event,power));
 let moving=null;
 const geometry=posts.geometry,position=geometry.attributes.position,half=position.count/2;
 const ends=[0,half].map(start=>new T.Box3().setFromArray(position.array.subarray(start*3,(start+half)*3)));
 // The two goals share an index buffer. Restrict its range without touching
 // animated positions or suppressing the off-screen goal sound.
 stands.userData.cullPitch=(frustum,focalPx)=>{
  stands.userData.cullBenches(frustum,focalPx);
  const left=!frustum||frustum.intersectsBox(bounds[0]);
  const right=!frustum||frustum.intersectsBox(bounds[1]);
  netMesh.visible=left||right;
  const {start,full}=moving?.range||panels[-1][0].range;
  const leftHit=moving?.side===-1,rightHit=moving?.side===1;
  if(left&&right)g.setDrawRange(leftHit?start:start+full,moving?full+rest:2*rest);
  else if(left)g.setDrawRange(leftHit?start:start+full+rest,leftHit?full:rest);
  else g.setDrawRange(rightHit?start+full+2*rest:start+full,rightHit?full:rest);
  // Flags extend to the touchlines, well outside each net's box.
  const west=!frustum||frustum.intersectsBox(ends[0]);
  const east=!frustum||frustum.intersectsBox(ends[1]);
  posts.visible=west||east;
  geometry.setDrawRange(west?0:half,west&&east?2*half:half);
 };
 return (event,hit,time,reduce)=>{moving=update(event,hit,time,reduce);};
}
// A full second plane 18 mm below the turf can win the depth test on
// distant pixels. Keep just the apron, with a shared edge and one draw.
export function apronGeometry(){
 const g=new T.BufferGeometry(),points=[],indices=[];
 for(const [x,z] of [[66,48],[57.5,39]])points.push(-x,0,-z, -x,0,z, x,0,z, x,0,-z);
 for(let i=0;i<4;i++){
  const next=(i+1)%4;
  indices.push(i,next,i+4, next,next+4,i+4);
 }
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 g.setIndex(indices);
 return g;
}
// Append static sideline props to the existing vertex-colour batch. Keep them
// separate from the goal poles used for gameplay and dynamic net shadows.
function addPitchCrew(triangle,s){
 const ink=new T.Color('#151921'),pants=new T.Color('#283549'),metal=new T.Color('#515967'),cream=new T.Color('#e4e2d7'),shadow=new T.Color('#29422c');
 const glass=new T.Color('#244661'),stripe=new T.Color('#ed532d'),blue=new T.Color('#1087da');
 function rig(x,z,yaw){
  const sin=Math.sin(yaw),cos=Math.cos(yaw);
  const point=([u,h,v])=>vec(x+u*cos+v*sin,h,z-u*sin+v*cos);
  return (a,b,r,c,r2=r,n=6)=>{
   const A=point(a),B=point(b),axis=B.clone().sub(A).normalize();
   const U=vec().crossVectors(axis,Math.abs(axis.y)>.95?vec(0,0,1):vec(0,1,0)).normalize(),V=vec().crossVectors(axis,U);
   let p,q;
   for(let i=0;i<=n;i++){
    const t=i*Math.PI*2/n,d=U.clone().multiplyScalar(Math.cos(t)).addScaledVector(V,Math.sin(t));
    const u=A.clone().addScaledVector(d,r),v=B.clone().addScaledVector(d,r2);
    if(i){triangle(p,u,v,c);triangle(p,v,q,c);triangle(A,u,p,c);triangle(B,q,v,c);}
    p=u;q=v;
   }
  };
 }
 {
  const bottle=rig(53.65*s,4.04*s,0);
  bottle([0,.009,0],[0,.013,0],.095,shadow);
  bottle([0,.014,0],[0,.188,0],.052,blue,.048,10);
  bottle([0,.09,0],[0,.148,0],.053,cream,.051,10);
  bottle([0,.188,0],[0,.226,0],.048,blue,.029,10);
  bottle([0,.226,0],[0,.25,0],.036,stripe);
  bottle([0,.25,0],[0,.272,0],.016,cream);
 }
 const spots=[[55.52,-10],[55.46,7],[55.56,9.2],[55.52,-23],[52.35,36.1],[54.95,28.2]];
 for(const [i,[X,Z]] of spots.entries()){
  const x=s*X,z=s*Z,part=rig(x,z,Math.atan2(32*Math.sign(x)-x,-z));
  const skin=new T.Color(['#b77956','#6a4536','#d6a07b'][i%3]),vest=new T.Color(i%3?'#359698':'#bf7032');
  const h=i%2?1.13:1.04;
  part([0,.009,.1],[0,.018,.1],.38,shadow,.38,10);
  part([0,.025,-.05],[0,.415,-.05],.16,metal);
  for(const k of [-1,1]){
   const knee=[k*.21,.45,.36],foot=[k*.24,.11,.29];
   part([k*.11,.46,0],knee,.108,pants,.091);
   part(knee,foot,.09,pants,.065);
   part([k*.24,.075,.25],[k*.24,.073,.48],.067,ink);
   const elbow=[k*.266,h-.32,.19],hand=[k*.085,h-.066,k>0?.31:.55];
   part([k*.17,h-.19,.055],elbow,.074,ink,.059);
   part(elbow,hand,.059,ink,.039);
   part(hand,[k*.07,h,.015+hand[2]],.045,skin);
  }
  part([0,.45,0],[0,h-.13,.095],.166,vest,.222,8);
  part([0,h-.24,.074],[0,h-.211,.08],.22,cream,.22,8);
  part([0,h-.11,.14],[0,h+.09,.14],.095,skin,.111,8);
  part([0,h+.04,.125],[0,h+.132,.125],.117,ink,.088,8);
  part([0,h-.052,.307],[0,h+.062,.307],.106,ink,.102,8);
  part([0,h,.36],[0,h,.79],.076,cream,.094,8);
  for(const v of [.436,.62,.762])part([0,h,v],[0,h,v+.029],.096,ink,.096,8);
  part([0,h,.79],[0,h,.906],.102,ink,.108,8);
  part([0,h,.906],[0,h,.91],.083,glass,.083,8);
  part([0,.02,.57],[0,h-.07,.57],.014,metal);
 }
}
export function buildGround(scene,renderer,colors,compact=false,surfaces){
 scene.background=new T.Color(0x394b53);
 scene.add(new T.HemisphereLight(0xfffefa,0x959775,2.08));
 const sun=new T.DirectionalLight(0xfff5e5,2.75);sun.position.set(-44,73,-34);scene.add(sun);
 const fill=new T.DirectionalLight(0xe1eeff,.64);fill.position.set(14,29,44);scene.add(fill);
 const grass=new T.CanvasTexture(surfaces?.grass||createGrass(compact));grass.colorSpace=T.SRGBColorSpace;grass.anisotropy=compact?1:Math.min(4,renderer.capabilities.getMaxAnisotropy());
 const pitch=new T.PlaneGeometry(115,78).rotateX(-Math.PI/2);
 scene.add(new T.Mesh(apronGeometry(),new T.MeshBasicMaterial({color:0x3b5334,toneMapped:false})));
 const turf=new T.MeshBasicMaterial({map:grass,toneMapped:false});
 scene.add(new T.Mesh(pitch,turf));
 const stands=buildGrandstand(T,scene,colors,compact,surfaces);
 stands.userData.turf=turf;
 const poles=stands.userData.poles=[];
 const positions=[],normals=[],colorsArray=[];
 function triangle(a,b,c,tint){
  const n=vec().crossVectors(vec().subVectors(b,a),vec().subVectors(c,a)).normalize();
  for(const p of [a,b,c]){positions.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);colorsArray.push(tint.r,tint.g,tint.b);}
 }
 const white=new T.Color('#f7f8f5'),yellow=new T.Color('#ffd84b'),red=new T.Color('#ec5233');
 function bar(a,b,r=.06){
  poles.push({a,b,r});
  const d=b.clone().sub(a),p=new T.CylinderGeometry(r,r,d.length(),8,1,true);
  p.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0,1,0),d.normalize()));
  p.translate((a.x+b.x)*.5,(a.y+b.y)*.5,(a.z+b.z)*.5);
  const v=i=>vec().fromBufferAttribute(p.attributes.position,p.index.getX(i));
  for(let i=0;i<p.index.count;i+=3)triangle(v(i),v(i+1),v(i+2),white);p.dispose();
 }
 for(const side of [-1,1]){
  const x=side*52.5;
  for(const k of [-1,1]){
   const z=3.66*k;
   bar(vec(x,0,z),vec(x,2.44,z));bar(vec(x,2.44,z),vec(side*53.56,2.44,z),.035);
   bar(vec(side*53.56,2.44,z),vec(side*54.75,0,z),.025);bar(vec(x,0,z),vec(side*54.75,0,z),.032);
   const flagZ=k*34;
   bar(vec(x,0,flagZ),vec(x,1.56,flagZ),.03);
   triangle(vec(x,1.56,flagZ),vec(x+.49,1.48,flagZ+.07),vec(x,1.36,flagZ),yellow);
   triangle(vec(x,1.36,flagZ),vec(x+.49,1.48,flagZ+.07),vec(x,1.18,flagZ),red);
  }
  bar(vec(x,2.44,-3.66),vec(x,2.44,3.66));bar(vec(side*53.56,2.44,-3.66),vec(side*53.56,2.44,3.66),.03);
  bar(vec(side*54.75,.04,-3.66),vec(side*54.75,.04,3.66),.018);
  // Preserve the two equal, independently culled end ranges.
  addPitchCrew(triangle,side);
 }
 const posts=new T.BufferGeometry();
 for(const [name,array] of [['position',positions],['normal',normals],['color',colorsArray]])posts.setAttribute(name,new T.Float32BufferAttribute(array,3));
 const frame=new T.Mesh(posts,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
 scene.add(frame);
 stands.userData.netFrame=addNetting(scene,stands,frame);
 return stands;
}
// One repeating, linear tile: tangent slopes in RG, roughness in B, tuft
// height in A. Wrap the height differences so the lighting has no seams.
// Mipmaps average the slopes back to a flat field in broadcast views.
function turfTile(size){
 const pixels=new Uint8Array(size*size*4),mask=size-1;
 let seed=7513;
 for(let k=0;k<pixels.length;k+=4){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  pixels[k+2]=(seed>>>16)&255;
  pixels[k+3]=seed>>>24;
 }
 const height=(x,y)=>pixels[4*((y&mask)*size+(x&mask))+3];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const k=4*(y*size+x);
  pixels[k]=128+((height(x-1,y)-height(x+1,y))>>1);
  pixels[k+1]=128+((height(x,y-1)-height(x,y+1))>>1);
 }
 const tile=new T.DataTexture(pixels,size,size);
 tile.wrapS=tile.wrapT=T.RepeatWrapping;
 tile.generateMipmaps=true;
 tile.minFilter=T.LinearMipmapLinearFilter;tile.magFilter=T.LinearFilter;
 tile.needsUpdate=true;
 return tile;
}
// Attach after the weather pass so it keeps its light banks, fog, wet
// patches and snow cover. Reuse the diffuse draw and its existing UVs.
export function lightTurf(material,weather,compact){
 const tile=turfTile(compact?64:128),lighting=material.onBeforeCompile;
 const night=weather?.period==='night',dusk=weather?.period==='dusk';
 const wet=weather?.kind==='rain'||weather?.kind==='downpour';
 const snow=weather?.kind==='snow'||weather?.kind==='blizzard';
 const key=vec(-44,night?82:dusk?29:73,-34).normalize();
 const detail=vec(wet?.56:snow?.88:.78,snow?.26:wet?.77:1,compact?2:1);
 material.customProgramCacheKey=()=>`turf6-${weather?.period}-${weather?.kind}`;
 material.onBeforeCompile=function(shader,renderer){
  lighting.call(this,shader,renderer);
  shader.uniforms.turfTile={value:tile};
  shader.uniforms.turfLight={value:key};
  shader.uniforms.turfDetail={value:detail};
  shader.fragmentShader=`uniform sampler2D turfTile;
   uniform vec3 turfLight, turfDetail;\n`+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    vec2 field=(vMapUv-.5)*vec2(115.,-78.);
    vec4 blade=texture2D(turfTile,field*vec2(.24,.16)*turfDetail.z);
    vec3 sight=normalize(cameraPosition-vec3(field.x,0.,field.y));
    vec3 halfWay=normalize(turfLight+sight);
    float nap=sin((field.x+52.5)*.35903916);
    vec2 slope=(blade.rg-.5)*.53+vec2(.09*nap,0.);
    vec3 grassNormal=normalize(vec3(slope.x,1.,slope.y));
    float cosine=max(0.,dot(grassNormal,halfWay));
    float rough=turfDetail.x+.16*(blade.b-.5);
    float alphaSq=rough*rough*rough*rough;
    // GGX distribution with a bounded highlight for wet blades.
    float den=cosine*cosine*(alphaSq-1.)+1.;
    float glint=min(7.,alphaSq/(den*den));
    float shade=.18*(blade.a-.5)+.57*(dot(grassNormal,turfLight)-turfLight.y);
    diffuseColor.rgb*=1.+turfDetail.y*(shade+nap*sight.x*.035);
    diffuseColor.rgb+=vec3(.0034,.0041,.0035)*glint*turfDetail.y;
  `);
 };
 return tile;
}
// The player's projected joints cast one soft shadow, including the parts of
// a diving keeper clear of the ground. Keep all 22 players and three officials in one draw call.
export function buildShadows(scene,weather,poles=[]){
 const night=weather?.period==='night',dusk=weather?.period==='dusk';
 const clarity=({cloud:.5,rain:.38,downpour:.25,snow:.46,blizzard:.26})[weather?.kind]??1;
 const reach=night?.54:dusk?1.48*(.52+.48*clarity):.60;
 const strength=night?.56:dusk?.39+.48*clarity:.22+.78*clarity;
 const count=25*(14*(night?2:1)+9)+poles.length*(night?2:1),indices=[],geo=new T.BufferGeometry();
 // The position and analytic shadow always change together. Interleave
 // their seven floats so each visible range takes one GPU update. Keep
 // the fixed goal/flag prefix out of all subsequent streaming writes.
 const data=new Float32Array(28*count);
 const stream=new T.InterleavedBuffer(data,7).setUsage(T.DynamicDrawUsage);
 const pos=new T.InterleavedBufferAttribute(stream,3,0);
 const shape=new T.InterleavedBufferAttribute(stream,4,3);
 for(let i=0;i<count*4;i+=4)indices.push(i,i+1,i+2,i+2,i+1,i+3);
 geo.setAttribute('position',pos);geo.setAttribute('shape',shape);geo.setIndex(indices);
 const mat=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,
  vertexShader:`attribute vec4 shape;varying vec4 v;
   void main(){v=shape;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec4 v;void main(){
   float d=length(vec2(v.x-clamp(v.x,0.,v.z),v.y));
   gl_FragColor=vec4(.028,.062,.04,v.w*(1.-smoothstep(.14,1.,d)));}`});
 mat.forceSinglePass=true;
 const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;scene.add(mesh);
 const pts=Array.from({length:17},()=>vec()),head=vec(),toe=vec(),heel=vec();
 const distantJoints=[2,4,5,8,11,13,14,16];
 let n=0;
 function cast(a,b,r,alpha,project=true,contact=0){
  if(night&&project)projectBone(a,b,r*1.14,alpha*.31,true,-.51,-.46);
  projectBone(a,b,r,project?alpha*strength:alpha,project,reach,reach*.77,contact);
 }
 function projectBone(a,b,r,alpha,project,sx,sz,contact=0){
  const ah=project?Math.max(0,a.y):0,bh=project?Math.max(0,b.y):0;
  // A raised limb casts a broader, softer shadow than a planted boot.
  const spread=1+Math.min(.36,(ah+bh)*.09);
  r*=spread;alpha/=spread;
  const x=a.x+ah*sx,z=a.z+ah*sz;
  const dx=b.x+bh*sx-x,dz=b.z+bh*sz-z,len=Math.hypot(dx,dz);
  const ux=len>1e-5?dx/len:1,uz=len>1e-5?dz/len:0;
  const end=len+r,extent=end/r,span=len/r,tip=alpha+contact;
  let offset=n*28;
  for(let j=0;j<4;j++){
   const along=j&1?end:-r,across=j&2?r:-r;
   data[offset++]=x+ux*along-uz*across;
   data[offset++]=.012;
   data[offset++]=z+uz*along+ux*across;
   data[offset++]=j&1?extent:-1;
   data[offset++]=j&2?1:-1;
   data[offset++]=span;
   data[offset++]=j&1?tip:alpha;
  }
  n++;
 }
 // Reuse the exact goal-frame and corner-flag endpoints. Project these
 // once and reserve their vertices at the head of the same shadow batch.
 for(const {a,b,r} of poles)cast(a,b,r*1.65,.36);
 const fixed=n;
 return {
  reach,strength,
  add(slot,s,distant=false){
   slot.root.updateMatrixWorld(true);
   const bones=slot.skin.skeleton.bones;
   const near=h=>1-T.MathUtils.smoothstep(h/s,.014,.215);
   if(distant){
    // Below 32 pixels, separate elbow, shin and boot penumbras overlap.
    // Keep the moving silhouette and two independent planted feet.
    for(const i of distantJoints)pts[i].setFromMatrixPosition(bones[i].matrixWorld);
    cast(pts[2],pts[4],.33*s,.31);cast(pts[11],pts[14],.22*s,.25);
    cast(pts[5],pts[8],.19*s,.23);
    // Fold sole contact into the leg endpoints instead of adding quads.
    for(let foot=13;foot<=16;foot+=3)cast(pts[foot-2],pts[foot],.13*s,.26,true,.22*near(pts[foot].y));
    return;
   }
   for(let i=2;i<17;i++)pts[i].setFromMatrixPosition(bones[i].matrixWorld);
   cast(pts[2],pts[4],.25*s,.254);cast(pts[11],pts[14],.18*s,.208);
   cast(pts[5],pts[8],.14*s,.18);
   head.set(0,.149,0).applyMatrix4(bones[4].matrixWorld);
   cast(head,head,.15*s,.29);
   for(let i=5;i<=8;i+=3){
    cast(pts[i],pts[i+1],.096*s,.225);cast(pts[i+1],pts[i+2],.085*s,.223);
    const f=i+8,foot=bones[f].matrixWorld;
    cast(pts[f-2],pts[f-1],.128*s,.238);cast(pts[f-1],pts[f],.093*s,.234);
    heel.set(0,.08,.124).applyMatrix4(foot);toe.set(0,.238,.007).applyMatrix4(foot);
    cast(heel,toe,.092*s,.245);
    // Separate the sole and toe contact from the long directional shadow.

    const rear=near(heel.y),front=near(toe.y);
    if(rear+front>.01)cast(heel,toe,.133*s,.19*(rear+front),false);
    if(front>.01)cast(toe,toe,.094*s,.23*front,false);
    for(const j of [i+2,f-1]){
     const w=near(pts[j].y-(j===f-1?.055:.021)*s);
     if(w>.01)cast(pts[j],pts[j],(j===f-1?.152:.09)*s,.34*w,false);
    }
   }
   const hip=1-T.MathUtils.smoothstep(pts[2].y/s,.15,.56);
   if(hip>0)cast(pts[11],pts[14],.236*s,.38*hip,false);
  },
  finish(){
   geo.setDrawRange(0,n*6);
   if(n===fixed)return;
   // Only the visible part of this dynamic buffer is consumed this frame.
   stream.clearUpdateRanges();
   stream.addUpdateRange(fixed*28,(n-fixed)*28);
   stream.needsUpdate=true;n=fixed;
  }
 };
}
export function makeFootball(scene){
 // Truncate each icosahedron edge at one third. The old vertices become
 // pentagons and the old triangles become hexagons. All panels use one draw.
 const phi=(1+Math.sqrt(5))/2,vertices=[];
 for(const a of [-1,1])for(const b of [-phi,phi])vertices.push(vec(0,a,b),vec(a,b,0),vec(b,0,a));
 const adjacent=(i,j)=>i!==j&&vertices[i].distanceToSquared(vertices[j])<4.01;
 const corner=(i,j)=>vertices[i].clone().multiplyScalar(2).add(vertices[j]).normalize();
 const positions=[],normals=[],uv=[];
 function panel(rim){
  const center=rim.reduce((c,p)=>c.add(p),vec()).normalize();
  const orient=vec().crossVectors(rim[0],rim[1]).dot(center);
  if(orient<0)rim.reverse();
  const base=rim.length===5?0:128;
  function v(p,x,y){
   positions.push(p.x*.11,p.y*.11,p.z*.11);normals.push(p.x,p.y,p.z);
   uv.push((base+x)/256,1-y/128);
  }
  for(let i=0;i<rim.length;i++){
   const a=rim[i],b=rim[(i+1)%rim.length],m=a.clone().add(b).normalize();
   v(center,64,118);v(a,10,10);v(m,64,10);
   v(center,64,118);v(m,64,10);v(b,118,10);
  }
 }
 for(let i=0;i<vertices.length;i++){
  const neighbors=vertices.map((_,j)=>j).filter(j=>adjacent(i,j));
  const axis=vertices[i].clone().normalize();
  const u=vec().crossVectors(axis,vec(0,1,0)).normalize(),v=vec().crossVectors(axis,u);
  const angle=p=>Math.atan2(v.dot(p),u.dot(p));
  panel(neighbors.map(j=>corner(i,j)).sort((a,b)=>angle(a)-angle(b)));
  for(const j of neighbors)if(j>i)for(const k of neighbors)if(k>j&&adjacent(j,k)){
   panel([corner(i,j),corner(j,i),corner(j,k),corner(k,j),corner(k,i),corner(i,k)]);
  }
 }
 const geo=new T.BufferGeometry();
 for(const [name,values,n] of [['position',positions,3],['normal',normals,3],['uv',uv,2]])geo.setAttribute(name,new T.Float32BufferAttribute(values,n));
 // Keep the base white when a panel occupies less than one screen pixel.
 const tex=atlas(256,128,c=>{
  c.fillStyle='#ffffff';c.fillRect(0,0,256,128);
  c.fillStyle='#cbd6e1';c.fillRect(0,9,256,2);
  c.fillStyle='#203958';c.fillRect(0,33,128,95);
 });
 const ball=new T.Mesh(geo,new T.MeshLambertMaterial({map:tex,emissive:0x484e57,toneMapped:false}));
 const shade=atlas(64,64,c=>{
  const g=c.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'rgba(6,14,8,1)');g.addColorStop(.34,'rgba(8,15,8,.84)');
  g.addColorStop(.65,'rgba(10,20,13,.36)');g.addColorStop(1,'rgba(12,23,14,0)');
  c.fillStyle=g;c.fillRect(0,0,64,64);
 });
 // Live display scales this plane with the ball and fades it with altitude.
 const plane=new T.PlaneGeometry(.35,.30);plane.rotateX(-Math.PI/2);plane.translate(.014,0,.009);
 const shadow=new T.Mesh(plane,new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false,opacity:.76,toneMapped:false}));
 scene.add(ball,shadow);ball.userData.shadow=shadow;return ball;
}
