// Process one sheet at a time. Retain only RGB triplets between fixtures.
import {sample} from './portrait-palette.mjs?v=fra-lower-live1';
const base=new URL('../',import.meta.url);
self.onmessage=async({data:sheets})=>{
 const canvas=new OffscreenCanvas(64,64);
 for(const crops of sheets){
  const path=crops[0][0];
  let image,results;
  try{
   const response=await fetch(new URL(path,base),{mode:'same-origin',cache:'force-cache'});
   if(!response.ok)throw Error('portrait');
   image=await createImageBitmap(await response.blob());
   results=crops.map(crop=>sample(image,crop,canvas));
  }catch{results=null;}
  finally{image?.close();}
  self.postMessage({path,results});
 }
};
