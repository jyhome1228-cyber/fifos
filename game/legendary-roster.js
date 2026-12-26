"use strict";
(function(root){
 // Staged special-competition adapter; no menu, save, packs or regular league changes.
 // Always use competition-scoped instance IDs in matches. The original catalog ID is
 // retained separately, so a manager's owned version and AI opponent never collide.
 function materialize(dataset,catalog){
  if(dataset?.competition?.id!=="LEGENDARY"||!Array.isArray(dataset.teams)||dataset.teams.length!==15)
   throw Error("Invalid Legendary League dataset");
  const entries=Array.isArray(catalog)?catalog:catalog?.players;
  if(!Array.isArray(entries))throw Error("Legend catalog missing");
  const byId=new Map(entries.map(p=>[p.id,p]));
  const instanceIds=new Set();
  return dataset.teams.map(team=>{
   const seen=new Set();
   const players=team.players.map(row=>{
    const source=byId.get(row.sourcePlayerId);
    if(!source||!source.stats||source.overall!==row.overall||source.position!==row.position||seen.has(source.id)||instanceIds.has(row.id))
     throw Error("Invalid Legendary League player: "+row.id);
    if(!row.id.startsWith(team.id+"-"))throw Error("Unscoped AI player: "+row.id);
    seen.add(source.id);instanceIds.add(row.id);
    const clone=JSON.parse(JSON.stringify(source));
    return {...clone,id:row.id,sourcePlayerId:source.id,shirtNumber:row.shirtNumber,squad:row.shirtNumber,
     competitionRole:row.role,aiOnly:true};
   });
   return {...team,players,startingXI:[...team.startingXI],bench:[...team.bench]};
  });
 }
 const api={materialize};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
 else root.FIFOSLegendaryRoster=api;
})(typeof globalThis!=="undefined"?globalThis:this);
