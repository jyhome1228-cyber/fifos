"use strict";
(function(root){
 // Procedural stadium art migrated from ELEVOS D11-03/V01/L27/R40.
 // It is presentation-only: all positions, physics, match results and input remain in FORZA.
 const W=105,H=68,M=6;
 const MAX_SPONSORS=60,ASSET_BASE=(()=>{try{return new URL("../public/assets/brand/sponsors/",root.document?.currentScript?.src).href;}catch{return "";}})();
 const color=(value,fallback)=>/^#[0-9a-f]{6}$/i.test(value||"")?value:fallback;
 const cap=n=>Math.max(4000,Math.min(100000,Number(n)||35000));
 function seedFor(value){let hash=2166136261;for(const c of String(value||"forza-stadium")){hash^=c.charCodeAt(0);hash=Math.imul(hash,16777619);}return hash>>>0;}
 function stadiumTexture(seed=2026,count=1800){
  let state=seed>>>0;const next=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
  return Array.from({length:count},()=>[next(),next(),next()]);
 }
 function profile(home={},away={},kits={}){
  home=home||{};away=away||{};kits=kits||{};
  const capacity=cap(home.stadium?.capacity),seed=seedFor(home.stadium?.id||home.id);
  const h=color(home.crest?.primaryColor||home.primaryColor,kits.home||"#536d85"),a=color(away.crest?.primaryColor||away.primaryColor,kits.away||"#b2766e");
  const homeSlogan=String(home.shortName||home.name||"HOME").slice(0,28).toUpperCase(),awaySlogan=String(away.shortName||away.name||"AWAY").slice(0,28).toUpperCase();
  const sponsors=Array.from({length:8},(_,i)=>"SP"+String((seed%MAX_SPONSORS+i*7)%MAX_SPONSORS+1).padStart(3,"0"));
  return {home:h,away:a,homeSlogan,awaySlogan,capacity,seed,density:Math.round(1450+Math.min(1,capacity/75000)*1250),sponsors,key:[seed,h,a,capacity,homeSlogan,awaySlogan].join("|")};
 }
 function toPitch(ctx,width,height,g){
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle="#142c24";ctx.fillRect(0,0,width,height);
  ctx.setTransform((g.right-g.left)/W,0,0,(g.bottom-g.top)/H,g.left,g.top);
 }
 function paintStatic(ctx,width,height,g,venue){
  ctx.save();toPitch(ctx,width,height,g);
 // Narrow top-view stadium perimeter, within the existing six-metre camera margin.
 ctx.fillStyle='#202c35';ctx.fillRect(-M,-M,W+2*M,H+2*M);
 ctx.fillStyle='#39454d';ctx.fillRect(-M,-5.9,W+2*M,2.1);ctx.fillRect(-M,H+3.8,W+2*M,2.1);
 const crowd=['#83939c','#617079','#d8d9d4','#a5b5b9'];
 for(let row=0;row<4;row++){const yy=4.05+row*.46;ctx.fillStyle=row%2?'#27343b':'#465158';ctx.fillRect(-M,-yy-.12,W+2*M,.32);ctx.fillRect(-M,H+yy-.12,W+2*M,.32);}
 for(const [x,y,t] of stadiumTexture(venue.seed,venue.density)){const xx=-5+x*(W+10),yy=4.05+Math.floor(t*4)*.46;const supporter=(position)=>position>W*.78&&position<W*.96?venue.away:venue.home;ctx.fillStyle=y<.68?supporter(xx):crowd[Math.min(3,Math.floor((y-.68)/.32*4))];ctx.fillRect(xx,-yy,.19,.24);ctx.fillStyle=y<.68?supporter(W-xx):crowd[Math.min(3,Math.floor((y-.68)/.32*4))];ctx.fillRect(W-xx,H+yy,.19,.24);ctx.fillStyle='#d5b99a88';ctx.fillRect(xx+.045,-yy-.08,.09,.09);ctx.fillRect(W-xx+.045,H+yy-.08,.09,.09)}
 ctx.fillStyle='#315d40';ctx.fillRect(-3.6,-3.6,W+7.2,H+7.2);
 ctx.fillStyle='#183128';ctx.fillRect(-3.6,-3.6,W+7.2,.48);ctx.fillRect(-3.6,H+3.12,W+7.2,.48);
 // V01: deterministic multi-scale turf, rendered once into the existing pitch cache.
 ctx.fillStyle='#536b32';ctx.fillRect(0,0,W,H);
 ctx.save();ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip();
 for(let i=0;i<12;i++)for(let j=0;j<8;j++){
  const x=i*W/12,y=j*H/8,w=W/12,h=H/8,base=(i+j)%2;
  ctx.fillStyle=base?'#607a39':'#4c652e';ctx.fillRect(x,y,w+.015,h+.015);
  const grain=ctx.createLinearGradient(x,y,x+w,y+h);grain.addColorStop(0,'#b8c77513');grain.addColorStop(.52,'#263b1708');grain.addColorStop(1,'#18290e20');ctx.fillStyle=grain;ctx.fillRect(x,y,w,h);
 }
 const illumination=ctx.createLinearGradient(0,0,W,H);illumination.addColorStop(0,'#e3e4aa12');illumination.addColorStop(.5,'#ffffff00');illumination.addColorStop(1,'#17281514');ctx.fillStyle=illumination;ctx.fillRect(0,0,W,H);
 for(const [x,y,t] of stadiumTexture(3171,160)){
  const px=x*W,py=y*H,r=1.2+t*5,g=ctx.createRadialGradient(px,py,0,px,py,r);
  g.addColorStop(0,t>.48?'#b5b56a18':'#20350d1b');g.addColorStop(1,'#00000000');ctx.fillStyle=g;ctx.fillRect(px-r,py-r,2*r,2*r);
 }
 for(const [x,y,t] of stadiumTexture(2026,42000)){
  ctx.fillStyle=t>.77?'#e0d99442':t>.48?'#a7ba6236':t>.22?'#233b1640':'#14260e37';
  ctx.fillRect(x*W,y*H,.025+t*.065,.045+t*.13);
 }
 const worn=[[W/2,H/2,5,.12],[11,H/2,3.4,.10],[W-11,H/2,3.4,.10],[2.5,H/2,6,.21],[W-2.5,H/2,6,.21]];
 for(const [x,y,r,a] of worn){const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(165,145,83,'+a+')');g.addColorStop(1,'rgba(165,145,83,0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);}
 const light=ctx.createLinearGradient(0,0,W*.6,H);light.addColorStop(0,'#172a1424');light.addColorStop(.5,'#f5e6aa12');light.addColorStop(1,'#18290e2a');ctx.fillStyle=light;ctx.fillRect(0,0,W,H);
 ctx.restore();

 ctx.strokeStyle='#f1f6e9';ctx.lineWidth=.15;ctx.strokeRect(0,0,W,H);
 ctx.beginPath();ctx.moveTo(W/2,0);ctx.lineTo(W/2,H);ctx.stroke();
 const circle=(x,y,r)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke()};
 const dot=(x,y)=>{ctx.beginPath();ctx.fillStyle='#e6f0df';ctx.arc(x,y,.20,0,Math.PI*2);ctx.fill()};
 circle(W/2,H/2,9.15);dot(W/2,H/2);
 for(const right of [false,true]){
  const x=right?W:0,sign=right?-1:1;
  ctx.strokeStyle='#e6f0df';ctx.lineWidth=.18;
  ctx.strokeRect(right?W-16.5:0,(H-40.32)/2,16.5,40.32);
  ctx.strokeRect(right?W-5.5:0,(H-18.32)/2,5.5,18.32);
  dot(x+sign*11,H/2);
  const angle=Math.acos(5.5/9.15);ctx.beginPath();ctx.arc(x+sign*11,H/2,9.15,right?Math.PI-angle:-angle,right?Math.PI+angle:angle);ctx.stroke();
  const back=x-sign*2.2,left=Math.min(x,back),top=(H-7.32)/2;
  ctx.fillStyle='#071a1240';ctx.fillRect(left,top+.25,2.2,7.32);
  ctx.strokeStyle='#dae8e377';ctx.lineWidth=.075;
  for(let k=1;k<5;k++){const xx=x-sign*2.2*k/5;ctx.beginPath();ctx.moveTo(xx,top);ctx.lineTo(xx,top+7.32);ctx.stroke()}
  for(let k=1;k<12;k++){const yy=top+7.32*k/12;ctx.beginPath();ctx.moveTo(x,yy);ctx.lineTo(back,yy);ctx.stroke()}
  ctx.strokeStyle='#f0f4f6';ctx.lineWidth=.17;ctx.strokeRect(left,top,2.2,7.32);
  ctx.fillStyle='#fff';ctx.fillRect(x-.12,top-.12,.24,.24);ctx.fillRect(x-.12,top+7.20,.24,.24);
 }
 ctx.strokeStyle='#e6f0df';ctx.lineWidth=.18;
 for(const [x,y,start] of [[0,0,0],[W,0,Math.PI/2],[W,H,Math.PI],[0,H,Math.PI*1.5]]){ctx.beginPath();ctx.arc(x,y,1,start,start+Math.PI/2);ctx.stroke()}
 for(const [x,y] of [[0,0],[W,0],[W,H],[0,H]]){ctx.fillStyle='#f2c95b';ctx.fillRect(x-.12,y-.12,.24,.24)}
 ctx.restore();
 }
 // Only use the game's own fictional sponsor logo assets. No external adboard textures.
 const images=new Map();let revision=0;
 function warm(id){
  if(images.has(id)||!ASSET_BASE||typeof root.Image!=="function")return;
  const image=new root.Image(),entry={image,ready:false};images.set(id,entry);
  image.onload=()=>{entry.ready=true;revision++;};image.onerror=()=>{entry.ready=false;};
  image.src=new URL(id+".svg",ASSET_BASE).href;
 }
 function paintBoard(ctx,index,x,y,w,h,slogan,venue){
  const id=venue.sponsors[index%venue.sponsors.length],image=images.get(id);
  ctx.fillStyle="#18242c";ctx.fillRect(x-.09,y-.1,w+.18,h+.2);
  if(slogan){
   ctx.fillStyle=slogan===venue.awaySlogan?venue.away:venue.home;ctx.fillRect(x,y,w,h);
   ctx.fillStyle="#10182088";ctx.fillRect(x,y,w,h);ctx.fillStyle="#f5f7fa";ctx.font="bold .61px Arial,sans-serif";
   ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(slogan,x+w/2,y+h/2,w-.24);
  }else if(image?.ready&&image.image.naturalWidth&&image.image.naturalHeight){
   ctx.fillStyle="#f7f8f7";ctx.fillRect(x,y,w,h);
   const scale=Math.min((w-.44)/image.image.naturalWidth,(h-.22)/image.image.naturalHeight);
   const iw=image.image.naturalWidth*scale,ih=image.image.naturalHeight*scale;
   ctx.drawImage(image.image,x+(w-iw)/2,y+(h-ih)/2,iw,ih);
  }else{
   ctx.fillStyle=index%2?"#f4f5f4":"#142a47";ctx.fillRect(x,y,w,h);
   ctx.fillStyle=index%2?"#142a47":"#ffffff";ctx.font="bold .56px Arial,sans-serif";
   ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("FORZA ELEVEN",x+w/2,y+h/2,w-.24);
  }
  ctx.fillStyle="#ffffff42";ctx.fillRect(x-.04,y-.07,w+.08,.05);
  ctx.fillStyle="#0a111b66";ctx.fillRect(x-.04,y+h+.01,w+.08,.07);
 }
 function paintBoards(ctx,g,venue){
  ctx.save();ctx.setTransform((g.right-g.left)/W,0,0,(g.bottom-g.top)/H,g.left,g.top);
  const panel=(i,x,y,w,h,slogan)=>paintBoard(ctx,i,x,y,w,h,slogan,venue);
  for(let i=0;i<12;i++){
   const x=i*W/12+.12,w=W/12-.24,slogan=i===2?venue.homeSlogan:i===9?venue.awaySlogan:null;
   for(const y of [-3.12,H+2.04])panel(i,x,y,w,1.18,slogan);
  }
  for(const right of [false,true])for(const [i,center] of [7,17,26,42,51,61].entries()){
   ctx.save();ctx.translate(right?W+4.7:-4.7,center);ctx.rotate(right?-Math.PI/2:Math.PI/2);
   panel(i+(right?3:1),-3.8,-.5,7.6,1.05,null);ctx.restore();
  }
  ctx.restore();
 }
 function canvasLayer(width,height){
  const canvas=root.document?.createElement?.("canvas");if(!canvas)return null;canvas.width=width;canvas.height=height;return canvas;
 }
 // Per-view static pitch + composited adboards. Only a single blit is needed on each animation frame.
 function createPainter(width,height,g,makeLayer=canvasLayer){
  let key=null,base=null,composite=null,lastRevision=-1;
  const defaultVenue=profile();
  function releaseLayers(){
   // Return both private backing stores before WebGL allocates its textures.
   if(base)base.width=0;
   if(composite)composite.width=0;
   base=composite=null;
  }
  return {draw(ctx,venue=defaultVenue){
   if(!venue?.key)venue=defaultVenue;
   venue.sponsors.forEach(warm);
   if(key!==venue.key||!base||!composite){
    releaseLayers();key=venue.key;base=makeLayer(width,height);composite=makeLayer(width,height);lastRevision=-1;
    const bg=base?.getContext?.("2d");
    if(!bg||!composite?.getContext?.("2d")){paintStatic(ctx,width,height,g,venue);paintBoards(ctx,g,venue);return;}
    paintStatic(bg,width,height,g,venue);
   }
   const cc=composite.getContext("2d");
   if(lastRevision!==revision){
    cc.setTransform(1,0,0,1,0,0);cc.clearRect(0,0,width,height);cc.drawImage(base,0,0);paintBoards(cc,g,venue);lastRevision=revision;
   }
   ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(composite,0,0);
  },destroy(){releaseLayers();key=null;lastRevision=-1;}};
 }
 root.FORZAStadium2D={profile,stadiumTexture,paintStatic,paintBoards,createPainter};
})(globalThis);
