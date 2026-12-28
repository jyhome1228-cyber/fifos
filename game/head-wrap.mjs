// Head-only projection of the game's own orthographic character references.
// Native Player 03 keeps two UV islands: front at x327, back at x983.
// This is a calibrated projection onto that topology, not a new head rig.
const registry=Object.freeze({
 'ENG1-P-01':Object.freeze({front:'public/assets/face-on/ENG1-P-01.webp',turn:'public/assets/face-on/ENG1-P-01-turnaround.webp'})
});
export const HEAD_WRAP=Object.freeze({width:120,height:210,front:267,back:923,refWidth:512,refHeight:512});
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
function rows(y,anchors){let i=1;while(i<anchors.length-1&&y>anchors[i][0])i++;const [a,b]=[anchors[i-1],anchors[i]];return a[1]+(b[1]-a[1])*clamp((y-a[0])/(b[0]-a[0]));}
// Align scalp, forehead, eyes, nostrils, lips, chin and neckline to
// the native mesh. Side references align the two ear centres to y105.
const frontRows=[[16,.03],[48,.205],[63,.273],[87,.350],[108,.455],[121,.493],[129,.522],[156,.66],[177,.745],[203,.84]];
const sideRows=[[16,.03],[48,.17],[75,.30],[87,.36],[105,.45],[124,.54],[145,.66],[162,.72],[178,.77],[203,.83]];
const backRows=[[16,.028],[48,.165],[87,.36],[105,.46],[125,.55],[141,.65],[156,.71],[174,.80],[190,.805]];
// Horizontal coordinate from face centre, not the player's global x scale.
// The uv seam uses the same side reference location on both islands.
export function headProjection(back,d,y){
 const sign=d<0?-1:1,dist=Math.abs(d);
 const panel=back?(sign>0?2:0):(sign>0?0:2);
 const edge=smooth(27,47,dist)*smooth(54,51,dist);
 const sideMix=edge*smooth(47,69,y)*(1-smooth(150,177,y));
 const sideU=back?(panel===0?.77-(dist-29)*.0078:.23+(dist-29)*.0078):(panel===0?.40+(dist-29)*.010:.60-(dist-29)*.010);
 return {u:clamp((back?.5:.512)+d*(back?.005:.0044)),v:rows(y,back?backRows:frontRows),panel,sideU:clamp(sideU),sideV:rows(y,sideRows),sideMix};
}
function pic(img,cell=0,count=1){
 const s=HEAD_WRAP.refWidth,c=document.createElement('canvas');c.width=c.height=s;
 const ctx=c.getContext('2d',{willReadFrequently:true});
 if(!ctx||!img.naturalWidth||!img.naturalHeight||Math.abs(img.naturalWidth/img.naturalHeight-count)>.02)throw Error('Head reference has wrong aspect ratio');
 ctx.drawImage(img,cell*img.naturalWidth/count,0,img.naturalWidth/count,img.naturalHeight,0,0,s,s);
 return ctx.getImageData(0,0,s,s).data;
}
function sample(src,u,v){
 const n=HEAD_WRAP.refWidth,x=clamp(u)* (n-1),y=clamp(v)*(n-1),i=Math.min(n-2,Math.floor(x)),j=Math.min(n-2,Math.floor(y)),a=x-i,b=y-j,q=(j*n+i)*4,rgb=[];
 for(let c=0;c<3;c++)rgb.push((1-b)*((1-a)*src[q+c]+a*src[q+4+c])+b*((1-a)*src[q+4*n+c]+a*src[q+4*n+4+c]));
 // Reject white backdrop and yellow/blue jersey. No backdrop is painted onto
 // the scalp or ears. Reference is from the game's own art, not a photo feed.
 const [r,g,bl]=rgb,light=Math.max(...rgb),spread=light-Math.min(...rgb);
 const background=light>215&&spread<33;
 const jersey=(r>180&&g>115&&bl<72&&r-g<105)||(bl>r*1.2&&bl>g*1.1);
 return {rgb,valid:!background&&!jersey};
}
// Source reference samples stored independently of match-specific kit maps.
export function prepareHeadWrap(front,turn){
 const f=pic(front),views=[0,1,2].map(i=>pic(turn,i,3)),out=[];
 for(const back of [false,true]){
  const a=new Uint8ClampedArray(HEAD_WRAP.width*HEAD_WRAP.height*4);
  for(let y=0;y<HEAD_WRAP.height;y++)for(let x=0;x<HEAD_WRAP.width;x++){
   const d=x+.5-60,p=headProjection(back,d,y+.5),primary=sample(back?views[1]:f,p.u,p.v),side=sample(views[p.panel],p.sideU,p.sideV);
   const neck=(back?1-smooth(171,181,y):1-smooth(190,204,y));
   // Follow the existing atlas's narrowing jaw and collar shape. In
   // particular, do not stretch the ear reference into a vertical neck strip.
   const width=rows(y,back?[[16,16],[37,43],[65,49],[95,56],[120,53],[135,43],[158,39],[170,37],[181,25]]:[[16,16],[37,44],[65,49],[95,56],[120,53],[137,43],[158,38],[177,38],[190,28],[203,12]]);
   const edge=(1-smooth(width-5,width+2,Math.abs(d)))*smooth(13,23,y)*neck;
   if(edge<=0||!primary.valid&&!side.valid)continue;
   if(!primary.valid&&p.sideMix<.25)continue;
   const m=side.valid?p.sideMix:0;
   const base=primary.valid?primary.rgb:side.rgb,k=(y*HEAD_WRAP.width+x)*4;
   for(let c=0;c<3;c++)a[k+c]=base[c]+m*(side.rgb[c]-base[c]);
   a[k+3]=Math.round(255*edge*(primary.valid?1:m));
  }
  out.push(a);
 }
 return {front:out[0],back:out[1]};
}
const cache=new Map();
function image(path){return new Promise((resolve,reject)=>{const i=new Image();i.decoding='async';i.onload=()=>resolve(i);i.onerror=reject;i.src=new URL('../'+path+'?v=headwrap2',import.meta.url).href;});}
export function loadHeadWrap(id){
 const ref=registry[String(id)];if(!ref||typeof Image==='undefined'||typeof document==='undefined')return Promise.resolve(null);
 if(!cache.has(id))cache.set(id,Promise.all([image(ref.front),image(ref.turn)]).then(([f,t])=>prepareHeadWrap(f,t)).catch(()=>null));
 return cache.get(id);
}
export function applyHeadWrap(pixels,width,height,wrap){
 if(!wrap)return false;const sx=width/1312,sy=height/1199,w=HEAD_WRAP.width,h=HEAD_WRAP.height;
 for(const [key,left] of [['front',HEAD_WRAP.front],['back',HEAD_WRAP.back]]){
  const src=wrap[key];if(!src||src.length!==w*h*4)continue;
  for(let y=Math.max(0,Math.floor(14*sy));y<Math.min(height,Math.ceil(h*sy));y++)for(let x=Math.max(0,Math.floor(left*sx));x<Math.min(width,Math.ceil((left+w)*sx));x++){
   const u=clamp(Math.floor((x+.5)/sx-left),0,w-1),v=clamp(Math.floor((y+.5)/sy),0,h-1),q=(v*w+u)*4,k=(y*width+x)*4,m=src[q+3]/255*.86;
   if(m<=0)continue;
   // Stay within the existing native head/neck geometry and don't repaint
   // the uniform at its blue collar. Preserve the original texture shading.
   if(pixels[k+2]>pixels[k]*1.10&&pixels[k+2]>pixels[k+1]*1.06)continue;
   for(let c=0;c<3;c++)pixels[k+c]+=(src[q+c]-pixels[k+c])*m;
  }
 }
 return true;
}
