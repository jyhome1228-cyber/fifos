"use strict";
(function(root){
 const ART=Object.freeze({goal:["GOAL!","득점"],save:["SAVE","슈퍼 세이브"],yellow:["YELLOW CARD","경고"],red:["RED CARD","퇴장"],foul:["FOUL","파울"],penalty:["PENALTY KICK","페널티킥"],var:["VAR CHECK","비디오 판독"]});
 const priority={red:5,var:4,penalty:3,yellow:2,foul:1};
 function artwork(type){return Object.hasOwn(ART,type)?{path:"public/assets/match-highlights/"+type+".webp",label:ART[type][0],description:ART[type][1]}:null;}
 function incidentsAt(report,minute){
  const events=(report?.incidents||[]).filter(e=>e.minute===minute&&Object.hasOwn(priority,e.type)&&["home","away"].includes(e.side));
  const chosen=new Map();
  for(const e of events){const key=e.side+":"+e.playerId+":"+ (["var","penalty"].includes(e.type)?e.type:"discipline");const old=chosen.get(key);if(!old||priority[e.type]>priority[old.type])chosen.set(key,e);}
  return [...chosen.values()].sort((a,b)=>priority[b.type]-priority[a.type]);
 }
 function hold(type,speed=1){return Math.round((type==="foul"?640:type==="red"||type==="var"||type==="penalty"?1450:1050)/Math.sqrt(Math.max(1,speed)));}
 function decisionsAt(report,minute){return (report?.decisions||[]).filter(e=>e.minute===minute&&["var","penalty","offside"].includes(e.type));}
 function decisionStages(report,minute){
  const incidents=incidentsAt(report,minute),seen=new Set(),stages=[];
  for(const e of decisionsAt(report,minute)){
   const foul=e.offenderId&&incidents.find(i=>i.playerId===e.offenderId&&i.side!==e.side);
   if(foul&&!seen.has(foul)){seen.add(foul);stages.push({...foul,stage:"officiating",reveal:false});}
   if(e.type==="var")stages.push({...e,stage:"checking",reveal:false},{...e,stage:"result",reveal:true});else stages.push({...e,reveal:true});
  }
  return stages;
 }
 function remainingIncidents(report,minute){const shown=decisionStages(report,minute).filter(e=>e.stage==="officiating");return incidentsAt(report,minute).filter(e=>!shown.some(f=>f.side===e.side&&f.playerId===e.playerId&&f.type===e.type));}
 const cache=[];
 function warm(base){if(!root.Image||cache.length)return;for(const type of ["goal","save","yellow","red","foul","penalty","var"]){const img=new root.Image();img.src=new URL(artwork(type).path,base).href;cache.push(img);}}
 root.FORZAHighlights={artwork,incidentsAt,decisionsAt,decisionStages,remainingIncidents,hold,warm};
})(globalThis);
