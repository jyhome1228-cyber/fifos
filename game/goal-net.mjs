// Metres and presentation seconds. Face 0 is the sloping rear, ±1 the
// respective side curtains, and 2 the roof. All depths point away from play.
const bound=(v,l,h)=>Math.min(h,Math.max(l,v));
const slope=1.19/2.4,backAt=h=>54.75-slope*(h-.04);
const radius=.11,halfG=4.905,release=Math.PI/17;
const heightAt=(h,v,t)=>bound(h+(v-halfG*t)*t,radius,2.33);

export function impact(event){
 const {x,y,height}=event.end,side=x<.5?-1:1,start=(x-.5)*105*side;
 const h0=bound((height||0)/4,radius,2.33),z0=bound((y-.5)*68,-3.54,3.54);
 // Older replays and provisional VAR goals have no line-crossing velocity.
 const velocity=event.goalVelocity;
 const dx=Math.abs(x-event.origin?.x)*105,dz=(y-event.origin?.y)*68;
 const distance=Math.hypot(dx,dz)||12;
 const estimate=bound((event.chip?8:event.header?12:event.volley?21:16)+distance*.41,10,31);
 const forward=bound((velocity?.x??side*estimate)*side,5,42);
 const lateral=bound(velocity?.y??(dz||0)*estimate/distance,-24,24);
 const vertical=bound(velocity?.z??(event.chip?-4:0),-12,12);

 // Sweep the sphere against all four faces. The sloped back is offset
 // by radius / cos(tilt). If the ball lands first, it rolls along the turf.
 const gap=backAt(h0)-.125-start,v=forward+slope*vertical;
 const ground=(backAt(radius)-.125-start)/forward;
 let at=v>0?Math.min(ground,2*gap/(v+Math.sqrt(Math.max(0,v*v-4*halfG*slope*gap)))):ground;
 let face=0;
 const roof=vertical*vertical-4*halfG*(2.33-h0);
 if(vertical>0&&roof>=0){
  const time=(vertical-Math.sqrt(roof))/(2*halfG);
  if(time<at){face=2;at=time;}
 }
 if(lateral){
  const time=(3.55-Math.sign(lateral)*z0)/Math.abs(lateral);
  if(time<at){face=Math.sign(lateral);at=time;}
 }
 // Clear the tube before loading the net on shots skimming a post.
 at=Math.max(.16/forward,at);
 const h=heightAt(h0,vertical,at),z=bound(z0+lateral*at,-3.55,3.55);
 const back=start+at*forward;
 const normal=face===2?vertical:face?Math.abs(lateral):forward;
 const power=bound(.34+.019*normal+.004*forward,.37,1);
 return {side,face,h0,z0,vertical,h,z,start,back,at,power,drift:bound(lateral*.075,-.46,.46)};
}

// Delay the wavefront by the distance along the cloth. A ball-sized
// contact patch loads several knots together and the stitched rim stays pinned.
export function ripple(hit,t,y,z,depth=hit.back){
 const roof=hit.face===2,curtain=Math.abs(hit.face)===1;
 const u=curtain?depth-hit.back:z-hit.z;
 const v=roof?depth-hit.back:(y-hit.h)*(curtain?1:1.116);
 const distance=Math.max(0,Math.sqrt(u*u+v*v)-.16);
 const age=t-distance/14;
 if(age<=0||t>=1.25)return 0;
 const edge=Math.min(curtain?Infinity:3.66-Math.abs(z),roof?Infinity:Math.min(y-.04,2.44-y),
  hit.face?Math.min(depth-52.5,backAt(roof?2.44:y)-depth):Infinity);
 const tension=bound(edge/.38,0,1);
 const impulse=.88*Math.exp(-5.4*age-distance*1.36)*Math.sin(17*age);
 const wave=.18*Math.exp(-3.3*age-distance*.54)*Math.sin(32*age)*Math.min(1,distance*3.5);
 return hit.power*tension*(2-tension)*(impulse+wave)*Math.min(1,(1.25-t)*5);
}

// Analytic arcs keep every landing in the same frame of the replay even
// when the renderer skips a frame. The net takes most of the incoming pace.
function drop(hit,t,reduce){
 const speed=hit.face===2?2.1:.56+hit.power*.64;
 const landing=Math.sqrt(speed*speed+4*halfG*(hit.h-radius));
 const first=(landing-speed)/(2*halfG);
 if(t<first)return hit.h-(speed+halfG*t)*t;
 if(reduce)return radius;
 let up=landing*(.36+.08*hit.power);
 t-=first;
 for(let i=0;i<3&&up>.34;i++,up*=.46){
  if(t<up/halfG)return radius+(up-halfG*t)*t;
  t-=up/halfG;
 }
 return radius;
}
export function followShot(ball,hit,seconds,reduce=false){
 const t=seconds-hit.at;
 if(t<0){
  const u=bound(seconds/hit.at,0,1);
  ball.worldX=hit.side*(hit.start+(hit.back-hit.start)*u);
  ball.worldY=heightAt(hit.h0,hit.vertical,hit.at*u);
  ball.worldZ=hit.z0+(hit.z-hit.z0)*u;
  return;
 }
 // Stay in the moving pocket until the cords return to their rest plane.
 const roof=hit.face===2,curtain=Math.abs(hit.face)===1;
 const push=reduce||t>=release?0:.96*ripple(hit,t,hit.h,hit.z);
 const elapsed=bound(t-release,0,1.25),roll=1-(1-elapsed/1.25)**6;
 const retreat=(.37+.45*hit.power)*roll;
 const h=drop(hit,Math.max(0,t-(roof?release:.065)),reduce);
 const depth=hit.face?Math.min(backAt(h)-.125,hit.back+.42*roll):hit.back+push-retreat;
 ball.worldX=hit.side*depth;
 ball.worldZ=curtain?hit.z+hit.face*(push-retreat):bound(hit.z+hit.drift*roll,-3.55,3.55);
 ball.worldY=roof?h+push:h;
}

// One texture tile contains eight squares. All adjoining faces share the
// same knot positions at their seams. Affine UVs also allow a two-triangle
// resting surface on each plane with no texture jump at impact.
export function netPanel(vertices,uv,indices,side,face){
 const curtain=Math.abs(face)===1,roof=face===2;
 const start=vertices.length/3,cols=curtain?14:40,rows=roof?8:16;
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const u=i/cols,v=j/rows,k=start+j*(cols+1)+i;
  const h=roof?2.44:.04+2.4*v;
  const depth=roof?52.5+1.06*v:curtain?52.5+(backAt(h)-52.5)*u:backAt(h);
  vertices.push(side*depth,h,curtain?3.66*face:7.32*u-3.66);
  uv.push((.5+(curtain?u*(19-10*v):60*u))/8,(.5+(roof?9:20)*v)/8);
  if(i&&j)indices.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
 }
 const last=start+rows*(cols+1);
 return {start,cols,rows,side,face,flat:[start,start+cols,last+cols,start,last+cols,last]};
}
export function rearPanel(vertices,uv,indices,side){
 return netPanel(vertices,uv,indices,side,0);
}
export function animateNet(position,panels,sound){
 const rest=position.array.slice(),heard=new WeakSet();
 let active=null;
 return (event,hit,seconds,reduce)=>{
  const t=hit?seconds-hit.at:-1;
  if(t>=0&&!heard.has(event)){
   heard.add(event);
   if(t<.32)sound(event,hit.power);
  }
  const end=!reduce&&t>=0&&t<1.25?panels[hit.side]:null;
  const panel=end&&(end[hit.face||0]||end);
  if(!panel&&!active)return null;
  // Upload only the moving grid. Replace the pending range if several
  // updates arrive off-camera before the GPU sees this geometry again.
  position.clearUpdateRanges?.();
  if(active&&active!==panel)position.array.set(rest);
  else if(panel)position.addUpdateRange?.(3*panel.start,3*(panel.cols+1)*(panel.rows+1));
  if(panel){
   const {start,cols,rows,face}=panel;
   const axis=face===2?1:face?2:0,normal=face===2?1:face||hit.side;
   for(let j=1;j<rows;j++)for(let i=1;i<cols;i++){
    const k=3*(start+j*(cols+1)+i);
    position.array[k+axis]=rest[k+axis]+normal*ripple(hit,t,rest[k+1],rest[k+2],hit.side*rest[k]);
   }
  }
  position.needsUpdate=true;active=panel;
  return panel;
 };
}
