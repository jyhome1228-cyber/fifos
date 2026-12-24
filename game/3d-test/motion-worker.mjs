import {createDrill,stepDrill,snapshot,DT} from './motion.mjs';
let state=createDrill(), running=false, rate=1;
function publish(){const data=snapshot(state);postMessage(data,[data.positions.buffer]);}
onmessage=({data})=>{
  if(data.type==='run')running=data.value;
  if(data.type==='reset'){state=createDrill();publish();}
  if(data.type==='rate')rate=Math.max(.5,Math.min(2,Number(data.value)||1));
};
setInterval(()=>{if(running){stepDrill(state,DT*rate);publish();}},DT*1000);
publish();
