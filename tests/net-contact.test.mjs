import assert from 'node:assert/strict';
import {test} from 'node:test';
import {impact,followShot,netPanel,animateNet,ripple} from '../game/goal-net.mjs';

const shot=(side,face,pace=20)=>({
 end:{x:side===1?1:0,y:.5+(Math.abs(face)===1?face*.048:.01),height:face===2?8.8:5},
 goalVelocity:{x:side*pace,y:Math.abs(face)===1?face*8:3,z:face===2?6:-.5}
});
const sample=(hit,t,reduce=false)=>{
 const ball={};
 followShot(ball,hit,t,reduce);
 return ball;
};

test('crossing velocity selects the first net face and carries through the goal plane',()=>{
 for(const side of [-1,1])for(const face of [0,-1,1,2]){
  const event=shot(side,face),hit=impact(event);
  assert.equal(hit.face,face);
  const start=sample(hit,0),touch=sample(hit,hit.at),peak=sample(hit,hit.at+.075);
  assert.equal(start.worldX,52.5*side);
  assert.equal(start.worldZ,(event.end.y-.5)*68);
  assert.equal(start.worldY,event.end.height/4);
  assert.ok(Math.abs(touch.worldX-start.worldX-hit.at*event.goalVelocity.x)<1e-8);
  assert.ok(Math.abs(touch.worldZ-start.worldZ-hit.at*event.goalVelocity.y)<1e-8);
  if(face===0)assert.ok((peak.worldX-touch.worldX)*side>.35);
  else if(face===2)assert.ok(peak.worldY>2.44);
  else assert.ok(face*peak.worldZ>3.66);
  assert.ok(sample(hit,hit.at+.075,true).worldY<=2.33);
  const rest=sample(hit,3);
  assert.equal(rest.worldY,.11);
  assert.ok(rest.worldX*side>52.5&&rest.worldX*side<54.75&&Math.abs(rest.worldZ)<3.66);
  assert.deepEqual(rest,sample(hit,6));
 }
 const fast=impact(shot(1,0,32)),soft=impact(shot(1,0,12));
 assert.ok(fast.at<soft.at&&fast.power>soft.power);
 assert.equal(ripple(fast,.025,fast.h,fast.z+1),0);
 assert.ok(ripple(fast,.1,fast.h,fast.z+1)>0);
});

test('the return from a high net strike has diminishing turf contacts and respects reduced motion',()=>{
 const hit=impact(shot(-1,0));
 const peaks=[];
 let last=hit.h,rising=false;
 for(let i=1;i<=600;i++){
  const t=hit.at+i/300,h=sample(hit,t).worldY;
  assert.ok(h>=.11);
  if(h<last&&rising)peaks.push(last-.11);
  rising=h>last;
  last=h;
 }
 assert.ok(peaks.length>=2&&peaks[0]>.13&&peaks[1]<peaks[0]*.3);
 assert.equal(last,.11);
 assert.equal(sample(hit,hit.at+.6,true).worldY,.11);
});

test('only the struck panel stretches and all pinned seams survive cuts and reduced motion',()=>{
 const points=[],uv=[],index=[],panels={};
 for(const side of [-1,1]){
  panels[side]={};
  for(const face of [0,-1,1,2])panels[side][face]=netPanel(points,uv,index,side,face);
 }
 const position={array:new Float32Array(points)},rest=position.array.slice();
 let count=0;
 const update=animateNet(position,panels,()=>count++);
 for(const side of [-1,1])for(const face of [0,-1,1,2]){
  const e=shot(side,face),hit=impact(e),before=count;
  const panel=update(e,hit,hit.at+.078,false);
  assert.equal(panel,panels[side][face]);
  const {start,cols,rows}=panel;
  let moved=0;
  for(let k=0;k<rest.length;k++){
   if(position.array[k]===rest[k])continue;
   const local=Math.floor(k/3)-start,row=Math.floor(local/(cols+1)),col=local%(cols+1);
   assert.ok(row>0&&row<rows&&col>0&&col<cols);
   assert.equal(k%3,face===2?1:face?2:0);
   moved++;
  }
  assert.ok(moved>10);
  update(e,hit,hit.at+.11,false);
  assert.equal(count,before+1);
 }
 const last=shot(1,1);
 update(last,impact(last),.12,true);
 assert.deepEqual(position.array,rest);
});
