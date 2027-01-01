// In Player 03 the seven central dorsal samples on each palm ring alternate
// between the four extensor paths and the soft tissue between them.
// Fan out from the wrist into the wider metacarpal heads. The last
// row rolls around the joint when its own finger closes.
const rows=[
 // Distance from centre, dorsal depth (mm), diffuse gain and hinge
 // weight, from the central groove out toward the edge of the hand.
 {span:[0,6.5,13,19.4],depth:[16.9,17.5,15.5,13.9],
  light:[.88,1,.84,.965],flex:[.008,.054,.012,.047]},
 {span:[0,7.9,15.1,22.3],depth:[15.6,17.9,13.9,13.5],
  light:[.77,1,.75,.99],flex:[.028,.26,.046,.233]},
 {span:[0,7.8,15,21.1],depth:[10.9,14.7,9.2,10.0],
  light:[.66,.96,.67,.925],flex:[.23,.308,.23,.314]}
];
const smooth=(a,b,x)=>{
 const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
 return t*t*(3-2*t);
};
export function fitHandBack(v,across,normal,sign,k,shade,i,j,w,hand,root,index){
 const u=sign*v.dot(across)*1000,depth=sign*v.dot(normal)*1000;
 const rise=smooth(.04,.078,v.y),bulge=Math.cos((Math.abs(u)-7.6)*Math.PI/7.6);
 const pad=.0035*smooth(15,30,u)*(1-.65*rise);
 v.y+=rise*(.0018*bulge-.006*smooth(9,28,-u));
 const column=Math.abs(k%20-5);
 // Leave the palm contact surface, thumb pad and outer edge in place.
 if(column>3){
  v.addScaledVector(across,sign*pad);
  v.addScaledVector(normal,sign*rise*Math.max(0,depth*.06)*(.001+.0016*bulge));
  shade(i,1-rise*(.12+.09*Math.max(0,depth*.06)*(1-bulge)));
  return;
 }
 const row=rows[Math.floor(k/20)-2];
 const little=column===3&&u<0;
 const x=Math.sign(u)*row.span[column],z=row.depth[column]-(little?1:0);
 v.addScaledVector(across,sign*.001*(x-u));
 v.addScaledVector(normal,sign*.001*(z-depth));
 shade(i,row.light[column]-(little?.045:0));
 // Let the dorsal ridges rise behind the hinge and roll its far edge.
 if(k>=60&&k<80)v.y-=.0095;
 if(k>=80)v.y-=column%2?.0014:.0004;
 const t=row.flex[column];
 j.setXY(i,hand,u>12?index:root);
 w.setXY(i,1-t,t);
}
