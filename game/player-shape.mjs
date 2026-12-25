// Athletic rest-mesh proportions. Keep the rig, skin weights, UVs, feet and
// hand contacts intact; changes are local to soft tissue, not bone lengths.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const fade=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const band=(a,b,c,d,y)=>fade(a,b,y)*(1-fade(c,d,y));
export function buildFor(p){
 const height=Number.isFinite(p.heightCm)?clamp(p.heightCm,150,215):179;
 const mass=Number.isFinite(p.weightKg)?clamp(p.weightKg,45,125):23*(height/100)**2;
 const bmi=mass/(height/100)**2;
 let h=2166136261;for(const c of String(p.id))h=Math.imul(h^c.charCodeAt(0),16777619);
 // Limit exaggerated width changes for both lean and heavyweight profiles.
 const width=clamp(1+(bmi-23)*.018,.91,1.11);
 return {scale:height/179,width,face:.97+(h>>>8&255)*.00025,jaw:.96+(h>>>16&255)*.00035,
  cut:(h>>>24)%5,tilt:((h&255)-127)*.000045};
}
export function sculpt(base,positions,shape,look){
 const {width,face,jaw,cut,tilt}=shape;
 for(let i=0;i<base.count;i++){
  const x=base.getX(i),y=base.getY(i),z=base.getZ(i),ax=Math.abs(x);
  const arms=fade(.17,.33,ax);
  const chest=band(1.02,1.19,1.39,1.52,y)*(1-arms);
  const waist=band(.77,.92,1.13,1.27,y)*(1-arms);
  const pelvis=band(.62,.78,.91,1.06,y)*(1-arms);
  const body=clamp(chest+waist+pelvis,0,1);
  // Preserve the real centreline of limbs and all articulated contact points.
  // A subtle upper-body taper avoids the previous square, compressed silhouette.
  const torsoWidth=1+(width-1)*body*.75-.035*waist-.025*pelvis;
  const torsoDepth=1+(width-1)*body*.62+.045*chest-.025*waist;
  const head=fade(1.51,1.64,y)*(1-arms),jawLine=head*(1-fade(1.62,1.69,y));
  const crown=fade(1.709,1.789,y)*head,volume=look?.bald?-.008:[-.006,.002,.013,.022,.009][cut];
  const raised=volume*crown,part=tilt*crown;
  const lateral=x*torsoWidth*(1+(.94*face-1)*head+(jaw-1)*jawLine*.45+raised);
  const vertical=y-(y-1.54)*.045*head+raised;
  const depth=z*torsoDepth*(1+(.965-1)*head+raised);
  positions.setXYZ(i,lateral+part,vertical,depth+jawLine*(jaw-1)*.025);
 }
 positions.needsUpdate=true;
}
