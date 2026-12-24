import {createDrill,stepDrill,snapshot,DT} from './motion.mjs';
import {createBallDrill,stepBallDrill,ballSnapshot,applyManagerTactic} from './ball-motion.mjs';
let mode='ball',state=createBallDrill({abilities:true}),running=false,rate=1,accumulator=0,epoch=0,last=performance.now();
function publish(orderAck=null){
  const data={...(mode==='ball'?ballSnapshot(state):{...snapshot(state),mode:'movement',ballY:.11,owner:-1,receiver:-1,ballMode:'reference'}),epoch,stamp:performance.timeOrigin+performance.now(),...(orderAck?{orderAck}:{})};
  const transfer=[data.positions.buffer];if(data.actions)transfer.push(data.actions.buffer);
  postMessage(data,transfer);
}
onmessage=({data})=>{
  if(data.type==='run'){running=data.value;last=performance.now();accumulator=0;}
  if(data.type==='reset'){
    mode=data.mode==='movement'?'movement':'ball';state=mode==='ball'?createBallDrill({abilities:true}):createDrill();epoch=data.epoch??epoch+1;
    last=performance.now();accumulator=0;publish();
  }
  if(data.type==='manager'&&data.epoch===epoch&&mode==='ball'){
    const accepted=applyManagerTactic(state,data.team,data.preset);
    // Ack from the authoritative simulation even when paused; do not advance time, clear
    // the accumulator, reset the match or reinitialize the GLB.
    publish({id:data.id,team:data.team,accepted,revision:state.manager.revision});
  }
  if(data.type==='rate')rate=Math.max(.5,Math.min(2,Number(data.value)||1));
};
setInterval(()=>{
  const now=performance.now(),elapsed=Math.min(.2,Math.max(0,(now-last)/1000));last=now;
  if(!running)return;accumulator+=elapsed*rate;
  let stepped=false;
  while(accumulator+1e-9>=DT){if(mode==='ball')stepBallDrill(state);else stepDrill(state);accumulator-=DT;stepped=true;}
  if(stepped)publish();
},50);
publish();
