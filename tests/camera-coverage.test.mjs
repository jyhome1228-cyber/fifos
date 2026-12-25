import {THREE as T} from '../game/3d-test/vendor/three-runtime.mjs';
import {matchCamera} from '../game/match-camera.mjs';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
for(const name of ['referees','engine','competitions','discipline','fitness','lineup','tactics','season-stats','ratings','ai','spatial-engine','match','live','enhancement','growth','roster','match-view'])require('../game/'+name+'.js');
const C=globalThis.FIFOSCore,L=globalThis.FIFOSLive;
const league=C.world([require('../data/england-division-1.json')])[0];
const session=L.create(C.createCareer('Camera Test',league,league.teams[0].id,'camera-001'),league,'balanced');
const balls=session.frames.flat().map(({ball})=>({worldX:(ball.x-.5)*105,worldY:Math.max(.11,ball.height/4),worldZ:(ball.y-.5)*68}));
for(const x of [-52.5,52.5])for(const z of [-34,34])balls.push({worldX:x,worldY:.11,worldZ:z});
let total=0;
for(const aspect of [1.33,1040/620,16/9]){
 for(const mode of ['broadcast','wide','follow','goal']){
  for(const zoom of mode==='wide'?[1]:[.85,1,1.15,1.3]){
   const camera=new T.PerspectiveCamera(48,aspect,.25,300),update=matchCamera(camera);
   for(const [i,ball] of balls.entries()){
    update({ball},mode,.06,!i,zoom);
    const p=new T.Vector3(ball.worldX,ball.worldY,ball.worldZ).project(camera);
    assert.ok(Math.abs(p.x)<1&&Math.abs(p.y)<1&&Math.abs(p.z)<1,JSON.stringify({mode,zoom,aspect,i,ball,p}));
    total++;
   }
  }
 }
}
console.log('In frame:',total,'ball projections, all camera angles, corners and zoom levels.');
