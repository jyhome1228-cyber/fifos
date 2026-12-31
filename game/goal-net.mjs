// Metres and presentation seconds. The rear panel slopes toward the crossbar.
const bound=(v,l,h)=>Math.min(h,Math.max(l,v));
const edge=(y,z)=>Math.min(1,(3.66-Math.abs(z))/.62,y/.48,(2.44-y)/.48);
export function impact(event){
 const {x,y,height}=event.end,side=x<.5?-1:1;
 const h=bound((height||0)/4,.11,2.33),z=bound((y-.5)*68,-3.54,3.54);
 const start=(x-.5)*105*side,back=54.75-1.19*(h-.04)/2.4-.125;
 // Shot events retain origin and finish but do not store exit velocity.
 const distance=Math.hypot((x-event.origin?.x)*105,(y-event.origin?.y)*68)||12;
 const speed=bound((event.header?12:event.volley?21:16)+distance*.41,14,31);
 return {side,h,z,start,back,at:bound((back-start)/speed,.055,.15),power:.65+.35*(speed-14)/17};
}
export function ripple(hit,t,y,z){
 const distance=Math.hypot(hit.z-z,(hit.h-y)*1.115),age=t-distance/12;
 if(age<=0||t>=1.25)return 0;
 const impulse=.77*Math.exp(-5.6*age-distance*1.48)*Math.sin(18*age);
 const wave=.135*Math.exp(-3.8*age-distance*.52)*Math.sin(31*age);
 return hit.power*edge(y,z)*(impulse+wave)*Math.min(1,(1.25-t)*5);
}
export function followShot(ball,hit,seconds,reduce=false){
 const t=seconds-hit.at,u=bound(t/.55,0,1),drop=u*u*(3-2*u);
 const push=reduce?0:ripple(hit,t,hit.h,hit.z);
 const rebound=bound((t-.066)/.45,0,1);
 const depth=t<0?hit.start+(hit.back-hit.start)*bound(seconds/hit.at,0,1):
  hit.back+push*(1-rebound)-(.42+.29*hit.power)*(1-(1-rebound)**2);
 ball.worldX=hit.side*depth;ball.worldZ=hit.z;
 ball.worldY=hit.h+(.11-hit.h)*drop+(reduce?0:.085*Math.sin(Math.PI*drop));
}
export function rearPanel(vertices,uv,indices,side){
 const start=vertices.length/3,cols=40,rows=16;
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const u=i/cols,v=j/rows,k=start+j*(cols+1)+i;
  vertices.push(side*(54.75-1.19*v),.04+2.4*v,7.32*u-3.66);
  uv.push(7*u,2.6*v);
  if(i&&j)indices.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
 }
 return {start,cols,rows};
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
  const panel=!reduce&&t>=0&&t<1.25?panels[hit.side]:null;
  if(!panel&&!active)return null;
  if(active&&active!==panel)position.array.set(rest);
  if(panel){
   const {start,cols,rows}=panel;
   for(let j=1;j<rows;j++)for(let i=1;i<cols;i++){
    const k=3*(start+j*(cols+1)+i);
    position.array[k]=rest[k]+hit.side*ripple(hit,t,rest[k+1],rest[k+2]);
   }
  }
  position.needsUpdate=true;active=panel;
  return panel;
 };
}
