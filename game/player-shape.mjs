// Player 03 is modelled in metres. Sculpt in bind space, before animation,
// so every camera, pose and index LOD uses the same body and joint lengths.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const fade=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const band=(a,b,c,d,y)=>fade(a,b,y)*(1-fade(c,d,y));
// Width at temple, cheek, jaw and chin, followed by lower face length.
// Keep the scalp and neck attachments common to all twelve silhouettes.
const outlines=[
 [0,0,-.03,0,.002], [.025,.052,.064,.055,-.005],
 [.016,.012,.115,.085,-.001], [-.016,-.046,-.032,.012,.009],
 [.006,.069,-.07,-.045,.003], [.055,.008,-.083,-.051,.001],
 [-.041,-.014,.089,.069,.002], [.022,.028,.059,.022,.007],
 [-.026,.024,.009,-.030,.004], [.036,.036,.041,.002,-.003],
 [.006,-.020,.046,.037,.004], [-.012,.048,-.028,.024,.001]
];
export function features(h,identity=null){
 const hash=Math.imul(h^(h>>>7),0x85ebca6b)>>>0;
 const t=k=>((hash>>>k&15)-7.5)/7.5;
 const blend=identity?.confidence??0;
 const fromCard=(key,value)=>clamp(value*(1-blend)+clamp(Number(identity?.[key])||0,-1,1)*blend,-1,1);
 const jaw=fromCard('mandible',t(6)),cheek=fromCard('cheekWidth',t(14)),length=fromCard('faceLength',t(22));
 const nativeOutline=((hash>>>8)&3)===0?8+((hash>>>18)&3):hash%8;
 // Do not invent biometric landmarks from a small, angled card. Use
 // the observed silhouette to choose a family, then retain individual variation.
 const outline=blend>.5?(jaw>.28?(cheek>.12?1:2):jaw<-.28?(cheek>.15?4:5):length>.25?3:cheek>.3?9:nativeOutline):nativeOutline;
 return {outline,eyeGap:t(3),eyeSize:t(7),eyeY:t(11),noseWidth:t(15),
  noseY:t(19),lipWidth:t(23),lipY:t(27),lipHeight:((h>>>2&15)-7.5)/7.5,eyeAngle:t(24),browWeight:t(10),cheekWidth:cheek,mandible:jaw,faceLength:length,temple:fromCard("temple",t(18))};
}
export function buildFor(p,identity=null){
 const height=Number.isFinite(p.heightCm)?clamp(p.heightCm,150,215):179;
 const mass=Number.isFinite(p.weightKg)?clamp(p.weightKg,45,125):23*(height/100)**2;
 const bmi=mass/(height/100)**2;
 let h=2166136261;for(const c of String(p.id).replace(/^PACK-/,""))h=Math.imul(h^c.charCodeAt(0),16777619);
 h=Math.imul(h^(h>>>16),0x7feb352d);h=(h^(h>>>15))>>>0;
 const width=clamp(1+(bmi-23)*.018,.91,1.11);
 // Keep face proportions independent of haircut and body build.
 const mix=Math.imul(h^(h>>>13),0x9e3779b1)>>>0;
 const trait=shift=>((mix>>>shift&63)-31.5)/31.5;
 return {...features(h,identity),tip:trait(18),scale:height/179,width,face:.95+(h>>>8&255)*.0004,jaw:.948+(h>>>16&255)*.00049,
  bridge:((h>>>4&15)-7.5)/7.5,brow:((h>>>12&15)-7.5)/7.5,chinLength:((h>>>20&15)-7.5)/7.5,cut:(h>>>24)%7,tilt:((h&255)-127)*.000055};
}
// Shared radii in mm, from the biceps down to the heel of the hand.
// The two arms have different scan widths. Fit symmetric rings so a
// change in camera angle cannot reveal an offset on just one side.
const armRadii=[[45.8,42.15],[42.2,39.45],[37.9,35.9],[38.2,36.6],[39,37],
 [36.6,34],[33,30],[29.5,26],[27,23],[24.7,19.5]];
// Seven rings in the scanned sleeve, from the deltoid to the cuff.
// Millimetres: centre, height, lateral and depth radii, tilt (rad),
// build shift, outer cap and anterior wrap. The cuff is normal to the arm, so
// the inner and outer edges meet the skin at the same distance.
const sleeveRows=[
 [145,  1443,50,  50,  .255,60, 0,    0],
 [166,  1424,59,  60,  .297,69, 2.4,  1.6],
 [185,  1391,62,  64,  .339,60, 4.6,  2.9],
 [202,  1351,60,  60,  .372,36, 2.1,  2],
 [218,  1312,55,  54,  .398,13,-.9,  -.4],
 [232,  1281,52.4,50,  .41,  3,-.45,  0],
 [239.5,1265,50,  47.4,.41,  0, 0,    0]
];
// UV cuts duplicate the first point of each 13-vertex half circle.
// Bake a single table for both sides and reuse it for every build.
const circle=Array.from({length:26},(_,j)=>{
 const a=(j===0?0:j<=13?j-1:j-2)*Math.PI/12;
 return [Math.cos(a),-Math.sin(a)];
});
// The shoulder rounds outward over the deltoid and draws back in
// just above the biceps. Keep both the inner edge and the folded hem
// independent of this contour. Positive v faces the chest's front.
const sleeveForm=[-1,1].map(side=>sleeveRows.flatMap(([x,y,r,d,tilt,shift,lift,turn])=>
 circle.map(([u,v])=>{
  const outer=Math.max(0,side*u);
  const cap=lift*outer*outer;
  const wrap=turn*outer*v;
  const dx=u*(r+cap+wrap);
  return [x,y,shift,dx*Math.cos(tilt),dx*Math.sin(tilt),v*(d+.65*cap)];
 })));
export function sculpt(base,positions,shape,look){
 const {width,face,jaw,tilt}=shape,cut=look?.cut>=7?1:look?.cut??shape.cut;
 const [temples,cheeks,angle,chinPad,extension]=outlines[shape.outline??0];
 const bulk=width-1,volume=look?.bald?-.006:[-.005,.005,.018,.024,.013,.021,.009][cut];
 for(let i=0;i<base.count;i++){
  const x=base.getX(i),y=base.getY(i),z=base.getZ(i),ax=Math.abs(x),side=Math.sign(x);
  let u=x,v=y,w=z;
  // Three upper shirt rows are above the old height cut for the
  // face. Keep the throat taper and facial proportions off the kit.
  const shirt=base.count===6035&&i>=846&&i<1728;
  if(y>1.50&&!shirt){
   // Keep the width of the jaw independent from its depth in profile.
   const head=fade(1.53,1.632,y),chin=band(1.553,1.60,1.617,1.655,y);
   const front=fade(.002,.051,z),centre=1-fade(.004,.029,ax);
   const nose=band(1.641,1.656,1.665,1.694,y)*centre;
   // Keep the cheek planes separate from the eye sockets in profile.
   const cheek=band(1.62,1.65,1.666,1.69,y)*band(.012,.033,.053,.078,ax);
   const socket=band(1.66,1.675,1.683,1.696,y)*band(.008,.023,.04,.06,ax);
   const throat=band(1.50,1.53,1.555,1.596,y);
   const crown=fade(1.70,1.79,y);
   const noseZone=band(1.629,1.649,1.669,1.694,y)*(1-fade(.012,.035,ax))*front;
   // Cropped, crew, left/right part, textured, swept back and flat top.
   const sweep=cut===2?1:cut===3?-1:0;
   let raised=volume*crown;
   if(!look?.bald&&crown>0){
    const fringe=fade(-.025,.05,z),part=1-fade(0,.017,Math.abs(x-sweep*.029));
    if(sweep)raised+=crown*(.008*fringe-.006*part-.10*x*sweep);
    if(cut===4)raised+=crown*(.0032*Math.sin(119*x+72*z)+.0026*Math.cos(134*z));
    if(cut===5)raised+=.015*fringe*band(1.70,1.747,1.77,1.80,y);
    if(cut===6)raised+=crown*Math.min(.016,ax*.27);
   }
   u=x*(1+(.937*face-1)*head+(jaw-1)*chin+.048*chin+raised*2)+tilt*crown*.4;
   v=y-.006*head+raised-.103*z*head;
   w=z*(1+.043*head)+.015*head+front*(.010*nose+.009*band(1.68,1.71,1.73,1.78,y))
     -.018*head*(1-fade(-.075,-.023,z));
   u+=x*((.041-.022*(shape.chinLength||0))*cheek-.084*throat-.034*chin*front);
   // Align the forehead above the chin and soften the neck-to-jaw transition.
   const jawline=band(1.565,1.596,1.618,1.646,y)*fade(.022,.056,ax);
   u+=x*jawline*(jaw-1)*.42;
   w+=front*(.004*cheek-.001*jawline-.0017*socket);
   // Ease the bridge into the brow.
   const temple=band(1.665,1.691,1.71,1.74,y)*fade(.042,.069,ax);
   const cheekbone=band(1.63,1.652,1.665,1.679,y)*fade(.025,.055,ax);
   u+=x*front*(.025*cheekbone-.031*temple);
   w+=front*(.0018*cheekbone-.0016*temple);
   const taper=band(1.566,1.583,1.61,1.64,y)*fade(.019,.05,ax);
   u-=x*front*taper*(.027-.18*(jaw-1));
   const ridge=band(1.655,1.675,1.688,1.709,y)*centre;
   w+=front*ridge*(.003+.0015*(shape.bridge||0));
   u+=x*front*(.019*cheek-.026*socket-.018*jawline);
   w+=front*(.0025*nose*(shape.bridge||0)+.001*(shape.brow||0)*socket);
   v+=front*.004*socket*(shape.brow||0);
   // The scan has only three rings between the nose and throat. Keep
   // the upper lip behind the nose tip and support the receding chin
   // separately. Fade across both cheeks without shifting the neck.
   if(y>1.568&&y<1.661){
    const mouth=band(1.601,1.627,1.632,1.649,y);
    const tip=band(1.568,1.589,1.592,1.616,y);
    const jawFront=band(1.568,1.589,1.612,1.632,y);
    const nasalBase=band(1.632,1.645,1.647,1.661,y)*centre;
    const length=shape.chinLength||0;
    const pad=fade(.008,.038,z)*(1-fade(.008,.054,ax));
    w-=.005*front*nasalBase;
    w+=pad*(.017*jawFront+.0147*tip+.002*length*jawFront);
    w+=front*mouth*(.009-.003*(1-fade(0,.013,ax)))*(1-fade(.018,.051,ax));
    v-=pad*(.009*jawFront+.002*tip+.003*length*jawFront)+.006*mouth*front;
    // Round the mandibular arch instead of pinching it into a point.
    const ramus=band(.014,.033,.049,.068,ax)*front;
    const lowerFace=band(1.568,1.594,1.619,1.649,y);
    w+=ramus*lowerFace*(.009+.003*(shape.mandible||0));
    u+=x*(.012*mouth+.061*lowerFace)*fade(.018,.048,ax);
    v+=pad*(.005*tip+.003*jawFront);
    v-=ramus*.004*jawFront;
   }
   if(!look?.bald){
    u-=.006*sweep*crown;
    if(cut===5)w-=.012*crown;
   }
   const forehead=fade(1.65,1.765,y);
   w+=.020*forehead-.003*throat;
   const lower=band(1.555,1.590,1.617,1.658,y);
   const lateral=fade(.012,.045,ax);
   const midFace=band(1.606,1.643,1.657,1.687,y);
   const templeZone=band(1.653,1.685,1.70,1.743,y);
   const forward=fade(-.024,.035,z);
   u+=x*(lower*(angle*lateral+chinPad*(1-lateral))+midFace*cheeks+templeZone*temples)*forward;
   v-=extension*lower*forward;
   u+=x*(.16*(shape.noseWidth||0)*noseZone+.052*(shape.eyeGap||0)*socket*front);
   v+=.003*(shape.noseY||0)*noseZone+.002*(shape.eyeY||0)*socket*front;
   w+=forward*(.035*angle*lower+.03*cheeks*midFace)*lateral;
   // Continuous individuality above the neck boundary, in addition to the
   // twelve silhouettes. Preserve the shoulder, arms, neck and bind rig.
   const identityMask=fade(1.565,1.595,y)*(1-fade(1.735,1.771,y));
   const cheekTrait=shape.cheekWidth||0,jawTrait=shape.mandible||0;
   const chinZone=band(1.568,1.587,1.607,1.641,y);
   u+=identityMask*x*(.043*cheekTrait*midFace+.056*jawTrait*lower*lateral+.025*(shape.temple||0)*templeZone);
   v-=identityMask*.0028*(shape.faceLength||0)*chinZone*forward;
   w+=identityMask*front*(.0016*(shape.tip||0)*noseZone+.0018*cheekTrait*cheekbone+.0014*jawTrait*chinZone*lateral);

  }else if(y>.62){
   const body=1-fade(.182,.275,ax);
   const shoulder=band(1.21,1.347,1.426,1.5,y)*(1-fade(.22,.30,ax));
   // Blend collar into the top of the sleeve without moving the elbow.
   const cap=band(.123,.185,.216,.29,ax)*band(1.26,1.355,1.413,1.48,y);
   const trap=band(.035,.078,.104,.18,ax)*band(1.34,1.415,1.46,1.50,y);
   const chest=band(1.075,1.255,1.396,1.5,y)*body;
   const waist=band(.84,.985,1.13,1.28,y)*body;
   const hips=band(.65,.77,.914,1.056,y)*body;
   // The scanned shorts flared out beyond the chest. Take in just the
   // outside seams, leaving both independent inner leg surfaces intact.
   const seam=band(.626,.688,.728,.96,y)*fade(.028,.224,ax)*(1-fade(.234,.30,ax));
   u=x*(1+.046*shoulder-.037*waist-.024*hips+bulk*(.72*chest+.6*waist+.45*hips))-.029*side*seam;
   w=z*(1+.105*chest-.033*waist-.025*hips+bulk*(.85*chest+.72*waist+.4*hips));
   v+=.003*trap+.006*cap;
   // Keep the outer shoulder round through the turn into the sleeve.
   const deltoid=band(.124,.176,.219,.268,ax)*band(1.297,1.386,1.451,1.492,y);
   u+=side*.006*deltoid;
   w+=(z+.006)*.21*deltoid;
   v+=.009*band(.11,.155,.191,.24,ax)*band(1.36,1.42,1.45,1.50,y);
   u+=side*(.004+bulk*.018)*cap;
   w+=z*(.065*cap+.028*trap);
   w+=.009*chest*fade(.01,.086,z);
  }else if(y>.17){
   // Taper from the calf through the patella around the shin axis.
   const knee=band(.41,.515,.568,.62,y),calf=band(.19,.33,.40,.53,y);
   const axis=.178-.054*fade(.17,.56,y);
   const inset=.088*knee+(.065-.43*bulk)*calf;
   u-=side*(ax-axis)*inset;
   w-=(z+.012)*inset;
  }else if(ax>.125){
   // A gently rising toe box and narrower heel. Correct the original
   // upward wedge at the ball of the foot without moving the ankle.
   // The atlas is projected from the front/back. Round each cross-section
   // through the laces instead of leaving a ledge over the toes.
   const boot=1-fade(.105,.162,y),toe=fade(.04,.173,z);
   const axis=.178+.012*toe;
   u-=side*(ax-axis)*(.074+.049*toe)*boot;
   const instep=fade(.045,.126,y);
   const rear=-.053+.05*fade(.084,.0995,y)-.018*fade(.0995,.115,y);
   const fore=.173-.05*fade(.084,.0995,y)-.018*fade(.0995,.115,y);
   const t=clamp((z-rear)/(fore-rear),0,1);
   const heel=-.074+.033*instep,tip=.185-.137*instep;
   w+=boot*(heel+(tip-heel)*t-z);
   v-=boot*(.108*(z+.025)+.018*toe*band(.02,.078,.09,.125,y));
  }
  // Continue across the 1.50 m boundary so the trapezius and collar
  // share a slope. Keep the central neckline and the jaw independent.
  if(y>1.32&&y<1.68){
   const collar=band(1.46,1.51,1.535,1.575,y);
   const slope=band(.046,.081,.103,.18,ax);
   const neck=band(1.51,1.556,1.58,1.625,y)*(1-fade(.06,.083,ax));
   v+=.005*collar*slope-.007*collar*fade(.11,.16,ax);
   u+=x*(.016*neck-.026*collar*slope);
   w+=.005*neck+.004*collar*fade(.02,.06,z);
   const sleeve=band(.153,.192,.217,.262,ax)*band(1.32,1.392,1.433,1.473,y);
   v+=.004*sleeve;
   // Round the seam into the sleeve and fill the hollow under the jaw.
   w+=.004*collar*band(.03,.065,.12,.17,ax)*Math.tanh(z*26);
   u+=x*.046*band(1.575,1.615,1.632,1.655,y);
   w+=.036*z*sleeve;
   const jawline=band(1.588,1.612,1.634,1.66,y)*fade(.016,.056,z);
   v-=.003*jawline;
  }
  if(y>1.62&&y<1.70){
   const ear=band(.054,.071,.091,.096,ax)*band(1.626,1.646,1.668,1.695,y);
   const rim=band(-.033,-.022,.002,.021,z);
   u+=side*ear*(-.002*rim-.006*fade(-.004,.021,z));
   v-=.0015*ear*rim;
  }
  // A torso width mask stretches only the inner half of an arm.
  // Fit the complete sleeve as one volume around the upper-arm axis.
  if(base.count===6035&&((i>=2094&&i<2276)||(i>=2599&&i<2781))){
   const [cx,cy,shift,dx,dy,dz]=sleeveForm[side<0?0:1][i-(side<0?2094:2599)];
   const size=1+.48*bulk;
   positions.setXYZ(i,(side*(cx+shift*bulk)+dx*size)*.001,(cy+side*dy*size)*.001,(dz*size-6)*.001);
   continue;
  }
  if(base.count===6035&&((i>=2276&&i<2536)||(i>=2781&&i<3041))){
   const row=i-(side<0?2276:2781);
   const [lateral,depth]=armRadii[Math.floor(row/26)],[dx,dz]=circle[row%26];
   const elbow=1.16425,axis=.28523+(elbow-y)*(y>elbow?.45:.563);
   const muscle=.001*(1+bulk*.48*fade(.95,1.12,y));
   const tilt=.416+.095*(1-fade(1.13,1.19,y))-.091*(1-fade(.954,1.009,y));
   // Turn the rings perpendicular to the limb. Taper the extensor
   // ridge into the wrist and keep the two halves of each UV cut equal.
   const ridge=band(1.012,1.062,1.098,1.153,y)*fade(.12,.78,side*dx);
   u=side*(axis+.0019*ridge)+dx*lateral*muscle*Math.cos(tilt);
   v=y+side*dx*lateral*muscle*Math.sin(tilt);
   w=dz*depth*muscle*(1+.048*ridge)-.006;
   if(row<4*26){
    // The upper arm changes from two muscle bellies to the flatter
    // front of the elbow. Retain the rounded rear over the triceps
    // tendon and the lateral ridges either side of the hinge.
    const along=fade(1.17,1.249,y);
    const fold=band(1.126,1.152,1.189,1.238,y);
    const bulge=dz*dz;
    w+=muscle*bulge*(along*(1.25*dz-1.8*side*dx)-fold*(dz<0?1.55:2.75));
   }
  }
  if(y>.82&&y<.964&&ax>.25&&i>=5339&&(i-5339)%348>=40){
   const palm=band(.83,.88,.905,.964,y);
   u-=side*(ax-.424)*.042*palm;
   w+=(z+.006)*.12*palm;
  }
  if(y>.17&&y<.62){
   const calf=band(.21,.33,.39,.49,y);
   w-=.006*calf*(1-fade(-.054,.01,z));
  }
  // Smooth jaw to nape, retaining the original hairline and eye positions.
  if(y>1.49&&!shirt){
   const throat=band(1.492,1.53,1.57,1.625,y);
   const jaw=band(1.565,1.597,1.621,1.666,y);
   u-=x*(.046*throat+.033*jaw);
   v+=.005*jaw+.003*band(1.61,1.65,1.68,1.72,y);
   // Vary the nose and eyes independently of the mouth and chin above.
   const mask=fade(.008,.058,z);
   const length=shape.faceLength||0,width=shape.cheekWidth||0;
   const corner=band(1.565,1.603,1.62,1.663,y)*fade(.012,.057,ax);
   const mid=band(1.616,1.648,1.677,1.711,y);
   const eye=band(1.663,1.681,1.69,1.71,y)*band(.008,.021,.045,.064,ax);
   w-=.004*throat*fade(0,.05,z);
   w+=mask*(1-fade(.004,.023,ax))*(.0002+.0012*(shape.tip||0))*band(1.649,1.66,1.662,1.682,y);
   w-=mask*eye*.001;
   // Continue the orbital rim across the temple and into the brow.
   const orbital=band(1.657,1.674,1.686,1.72,y)*band(.027,.049,.061,.08,ax);
   // Soften the ridge from the nose into the upper lip. Leave the
   // bridge height and the outline of the hair completely untouched.
   const wing=band(.002,.011,.018,.033,ax);
   w+=mask*(.0035*orbital+.002*eye+.007*wing*band(1.632,1.645,1.662,1.68,y));
   w-=mask*.002*band(1.616,1.627,1.634,1.642,y)*(1-fade(.001,.012,ax));
   const jawAngle=band(1.573,1.592,1.613,1.643,y)*fade(.035,.066,ax);
   u-=x*.039*jawAngle;
   v+=.003*jawAngle;
   u-=x*.027*band(1.63,1.646,1.665,1.694,y)*fade(.043,.07,ax);
   u-=x*orbital*.025;
   w-=mask*.002*band(1.661,1.675,1.684,1.702,y)*(1-fade(.006,.025,ax));
   u+=x*(corner*.085*(shape.mandible||0)+mid*(.035*width-.022*length));
   v-=length*.007*band(1.553,1.588,1.617,1.683,y);
   v+=eye*mask*(shape.eyeAngle||0)*.002*Math.tanh((ax-.029)*90);
  }
  const delt=band(.10,.17,.205,.29,ax)*band(1.28,1.36,1.425,1.51,y);
  u-=side*.006*delt;
  v-=.009*delt*fade(.13,.22,ax);
  // Blend shorts into the quadriceps, with a slight patellar bulge.
  if(y>.18&&y<1.02){
   const thigh=band(.50,.61,.73,.93,y)*(1-fade(.21,.26,ax));
   const knee=band(.40,.47,.52,.58,y);
   u+=side*(ax-.114)*(.048*thigh+.026*knee);
   w+=.006*thigh*Math.tanh(21*z)+.005*knee*fade(-.01,.043,z);
   w-=.007*band(.7,.81,.88,1.02,y)*(1-fade(-.09,0,z))*(1-fade(.14,.22,ax));
   const mass=clamp(1+bulk*3,.74,1.3);
   const outside=fade(.105,.15,ax);
   const quads=band(.515,.595,.69,.795,y)*(1-fade(.18,.225,ax));
   const calfHead=band(.21,.34,.39,.485,y);
   const back=1-fade(-.065,.008,z);
   u+=side*mass*(.005*quads*(outside-.38)+.005*calfHead*(fade(.12,.17,ax)-.52));
   w+=mass*(.006*quads*fade(.018,.08,z)-.006*calfHead*back);
   u-=side*(ax-.17)*.04*band(.18,.213,.24,.30,y);
  }
  if(shirt){
   // Tilt the opening down at the throat and tuck its free edge
   // into the neck. The second ring flares over the trapezius.
   const front=fade(-.04,.044,z);
   if(y>1.54){
    u=x*.72;
    v=y-.002-.010*front;
    w=(z+.010)*.79-.010;
   }else if(y>1.52){
    u=x*.89;
    v=y-.011*front+.003*(1-front);
    w=z+.006*front;
   }else if(y>1.30){
    const outer=fade(.111,.19,ax),top=fade(1.405,1.478,y);
    // Round over the acromion. Preserve the underarm and sleeve
    // surfaces independently, including the stripe at the shoulder.
    u+=side*.002*outer*top;
    v-=.004*outer*top+.006*front*fade(1.434,1.508,y);
    // The pectoral border sweeps up into the anterior axillary fold.
    // A shallow sternum and paired shoulder blades keep the shirt off
    // the ribs without tracing every muscle through the fabric.
    const pit=fade(.09,.176,ax),centre=1-fade(.004,.046,ax);
    const pec=band(1.302,1.36,1.409,1.494,y-.046*pit)*band(0,.057,.107,.17,ax);
    const ridge=band(1.445,1.476,1.483,1.509,y)*band(.003,.045,.097,.151,ax);
    const lat=band(1.29,1.372,1.405,1.467,y);
    const blade=band(.026,.092,.123,.175,ax)*band(1.306,1.385,1.431,1.493,y);
    const volume=1+.85*bulk;
    w+=fade(.014,.070,z)*((.017*volume*pec+.006*ridge)-centre*(.004*top+.003*lat));
    w-=fade(.018,.077,-z)*(.009*volume*blade-.003*centre*lat);
    u+=side*.007*pit*lat;
    w+=(z+.006)*.085*pit*lat;
    v+=.006*pit*lat;
   }
   if(y>1.01&&y<1.38){
    // Let the fabric bridge the lower ribs. Shorter ripples at the
    // waistband alternate in depth and fade before the tucked hem.
    const ribs=band(1.137,1.238,1.283,1.356,y);
    const flank=fade(.037,.139,ax);
    const hem=band(1.013,1.074,1.128,1.21,y);
    const gather=Math.sin(73*(y-1.11)+x*8+ax*ax*24);
    const drape=Math.cos(39*(y-1.26)+ax*29+side*.4);
    const ripple=.0038*hem*gather+.0035*ribs*flank*drape;
    const front=fade(.012,.068,z);
    u+=side*flank*(.004*ribs+.7*ripple);
    w+=front*ribs*(.005-.007*flank)+Math.tanh(19*z)*ripple;
   }
  }else if(base.count===6035&&i>=729&&i<846){
   // Taper from under the jaw, then flare into the shoulder muscles.
   // The front tendons sit either side of the hollow above the sternum.
   const low=1-fade(1.523,1.549,y);
   u=x*(.797+.208*low+.14*bulk);
   w+=.006*low*Math.tanh((z+.012)*28)+.003*band(.004,.021,.033,.054,ax)*fade(-.005,.023,z);
   v-=.008*low*fade(-.04,.031,z);
  }
  positions.setXYZ(i,u,v,w);
 }
 positions.needsUpdate=true;
}

// The scan splits the front and back UVs along each side and both
// edges of each sleeve. Join lighting across coincident pairs only,
// keeping their original texture coordinates and triangle indices.
export function smoothKitSeams({attributes:{normal:n,position:p}}){
 if(!n||n.count<6035)return;
 const join=i=>{
  const x=n.getX(i)+n.getX(i+1),y=n.getY(i)+n.getY(i+1),z=n.getZ(i)+n.getZ(i+1);
  const l=Math.sqrt(x*x+y*y+z*z);
  if(l<1e-6)return;
  n.setXYZ(i,x/l,y/l,z/l);
  n.setXYZ(i+1,x/l,y/l,z/l);
 };
 for(let i=930;i<1728;i+=42){join(i);join(i+21);}
 for(const start of [2094,2599]){
  for(let i=start;i<start+26*18;i+=26){join(i);join(i+13);}
 }
 // The palm and wrist overlap rather than sharing a vertex row.
 // Match their elliptical normals in the same hand frame to avoid
 // lighting the end of the forearm as a separate bevel.
 for(const side of [-1,1]){
  const wrist=side<0?2510:3015,palm=side<0?5339:5687;
  for(let k=0;k<92;k++){
   const i=k<52?wrist+k:palm+k-52;
   const x=p.getX(i)-side*.4034,y=p.getY(i)-.9544;
   const along=side*.361*x-.932568*y;
   const lateral=(.932568*x+side*.361*y)/.0247;
   const deep=(p.getZ(i)+.006)/.0195;
   const slope=.125-.28*fade(-.019,.024,along);
   const den=Math.hypot(lateral,deep,slope)||1;
   n.setXYZ(i,(.932568*lateral+side*.361*slope)/den,
    (side*.361*lateral-.932568*slope)/den,deep/den);
  }
 }
 n.needsUpdate=true;
}

// The hidden end of the neck is a triangle fan. Its large downward
// faces pull every few normals into dark spikes. Shade both overlapping
// surfaces as a single flared neck, only when the lit mesh is fitted.
export function smoothNeck(geometry){
 const {position:p,normal:n}=geometry.attributes;
 if(!n||p.count<6035)return;
 // The front and rear UV islands duplicate their border vertices
 // below each ear. Share the lighting direction across the split.
 for(const a of [582,601,632,651,682,701]){
  const b=a+1,x=n.getX(a)+n.getX(b),y=n.getY(a)+n.getY(b),z=n.getZ(a)+n.getZ(b);
  const len=Math.hypot(x,y,z);
  if(!len)continue;
  n.setXYZ(a,x/len,y/len,z/len);
  n.setXYZ(b,x/len,y/len,z/len);
 }
 for(let i=729;i<930;i++){
  const x=p.getX(i),z=(p.getZ(i)+.011)*1.4;
  const y=Math.hypot(x,z)*(.045+.52*(1-fade(1.51,1.546,p.getY(i))));
  const scale=1/Math.hypot(x,y,z);
  n.setXYZ(i,x*scale,y*scale,z*scale);
 }
 n.needsUpdate=true;
}

// Repair Player 03's collapsed rear UV row once, before the LODs share it.
// The surrounding back island projects metres to 580 atlas pixels.
export function fitHeadUV(geometry){
 const {position:p,uv}=geometry.attributes;
 if(!uv||!p)return;
 for(let i=0;i<p.count;i++){
  const y=p.getY(i);
  if(y<1.52||y>1.71)continue;
  const x=p.getX(i),z=p.getZ(i),u=uv.getX(i)*1312;
  if(y<1.60){
   // Keep the two overlapping neck rings inside the skin on both
   // islands. The original projection sampled the magenta key at the
   // sides and the back of the shirt halfway up the nape.
   const back=u>656;
   if(y<1.525){
    // The flared base overlaps the chest just above the neckline.
    uv.setXY(i,(back?983-460*x:327+460*x)/1312,(back?168:184)/1199);
   }else if(y<1.53){
    // Meet the front and rear binding on the outer shoulder seam.
    const side=fade(.055,.096,Math.abs(x));
    uv.setXY(i,(back?983-490*x:327+500*x)/1312,(191+(back?-6:4)*side)/1199);
   }else if(y<1.547){
    uv.setXY(i,(back?983-420*x:327+485*x)/1312,(back?164:184)/1199);
   }else if(y<1.55){
    uv.setXY(i,(back?983-430*x:327+430*x)/1312,(back?167:178)/1199);
   }
   continue;
  }
  if(u>656){
   if(Math.abs(y-1.631)<.002&&z<-.03)uv.setX(i,(983-580*x)/1312);
  }else if(Math.abs(x)>.055){
   // Give the sideburn and ear distinct coordinates along the depth axis.
   const side=fade(.055,.071,Math.abs(x))*band(1.609,1.632,1.681,1.707,y);
   // Preserve cheek colour until the mesh reaches the ear, then use
   // depth to spread the ear across its own texels.
   const earU=32+13*fade(-.051,.004,-z);
   const d=Math.abs(u-327);
   uv.setX(i,(327+Math.sign(x)*(d+side*(earU-d)))/1312);
  }
 }
 uv.needsUpdate=true;
}
