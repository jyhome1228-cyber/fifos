// [haircut, hair luminance, facial hair, jaw, face length]. Appearance
// families are art IDs only. Never derive them from names or nationality.
const rows={
 W:[[2,164,0,0,0],[1,58,0,.25,0],[5,34,.56,.6,-.1],[3,111,0,-.4,.55],[4,120,.22,-.2,0],[0,97,.1,-.3,.3],[6,25,.3,.4,0],[9,181,0,.1,-.4],[17,58,.1,-.3,.3],[10,52,.63,.7,.2],[11,99,.23,.1,.2],[12,109,0,0,-.4],[7,38,.55,.6,-.1],[19,87,0,-.25,.4],[4,46,0,.14,0],[0,99,.38,.44,0],[5,89,0,-.35,0],[2,42,.42,.22,.4],[3,178,0,.06,-.27],[18,62,.42,.4,0]],
 B:[[7,24,.47,.1,0],[1,24,0,.3,0],[7,181,.18,.4,0],[6,23,.24,-.3,.4],[8,25,0,-.15,0],[0,27,.15,-.36,.38],[9,25,.45,.25,0],[18,142,0,-.3,-.2],[15,27,0,-.3,.2],[16,29,.6,.4,.2],[13,25,0,0,.3],[0,27,.68,.5,-.2],[7,31,.13,.6,0],[4,29,.3,-.2,.25],[7,91,0,0,0],[0,24,.64,.5,0],[5,24,0,-.35,-.1],[15,21,.3,.2,.14],[7,26,.21,.04,-.3],[9,70,.55,.3,0]],
 A:[[4,27,0,-.1,0],[19,43,.2,-.3,.45],[1,25,0,.6,-.12],[3,159,0,-.45,.2],[5,24,.55,.25,0],[11,25,.28,.35,.2],[17,57,0,-.32,-.3],[7,24,.62,.25,.17],[0,33,.25,.4,0],[10,26,.21,-.25,.15]]
};
const tones={W:[220,171,140],B:[122,79,55],A:[199,143,104]};
const cuts=[[0,1],[2,3,4,5,17,19],[7,8,9,18],[10,11,12,13,14,15,16]];
export const catalog=Object.entries(rows).flatMap(([group,list])=>list.map(([cut,light,beard,jaw,length],i)=>{
 const id=group+String(i+1).padStart(2,'0');
 return {id,cut,light,beard,jaw,length,skin:id==='A08'?[163,105,76]:id==='A05'?[178,123,84]:id==='B15'?[173,109,75]:tones[group],bald:['W06','W16','A09','B06','B12','B16'].includes(id)};
}));
const byId=new Map(catalog.map(row=>[row.id,row]));
export function selectFace(profile,look){
 const id=String(look.id||profile.id||'').replace(/^PACK-/,'');
 const explicit=byId.get(profile.appearancePreset)||byId.get(profile.faceType);
 if(explicit)return explicit;
 if(id==='ENG1-P-20')return byId.get('B01');
 const identity=look.identity||{},style=profile.hairStyle??look.cut,skin=look.skin,hair=look.hair;
 let best=Infinity,chosen;
 for(const row of catalog){
  let hash=2166136261;
  for(const c of row.id+':'+id)hash=Math.imul(hash^c.charCodeAt(0),16777619);
  hash=Math.imul(hash^(hash>>>16),0x7feb352d);
  let score=(hash>>>0)/4294967296*.85;
  if(skin)score+=row.skin.reduce((s,v,i)=>s+((v-skin[i])/53)**2,0);
  if(hair)score+=Math.min(2.8,((row.light-(hair[0]+hair[1]*2+hair[2])/4)/65)**2);
  if(Number.isInteger(style)&&style!==row.cut)score+=cuts.some(g=>g.includes(style)&&g.includes(row.cut))?.68:2.2;
  if(!!(profile.bald??look.bald)!==row.bald)score+=profile.bald||look.bald?6:1;
  if(identity.confidence)score+=identity.confidence*(Math.abs(row.jaw-(identity.mandible||0))*.52+Math.abs(row.length-(identity.faceLength||0))*.45+Math.abs(row.beard-(identity.beard||0))*2);
  if(score<best){chosen=row;best=score}
 }
 return chosen;
}
export function unpackFace(buf){
 const view=new DataView(buf),n=view.getUint32(0,true),count=view.getUint32(4,true),ring=view.getUint32(8,true),offset=12+n*10+count*2;
 if(!n||n>65000||ring+49>n||!count||count%3||offset>=buf.byteLength)throw Error('Invalid face asset');
 const positions=new Float32Array(n*3),uv=new Float32Array(n*2);
 for(let i=0;i<n;i++){
  const k=12+i*10;
  for(let j=0;j<3;j++)positions[i*3+j]=view.getInt16(k+j*2,true)/1e5+(j===1?1.65:0);
  for(let j=0;j<2;j++)uv[i*2+j]=view.getUint16(k+6+j*2,true)/65535;
 }
 // A view here would retain the entire response (including the WebP)
 // and structured clone would copy it to the fitter on every request.
 return {positions,uv,ring,segments:48,index:new Uint16Array(buf,12+n*10,count).slice(),image:buf.slice(offset)};
}
export async function loadFace(id,signal){
 if(!byId.has(id))throw Error('Unknown model');
 const res=await fetch(new URL('../public/assets/faces50/'+id+'.bin?v=f50a',import.meta.url),{signal});
 if(!res.ok)throw Error('Face '+res.status);
 const data=unpackFace(await res.arrayBuffer());
 const blob=new Blob([data.image],{type:'image/webp'});
 // Each mount owns its decode. No URL-keyed image cache entry for a
 // once-only texture. The original maps are opaque, unflipped sRGB.
 if(typeof createImageBitmap==='function'){
  let bitmap;
  try{
   bitmap=await createImageBitmap(blob,{imageOrientation:'from-image',premultiplyAlpha:'none',colorSpaceConversion:'none'});
  }catch{} // Some browsers can display WebP but cannot decode a WebP Blob into a bitmap.
  if(signal?.aborted){
   bitmap?.close();
   throw signal.reason??new DOMException('Face request cancelled','AbortError');
  }
  if(bitmap?.width&&bitmap.height)return {image:bitmap,data};
  bitmap?.close();
 }
 const image=new Image(),url=URL.createObjectURL(blob);
 try{image.src=url;await image.decode();return {image,data}}finally{URL.revokeObjectURL(url)}
}
