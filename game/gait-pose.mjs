// Player 03's locomotion clips compensate shoulder motion at the elbows,
// leaving both hands out front. Rebuild the relative arm chain in chest
// space once at load time. Kicks, traps and saves keep their own tracks.
import {THREE as T} from './3d-test/vendor/three-runtime.mjs';
const rad=Math.PI/180, cycle=Math.PI*2;
const xAxis=new T.Vector3(1,0,0),yAxis=new T.Vector3(0,1,0);
function bend(q,degrees){
 const v=yAxis.clone().applyQuaternion(q);
 const pitch=Math.atan2(v.z,-v.y);
 return q.premultiply(new T.Quaternion().setFromAxisAngle(xAxis,pitch-degrees*rad)).normalize();
}
function prepare(clip,walk,sprint){
 const tracks=clip.tracks.map(([name,prop,times,data])=>[name,prop,times,data.slice()]);
 const byName=Object.fromEntries(tracks.map(t=>[t[0],t]));
 const times=byName.chest[2];
 const read=(name,index)=>new T.Quaternion().fromArray(byName[name][3],4*index).normalize();
 const save=(name,index,q)=>q.normalize().toArray(byName[name][3],4*index);
 const swing=walk?19:sprint?47:35;
 for(let i=0;i<times.length;i++){
  const p=times[i]/clip.duration;
  const lead=Math.sin(cycle*(p-(walk?.16:.045)));
  const chest=read('chest',i);
  // Counter-rotate the shoulder girdle as each knee drives forward.
  chest.premultiply(new T.Quaternion().setFromAxisAngle(yAxis,-lead*(walk?.048:sprint?.118:.085)));
  if(!walk)chest.premultiply(new T.Quaternion().setFromAxisAngle(xAxis,(sprint?.04:.023)));
  save('chest',i,chest);
  for(const side of ['L','R']){
   const left=side==='L',wave=left?lead:-lead;
   const upper='upper_arm.'+side,lower='forearm.'+side;
   const arm=read(upper,i),forearm=arm.clone().multiply(read(lower,i));
   const angle=(walk?-5:sprint?-14:-11)+wave*swing;
   const flex=walk?25+8*wave:(sprint?84:75)+wave*6;
   bend(arm,angle);
   bend(forearm,angle+flex);
   save(upper,i,arm);
   save(lower,i,arm.invert().multiply(forearm));
   // The rebuilt arm swing changes the forearm orientation. Re-centre
   // the rigid hand on that chain rather than retaining exaggerated
   // compensating wrist twists from the original run clip.
   const hand='hand.'+side;
   if(byName[hand]){
    const relaxed=new T.Quaternion().setFromAxisAngle(yAxis,(left?1:-1)*(.11+.045*wave))
     .multiply(new T.Quaternion().setFromAxisAngle(xAxis,-.085+.055*wave));
    save(hand,i,read(hand,i).slerp(relaxed,walk?.70:.84));
   }
   // Toe-down recovery after push-off, with unchanged planted soles.
   const phase=(p+(left?0:.5))%1;
   const t=(phase-(walk?.56:sprint?.27:.37))/(walk?.38:sprint?.60:.51);
   if(t>0&&t<1){
    const ankle='foot.'+side;
    const drop=(walk?15:sprint?42:29)*rad*Math.sin(Math.PI*t)**2;
    const foot=read(ankle,i);
    foot.premultiply(new T.Quaternion().setFromAxisAngle(xAxis,drop));
    save(ankle,i,foot);
   }
  }
 }
 return {...clip,tracks};
}
export function refineGaits(data){
 const clips={...data.clips};
 for(const key of ['Walk','Jog','Sprint'])clips[key]=prepare(clips[key],key==='Walk',key==='Sprint');
 return {...data,clips};
}
