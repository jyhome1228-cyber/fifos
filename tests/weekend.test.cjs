const assert=require('node:assert/strict');
require('../game/player-packs.js');
const p=globalThis.FIFOSPlayerPacks;
const sat=Date.parse('2026-12-25T15:00:00Z'),day=86400000;
const initial={clubId:'A',season:'2026',fixtures:[]};
function play(c,id,result,time=sat,type='league',away=false){
 const home=away?'B':'A',visitor=away?'A':'B';
 return p.reward(c,[],{home,away:visitor,homeGoals:1+result*(away?-1:1),awayGoals:1},
 '2026|'+type+'|'+id+'|'+home+'|'+visitor,Math.random,time);
}
let c=play(initial,1,1,sat-1);
c=play(c,2,1,sat,'cup');
assert.equal(c.weekendChallenge,undefined);
c=play(c,3,1);
assert.equal(play(c,3,1),c);
const baseline=p.earned(c).total;
c=play(c,4,1,sat+2*day-1,'league',true);
assert.equal(p.earned(c).total,baseline+10);
c=JSON.parse(JSON.stringify(c));
assert.equal(play(c,4,1,sat+day,'league',true),c);
assert.equal(play(c,5,1,sat+day).weekendTickets,10);
assert.equal(play(c,6,1,sat+2*day).weekendChallenge.games,2);
let next=play(c,7,0,sat+7*day);
assert.equal(next.weekendChallenge.points,1);
next=play(play(next,8,1,sat+7*day),9,1,sat+8*day);
assert.equal(next.weekendTickets,20);
let lost=play(play(play(initial,10,-1),11,0),12,1);
assert.equal(play(lost,13,1).weekendTickets,undefined);
