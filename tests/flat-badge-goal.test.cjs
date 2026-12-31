const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {readFileSync:read}=fs,root=require('node:path').join(__dirname,'..'),game=read(root+'/game/game.js','utf8'),css=read(root+'/game/match-scenes.css','utf8');
require(root+'/player-cards.js');
const base=new URL('https://example.test/'),p={name:'Test',overall:71,position:'CM'},t={primaryColor:'#87263d'};
for(const [level,tier] of [[1,'bronze'],[4,'bronze'],[5,'silver'],[7,'silver'],[8,'gold'],[10,'gold']]){
 const badge=FIFOSPlayerCards.enhancementBadge(level);
 assert.match(badge,new RegExp('fe-enhance-badge '+tier));assert.doesNotMatch(badge,/<svg/);
 const card=FIFOSPlayerCards.art({...p,enhancementLevel:level},t,base);
 assert.ok(card.includes('<strong>71</strong></span><span class="card-position">CM</span><span class="card-position card-enhancement" aria-label="강화 +'+level+'">+'+level+'</span>'));assert.ok(!card.includes(badge));
 assert.ok(FIFOSPlayerCards.art({...p,enhancementLevel:level},t,base,{mini:true}).includes('class="card-enhancement-mini" aria-label="강화 +'+level+'">+'+level+'</span>'));
}
assert.equal(FIFOSPlayerCards.enhancementBadge(0),'');
const node={innerHTML:'',firstElementChild:{}},timers=[];
const ctx={liveSession:null,HALFTIME_MS:5000,KICKOFF_MS:3000,el:{querySelector:()=>node},state:{page:'live'},esc:String,matchSideName:(f,side,id)=>f[side]===id?'내 구단':'상대 구단',byClub:id=>({nameKo:id}),eventActor:(f,e)=>({t:{nameKo:f[e.side]},p:{id:e.playerId},name:e.playerName||'선수'}),reportPlayer:()=>({nameKo:'도움선수'}),squadPortrait:()=>'<span class="squad-portrait"><img loading="lazy" alt="" src="face.png"></span>',setTimeout:(fn,ms)=>timers.push({fn,ms})};
vm.runInNewContext(game.slice(game.indexOf('function eventMinute('),game.indexOf('\n',game.indexOf('function eventMinute(')))+'\n'+game.slice(game.indexOf('function phaseElapsed('),game.indexOf('function broadcastPhaseScene(')),ctx);
assert.match(ctx.kickoffAlertMarkup(false),/KICK OFF!/);assert.match(ctx.kickoffAlertMarkup(true),/후반전/);
const s={fixture:{home:'A',away:'B'},previous:{clubId:'B'}};
ctx.showPitchGoal(s,{side:'away'});assert.match(node.innerHTML,/GOAL/);assert.match(node.innerHTML,/fe-goal-team">B</);assert.match(node.innerHTML,/loading="eager"/);assert.equal(timers[0].ms,2600);timers[0].fn();assert.equal(node.innerHTML,'');
ctx.showPitchGoal(s,{side:'home'});assert.match(node.innerHTML,/fe-goal-team">A</);
assert.match(game,/if\(e.type==="goal"\)showPitchGoal\(s,e\)/);
ctx.showPitchGoal(s,{side:'away',minute:90,stoppageMinute:3,playerName:'홍길동',playerId:'scorer',assistId:'assist'});
assert.match(node.innerHTML,/90\+3′/);assert.match(node.innerHTML,/fe-goal-name">홍길동</);assert.match(node.innerHTML,/fe-goal-assist">도움 도움선수</);assert.equal((node.innerHTML.match(/<img/g)||[]).length,1);assert.doesNotMatch(node.innerHTML,/fe-pitch-score|내 구단|상대 구단/);
ctx.showPitchGoal(s,{side:'home',minute:20,playerName:'홍길동',playerId:'scorer',assistId:'assist',provisional:true});assert.match(node.innerHTML,/판정 대기/);assert.doesNotMatch(node.innerHTML,/fe-goal-assist|>GOAL</);
ctx.showPitchGoal(s,{side:'away',minute:90,playerName:'홍길동',playerId:'scorer',assistId:'scorer'});assert.doesNotMatch(node.innerHTML,/fe-goal-assist/);
assert.match(node.innerHTML,/data-team="own"/);
assert.match(node.innerHTML,/pitch-goal-ribbon/);
// The result block also handles missed penalties. Check the goal branch
// through its handoff, independently of the length of the miss handling.
const reveal=game.indexOf("const e=events[s.spatialRevealed++];");
const hold=game.indexOf("if(s.goalScene)break;",reveal);
assert.ok(reveal>=0&&hold>reveal);
assert.match(game.slice(reveal,hold),/if\(cinematic&&e.type==="goal"\)\{[^\n]+\}\s*spatialPopup\(s,e\);/);
assert.match(css,/pointer-events:none;z-index:4/);
console.log('PASS: 6 enhancement levels, inline and mini cards, kickoff both halves, goal flashes for both teams at shot outcome.');
