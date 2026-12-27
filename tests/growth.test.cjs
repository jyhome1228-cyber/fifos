"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
for(const file of ["growth","enhancement","roster","match"])require("../game/"+file+".js");
const G=globalThis.FIFOSGrowth,R=globalThis.FIFOSRoster,E=globalThis.FIFOSEnhancement,M=globalThis.FIFOSMatch;
const p={id:"P-01",position:"ST",overall:80,stats:{shooting:80,pace:76,passing:73,physical:71,dribbling:75,defending:45}};
const q={id:"P-02",position:"GK",overall:78,stats:{diving:78,handling:77,reflexes:80,positioning:79,kicking:74}};
const team={id:"OWN",players:[p,q]};
const match=(round,rows,other=[])=>({round,home:"OWN",away:"RIVAL",homeGoals:1,awayGoals:0,report:{ratings:{home:rows,away:other}}});
const fixture=(id,minutes=90)=>({id,minutes});
const career=(n,id=p.id)=>({id:"career",clubId:"OWN",leagueId:"LEAGUE",season:"2026/27",fixtures:Array.from({length:n},(_,i)=>match(i+1,[fixture(id)]))});
test("5-7 actual appearances per level, no automatic stat increase or bench credit",()=>{
 const needed=G.required(p.id,1);assert(needed>=5&&needed<=7);
 const c=career(needed-1);c.fixtures.push(match(100,[fixture(p.id,0),fixture(q.id,12)]),{round:101,home:"OWN",away:"RIVAL",report:{ratings:{home:[fixture(p.id)]}}});
 assert.equal(G.info(c,p.id).level,1);assert.equal(G.info(c,p.id).points,0);assert.equal(G.info(c,q.id).appearances,1);
 c.fixtures.push(match(102,[fixture(p.id,1),fixture(p.id,1)]));
 assert.equal(G.info(c,p.id).level,2);assert.equal(G.info(c,p.id).points,1);assert.equal(R.withTeam(c,team).players[0].stats.shooting,80);
 let elapsed=0;for(let level=1;level<=12;level++){const n=G.required(p.id,level);assert(n>=5&&n<=7);elapsed+=n;assert.equal(G.progress(p.id,elapsed).level,level+1);}
});
test("cup and league credits, same fixture deduplication and historical validation",()=>{
 const c=career(5);const cup=match(101,[fixture(p.id,23)]);
 c.crownCup={season:c.season,rounds:[{round:1,fixtures:[cup,cup]}]};
 assert.equal(G.info(c,p.id).appearances,6);
 assert.equal(G.info({...c,crownCup:{...c.crownCup,season:"2025/26"}},p.id).appearances,5);
 const temp={...c,growthParticipationContext:G.participation(c),fixtures:[]};
 assert.deepEqual(G.info(temp,p.id),G.info(c,p.id));
});
test("spending one point changes only selected stat; persistence and independent enhancement",()=>{
 const c=career(G.required(p.id,1)),next=G.spend(c,team,p.id,"shooting");
 assert.equal(G.info(c,p.id).points,1);assert.equal(G.info(next,p.id).points,0);
 const developed=R.withTeam(next,team);assert.deepEqual(developed.players[0].stats,{...p.stats,shooting:81});assert.equal(developed.players[0].overall,80);
 assert.equal(R.withTeam(next,developed).players[0].stats.shooting,81);
 assert.equal(R.withTeam(JSON.parse(JSON.stringify(next)),team).players[0].stats.shooting,81);
 assert.throws(()=>G.spend(next,team,p.id,"pace"),/포인트/);
 assert.throws(()=>G.spend(c,team,"other","pace"),/등록/);
 assert.throws(()=>G.spend(c,team,p.id,"reflexes"),/없는 능력치/);
 const upgraded={next:{...next,enhancement:{history:[{id:p.id,from:0,cost:100,success:true}]}}};
 const boosted=R.withTeam(upgraded.next,team);assert.equal(boosted.players[0].stats.shooting,82);assert.equal(boosted.players[0].stats.pace,77);
 assert.equal(R.withTeam(next,team).players[0].stats.shooting,81);
 assert.equal(R.withTeam(upgraded.next,boosted).players[0].stats.shooting,82);
 assert.throws(()=>G.spend(c,{...team,players:[{...p,stats:{...p.stats,shooting:109}},q]},p.id,"shooting"),/최대/);
});
test("earned points accumulate and feed the real match profile without changing base player data",()=>{
 const n=G.required(p.id,1)+G.required(p.id,2),c=career(n);
 const others=Array.from({length:9},(_,i)=>({...p,id:"TEAM-"+i,position:i<4?"CB":i<7?"CM":"RW"}));
 const full={...team,players:[p,q,...others],startingXI:[q.id,p.id,...others.map(x=>x.id)]};
 const before=M.profile(full),c1=G.spend(c,full,p.id,"shooting"),c2=G.spend(c1,full,p.id,"shooting"),after=M.profile(R.withTeam(c2,full));
 assert.equal(G.info(c2,p.id).points,0);assert(after.attack>before.attack);assert.equal(p.stats.shooting,80);
});

test("compact rating rows from the production engine, object history and fitness fallback",()=>{
 const c=career(0),compact=match(1,[[p.id,"ST",90,7.2],[p.id,"ST",90,7.2],[q.id,"GK",0,6.0]]);
 const legacy=match(2,[fixture(p.id,10)]),fallback={...match(3,[]),report:{fitness:{home:[fixture(p.id,30),fixture(q.id,90)]}}};
 c.fixtures=[compact,legacy,fallback];assert.equal(G.info(c,p.id).appearances,3);assert.equal(G.info(c,q.id).appearances,1);
});

test("bench growth never becomes a real appearance; actual minutes, cups, season carry and legacy saves stay distinct",()=>{
 const c=career(0),bench={clubId:"OWN",ids:[p.id,q.id,q.id]},f=match(1,[[p.id,"ST",90,7.2],[p.id,"ST",90,7.2],[q.id,"GK",0,6.0]]);
 f.report.growthBench=bench;
 const cup=match(2,[[q.id,"GK",4,6.0]]);
 cup.report.growthBench=bench;
 c.fixtures=[f,f];c.crownCup={season:c.season,rounds:[{round:1,fixtures:[cup,cup]}]};
 assert.equal(G.info(c,p.id).appearances,1);assert.equal(G.info(c,q.id).appearances,1);
 assert.equal(G.info(c,p.id).growthMatches,2);assert.equal(G.info(c,q.id).growthMatches,2);
 const x=G.participation(c),next={...c,season:"2027/28",fixtures:[],crownCup:null,seasonCarry:{appearances:x.credits,actualAppearances:x.played,actualAppearancesComplete:x.complete}};
 assert.equal(G.info(next,p.id).appearances,1);assert.equal(G.info(next,p.id).seasonAppearances,0);
 assert.equal(G.info(next,p.id).growthMatches,2);assert.equal(G.info(next,p.id).appearancesComplete,true);
 const legacy={...next,seasonCarry:{matches:2,appearances:x.credits},fixtures:[f]};
 assert.equal(G.info(legacy,p.id).appearances,1);assert.equal(G.info(legacy,p.id).seasonAppearances,1);
 assert.equal(G.info(legacy,p.id).growthMatches,3);assert.equal(G.info(legacy,p.id).appearancesComplete,false);
 assert.equal(G.info(legacy,q.id).appearances,0);
});
