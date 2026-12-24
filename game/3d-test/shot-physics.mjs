// FORZA ELEVEN goal geometry shared by simulation and the visual stadium.
import {clamp} from './motion.mjs';
export const FIELD_X=52.5,FIELD_Z=34,GOAL_HALF=3.66,GOAL_HEIGHT=2.44,GOAL_DEPTH=2.30,POST_RADIUS=.06,BALL_RADIUS=.11;
// Whole ball must cross the line, with its sphere inside the inner edges of both posts and bar.
export function lineCrossing(a,b,x){
  const d=b.x-a.x;if(Math.abs(d)<1e-9)return null;
  const t=(x-a.x)/d;if(t<0||t>1)return null;
  return {t,x,z:a.z+(b.z-a.z)*t,y:a.y+(b.y-a.y)*t};
}
export function goalCrossing(a,b){
  for(const sign of [-1,1]){
    const x=sign*(FIELD_X+BALL_RADIUS);
    if(sign*a.x>=sign*x||sign*b.x<sign*x)continue;
    const p=lineCrossing(a,b,x);
    if(p&&Math.abs(p.z)+BALL_RADIUS<=GOAL_HALF-POST_RADIUS+1e-8&&p.y+BALL_RADIUS<=GOAL_HEIGHT-POST_RADIUS+1e-8&&p.y>=BALL_RADIUS-1e-8)return {...p,sign};
  }
  return null;
}
// Swept sphere / post and crossbar in goal-plane proximity; preserve a genuine rebound.
// Closest distance between the ball segment and a capsule along a post/bar.
function closestSegments(a,b,p,q){
 const u=[b.x-a.x,b.y-a.y,b.z-a.z],v=[q.x-p.x,q.y-p.y,q.z-p.z],w=[a.x-p.x,a.y-p.y,a.z-p.z];
 const dot=(x,y)=>x.reduce((sum,e,i)=>sum+e*y[i],0);
 const aa=dot(u,u),bb=dot(u,v),cc=dot(v,v),dd=dot(u,w),ee=dot(v,w),den=aa*cc-bb*bb;
 let t=den>1e-9?clamp((bb*ee-cc*dd)/den,0,1):0;
 let s=clamp((bb*t+ee)/cc,0,1);if(aa>1e-9)t=clamp((bb*s-dd)/aa,0,1);
 s=clamp((bb*t+ee)/cc,0,1);
 const point={x:a.x+u[0]*t,y:a.y+u[1]*t,z:a.z+u[2]*t},axis={x:p.x+v[0]*s,y:p.y+v[1]*s,z:p.z+v[2]*s};
 return {t,point,axis,d:Math.hypot(point.x-axis.x,point.y-axis.y,point.z-axis.z)};
}
export function frameCollision(a,b){
 if(Math.max(Math.abs(a.x),Math.abs(b.x))<FIELD_X-.4)return null;
 const x=(b.x>=0?1:-1)*FIELD_X;
 const rods=[...[-GOAL_HALF,GOAL_HALF].map(z=>[{x,y:0,z},{x,y:GOAL_HEIGHT,z}]),[{x,y:GOAL_HEIGHT,z:-GOAL_HALF},{x,y:GOAL_HEIGHT,z:GOAL_HALF}]];
 let best=null;
 for(let i=0;i<rods.length;i++){const [p,q]=rods[i],hit=closestSegments(a,b,p,q);if(hit.d<BALL_RADIUS+POST_RADIUS&&(!best||hit.t<best.t))best={...hit,rod:i};}
 if(!best)return null;
 // Refine closest approach to first entry into the capsule. Prevent a fast
 // shot from being moved through a post before the rebound is evaluated.
 const rod=rods[best.rod??0];
 let lo=0,hi=best.t;
 const at=t=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t});
 const axisAt=p=>{const u={x:rod[1].x-rod[0].x,y:rod[1].y-rod[0].y,z:rod[1].z-rod[0].z};
   const k=clamp(((p.x-rod[0].x)*u.x+(p.y-rod[0].y)*u.y+(p.z-rod[0].z)*u.z)/(u.x*u.x+u.y*u.y+u.z*u.z),0,1);
   return {x:rod[0].x+k*u.x,y:rod[0].y+k*u.y,z:rod[0].z+k*u.z};};
 for(let i=0;i<12;i++){const m=(lo+hi)/2,p=at(m),q=axisAt(p);if(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<=BALL_RADIUS+POST_RADIUS)hi=m;else lo=m;}
 best.t=hi;best.point=at(hi);best.axis=axisAt(best.point);
 let nx=best.point.x-best.axis.x,ny=best.point.y-best.axis.y,nz=best.point.z-best.axis.z;
 const n=Math.hypot(nx,ny,nz);
 if(n<1e-5){nx=b.x>a.x?-1:1;ny=nz=0;}else{nx/=n;ny/=n;nz/=n;}
 return {...best,nx,ny,nz};
}
