"use strict";
(function(root){
 const registry=Object.freeze({
  "stadium-aerial": {source:1, use:"reserve", label:"경기장 전경"},
  "player-tunnel": {source:2, use:"entrance", label:"선수 입장"},
  "tackle": {source:3, use:"reserve", label:"태클"},
  "goalkeeper-save": {source:4, use:"save", label:"골키퍼 선방"},
  "team-huddle": {source:5, use:"reserve", label:"선수단 결의"},
  "locker-room": {source:6, use:"halftime", label:"하프타임"},
  "goal-celebration": {source:7, use:"goal", label:"득점 세리머니"},
  "kickoff-ball": {source:8, use:"preview", label:"매치 프리뷰"},
  "touchline-coach": {source:9, use:"reserve", label:"감독"},
  "fans-arrival": {source:10, use:"reserve", label:"경기장 입장 관중"},
  "aerial-duel": {source:11, use:"reserve", label:"공중볼 경합"}
 });
 function scene(key){return Object.hasOwn(registry,key)?{...registry[key],key,path:"public/assets/match-scenes/"+key+".webp"}:null;}
 const phaseKeys={preview:"kickoff-ball",entrance:"player-tunnel",halftime:"locker-room"};
 function phase(type){return Object.hasOwn(phaseKeys,type)?scene(phaseKeys[type]):null;}
 // Alternate the supplied generic photos with the established event illustrations.
 // The photo is selected only when the actual engine has confirmed a goal or save.
 function event(e){if(!e||!Number.isInteger(e.minute)||e.minute<1||e.minute>90||e.minute%2!==0)return null;
  return e.type==="goal"?scene("goal-celebration"):e.type==="save"?scene("goalkeeper-save"):null;
 }
 const warmed=new Map();
 function warm(base,type){const a=phase(type);if(!a||!root.Image||warmed.has(a.key))return;const img=new root.Image();img.decoding="async";img.src=new URL(a.path,base).href;warmed.set(a.key,img);}
 root.FORZAScenes={registry,scene,phase,event,warm};
})(globalThis);
