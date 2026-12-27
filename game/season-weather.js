"use strict";
(function(root){
 const types=['clear','cloud','rain','downpour','snow','blizzard'];
 const labels=['맑음','흐림','비','폭우','눈','폭설'];
 const climate=[2,5,10,15,19,23,26,25,20,14,8,4];
 function random(seed){
  let n=2166136261;
  for(const c of seed)n=Math.imul(n^c.charCodeAt(0),16777619);
  return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};
 }
 function forecast(date,home,away,competition){
  const day=new Date(date).toISOString().slice(0,10),m=Number(day.slice(5,7));
  const seed=[day,home.id,away,competition].join('|'),rng=random(seed);
  const city=home.stadium?.city||home.city||'',warm=/Sevilla|Seville|Malaga|Málaga|Valencia|Barcelona|Naples|Palermo|Nice|Marseille|Lisbon|Alicante|Cadiz|Cádiz/i.test(city);
  const chances=m===11?[30,31,23,5,10,1]:m===12||m===1?[25,30,10,5,23,7]:
   m===2?[31,40,25,4]:m<=5?[40,25,28,7]:m<=8?[65,20,12,3]:[30,28,32,10];
  let roll=rng()*100,i=chances.findIndex(x=>(roll-=x)<0);
  if(i>=4&&warm)i=2;
  const temp=i>=4?Math.round(1-rng()*5-(i===5?2:0)):Math.round(climate[m-1]+rng()*6-3+(warm?5:0)-(i>=2?2:0));
  return {kind:types[i],day,seed,temp,wind:Math.round(3+rng()*12+([3,5].includes(i)?12:0))};
 }
 function markup(w){
  const i=types.indexOf(w.kind);
  const icons=['M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0','M6 15a4 4 0 0 1 0-8 6 6 0 0 1 11.5 1A3.6 3.6 0 1 1 18 15H6','M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3'];
  const path=i>=4?icons[2]:i===0?icons[0]:icons[1]+(i===2?'M9 18l-1 3m7-3-1 3':i===3?'M6 17l-2 5m7-5-2 5m7-5-2 5m7-5-2 5':'');
  return '<div class="pm-forecast" data-weather="'+w.kind+'" style="display:flex;align-items:center;flex-wrap:wrap;gap:6px 14px;margin:12px 0;padding:10px 12px;background:#edf4f9;color:#203e59;font-size:13px;letter-spacing:-.03em"><svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="'+path+'"/></svg><strong>'+labels[i]+'　'+w.temp+'°C</strong><span>풍속 '+w.wind+' km/h</span><time style="margin-left:auto" datetime="'+w.day+'">'+w.day.replaceAll('-','.')+'</time></div>';
 }
 // Modify only the mounted texture. The stadium cache is shared across games.
 function surface(texture,snow,heavy,rng){
  const src=texture.image,c=document.createElement('canvas'),w=c.width=src.width,h=c.height=src.height;
  const ctx=c.getContext('2d');ctx.drawImage(src,0,0);
  const pixels=ctx.getImageData(0,0,w,h),d=pixels.data;
  const noise=Float32Array.from({length:256*256},rng);
  function field(x,y){
   const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b,k=(b&255)*256+(a&255);
   return (noise[k]*(1-u)+noise[(k+1)&65535]*u)*(1-v)+(noise[(k+256)&65535]*(1-u)+noise[(k+257)&65535]*u)*v;
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const k=4*(y*w+x),r=d[k],g=d[k+1],b=d[k+2];
   if(r>135&&b>120)continue;
   const u=x/w,v=y/h,n=.55*field(14*u,10*v)+.29*field(54*u,36*v)+.16*field(215*u,148*v);
   if(snow){
    const cover=Math.min(.93,Math.max(0,(n-(heavy?.13:.39))*1.85+(rng()-.5)*.18));
    const white=186+g*.23;
    d[k]=r*(1-cover)+white*cover;d[k+1]=g*(1-cover)+(white+6)*cover;d[k+2]=b*(1-cover)+(white+12)*cover;
   }else{
    const sheen=Math.max(0,n-.48)*(heavy?98:42);
    d[k]=r*.78+sheen;d[k+1]=g*(heavy?.72:.85)+sheen;d[k+2]=b*.93+sheen*1.4+10;
   }
  }
  ctx.putImageData(pixels,0,0);texture.image=c;texture.needsUpdate=true;
 }
 function mount(T,scene,ball,host,compact){
  const w=host._fixtureWeather;
  if(!w)return;
  const i=types.indexOf(w.kind),snow=i>=4,heavy=i===3||i===5,rng=random(w.seed);
  host.dataset.weather=w.kind;
  if(i<=0)return;
  scene.background.setHex(snow?0xb7c4ce:0x738798);
  scene.fog=new T.FogExp2(snow?0xd8e4ec:0x96abba,heavy?.006:snow?.0038:.0025);
  for(const o of scene.children){
   if(o.isDirectionalLight&&o.intensity>2){o.intensity=heavy?1.15:1.65;o.color.setHex(0xe0edff)}
   if(o.isHemisphereLight)o.intensity=2.28;
   if(o.geometry?.parameters?.width===115&&o.material?.map){
    if(i===1)o.material.color.setHex(0xdde8ee);
    else surface(o.material.map,snow,heavy,rng);
   }
  }
  if(i===1)return;
  if(snow){ball.material.color.setHex(0xff700d);ball.material.emissive.setHex(0x7e2400)}
  // A single depth-tested draw across the pitch. Wrap each flake/drop at turf level.
  const count=(compact?1500:2900)*(heavy?2:1),stride=snow?3:6;
  const xyz=new Float32Array(count*stride),speed=new Float32Array(count);
  for(let j=0;j<count;j++){
   const k=j*stride;xyz[k]=rng()*128-64;xyz[k+1]=rng()*35;xyz[k+2]=rng()*100-50;
   speed[j]=(snow?1.55:15)*(.7+rng()*.65);
  }
  const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(xyz,3);
  geo.setAttribute('position',pos.setUsage(T.DynamicDrawUsage));
  const shared={transparent:true,depthWrite:false,opacity:snow?.86:heavy?.36:.27,color:snow?0xffffff:0xc7e1fa};
  let particles;
  if(snow){
   const flake=document.createElement('canvas');flake.width=flake.height=32;
   const c=flake.getContext('2d'),g=c.createRadialGradient(16,16,1,16,16,16);
   g.addColorStop(0,'white');g.addColorStop(.48,'#ffffffda');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,32,32);
   particles=new T.Points(geo,new T.PointsMaterial({...shared,map:new T.CanvasTexture(flake),size:compact?.38:.29}));
  }else particles=new T.LineSegments(geo,new T.LineBasicMaterial(shared));
  particles.frustumCulled=false;scene.add(particles);
  let prev=0,time=0;
  host.dataset.precipitation=String(count);
  return (now,paused)=>{
   const dt=paused||!prev?0:Math.min(.13,Math.max(0,(now-prev)/1000));prev=now;time+=dt;
   const wind=w.wind*(snow?.065:.13)*(1+.24*Math.sin(time*1.36));
   for(let j=0;j<count;j++){
    const k=j*stride;
    xyz[k]+=dt*(wind+(snow?Math.sin(time*1.9+j)*.55:0));
    if(xyz[k]>64)xyz[k]-=128;
    xyz[k+1]-=speed[j]*dt;if(xyz[k+1]<0)xyz[k+1]+=35;
    if(!snow){const t=heavy?.042:.03;xyz[k+3]=xyz[k]-wind*t;xyz[k+4]=xyz[k+1]+speed[j]*t;xyz[k+5]=xyz[k+2]}
   }
   pos.needsUpdate=true;
  };
 }
 root.ForzaWeather={forecast,markup,mount};
})(globalThis);
