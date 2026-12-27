import assert from 'node:assert/strict';
import {impact,followShot,animateNet,rearPanel} from '../game/goal-net.mjs';
const points=[],indices=[],uv=[],panels={};
for(const side of [-1,1])panels[side]=rearPanel(points,uv,indices,side);
const position={array:new Float32Array(points)},rest=position.array.slice();
let hits=0;
const frame=animateNet(position,panels,()=>hits++);
for(const side of [-1,1]){
 const event={end:{x:side===1?1:0,y:.52,height:5}},hit=impact(event),b={},before=hits;
 for(const t of [0,hit.at/2,hit.at,hit.at+.066,hit.at+.18,.6,1.6]){
  frame(event,hit,t,false);followShot(b,hit,t);
  assert.equal(hits,before+Number(t>=hit.at));
  assert.ok(b.worldX*side>=52.5&&b.worldY>=.11);
  if(t<=hit.at||t===1.6)assert.deepEqual(position.array,rest);
  if(t===hit.at+.066){
   let peak=0;
   for(let i=0;i<rest.length;i+=3){
    if(rest[i]*side<0||Math.abs(rest[i+2])>3.65||rest[i+1]<.05||rest[i+1]>2.43)assert.equal(rest[i],position.array[i]);
    peak=Math.max(peak,side*(position.array[i]-rest[i]));
   }
   assert.ok(peak>.22&&peak<.8);
  }
 }
 frame(event,hit,.16,false);frame(null,null,0,false);
 assert.equal(hits,before+1);assert.deepEqual(position.array,rest);
 frame({...event},hit,.18,true);assert.deepEqual(position.array,rest);
}
