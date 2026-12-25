import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {worldFrame} from '../game/match-3d.mjs';
const require=createRequire(import.meta.url);
for(const name of ['referees','engine','competitions','discipline','fitness','lineup','tactics','season-stats','ratings','ai','spatial-engine','match','live','enhancement','growth','roster','match-view','match-display'])require('../game/'+name+'.js');
const C=globalThis.FIFOSCore,L=globalThis.FIFOSLive,P=globalThis.FIFOSPitch,D=globalThis.FIFOSMatchDisplay;
const league=C.world([require('../data/england-division-1.json')])[0],team=league.teams[0],career=C.createCareer('3D 회귀 검수',league,team.id,'career-3d-regression');
const s=L.create(career,league,'balanced');
assert.equal(s.frames.length,90);
const report=JSON.stringify(s.fixture),frames=s.frames;let samples=0,maxStep=0,previous=null;
for(let n=1;n<=90;n++)for(const q of [0,.25,.5,.75,1]){
 const frame=P.spatialFrame(s,n,q),view=worldFrame(frame);
 assert.equal(view.players.length,frame.players.length);
 assert.equal(new Set(view.players.map(p=>p.id)).size,frame.players.length);
 for(let i=0;i<view.players.length;i++){const a=frame.players[i],b=view.players[i];assert.equal(b.worldX,(a.x-.5)*105);assert.equal(b.worldZ,(a.y-.5)*68);assert.ok(Number.isFinite(b.speed));if(previous){const p=previous.players.find(p=>p.id===b.id);if(p)maxStep=Math.max(maxStep,Math.hypot(b.worldX-p.worldX,b.worldZ-p.worldZ));}}
 assert.equal(view.ball.worldX,(frame.ball.x-.5)*105);assert.equal(view.ball.worldZ,(frame.ball.y-.5)*68);assert.ok(Number.isFinite(view.ball.worldY)&&view.ball.worldY>=.11);
 previous=view;samples++;
}
let flatDraws=[],threeDraws=[],status=[],camera='',destroyed=0,failCallback;
const mount=P.mount;
P.mount=()=>({drawModel(s,model){flatDraws.push(model)},destroy(){destroyed++}});
const host={hidden:false,dataset:{}},canvas={style:{}},fakeRenderer={mount:async (h,opts)=>{failCallback=opts.onError;return {draw(model){threeDraws.push(model)},setCamera(v){camera=v},destroy(){destroyed++},metrics(){return {fps:28}}};}};
const settle=()=>new Promise(resolve=>setImmediate(resolve));
try{
 const display=D.mount(canvas,host,()=>{},(mode,message)=>status.push([mode,message]),async()=>fakeRenderer);
 s.minute=12;s.spatialProgress=.6;s.paused=true;
 display.spatial(s,12,.6);
 const expected=flatDraws.at(-1);
 display.setMode('3d');await settle();assert.equal(host.dataset.active,'true');assert.equal(canvas.style.visibility,'hidden');assert.deepEqual(threeDraws.at(-1),expected);
 display.setCamera('broadcast');assert.equal(camera,'broadcast');
 display.setMode('2d');assert.equal(host.hidden,true);assert.deepEqual(flatDraws.at(-1),expected);
 display.setMode('3d');await settle();assert.deepEqual(threeDraws.at(-1),expected);
 // Same clock, but second-half kickoff is a new engine sample.
 display.spatial(s,45,1,true);display.spatial(s,46,0,true);
 assert.equal(threeDraws.at(-1).minute,46);
 assert.equal(JSON.stringify(s.fixture),report);assert.equal(s.frames,frames);
 // Live tactical instructions change the one engine, not the display.
 s.minute=45;s.paused=true;const tactic=Object.keys(FIFOSMatch.TACTICS).find(x=>x!=='balanced');
 L.setTactics(s,tactic,s.detail);assert.equal(s.tactic,tactic);
 display.spatial(s,45,1,true);const changed=threeDraws.at(-1);display.setMode('2d');assert.deepEqual(flatDraws.at(-1),changed);
 display.setMode('3d');await settle();
 failCallback(Error('mock context loss'));assert.equal(host.hidden,true);assert.equal(canvas.style.visibility,'visible');assert.match(status.at(-1)[1],/2D/);
 assert.deepEqual(flatDraws.at(-1),changed);
 display.destroy();assert.ok(destroyed>=2);
 // A match still has only one final report and one save path.
 L.finish(s);const result=L.forStorage(s).fixtures.find(f=>f.round===career.round&&(f.home===career.clubId||f.away===career.clubId));
 assert.equal(result.homeGoals,s.fixture.homeGoals);assert.equal(result.awayGoals,s.fixture.awayGoals);L.snapshot(result,90);
 // Cancel an asynchronous model load without restoring a stale view.
 let release;const asyncModule=new Promise(resolve=>release=resolve);
 const second=D.mount({style:{}},{hidden:false,dataset:{}},()=>{},()=>{},()=>asyncModule);
 second.spatial(s,90,1);second.setMode('3d');second.setMode('2d');release(fakeRenderer);await settle();second.destroy();
}finally{P.mount=mount;}
console.log('PASS career 2D/3D common frames:',samples,'samples; 90-minute engine, identical renderer inputs, tactics, fallback, async cancellation and final report.');
