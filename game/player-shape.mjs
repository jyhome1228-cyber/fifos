// Player 03 is modelled in metres. Sculpt in bind space, before animation,
// so every camera, pose and index LOD uses the same body and joint lengths.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const fade=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const band=(a,b,c,d,y)=>fade(a,b,y)*(1-fade(c,d,y));
export function buildFor(p){
 const height=Number.isFinite(p.heightCm)?clamp(p.heightCm,150,215):179;
 const mass=Number.isFinite(p.weightKg)?clamp(p.weightKg,45,125):23*(height/100)**2;
 const bmi=mass/(height/100)**2;
 let h=2166136261;for(const c of String(p.id))h=Math.imul(h^c.charCodeAt(0),16777619);
 const width=clamp(1+(bmi-23)*.018,.91,1.11);
 return {scale:height/179,width,face:.972+(h>>>8&255)*.00025,jaw:.94+(h>>>16&255)*.00044,
  cut:(h>>>24)%5,tilt:((h&255)-127)*.000055};
}
export function sculpt(base,positions,shape,look){
 const {width,face,jaw,cut,tilt}=shape;
 const bulk=width-1,volume=look?.bald?-.006:[-.004,.006,.017,.026,.012][cut];
 for(let i=0;i<base.count;i++){
  const x=base.getX(i),y=base.getY(i),z=base.getZ(i),ax=Math.abs(x),side=Math.sign(x);
  let u=x,v=y,w=z;
  if(y>1.50){
   // Bring the chin forward of the throat, shape the brow and nose, and
   // round the occiput. The atlas was originally projected onto a flat profile.
   const head=fade(1.53,1.632,y),chin=band(1.553,1.60,1.617,1.655,y);
   const front=fade(.002,.051,z),centre=1-fade(.004,.029,ax);
   const nose=band(1.641,1.656,1.665,1.694,y)*centre;
   const crown=fade(1.70,1.79,y),raised=volume*crown;
   u=x*(1+(.948*face-1)*head+(jaw-1)*chin+.06*chin+raised*2)+tilt*crown*.4;
   v=y-.006*head+raised-.006*chin*front-.103*z*head;
   w=z*(1+.043*head)+.015*head+front*(.014*chin+.014*nose+.009*band(1.68,1.71,1.73,1.78,y))
     -.018*head*(1-fade(-.075,-.023,z));
  }else if(y>.62){
   const body=1-fade(.182,.275,ax);
   const shoulder=band(1.21,1.347,1.426,1.5,y)*(1-fade(.22,.30,ax));
   const chest=band(1.075,1.255,1.396,1.5,y)*body;
   const waist=band(.84,.985,1.13,1.28,y)*body;
   const hips=band(.65,.77,.914,1.056,y)*body;
   // The scanned shorts flared out beyond the chest. Take in just the
   // outside seams, leaving both independent inner leg surfaces intact.
   const seam=band(.626,.688,.728,.96,y)*fade(.028,.224,ax)*(1-fade(.234,.30,ax));
   u=x*(1+.046*shoulder-.037*waist-.024*hips+bulk*(.72*chest+.6*waist+.45*hips))-.029*side*seam;
   w=z*(1+.105*chest-.033*waist-.025*hips+bulk*(.85*chest+.72*waist+.4*hips));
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
   u-=side*(ax-axis)*(.092+.048*toe)*boot;
   const instep=fade(.045,.126,y);
   const rear=-.053+.05*fade(.084,.0995,y)-.018*fade(.0995,.115,y);
   const fore=.173-.05*fade(.084,.0995,y)-.018*fade(.0995,.115,y);
   const t=clamp((z-rear)/(fore-rear),0,1);
   const heel=-.074+.033*instep,tip=.19-.142*instep;
   w+=boot*(heel+(tip-heel)*t-z);
   v-=boot*(.108*(z+.025)+.018*toe*band(.02,.078,.09,.125,y));
  }
  positions.setXYZ(i,u,v,w);
 }
 positions.needsUpdate=true;
}
