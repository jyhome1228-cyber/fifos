// The two dugouts and two running lanes each draw as one vertex-coloured
// surface. Joint transforms are sampled in presentation seconds, independent
// of the simulation and of which parts of the stadium have been in view.
const TAU=2*Math.PI;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
const pulse=(t,a,b,r=.65)=>smooth((t-a)/r)*smooth((b-t)/r);
const skin=['#daa17a','#925936','#613923','#e3b492','#b27a57','#ca855f'];
const hair=['#372721','#39251b','#201b1d','#604534','#252021','#c1976b'];
const sides=[-1,1];

// Each closed contour is a horizontal section [height, width radius,
// depth radius, forward offset, lateral offset]. Parts overlap at the
// elbows and knees. Shading is baked in so no per-frame normals are needed.
function shape(role,close,style){
 const pos=[],inks=[],index=[],parts=[];
 const manager=role==='manager',player=role==='player',n=close?10:5;
 function joint(id){parts.push({id,first:pos.length});}
 function loft(ink,rings,count=n){
  const base=pos.length/3;
  for(let row=0;row<rings.length;row++){
   const [y,w,d,z=0,x=0]=rings[row];
   for(let i=0;i<count;i++){
    const a=TAU*i/count,c=Math.cos(a),s=Math.sin(a),k=base+row*count+i,j=k+(i+1)%count-i;
    pos.push(x+w*s,y,z+d*c);
    inks.push(ink,(.78+.19*c-.16*s)*(row===0?.68:row===rings.length-1?1.15:1));
    if(row)index.push(k-count,j-count,k,k,j-count,j);
    if(i>0&&i<count-1){
     if(row===0)index.push(base,j,k);
     if(row===rings.length-1)index.push(k-i,k,j);
    }
   }
  }
 }
 function oval(ink,x,y,z,w,h,d,count=6){
  loft(ink,[[y-h,w*.52,d*.56,z,x],[y,w,d,z,x],[y+h,w*.53,d*.56,z,x]],count);
 }
 joint(0);
 loft('pants',[[-.092,.157,.105],[.015,.173,.11],[.07,.14,.082]]);
 joint(1);
 loft('shirt',close?[
  [manager?-.134:-.024,.207,.15],[.06,.202,.148],[.19,.168,.126],[.35,.202,.147,.01],
  [.48,.214,.127],[.525,.177,.098],[.55,.086,.08]
 ]:[[-.065,.185,.13],[.21,.162,.12],[.48,.22,.13],[.545,.105,.075]]);
 loft('skin',[[.533,.071,.066],[.648,.062,.062,.012]],close?8:5);
 if(close){
  loft('trim',[[.534,.103,.099],[.563,.085,.081]]);
  // Warm-up bib piping, zip and club badge.
  if(player)loft('trim',[[.073,.204,.153],[.091,.20,.151]]);
  else {
   loft('zip',[[manager?-.13:-.018,.004,.003,.153],[.06,.004,.003,.151],[.19,.004,.003,.129],[.35,.004,.003,.16],[.48,.004,.003,.13],[.525,.004,.003,.101]],4);
   loft('trim',[[.47,.009,.005,.134],[.505,.008,.004,.12]],5);
   // Contrasting shoulder inserts, sleeve piping and a shield.
   for(const s of sides)loft('trim',[[.491,.031,.029,.074,s*.152],[.521,.036,.026,.051,s*.137],[.541,.025,.021,.038,s*.100]]);
  }
  loft('trim',[[.375,.006,.004,.139,.087],[.393,.023,.009,.134,.087],[.419,.023,.008,.129,.087]]);
 }
 joint(2);
 loft('skin',close?[
  [-.112,.037,.048,.044],[-.093,.064,.066,.029],[-.071,.078,.089,.012],
  [-.036,.089,.104,.004],[-.011,.097,.109,.001],[.024,.094,.103],[.048,.091,.102],[.075,.059,.062]
 ]:[[-.109,.064,.077,.021],[.018,.102,.111],[.104,.087,.093]]);
 if(close){
  // Scalloped hairline wrapping behind the ears, with a distinct profile
  // for a crop, side part, curls and a swept-back cut.
  const start=pos.length,v=style===2?.022:style===0?-.01:.008;
  loft('hair',[[.052,.104,.12,-.003],[.076,.108,.122,-.005],[.104+v,.092,.104,-.009],
   [.129+v,.067,.075,-.009,style===1?-.017:0],[.144+v,.03,.036,-.014]],12);
  for(let k=start;k<pos.length;k+=3){
   const x=pos[k],z=pos[k+2],fade=clamp((.13-pos[k+1])/.079);
   const rim=clamp((.097-z)*9);
   pos[k+1]-=fade*(rim*(.049+clamp(-z*10)*.065)+Math.cos(x*92)*.004);
   if(style===1)pos[k+1]+=x*.12*fade;
   if(style===3)pos[k+1]+=fade*(.01-.023*Math.cos(x*47));
  }
  if(style===1)oval('hair',-.029,.109,.048,.071,.042,.071,8);
  if(style===2)for(let i=0;i<8;i++){
   const angle=TAU*i/8;
   oval('hair',.068*Math.cos(angle),.102+.012*Math.cos(i*10),.077*Math.sin(angle),.044,.043,.046,5);
  }
  if(style===3)loft('beard',[[-.116,.035,.05,.044],[-.096,.065,.07,.03],[-.071,.082,.092,.012],[-.061,.081,.093,.012]]);
  loft('skin',[[-.034,.015,.015,.111],[-.022,.018,.02,.112],[.031,.009,.006,.101]]);
  oval('lips',0,-.051,.104,.026,.005,.006);
  for(const s of sides){
   oval('skin',s*.094,-.009,-.009,.017,.029,.019);
   loft('hair',[[.027,.022,.006,.102,.039*s],[.034,.024,.009,.102,.039*s],[.04,.012,.005,.1,.044*s]]);
   oval('eye',s*.038,.012,.099,.015,.005,.007);
   oval('pupil',s*.036,.012,.105,.006,.005,.004,4);
  }
 }else loft('hair',[[.054,.101,.111,-.004],[.111,.095,.109,-.012],[.144,.061,.069,-.014]],5);
 for(const s of sides){
  const id=s<0?3:9;
  joint(id);
  loft('sleeve',[[-.346,.05,.052],[-.28,.063,.066],[-.044,.081,.081],[.036,.052,.06]]);
  if(close){
   loft('trim',[[-.172,.076,.076],[-.149,.078,.08]]);
   if(!player)loft('zip',[[-.30,.006,.01,0,.064*s],[-.05,.006,.011,0,.08*s],[.018,.006,.011,0,.06*s]]);
  }
  joint(id+1);
  loft(player?'skin':'sleeve',[[-.267,.04,.039],[-.094,.058,.065],[.022,.052,.051]]);
  joint(id+2);
  if(close){
   loft('skin',[[-.135,.019,.022,.004],[-.091,.024,.042,.002],[-.053,.029,.047],[.01,.033,.039]]);
   oval('skin',-s*.023,-.056,.036,.018,.039,.019);
   if(manager)oval('skin',0,-.114,.031,.013,.059,.012);
  }else oval('skin',0,-.061,.004,.035,.083,.048,5);
  joint(id+3);
  if(player)loft('skin',[[-.47,.062,.064],[-.26,.078,.083]]);
  loft('pants',[[player?-.31:-.46,.083,.088],[-.117,.099,.106],[.025,.086,.09]]);
  joint(id+4);
  loft(player?'sock':'pants',[[-.431,.051,.054],[-.166,.077,.082,-.011],[.02,.066,.07]]);
  if(close){
   oval(player?'skin':'pants',0,.01,.008,.068,.062,.073,8);
   if(player)loft('trim',[[-.121,.077,.081,-.007],[-.093,.076,.08,-.006]]);
  }
  joint(id+5);
  loft('boot',[[-.079,.065,.144,.068],[-.036,.064,.142,.068],[.036,.056,.076,.006]]);
  if(close)loft('sole',[[-.086,.064,.142,.069],[-.071,.066,.144,.068]]);
 }
 for(let i=0;i<parts.length;i++)parts[i].end=parts[i+1]?.first??pos.length;
 return {pos:new Float32Array(pos),inks,index,parts};
}

// A continuous lap with semicircular turns beyond the dugout. The runners
// stay behind the spare-ball attendants, in front of the advertising boards.
function lap(a,seconds){
 const radius=1.07,length=16,bend=radius*Math.PI,loop=2*(length+bend);
 const travel=seconds*(3.36+.12*a.side)+a.index*2.96+(a.side>0?9:0);
 const d=travel%loop,u=d%(length+bend),turn=Math.max(0,u-length)/radius;
 const way=d<length+bend?1:-1;
 a.x=a.side*(25.5+way*(Math.min(length,u)-length*.5+radius*Math.sin(turn)));
 a.z=-39.04+way*radius*Math.cos(turn);
 a.yaw=a.side*(Math.PI*.5+turn+(way<0?Math.PI:0));
 a.gait=1;a.phase=travel/2.33;
}

function direction(a,t,ball,cheer){
 const {side,index,role}=a;
 const manager=role==='manager',runner=a.run,coach=role==='coach';
 const time=t+(side<0?0:7.3);
 const cycle=(time+.54*index)%23;
 let seat=1,talk=0;
 a.x=a.chairX;a.z=-39.17;a.yaw=0;a.gait=0;a.phase=0;
 if(runner){
  lap(a,t);seat=0;
 }else if(manager){
  // Two changes of position along the front of the technical area.
  const q=time%16,step=smooth((q-3.1)/3.8)-smooth((q-10.6)/3.8);
  const travel=pulse(q,3.1,6.9,1.1)-pulse(q,10.6,14.4,1.1);
  a.x=side*(9.8+3.75*step);a.z=-35.74+.15*Math.sin(1.35*time);
  a.yaw=side*travel*1.24;a.gait=Math.abs(travel);a.phase=(q<9?step:2-step)*3;seat=0;
 }else if(coach){
  const toward=index===0?1:-1;
  seat=1-pulse(cycle,.65,16.3,1.15);
  const visit=pulse(cycle,1.8,14.85,2.65);
  talk=pulse(cycle,4.05,12.55,.86);
  a.x+=side*toward*.13*visit;
  a.z+=(1-seat)*.41+visit*2.03;
  a.gait=Math.abs(pulse(cycle,1.8,4.45,.75)-pulse(cycle,12.2,14.85,.75));
  a.phase=visit*1.5;
  // Back up in short steps so the return from a huddle ends facing play.
  a.yaw=side*toward*1.30*talk;
 }
 const view=Math.atan2((ball?.worldX||0)-a.x,Math.max(1,(ball?.worldZ||0)-a.z));
 if(manager)a.yaw+=view*.61*(1-a.gait);
 const look=runner?Math.sin(t*1.6+index)*.13:clamp(view-a.yaw,-.98,.98)*(1-talk)+talk*(index===0?1:-1)*side*.22;
 const age=(cheer?.elapsedMs||0)/1000;
 a.cheer=cheer?.event?.side===(side<0?'home':'away')?pulse(age,.08+index*.046,3.75,.42):0;
 a.seat=seat;a.look=look;a.talk=talk;
}

function pose(T){
 const joints=Array.from({length:15},()=>new T.Matrix4()),angles=new T.Euler();
 function set(i,parent,x,y,z,pitch=0,yaw=0,roll=0){
  const m=joints[i];
  m.makeRotationFromEuler(angles.set(pitch,yaw,roll,'YXZ'));
  m.setPosition(x,y,z);
  if(parent>=0)m.premultiply(joints[parent]);
 }
 return function sample(a,t){
  const {seat,phase,look,gait,talk,index,side,run,cheer,yaw}=a;
  const manager=a.role==='manager',staff=a.role==='coach';
  const time=t+(side>0?5.1:0),wave=Math.sin(time*2.63+index*1.4);
  const floor=run?.027:.006+.036*(staff||seat?clamp((-a.z-37.55)/.2):0);
  const hip=.979-.496*seat-gait*(run?.106:.081)+gait*(run?.038:.017)*Math.sin(TAU*(phase*2-.11));
  const swing=Math.cos(TAU*(phase+.03));
  const sitStyle=index%3,attentive=sitStyle===0?.40:sitStyle===1?.03:.16;
  const lean=.052+attentive*seat+.105*gait+.32*seat*(1-seat)*4+.024*wave;
  const applause=seat*(sitStyle===1?pulse((t+index*2.37)%19,.5,3.7):0);
  const clap=.5+.5*Math.cos(17*t+index);
  set(0,-1,a.x,hip+floor,a.z,0,yaw);
  set(1,0,0,0,0,lean,.22*look-.09*swing*gait,.023*wave-.04*gait*swing);
  set(2,1,0,.704+.017*Math.sin(index*2.5),.034,-lean+.032*Math.sin(time*3.25+index)+talk*wave*.085,.74*look+.059*wave);
  const q=time%10,point=pulse(q,0,3.4,.55),push=pulse(q,3.7,6.2,.55),open=pulse(q,6.5,9.7,.54);
  for(const s of sides){
   const id=s<0?3:9,step=(phase+(s<0?.5:0))%1;
   const plant=run?.37:.58,u=clamp((step-plant)/(1-plant));
   const stride=(run?2.33:1.25)*(plant*.5-Math.min(plant,step)+plant*smooth(u));
   const lift=gait*(run?.244:.105)*Math.sin(Math.PI*u);
   // Solve both leg links to a planted heel. Travel, not elapsed time,
   // drives the stance so easing into a turn also eases the stride.
   const forward=gait*stride+seat*(.46+.027*s)+.043*s*(1-gait);
   const down=hip-.086-lift,theta=Math.atan2(forward,down);
   const knee=Math.acos(clamp(Math.hypot(forward,down)/.90));
   set(id+3,0,s*.098,0,0,-theta-knee,0,s*(.036+.065*seat));
   set(id+4,id+3,0,-.45,0,2*knee);
   set(id+5,id+4,0,-.45,0,theta-knee+lift*1.8,s*.07);
   let raise=.061+(.45+.49*attentive)*seat-.60*s*swing*gait;
   let bend=.23+(1.01+.28*attentive)*seat+1.05*gait;
   let spread=.13+.023*wave-.08*seat,aim=0;
   bend+=seat*(.07*wave+.06*s);
   if(applause){
    raise+=.71*applause;bend+=.28*applause;spread-=.25*applause;
   }
   if(manager){
    const direct=s===(q<3.4?side:-side)?point:0;
    raise+=direct*1.61+push*(.96+.18*wave)+open*1.18;
    bend+=.54*push-.17*direct+.24*open;
    aim=direct*(look*.38+.18*wave)+s*(.37*push+open*.99);
   }
   if(staff){
    const reply=talk*pulse((time+index*3.6)%7,0,3.55,.59);
    raise+=reply*(.7+.21*wave);bend+=.48*talk+.36*reply;aim=s*reply*.46;
   }
   const salute=cheer*(.79+.21*Math.sin(4*t+index*2+s));
   raise+=(2.55-raise)*salute;bend+=(.45-bend)*salute;spread+=(.33-.30*seat)*salute;
   set(id,1,s*.208,.463,.006,-raise,aim,s*spread);
   set(id+1,id,0,-.307,0,-bend,-s*(seat*(.23+applause*clap*.36)+.14));
   set(id+2,id+1,0,-.25,0,-.04,0,-s*.04);
  }
  return joints;
 };
}

function palette(T,a,kit){
 const {side,index,role,run}=a,key=(index+(side>0?2:0))%skin.length;
 const lead=role==='manager',player=role==='player',shirt=lead?'#203346':player?(run?(side<0?'#ff884b':'#c2e751'):kit):'#394b61';
 const colors={
  shirt,trim:lead?'#eee9dc':player?run?kit:'#eceadd':kit,sleeve:player?run?kit:'#364457':shirt,
  pants:player?side<0?'#e1e1df':'#222e43':'#242d39',sock:kit,
  boot:run?['#f4f3e8','#f26936','#61b6b5'][index]:'#191d26',sole:'#c0c5c5',
  skin:skin[key],hair:lead?side<0?'#676761':'#3b312a':hair[key],eye:'#d8c4ad',pupil:'#271c1a',
  lips:'#663c32',beard:'#48312a',zip:lead?'#a6afbc':'#73849a'
 };
 for(const k in colors)colors[k]=new T.Color(colors[k]);
 return colors;
}

function geometry(T,actors,shapes,close){
 const spans=[];
 let vertices=0,elements=0;
 for(const a of actors){
  const style=close?(a.role==='manager'?(a.side<0?1:3):(a.index+(a.side>0?2:0))%4):0;
  const kind=a.role==='staff'?'coach':a.role;
  const model=shapes[kind+style]??=shape(kind,close,style);
  spans.push({model,start:vertices,element:elements});
  vertices+=model.pos.length;elements+=model.index.length;
 }
 const c=new Float32Array(vertices),indices=new Uint16Array(elements);
 let offset=0;
 for(let i=0;i<spans.length;i++){
  const {model,start}=spans[i],{inks,index}=model;
  for(let k=0;k<index.length;k++)indices[offset++]=index[k]+start/3;
  let v=start;
  for(let k=0;k<inks.length;k+=2){
   const col=actors[i].palette[inks[k]],light=inks[k+1];
   c[v++]=col.r*light;c[v++]=col.g*light;c[v++]=col.b*light;
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('color',new T.BufferAttribute(c,3));
 g.setAttribute('position',new T.BufferAttribute(new Float32Array(vertices),3).setUsage(T.DynamicDrawUsage));
 g.setIndex(new T.BufferAttribute(indices,1));
 g.userData.spans=spans;
 return g;
}

function transform(target,span,joints){
 const {model,start}=span,src=model.pos;
 for(const {id,first,end} of model.parts){
  const m=joints[id].elements;
  for(let k=first;k<end;k+=3){
   const x=src[k],y=src[k+1],z=src[k+2];
   target[start+k]=m[0]*x+m[4]*y+m[8]*z+m[12];
   target[start+k+1]=m[1]*x+m[5]*y+m[9]*z+m[13];
   target[start+k+2]=m[2]*x+m[6]*y+m[10]*z+m[14];
  }
 }
}

function contactShadows(T,count){
 const disk=new T.CircleGeometry(1,10).rotateX(-Math.PI/2);
 const tint=[1,1,1,1];
 for(let i=1;i<disk.attributes.position.count;i++)tint.push(1,1,1,0);
 disk.setAttribute('color',new T.Float32BufferAttribute(tint,4));
 const mat=new T.MeshBasicMaterial({color:0x091909,transparent:true,opacity:.59,depthWrite:false,vertexColors:true});
 const shadows=new T.InstancedMesh(disk,mat,count);
 shadows.instanceMatrix.setUsage(T.DynamicDrawUsage);
 shadows.frustumCulled=false;
 shadows.name='Technical area shadows';
 return shadows;
}

export function technicalAreas(T,group,home,away,compact){
 const material=new T.MeshBasicMaterial({toneMapped:false,vertexColors:true});
 const batches=[],nearModels={},farModels={},sample=pose(T),nearest=new T.Vector3();
 const stamp=new T.Matrix4(),actorBox=new T.Box3();
 let view=null;
 function inView(a){
  // From the hip the longest chain (shoulder to fingertip included)
  // reaches <1.3 m in any pose. This also encloses the offset seated shadow.
  actorBox.min.set(a.x-1.3,-.9,a.z-1.3);
  actorBox.max.set(a.x+1.3,2.4,a.z+1.3);
  return view.intersectsBox(actorBox);
 }
 let people=0;
 for(const side of sides)for(const lane of [false,true]){
  const actors=[];
  function add(role,index,chair){
   const seat=(side<0?15.015-.70*chair:5.185+.70*chair)*side;
   const a={side,index,role,run:lane,chairX:seat};
   a.palette=palette(T,a,side<0?home:away);actors.push(a);
  }
  if(lane){
   for(let i=0;i<3;i++)add('player',i,0);
  }else{
   add('manager',0,0);
   add('coach',0,side<0?13:1);add('coach',1,side<0?11:3);
   for(let j=4;j<=13;j++)add(j===4||j===12?'staff':'player',j,side<0?14-j:j);
  }
  const near=geometry(T,actors,nearModels,true),far=geometry(T,actors,farModels,false);
  const mesh=new T.Mesh(near,material);
  const box=new T.Box3().setFromPoints([
   new T.Vector3(side*(lane?15.5:4.35),0,lane?-40.8:-39.9),
   new T.Vector3(side*(lane?35.6:15.85),2.55,lane?-37.35:-34.5)
  ]);
  mesh.frustumCulled=false;
  mesh.name=(side<0?'Home':'Away')+(lane?' warm-up':' technical area');
  mesh.userData.people=actors.length;
  near.boundingBox=far.boundingBox=box;
  batches.push({actors,mesh,near,far,box,last:-Infinity});
  group.add(mesh);people+=actors.length;
 }
 const shadows=contactShadows(T,people);
 group.add(shadows);
 group.userData.disposeBenches=()=>{
  for(const b of batches){
   b.mesh.geometry=b.near;b.far.dispose();
  }
  shadows.dispose();
  // Remaining geometry and materials are owned by the scene traversal.
 };
 group.userData.cullBenches=(frustum,focalPx)=>{
  view=frustum;
  const plane=frustum?.planes?.[5];
  for(const b of batches){
   const {box,mesh,near,far}=b;
   mesh.visible=!frustum||frustum.intersectsBox(box);
   if(!mesh.visible){b.last=-Infinity;continue;}
   let g=near;
   if(plane&&focalPx>0){
    const {min,max}=box,n=plane.normal;
    nearest.set(n.x>=0?min.x:max.x,n.y>=0?min.y:max.y,n.z>=0?min.z:max.z);
    // Hysteresis avoids swapping buffers on every frame of a camera pan.
    const depth=plane.distanceToPoint(nearest);
    if(depth*(mesh.geometry===far?7:5)>.29*focalPx)g=far;
   }
   if(g!==mesh.geometry){mesh.geometry=g;b.last=-Infinity;}
  }
 };
 group.userData.updateBenches=(seconds,ball,reduce,celebration)=>{
  let count=0,changed=false;
  const t=reduce?0:seconds;
  for(const b of batches){
   if(!b.mesh.visible)continue;
   const g=b.mesh.geometry,attr=g.attributes.position,spans=g.userData.spans;
   const interval=g===b.far?(compact?1/20:1/27):1/60;
   const tick=t<b.last||t-b.last>=interval-.0001||reduce!==b.reduce;
   if(tick){
    for(const a of b.actors)direction(a,t,reduce?null:ball,reduce?null:celebration);
    b.last=t;b.reduce=reduce;
   }
   // Trim only the ends, preserving a single indexed draw for the batch.
   // Camera changes can expose a new span even on a held animation sample.
   let first=0,end=spans.length;
   if(view){
    while(first<end&&!inView(b.actors[first]))first++;
    while(end>first&&!inView(b.actors[end-1]))end--;
   }
   if(first===end){g.setDrawRange(0,0);continue;}
   const start=spans[first].element,length=(spans[end]?.element??g.index.count)-start;
   const refresh=tick||g.drawRange.start!==start||g.drawRange.count!==length;
   const redraw=refresh||b.offset!==count;
   b.offset=count;
   for(let i=first;i<end;i++){
    const a=b.actors[i];
    if(refresh)transform(attr.array,spans[i],sample(a,b.last));
    if(redraw){
     stamp.makeScale(.47,1,.33);
     stamp.setPosition(a.x,a.run?.039:a.z<-37.55?.051:.018,a.z+.42*a.seat);
     shadows.setMatrixAt(count,stamp);
    }
    count++;
   }
   if(refresh){
    g.setDrawRange(start,length);
    attr.clearUpdateRanges();
    if(first||end<spans.length){
     const offset=spans[first].start;
     attr.addUpdateRange(offset,(spans[end]?.start??attr.array.length)-offset);
    }
    attr.needsUpdate=true;
   }
   changed=changed||redraw;
  }
  shadows.visible=count>0;shadows.count=count;
  if(changed)shadows.instanceMatrix.needsUpdate=true;
 };
 group.userData.updateBenches(0,null,false,null);
}
