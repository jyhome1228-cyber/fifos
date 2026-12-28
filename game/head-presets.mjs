// Art-direction catalog for fictitious game characters: 20 + 20 + 10.
// These are appearance asset families, not biological rules; skin, facial
// dimensions, hair, beard and body measurements remain independently editable.
import {isApprovedPilot} from './approved-head.mjs?v=approved-head1';
export const HAIR_TYPES=Object.freeze(['crop','crew','left part','right part','textured','swept','flat top','curls','afro','waves','long','bun','ponytail','cornrows','braids','twists','locs','fringe','high curls','bob']);
const silhouettes=['oval','square','wide jaw','long','heart','narrow','angular','rounded','tapered','broad','soft angular','compact'];
const spec=(outline,cut,cheek,jaw,length)=>({outline,cut,cheekWidth:cheek,mandible:jaw,faceLength:length});
const rows={
 W:[
 [0,2,.10,.10,.10],[1,1,.20,.55,-.05],[2,5,.22,.72,.10],[3,3,-.12,-.18,.60],
 [4,4,.35,-.40,.04],[5,0,-.45,-.35,.22],[6,6,-.15,.45,.12],[7,9,.30,.20,-.30],
 [8,17,.05,-.28,.35],[9,10,.55,.30,.15],[10,11,-.10,.17,.25],[11,12,.12,.05,-.35],
 [2,7,.40,.65,-.10],[3,19,-.32,-.15,.55],[0,4,.05,.03,.08],[1,0,.18,.52,.02],
 [4,5,.38,-.32,-.04],[6,2,-.26,.47,.17],[7,3,.28,.10,-.24],[9,18,.42,.34,.10]],
 B:[
 [0,0,.12,.28,.07],[1,1,.22,.55,-.05],[2,6,.35,.7,.12],[3,7,-.12,-.12,.50],
 [4,8,.40,-.32,.08],[5,9,-.38,-.28,.25],[6,13,-.18,.42,.18],[7,14,.30,.18,-.23],
 [8,15,.05,-.23,.32],[9,16,.52,.28,.12],[10,18,-.08,.18,.26],[11,0,.10,.04,-.32],
 [2,7,.38,.60,-.05],[3,10,-.30,-.14,.48],[0,11,.02,.03,.14],[1,12,.18,.50,.02],
 [4,17,.40,-.30,-.03],[6,5,-.24,.44,.16],[7,8,.25,.09,-.20],[9,19,.40,.30,.09]],
 A:[
 [0,2,.12,.08,.08],[1,1,.20,.44,-.04],[2,5,.28,.62,.10],[3,17,-.15,-.14,.45],
 [4,3,.35,-.35,.03],[5,0,-.36,-.25,.20],[6,10,-.14,.38,.17],[7,7,.28,.17,-.24],
 [8,11,.05,-.22,.30],[9,12,.40,.24,.12]]
};
export const HEAD_PRESETS=Object.freeze(Object.fromEntries(Object.entries(rows).flatMap(([family,list])=>list.map((r,i)=>{
 const id=family+String(i+1).padStart(2,'0');
 return [id,Object.freeze({id,family,description:silhouettes[r[0]],...spec(...r),asset:id==='B01'?'agye-approved':null})];
}))));
export function appearancePreset(profile){
 if(isApprovedPilot(profile?.id))return HEAD_PRESETS.B01;
 // Explicit, designer-assigned appearance only; do not infer race from name,
 // country, or stats. Existing roster data and portraits stay unchanged.
 return HEAD_PRESETS[profile?.appearancePreset]||null;
}
export function applyAppearancePreset(profile,shape){
 const p=appearancePreset(profile);
 return p?{...shape,outline:p.outline,cheekWidth:p.cheekWidth,mandible:p.mandible,faceLength:p.faceLength}:shape;
}
export function applyAppearanceHair(profile,look){
 const p=appearancePreset(profile),cut=profile?.hairStyle;
 return p?{...look,cut:Number.isInteger(cut)&&cut>=0&&cut<HAIR_TYPES.length?cut:p.cut,bald:profile?.bald??look.bald}:look;
}
