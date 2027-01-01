// Last two steps of an open-play kick, on the replay clock (seconds).
import {THREE as T} from './3d-test/vendor/three-runtime.mjs';
const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);

// Keep the existing gait continuous. Spend a little more or less of the
// distance travelled to put the correct foot forward for the final stride.
export function gatherStride(previous,phase,dt,age,leftFoot,landing){
 if(!(dt>0&&dt<.14&&age<landing&&age>=-.6))return phase;
 const distance=(phase-previous+1)%1;
 if(!distance||distance>=.45)return phase;
 const remaining=landing-age;
 const target=(leftFoot?.545:.045)-remaining*distance/dt;
 const error=target-phase-Math.round(target-phase);
 const blend=smooth(-.6,-.43,age)*(1-smooth(-.29,landing,age));
 const change=error*blend*dt/(remaining+dt);
 return (phase+T.MathUtils.clamp(change,-.24*distance,Math.min(.45-distance,.24*distance))+1)%1;
}

export function touchdown(pass,speed){
 const pace=smooth(1.45,6.3,speed);
 return pass?-.107+.031*pace:-.131+.028*pace;
}

// The heel peels off while the front stud still bears the load. Give that
// stud vertical clearance BEFORE moving it back towards the running clip.
// Independent envelopes prevent the hips and both feet stopping together.
export function plantStep(t,pass,speed){
 const pace=smooth(1.45,6.3,speed),down=touchdown(pass,speed);
 const up=pass?.088-.03*pace:.098-.019*pace;
 const landing=smooth(down-.17,down,t);
 const exit=smooth(up,up+(pass?.137:.163),t);
 const roll=smooth(up-.061,up+.042,t);
 const rise=smooth(up-.019,up+.066,t)*(1-smooth(up+.066,pass?.283:.321,t));
 const load=smooth(down-.19,down+.025,t)*(1-smooth(.001,pass?.191:.227,t));
 const approach=smooth(down-.184,down-.092,t)*(1-smooth(down-.066,down+.012,t));
 return {landing,exit,roll,rise,load,approach};
}
