// Change the rest mesh once per squad slot. Bone lengths, contacts and
// skinned UVs stay intact, and all three index LODs share the new positions.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const fade=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
export function buildFor(p){
 const height=Number.isFinite(p.heightCm)?clamp(p.heightCm,150,215):179;
 const mass=Number.isFinite(p.weightKg)?clamp(p.weightKg,45,125):23*(height/100)**2;
 const bmi=mass/(height/100)**2;
 let h=2166136261;for(const c of String(p.id))h=Math.imul(h^c.charCodeAt(0),16777619);
 const width=clamp(1+(bmi-23)*.029,.87,1.15);
 return {scale:height/179,width,face:.94+(h>>>8&255)*.00055,jaw:.91+(h>>>16&255)*.00078,
  cut:(h>>>24)%5,tilt:((h&255)-127)*.0001};
}
export function sculpt(base,positions,shape,look){
 const {width,face,jaw,cut,tilt}=shape;
 for(let i=0;i<base.count;i++){
  const x=base.getX(i),y=base.getY(i),z=base.getZ(i);
  const body=fade(.15,.74,y)*(1-fade(1.39,1.57,y));
  const arm=fade(.19,.35,Math.abs(x)),head=fade(1.51,1.62,y);
  const jawLine=head*(1-fade(1.62,1.69,y));
  const crown=fade(1.709,1.789,y),volume=look?.bald?-.016:[-.011,.002,.024,.039,.013][cut];
  const raised=volume*crown,part=tilt*crown;
  const lateral=x*(1+(width-1)*body*(1-.91*arm)+(face-1)*head+(jaw-1)*jawLine+raised*1.9);
  positions.setXYZ(i,lateral+part,y+raised,z*(1+(width-1)*body+raised*1.9)+jawLine*(jaw-1)*.055);
 }
 positions.needsUpdate=true;
}
