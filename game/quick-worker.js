"use strict";
// Same physics, traits and ratings as the regular match; no 3D replay allocation.
self.onmessage=({data})=>{
 try{
  const {versions,career,league,tactic,trace}=data;
  const files=["player-trait-index.js","player-traits.js","referees.js","engine.js","competitions.js","discipline.js","fitness.js","lineup.js","tactics.js","season-stats.js","ratings.js","ai.js","spatial-engine.js","match.js","mindset.js","career-development.js","../player-cards.js","hidden-skills.js"];
  importScripts(...files.map(path=>path+(versions[path.split("/").pop()]||"")));
  let ownTrace=[];
  const capture=trace?run=>{ownTrace=run.trace;}:null;
  if(capture)capture.traceOnly=true;
  const next=FIFOSMatch.advanceRound(career,league,tactic,capture,{prepared:true,progress:(done,total)=>self.postMessage({progress:[done,total]})});
  const {round,detailTactics,lineup,fitness,discipline,latestRound,completedSeason,fixtures}=next;
  self.postMessage({trace:ownTrace,next:{round,tactic:next.tactic,detailTactics,lineup,fitness,discipline,latestRound,completedSeason,fixtures:fixtures.filter(f=>f.round===career.round)}});
 }catch(error){self.postMessage({error:String(error?.message||error)});}
};
