"use strict";
(function(root){
 // Fictional officials. The portrait index is the row-major slot in its 3×3 atlas.
 const records=[
  ["RF-01","chief","Martin Ashwell","마틴 애쉬웰","잉글랜드",42],
  ["RF-02","chief","Elena Marcelli","엘레나 마르첼리","이탈리아",39],
  ["RF-03","chief","Lukas Reinfeld","루카스 라인펠트","독일",44],
  ["RF-04","chief","Samuel N'Diavel","사뮈엘 은디아벨","프랑스",38],
  ["RF-05","chief","João Ferreiral","주앙 페레이라우","포르투갈",43],
  ["RF-06","chief","Kazuo Moritani","모리타니 카즈오","일본",41],
  ["RF-07","chief","Camille Delaunay","카미유 들로네","프랑스",40],
  ["RF-08","chief","Daniel Verhoeven","다니엘 페르후번","네덜란드",47],
  ["RF-09","chief","Rachid Belouan","라시드 벨루안","모로코",39],
  ["AR-01","assistant","Olivier Montclair","올리비에 몽클레르","프랑스",35],
  ["AR-02","assistant","Sofia Villareal","소피아 비야레알","스페인",34],
  ["AR-03","assistant","Isaac Mensare","아이작 멘사레","가나",35],
  ["AR-04","assistant","Natsumi Sakuraba","사쿠라바 나츠미","일본",32],
  ["AR-05","assistant","Amir Bouzanel","아미르 부자넬","튀니지",35],
  ["AR-06","assistant","Yvonne Steinauer","이본 슈타이나우어","독일",38],
  ["AR-07","assistant","Matteo Costarini","마테오 코스타리니","이탈리아",43],
  ["AR-08","assistant","Maya Benarous","마야 벤아루스","튀니지",36],
  ["AR-09","assistant","Hiroto Kaneshiro","카네시로 히로토","일본",37]
 ];
 // Ratings are authored gameplay traits (0–100), not attributes of real officials.
 // Chief has final decision; assistants provide small advisory weight.
 const traits=[
  [42,38,40],[83,86,76],[65,52,72],[33,45,30],[58,74,46],[79,67,86],[47,62,55],[28,26,35],[70,79,64],
  [55,48,64],[73,70,78],[36,45,31],[67,54,82],[43,61,49],[85,76,70],[31,32,26],[57,82,58],[76,65,85]
 ];
 const profiles=Object.freeze(records.map(([id,role,name,nameKo,country,age],index)=>Object.freeze({id,role,name,nameKo,country,age,sheet:role==="chief"?"chief":"assistant",index:index%9,fictional:true,traits:Object.freeze({strictness:traits[index][0],warning:traits[index][1],foul:traits[index][2]})})));
 const byId=id=>profiles.find(p=>p.id===id)||null;
 const chief=profiles.filter(p=>p.role==="chief"),assistant=profiles.filter(p=>p.role==="assistant");
 function hash(input){let h=2166136261;for(const c of String(input)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0;}
 function valid(a){return !!a&&a.version===1&&byId(a.chief)?.role==="chief"&&Array.isArray(a.assistants)&&a.assistants.length===2&&new Set(a.assistants).size===2&&a.assistants.every(id=>byId(id)?.role==="assistant");}
 // Assignment is fixture-scoped and deterministic, independent of reload, tactics or simulation mode.
 function assign(career,fixture){
  if(!fixture||!career)return null;
  if(valid(fixture.referees))return fixture.referees;
  const key=[career.leagueId,career.season,fixture.round,fixture.home,fixture.away].join("|");
  const i=hash(key+"|chief")%chief.length,j=hash(key+"|assistant")%assistant.length;
  const k=(j+1+(hash(key+"|second")%(assistant.length-1)))%assistant.length;
  return {version:1,chief:chief[i].id,assistants:[assistant[j].id,assistant[k].id]};
 }
 function crew(career,fixture,storedOnly=false){
  const a=storedOnly?(valid(fixture?.referees)?fixture.referees:null):assign(career,fixture);
  return a?[byId(a.chief),...a.assistants.map(byId)]:[];
 }
 function policy(career,fixture){
  const people=crew(career,fixture);if(people.length!==3)return null;
  const [main,...assist]=people,weighted=(key,w)=>Math.round(main.traits[key]*w+(assist[0].traits[key]+assist[1].traits[key])*(1-w)/2);
  return {version:1,chief:main.id,assistants:assist.map(p=>p.id),strictness:weighted("strictness",.85),warning:weighted("warning",.90),foul:weighted("foul",.80)};
 }
 const label=(n)=>n>=70?"높음":n>=45?"보통":"낮음";
 function attach(career,fixture){
  if(!fixture||!(fixture.home===career.clubId||fixture.away===career.clubId))return fixture;
  return {...fixture,referees:assign(career,fixture)};
 }
 root.FIFOSReferees=Object.freeze({profiles,byId,valid,assign,crew,policy,label,attach});
})(globalThis);
