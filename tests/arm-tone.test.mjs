import assert from 'node:assert/strict';
import {test} from 'node:test';
import {applyLook,prepareLook} from '../game/player-look.mjs';

// Probe matching front/back UVs from Player 03. Use deliberately different
// baked exposures and include a patch contaminated by the old magenta key.
test('arm seams and palm roots keep the player skin tone at both atlas sizes',()=>{
 for(const width of [256,512]){
  const height=Math.round(width*1199/1312),ctx={canvas:{width,height},putImageData(){}};
  const data=new Uint8ClampedArray(width*height*4);
  const kit=[23,36,78,255],dark=[120,84,52,255],edge=[185,81,144,255],light=[211,168,134,255];
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
   const x=(i+.5)*1312/width,y=(j+.5)*1199/height;
   data.set(y<379?kit:x>656?dark:y>546?edge:light,(j*width+i)*4);
  }
  const mask=prepareLook(ctx,{data});
  for(const skin of [[100,61,40],[201,153,118],[232,185,151]]){
   const image={width,height,data:data.slice()};
   applyLook(ctx,{id:'probe',skin},image,mask);
   const sample=(x,y)=>{
    const k=(Math.floor(y*height/1199)*width+Math.floor(x*width/1312))*4;
    return image.data.slice(k,k+3);
   };
   const close=(a,b,tolerance)=>a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<=tolerance,
     width+'px: '+a+' vs '+b));
   close(sample(161,365),[23,36,78],0);
   for(const [front,back] of [[171,1140],[482,827],[115,1196],[538,771]]){
    close(sample(front,410),sample(back,410),9);
   }
   for(const [front,back,hand,y] of [[79,1232,110,469],[574,735,543,464]]){
    close(sample(front,560),sample(back,560),9);
    close(sample(front,560),sample(hand,y),15);
    close(sample(hand,y),skin.map(v=>v*.95),8);
   }
   // Compare the flexor and radial highlights to the hollow between them.
   // The reverse projection places the extensor ridge slightly further down.
   const flexor=sample(148,435)[0],hollow=sample(136,435)[0],radial=sample(120,435)[0];
   const extensor=sample(1195,460)[0]-sample(1179,460)[0];
   assert.ok(flexor-hollow>skin[0]*.04,'preserve the shorter flexor highlight');
   for(const delta of [radial-hollow,extensor]){
    assert.ok(delta>skin[0]*.10&&delta<skin[0]*.23,'moderate forearm contrast at '+width+'px');
   }
   assert.ok(sample(115,410)[0]>sample(171,410)[0]+7,'preserve inner elbow shadow');
  }
 }
});
