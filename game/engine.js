"use strict";
(function(root){
 const VERSION=1, SAVE_KEY="fifos.careers.v1";
 const FILES=["england-division-1","england-division-2","england-division-3","england-division-4","germany-division-1","germany-division-2","germany-division-3","germany-division-4","france-division-1","france-division-2","france-division-3","france-division-4","italy-division-1","italy-division-2","italy-division-3","italy-division-4","netherlands-division-1"];
 const NAMES={ENG1:"잉글랜드 1부 리그",ENG2:"잉글랜드 2부 리그",ENG3:"크라운 리그 원",ENG4:"크라운 리그 투",GER1:"마이스터리가",GER2:"마이스터리가 2",GER3:"마이스터리가 3",GER4:"마이스터리가 4",FRA1:"리그 루아얄",FRA2:"리그 루아얄 2",FRA3:"리그 루아얄 3",FRA4:"리그 루아얄 4",ITA1:"세리에 프리마",ITA2:"세리에 세콘다",ITA3:"세리에 테르차",ITA4:"세리에 콰르타",NED1:"네덜란드 1부 리그"};
 const COUNTRIES={ENG:"잉글랜드",GER:"독일",FRA:"프랑스",ITA:"이탈리아",NED:"네덜란드"};
 // World-simulation release switch. Career selection is controlled separately.
 const SPAIN_ENABLED=true;
 if(SPAIN_ENABLED){
  FILES.push("spain-division-1","spain-division-2");
  Object.assign(NAMES,{ESP1:"리가 레알",ESP2:"리가 레알 2"});
  COUNTRIES.ESP="스페인";
 }
 // AI leagues remain registered for world tables, cups, player directory and existing saves.
 const CAREER_COUNTRIES=Object.freeze(["ENG","GER","FRA","ITA"]);
 const isCareerCountry=code=>CAREER_COUNTRIES.includes(code);
 const CAREER_LEAGUE_IDS=Object.freeze(Object.keys(NAMES).filter(id=>isCareerCountry(id.slice(0,3))));
 function world(raw){return raw.filter(d=>Object.hasOwn(NAMES,d.league.id)).map(d=>({...d.league,nameKo:NAMES[d.league.id]||d.league.nameKo,teams:d.teams,ready:d.teams.length===d.league.teamCount&&d.teams.every(t=>Array.isArray(t.players)&&t.players.length>=11&&Array.isArray(t.startingXI)&&t.startingXI.length===11&&new Set(t.startingXI).size===11&&t.startingXI.every(id=>t.players.some(p=>p.id===id)))}));}
 function schedule(ids){if(ids.length<2||new Set(ids).size!==ids.length)throw Error("invalid team list");const rotation=[...ids];if(rotation.length%2)rotation.push(null);const n=rotation.length,first=[];for(let r=0;r<n-1;r++){for(let i=0;i<n/2;i++){let a=rotation[i],b=rotation[n-1-i];if(a&&b){if((r+i)%2)[a,b]=[b,a];first.push({round:r+1,home:a,away:b})}}rotation.splice(1,0,rotation.pop())}return [...first,...first.map(f=>({round:f.round+n-1,home:f.away,away:f.home}))];}
 // Validate new manager names at both the form and the career creation boundary.
 const NAME_LENGTH_MESSAGE="감독 이름을 1~24자로 입력하세요.", NAME_PROFANITY_MESSAGE="비속어가 포함된 이름은 사용할 수 없습니다.";
 const KO_BLOCKED=["씨발","시발","씨팔","시팔","쌔발","쒸발","씨바","시바","씨벌","쉬발","쉬바","십새","씹","좆","좃","좇같","졷","젖같","존나","존니","존내","좐나","개같","개년","개놈","썅","개새끼","개세끼","개색끼","개쉐끼","새끼","새키","새퀴","병신","빙신","븅신","벙신","븅쉰","미친놈","미친년","미친새","지랄","지럴","쥐랄","꺼져","엿먹","년놈","창녀","걸레년","호로새","보지","자지","고추새끼","섹스","쌍년","쌍놈","쌍욕","씹년","씹놈","느금마","니애미","니엄마","애미뒤","애비뒤","패드립","뻐큐","빠큐","퍽큐","퍽유","꺼지라","엠창"];
 const CHO="ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ", JUNG="ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ", JONG=" ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ";
 function koreanLetters(value){return Array.from(value.normalize("NFD")).map(c=>{const n=c.codePointAt(0);return n>=0x1100&&n<=0x1112?CHO[n-0x1100]:n>=0x1161&&n<=0x1175?JUNG[n-0x1161]:n>=0x11a8&&n<=0x11c2?JONG[n-0x11a7]:c;}).join("");}
 const KO_JAMO=KO_BLOCKED.map(koreanLetters), KO_SHORT=new Set(["ㅅㅂ","ㅆㅂ","ㅂㅅ","ㅄ","ㅈㄹ","ㅈㄴ","ㄱㅅㄲ","ㅁㅊ","ㅆㅂㄹ","ㅅㅂㄹ","ㅅㅂㄴ","ㅂㅅㅅㄲ","ㄴㄱㅁ"]);
 // Strong English insults are matched across separators; ambiguous short words only as whole names/tokens.
 const EN_STRONG=/(?:fuck|f+u+c+k+|fuk+|fuc+k*|f+u+k+|phuck|motherf|bullshit|horseshit|shithead|shithole|dipshit|bitch|bastard|asshole|arsehole|douchebag|cockhead|dickhead|pussy|whore|slut|retard|nigg(?:er|a)|faggot|fagget|kike|chink|spic|wanker|twat|jackass|dumbass|suckmy|killall|shutthefuck)/;
 const EN_TOKEN=/^(?:shit|shite|cunt|fck|ass|arse|prick|fag|wtf|stfu|ffs)$/;
 const EN_WHOLE=/^(?:shit|shite|cunt|fck|ass|arse|dick|cock|prick|fag|wtf|stfu|ffs|fml|douche|screwyou|damn|hell|bitch|b1tch)$/;
 function managerNameError(value){
  const name=String(value??"").trim();if(!name||name.length>24)return NAME_LENGTH_MESSAGE;
  const normalized=name.normalize("NFKC").toLowerCase().replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g,"");
  const letters=koreanLetters(normalized), korean=letters.replace(/[^\p{L}\p{N}]/gu,"");
  const stripped=korean.replace(/\p{N}/gu,"");
  const variants=[korean,stripped,stripped.replace(/([ㄱ-ㅎㅏ-ㅣ])\1+/g,"$1")];
  if(KO_JAMO.some(word=>variants.some(v=>v.includes(word)))||KO_SHORT.has(korean)||letters.split(/[^\p{L}\p{N}]+/u).some(v=>KO_SHORT.has(v)))return NAME_PROFANITY_MESSAGE;
  const english=normalized.normalize("NFKD").replace(/\p{M}/gu,"").replace(/[0134578@$!|]/g,c=>({"0":"o","1":"i","3":"e","4":"a","5":"s","7":"t","8":"b","@":"a","$":"s","!":"i","|":"i"})[c]);
  const compact=english.replace(/[^a-z]/g,""), collapsed=compact.replace(/([a-z])\1{2,}/g,"$1");
  if(EN_STRONG.test(compact)||EN_STRONG.test(collapsed)||EN_WHOLE.test(compact)||[...english.split(/[^a-z]+/),...normalized.split(/[^a-z]+/)].some(v=>EN_TOKEN.test(v)))return NAME_PROFANITY_MESSAGE;
  return "";
 }
 function createCareer(manager,league,club,id){manager=String(manager??"").trim();const nameError=managerNameError(manager);if(nameError)throw Error(nameError);if(!league?.ready||!league.teams.some(t=>t.id===club))throw Error("아직 시작할 수 없는 리그입니다.");const career={version:VERSION,legacyWinTickets:0,franceCupExpanded:true,italyCupTierCount:4,germanyCupTierCount:4,id,manager,season:"2026/27",leagueId:league.id,clubId:club,round:1,createdAt:new Date().toISOString(),fixtures:schedule(league.teams.map(t=>t.id))};if(root.FIFOSReferees)career.fixtures=career.fixtures.map(f=>root.FIFOSReferees.attach(career,f));root.FIFOSGrowth?.initialize?.(career);return career;}
 function validSave(s){return s&&s.version===VERSION&&typeof s.id==="string"&&typeof s.manager==="string"&&s.manager.length<=24&&typeof s.leagueId==="string"&&typeof s.clubId==="string"&&Array.isArray(s.fixtures)&&s.fixtures.every(f=>Number.isInteger(f.round)&&typeof f.home==="string"&&typeof f.away==="string"&&f.home!==f.away);}
 // Lossless dictionary encoding of repeated JSON string tokens. Legacy JSON remains readable.
 const PREFIX="FIFOSPACK1\n",MARK="\u0001";
 // JSON.stringify is the only producer here. Walk the quoted strings
 // without allocating a RegExp result array for every repeated field.
 // Keep the next escape index so we scan long backslash-free runs once.
 function visitTokens(source,visit){
  let escaped=source.indexOf("\\"),start=source.indexOf('"');
  while(start!==-1){
   let end=source.indexOf('"',start+1);
   while(escaped!==-1&&escaped<end){
    // An escaped backslash consumes another backslash; an escaped
    // double quote cannot end a string.
    if(escaped+1===end)end=source.indexOf('"',end+1);
    escaped=source.indexOf("\\",escaped+2);
   }
   if(end===-1)throw Error("저장 문자열 손상");
   if(end-start>=4)visit(start,end+1);
   start=source.indexOf('"',end+1);
  }
 }
 // Limit live replacement fragments regardless of season length.
 function tokenSink(source,start=0){
  const blocks=[],batch=[];
  return {
   put(from,to,value){
    batch.push(source.slice(start,from),value);start=to;
    if(batch.length===2048){blocks.push(batch.join(""));batch.length=0;}
   },
   finish(){
    batch.push(source.slice(start));
    blocks.push(batch.join(""));
    return blocks.join("");
   }
  };
 }
 function packTokens(json,map){
  const output=tokenSink(json);
  visitTokens(json,(from,to)=>{
   const token=map.get(json.slice(from,to));
   if(token!==undefined)output.put(from,to,token);
  });
  return output.finish();
 }
 function encode(records){return encodeJson(JSON.stringify(records));}
 function encodeJson(json){
  if(json.length<10000)return json;
  const counts=new Map(),ranked=[];
  visitTokens(json,(from,to)=>{
   const v=json.slice(from,to);
   counts.set(v,(counts.get(v)||0)+1);
  });
  counts.forEach((n,v)=>{
   const score=(v.length-2)*n-v.length-6;
   if(score>0)ranked.push({v,score});
  });
  counts.clear();
  ranked.sort((a,b)=>b.score-a.score||a.v.localeCompare(b.v));
  const dictionary=ranked.slice(0,2048).map(x=>x.v);
  const map=new Map(dictionary.map((v,i)=>[v,MARK+String.fromCharCode(256+i)])),packed=PREFIX+JSON.stringify(dictionary)+"\n"+packTokens(json,map);
  return packed.length<json.length?packed:json;
 }
 function packetHeader(raw){
  const split=raw.indexOf("\n",PREFIX.length);
  if(split<0)throw Error("저장 압축 데이터 손상");
  const dictionary=JSON.parse(raw.slice(PREFIX.length,split));
  if(!Array.isArray(dictionary)||dictionary.length>2048||dictionary.some(v=>typeof v!=="string"))throw Error("저장 압축 사전 손상");
  return {split,dictionary};
 }
 // Compare the complete decoded text directly to the previous career. Avoid
 // allocating another decompressed season and hundreds of thousands of
 // replacement fragments just to test equality. Mismatches still use the
 // regular parser for older formats, migrations and multiple save slots.
 function matchesPacket(raw,json){
  if(!raw.startsWith(PREFIX))return raw===json;
  const {split,dictionary}=packetHeader(raw);
  let j=0;
  for(let i=split+1;i<raw.length;i++){
   const code=raw.charCodeAt(i);
   if(code!==MARK.charCodeAt(0)){
    if(code!==json.charCodeAt(j++))return false;
    continue;
   }
   const token=dictionary[raw.charCodeAt(++i)-256];
   if(token===undefined)throw Error("저장 압축 토큰 손상");
   if(!json.startsWith(token,j))return false;
   j+=token.length;
  }
  return j===json.length;
 }
 function decode(raw){
  if(!raw.startsWith(PREFIX))return raw;
  const {split,dictionary}=packetHeader(raw);
  const output=tokenSink(raw,split+1);
  for(let i=raw.indexOf(MARK,split+1);i!==-1;i=raw.indexOf(MARK,i+2)){
   const v=dictionary[raw.charCodeAt(i+1)-256];
   if(v===undefined)throw Error("저장 압축 토큰 손상");
   output.put(i,i+2,v);
  }
  return output.finish();
 }
 function read(storage){
  // The account adapter already has the slots in memory. Still parse a
  // detached JSON snapshot, without packing and unpacking all three slots.
  if(typeof storage.readCareersJson==="function")return parseRecords(storage.readCareersJson());
  const raw=storage.getItem(SAVE_KEY);
  return raw?parseRecords(decode(raw)):[];
 }
 function storeRecords(storage,records,readback){
  const json=JSON.stringify(records),packed=encodeJson(json);
  storage.setItem(SAVE_KEY,packed);
  // Synchronous postmatch refresh only. Check the actual bytes again so a
  // concurrent tab or an account change wins. No season cache survives it.
  if(readback)return current=>{
   if(current!==storage)return read(current);
   const raw=current.getItem(SAVE_KEY);
   return raw===packed?parseRecords(json):raw?parseRecords(decode(raw)):[];
  };
 }
 function parseRecords(json){const arr=JSON.parse(json);if(!Array.isArray(arr)||!arr.every(validSave))throw Error("저장 데이터가 손상되었거나 지원하지 않는 버전입니다.");// Freeze win tickets earned under the original pricing on first load.
 for(const c of arr)if(c.legacyWinTickets===undefined)c.legacyWinTickets=c.fixtures.filter(f=>Number.isInteger(f.homeGoals)&&Number.isInteger(f.awayGoals)&&((f.home===c.clubId&&f.homeGoals>f.awayGoals)||(f.away===c.clubId&&f.awayGoals>f.homeGoals))).length;
 for(const c of arr)if(root.ClubDesk&&Object.values(c.contracts||{}).some(x=>x?.expired||x?.years===0))c.discipline=root.ClubDesk.contractDiscipline(c);
 return arr;}
 function write(storage,career){if(!validSave(career))throw Error("저장할 수 없는 커리어입니다.");const nameError=managerNameError(career.manager);if(nameError)throw Error(nameError);const existing=read(storage);if(existing.some(s=>s.id===career.id))throw Error("이미 존재하는 커리어입니다.");storage.setItem(SAVE_KEY,encode([...existing,career]));}
 function persist(storage,previous,next,transition=false,appointment=false,readback=false){if(!validSave(previous)||!validSave(next)||previous.id!==next.id||previous.manager!==next.manager||(!appointment&&previous.clubId!==next.clubId)||(!transition&&(previous.leagueId!==next.leagueId||previous.season!==next.season)))throw Error("커리어 저장 상태가 일치하지 않습니다.");
  // The cloud adapter can update one slot with the same stale-write,
  // account and pending-revision guards. Do not encode/decode all three
  // seasons twice per match. Preserve the detached, normalised snapshot
  // the previous setItem + read path stored, even if gameplay mutates next.
  if(typeof storage.updateCareer==="function"){
   root.FIFOSGrowth?.initialize?.(next,previous);
   const snapshot=parseRecords(JSON.stringify([next]))[0];
   storage.updateCareer(previous,snapshot);
   return;
  }
  // A canonical one-slot local save can be compared exactly without
  // parsing its entire season and stringifying it again. Fall through
  // for migrations, legacy JSON formatting and all multi-slot records.
  const raw=storage.getItem(SAVE_KEY);
  if(raw&&previous.legacyWinTickets!==undefined&&
     !(root.ClubDesk&&Object.values(previous.contracts||{}).some(x=>x?.expired||x?.years===0))&&
     matchesPacket(raw,JSON.stringify([previous]))){
   root.FIFOSGrowth?.initialize?.(next,previous);
   return storeRecords(storage,[next],readback);
  }
  const records=raw?parseRecords(decode(raw)):[],idx=records.findIndex(s=>s.id===previous.id);
  if(idx<0||JSON.stringify(records[idx])!==JSON.stringify(previous))throw Error("다른 창에서 커리어가 변경되었습니다. 시작 화면에서 다시 불러오세요.");
  root.FIFOSGrowth?.initialize?.(next,previous);
  records[idx]=next;
  return storeRecords(storage,records,readback);
 }
 function appoint(storage,previous,league,id,world){const next=root.FIFOSJourney.move(previous,league,id,world);persist(storage,previous,next,false,true);return next;}
 function update(storage,previous,next,readback=false){return persist(storage,previous,next,false,false,readback);}
 // Training changes only a small ledger. Reuse the saved compression dictionary,
 // or update the cloud slot directly, without repeatedly encoding the full season.
 function updateGrowth(storage,previous,next){
  if(!validSave(previous)||!validSave(next)||previous.id!==next.id||previous.manager!==next.manager||previous.clubId!==next.clubId||previous.leagueId!==next.leagueId||previous.season!==next.season)throw Error("커리어 저장 상태가 일치하지 않습니다.");
  root.FIFOSGrowth?.initialize?.(next,previous);
  if(typeof storage.updateCareer==="function")return storage.updateCareer(previous,next);
  const raw=storage.getItem(SAVE_KEY),records=read({getItem:()=>raw}),idx=records.findIndex(s=>s.id===previous.id);
  if(idx<0||JSON.stringify(records[idx])!==JSON.stringify(previous))throw Error("다른 창에서 커리어가 변경되었습니다. 시작 화면에서 다시 불러오세요.");
  records[idx]=next;
  let packed;
  if(raw.startsWith(PREFIX)){
   const split=raw.indexOf("\n",PREFIX.length),dictionary=JSON.parse(raw.slice(PREFIX.length,split));
   const map=new Map(dictionary.map((v,i)=>[v,MARK+String.fromCharCode(256+i)]));
   const json=JSON.stringify(records),candidate=raw.slice(0,split+1)+packTokens(json,map);
   packed=candidate.length<json.length?candidate:json;
  }else packed=encode(records);
  storage.setItem(SAVE_KEY,packed);
  return records;
 }
 function advanceSeason(storage,previous,base,extra){const next=root.FIFOSWorldSeason.advance(previous,base,extra);persist(storage,previous,next,true);return next;}
 root.FIFOSCore={appoint,advanceSeason,VERSION,SAVE_KEY,FILES,NAMES,COUNTRIES,CAREER_COUNTRIES,CAREER_LEAGUE_IDS,isCareerCountry,world,schedule,managerNameError,createCareer,validSave,read,write,update,updateGrowth,encode,decode};
})(globalThis);
