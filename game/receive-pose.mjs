// Read the flight in metres/second. No future decisions or target pass
// are consulted, so an intercepted pass still produces a natural check.
const limit=(x,n)=>Math.min(n,Math.max(-n,x));
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
function smooth(a,b,x){
 const t=Math.min(1,Math.max(0,(x-a)/(b-a)));
 return t*t*(3-2*t);
}
export function readPass(p,players,b,heading,pace,previous=0){
 const x=b.worldX-p.worldX,z=b.worldZ-p.worldZ,range=Math.hypot(x,z);
 const along=((p.vx||0)*105*x+(p.vy||0)*68*z)/Math.max(.1,range);
 const eta=Math.max(0,range-.5)/Math.max(5,pace+along);
 const run=smooth(1.2,5.8,p.speed);
 const incoming=delta(heading,Math.atan2(x,z));
 // Retain the receiving shoulder as a trailing ball crosses the
 // +/-pi seam. The legs continue along the original running line.
 const behind=Math.abs(incoming)>2.66&&previous*incoming<0&&Math.abs(previous)>.06;
 const ball=behind?-incoming:incoming;
 let near=8,marker=0;
 for(const q of players){
  if(p.side===q.side||!q.row)continue;
  const dx=q.worldX-p.worldX,dz=q.worldZ-p.worldZ;
  const dist=Math.hypot(dx,dz);
  if(dist<near){near=dist;marker=delta(heading,Math.atan2(dx,dz));}
 }
 const pressure=1-smooth(2.2,8,near);
 // Open towards the attacking inside channel, protecting the side
 // where the defender is arriving. Sprinting limits the hip rotation.
 const inside=delta(heading,Math.atan2(p.dir,-p.worldZ/44));
 const lane=limit(inside,.98)*(1-.78*run)-.43*Math.sin(marker)*pressure;
 const prepare=1-smooth(.29,.98,eta);
 const set=prepare*(1-smooth(.22,.56,eta))*(1-.55*run);
 const open=limit(.62*ball+.38*lane,1.12-.76*run)*prepare;
 // Long passes leave a window to check pressure. The eyes must get
 // back to the ball before the final two strides, including short feeds.
 const glance=smooth(.39,.66,eta)*(1-smooth(.78,1.06,eta));
 const look=limit(inside,1.2)*(1-pressure)+limit(marker,1.38)*pressure;
 const track=limit(ball,2.3)*(1-smooth(1.2,2,eta))*smooth(.14,.68,range);
 const gaze=track+(look-track)*glance;
 const pitch=limit(Math.atan2(1.52-b.worldY,Math.max(1.6,range)),.32)*(1-glance);
 return {open,set,gaze,pitch};
}

export function followPass(old,target,dt){
 // A paused redraw changes neither the stance nor the planted foot.
 const t=Math.min(.15,Math.max(0,dt));
 return old+limit((target-old)*(1-Math.exp(-10*t)),3.6*t);
}
