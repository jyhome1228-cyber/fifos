// Only sample the game's own card artwork. Components are sRGB bytes.
// Keep tiny per-crop results, not a season's worth of decoded sprite sheets.
const pendingSheets = new Map(), samples = new Map();
const base = new URL('../', import.meta.url);
const local = path => typeof path === 'string' && /^public\/assets\/players\/[a-z0-9_./-]+\.(webp|png|jpe?g)$/i.test(path) && !path.includes('..');

function portrait(player) {
  const d = player?.portrait, c = d?.crop, f = player?.face;
  if (local(d?.path) && [d.sheetWidth,d.sheetHeight,c?.x,c?.y,c?.width,c?.height].every(Number.isFinite)
     && c.x >= 0 && c.y >= 0 && c.width > 0 && c.height > 0
     && c.x+c.width <= d.sheetWidth && c.y+c.height <= d.sheetHeight) {
    return [d.path,c.x/d.sheetWidth,c.y/d.sheetHeight,c.width/d.sheetWidth,c.height/d.sheetHeight];
  }
  // Packs specify CSS grid percentages, including the older 3 x 2 sheets.
  const legacy = /^https:\/\/nineworksdatabase\.planus253\.workers\.dev\/cdn\/uncategorized\/([a-z0-9-]+\.webp)$/i.exec(f?.url);
  const path = f?.path ?? (legacy ? 'public/assets/players/legends/'+legacy[1] : typeof f?.url === 'string' ? f.url.replace(/^\//,'') : null);
  if (!local(path) || ![f.cols,f.rows].every(n=>Number.isInteger(n) && n>=1 && n<=8)
    || ![f.x,f.y].every(n=>Number.isFinite(n) && n>=0 && n<=100)) return null;
  const cell = (v,n)=>Math.round(v*(n-1)/100)/n;
  return [path,cell(f.x,f.cols),cell(f.y,f.rows),1/f.cols,1/f.rows];
}

function loadSheet(path) {
  if (!pendingSheets.has(path)) {
    const promise = new Promise((resolve,reject)=>{
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.decoding = 'async';
      // Loading a compressed sheet does not guarantee decoded pixels. Avoid
      // doing that work synchronously in the first getImageData() call.
      img.onload = ()=>img.decode?img.decode().then(()=>resolve(img),reject):resolve(img);
      img.onerror = reject;
      img.src = new URL(path,base).href;
    }).finally(()=>pendingSheets.delete(path));
    pendingSheets.set(path,promise);
  }
  return pendingSheets.get(path);
}

// Trim shadows and highlights without mixing channels from unrelated pixels.
function tone(pixels,low,high) {
  if (pixels.length < 10) return null;
  pixels.sort((a,b)=>a[3]-b[3]);
  const mid = pixels.slice(Math.floor(low*pixels.length),Math.ceil(high*pixels.length));
  return [0,1,2].map(i=>Math.round(mid.reduce((s,p)=>s+p[i],0)/mid.length));
}

export function sample(img,[,x,y,w,h],canvas=document.createElement('canvas')) {
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d',{willReadFrequently:true});
  const width=img.naturalWidth||img.width,height=img.naturalHeight||img.height;
  ctx.drawImage(img,x*width,y*height,w*width,h*height,0,0,64,64);
  const data=ctx.getImageData(0,0,64,64).data;
  const head=[],cheeks=[],crown=[];
  let top=-1;
  for (let j=0;j<26;j++) {
    const row=[];
    for (let i=22;i<42;i++) {
      const k=(j*64+i)*4,r=data[k],g=data[k+1],b=data[k+2],v=.25*r+.60*g+.15*b;
      if(data[k+3]<208 || v>237 || (v>190 && Math.max(r,g,b)-Math.min(r,g,b)<16)) continue;
      row.push([r,g,b,v]);
    }
    if(top<0 && row.length>=6) top=j;
    if(top<0) continue;
    const offset=j-top;
    if(offset>=0 && offset<=3) crown.push(...row);
    if(offset<8 || offset>22) continue;
    for(const p of row) {
      const [r,g,b,v]=p;
      if(v<32 || r-g<5 || g<b-4 || r-b<9 || r>g*1.86 || b<g*.44) continue;
      if(offset<=20) cheeks.push(p);
      head.push(p);
    }
  }
  const skin=tone(cheeks.length>=18?cheeks:head,.52,.78);
  const hair=tone(crown,.20,.53);
  // With no visible change from scalp to face, omit a contrasting hair cap.
  const shade=tone(crown,.05,.17);
  const bald=skin && hair && crown.length>=30 && Math.hypot(...skin.map((n,i)=>n-shade[i]))<34
    && Math.hypot(...hair.map((n,i)=>n-shade[i]))<18;
  return {skin,hair,...(bald?{bald:true}:{})};
}

function storeSample(crop,promise){
  const entry={};
  entry.ready=promise.catch(()=>({skin:null,hair:null})).then(result=>entry.result=result);
  if(samples.size>=512)samples.delete(samples.keys().next().value);
  samples.set(crop.join('|'),entry);
}
const fromImage=crop=>loadSheet(crop[0]).then(img=>sample(img,crop));

// A match can request all 22 portraits together. Avoid a synchronous
// canvas readback for each player while the starting XI is animated.
export function warmPalettes(players){
  if(!players?.length||typeof document==='undefined'||base.origin!==globalThis.location?.origin)return;
  const crops=[];
  for(const p of players){
    const crop=portrait(p.profile||p);
    if(crop&&!samples.has(crop.join('|')))crops.push(crop);
  }
  if(!crops.length)return;
  let worker;
  if(typeof Worker==='function'&&typeof OffscreenCanvas==='function'&&typeof createImageBitmap==='function'){
    try{worker=new Worker(new URL('./portrait-worker.mjs?v=boot17',import.meta.url),{type:'module'});}catch{}
  }
  if(!worker){for(const p of players)getPalette(p.profile||p);return;}
  const groups=new Map();
  for(const crop of crops){
    if(samples.has(crop.join('|')))continue;
    if(!groups.has(crop[0]))groups.set(crop[0],[]);
    storeSample(crop,new Promise(resolve=>groups.get(crop[0]).push({crop,resolve})));
  }
  const finish=(path,results)=>{
    const jobs=groups.get(path);if(!jobs)return;
    groups.delete(path);
    jobs.forEach(({resolve,crop},i)=>resolve(results?.[i]||fromImage(crop)));
    if(!groups.size){clearTimeout(timer);worker.terminate();}
  };
  const fallback=()=>{for(const path of groups.keys())finish(path);};
  const timer=setTimeout(fallback,10000);
  worker.onmessage=({data})=>finish(data.path,data.results);
  worker.onerror=e=>{e.preventDefault();fallback();};
  worker.onmessageerror=fallback;
  try{worker.postMessage([...groups.values()].map(list=>list.map(job=>job.crop)));}
  catch{fallback();}
}

export function getPalette(player,callback) {
  const id=String(player?.id??''), fallback={id,skin:null,hair:null};
  if (typeof Image==='undefined' || typeof document==='undefined' || base.origin!==globalThis.location?.origin) return fallback;
  const crop=portrait(player);
  if(!crop) return fallback;
  const key=crop.join('|');
  if(!samples.has(key))storeSample(crop,fromImage(crop));
  const entry=samples.get(key);
  if(entry.result) return {id,...entry.result};
  if(typeof callback==='function') entry.ready.then(result=>callback({id,...result}));
  return fallback;
}
