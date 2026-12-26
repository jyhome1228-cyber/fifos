// The match engine and camera stay on the page. Only static pixels cross
// this boundary. No player, career, or simulation data is needed here.
import {createGrass} from './grass.mjs?v=turf18';
import {paintCrowd} from './grandstand.mjs?v=stands18';
self.onmessage=({data:{home,away,compact}})=>{
 const terrace=(team,seed)=>{
  const scale=compact?.5:1;
  const canvas=new OffscreenCanvas(1536*scale,768*scale);
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.scale(scale,scale);
  paintCrowd(ctx,team,seed);
  return canvas.transferToImageBitmap();
 };
 const grass=createGrass(compact).transferToImageBitmap();
 const lower=terrace(home,971),visitors=terrace(away,441);
 self.postMessage({grass,lower,visitors},[grass,lower,visitors]);
};
