// Player 03 uses front and back orthographic UV islands on a 1312 × 1199 atlas.
// Work from its original colours so that team reds, yellows and whites cannot
// be mistaken for skin or shorts. Bake once per kit, outside the drawing loop.
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const value=([r,g,b])=>.30*r+.59*g+.11*b;
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const stripe=(dist,half)=>clamp((half+1.4-Math.abs(dist))/2.8);
const crease=(p,w)=>stripe(p-w*.55,w*.6)-stripe(p+w*.55,w*.72);
// A broad highlight and a narrow shadow on either side of a fold.
// Evaluate in original atlas units, including the 256 px mobile kit.
function bell(t,r){
 const q=t/r;
 return Math.abs(q)<1?(1-q*q)*(1-q*q):0;
}
const roll=(t,r)=>.66*bell(t+r*.56,r)-bell(t-r*.48,r*.93);
function shoulderCloth(shade,d,y,back,bias){
 // Blend the two projections into the same occluded underarm. The
 // original scan has dark pixels beside white highlights on this seam.
 const arm=d-96-.235*(y-260);
 const pit=bell(arm,38)*bell(y-294,82);
 const outer=clamp((d-74)/32);
 const blend=clamp((y-220)/26)*clamp((366-y)/31);
 const side=bell(d-93,23)*bell(y-321,99);
 if(d<108){
  const x=d-44;
  if(!back){
   // Broad pectoral plane, with the lower fold rising into the arm.
   const chest=bell(x,52)*bell(y-269,53);
   const sternum=bell(d,18)*bell(y-263,46);
   const border=y-303+.005*x*x+.14*x-bias*2;
   const under=bell(border,19)*bell(x,54);
   const upper=roll(y-244+.23*d,10)*bell(x-6,48);
   shade+=blend*(.08*chest-.092*sternum-.095*under+.06*upper);
  }else{
   // Leave the number panel clear beneath the shoulder blades.
   shade+=blend*(.09*bell(x-14,44)*bell(y-252,49)-.062*bell(d,17)*bell(y-248,48));
  }
 }
 // Short creases fan out from the sleeve. Fade before the cuff and
 // spine. The ridge follows the clavicle-weighted rows during a reach.
 const sleeve=clamp((185-d)/26)*bell(y-282,62)*outer;
 const ridge=y-282+.46*arm-.004*arm*arm+bias*4;
 const shoulder=bell(d-82,43)*bell(y-273,53);
 const pull=y-275-.47*(d-85)+.002*(d-85)*(d-85)-bias*3;
 shade+=blend*((.93-.11*pit-shade)*(.81*pit+.16*outer)-.058*side);
 return shade+shoulder*(.10*roll(pull,9)+.065*roll(pull+19,7))
   +sleeve*(.11*roll(ridge,10)+.075*roll(ridge-22-.19*arm,8));
}

const ivory=[247,248,244],navy=[14,31,55];

export function finishKit({data,width,height},hex,shortHex){
 const shirt=rgb(hex),shorts=rgb(shortHex);
 const light=value(shirt)>159,trim=light?navy:ivory;
 // Avoid merging the torso and thighs into one block at broadcast distance.
 const contrast=Math.abs(value(shirt)-value(shorts))<56;
 const pants=contrast?trim:shorts;
 for(let j=0;j<height;j++){
  const y=(j+.5)*1199/height;
  if(y<170||y>1086||(y>750&&y<840))continue;
  for(let i=0;i<width;i++){
   const k=(j*width+i)*4,r=data[k],g=data[k+1],b=data[k+2];
   const lum=.24*r+.46*g+.30*b;
   const x=(i+.5)*1312/width,back=x>656,d=Math.abs(x-(back?983:327));
   // The scan bakes a very dark armpit into the inside of each sleeve.
   // Keep that fold in the fabric colour as the arm rotates into view.
   const under=y>228&&y<357&&d>85&&d<156?
    clamp((d-85)/24)*clamp((156-d)/32)*clamp((y-228)/42)*clamp((357-y)/35):0;
   // Mixed navy/skin texels on the inner neckline form a dark dotted
   // outline unless they follow the binding. Keep warm skin untouched.
   const binding=y<216&&d<52&&g-b<8&&r-b<53;
   const cuffShadow=y>330&&y<378&&d>100&&d<165&&b>=g&&b>=r-8;
   const blue=b>r*1.09&&b>g*1.05&&b-r>7||under>0&&lum<47||cuffShadow||binding;
   let base=shirt,edge=trim,weight=0,shade=clamp(.12+.88*lum/48,.47,1.43);
   // The fitted sleeve wraps both projections around one horizontal
   // binding. Give all four islands the same texel rows at both atlas
   // resolutions. The corresponding skin mask begins at row 375.
   if(y>317&&y<375&&d>148&&d<178){
    const t=clamp((y-317)/17);
    const tension=.87+.033*(d-163)/12-.105*bell(y-373,7);
    shade+=t*(tension-shade);
    weight=.94*stripe(y-350,6.2);
   }else if(y<593&&blue){
    // Follow the original raglan cut, including the oblique sleeve openings.
    const panel=clamp((d-58-(y-194)*.57)/11)*clamp((353-y)/34);
    const side=clamp((d-84-Math.abs(y-418)*.16)/12)*clamp((y-290)/45);
    shade*=1-.12*panel-.26*side;
    shade+=under*Math.max(0,.83-shade)*.84;
    const bias=(x>(back?983:327)?1:-1)*(back?-1:1);
    if(y>217&&y<370&&d<185)shade=shoulderCloth(shade,d,y,back,bias);
    if(y>283&&d<119){
     // Subdue the mirrored wedges in the scan. Use a wider pull from
     // the armhole and a second, shorter fold over the floating ribs.
     const rib=bell(y-365,95)*clamp((116-d)/25);
     const pull=rib*clamp((d-15)/49);
     const diagonal=y-362-1.37*(d-55)+.005*(d-55)*(d-55)+bias*7;
     shade+=rib*(.96-shade)*.61+pull*(.13*roll(diagonal,15)+.09*roll(diagonal+18+.20*d,11));
     const hem=clamp((y-405)/85)*clamp((574-y)/34)*clamp((115-d)/28);
     const seamY=y+.23*d+.002*d*d+bias*7;
     shade+=hem*(.19*(.9-shade)+.10*crease(seamY-514,6)
      +.09*crease(y-.29*d-488-bias*9,5)+.07*crease(y+.16*d-548,4));
     shade*=1-.065*stripe(d-88-(y-315)*.048,2.5)*clamp((y-320)/45);
    }
    // Keep highlights on white fabric from clipping to a flat patch.
    if(light&&shade>.86)shade=.86+.30*(shade-.86);
    if(y<258){
     // Use the outer ellipse for the front binding. The inner edge is
     // the scanned skin boundary, also on the downsampled mobile atlas.
     if(d<58){
      const rim=back?y-186+d*.034:Math.hypot(.66*d,y-184)-31;
      weight=.87*stripe(Math.max(0,rim),4.6)*clamp((58-d)/6);
      shade+=weight*(clamp(shade,.86,1.04)-shade);
     }
     // Follow the higher back neckline, then taper both stripes into
     // the fabric before the separate sleeve island starts.
     if(d>43&&d<101){
      const bend=back?13*clamp((74-d)/30)**2:0;
      const taper=clamp((101-d)/31);
      weight=Math.max(weight,.58*taper*stripe(y-203-(d-52)*.41+bend,2.8*taper));
     }
    }
    if(y>302&&y<390&&d>123){
     const cuff=y-356+(d-149)*.42;
     weight=.94*stripe(cuff,6.2);
    }
   }else if(y>550&&y<750&&d<165&&lum>90&&Math.abs(r-b)<52&&Math.abs(g-r)<24){
    base=pants;edge=shirt;shade=clamp(lum/215,.49,1.16);
    const line=y-.54*d;
    shade*=1+clamp((d-17)/33)*clamp((744-y)/25)*(.075*Math.sin(line*.125)+.046*Math.sin((y+.27*d)*.22));
    const seam=d-110-(y-563)*.154;
    weight=clamp((seam+4)/4)*.89*clamp((y-566)/6);
   }else if(y>=840&&y<1086&&blue){
    const cuff=y-(back?874:879)+(d-97)*.095;
    weight=Math.max(.94*stripe(cuff,8),.8*stripe(cuff-18,3.5));
   }else continue;
   // Keep fold shadows on both the body fabric and the lighter binding.
   for(let c=0;c<3;c++){
    const tint=base[c]*(1-weight)+edge[c]*weight;
    data[k+c]=tint*shade+(1-tint/255)*6;
   }
  }
 }
}
