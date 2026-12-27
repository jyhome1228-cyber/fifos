"use strict";
(function(root){
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const color=(v,fallback="#25354c")=>/^#[0-9a-f]{6}$/i.test(v||"")?v:fallback;
 const luminance=hex=>{const rgb=color(hex).slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];};
 const asset=(p,base)=>typeof p==="string"&&/^public\/assets\/[a-z0-9_./-]+$/i.test(p)&&!p.includes("..")?new URL(p,base).href:"";
 const legendClasses=new Set(["red","legend","lost-nations","moment","pioneers","ballon"]);
 function palette(p,t){const kit=color(t?.kitPlan?.primaryColor||t?.primaryColor);let accent=luminance(kit)>.78?color(t?.kitPlan?.secondaryColor||t?.secondaryColor||t?.crest?.primaryColor):kit;if(luminance(accent)>.88)accent="#25354c";return {kit,accent:legendClasses.has(p.collection)?"#ae7b20":p.collection==="star-challenger"?"#527b9e":accent};}
 const seriesMarks={
  "legend":["레전드 엘리트","M5 10l7 5 4-9 4 9 7-5-3 11H8zm4 13h14v2H9z","M2 6L16 1 30 6v11L16 31 2 17Z"],
  "red":["레드 엘리트","M18 3L7 18l6-2-3 11 15-17-8 3z","M2 2h28v19L16 31 2 21Z"],
  "lost-nations":["로스트 네이션스","M8 26V6h2v1q4-3 8 0t7 0v12q-4 3-8 0t-7 0v7z","M1 16a15 15 0 1 1 30 0 15 15 0 1 1-30 0"],
  "moment":["원 모먼트","M16 3l2.7 10.3L29 16l-10.3 2.7L16 29l-2.7-10.3L3 16l10.3-2.7z","M16 1L31 16 16 31 1 16Z"],
  "pioneers":["파이오니어","M25 5L19 19 5 26 12 12zm-5 6l-7 3 4 4z","M9 2h14l8 14-8 14H9L1 16Z"],
  "ballon":["발롱도르","M16 5L26 11v11l-10 6L6 22V11zm0 5l-6 5 2 7h8l2-7z","M16 1L29 8v16l-13 7L3 24V8Z"]
 };
 function seriesBadge([name,symbol,shield]){
  return '<svg class="card-crest card-edition-mark" viewBox="0 0 32 32" aria-hidden="true"><path d="'+shield+'" fill="var(--series-dark)" stroke="var(--collector-label)" stroke-width="1.5"/><path fill-rule="evenodd" fill="var(--collector-label)" d="'+symbol+'"/></svg>';
 }
 function edition(p){return legendClasses.has(p?.collection)?"legend":p?.collection==="star-challenger"?"challenger":"";}
 function cardFrame(){return '<svg class="card-frame" viewBox="0 0 300 455" preserveAspectRatio="none" aria-hidden="true"><path d="M0 110 106 0H194L0 198Z" fill="#fff" opacity=".75"/><path d="M300 98 138 256 116 256 300 76Z" fill="currentColor" opacity=".055"/><path d="M300 128 169 256" stroke="currentColor" opacity=".13"/><path d="M0 315 41 356H0Z" fill="currentColor" opacity=".11"/><path d="M0 315 41 356" stroke="currentColor" stroke-width="1.6" opacity=".36"/><path d="M0 1H300V8H0Z M0 8H54L46 16H0Z M246 8H300V16H254Z" fill="currentColor"/><path d="M10 21V53 M290 21V53 M9 436V445H36 M291 436V445H264" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M0 356H300" stroke="currentColor" stroke-width="3"/><path d="M134 356 142 348H158L166 356 158 364H142Z" fill="currentColor"/></svg>'}
 function initials(p){return esc((p.name||p.nameKo||"?").split(/\s+/).map(x=>x[0]).slice(0,2).join(""));}
 // An audit rectangle covering the entire cell is a placeholder, not a silhouette.
 // Preserve hand-traced silhouettes and protect all untraced shared atlas boundaries.
 function portraitFrame(q,id,base,audit={}){
  const url=asset(q?.path,base);if(!url)return null;
  const c=q.crop,w=q.sheetWidth,h=q.sheetHeight,validCrop=[w,h,c?.x,c?.y,c?.width,c?.height].every(Number.isFinite)&&c.width>0&&c.height>0&&c.x>=0&&c.y>=0&&c.x+c.width<=w&&c.y+c.height<=h;
  const col=Math.max(0,Math.min(2,Number(q.column)||0)),row=Math.max(0,Math.min(2,Number(q.row)||0));
  const grid=!validCrop||(w===c.width*3&&h===c.height*3&&c.x===col*c.width&&c.y===row*c.height);
  const pts=audit.clips?.[id],fullCell=Array.isArray(pts)&&pts.length===8&&pts.every(v=>v===0||v===418)&&new Set(Array.from({length:4},(_,i)=>pts[2*i]+","+pts[2*i+1])).size===4;
  const traced=grid&&!fullCell&&Array.isArray(pts)&&pts.length>=6&&pts.length%2===0&&pts.every(v=>Number.isFinite(v)&&v>=0&&v<=418);
  const offset=traced&&row>0?Math.max(-24,Math.min(0,Number(audit.offsetY?.[id])||0)):0;
  const width=grid?418:c.width,height=grid?418:c.height,sheetW=grid?1254:w,sheetH=grid?1254:h,cropX=grid?col*418:c.x,cropY=grid?row*418+offset:c.y;
  const x=sheetW===width?0:100*cropX/(sheetW-width),y=sheetH===height?0:100*cropY/(sheetH-height);
  const polygon=traced?"clip-path:polygon("+Array.from({length:pts.length/2},(_,i)=>(pts[i*2]/418*100).toFixed(3)+"% "+(pts[i*2+1]/418*100).toFixed(3)+"%").join(",")+");":"";
  // ENG4-O-17's verified alpha crop starts with three transparent rows, then hair.
  // The standard 4.5% seam fade removes the top of his head; retain other guards.
  const clearTop=id==="ENG4-O-17"&&q.path==="public/assets/players/eng4/O-02.webp"&&q.assetVersion==="fa5e4a4b1873"&&cropX===418&&cropY===836&&width===418&&height===418;
  // Verified B/G England 4 sheets place hair directly against the row boundary.
  // Keep a minimal seam guard rather than fading away the first 19 pixels of hair.
  const closeHair=grid&&/^ENG4-[BG]-\d{2}$/.test(id)&&/^public\/assets\/players\/eng4\/(?:B-0[12]|G-0[123])\.webp$/.test(q.path);
  const top=!traced&&cropY>0&&!clearTop,left=!traced&&cropX>0,right=!traced&&cropX+width<sheetW,bottom=!traced&&cropY+height<sheetH;
  const version=/^[a-f0-9]{12}$/.test(q.assetVersion||"")?"?v="+q.assetVersion:q.path==="public/assets/players/I-03.webp"?"?v=abb0eb2b":"";
  const guard=polygon+'--seam-top:'+(top?(closeHair?"0.5%":"3%"):"0%")+';--seam-top-fade:'+(top?(closeHair?"1.25%":"4.5%"):"0%")+';--seam-left:'+(left?"7%":"0%")+';--seam-left-fade:'+(left?"9%":"0%")+';--seam-right:'+(right?"7%":"0%")+';--seam-right-fade:'+(right?"9%":"0%")+';--seam-bottom:'+(bottom?"3%":"0%")+';--seam-bottom-fade:'+(bottom?"4.5%":"0%");
  return {url:url+version,guard,width,height,sheetW,sheetH,cropX,cropY,x,y};
 }
 function portraitCss(q,id,base,audit={}){
  const f=portraitFrame(q,id,base,audit);if(!f)return "";
  return 'background-image:url(&quot;'+esc(f.url)+'&quot;);background-size:'+100*f.sheetW/f.width+'% '+100*f.sheetH/f.height+'%;background-position:'+f.x+'% '+f.y+'%;'+f.guard;
 }
 function enhancementBadge(level){if(!Number.isInteger(level)||level<1||level>10)return "";const tier=level<=4?"bronze":level<=7?"silver":"gold";return '<span class="fe-enhance-badge '+tier+'" aria-label="강화 +'+level+'"><b>+'+level+'</b></span>';}
 function enhancementText(level,mini=false){return Number.isInteger(level)&&level>=1&&level<=10?'<span class="'+(mini?"card-enhancement-mini":"card-position card-enhancement")+'" aria-label="강화 +'+level+'">+'+level+'</span>':"";}
 function art(p,t,base,opts={}){
  const {kit,accent}=palette(p,t),mini=opts.mini===true,premium=mini?"":edition(p),style=portraitCss(p.portrait,p.id,base,opts.audit),portrait=opts.portraitHtml?'<span class="card-portrait card-face-custom">'+opts.portraitHtml+'</span>':style?'<span class="card-portrait" style="'+style+'" aria-hidden="true"></span>':'<span class="card-portrait card-initials" aria-hidden="true">'+initials(p)+'</span>';
  const c=t?.crest||{},crest=asset(luminance(c.primaryColor||kit)>.58?(c.reversePath||c.primaryPath):c.primaryPath,base),badge=premium==="legend"?seriesBadge(seriesMarks[p.collection]):premium?'<img class="card-crest card-edition-mark" src="'+esc(asset("public/assets/brand/competitions/"+(premium==="legend"?"legendary":"star-challenger")+"-mark.svg",base))+'" alt="" loading="lazy" decoding="async">':crest?'<img class="card-crest" src="'+esc(crest)+'" alt="" loading="lazy" decoding="async">':'<span class="card-crest card-crest-fallback">'+esc(t?.shortName||"FE")+'</span>';
  return '<span class="card-art fe-card'+(mini?" fe-card-mini":"")+'"'+(premium?' data-edition="'+premium+'" data-series="'+esc(p.collection)+'"':"")+' style="--kit:'+kit+';--card-accent:'+accent+'">'+(mini?"":cardFrame())+portrait+(mini?enhancementText(p.enhancementLevel,true):'<span class="card-rating"><span class="card-rating-value" data-wide="' + (String(opts.overall??p.overall??"").length>=3) + '"><strong>'+esc(opts.overall??p.overall??"—")+'</strong></span><span class="card-position">'+esc(opts.position||p.position)+'</span>'+enhancementText(p.enhancementLevel)+'</span>'+badge+'<span class="card-name"><strong>'+esc(p.nameKo||p.name)+'</strong><span>'+esc(premium==="legend"?seriesMarks[p.collection][0]:opts.caption||p.collectionName||"26/27")+'</span>'+(!premium||p.starLevel>0?'<span class="fe-stars" aria-label="'+(p.starLevel||0)+'성">'+Array.from({length:5},(_,i)=>'<i class="'+(i<(p.starLevel||0)?'lit':'')+'">★</i>').join("")+'</span>':"")+'</span>')+'</span>';
 }
 root.FIFOSPlayerCards={art,edition,palette,portraitCss,portraitFrame,enhancementBadge};
})(globalThis);

