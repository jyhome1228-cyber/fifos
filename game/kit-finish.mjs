// Player 03 uses front and back orthographic UV islands on a 1312 × 1199 atlas.
// Work from its original colours so that team reds, yellows and whites cannot
// be mistaken for skin or shorts. Bake once per kit, outside the drawing loop.
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const value=([r,g,b])=>.30*r+.59*g+.11*b;
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const stripe=(dist,half)=>clamp((half+1.4-Math.abs(dist))/2.8);
const crease=(p,w)=>stripe(p-w*.55,w*.6)-stripe(p+w*.55,w*.72);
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
   if(y<593&&blue){
    // Follow the original raglan cut, including the oblique sleeve openings.
    const panel=clamp((d-58-(y-194)*.57)/11)*clamp((353-y)/34);
    const side=clamp((d-84-Math.abs(y-418)*.16)/12)*clamp((y-290)/45);
    shade*=1-.12*panel-.26*side;
    shade+=under*Math.max(0,.83-shade)*.84;
    // Preserve highlights over the rib cage and diagonal tension at the hem.
    const fold=clamp((y-405)/85)*clamp((574-y)/34)*clamp((115-d)/28);
    // Alternating light and occlusion along curving tension lines,
    // kept out of the flat upper-back number panel.
    const bias=(x>(back?983:327)?1:-1)*(back?-1:1);
    const seamY=y+.23*d+.002*d*d+bias*7;
    const pull=clamp((y-268)/48)*clamp((468-y)/75)*clamp((d-42)/38)*clamp((118-d)/24);

    shade*=1+fold*(.11*crease(seamY-514,6)+.105*crease(y-.29*d-488-bias*9,5)
     +.085*crease(y+.16*d-548,4)+.034*Math.cos(y*.19+d*.09))
     +pull*(.095*crease(y+.88*d-456,7)+.067*crease(y+.61*d-458,6));
    shade*=1-.065*stripe(d-88-(y-315)*.048,2.5)*clamp((y-320)/45);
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
