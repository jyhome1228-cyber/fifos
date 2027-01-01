import {technicalAreas} from './technical-area.mjs?v=pace11-1';
// A pair of seeded crowd atlases gives both ends
// their own supporters without updating or drawing individual seat meshes.
function paintTerrace(ctx, team, seed, cheering=false) {
  const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  const pick = list => list[Math.floor(random() * list.length)];
  const box = (x,y,w,h,c) => {ctx.fillStyle=c; ctx.fillRect(x,y,w,h);};
  const clothes=['#364752','#262f35','#71818a','#c7c5b6','#283643','#263643','#c5d3d1','#597587','#25272f','#a38b72','#55665e','#a53b30','#384456'];
  const faces=['#bf9471','#d6b99c','#ab7555','#dda987','#9e6448','#60443a','#8e624a'];
  const hair=['#27272c','#181e21','#533729','#b19e7b','#4b4440','#25242a'];
  box(0,0,1536,384,'#151e25');
  for(let i=0;i<3;i++){
    const x=i*512;
    // Concrete gangway, tread edges and escape tunnel.
    box(x,0,43,384,'#797a70');
    for(let y=0;y<384;y+=10){box(x,y,43,2,'#b9b3a1');box(x,y+8,43,2,'#424a48');}
    for(let row=0;row<19;row++){
      const y=4+row*20;
      box(x+43,y,469,3,'#47525a');
      for(let s=0;s<26;s++){
        const px=x+52+s*18+random()*3-1.5,py=y+random()*4;
        box(px-7,py+3,14,13,'#40576a');box(px-6,py+4,12,10,'#2c4150');
        if(random()<.047)continue;
        const shirt=random()<(i===1?.5:.29)?team:pick(clothes);
        const skin=pick(faces),fanHair=pick(hair);
        box(px-7,py+14,14,8,'#19222a');
        box(px-6,py+7,12,10,shirt);
        box(px-7,py+8,14,6,shirt);
        box(px-6,py+7,12,2,'rgba(255,255,255,.15)');
        box(px-7,py+12,3,5,'rgba(0,0,0,.3)'); box(px+4,py+11,3,5,'rgba(0,0,0,.32)');
        box(px-3,py,6,7,skin); box(px-3.5,py-1,7,3,fanHair);
        if(random()<.15){box(px-6,py+9,12,2,'#dadfd8');box(px-6,py+11,12,2,team);}
        if(cheering&&(s+row)%4!==0){
          for(const dx of [-8,6]){
            box(px+dx,py+1,2.5,10,shirt);
            box(px+dx,py-3,2.5,5,skin);
          }
          if((s+row)%3===0)box(px-8,py-4,17,3,team);
        }
        if(random()<.12){box(px+6,py+1,2.3,9,shirt);box(px+6,py-2,2.3,4,skin);}
      }
    }
    for(const rail of [x+1,x+40]){box(rail,0,2,384,'#bbb8ab');box(rail+1,0,1,384,'#5c6666');}
    if(i===1){
      box(x-23,109,91,85,'#8e8b80');box(x-19,114,83,80,'#172029');
      box(x-13,119,71,75,'#0a1115');box(x+7,112,29,6,'#619875');
      for(let j=0;j<7;j++)box(x-12,164+4*j,69,2,'#495353');
      box(x-20,193,85,3,'#d5c6a5');
    }
  }
  const shade=ctx.createLinearGradient(0,0,0,384);
  shade.addColorStop(0,'rgba(6,15,22,.55)');shade.addColorStop(.5,'rgba(6,15,22,.1)');shade.addColorStop(1,'rgba(4,10,15,.04)');
  box(0,0,1536,384,shade);
}

function paintLED(ctx) {
  const panels=[['VELTRON','#dce7ee','#142940'],['NORDVANE','#143c55','#f0f4e9'],['MEROVIA','#a93637','#fff5eb'],['AXENOR','#d8ede9','#164535'],['LUMERIQ','#127086','#eef6f7'],['FERRONEX','#e4e6dd','#1e2d3c']];
  ctx.fillStyle='#0b1620';ctx.fillRect(0,0,1920,64);
  ctx.textBaseline='middle';ctx.textAlign='center';
  panels.forEach(([name,bg,fg],i)=>{
    const x=i*320;
    ctx.fillStyle=bg;ctx.fillRect(x+1,4,318,56);
    ctx.fillStyle=fg;ctx.font=(i%2?'italic ':'')+'900 37px Arial, sans-serif';
    ctx.fillText(name,x+160,34,270);
  });
  ctx.fillStyle='rgba(4,12,23,.18)';for(let y=5;y<60;y+=3)ctx.fillRect(0,y,1920,1);
}

export function paintCrowd(ctx,team,seed){
  paintTerrace(ctx,team,seed);
  ctx.translate(0,384);
  paintTerrace(ctx,team,seed,true);
}
export function buildGrandstand(T,scene,colors={},compact=false,surfaces) {
  const group=new T.Group();
  group.name='Stadium bowl';
  const ink=(key,def)=>/^#[\da-f]{6}$/i.test(colors?.[key]||'')?colors[key]:def;
  const home=ink('home','#ab3344'),away=ink('away','#2d7097');
  const texture=(w,h,paint,canvas)=>{
    if(!canvas){
      const scale=compact?.5:1;
      canvas=document.createElement('canvas');
      canvas.width=w*scale;canvas.height=h*scale;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      ctx.scale(scale,scale);paint(ctx);
    }
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    map.wrapS=T.RepeatWrapping;map.anisotropy=compact?1:2;
    return map;
  };
  // One geometry per atlas. Flat surfaces use per-face vertex colours.
  function batch(map,side=T.FrontSide) {
    const positions=[],uv=[],rgb=[];
    function quad(a,b,c,d,color='#ffffff',u=0,end=1) {
      const tint=new T.Color(color);
      for(const v of [a,b,d,b,c,d]){positions.push(...v);rgb.push(tint.r,tint.g,tint.b);}
      uv.push(u,0,end,0,u,1,end,0,end,1,u,1);
    }
    function commit() {
      if(!positions.length)return;
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      const material=new T.MeshBasicMaterial({map,side,vertexColors:true,toneMapped:false});
      group.add(new T.Mesh(geometry,material));
      return material;
    }
    return {quad,commit};
  }
  // Two poses in one atlas keep aisles fixed and avoid uploads during goals.
  function terrace(team,seed,canvas){
    const map=texture(1536,768,ctx=>paintCrowd(ctx,team,seed),canvas);
    map.repeat.y=.5;map.offset.y=.5;
    return batch(map);
  }
  const lower=terrace(home,971,surfaces?.lower),visitors=terrace(away,441,surfaces?.visitors);
  const leds=batch(texture(1920,64,paintLED));
  const concrete=batch(null),details=batch(null,T.DoubleSide);
  // Four radius corners with aligned joints from the pitch barrier up to
  // the top tier. Wind the terraces towards the pitch so a camera outside
  // the stadium never looks through the back of the near grandstand.
  function ring(r,y) {
    const points=[];
    for(let side=0;side<4;side++){
      const x=[48,48,-48,-48][side],z=[-29.5,29.5,29.5,-29.5][side];
      for(let step=0;step<=4;step++){
        const a=(side-1+step/4)*Math.PI/2;
        // Leave room behind the arc for the taker's angled run-up.
        // Keep both straight LED runs aligned with the technical areas.
        const radius=r<10&&step>0&&step<4?r+1.18:r;
        points.push([x+Math.cos(a)*radius,y,z+Math.sin(a)*radius]);
      }
    }
    return points;
  }
  function band(batchOrSelector,r0,y0,r1,y1,tint,period=0,opening=false) {
    const a=ring(r0,y0),b=ring(r1,y1);
    let u=0;
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      const span=Math.hypot(b[i][0]-b[j][0],b[i][2]-b[j][2]);
      const w=period?span/period:1;
      const target=typeof batchOrSelector==='function'?batchOrSelector(i):batchOrSelector;
      if(opening&&i===19){
        // Recess the far advertising run behind the returning substitutes.
        // The two short returns reconnect with the existing corner boards.
        for(const side of [-1,1]){
          const point=(x,y,z)=>[x*side,y,z];
          const section=(x0,z0,x1,z1)=>{
            if(side<0){[x0,x1]=[x1,x0];[z0,z1]=[z1,z0];}
            target.quad(point(x0,y0,z0),point(x1,y0,z1),point(x1,y1,z1-.17),point(x0,y1,z0-.17),tint,0,Math.hypot(x1-x0,z1-z0)/period);
          };
          section(18,-40.74,36,-40.74);
          section(36,-40.74,48,a[i][2]);
        }
      }else target.quad(a[i],a[j],b[j],b[i],tint,u,u+w);
      u+=w;
    }
  }
  band(concrete,8.35,.017,11.7,.017,'#475248');
  band(concrete,8.35,.021,8.55,.021,'#26332f');
  band(leds,8.55,.03,8.72,1.04,'#ffffff',34,true);
  band(concrete,11.6,0,11.6,1.46,'#24323a');
  band(concrete,11.6,1.46,11.6,1.55,'#a1afb1');
  band(i=>i>=4&&i<8?visitors:lower,11.6,1.55,24.6,9.5,'#ffffff',48);
  band(concrete,24.6,9.5,24.6,10.6,'#202934');
  band(concrete,24.6,10.6,24.6,10.85,home);
  band(concrete,24.6,10.85,24.6,11,'#a1a5a4');
  band(i=>i>=2&&i<5?visitors:lower,24.6,11,37.2,19.6,'#a4b0b8',51);
  band(concrete,37.2,19.6,37.2,21.5,'#14202c');
  band(concrete,37.2,21.5,37.2,22,'#435262');
  band(concrete,37.2,22,37.2,23.2,'#19232a');

  // Far-side entrance, two canopied benches and touchline markings.
  const panel=(x0,x1,y0,y1,z,c)=>details.quad([x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z],c);
  const flat=(x0,x1,z0,z1,y,c)=>details.quad([x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1],c);
  panel(-2.9,2.9,.03,3.5,-40.55,'#434c50'); panel(-2.6,2.6,.03,3.15,-40.46,'#0c151c');
  flat(-2.65,2.65,-40.6,-37.4,.04,'#283237');
  for(const side of [-1,1]){
    const center=10.1*side,l=center-5.45,r=center+5.45;
    const kit=side<0?home:away;
    const track=(a,b,z0,z1,y,c)=>flat(side*a,side*b,z0,z1,y,c);
    track(15.45,36,-40.82,-37.5,.025,'#3d5438');
    track(15.45,36,-40.77,-40.57,.027,'#24372b');
    track(15.45,36,-37.56,-37.5,.027,'#4d6346');
    flat(l,r,-40.3,-37.55,.04,'#1d2a31');
    panel(l,r,.04,2.25,-40.15,'#111f29');
    panel(l,r,.05,.32,-39.18,'#33424b');
    flat(l,r,-39.55,-39,.32,'#253440');
    for(let j=0;j<15;j++){
      const x=l+.26+j*.70;
      const shoulder=j%2?'#475663':'#405362';
      panel(x,x+.55,.39,1.15,-39.44,shoulder);
      panel(x+.045,x+.505,.47,1.10,-39.425,kit);
      panel(x+.06,x+.49,1.08,1.19,-39.40,'#1f303e');
      panel(x+.147,x+.404,1.12,1.145,-39.39,kit);
      flat(x,x+.55,-39.44,-38.98,.405,'#546271');
      panel(x,x+.55,.32,.405,-38.98,'#293844');
      for(const k of [-1,1]){
        const edge=x+.275+.274*k;
        details.quad([edge,.4,-39.44],[edge-.041*k,.4,-39.05],
          [edge-.052*k,.94,-39.27],[edge,1.105,-39.44],shoulder);
        panel(edge-.018,edge+.018,.37,.57,-39.04,'#1b2830');
        flat(edge-.027,edge+.027,-39.39,-39.02,.57,'#6a7882');
      }
    }
    details.quad([l,2.31,-40.26],[r,2.31,-40.26],[r,2.14,-37.92],[l,2.14,-37.92],'#65777f');
    panel(l,r,1.972,2.15,-37.92,'#1b303c');
    panel(l,r,1.978,2.007,-37.91,kit);
    for(let i=0;i<=5;i++){
      const x=l+(r-l)*i/5;
      details.quad([x,2.323,-40.26],[x+.068,2.323,-40.26],[x+.068,2.153,-37.92],[x,2.153,-37.92],'#9caaad');
      if(i===0||i===5)panel(x,x+.09,.04,2.15,-37.91,'#adb9b7');
    }
    flat(l-1,r+1,-35.21,-35.11,.042,'#d9e4d3');
    for(const x of [l-1,r+1])flat(x,x+.1,-37.7,-35.13,.042,'#d9e4d3');
  }
  technicalAreas(T,group,home,away,compact);
  const sections={home:lower.commit(),away:visitors.commit()};
  for(const b of [leds,concrete,details])b.commit();
  let active=null;
  group.userData.react=scene=>{
    const side=scene?.event.side;
    if(active&&active!==side){
      sections[active].map.offset.y=.5;
      sections[active].color.setScalar(1);
      active=null;
    }
    if(!side||!sections[side])return;
    active=side;
    const t=scene.elapsedMs/1000;
    sections[side].map.offset.y=t>=.1?0:.5;
    sections[side].color.setScalar(1+Math.min(1,t*5)*(.22+.06*Math.sin(11*t)));
  };
  scene.add(group);
  return group;
}
