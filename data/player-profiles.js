"use strict";
// Shared fictional player profiles. Authored identities win; curated additions are explicit and keyed by player ID.
(function(root){
 const countries=Object.freeze({"Panama":"파나마","Algeria":"알제리","Argentina":"아르헨티나","Austria":"오스트리아","Belgium":"벨기에","Brazil":"브라질","Bulgaria":"불가리아","Cameroon":"카메룬","Chile":"칠레","Colombia":"콜롬비아","Croatia":"크로아티아","Czech Republic":"체코","Czechia":"체코","DR Congo":"콩고민주공화국","Denmark":"덴마크","Egypt":"이집트","England":"잉글랜드","France":"프랑스","Gabon":"가봉","Germany":"독일","Ghana":"가나","Hungary":"헝가리","Ireland":"아일랜드","Italy":"이탈리아","Ivory Coast":"코트디부아르","Jamaica":"자메이카","Japan":"일본","Mali":"말리","Mexico":"멕시코","Morocco":"모로코","Netherlands":"네덜란드","Nigeria":"나이지리아","Norway":"노르웨이","Poland":"폴란드","Portugal":"포르투갈","Scotland":"스코틀랜드","Senegal":"세네갈","Serbia":"세르비아","Slovakia":"슬로바키아","South Korea":"대한민국","Spain":"스페인","Sweden":"스웨덴","Switzerland":"스위스","Tunisia":"튀니지","Turkey":"튀르키예","Uruguay":"우루과이","Wales":"웨일스","Guinea":"기니","Lebanon":"레바논","Albania":"알바니아","Bosnia and Herzegovina":"보스니아 헤르체고비나","Burkina Faso":"부르키나파소","Costa Rica":"코스타리카","Ecuador":"에콰도르","Finland":"핀란드","Gambia":"감비아","Greece":"그리스","Iceland":"아이슬란드","Kenya":"케냐","Liberia":"라이베리아","Luxembourg":"룩셈부르크","Monaco":"모나코","Northern Ireland":"북아일랜드","Peru":"페루","Romania":"루마니아","Slovenia":"슬로베니아","South Africa":"남아프리카공화국","Trinidad and Tobago":"트리니다드 토바고","Ukraine":"우크라이나","Vietnam":"베트남","Montenegro":"몬테네그로","Cape Verde":"카보베르데","Paraguay":"파라과이","Venezuela":"베네수엘라"});
 // These are authored fictional biographies, not nationality predictions from names or photographs.
 // Legacy squads lacked a nationality field. Each entry is pinned to the existing player ID.
 // Do not assign a random foreign country to future missing identities.
 const codes=Object.freeze({"EN":"England","CO":"Colombia","ES":"Spain","SC":"Scotland","KR":"South Korea","FR":"France","DK":"Denmark","SN":"Senegal","GH":"Ghana","CZ":"Czechia","BR":"Brazil","IT":"Italy","PT":"Portugal","AR":"Argentina","JP":"Japan","JM":"Jamaica","SE":"Sweden","NO":"Norway","NG":"Nigeria","WA":"Wales","TN":"Tunisia","IE":"Ireland","MA":"Morocco","DZ":"Algeria","GN":"Guinea","HR":"Croatia","HU":"Hungary","SK":"Slovakia","GM":"Gambia","PL":"Poland","EG":"Egypt","ML":"Mali","BE":"Belgium","TR":"Turkey","IS":"Iceland","FI":"Finland","NL":"Netherlands","VN":"Vietnam","CD":"DR Congo","MX":"Mexico","KE":"Kenya","RO":"Romania","UA":"Ukraine","ZA":"South Africa","AL":"Albania","CM":"Cameroon","CI":"Ivory Coast","GR":"Greece","CL":"Chile","RS":"Serbia","DE":"Germany"});
 const legacyRows={
  "ENG1-A":"EN CO EN ES EN EN EN SC KR EN EN FR KR DK SN GH CZ BR",
  "ENG1-B":"IT PT DK EN FR ES EN BR FR EN EN AR SC FR JP EN SN FR",
  "ENG1-C":"SC EN JM SN JM EN EN NO FR SE FR FR EN SN EN SC EN EN",
  "ENG1-D":"EN ES AR EN SE EN JM EN SN PT SE HR IT EN IT EN SC EN",
  "ENG1-E":"CO EN ES SC KR EN EN IT WA EN EN JP EN EN NG SN WA BR",
  "ENG1-F":"FR TN JP EN EN ES SN SC EN MA DK EN IE CZ FR IE DZ SC",
  "ENG1-G":"SE SE NO EN EN NO EN GN EN JP BR PT SN CZ SC EN EN SN",
  "ENG1-H":"JM CZ EN ES WA SN EN IT EN EN EN HR GH EN NG JM PT EN",
  "ENG1-I":"FR TN IT AR PT FR FR EN PT ES SC SE KR IE FR EN EN RS",
  "ENG1-J":"GM CO EN SN KR FR IE SN EN JP SE FR SE EN SN DK HR EN",
  "ENG1-K":"AR FR EN KR PT BR EN EN EN IT ES KR EN EG GH IT EN FR",
  "ENG1-L":"SE BR IT EN ES EN EN FR PT DK IT KR AR BR SE EN EN SE",
  "ENG1-M":"EN IT PL DK EN SN PL JP EN EN KR EN NO AR KR KR FR RS",
  "ENG1-N":"KR HU SE HR FR SK FR EN EN PL FR SC CZ EN EN DK SN FR",
  "ENG1-O":"EN EN EN JM EN PT NO PT EN MA TN GN FR EN KR KR SC EN",
  "ENG1-P":"AR KR EN EN SC EN PL JP EN WA EN EN GH EN EN SC ES PT",
  "ENG1-Q":"PT EN KR ES NG ES HR PT MA SN SC MA PL SE EN EN ES MA",
  "ENG1-R":"EN DZ IT ES KR DZ FR HR EN TN PT NG FR PT GN ES IE GH",
  "ENG1-S":"FR SC EN EN EN EN EN EN ML SE EN IT SC ES EN FR EN CO",
  "ENG1-T":"MA EN EN FR EN FR EN KR FR EN ES SN IE EN FR FR EN MA",
  "ENG2-A":"IE SC TR JP GH DK BR MA IE PL SN ES NO KR AR EN TN FR",
  "ENG2-B":"EN SE NG ES KR WA PT SN HR DE EN AR EN JP MA FR UA BR",
  "ENG2-C":"SC CI PT KR IS TN EN CO FI GH IT JP ES NL DZ IE NG BR",
  "ENG2-D":"SE CD CO VN EN MA GH PL IT CO NO TR NG KR IE SN CZ BR",
  "ENG2-E":"EN BE EG VN SC SN ES HR FR IE PT NG TR JP MA SE GH KR",
  "ENG2-F":"EN CZ GH ES DE KR EN FR CO SK NG TN IE JP BR WA SN PT",
  "ENG2-G":"SC MA NG JP NL BR WA SN IT GH SK MA KR IE CO EN NO TR",
  "ENG2-H":"IE GH PL PT JP EN CO SN DK MA SC NG RS KR JM CL WA DZ",
  "ENG2-I":"WA ZA CZ EG JP SC BR GH SE NL SN EN ES KR AL JM EN AR",
  "ENG2-J":"EN CI NO JP DZ IE BR DK PT FR EN MA KR NL GH RS AR FR",
  "ENG2-K":"FI CD EN TR KR SC SN MX FR KE SE EN IT VN PL CL NG WA",
  "ENG2-L":"EN BE NG JP HR MA SC GH CL PL CI DK PT KR IE CO JM WA",
  "ENG2-M":"RO SN DK KR PT EN DZ NG FI GH NL EN ES JP RS JM ES SC",
  "ENG2-N":"RS EN NG KR MA NL JM AR WA CM CZ SC JP GH TR DZ NO BR",
  "ENG2-O":"SC GH CZ JP CO IE FR PT IS MA EN NG KR NL TR JM BR WA",
  "ENG2-P":"DE GH CZ KR DZ EN JM CL NO NG IE BR JP NL TN SN HR EN",
  "ENG2-Q":"EN CD SE KR ES SC JM PT WA SN NO TR JP GH IE BR BE MA",
  "ENG2-R":"EN SN DK SC PT IE JM HR WA GH EN NO FR BE BR NG SC RS",
  "ENG2-S":"WA GH EN RS IE PT FR EN SC DK JM NL ES EN PL BR NG FR",
  "ENG2-T":"EN SN HR EN WA IT NL SC FR NO EN PL ES IE GR BE NG AR",
  "ENG2-U":"EN SC GH BE SC ES JM IE FR IS FR EN PT WA RS NG AR SE",
  "ENG2-V":"EN GH DK IE WA JP FR EN PT SC NG NL EN HR ES BE BR SE",
  "ENG2-W":"EN NG SC FR IE ES JM EN NL DE GH PL EN WA HR BE BR NO",
  "ENG2-X":"SC EN SN DK WA NL FR IE ES EN JM NO IT EN RS GH BR BE",
  "FRA1-A":"FR FR SN FR DZ FR PT FR MA FR FR GN FR FR TN FR ML BR FR SN FR DZ FR FR FR BE GN",
  "FRA1-B":"FR SN FR TN FR SN FR FR JP FR DZ TN FR IT FR FR ML BR FR FR DZ FR DZ BE FR FR FR",
  "FRA1-C":"FR ML FR MA FR SN PT FR FR FR DZ SN FR IT TN FR SN PT FR BE FR FR MA FR FR FR ML",
 };
 const nationalityChoices=Object.freeze(Object.fromEntries(Object.entries(legacyRows).flatMap(([team,row])=>row.split(" ").map((code,i)=>[team+"-"+String(i+1).padStart(2,"0"),codes[code]]))));
 // Specific fictional biography revision requested during profile QA. Keep the original ID, face, club and OVR.
 const ageCorrections=Object.freeze({"ENG1-N-18":{previous:23,age:34}});
 const referenceDate="2026-12-23";
 const bounds={GK:[184,200],CB:[181,196],LB:[167,186],RB:[167,186],CDM:[173,192],CM:[168,187],CAM:[166,187],LM:[166,186],RM:[166,186],LW:[165,186],RW:[165,186],ST:[174,196],CF:[171,193]};
 function hash(s){let h=2166136261;for(let i=0;i<s.length;i++){h=Math.imul(h^s.charCodeAt(i),16777619)}return h>>>0}
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
 const pick=(id,key,min,max)=>min+hash(id+"|"+key)%(max-min+1);
 const finite=(v)=>typeof v==="number"&&Number.isFinite(v);
 const score=(v)=>clamp(Math.round(v),1,99);
 function country(p){
  if(typeof p.nationality==="string"&&p.nationality.trim())return p.nationality.trim();
  return nationalityChoices[p.id]||"";
 }
 function validDate(v){if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;}
 function ageAt(birthDate,date=referenceDate){
  if(!validDate(birthDate)||!validDate(date)||date<birthDate)return null;
  return Number(date.slice(0,4))-Number(birthDate.slice(0,4))-(date.slice(5)<birthDate.slice(5)?1:0);
 }
 function makeBirthday(id,age,date){
  const month=String(pick(id,"birth-month",1,12)).padStart(2,"0"),day=String(pick(id,"birth-day",1,28)).padStart(2,"0"),md=month+"-"+day;
  return (Number(date.slice(0,4))-age-(md>date.slice(5)?1:0))+"-"+md;
 }
 function profileDate(career,league){
  if(validDate(career?.gameDate))return career.gameDate;
  const ref=validDate(league?.ageReferenceDate)?league.ageReferenceDate:referenceDate,season=String(career?.season||"").match(/^(\d{4})\/\d{2}$/);
  if(!season)return ref;
  const d=season[1]+ref.slice(4);return validDate(d)?d:season[1]+"-12-23";
 }
 function profileAge(p,date=referenceDate){return ageAt(p.birthDate,date)??(Number.isInteger(p.age)?p.age:null);}
 const footLabels=Object.freeze({R:"오른발",L:"왼발",B:"양발"});
 function preferredFoot(p){
  if(Object.hasOwn(footLabels,p.preferredFoot))return p.preferredFoot;
  if(p.preferredFoot==="Right"||p.preferredFoot==="오른발")return "R";
  if(p.preferredFoot==="Left"||p.preferredFoot==="왼발")return "L";
  if(p.preferredFoot==="Both"||p.preferredFoot==="양발")return "B";
  const roll=pick(p.id,"preferred-foot",0,99),left=["LB","LM"].includes(p.position)?65:["RB","RM"].includes(p.position)?12:24;
  return roll<7?"B":roll<7+left?"L":"R";
 }
 function enrich(p,leagueId,date=referenceDate){
  if(!p||typeof p.id!=="string"||!p.id)return p;
  if(!validDate(date))date=referenceDate;
  const correction=ageCorrections[p.id],sourceAge=correction&&p.age===correction.previous&&!validDate(p.birthDate)?correction.age:p.age;
  const birthDate=validDate(p.birthDate)?p.birthDate:Number.isInteger(sourceAge)&&sourceAge>=17&&sourceAge<=45?makeBirthday(p.id,sourceAge,date):null;
  const resolvedAge=ageAt(birthDate,date)??(Number.isInteger(sourceAge)?sourceAge:null);
  const [min,max]=bounds[p.position]||[169,191],height=finite(p.heightCm)&&p.heightCm>0?p.heightCm:finite(p.height)&&p.height>0?Math.round(p.height<3?p.height*100:p.height):pick(p.id,"height",min,max);
  const build=(p.position==="GK"||p.position==="CB"||p.position==="ST")?24:22.2;
  const weight=finite(p.weightKg)&&p.weightKg>0?p.weightKg:finite(p.weight)&&p.weight>0?p.weight:clamp(Math.round((height/100)**2*(build+pick(p.id,"build",-12,14)/10)),54,105);
  const stats=p.stats||{},age=resolvedAge??25,ovr=finite(p.overall)?p.overall:70,physical=finite(stats.physical)?stats.physical:ovr;
  const stamina=finite(stats.stamina)?stats.stamina:finite(p.stamina)?p.stamina:score(.55*physical+.45*ovr+(p.position==="GK"?-7:0)+(age>32?-Math.min(8,age-32):0)+pick(p.id,"stamina",-6,7));
  const leadership=finite(stats.leadership)?stats.leadership:finite(p.leadership)?p.leadership:score(36+ovr*.32+clamp(age-18,0,20)*1.3+pick(p.id,"leadership",-10,10));
  return {...p,...(resolvedAge!==null?{age:resolvedAge}:{}),...(birthDate?{birthDate}:{}),heightCm:height,weightKg:weight,preferredFoot:preferredFoot(p),nationality:country(p),stats:{...stats,stamina,leadership}};
 }
 function enrichLeague(d){return {...d,teams:d.teams.map(t=>({...t,players:t.players.map(p=>enrich(p,d.league.id,d.league.ageReferenceDate))}))};}
 function nationalityLabel(v){return v&&Object.hasOwn(countries,v)?countries[v]:v||"미등록"}
 function profileNote(p){
  if(!p?.profileEra)return "";
  const era=p.profileEra,details=[];
  if(era.basis==="historical-legend")return "전성기 재현 설정 · 경기 능력치는 전성기 기준";
  if(Number.isInteger(era.archiveBirthYear))details.push("원본 출생연도 "+era.archiveBirthYear+"년");
  if(Number.isInteger(era.archiveReferenceYear))details.push("재현 시점 "+era.archiveReferenceYear+"년");
  return "게임 내 전성기 재현 설정"+(details.length?" · "+details.join(" · "):"");
 }
 function facts(p,date=referenceDate){
  const age=profileAge(p,date),unknown="미등록";
  return [["나이",age===null?unknown:age+"세"],[p.profileEra&&p.profileEra.basis!=="historical-legend"?"게임 생년월일":"생년월일",validDate(p.birthDate)?p.birthDate.replace(/-/g,"."):unknown],["국적",nationalityLabel(p.nationality)],["주발",footLabels[p.preferredFoot]||unknown],["키",finite(p.heightCm)?p.heightCm+" cm":unknown],["몸무게",finite(p.weightKg)?p.weightKg+" kg":unknown],["주 포지션",p.position||unknown],["부 포지션",(p.secondaryPositions||[]).filter(Boolean).join(" · ")||"없음"]];
 }
 root.FORZAPlayerProfiles=Object.freeze({enrich,enrichLeague,nationalityLabel,ageAt,profileAge,profileDate,facts,profileNote,referenceDate,nationalityChoices});
})(globalThis);
