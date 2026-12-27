"use strict";
(function(root){
 // Render-only treatment for existing white-paper portraits.
 // Never replace the source atlas or remove all bright pixels: only connected
 // near-white paper reached from a cell boundary is eligible for transparency.
 function removePaper(rgba,w,h){
  if(!rgba||rgba.length!==w*h*4||w<2||h<2)return 0;
  const seen=new Uint8Array(w*h),queue=new Int32Array(w*h);
  let tail=0,head=0;
  function enqueue(i){
   if(seen[i])return;
   const x=i%w,y=Math.floor(i/w),j=i*4;
   // No bottom seeds: white highlights enclosed by the player stay opaque.
   const r=rgba[j],g=rgba[j+1],b=rgba[j+2],lo=Math.min(r,g,b),hi=Math.max(r,g,b);
   if(rgba[j+3]<240||lo<238||hi-lo>22)return;
   seen[i]=1;queue[tail++]=i;
  }
  for(let x=0;x<w;x++)enqueue(x);
  for(let y=0;y<h;y++){for(const i of [y*w,y*w+w-1]){const j=i*4;if(y<h*.82||Math.min(rgba[j],rgba[j+1],rgba[j+2])>=246)enqueue(i)}}
  while(head<tail){
   const i=queue[head++],x=i%w;
   if(x>0)enqueue(i-1);if(x<w-1)enqueue(i+1);
   if(i>=w){enqueue(i-w);if(x>0)enqueue(i-w-1);if(x<w-1)enqueue(i-w+1)}
   if(i<(h-1)*w){enqueue(i+w);if(x>0)enqueue(i+w-1);if(x<w-1)enqueue(i+w+1)}
  }
  // Not a white-background source, or invalid atlas. Keep it intact.
  if(tail<w*h*.012||tail>w*h*.85)return 0;
  // A few curls enclose tiny islands of untouched white paper. A strict
  // paper-white test plus distance-to-background avoids deleting facial highlights.
  const dist=new Uint8Array(w*h);dist.fill(127);
  for(let i=0;i<w*h;i++){if(seen[i]){dist[i]=0;continue;}const x=i%w;if(x)dist[i]=Math.min(dist[i],dist[i-1]+1);if(i>=w)dist[i]=Math.min(dist[i],dist[i-w]+1)}
  for(let i=w*h-1;i>=0;i--){const x=i%w;if(x<w-1)dist[i]=Math.min(dist[i],dist[i+1]+1);if(i<(h-1)*w)dist[i]=Math.min(dist[i],dist[i+w]+1)}
  const visited=new Uint8Array(w*h);
  for(let i=0;i<Math.floor(h*.66)*w;i++){
   if(seen[i]||visited[i]||dist[i]>10)continue;
   const pure=k=>{const j=k*4;return !seen[k]&&!visited[k]&&dist[k]<=10&&Math.min(rgba[j],rgba[j+1],rgba[j+2])>=246&&Math.max(rgba[j],rgba[j+1],rgba[j+2])-Math.min(rgba[j],rgba[j+1],rgba[j+2])<=9};
   if(!pure(i))continue;
   let n=1,from=0,closest=dist[i];queue[0]=i;visited[i]=1;
   const visit=k=>{if(k<0||k>=w*Math.floor(h*.66)||!pure(k))return;visited[k]=1;closest=Math.min(closest,dist[k]);queue[n++]=k};
   while(from<n){const k=queue[from++],x=k%w;if(x)visit(k-1);if(x<w-1)visit(k+1);visit(k-w);visit(k+w)}
   if(closest<=5&&n<w*h*.005)for(let j=0;j<n;j++)seen[queue[j]]=1;
  }
  // Feather only the next two light, neutral edge pixels. Dark hair is never
  // eroded, and bright areas enclosed by the athlete do not enter this pass.
  const fringe=new Uint8Array(w*h);
  for(let i=0;i<w*h;i++)if(seen[i])rgba[i*4+3]=0;
  for(let pass=1;pass<=2;pass++){
   for(let i=0;i<w*h;i++){
    if(seen[i]||fringe[i])continue;
    const j=4*i,x=i%w,near=k=>seen[k]||fringe[k]===pass-1&&pass>1;
    const adjacent=(x>0&&near(i-1))||(x<w-1&&near(i+1))||(i>=w&&near(i-w))||(i<(h-1)*w&&near(i+w));
    if(!adjacent)continue;
    const r=rgba[j],g=rgba[j+1],b=rgba[j+2],lo=Math.min(r,g,b),hi=Math.max(r,g,b);
    const range=pass===1?76:54;
    if(lo<255-range||hi-lo>33||rgba[j+3]<240)continue;
    const a=Math.max(pass===1?.12:.28,Math.min(1,(255-lo)/range));
    if(a===1)continue;
    fringe[i]=pass;
    rgba[j]=Math.round(Math.max(0,(r-255*(1-a))/a));
    rgba[j+1]=Math.round(Math.max(0,(g-255*(1-a))/a));
    rgba[j+2]=Math.round(Math.max(0,(b-255*(1-a))/a));
    rgba[j+3]=Math.round(a*rgba[j+3]);
   }
  }
  return tail;
 }
 root.FORZACollectorMatte={removePaper};
 if(!root.document||!root.MutationObserver)return;
 const selector='.fe-card[data-edition="legend"]:not([data-series="pioneers"]) .card-face-custom .pack-face img';
 const state=new WeakMap(),cache=new Map();let observer;
 function number(s){return parseFloat(s)/100}
 function reset(img){const parent=img.parentElement;if(!parent)return;parent.classList.remove('collector-matte-ready');parent.querySelector('canvas.collector-matte-canvas')?.remove()}
 async function render(img){
  if(!img.isConnected||!img.matches(selector))return;
  const src=img.currentSrc||img.src;
  if(!src||state.get(img)===src)return;
  state.set(img,src);reset(img);
  try{
   await img.decode();
   if(!img.isConnected||!img.matches(selector)||(img.currentSrc||img.src)!==src||state.get(img)!==src)return;
   const cols=number(img.style.width),rows=number(img.style.height),col=-number(img.style.left),row=-number(img.style.top);
   if(![cols,rows,col,row].every(Number.isInteger)||cols<1||rows<1||col<0||row<0||col>=cols||row>=rows||!img.naturalWidth||!img.naturalHeight)return;
   const cw=img.naturalWidth/cols,ch=img.naturalHeight/rows,w=Math.max(2,Math.min(448,Math.round(cw))),h=Math.max(2,Math.min(448,Math.round(ch)));
   const key=[src,cols,rows,col,row,w,h].join("|");
   let pixels=cache.get(key);
   if(pixels===null)return;
   const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;canvas.className="collector-matte-canvas";canvas.setAttribute("aria-hidden","true");
   const ctx=canvas.getContext("2d",{willReadFrequently:true});if(!ctx)return;
   if(!pixels){
    ctx.drawImage(img,col*cw,row*ch,cw,ch,0,0,w,h);pixels=ctx.getImageData(0,0,w,h);
    if(!removePaper(pixels.data,w,h)){cache.set(key,null);return;}
    if(cache.size>=48)cache.delete(cache.keys().next().value);
    cache.set(key,pixels);
   }
   ctx.putImageData(pixels,0,0);
   // The original remains in the DOM (and is retained for fallback/full-resolution swaps).
   img.parentElement.append(canvas);img.parentElement.classList.add('collector-matte-ready');
  }catch(_){/* CORS, a broken image, or unavailable canvas: retain the source. */}
 }
 function schedule(img){if(!img.matches(selector))return; if(observer){observer.observe(img)}else render(img)}
 function scan(node){if(node.nodeType!==1)return;if(node.matches(selector))schedule(node);node.querySelectorAll(selector).forEach(schedule)}
 function start(){
  if(root.IntersectionObserver)observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){observer.unobserve(e.target);render(e.target)}},{rootMargin:"200px"});
  scan(document.body);
  new MutationObserver(entries=>{for(const e of entries){if(e.type==="attributes"){if(e.target.matches(selector)){state.delete(e.target);reset(e.target);schedule(e.target);}}else for(const n of e.addedNodes)scan(n)}}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["src"]});
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
})(globalThis);
