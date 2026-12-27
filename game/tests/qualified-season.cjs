// Fixture helper: deterministic complete home-and-away results, not a bypass of
// the real eligibility calculation. Every team above the user's club wins both legs.
function qualifiedSeason(c,rank=1,size=4){
 const ids=Array.from({length:size-1},(_,i)=>'REG-'+(i+1));ids.splice(rank-1,0,c.clubId);
 const fixtures=FIFOSCore.schedule(ids).map(f=>({...f,homeGoals:ids.indexOf(f.home)<ids.indexOf(f.away)?2:0,awayGoals:ids.indexOf(f.away)<ids.indexOf(f.home)?2:0}));
 return {...c,completedSeason:true,round:2*(size-1)+1,fixtures,worldMembership:{...(c.worldMembership||{}),[c.leagueId]:ids}};
}
function archiveSeason(c){
 const r=FIFOSWorldSeason.leagueRewardResult(c);
 return {season:c.season,ownLeague:c.leagueId,newLeague:r.promoted?c.leagueId.slice(0,3)+(Number(c.leagueId.slice(3))-1):c.leagueId,tables:{[c.leagueId]:[{id:c.clubId,rank:r.rank}]}};
}
module.exports={qualifiedSeason,archiveSeason};
