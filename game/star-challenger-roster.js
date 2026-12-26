"use strict";
(function(root){
 const ID="STAR-CHALLENGER",copy=x=>JSON.parse(JSON.stringify(x)),unique=list=>new Set(list).size===list.length;
 function validate(data){
  const c=data?.competition,teams=data?.teams;
  if(data?.schemaVersion!==1||c?.id!==ID||c.aiTeamCount!==15||c.userTeamCount!==1||c.matchesPerTeam!==30||c.format!=="double-round-robin"||c.squadSize!==18||!Array.isArray(teams)||teams.length>15||teams.length<1||c.teamCountPrepared!==teams.length||c.playerCountPrepared!==teams.length*18||c.targetPlayerCount!==270||c.overallRange?.join(",")!=="88,98"||(!["STAGED","ACTIVE"].includes(c.status))||c.enabled!==(c.status==="ACTIVE")||c.enabled&&teams.length!==15||c.cardPackEnabled&&teams.length!==15)throw Error("스타 챌린저 대회 데이터 오류");
  const playerIds=[],portraitSlots=[];
  for(const t of teams){
   if(!/^SC-\d{2}$/.test(t.id)||!t.city||!t.nameKo||!t.country||!t.crest?.primaryPath||!t.crest?.reversePath||!Array.isArray(t.players)||t.players.length!==18||t.startingXI?.length!==11||t.bench?.length!==7||!unique([...t.startingXI,...t.bench])||!unique(t.players.map(p=>p.shirtNumber))||t.players.filter(p=>p.position==="GK").length!==2||!t.startingXI.includes(t.captainId))throw Error("스타 챌린저 구단 오류: "+t.id);
   for(const p of t.players){
    const f=p.face,r=p.portrait;
    const expected=p.position==="GK"?["diving","handling","kicking","reflexes","positioning","stamina","leadership"]:["pace","shooting","passing","dribbling","defending","physical","stamina","leadership"];
    if(!new RegExp("^"+t.id+"-P\\d{2}$").test(p.id)||p.clubId!==t.id||!p.nameKo||!p.nationality||!p.birthDate||!Number.isInteger(p.age)||p.age<18||p.age>40||!["R","L","B"].includes(p.preferredFoot)||!Number.isInteger(p.overall)||p.overall<88||p.overall>98||p.collection!=="star-challenger"||!p.stats||Object.keys(p.stats).length!==expected.length||expected.some(k=>!Number.isInteger(p.stats[k])||p.stats[k]<1||p.stats[k]>99)||!/^public\/assets\/players\/star-challenger\/[a-z0-9-]+\.webp$/.test(f?.path||"")||f?.cols!==3||f?.rows!==3||![0,50,100].includes(f.x)||![0,50,100].includes(f.y)||r?.path!==f.path||r?.column*50!==f.x||r?.row*50!==f.y||!Number.isInteger(p.shirtNumber))throw Error("스타 챌린저 선수 오류: "+p.id);
    playerIds.push(p.id);portraitSlots.push(f.path+"|"+f.x+"|"+f.y);
   }
   if(!t.players.every(p=>[...t.startingXI,...t.bench].includes(p.id)))throw Error("스타 챌린저 명단 오류");
   if(root.FIFOSLineup)root.FIFOSLineup.defaultPlan(t);
  }
  if(!unique(teams.map(t=>t.id))||!unique(playerIds)||!unique(portraitSlots))throw Error("스타 챌린저 선수 ID·이미지 중복");
  return data;
 }
 // The future collectible card ID never doubles as an AI opponent ID.
 function materialize(data){
  return validate(data).teams.map(t=>{
   const id=s=>"AI-"+s;
   return {...copy(t),players:t.players.map(p=>({...copy(p),id:id(p.id),sourcePlayerId:p.id,aiOnly:true})),startingXI:t.startingXI.map(id),bench:t.bench.map(id),captainId:id(t.captainId)};
  });
 }
 // Not connected to current pack store. Turning it on requires 15 completed clubs.
 function cardPool(data){
  validate(data);
  return data.competition.cardPackEnabled?data.teams.flatMap(t=>t.players.map(p=>({...copy(p),sourceClubId:t.id,sourceClubName:t.nameKo}))):[];
 }
 const api=Object.freeze({validate,materialize,cardPool});
 if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.FIFOSStarChallengerRoster=api;
})(globalThis);
