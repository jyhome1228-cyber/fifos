"use strict";
// Shared fictional player profiles. Existing authored values win; missing values are generated deterministically by player ID.
(function(root){
 const countries=Object.freeze({"Algeria":"알제리","Argentina":"아르헨티나","Austria":"오스트리아","Belgium":"벨기에","Brazil":"브라질","Cameroon":"카메룬","Chile":"칠레","Colombia":"콜롬비아","Croatia":"크로아티아","Czech Republic":"체코","Czechia":"체코","DR Congo":"콩고민주공화국","Denmark":"덴마크","Egypt":"이집트","England":"잉글랜드","France":"프랑스","Germany":"독일","Ghana":"가나","Hungary":"헝가리","Ireland":"아일랜드","Italy":"이탈리아","Ivory Coast":"코트디부아르","Jamaica":"자메이카","Japan":"일본","Mali":"말리","Mexico":"멕시코","Morocco":"모로코","Netherlands":"네덜란드","Nigeria":"나이지리아","Norway":"노르웨이","Poland":"폴란드","Portugal":"포르투갈","Scotland":"스코틀랜드","Senegal":"세네갈","Serbia":"세르비아","Slovakia":"슬로바키아","South Korea":"대한민국","Spain":"스페인","Sweden":"스웨덴","Switzerland":"스위스","Tunisia":"튀니지","Turkey":"튀르키예","Uruguay":"우루과이","Wales":"웨일스","Guinea":"기니","Lebanon":"레바논"});
 const homes=Object.freeze({ENG:"England",FRA:"France",GER:"Germany",ITA:"Italy",ESP:"Spain"});
 const pools={
  ENG:["Scotland","Wales","Ireland","France","Netherlands","Belgium","Portugal","Germany","Nigeria","Ghana","Jamaica","Senegal","Brazil","Argentina","Denmark","Norway"],
  FRA:["Belgium","Switzerland","Morocco","Algeria","Tunisia","Senegal","Mali","Cameroon","Ivory Coast","DR Congo","Portugal","Spain","Brazil","Netherlands","Guinea"],
  GER:["Austria","Switzerland","Netherlands","Belgium","Denmark","Poland","Czechia","Croatia","Turkey","France","Japan","Sweden","Norway","Serbia"],
  ITA:["Argentina","Brazil","France","Croatia","Serbia","Switzerland","Austria","Spain","Portugal","Uruguay","Morocco","Poland","Algeria"],
  ESP:["Portugal","France","Argentina","Brazil","Uruguay","Colombia","Chile","Morocco","Mexico","Belgium","Germany","Netherlands"]
 };
 // These are fictional identity choices, not conclusions drawn from portraits.
 const nationalityOverrides={"ENG2-F-03":"Ghana"};
 const bounds={GK:[184,200],CB:[181,196],LB:[167,186],RB:[167,186],CDM:[173,192],CM:[168,187],CAM:[166,187],LM:[166,186],RM:[166,186],LW:[165,186],RW:[165,186],ST:[174,196],CF:[171,193]};
 function hash(s){let h=2166136261;for(let i=0;i<s.length;i++){h=Math.imul(h^s.charCodeAt(i),16777619)}return h>>>0}
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
 const pick=(id,key,min,max)=>min+hash(id+"|"+key)%(max-min+1);
 const finite=(v)=>typeof v==="number"&&Number.isFinite(v);
 const score=(v)=>clamp(Math.round(v),1,99);
 function country(p,leagueId){
  if(typeof p.nationality==="string"&&p.nationality.trim())return p.nationality;
  if(Object.hasOwn(nationalityOverrides,p.id))return nationalityOverrides[p.id];
  const code=String(leagueId||p.id||"").slice(0,3),home=homes[code],pool=pools[code];
  if(!home||!pool)return "";
  return pick(p.id,"nationality",0,99)<64?home:pool[pick(p.id,"foreign-country",0,pool.length-1)];
 }
 function enrich(p,leagueId){
  if(!p||typeof p.id!=="string"||!p.id)return p;
  const [min,max]=bounds[p.position]||[169,191],height=finite(p.heightCm)&&p.heightCm>0?p.heightCm:finite(p.height)&&p.height>0?Math.round(p.height<3?p.height*100:p.height):pick(p.id,"height",min,max);
  const build=(p.position==="GK"||p.position==="CB"||p.position==="ST")?24:22.2;
  const weight=finite(p.weightKg)&&p.weightKg>0?p.weightKg:finite(p.weight)&&p.weight>0?p.weight:clamp(Math.round((height/100)**2*(build+pick(p.id,"build",-12,14)/10)),54,105);
  const stats=p.stats||{},age=finite(p.age)?p.age:25,ovr=finite(p.overall)?p.overall:70,physical=finite(stats.physical)?stats.physical:ovr;
  const stamina=finite(stats.stamina)?stats.stamina:finite(p.stamina)?p.stamina:score(.55*physical+.45*ovr+(p.position==="GK"?-7:0)+(age>32?-Math.min(8,age-32):0)+pick(p.id,"stamina",-6,7));
  const leadership=finite(stats.leadership)?stats.leadership:finite(p.leadership)?p.leadership:score(36+ovr*.32+clamp(age-18,0,20)*1.3+pick(p.id,"leadership",-10,10));
  return {...p,heightCm:height,weightKg:weight,nationality:country(p,leagueId),stats:{...stats,stamina,leadership}};
 }
 function enrichLeague(d){return {...d,teams:d.teams.map(t=>({...t,players:t.players.map(p=>enrich(p,d.league.id))}))};}
 function nationalityLabel(v){return v&&Object.hasOwn(countries,v)?countries[v]:v||"미등록"}
 root.FORZAPlayerProfiles=Object.freeze({enrich,enrichLeague,nationalityLabel});
})(globalThis);
