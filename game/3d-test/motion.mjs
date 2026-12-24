// Original 4-3-3 movement drill. World units are metres, +Z is player model forward.
export const DT = .05;
export const PLAYERS = 22;
export const STRIDE = 4;
const formation = [[-49,0],[-34,-23],[-37,-8],[-37,8],[-34,23],[-13,-18],[-17,0],[-13,18],[11,-22],[16,0],[11,22]];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createDrill() {
  const players=formation.concat(formation.map(([x,z])=>[-x,-z])).map(([x,z],i)=>({x,z,baseX:x,baseZ:z,heading:i<11?Math.PI/2:-Math.PI/2,speed:0}));
  return {players,time:0,tick:0,ballX:0,ballZ:0};
}
export function stepDrill(s,dt=DT) {
  s.time+=dt; s.tick++;
  const t=s.time;
  s.ballX=34*Math.sin(t*.23); s.ballZ=16*Math.sin(t*.39);
  for(let i=0;i<PLAYERS;i++){
    const p=s.players[i], role=i%11, side=i<11?1:-1, phase=role*.63+side;
    const keeper=role===0;
    const tx=clamp(p.baseX+(keeper?1.1:8.5)*Math.sin(t*.45+phase)+(keeper?.015:.22)*s.ballX,-51,51);
    const tz=clamp(p.baseZ+(keeper?2.1:5.5)*Math.sin(t*.59+phase)+(keeper?.10:.20)*s.ballZ,-31.5,31.5);
    let dx=tx-p.x,dz=tz-p.z;
    // Local separation: players do not pile up when their drill paths cross.
    for(let j=0;j<PLAYERS;j++) {
      if(i===j) continue;
      const q=s.players[j], ax=p.x-q.x,az=p.z-q.z,d=Math.hypot(ax,az);
      if(d>0.001&&d<2.1){const push=(2.1-d)*1.25; dx+=ax/d*push;dz+=az/d*push;}
    }
    const d=Math.hypot(dx,dz), cap=keeper?2.4:6.4, speed=Math.min(cap,d*1.85);
    if(d>.015){p.x=clamp(p.x+dx/d*speed*dt,-51,51);p.z=clamp(p.z+dz/d*speed*dt,-31.5,31.5);p.heading=Math.atan2(dx,dz);}
    p.speed=speed;
  }
  return s;
}
export function snapshot(s) {
  const positions=new Float32Array(PLAYERS*STRIDE);
  s.players.forEach((p,i)=>positions.set([p.x,p.z,p.heading,p.speed],i*STRIDE));
  return {positions,tick:s.tick,time:s.time,ballX:s.ballX,ballZ:s.ballZ};
}
