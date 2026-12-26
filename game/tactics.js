"use strict";
(function(root){
 const GROUPS={
 pressing:{label:"압박 강도",options:{low:["낮게","체력 부담과 압박 공간 감소, 상대 빌드업 허용"],normal:["보통","일반적인 압박과 수비 균형"],high:["높게","공 탈취·점유율 증가, 후반 체력 부담"]}},
 line:{label:"수비 라인",options:{deep:["낮게","뒷공간 보호, 전진 전개 감소"],normal:["보통","균형 잡힌 수비 위치"],high:["높게","전진 압박 강화, 빠른 역습에 취약"]}},
 passing:{label:"패스 방식",options:{short:["짧게","점유율과 연계 강화, 직접 공격 감소"],mixed:["혼합","짧은 패스와 직접 전개 혼합"],direct:["직접","빠른 전개와 슈팅 증가, 점유율 감소"]}},
 width:{label:"공격 폭",options:{narrow:["좁게","중앙 밀도 및 수비 집중, 측면 기회 감소"],normal:["보통","중앙과 측면 전개 균형"],wide:["넓게","측면 활용과 기회 확대, 중앙 수비 공간 증가"]}},
 tempo:{label:"경기 템포",options:{slow:["느리게","점유율과 안정성 증가, 슈팅 빈도 감소"],normal:["보통","일반적인 경기 속도"],fast:["빠르게","슈팅 빈도 증가, 후반 체력 부담"]}},
 direction:{label:"공격 방향",options:{left:["왼쪽","왼쪽 전개 우선"],center:["중앙","중앙 연계 우선"],right:["오른쪽","오른쪽 전개 우선"],free:["자유","공간에 따라 전개 방향 선택"]}},
 approach:{label:"공격 방식",options:{possession:["점유율","짧은 연계와 볼 유지"],mixed:["균형","상황에 따른 전개"],counter:["역습","공 탈취 후 빠른 전진"]}},
 fullbacks:{label:"풀백 가담",options:{stay:["수비 유지","풀백을 후방에 유지"],normal:["균형","상황에 따라 가담"],overlap:["오버래핑","측면 지원, 뒷공간과 체력 부담"]}}
 };
 const DEFAULT={pressing:"normal",line:"normal",passing:"mixed",width:"normal",tempo:"normal",direction:"free",approach:"mixed",fullbacks:"normal"};
 // Keep mentality separate from approach so existing saves and AI tactics remain compatible.
 const COUNTER_TACTIC="defensive",COUNTER_DETAIL=Object.freeze({...DEFAULT,line:"deep",passing:"direct",tempo:"fast",approach:"counter",fullbacks:"stay"});
 function counterPreset(){return {tactic:COUNTER_TACTIC,detail:{...COUNTER_DETAIL}};}
 function isCounterPreset(tactic,detail){const d=normalize(detail);return tactic===COUNTER_TACTIC&&Object.keys(COUNTER_DETAIL).every(k=>d[k]===COUNTER_DETAIL[k]);}
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 function normalize(value){if(value===undefined||value===null)return {...DEFAULT};if(typeof value!=="object"||Array.isArray(value))throw Error("세부 전술 설정 오류");const result={};for(const [k,g] of Object.entries(GROUPS)){const v=value[k]??DEFAULT[k];if(!Object.hasOwn(g.options,v))throw Error(g.label+" 설정 오류");result[k]=v;}return result;}
 function effects(own,opp,tactic,other){const d=normalize(tactic),o=normalize(other),a={attack:0,guard:0,control:0,quality:0,lateRisk:0};
 const physical=Number.isFinite(own.workrate)?own.workrate:70,passing=Number.isFinite(own.passing)?own.passing:70,oppPassing=Number.isFinite(opp.passing)?opp.passing:70,backPace=Number.isFinite(own.backPace)?own.backPace:70,oppPace=Number.isFinite(opp.forwardPace)?opp.forwardPace:70,forwardPace=Number.isFinite(own.forwardPace)?own.forwardPace:70,wide=Number.isFinite(own.widePlayers)?own.widePlayers:2;
 if(d.pressing==="high"){const efficiency=clamp((physical-oppPassing+12)/24,-.4,1);a.attack+=.18+.12*efficiency;a.control+=.2+.12*efficiency;a.guard+=.13+.2*efficiency;a.lateRisk+=clamp(.10+(78-physical)*.0025,.04,.18);}
 if(d.pressing==="low"){a.attack-=.25;a.control-=.18;a.guard-=.12;a.lateRisk-=.025;}
 if(d.line==="high"){a.control+=.16;a.attack+=.16;a.guard+=clamp((backPace-oppPace)/35,-.34,.17);if(o.passing==="direct")a.guard-=.28;}
 if(d.line==="deep"){a.attack-=.26;a.control-=.13;a.guard+=.26;if(o.passing==="direct")a.guard+=.09;}
 if(d.passing==="short"){a.control+=.34+clamp((passing-70)*.008,-.15,.13);a.attack-=.14;a.quality+=clamp((passing-67)*.002,-.025,.045);if(o.pressing==="high"){a.control-=clamp((opp.workrate-passing+8)*.012,0,.25);a.quality-=.025;}}
 if(d.passing==="direct"){a.control-=.3;a.attack+=.24+clamp((forwardPace-70)*.012,-.1,.25);a.quality-=.025;if(o.line==="high"){a.quality+=.08;a.attack+=.22;}}
 if(d.width==="wide"){a.attack+=.15+Math.min(wide,4)*.07;a.guard-=.15;a.quality+=wide>=2?.025:-.045;if(o.width==="narrow")a.quality+=.04;}
 if(d.width==="narrow"){a.control+=.12;a.guard+=.13;a.attack-=.10;if(o.width==="wide")a.guard-=.12;}
 if(d.tempo==="fast"){a.attack+=.48;a.control-=.13;a.quality+=clamp((passing-78)*.004,-.07,.04);a.lateRisk+=clamp(.085+(78-physical)*.002,.035,.16);}
 if(d.tempo==="slow"){a.attack-=.38;a.control+=.19;a.quality+=.027;a.lateRisk-=.03;}
 if(d.direction!=="free"){a.control-=.035;a.quality+=d.direction==="center"?clamp((passing-70)*.0015,-.04,.03):wide>=2?.025:-.035;}
 if(d.approach==="possession"){a.control+=.24;a.attack-=.14;a.quality+=.012;}
 if(d.approach==="counter"){a.control-=.20;a.attack+=.18+clamp((forwardPace-70)*.007,-.12,.12);if(o.line==="high")a.quality+=.045;}
 if(d.fullbacks==="stay"){a.guard+=.16;a.attack-=.14;}
 if(d.fullbacks==="overlap"){a.attack+=.19;a.guard-=.18;a.lateRisk+=.04;}
 if(d.pressing==="high"&&d.tempo==="fast")a.lateRisk+=.045;
 return {...a,lateRisk:clamp(a.lateRisk,-.05,.38),quality:clamp(a.quality,-.2,.2)};}
 function summary(d){const t=normalize(d);return Object.entries(GROUPS).map(([k,g])=>g.label+" "+g.options[t[k]][0]).join(" · ");}
 root.FIFOSTactics={GROUPS,DEFAULT,normalize,effects,summary,counterPreset,isCounterPreset};
})(globalThis);
