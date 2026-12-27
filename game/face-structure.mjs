// Fine facial planes in Player 03's front atlas coordinate system (1312 x 1199).
// Model-space displacements are metres, not pixels. The relief follows the
// same feature offsets as the portrait texture; no separate floating eyes,
// extra draw calls, new textures, rig changes, or body deformation.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const gauss=(x,y,cx,cy,sx,sy)=>Math.exp(-(((x-cx)/sx)**2+((y-cy)/sy)**2));
const trait=(s,key)=>clamp(Number(s?.[key])||0,-1,1);
export function faceRelief(u,row,shape={}){
 const d=Math.abs(u);
 // Only the front skin island. Fade before the hairline, ears and neck.
 const mask=smooth(57,70,row)*(1-smooth(148,158,row))*(1-smooth(27,39,d));
 if(mask<=0)return 0;
 const eyeX=19+1.75*trait(shape,'eyeGap'),eyeY=87-1.95*trait(shape,'eyeY');
 const eyeWidth=8.6+.95*trait(shape,'eyeSize');
 const orbit=gauss(d,row,eyeX,eyeY,eyeWidth+2,7.8);
 const slant=trait(shape,"eyeAngle")*(d-eyeX)*.075;
 const lid=gauss(d,row,eyeX,eyeY-2.8+slant,eyeWidth,2.1);
 const lowerLid=gauss(d,row,eyeX,eyeY+5.1+slant,eyeWidth,2.6);
 const brow=gauss(d,row,eyeX,eyeY-9,eyeWidth+1.9,3.4);
 const outerCheek=gauss(d,row,23,eyeY+15,10,10);
 const noseY=108-2.6*trait(shape,'noseY'),noseWidth=5.9+.8*trait(shape,'noseWidth');
 const bridge=gauss(d,row,0,noseY-17,4.8,12);
 const tip=gauss(d,row,0,noseY,noseWidth,6.2);
 const wings=gauss(d,row,6.0+.7*trait(shape,'noseWidth'),noseY+3.5,3.7,3.8);
 const nostril=gauss(d,row,5.3,noseY+6,2.9,1.9);
 const mouthY=129.5-1.65*trait(shape,'lipY'),mouthWidth=12.2+.85*trait(shape,'lipWidth');
 const cupid=gauss(d,row,3.8,mouthY-2.5,5.7,2.3);
 const lipLower=gauss(d,row,0,mouthY+3.4,mouthWidth*.8,2.7);
 const seam=gauss(d,row,0,mouthY,mouthWidth,1.35);
 const corners=gauss(d,row,13.2+.8*trait(shape,'lipWidth'),mouthY+.4,3.6,3.4);
 const philtrum=gauss(d,row,0,noseY+12,2.3,5.5);
 const lipChin=gauss(d,row,0,mouthY+8,10,2.8);
 const chin=gauss(d,row,0,mouthY+15,14,7.4);
 // Eyes are recessed in the orbit with rounded lids. Soften the overly
 // pointed nose tip into the wings; keep the mouth's two lips distinct and
 // the chin supported, rather than adding a single hard front-facing bulge.
 const height= -.0030*orbit+.00155*lid+.0012*lowerLid+(.00135+.00045*trait(shape,"browWeight"))*brow+(.0019+.00055*trait(shape,"cheekWidth"))*outerCheek
   +.0008*bridge-.0022*tip+.0029*wings-.00125*nostril-.00105*philtrum
   +(.00175+.0003*trait(shape,'lipHeight'))*cupid
   +(.00205+.0003*trait(shape,'lipHeight'))*lipLower
   -.0012*seam-.00125*corners-.0011*lipChin+.0026*chin;
 return mask*clamp(height,-.0045,.0045);
}
