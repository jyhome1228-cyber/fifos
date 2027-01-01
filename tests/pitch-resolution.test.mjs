import assert from 'node:assert/strict';
import {test} from 'node:test';
import {pitchResolution,holdResolution,resolutionStep,resolutionSample,canRestoreDetail} from '../game/match-3d.mjs';

const hardware={full:true},phone={mobile:true};
const good={fps:30,p95:37,frames:14,busy:0};
const slow={fps:17,p95:100,frames:8,busy:5};
const fresh=()=>({strained:0,stable:0});
test('a context reset retains a small live inset but never restores oversized or rotated pixels',()=>{
 for(const [w,h] of [[1100,619],[350,209]]){
  const ratio=pitchResolution(w,h,1,{software:true}).start;
  const previous={w,h,ratio},recovery=true;
  const safe=pitchResolution(w,h,1,{recovery});
  assert.equal(pitchResolution(w,h,1,{recovery,previous}).start,ratio);
  assert.deepEqual(pitchResolution(w,h,1,{recovery,previous:{w:h,h:w,ratio}}),safe);
  assert.deepEqual(pitchResolution(w,h,1,{recovery,previous:{w,h,ratio:2}}),safe);
 }
 const previous={w:500,h:700,ratio:1};
 assert.deepEqual(pitchResolution(500,700,1,{recovery:true,previous}),pitchResolution(500,700,1,{recovery:true}));
});
test('return to normal density requires sustained rendering and never upscales a slow frame',()=>{
 for(const args of [[449,30000,4,false],[450,29999,4,false],[450,30000,3,false],[450,30000,4,true]])
  assert.equal(canRestoreDetail(...args),false);
 assert.equal(canRestoreDetail(450,30000,4,false),true);
 const safe=pitchResolution(1440,810,1,{recovery:true}),normal=pitchResolution(1440,810,1,{guarded:true});
 let ratio=safe.start;
 assert.ok(ratio<normal.floor);
 assert.equal(resolutionStep(ratio,-1,normal),ratio);
 for(let i=0;i<30;i++){
  const next=resolutionStep(ratio,1,normal);
  assert.ok(next>=ratio&&next<=ratio*1.06);
  ratio=next;
 }
 assert.equal(ratio,normal.top);
});
test('a hitch, a tactical pause and slow CPU frames leave the drawing buffer alone',()=>{
 const history=fresh();
 for(const sample of [slow,slow,{...slow,protectedView:true},slow,slow,good,{...slow,frames:2},
     ...Array(10).fill({...slow,busy:1})]){
  assert.equal(resolutionSample(history,sample),0);
 }
 assert.equal(resolutionSample(history,slow),0);
 assert.equal(resolutionSample(history,slow),0);
 assert.equal(resolutionSample(history,slow),-1);
});
test('sustained graphics pressure is bounded, and a steady 30 Hz restores native detail',()=>{
 for(const args of [[1440,810,1,hardware],[350,264,2,phone],[360,238,3,{...phone,guarded:true}],[1920,1080,2,hardware]]){
  const [width,height,dpr,options]=args;
  const bounds=pitchResolution(...args),s=fresh();
  let r=bounds.start;
  for(let i=0;i<35;i++){
   const next=resolutionStep(r,resolutionSample(s,slow),bounds);
   assert.ok(next>=r*.94-1e-8&&next<=r&&next>=bounds.floor);
   r=next;
  }
  assert.equal(r,bounds.floor);
  assert.ok(r>=bounds.start*(options.guarded?.78:.84)-1e-9);
  for(let i=0;i<60;i++){
   const next=resolutionStep(r,resolutionSample(s,good),bounds);
   assert.ok(next<=r*1.06+1e-8&&next>=r&&next<=bounds.top);
   r=next;
  }
  assert.equal(r,bounds.top);
  assert.ok(r<=dpr&&r*r*width*height<=(options.mobile?420000:2200000)+.01);
 }
});
test('high-DPI phone and full-screen desktop start sharp with no state inherited from another match',()=>{
 assert.equal(pitchResolution(1440,810,1,hardware).start,1);
 assert.equal(pitchResolution(350,264,2,phone).start,1.6);
 const software=pitchResolution(350,264,2,{...phone,software:true});
 assert.equal(software.start,1);
 assert.equal(resolutionStep(software.start,-1,software),software.start);
 for(const [w,h] of [[3840,2160],[1920,1080],[390,844],[844,390],[350,264],[2560,1440]]){
  for(const mobile of [true,false])for(const guarded of [true,false])for(const software of [true,false]){
   const opts={mobile,guarded,software,full:true};
   const {start,floor,top}=pitchResolution(w,h,3,opts);
   assert.ok(0<floor&&floor<=start&&start<=top);
   assert.ok(top*w<=1920.001&&top*top*w*h<=(mobile?420000:2200000)+.01);
   const safe=pitchResolution(w,h,3,{...opts,recovery:true});
   assert.ok(safe.top*w<=460.001&&safe.top===safe.floor);
  }
 }
});
test('no queued reduction or upgrade through strikes, dead balls or decisions',()=>{
 assert.equal(holdResolution({}, {},false),false);
 assert.equal(holdResolution({}, {},true),true);
 for(const key of ['celebration','save','medical','ruling','paused','forceFrame','orderPending']){
  assert.equal(holdResolution({},{[key]:true},false),true);
 }
 for(const model of [{trail:{shot:true}},{release:{kind:'shot'}},{penalty:{}}]){
  assert.equal(holdResolution(model,{},false),true);
 }
});
test('a regular desktop or phone pitch stays sharp under sustained pressure',()=>{
 for(const config of [[871,569,1,{}],[350,265,2,phone],[1440,810,1,hardware]]){
  const bounds=pitchResolution(...config);
  assert.equal(bounds.start,bounds.top);
  assert.equal(resolutionStep(bounds.start,-1,bounds),bounds.start);
 }
 const big=pitchResolution(1440,810,2,hardware);
 assert.ok(big.start>big.floor&&big.floor>=1);
});
