"use strict";
(function(root){
 const VERSION=1, SAVE_KEY="fifos.careers.v1";
 const FILES=["england-division-1","england-division-2","england-division-3","england-division-4","germany-division-1","germany-division-2","france-division-1","france-division-2","italy-division-1","italy-division-2","spain-division-1","spain-division-2"];
 const NAMES={ENG1:"크라운 리그",ENG2:"크라운 챔피언십",ENG3:"크라운 리그 원",ENG4:"크라운 리그 투",GER1:"마이스터리가",GER2:"마이스터리가 2",FRA1:"리그 루아얄",FRA2:"리그 루아얄 2",ITA1:"세리에 프리마",ITA2:"세리에 세콘다",ESP1:"리가 레알",ESP2:"리가 레알 2"};
 const COUNTRIES={ENG:"잉글랜드",GER:"독일",FRA:"프랑스",ITA:"이탈리아",ESP:"스페인"};
 function world(raw){return raw.map(d=>({...d.league,nameKo:NAMES[d.league.id]||d.league.nameKo,teams:d.teams,ready:d.teams.length===d.league.teamCount&&d.teams.every(t=>Array.isArray(t.players)&&t.players.length>=11&&Array.isArray(t.startingXI)&&t.startingXI.length===11&&new Set(t.startingXI).size===11&&t.startingXI.every(id=>t.players.some(p=>p.id===id)))}));}
 function schedule(ids){if(ids.length<2||new Set(ids).size!==ids.length)throw Error("invalid team list");const rotation=[...ids];if(rotation.length%2)rotation.push(null);const n=rotation.length,first=[];for(let r=0;r<n-1;r++){for(let i=0;i<n/2;i++){let a=rotation[i],b=rotation[n-1-i];if(a&&b){if((r+i)%2)[a,b]=[b,a];first.push({round:r+1,home:a,away:b})}}rotation.splice(1,0,rotation.pop())}return [...first,...first.map(f=>({round:f.round+n-1,home:f.away,away:f.home}))];}
 function createCareer(manager,league,club,id){manager=String(manager).trim();if(!manager||manager.length>24)throw Error("감독 이름을 1~24자로 입력하세요.");if(!league?.ready||!league.teams.some(t=>t.id===club))throw Error("아직 시작할 수 없는 리그입니다.");return {version:VERSION,id,manager,season:"2026/27",leagueId:league.id,clubId:club,round:1,createdAt:new Date().toISOString(),fixtures:schedule(league.teams.map(t=>t.id))};}
 function validSave(s){return s&&s.version===VERSION&&typeof s.id==="string"&&typeof s.manager==="string"&&s.manager.length<=24&&typeof s.leagueId==="string"&&typeof s.clubId==="string"&&Array.isArray(s.fixtures)&&s.fixtures.every(f=>Number.isInteger(f.round)&&typeof f.home==="string"&&typeof f.away==="string"&&f.home!==f.away);}
 function read(storage){const raw=storage.getItem(SAVE_KEY);if(!raw)return [];const arr=JSON.parse(raw);if(!Array.isArray(arr)||!arr.every(validSave))throw Error("저장 데이터가 손상되었거나 지원하지 않는 버전입니다.");return arr;}
 function write(storage,career){if(!validSave(career))throw Error("저장할 수 없는 커리어입니다.");const existing=read(storage);if(existing.some(s=>s.id===career.id))throw Error("이미 존재하는 커리어입니다.");storage.setItem(SAVE_KEY,JSON.stringify([...existing,career]));}
 root.FIFOSCore={VERSION,SAVE_KEY,FILES,NAMES,COUNTRIES,world,schedule,createCareer,validSave,read,write};
})(globalThis);
