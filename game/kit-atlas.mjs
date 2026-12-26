// The Player 03 scan uses a magenta background. Extend nearest foreground
// texels across it, preserving the same breadth-first order across yields.
export function* extendKitEdges(d,w,h,block=w*h){
 const count=w*h,marked=new Uint8Array(count),queue=new Int32Array(count);
 let tail=0,head=0;
 for(let first=0;first<count;first+=block){
  const end=Math.min(first+block,count);
  for(let k=first;k<end;k++){
   const i=k*4,r=d[i],g=d[i+1],b=d[i+2];
   if(r>160&&b>150&&r-g>90&&b-g>90)marked[k]=1;
   else queue[tail++]=k;
  }
  yield;
 }
 const fill=(j,q)=>{
  if(!marked[j])return;
  marked[j]=0;
  const i=j*4;
  d[i]=d[q];d[i+1]=d[q+1];d[i+2]=d[q+2];d[i+3]=255;
  queue[tail++]=j;
 };
 while(head<tail){
  const end=head+block;
  while(head<tail&&head<end){
   const k=queue[head++],x=k%w,q=k*4;
   if(x>0)fill(k-1,q);
   if(x<w-1)fill(k+1,q);
   if(k>=w)fill(k-w,q);
   if(k<count-w)fill(k+w,q);
  }
  yield;
 }
}

// Only the jersey image goes to the worker. Keep the original untouched
// until a valid atlas arrives, so a blocked worker can use the same source.
export function workerAtlas(image){
 if(typeof Worker!=='function'||typeof createImageBitmap!=='function'||
    typeof OffscreenCanvas!=='function'||!OffscreenCanvas.prototype.transferToImageBitmap)return;
 return new Promise(resolve=>{
  let worker;
  try{worker=new Worker(import.meta.url,{type:'module'});}catch{return resolve();}
  const height=Math.round(image.height*512/image.width);
  function finish(result){
   if(!worker){result?.close?.();return;}
   clearTimeout(timer);
   worker.terminate();worker=null;
   resolve(result);
  }
  const timer=setTimeout(finish,1100);
  worker.onmessage=({data})=>{
   if(data?.width===512&&data.height===height)finish(data);
   else{data?.close?.();finish();}
  };
  worker.onerror=e=>{e.preventDefault();finish();};
  worker.onmessageerror=()=>finish();
  // Transferring the decoded model's own ImageBitmap would detach it.
  Promise.resolve().then(()=>createImageBitmap(image)).then(copy=>{
   if(!worker){copy.close();return;}
   try{worker.postMessage(copy,[copy]);}catch{copy.close();finish();}
  }).catch(()=>finish());
 });
}

if(typeof DedicatedWorkerGlobalScope!=='undefined'&&self instanceof DedicatedWorkerGlobalScope){
 self.onmessage=({data:image})=>{
  const {width:w,height:h}=image;
  const canvas=new OffscreenCanvas(w,h);
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0);image.close();
  const pixels=ctx.getImageData(0,0,w,h);
  for(const _ of extendKitEdges(pixels.data,w,h)){} // drain without waiting for paint
  ctx.putImageData(pixels,0,0);
  const atlas=new OffscreenCanvas(512,Math.round(h*512/w));
  atlas.getContext('2d',{willReadFrequently:true}).drawImage(canvas,0,0,atlas.width,atlas.height);
  const output=atlas.transferToImageBitmap();
  self.postMessage(output,[output]);
 };
}
