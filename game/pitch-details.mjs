// Static grounds equipment and inexpensive soft contact shadows.
import {THREE as T} from './3d-test/vendor/three-runtime.mjs';
import {createGrass} from './grass.mjs?v=1';
import {buildGrandstand} from './grandstand.mjs?v=1';
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
function atlas(w,h,paint){
 const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'));
 const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;return texture;
}
function addNetting(scene){
 const net=atlas(128,128,ctx=>{
  ctx.strokeStyle='rgba(238,243,235,.95)';ctx.lineWidth=2.2;
  ctx.beginPath();
  for(let i=8;i<128;i+=16){ctx.moveTo(i,0);ctx.lineTo(i,128);ctx.moveTo(0,i);ctx.lineTo(128,i);}ctx.stroke();
 });
 net.wrapS=net.wrapT=T.RepeatWrapping;
 const vertices=[],uv=[];
 function netQuad(a,b,c,d,w,h){
  for(const p of [a,b,c,a,c,d])vertices.push(...p);
  uv.push(0,0,w,0,w,h,0,0,w,h,0,h);
 }
 for(const side of [-1,1]){
  const front=52.5*side,back=54.75*side,top=53.56*side;
  for(const z of [-3.66,3.66])netQuad([front,.04,z],[back,.04,z],[top,2.44,z],[front,2.44,z],1.9,2.5);
  netQuad([front,2.44,-3.66],[front,2.44,3.66],[top,2.44,3.66],[top,2.44,-3.66],7,1.1);
  netQuad([back,.04,-3.66],[back,.04,3.66],[top,2.44,3.66],[top,2.44,-3.66],7,2.6);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 const mat=new T.MeshBasicMaterial({map:net,side:T.DoubleSide,transparent:true,opacity:.69,depthWrite:false,toneMapped:false});
 mat.forceSinglePass=true;scene.add(new T.Mesh(g,mat));
}
export function buildGround(scene,renderer,colors){
 scene.background=new T.Color(0x394b53);
 scene.add(new T.HemisphereLight(0xfffefa,0x959775,2.08));
 const sun=new T.DirectionalLight(0xfff5e5,2.75);sun.position.set(-44,73,-34);scene.add(sun);
 const grass=new T.CanvasTexture(createGrass());grass.colorSpace=T.SRGBColorSpace;grass.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
 function surface(w,h,material,y){
  const g=new T.PlaneGeometry(w,h);g.rotateX(-Math.PI/2);
  const m=new T.Mesh(g,new T.MeshBasicMaterial({...material,toneMapped:false}));m.position.y=y;scene.add(m);
 }
 surface(132,96,{color:0x3b5334},-.018);surface(115,78,{map:grass},0);
 buildGrandstand(T,scene,colors);
 const positions=[],normals=[],colorsArray=[];
 function triangle(a,b,c,tint){
  const n=vec().crossVectors(vec().subVectors(b,a),vec().subVectors(c,a)).normalize();
  for(const p of [a,b,c]){positions.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);colorsArray.push(tint.r,tint.g,tint.b);}
 }
 const white=new T.Color('#f7f8f5'),yellow=new T.Color('#ffd84b'),red=new T.Color('#ec5233');
 function bar(a,b,r=.06){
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
 }
 const posts=new T.BufferGeometry();
 for(const [name,array] of [['position',positions],['normal',normals],['color',colorsArray]])posts.setAttribute(name,new T.Float32BufferAttribute(array,3));
 scene.add(new T.Mesh(posts,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})));
 addNetting(scene);
}
export function buildShadows(scene){
 const shade=atlas(128,128,ctx=>{
  function mark(x,y,rx,ry,alpha,angle=0){
   ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(rx,ry);
   const grad=ctx.createRadialGradient(0,0,0,0,0,1);
   grad.addColorStop(0,'rgba(12,23,16,'+alpha+')');grad.addColorStop(.6,'rgba(12,23,16,'+alpha*.78+')');grad.addColorStop(1,'rgba(12,23,16,0)');
   ctx.fillStyle=grad;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  mark(31,38,29,15,.55);mark(49,52,29,9,.42,.44);mark(63,67,35,9,.37,.92);
  mark(75,72,26,18,.52,.65);mark(94,88,12,11,.53);
 });
 const geo=new T.PlaneGeometry(2.44,2.16);geo.rotateX(-Math.PI/2);geo.translate(.63,0,.44);
 const shadows=new T.InstancedMesh(geo,new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false,opacity:.8}),22);
 shadows.frustumCulled=false;scene.add(shadows);return shadows;
}
export function makeFootball(scene){
 const tex=atlas(256,128,c=>{
  c.fillStyle='#fff';c.fillRect(0,0,256,128);c.fillStyle='#172038';
  for(let j=0;j<4;j++)for(let i=-1;i<6;i++){
   const x=51.2*(i+(j%2)*.5),y=9+36*j;
   c.beginPath();for(let k=0;k<5;k++){const a=2*Math.PI*k/5;c.lineTo(x+9*Math.cos(a),y+8*Math.sin(a));}c.fill();
  }
 });
 const ball=new T.Mesh(new T.SphereGeometry(.11,14,10),new T.MeshLambertMaterial({map:tex,emissive:0x515151}));
 const ground=new T.CircleGeometry(.16,12);ground.rotateX(-Math.PI/2);
 const shadow=new T.Mesh(ground,new T.MeshBasicMaterial({color:0x102013,transparent:true,opacity:.68,depthWrite:false}));
 scene.add(ball,shadow);ball.userData.shadow=shadow;return ball;
}
