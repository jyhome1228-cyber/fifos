// Calibrated, original mini-face references. Full front/side/rear UV artwork
// can be registered independently without changing player IDs or roster saves.
const registry=Object.freeze({
 'ENG1-P-01':Object.freeze({
  path:'public/assets/face-on/ENG1-P-01.webp',
  // Source reference coordinates (normalised); target is Player 03's
  // 88x156 front-face patch. The front image has no side/rear information.
  eyeLeft:.429,eyeRight:.596,center:.512,
  rows:Object.freeze([[40,.205],[55,.273],[79,.350],[100,.455],[113,.493],[121,.522],[138,.60],[148,.66],[150,.67]])
 })
});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const samples=new Map();
export function faceReference(id){return registry[String(id)]||null;}
export function warpFacePoint(ref,x,y){
 const {rows}=ref;let j=1;while(j<rows.length-1&&y>rows[j][0])j++;
 const [a,b]=[rows[j-1],rows[j]],t=clamp((y-a[0])/(b[0]-a[0]),0,1);
 return [clamp(ref.center+(x-44)*(ref.eyeRight-ref.eyeLeft)/38,0,1),a[1]+(b[1]-a[1])*t];
}
export function prepareReference(image,ref){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=384;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 if(!ctx||!image.naturalWidth||image.naturalWidth!==image.naturalHeight)throw Error('Invalid square face reference');
 ctx.drawImage(image,0,0,384,384);
 const data=ctx.getImageData(0,0,384,384).data,out=new Uint8ClampedArray(88*156*4);
 for(let y=40;y<=150;y++)for(let x=8;x<80;x++){
  const [u,v]=warpFacePoint(ref,x,y),xx=u*383,yy=v*383,i=Math.floor(xx),j=Math.floor(yy),a=xx-i,b=yy-j,k=(y*88+x)*4;
  const d=Math.abs(x-44),edge=(1-smooth(27,35,d))*smooth(40,55,y)*(1-smooth(137,150,y));
  // Feather back to the original ears, neck and hair. No white jersey or
  // background is projected onto the existing UV island.
  for(let c=0;c<3;c++){const q=(j*384+i)*4+c,z1=data[q],z2=data[q+4]??z1,z3=data[q+1536]??z1,z4=data[q+1540]??z1;
   out[k+c]=(1-b)*((1-a)*z1+a*z2)+b*((1-a)*z3+a*z4);}
  out[k+3]=Math.round(255*edge);
 }
 return out;
}
export function loadReference(id){
 const ref=faceReference(id);if(!ref||typeof Image==='undefined'||typeof document==='undefined')return Promise.resolve(null);
 if(!samples.has(id)){
  const promise=new Promise(resolve=>{
   const img=new Image();img.decoding='async';
   img.onload=()=>{try{resolve(prepareReference(img,ref));}catch{resolve(null);}};
   img.onerror=()=>resolve(null);img.src=new URL('../'+ref.path+'?v=faceuv2',import.meta.url).href;
  });samples.set(id,promise);
 }
 return samples.get(id);
}
export function blendReference(dst,photo,mood=0){
 if(!photo||photo.length!==88*156*4)return;
 // The surrounding skin stays from the base atlas. In the small central
 // expression area reduce photo coverage as the animated mouth opens.
 const level=clamp(Number(mood)||0,-1,1),animated=Math.abs(level);
 for(let y=40;y<151;y++)for(let x=8;x<80;x++){
  const k=(y*88+x)*4,d=Math.abs(x-44);
  const mouth=smooth(106,116,y)*(1-smooth(129,139,y))*(1-smooth(15,26,d));
  const eye=smooth(68,75,y)*(1-smooth(84,92,y))*smooth(8,15,d);
  const mix=photo[k+3]/255*(.87-.54*animated*mouth-.25*animated*eye);
  if(mix<=.001)continue;
  for(let c=0;c<3;c++)dst[k+c]+=(photo[k+c]-dst[k+c])*mix;
 }
}
