import assert from 'node:assert/strict';
import {createDrill,stepDrill,snapshot,PLAYERS,STRIDE,DT,LIMITS,angleDelta,gaitWeights} from './motion.mjs';
const a=createDrill(),b=createDrill(),initial=snapshot(a);
assert.equal(a.players.length,22);assert.equal(new Set(a.players.map(p=>p.x+','+p.z)).size,22);
let maxSpeed=0,maxAccel=0,maxBrake=0,maxYaw=0,minSeparation=Infinity,walking=0,jogging=0,sprinting=0;
for(let i=0;i<3600;i++){
 const old=a.players.map(p=>({...p}));
 stepDrill(a);stepDrill(b);
 for(let j=0;j<22;j++){
   const p=a.players[j],q=old[j],v=(p.speed-q.speed)/DT,yaw=Math.abs(angleDelta(q.heading,p.heading)/DT);
   assert.ok(Math.abs(p.x)<=51 && Math.abs(p.z)<=31.5 && Number.isFinite(p.heading));
   assert.ok(Math.hypot(p.x-q.x,p.z-q.z)<=LIMITS.speed*DT+1e-6);
   assert.ok(v<=LIMITS.acceleration+1e-7 && v>=-LIMITS.braking-1e-7);
   assert.ok(yaw<=LIMITS.yaw+1e-7);assert.ok(p.phase>=q.phase);
   const weights=gaitWeights(p.speed,p.turn);assert.ok(Math.abs(weights.reduce((x,y)=>x+y,0)-1)<1e-6);assert.ok(weights.every(x=>x>=0&&x<=1));
   walking+=weights[1]>.75;jogging+=weights[2]>.75;sprinting+=weights[3]>.75;
   maxSpeed=Math.max(maxSpeed,p.speed);maxAccel=Math.max(maxAccel,v);maxBrake=Math.max(maxBrake,-v);maxYaw=Math.max(maxYaw,yaw);
   for(let k=j+1;k<22;k++)minSeparation=Math.min(minSeparation,Math.hypot(p.x-a.players[k].x,p.z-a.players[k].z));
 }
}
const end=snapshot(a);
assert.equal(end.positions.length,PLAYERS*STRIDE);assert.equal(end.tick,3600);
assert.ok(Math.abs(end.time-180)<1e-6);assert.deepEqual(end,snapshot(b));
assert.ok(maxSpeed<=LIMITS.speed+1e-6);assert.ok(walking>0&&jogging>0&&sprinting>0);
assert.ok(minSeparation>.75,'Players overlap: '+minSeparation);
for(let i=0;i<22;i++)assert.ok(Math.hypot(end.positions[i*STRIDE]-initial.positions[i*STRIDE],end.positions[i*STRIDE+1]-initial.positions[i*STRIDE+1])>.01);
const x=createDrill(),y=createDrill();stepDrill(x,.1);stepDrill(y);stepDrill(y);assert.deepEqual(snapshot(x),snapshot(y));
console.log(JSON.stringify({players:22,seconds:180,maxSpeed,maxAccel,maxBrake,maxYaw,minSeparation,walking,jogging,sprinting}));
