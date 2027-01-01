import {blendReference} from './face-reference.mjs?v=faceuv2';
import {applyHeadWrap} from './head-wrap.mjs?v=headwrap2';
import {features} from './player-shape.mjs?v=athlete8-face35-neck36-ear37-face40-frame41-volley43-arm45-rebound49-sight51-carry52-cardhair2-boot57-hair20-form60-profile63-profile64-detail65-heads66-relax67-anatomy73-flowhuman1-identity3-shoulder1-elbow2-hands3-collar4-shirt5-arms6-drape11';
// Player 03 has two orthographic UV islands. Build the material masks from
// the pristine atlas once, before team colours make warm kits look like skin.
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const ramp=(a,b,x)=>clamp((x-a)/(b-a));
const swatches=[
 [233,188,156],[202,148,111],[130,82,54],[170,113,78],
 [97,61,43],[214,164,130],[154,100,69],[227,172,137]
];
const shades=[[32,23,22],[56,37,26],[36,30,28],[92,62,45],[29,25,25],[77,48,30],[40,31,27],[163,125,79]];
const cleats=[[41,42,51],[58,66,79],[197,195,175],[34,40,55],[175,75,50],[49,48,52],[46,112,113],[153,158,80]];
let mask;
function seed(id){
 let x=2166136261;
 for(const c of String(id).replace(/^PACK-/,""))x=Math.imul(x^c.charCodeAt(0),16777619);
 x=Math.imul(x^(x>>>16),0x7feb352d);
 return (x^(x>>>15))>>>0;
}

// Inner and outer silhouettes in Player 03 atlas pixels. The seam pairs
// use opposite projections with different baked shadows. Fit both to a
// common falloff once per atlas, before the player's complexion is applied.
const armRows=[375,390,410,435,460,480,500,520,540,560,575];
const innerArm=[130,143,156,164,179,193,210,226,241,248,249];
const outerArm=[189,198,212,224,234,240,248,255,264,270,276];
// Smooth lobes measured in arm width and atlas rows. The long radial
// muscle crosses toward the thumb as the shorter flexor belly tapers.
// The extensor peaks lower on the reverse side. Fade before reaching
// the seams or shared hand patches at either atlas size.
function bump(t){
 const b=Math.max(0,1-t*t);
 return b*b;
}
function forearmRelief(u,y,back){
 const along=(y-426)/110;
 const ridge=(back?.73:.79)-.30*along;
 const valley=ridge-(back?.32:.28);
 const belly=bump((y-(back?464:451))/64);
 const muscle=.107*bump((u-ridge)/.32)-.099*bump((u-valley)/.22)
  +.061*bump((u-valley+.25)/.28);
 const tendon=bump((y-503)/35)*(.044*bump((u-.51)/.22)-.054*bump((u-.30)/.17));
 const pit=bump((y-421)/24)*bump((u-.39)/.38);
 return belly*muscle+tendon+(back?.029:-.077)*pit;
}
function armTone(skin,k,tint,r,g,b,l,y,d,back,row){
 const t=ramp(armRows[row],armRows[row+1],y);
 const lo=innerArm[row]+t*(innerArm[row+1]-innerArm[row]);
 const hi=outerArm[row]+t*(outerArm[row+1]-outerArm[row]);
 const edge=Math.min(d-lo,hi-d);
 if(edge<-10)return false;
 const u=ramp(lo,hi,d),centre=4*u*(1-u);
 const elbow=ramp(394,421,y)*ramp(452,421,y);
 const shade=.815+.104*u+.086*centre-.04*elbow*(1-u);
 // The hand and fingers reuse two small patches of the front forearm
 // centred near (110,469) and (543,464). Carry the same half-tone over
 // the heel of the hand and the final three wrist rings in both views.
 const hand=back?0:ramp(21,8,Math.abs(y-466))*ramp(20,9,Math.abs(d-216));
 const wrist=ramp(502,543,y),joint=Math.max(hand,wrist);
 const tone=shade+joint*(.936+.024*centre-.027*(1-u)-shade);
 const mix=ramp(375,385,y)*ramp(-10,-7,edge)*ramp(586,580,y)*
  (1-ramp(5,21,edge)*(.54-.12*elbow)*(1-.95*joint));
 const gain=y>386&&y<538?1+forearmRelief(u,y,back)*ramp(6,11,edge)*ramp(.72,0,hand):1;
 skin.push(k,Math.max(tint,mix),gain*(r+mix*(205*tone-r)),gain*(g+mix*(152*tone-g)),
  gain*(b+mix*(117*tone-b)),gain*(l+mix*(160*tone-l)));
 return true;
}

export function prepareLook(ctx,source=null){
 const {width,height}=ctx.canvas;
 if(mask?.width===width&&mask.height===height)return mask;
 const image=(source||ctx.getImageData(0,0,width,height)).data;
 const skin=[],hair=[],boot=[];
 let row=0;
 for(let j=0;j<height;j++){
  const y=(j+.5)*1199/height;
  if(y>211&&y<353||y>668&&y<714||y>865&&y<1075||y>1165)continue;
  while(row+2<armRows.length&&y>=armRows[row+1])row++;
  for(let i=0;i<width;i++){
   const k=(j*width+i)*4,x=(i+.5)*1312/width,back=x>656,offset=x-(back?983:327),d=Math.abs(offset);
   const r=image[k],g=image[k+1],b=image[k+2],l=r*.25+g*.6+b*.15;
   const v=j/height;
   if(v>.455&&v<.65&&Math.abs(r-b)<52&&Math.abs(g-r)<24&&.24*r+.46*g+.30*b>90||
      v>.70&&v<.914&&b>r*1.09&&b>g*1.05&&b-r>7)continue;
   const head=y<=211&&d<58&&y>11;
   const arm=y>353&&y<668&&d>124&&Math.abs(d-155-(y-360)*.48)<49;
   const knee=y>=714&&y<865&&d>27&&d<134;
   if(head||arm||knee){
    // Keep the binding in finishKit free of the scan's uneven skin
    // edge. A common strip of shadow softens the join on both sides.
    if(arm&&d>148&&d<178&&y<390){
     if(y>=375){
      const tone=.79+.139*ramp(375,390,y)+.035*ramp(151,174,d);
      skin.push(k,1,205*tone,152*tone,117*tone,160*tone);
     }
     continue;
    }
    // The brow, eyes, lips and beard are part of the face, not the hair.
    const fringe=back?144-Math.max(0,d-25)*.74:53+Math.max(0,d-26)*2.6;
    if(head&&y<fringe+10&&d<54){
     const m=ramp(117,67,r)*ramp(50,23,r-b)*ramp(fringe,fringe-4,y);
     const shaved=ramp(fringe+10,fringe-1,y)*ramp(54,46,d)*ramp(9,15,y-d*d*.013);
     if(m>.005||shaved>.005){
      const top=clamp(1-Math.pow((offset+6)/61,2)-Math.pow((y-51)/118,2));
      hair.push(k,m,l,top,ramp(26,50,d)*ramp(35,76,y),shaved);
      if(m>.97)continue;
     }
    }
    // Enforce a warm hue on the original image only. This rejects white
    // shorts, navy sleeves/socks, key colour bleed and dark facial details.
    const tint=ramp(knee?35:12,knee?61:43,r-b)*ramp(knee?19:4,knee?32:20,r-g)*(head&&d<27&&y>114&&y<140?1:ramp(0,11,g-b));
    // Small atlases can mix magenta into the edge even after dilation.
    // Include those reddish samples, leaving blue fabric and trim intact.
    if(arm&&y>375&&y<586&&(tint>.005||r>g+24&&r>b+7)&&armTone(skin,k,tint,r,g,b,l,y,d,back,row))continue;
    if(tint>.005)skin.push(k,tint,r,g,b,l);
   }else if(y>=1075&&y<1165&&d>80&&d<169){
    const m=ramp(17,6,b-r)*ramp(20,7,r-g)*ramp(14,35,l)*ramp(1165,1156,y);
    if(m>.005)boot.push(k,m,l);
   }
  }
 }
 return mask={width,height,skin:new Float32Array(skin),hair:new Float32Array(hair),boot:new Float32Array(boot)};
}

const rgb=c=>c?.length===3&&c.every(v=>Number.isFinite(v)&&v>=0&&v<=255);
const cutIndex=(look,h)=>Number.isInteger(look.cut)&&look.cut>=0&&look.cut<20?look.cut:(h>>>24)%7;
const lineCut=cut=>cut<7?cut:cut===17?4:1;
// In atlas units, keep the same soft hair boundary on the regular and
// close texture. Fine irregularity is stable per player, not per frame.
export function hairlineAt(x,cut,h){
 const d=Math.abs(x),style=lineCut(cut),part=style===2?1:style===3?-1:0;
 return [48,52,55,55,59,48,51][style]+d*.13+.005*d*d+part*x*.21+
  1.15*Math.sin(.91*x+h%11)+(style===4?1.3*Math.sin(.33*x):0);
}
// Recover the native hair/forehead texels from the original crop instead
// of magnifying the 512px jersey atlas. Do not paint beyond the source
// silhouette (including its magenta chroma key), over brows, or onto ears.
const hairLines=new Float64Array(81);
function refineHair(dst,raw,look,h,tone,locks){
 const cut=cutIndex(look,h),shaved=look.bald===true;
 // The hairline depends on the player and x, never on the scanline y.
 for(let x=-40;x<=40;x++)hairLines[x+40]=hairlineAt(x,cut,h);
 for(let y=15;y<72;y++)for(let x=-40;x<=40;x++){
  const k=((y-8)*88+x+44)*4,r=raw[k],g=raw[k+1],b=raw[k+2],d=Math.abs(x);
  if(r>g+75&&b>g+75)continue;
  const edge=ramp(41,34,d)*ramp(15,23,y)*ramp(72,66,y);
  if(!edge)continue;
  const line=hairLines[x+40];
  const grain=((Math.imul(k^h,0x45d9f3b)>>>24)/255-.5);
  // Actual dark source strands softly merge with the fitted hairline.
  const l=.25*r+.60*g+.15*b,originalHair=ramp(125,65,r)*ramp(54,23,r-b);
  const coverage=shaved?0:Math.max(.90*originalHair,ramp(line+3,line-4,y+grain*2.3)*ramp(38,29,d));
  const fresh=ramp(38,98,l),strand=clamp(.78+.38*fresh+.06*grain,.70,1.22);
  const scalp=clamp(.87+.10*ramp(20,65,y)+.04*ramp(40,0,d),.87,1.06);
  for(let c=0;c<3;c++){
   const skin=(shaved&&originalHair>.2?tone[c]*scalp:raw[k+c]*tone[c]/(c===0?205:c===1?152:117));
   // A subdued highlight follows native strands without creating a wet cap.
   const hair=locks[c]*strand+fresh*6;
   const target=skin*(1-coverage)+hair*coverage;
   dst[k+c]+=edge*.72*(target-dst[k+c]);
  }
 }
}
// Match the card's estimated jaw shading when the original atlas is
// confident. Unknown/angled artwork retains a subtle deterministic fallback.
export function beardFor(look,h){
 const fallback=[0,0,.18,.32,.47,.11,0,.24][h>>>17&7];
 const identity=look?.identity;
 if(!identity)return fallback;
 const amount=clamp(identity.beard||0),confidence=clamp(identity.confidence||0);
 return clamp(fallback*(1-confidence)+amount*.72*confidence,0,.68);
}
// Retain the original front island before the shared mobile atlas is reduced.
export function faceSource(im){
 const c=document.createElement('canvas');c.width=88;c.height=156;
 const ctx=c.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(im,283*im.width/1312,8*im.height/1199,88*im.width/1312,156*im.height/1199,0,0,88,156);
 return ctx.getImageData(0,0,88,156).data;
}
// Eight steps bound texture uploads independently of frame rate.
// Ease into a smile at the start of the celebration, then relax the
// mouth. The initial injury wince settles as treatment begins.
export function expressionLevel(ms,duration,injury=false,reduced=false){
 if(reduced)return injury?-.5:.625;
 const amount=injury?ramp(170,680,ms)*(1-.54*ramp(1120,2800,ms)):
  ramp(450,Math.min(1350,.62*(duration||3550)),ms)*(1-.62*ramp(.64,.98,ms/(duration||3550)));
 return (injury?-1:1)*Math.round(amount*8)/8;
}
// Stagger reactions by arrival order and shirt number. Teammates
// settle into their smiles as they reach the scorer, with fewer uploads.
export function celebrationSmile(ms,duration=3550,slot=0,number=0,reduced=false,id=null){
 if(reduced)return slot?.5:.625;
 const n=(Number(number)||0)%5,person=id==null?0:((seed(id)>>>12&255)/255-.5);
 const delay=slot?170+slot*110+n*39+person*100:person*90;
 // Preserve a readable transition even for short accelerated replays.
 const start=Math.min(450+delay,.43*duration);
 const attack=ramp(start,Math.min(1480+delay,.69*duration),ms);
 const ease=ramp(.68,.99,ms/duration);
 const peak=slot?clamp(.76+n*.055+person*.12,.70,1):clamp(1+person*.17,.91,1);
 const steps=slot?5:8;
 return Math.round(steps*attack*peak*(1-.44*ease))/steps;
}
// UV masks are independent of identity, colour and expression. Compute
// them once during loading and reuse doubles (no precision/quality loss).
const FACE_STRIDE=22;
let faceMasks;
export function prepareFaceMath(){
 if(faceMasks)return faceMasks;
 const masks=new Float64Array(114*69*FACE_STRIDE);
 let j=0;
 for(let y=40;y<154;y++)for(let x=-34;x<=34;x++){
  const d=Math.abs(x);
  masks[j++]=ramp(34,24,d)*ramp(154,143,y)*ramp(40,55,y);
  masks[j++]=ramp(68,78,y)*ramp(104,93,y)*ramp(3,10,d)*ramp(30,23,d);
  masks[j++]=ramp(114,124,y)*ramp(146,136,y)*ramp(23,15,d);
  masks[j++]=ramp(88,101,y)*ramp(126,115,y)*ramp(19,9,d);
  masks[j++]=ramp(89,76,y);
  masks[j++]=ramp(24,8,d);
  masks[j++]=ramp(76,84,y);
  masks[j++]=ramp(3,18,d);
  masks[j++]=ramp(130-1.15*d,152-1.15*d,y)*ramp(34,27,d);
  masks[j++]=ramp(112,119,y)*ramp(127,121,y)*ramp(19,12,d)*ramp(0,4,d);
  masks[j++]=ramp(16,6,d);
  masks[j++]=ramp(13,5,d);
  masks[j++]=ramp(88,104,y)*ramp(130,111,y)*ramp(6,19,d)*ramp(35,25,d);
  masks[j++]=ramp(2.8,.3,Math.abs(y-93-.11*(d-18)));
  masks[j++]=ramp(77,80,y)*ramp(87,83,y)*ramp(9,16,d)*ramp(28,22,d);
  masks[j++]=ramp(111,119,y)*ramp(134,127,y)*ramp(2.8,.45,Math.abs(d-(10+(y-111)*.27)));
  masks[j++]=ramp(14,7,d);
  masks[j++]=ramp(54,68,y);
  masks[j++]=ramp(125,144,y)*ramp(15,31,d);
  masks[j++]=ramp(57,68,y)*ramp(85,76,y)*ramp(30,7,d);
  masks[j++]=ramp(84,98,y)*ramp(119,109,y)*ramp(8,1,d);
  masks[j++]=Math.sign(x);
 }
 return faceMasks=masks;
}

export function faceDetail(ctx,raw,look,mood,left=283,prepared=null){
 if(!raw)return;
 const patch=prepared||ctx.getImageData(left,8,88,156),dst=patch.data;
 const h=seed(look.id),tone=rgb(look.skin)?look.skin:swatches[h&7];
 const locks=rgb(look.hair)?look.hair:shades[(h>>>8)&7];
 const f=features(h,look.identity);
 const beard=beardFor(look,h);
 const level=mood==='goal'?1:mood==='pain'?-1:Number(mood)||0;
 const smile=clamp(level),pain=clamp(-level),expression=smile+pain;
 const bias=((h>>>7&7)-3.5)/3.5;
 const joy=smile*(.88+.12*bias);
 const asym=((h>>>14&15)-7.5)/7.5;
 const part=ramp(.44,.96,smile)*(.62+.25*bias);
 const iris=[[75,48,32],[48,39,31],[67,56,37],[62,79,76]][h>>>21&3];
 const masks=prepareFaceMath(),factors=[tone[0]/205,tone[1]/152,tone[2]/117];
 let m=0;
 for(let y=40;y<154;y++)for(let x=-34;x<=34;x++,m+=FACE_STRIDE){
  const k=((y-8)*88+x+44)*4,d=Math.abs(x);
  const grain=((Math.imul(k^h,0x45d9f3b)>>>24)/255-.5);
  const edge=masks[m],eye=masks[m+1],lip=masks[m+2],nose=masks[m+3],sign=masks[m+21];
  const u=44+x-eye*sign*(1.75*f.eyeGap+.14*f.eyeSize*(d-18))
   -nose*x*.16*f.noseWidth+lip*x*((-.092-.092*joy+.024*pain)-.065*f.lipWidth);
  const tilt=f.eyeAngle*.12;
  const brow=(-.45-3.25*pain+1.22*joy)*masks[m+4]*masks[m+5];
  const v=y-8+eye*(tilt*(d-16)+brow+1.95*f.eyeY-.13*f.eyeSize*(y-87)+
   (.02+.54*pain+(.30+.08*asym*sign)*joy)*(y-87)*masks[m+6])
   +lip*(masks[m+7]*(.8+joy*(4.75+(1.10*asym+.25*bias)*sign)-3.1*pain)+1.65*f.lipY+(.25-.105*f.lipHeight-.18*part)*(y-130))+nose*2.6*f.noseY;
  const a=u%1,b=v%1,q=(Math.floor(v)*88+Math.floor(u))*4;
  const radius=Math.hypot(Math.abs(u-44)-19,v+8-87);
  const jaw=masks[m+8],moustache=masks[m+9];
  const fuzz=beard*Math.max(jaw,moustache*.83)*(.88+.74*grain)*(1-.87*lip);
  // Keep the lower lip intact. A narrow highlight follows the curvature
  // of the lip opening and fades before reaching either corner.
  const line=v+8-129.5;
  const opening=part*masks[m+10]*ramp(2.8,.95,Math.abs(line));
  const enamel=ramp(1.35,.5,Math.abs(line+.62))*masks[m+11];
  const hairline=ramp(67,52,y+grain*4-d*.15)*(look.bald?0:.55);
  const cheek=masks[m+12],lid=masks[m+13]*eye,browArch=masks[m+14],fold=masks[m+15];
  const mouthGap=ramp(1.9,.55,Math.abs(v+8-129))*masks[m+16];
  const mix=edge*clamp(.69+.25*eye+(.20+.10*expression)*lip,0,.96)*masks[m+17];
  const skinPixel=ramp(65,145,raw[q])*ramp(6,34,raw[q]-raw[q+2]);
  const plain=(1-.84*eye)*(1-.68*lip)*(1-.58*nose)*edge*skinPixel;
  const jawShade=masks[m+18];
  const bounce=(.075+.075*cheek+.055*jawShade)*plain;
  const forehead=masks[m+19],bridge=masks[m+20];
  const detail=.32*eye+.18*nose+smile*(.24*eye+.14*lip);
  const colour=ramp(4.1,2.9,radius)*ramp(1,2.3,radius);
  const catchlight=ramp(1.05,.25,Math.hypot(Math.abs(u-43)-19,v+8-86))*30;
  const expressionShade=1+cheek*(.042+.049*smile)-lid*(.044+.07*pain+.025*smile)-browArch*(.020+.018*f.browWeight)-fold*(.018+.023*smile);
  const mouthShade=1-(.19*smile+.33*pain)*mouthGap;
  for(let c=0;c<3;c++){
   const i=q+c;
   const src=(1-b)*((1-a)*raw[i]+a*raw[i+4])+b*((1-a)*raw[i+352]+a*raw[i+356]);
   // Apply bounded local contrast to brows and lips only. Sample
   // the original patch so repeated smiles cannot accumulate sharpening.
   const contrast=detail?Math.max(-16,Math.min(16,detail*(src-(raw[i-4]+raw[i+4]+raw[i-352]+raw[i+352])*.25))):0;
   const factor=factors[c];
   let value=(src+contrast)*(1+(factor-1)*ramp(30,104,src));
   value+=colour*.43*(iris[c]-value);
   value+=catchlight;
   // Narrow the lid in a wince. Raise the outer lip and relax the
   // centre on scoring, leaving the neutral skin and hair unchanged.


   // Lift the cheek and lower lid together in a smile. Keep a warm
   // half-tone under the eye rather than a dark band across the temple.
   value*=mouthShade;
   let out=dst[k+c]+mix*(value-dst[k+c])+grain*edge*4;
   out*=expressionShade;
   // A soft face-only bounce light lifts baked temple/jaw shadows
   // relative to the player's own skin tone, not a fixed pale colour.
   // Preserve the dark lids/nostrils/lip seam and the card's complexion.
   out+=bounce*Math.max(0,tone[c]*.94-out);
   out+=plain*(forehead*.025+bridge*.035+cheek*.021)*tone[c];
   // Low-amplitude warm/cool variation keeps skin from looking like flat
   // paint. The deterministic grain remains below the original texture detail.
   out+=cheek*(c===0?3.0:c===1?.4:-1.4)*skinPixel+plain*grain*2.4;
   if(opening){
    const dark=tone[c]*.20;
    const white=(c===2?154:176)*(.82+.18*tone[0]/205);
    out+=opening*(dark+enamel*(white-dark)-out);
   }
   out+=fuzz*(locks[c]*.65-out);
   out+=hairline*edge*ramp(110,52,src)*(locks[c]*(1+.24*grain)-out);
   dst[k+c]=out;
  }
 }
 refineHair(dst,raw,look,h,tone,locks);
 ctx.putImageData(patch,left,8);
}
export function paintExpression(ctx,raw,look,mood,left,base,patch,cache){
 const pixels=cache.get(mood);
 if(pixels){
  patch.data.set(pixels);
  ctx.putImageData(patch,left,8);
  return true;
 }
 patch.data.set(base.data);
 faceDetail(ctx,raw,look,mood,left,patch);
 if(look.uvFace){blendReference(patch.data,look.uvFace,mood);ctx.putImageData(patch,left,8);}
 // Four close-up slots, up to ten 88x156 RGBA patches each (~2.1 MB).
 if(cache.size>=10)cache.delete(cache.keys().next().value);
 cache.set(mood,patch.data.slice());
 return false;
}
export function applyLook(ctx,look={},source=null,regions=null){
 const {width,height,skin,hair,boot}=regions||prepareLook(ctx);
 const image=source||ctx.getImageData(0,0,width,height),pixels=image.data;
 const h=seed(look.id),face=rgb(look.skin)?look.skin:swatches[h&7];
 const locks=rgb(look.hair)?look.hair:shades[(h>>>8)&7],shoe=cleats[(h>>>16)&7];
 const shaved=look.bald===true,fade=look.cut==null?(h>>>25&3)*.13:[.48,.28,.18,.18,.08,.12,.22][lineCut(cutIndex(look,h))];
 const f=features(h,look.identity);
 const red=face[0]/205,green=face[1]/152,blue=face[2]/117,beard=beardFor(look,h);
 // Preserve local contrast and undertone. Specular highlights stay neutral
 // even for dark complexions. The number and all kit pixels are untouched.
 for(let i=0;i<skin.length;i+=6){
  const k=skin[i],m=skin[i+1],shine=ramp(182,234,skin[i+5])*19;
  pixels[k]+=(skin[i+2]*red+shine-pixels[k])*m;
  pixels[k+1]+=(skin[i+3]*green+shine-pixels[k+1])*m;
  pixels[k+2]+=(skin[i+4]*blue+shine-pixels[k+2])*m;
 }
 for(let i=0;i<hair.length;i+=6){
  const k=hair[i],m=shaved?Math.max(hair[i+5],hair[i+1]):hair[i+1],l=hair[i+2],crown=hair[i+3],blend=shaved?1:fade*hair[i+4];
  const gloss=ramp(39,86,l)*17,shade=clamp(.46+l*.015,.5,1.35);
  const scalp=.67+.34*crown+.04*ramp(12,75,l);
  for(let j=0;j<3;j++){
   const value=(locks[j]*shade+gloss)*(1-blend)+face[j]*scalp*blend;
   pixels[k+j]+=(value-pixels[k+j])*m;
  }
 }
 for(let i=0;i<boot.length;i+=3){
  const k=boot[i],m=boot[i+1],l=boot[i+2],shade=clamp(l/61,.32,1.32),gloss=Math.max(0,l-61)*.78;
  const x=((k/4)%width+.5)*1312/width,y=(Math.floor(k/4/width)+.5)*1199/height;
  const local=Math.abs(x-(x>656?983:327))-103;
  const instep=x<656?ramp(1097,1106,y)*ramp(1136,1126,y):0;
  const lace=instep*ramp(15,10,Math.abs(local))*Math.max(0,Math.cos((y+.44*Math.abs(local))*.74))*.64;
  const welt=ramp(3.6,.9,Math.abs(y-1148+.1*Math.abs(local)));
  const stitch=ramp(2.9,.4,Math.abs(Math.abs(local)-16+(y-1115)*.09))*instep;
  const heel=x>656?ramp(1092,1112,y)*ramp(1144,1134,y):0;
  const sole=ramp(1146,1153,y);
  for(let j=0;j<3;j++)pixels[k+j]+=((shoe[j]*shade+gloss)*(1-.48*sole-.21*heel-lace)+lace*218+welt*47+stitch*27-pixels[k+j])*m;
 }
 // The two projected islands stretch a few edge texels across the ears
 // and neck. Blend only those margins, after recolouring, in atlas units.
 const sx=width/1312,sy=height/1199;
 for(const center of [327,983]){
  const back=center===983;
  for(let j=Math.floor(67*sy);j<200*sy;j++){
   const y=(j+.5)/sy;
   for(let i=Math.floor((center-52)*sx);i<(center+52)*sx;i++){
    const x=(i+.5)/sx-center,d=Math.abs(x),k=(j*width+i)*4;
    const ear=ramp(32,44,d)*ramp(72,91,y)*ramp(133,109,y);
    const edge=ramp(23,32,d)*ramp(103,125,y)*ramp(182,172,y);
    const nape=back?ramp(105,119,y)*ramp(161,150,y):0;
    const collar=!back?ramp(166,179,y)*ramp(199,184,y)*ramp(39,30,d):0;
    // The front and back meet below each ear. Their projections have
    // different lengths, so blend both into the same skin tone over the
    // final neck rows. Keep the shoulder binding outside this mask.
    const neck=ramp(35,30,d)*ramp(159,165,y)*ramp(back?177:198,back?171:187,y);
    const m=Math.max(ear*.68,edge,nape,collar*.48);
    if(!m&&!neck)continue;
    // Both UV islands cross the temple near d=44. Match the colour
    // and slope there, with a softer falloff above the ear and nape.
    const rim=ramp(29,44,d),grain=Math.sin(.73*d+.41*y+h%13);
    const hairEdge=back?132-38*ramp(18,44,d):68+26*rim;
    const sideburn=back?0:ramp(31,36,d)*ramp(42,38,d)*ramp(108,87,y);
    const hairMix=shaved?0:Math.max(sideburn*.84,ramp(14,-13,y-hairEdge-1.35*grain));
    const shade=.79+.12*ramp(133,172,y)+.04*ramp(42,29,d)-.046*collar;
    for(let c=0;c<3;c++){
     const strand=locks[c]*(.87+.06*grain);
     pixels[k+c]+=Math.max(m,ear)*(face[c]*shade*(1-hairMix)+strand*hairMix-pixels[k+c]);
     if(neck)pixels[k+c]+=neck*(face[c]*(.93-.022*ramp(13,29,d))-pixels[k+c]);
    }
   }
  }
 }
 // Work on a small immutable crop so the two sides of the face sample
 // the same source. Coordinates refer to the original front UV island.
 const cut=lineCut(cutIndex(look,h)),part=cut===2?1:cut===3?-1:0;
 const left=Math.floor(278*sx),top=Math.floor(11*sy),right=Math.ceil(376*sx);
 const stride=(right-left)*4,patch=new Uint8ClampedArray(stride*(Math.ceil(164*sy)-top));
 for(let j=top;j<Math.ceil(164*sy);j++){
  const k=(j*width+left)*4;
  patch.set(pixels.subarray(k,k+stride),(j-top)*stride);
 }
 for(let j=top;j<Math.floor(154*sy);j++)for(let i=left;i<right;i++){
  const x=(i+.5)/sx-327,d=Math.abs(x),y=(j+.5)/sy,k=(j*width+i)*4;
  if(d>33)continue;
  if(!shaved&&y<72){
   const line=hairlineAt(x,cut,h)+f.eyeY*1.6;
   const m=ramp(line+7,line-6,y)*ramp(35,27,d)*ramp(14,25,y);
   const highlight=part ? .21*ramp(9,1,Math.abs(x-part*16)):0;
   for(let c=0;c<3;c++){
    const strand=locks[c]*(1-highlight+.09*Math.sin(.55*x+part*y*.19));
    if(y>44)pixels[k+c]+=m*ramp(44,51,y)*ramp(46,112,patch[(j-top)*stride+(i-left)*4])*(strand-pixels[k+c]);
    else pixels[k+c]*=1-highlight*m;
   }
  }
  if(y<69||d>30)continue;
  const eye=ramp(69,81,y)*ramp(105,94,y)*ramp(3,11,d)*ramp(30,24,d);
  const nose=ramp(89,103,y)*ramp(127,115,y)*ramp(14,7,d);
  const lip=ramp(118,129,y)*ramp(149,138,y)*ramp(22,15,d);
  if(!(eye+nose+lip))continue;
  const dx=-eye*Math.sign(x)*(1.75*f.eyeGap+.14*f.eyeSize*(d-18))
   -nose*x*.16*f.noseWidth+lip*x*(-.11-.07*f.lipWidth);
  // Mirror the canthal tilt around the nose and preserve the iris centre.
  const slant=f.eyeAngle*.12;
  const dy=eye*(1.95*f.eyeY+slant*(d-16)-.13*f.eyeSize*(y-87))
   +lip*(1.65*f.lipY+(.25-.105*f.lipHeight-.18*part)*(y-130))+nose*2.6*f.noseY;
  const u=i-left+dx*sx,v=j-top+dy*sy,a=u%1,b=v%1;
  const q=Math.floor(v)*stride+Math.floor(u)*4;
  for(let c=0;c<3;c++){
   const n=q+c;
   const value=(1-b)*((1-a)*patch[n]+a*patch[n+4])+b*((1-a)*patch[n+stride]+a*patch[n+stride+4]);
   const mean=(patch[n-4]+patch[n+4]+patch[n-stride]+patch[n+stride])*.25;
   const jaw=ramp(130-1.15*d,152-1.15*d,y)*ramp(30,23,d);
   const moustache=ramp(112,119,y)*ramp(127,121,y)*ramp(16,11,d)*ramp(0,4,d);
   const beardMix=beard*Math.max(jaw,moustache*.8)*(1-.85*lip)*.75;
   const tone=value+(value-mean)*(.23*eye+.11*nose-.06*lip);
   pixels[k+c]=tone+beardMix*(locks[c]*.72-tone);
  }
 }
 if(look.headWrap)applyHeadWrap(pixels,width,height,look.headWrap);
 ctx.putImageData(image,0,0);
}
