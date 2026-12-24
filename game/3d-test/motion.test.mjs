import assert from 'node:assert/strict';
import {createDrill,stepDrill,snapshot,PLAYERS,STRIDE,DT} from './motion.mjs';
const a=createDrill(),b=createDrill(),initial=snapshot(a);
assert.equal(a.players.length,22);assert.equal(new Set(a.players.map(p=>p.x+','+p.z)).size,22);
let maxSpeed=0;
for(let i=0;i<3600;i++){stepDrill(a);stepDrill(b);for(const p of a.players){assert.ok(Math.abs(p.x)<=51);assert.ok(Math.abs(p.z)<=31.5);assert.ok(Number.isFinite(p.heading));maxSpeed=Math.max(maxSpeed,p.speed);}}
const end=snapshot(a);
assert.equal(end.positions.length,PLAYERS*STRIDE);assert.equal(end.tick,3600);assert.ok(Math.abs(end.time-3600*DT)<.000001);
assert.deepEqual(end,snapshot(b));assert.ok(maxSpeed<=6.400001);
for(let i=0;i<22;i++)assert.ok(Math.hypot(end.positions[i*4]-initial.positions[i*4],end.positions[i*4+1]-initial.positions[i*4+1])>.01);
console.log('PASS: 22 unique players, deterministic simulation, movement, field bounds, speed limits (180 seconds).');
