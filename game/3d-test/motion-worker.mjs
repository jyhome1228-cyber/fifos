import {createDrill,stepDrill,snapshot,DT} from './motion.mjs';
let state=createDrill(),running=false,rate=1,accumulator=0,epoch=0,last=performance.now();
function publish(){const data={...snapshot(state),epoch,stamp:performance.timeOrigin+performance.now()};postMessage(data,[data.positions.buffer]);}
onmessage=({data})=>{
  if(data.type==='run'){running=data.value;last=performance.now();accumulator=0;}
  if(data.type==='reset'){state=createDrill();epoch=data.epoch??epoch+1;last=performance.now();accumulator=0;publish();}
  if(data.type==='rate')rate=Math.max(.5,Math.min(2,Number(data.value)||1));
};
// Fixed 20 Hz world steps at every speed; 0.5x/2x changes the number of steps, not physics limits.
setInterval(()=>{
  const now=performance.now(),elapsed=Math.min(.2,Math.max(0,(now-last)/1000));last=now;
  if(!running)return;
  accumulator+=elapsed*rate;
  let stepped=false;
  while(accumulator+1e-9>=DT){stepDrill(state);accumulator-=DT;stepped=true;}
  // Keep snapshots at 20 Hz wall clock, even at 2×.
  if(stepped)publish();
},50);
publish();
