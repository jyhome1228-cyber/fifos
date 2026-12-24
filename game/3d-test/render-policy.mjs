import {clamp,angleDelta,STRIDE,PLAYERS} from './motion.mjs';
export const TIERS=['low','medium','high'];
export const QUALITY={
 low:{resolution:.65,lowPx:32,highPx:92,poseHz:[15,24,30],crowd:'low'},
 medium:{resolution:1,lowPx:24,highPx:70,poseHz:[20,30,60],crowd:'low'},
 high:{resolution:1.5,lowPx:15,highPx:46,poseHz:[24,45,60],crowd:'high'},
 original:{resolution:1,lowPx:0,highPx:0,poseHz:[60,60,60],crowd:'high'}
};
export const LEVELS=['low','medium','high'];
export function selectLod(pixelHeight,profile,prior=null){
 if(profile==='original')return 'high';
 const q=QUALITY[profile]||QUALITY.medium;
 // A 20% dead-band avoids swapping meshes each time a player crosses a threshold.
 const bias=prior==='high'?.80:1.10;
 if(pixelHeight>=q.highPx*bias)return 'high';
 if(pixelHeight>=q.lowPx*((prior==='medium'||prior==='high')?.80:1.10))return 'medium';
 return 'low';
}
export class AdaptiveQuality{
 constructor(level=1){this.level=clamp(level,0,2);this.slow=0;this.fast=0;}
 update(fps,p95){
   const bad=fps<43||p95>42,good=fps>=56&&p95<=24;
   this.slow=bad?this.slow+1:0;this.fast=good?this.fast+1:0;
   if(this.slow>=2&&this.level>0){this.level--;this.slow=this.fast=0;return true;}
   if(this.fast>=9&&this.level<2){this.level++;this.slow=this.fast=0;return true;}
   return false;
 }
 get tier(){return TIERS[this.level];}
}
export class SnapshotBuffer{
 constructor(delay=85){this.delay=delay;this.items=[];this.output=new Float32Array(PLAYERS*STRIDE);}
 clear(){this.items.length=0;}
 push(data,now){
   // Convert worker wall-clock stamps to this document's performance clock.
   const time=Number.isFinite(data.stamp)?data.stamp-performance.timeOrigin:now;
   const sample={...data,wall:Math.min(now,time)};
   const last=this.items.at(-1);
   if(last&&(sample.epoch!==last.epoch||sample.resetSerial!==last.resetSerial))this.clear();
   if(this.items.at(-1)?.wall>sample.wall)return;
   this.items.push(sample);if(this.items.length>12)this.items.shift();
 }
 sample(now){
   if(!this.items.length)return null;
   const target=now-this.delay;
   while(this.items.length>2&&this.items[1].wall<=target)this.items.shift();
   const a=this.items[0],b=this.items[1]||a,frac=a===b?1:clamp((target-a.wall)/Math.max(1,b.wall-a.wall),0,1);
   for(let k=0;k<this.output.length;k++){
     this.output[k]=k%STRIDE===2?a.positions[k]+angleDelta(a.positions[k],b.positions[k])*frac:a.positions[k]+(b.positions[k]-a.positions[k])*frac;
   }
   const d=frac>=.999?b:a;
   return {positions:this.output,time:a.time+(b.time-a.time)*frac,ballX:a.ballX+(b.ballX-a.ballX)*frac,ballZ:a.ballZ+(b.ballZ-a.ballZ)*frac,
     ballY:(a.ballY??.11)+((b.ballY??.11)-(a.ballY??.11))*frac,ballVX:(a.ballVX??0)+((b.ballVX??0)-(a.ballVX??0))*frac,ballVZ:(a.ballVZ??0)+((b.ballVZ??0)-(a.ballVZ??0))*frac,
     mode:d.mode||'movement',rules:d.rules??null,resetSerial:d.resetSerial??0,goal:d.goal??null,tactics:d.tactics??null,manager:d.manager??null,abilities:d.abilities??null,lineup:d.lineup??null,ballMode:d.ballMode||'reference',owner:d.owner??-1,receiver:d.receiver??-1,actions:d.actions,event:d.event,stats:d.stats};
 }
}
