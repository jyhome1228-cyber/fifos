"use strict";
(function(root){
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const color=(v,fallback="#25354c")=>/^#[0-9a-f]{6}$/i.test(v||"")?v:fallback;
 const luminance=hex=>{const rgb=color(hex).slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];};
 const asset=(p,base)=>typeof p==="string"&&/^public\/assets\/[a-z0-9_./-]+$/i.test(p)&&!p.includes("..")?new URL(p,base).href:"";
 const legendClasses=new Set(["red","legend","lost-nations","moment","pioneers","ballon"]);
 function palette(p,t){const kit=color(t?.kitPlan?.primaryColor||t?.primaryColor);let accent=luminance(kit)>.78?color(t?.kitPlan?.secondaryColor||t?.secondaryColor||t?.crest?.primaryColor):kit;if(luminance(accent)>.88)accent="#25354c";return {kit,accent:legendClasses.has(p.collection)?"#ae7b20":p.collection==="star-challenger"?"#527b9e":accent};}
 const seriesMarks={
  legend:"레전드 엘리트",red:"레드 엘리트","lost-nations":"로스트 네이션스",moment:"원 모먼트",pioneers:"파이오니어",ballon:"발롱도르","star-challenger":"스타 챌린저"
 };
 function seriesBadge(collection,base){
  return '<img class="card-crest card-edition-mark" src="'+esc(asset("public/assets/brand/competitions/collector-"+collection+".svg",base))+'" alt="" loading="lazy" decoding="async">';
 }
 function edition(p){return legendClasses.has(p?.collection)?"legend":p?.collection==="star-challenger"?"challenger":"";}
 // Five-star trim is independent of edition, portrait crop and growth badge.
 function collectorTrim(edition){
  const blue=edition==="challenger";
  const side=blue
   ? '<path fill="var(--ink)" d="M3 50L18 24V106L8 136V211L25 241V306L4 343Z"/><path fill="var(--metal)" d="M4 76L18 46V103L4 133ZM4 195L25 241V257L4 229ZM4 245L25 275V306L4 341Z"/><path fill="var(--shine)" d="M4 247L25 275L4 318ZM4 76L18 46L4 105Z"/><path fill="none" stroke="var(--shine)" stroke-width="3" d="M19 160L11 181L36 228M14 332L42 283"/>'
   : '<path d="M7 315Q2 242 30 186" stroke="var(--metal)" stroke-width="3" fill="none"/>'+Array.from({length:6},(_,i)=>'<g transform="translate('+(9+i*i*.57)+' '+(306-i*20)+') rotate('+(i*4)+')"><path fill="var(--metal)" d="M0 0Q4 -16 23 -22Q16 -5 0 0M0 0Q-11 -8 -7 -25Q3 -14 0 0"/><path d="M2 -2L16 -16" stroke="var(--shine)" stroke-width="1.6"/></g>').join("");
  const edge='<path d="M3 2H150V9H34L7 36V349L39 357H8V414L28 444H150V453H3Z" fill="var(--metal)"/><path d="M4 77V4H99M5 375V450H115" fill="none" stroke="var(--shine)" stroke-width="3"/><path fill="var(--ink)" d="M8 9H33L8 35ZM8 414L35 444H8Z"/><path fill="var(--shine)" d="M10 351H150V355H10ZM13 363H68L26 366Z"/>'+side;
  return '<svg class="fe-apex-trim" viewBox="0 0 300 455" preserveAspectRatio="none" aria-hidden="true">'+edge+'<g transform="translate(300 0) scale(-1 1)">'+edge+'</g>'+
   '<path fill="var(--ink)" stroke="var(--metal)" stroke-width="3" d="M88 3H212L192 15H172L150 35L128 15H108Z"/>'+
   (blue?'<path fill="var(--shine)" d="M150 4L154 12L165 13L157 20L159 29L150 24L141 29L143 20L135 13L146 12Z"/><path d="M150 4V24L141 29L143 20L135 13L146 12Z" fill="var(--metal)"/>':'<path fill="var(--shine)" d="M131 7L142 14L150 5L158 14L169 7L161 22H139Z"/>')+
   '<path fill="var(--metal)" d="M106 451L150 443L194 451Z"/></svg>';
 }
 function apexFrame(){
  return '<svg class="fe-apex-trim" viewBox="0 0 300 455" preserveAspectRatio="none" aria-hidden="true">'+
   '<path fill="none" stroke="#8c601d" stroke-width="8" d="M1 1H299V454H1Z"/><path fill="none" stroke="#ffedaa" stroke-width="3" d="M4 4H296V451H4Z"/>'+
   '<path d="M6 6H294V45L276 20H194L180 28H120L106 20H24L6 45ZM6 409L26 439H112L123 449H6ZM294 409L274 439H188L177 449H294Z" fill="#12233a" stroke="#efc876" stroke-width="2"/>'+
   '<path d="M119 10L131 19L139 11L150 21L161 11L169 19L181 10L174 24H126ZM7 52L13 42V170L7 194ZM293 52L287 42V170L293 194ZM7 350H293V355H7Z" fill="#ffe5a1"/>'+
   '<path stroke="#fff5c2" stroke-width="2" fill="none" d="M12 329V233M288 329V233M24 445H106M194 445H276"/></svg>';
 }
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
  // The offline atlas check allows a narrow crown at the edge only when
  // no neighboring portrait bleeds into that row. Keep all manual clips,
  // version mismatches and opaque images on their original conservative guard.
  const hint=grid&&!traced?root.FEPortraitIdentity?.get(q.path,col,row,q.assetVersion):null;
  const safeCrown=hint?.headroom===2,nearCrown=hint?.headroom===1;
  const top=!traced&&cropY>0&&!clearTop&&!safeCrown,left=!traced&&cropX>0,right=!traced&&cropX+width<sheetW,bottom=!traced&&cropY+height<sheetH;
  const version=/\/(legends|legend-elite|red-elite|star-challenger)\//.test(q.path)?"?v=portrait418":/^[a-f0-9]{12}$/.test(q.assetVersion||"")?"?v="+q.assetVersion:q.path==="public/assets/players/I-03.webp"?"?v=abb0eb2b":"";
  const guard=polygon+'--seam-top:'+(top?(closeHair||nearCrown?"0.5%":"3%"):"0%")+';--seam-top-fade:'+(top?(closeHair||nearCrown?"1.25%":"4.5%"):"0%")+';--seam-left:'+(left?"7%":"0%")+';--seam-left-fade:'+(left?"9%":"0%")+';--seam-right:'+(right?"7%":"0%")+';--seam-right-fade:'+(right?"9%":"0%")+';--seam-bottom:'+(bottom?"3%":"0%")+';--seam-bottom-fade:'+(bottom?"4.5%":"0%");
  return {url:url+version,guard,width,height,sheetW,sheetH,cropX,cropY,x,y};
 }
 function portraitCss(q,id,base,audit={}){
  const f=portraitFrame(q,id,base,audit);if(!f)return "";
  return 'background-image:url(&quot;'+esc(f.url)+'&quot;);background-size:'+100*f.sheetW/f.width+'% '+100*f.sheetH/f.height+'%;background-position:'+f.x+'% '+f.y+'%;'+f.guard;
 }
 function enhancementBadge(level){if(!Number.isInteger(level)||level<1||level>10)return "";const tier=level<=4?"bronze":level<=7?"silver":"gold";return '<span class="fe-enhance-badge '+tier+'" aria-label="강화 +'+level+'"><b>+'+level+'</b></span>';}
 function enhancementText(level,mini=false){return Number.isInteger(level)&&level>=1&&level<=10?'<span class="'+(mini?"card-enhancement-mini":"card-position card-enhancement")+'" aria-label="강화 +'+level+'">+'+level+'</span>':"";}
 function art(p,t,base,opts={}){
  const {kit,accent}=palette(p,t),mini=opts.mini===true,premium=mini?"":edition(p),style=portraitCss(p.portrait,p.id,base,opts.audit),miniFace=mini&&p.id==="ENG1-P-01"?new URL("public/assets/face-on/ENG1-P-01.webp?v=faceuv1",base).href:null,portrait=miniFace?'<span class="card-portrait" aria-hidden="true" style="background-image:url(&quot;'+esc(miniFace)+'&quot;);background-size:contain;background-position:center;mask-image:none;-webkit-mask-image:none"></span>':opts.portraitHtml?'<span class="card-portrait card-face-custom">'+opts.portraitHtml+'</span>':style?'<span class="card-portrait" style="'+style+'" aria-hidden="true"></span>':'<span class="card-portrait card-initials" aria-hidden="true">'+initials(p)+'</span>';
  const c=t?.crest||{},crest=asset(luminance(c.primaryColor||kit)>.58?(c.reversePath||c.primaryPath):c.primaryPath,base),badge=premium?seriesBadge(p.collection,base):crest?'<img class="card-crest" src="'+esc(crest)+'" alt="" loading="lazy" decoding="async">':'<span class="card-crest card-crest-fallback">'+esc(t?.shortName||"FE")+'</span>';
  const apex=p.starLevel===5&&!mini;
  return '<span class="card-art fe-card'+(apex?' fe-apex':'')+(mini?" fe-card-mini":"")+'"'+(premium?' data-edition="'+premium+'" data-series="'+esc(p.collection)+'"':"")+' style="--kit:'+kit+';--card-accent:'+accent+'">'+(mini?"":apex?(premium?collectorTrim(premium):apexFrame()):cardFrame())+portrait+(mini?"":root.FIFOSGrowth?.badge?.(p.id)||"")+(mini?enhancementText(p.enhancementLevel,true):'<span class="card-rating"><span class="card-rating-value" data-wide="' + (String(opts.overall??p.overall??"").length>=3) + '"><strong>'+esc(opts.overall??p.overall??"—")+'</strong></span><span class="card-position">'+esc(opts.position||p.position)+'</span>'+enhancementText(p.enhancementLevel)+'</span>'+badge+'<span class="card-name"><strong>'+esc(p.nameKo||p.name)+'</strong><span>'+esc(premium==="legend"?seriesMarks[p.collection]:opts.caption||p.collectionName||"26/27")+'</span>'+(!premium||p.starLevel>0?'<span class="fe-stars" aria-label="'+(p.starLevel||0)+'성">'+Array.from({length:5},(_,i)=>'<i class="'+(i<(p.starLevel||0)?'lit':'')+'">★</i>').join("")+'</span>':"")+'</span>')+'</span>';
 }
 root.FIFOSPlayerCards={art,edition,palette,portraitCss,portraitFrame,enhancementBadge};
})(globalThis);

