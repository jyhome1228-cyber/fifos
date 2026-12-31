// All scenery is static. A pair of seeded crowd atlases gives both ends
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
// The bench batches have a single unlit colour per instance. Vertices at
// normal and UV seams therefore give exactly the same output on both faces.
function benchShape(T,source){
  const unique=new Map(),positions=[],indices=[],p=source.attributes.position;
  for(let i=0;i<(source.index?.count??p.count);i++){
    const j=source.index?source.index.getX(i):i;
    const x=p.getX(j),y=p.getY(j),z=p.getZ(j);
    const key=[x,y,z].map(v=>Math.round(v*1e6)).join(',');
    if(!unique.has(key)){
      unique.set(key,positions.length/3);
      positions.push(x,y,z);
    }
    indices.push(unique.get(key));
  }
  source.dispose();
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  return geometry;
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
        // Leave the technical areas open to the field.
        target.quad(a[i],[-19,y0,a[i][2]],[-19,y1,b[i][2]],b[i],tint,0,29/period);
        target.quad([19,y0,a[i][2]],a[j],b[j],[19,y1,b[i][2]],tint,0,29/period);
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
    flat(l,r,-40.3,-37.55,.04,'#1d2a31');
    panel(l,r,.04,2.12,-40.15,'#0e181f');
    for(let j=0;j<15;j++){
      const x=l+.26+j*.70;
      panel(x,x+.55,.38,1.16,-39.44,kit);
      flat(x,x+.55,-39.44,-38.98,.4,'#575e65');
      panel(x,x+.55,1.1,1.16,-39.42,'#8f9593');
    }
    details.quad([l,2.18,-40.26],[r,2.18,-40.26],[r,2.01,-37.92],[l,2.01,-37.92],'#65777f');
    panel(l,r,1.84,2.05,-37.92,'#1b303c');
    for(let i=0;i<=5;i++){
      const x=l+(r-l)*i/5;
      flat(x,x+.068,-40.26,-37.92,2.19,'#9caaad');
      if(i===0||i===5)panel(x,x+.09,.04,2.05,-37.91,'#adb9b7');
    }
    flat(l-1,r+1,-35.21,-35.11,.042,'#d9e4d3');
    for(const x of [l-1,r+1])flat(x,x+.1,-37.7,-35.13,.042,'#d9e4d3');
  }
  // Fill both technical areas with seated substitutes and staff.
  // Group by team and primitive so the four batches occupy tight boxes.
  // A single sphere spanning both benches also covers much of the pitch.
  const figures={homeBox:[],homeRound:[],awayBox:[],awayRound:[]};
  const skins=['#d6a781','#9b684c','#e3b18b','#82573f','#bd8d68'];
  const add=(kind,x,y,z,sx,sy,sz,color,rx=0,rz=0)=>{
    const key=(x<0?'home':'away')+(kind==='head'||kind==='hair'?'Round':'Box');
    figures[key].push({x,y,z,sx,sy,sz,color,rx,rz});
  };
  for(const side of [-1,1]){
    const center=10.1*side,l=center-5.45,kit=side<0?home:away,shorts=side<0?'#e7e9e6':'#1c2b40';
    for(let j=0;j<12;j++){
      const x=l+.535+j*.70,z=-39.13,skin=skins[(j+(side>0?2:0))%skins.length],staff=j===0||j===10||j===11,top=staff?'#253341':kit,legs=staff?'#303945':shorts,offset=(j%3-1)*.025;
      // Seat is .40 m high; horizontal thighs and vertical shins sit
      // in front of the seat back, with heads below the canopy.
      add('body',x,.83,z,.38,.58,.26,top,-.08);
      add('head',x,1.29+offset,z+.025,.23,.30,.235,skin);
      add('hair',x,1.39+offset,z+.01,.235,.125,.24,j%3===0?'#47372e':'#24201f');
      for(const a of [-1,1]){
        add('limb',x+a*.117,.49,z+.23,.17,.175,.48,legs);
        add('limb',x+a*.12,.26,z+.46,.13,.43,.13,staff?legs:skin);
        add('limb',x+a*.12,.055,z+.53,.18,.12,.29,'#242a30');
        add('limb',x+a*.233,.82,z+.13,.125,.34,.135,top,.42,a*.10);
        add('limb',x+a*.22,.61,z+.26,.115,.25,.12,skin,-.87);
      }
    }
    // Standing coach at each team's technical area, facing the pitch.
    const x=center+side*2.9,z=-36.45,skin=skins[side<0?0:3],coat='#26313b';
    add('body',x,1.13,z,.47,.68,.27,coat);
    add('head',x,1.64,z,.24,.31,.24,skin);add('hair',x,1.755,z,.24,.12,.24,'#33302d');
    for(const a of [-1,1]){
      add('limb',x+a*.128,.43,z,.175,.83,.18,'#303944');
      add('limb',x+a*.128,.065,z+.065,.19,.13,.31,'#25282d');
      add('limb',x+a*.29,1.10,z,.14,.52,.145,coat,0,a*.13);
      add('limb',x+a*.32,.81,z+.035,.12,.20,.12,skin);
    }
  }
  const dummy=new T.Object3D(),personMaterial=new T.MeshBasicMaterial({toneMapped:false});
  const round=benchShape(T,new T.SphereGeometry(.5,8,6));
  const farRound=benchShape(T,new T.IcosahedronGeometry(.55));
  const box=benchShape(T,new T.BoxGeometry(1,1,1)),batches=[];
  for(const [kind,items] of Object.entries(figures)){
    const geometry=kind.endsWith('Round')?round:box;
    const mesh=new T.InstancedMesh(geometry,personMaterial,items.length);mesh.name='Technical area '+kind;
    for(let i=0;i<items.length;i++){const f=items[i];dummy.position.set(f.x,f.y,f.z);dummy.rotation.set(f.rx,0,f.rz);dummy.scale.set(f.sx,f.sy,f.sz);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,new T.Color(f.color));}
    mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;mesh.computeBoundingBox();
    // Static world-space transforms. Use the same final frustum as ball supply.
    mesh.boundingBox.expandByScalar(.025);
    mesh.frustumCulled=false;batches.push(mesh);group.add(mesh);
  }
  // Instance buffers belong to each mesh, even when their geometry is shared.
  group.userData.disposeBenches=()=>{
    // The renderer collects attached geometry during its final traversal.
    for(const mesh of batches){
      if(mesh.geometry===farRound)mesh.geometry=round;
      mesh.dispose();
    }
    farRound.dispose();
  };
  const nearest=new T.Vector3();
  group.userData.cullBenches=(frustum,focalPx)=>{
    for(const mesh of batches){
      mesh.visible=!frustum||frustum.intersectsBox(mesh.boundingBox);
      if(!mesh.visible||mesh.geometry===box)continue;
      // Use the nearest corner of this team's box, not the average depth.
      // Enter below 3 pixels and restore at 4, including after a lens cut.
      const near=frustum?.planes?.[5];
      if(!near||!(focalPx>0)){mesh.geometry=round;continue;}
      const {min,max}=mesh.boundingBox,n=near.normal;
      nearest.set(n.x>=0?min.x:max.x,n.y>=0?min.y:max.y,n.z>=0?min.z:max.z);
      const depth=near.distanceToPoint(nearest);
      mesh.geometry=depth*(mesh.geometry===farRound?4:3)>.31*focalPx?farRound:round;
    }
  };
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
