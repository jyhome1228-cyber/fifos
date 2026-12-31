"use strict";
const assert=require("node:assert/strict"),{test}=require("node:test"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const node={innerHTML:"",dataset:{},style:{setProperty(){}},addEventListener(){},querySelector(){return null}};
const mem={value:null,getItem(){return this.value},setItem(k,v){this.value=v}};
const ctx=vm.createContext({URL,console,localStorage:mem,document:{getElementById(){return node},currentScript:{src:"https://example.test/game/game.js"}},window:null,setTimeout(){},clearTimeout(){},scrollTo(){}});ctx.window=ctx;
for(const n of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","live","player-packs","enhancement","roster","coaches","match-view","match-scenes","match-highlights"])vm.runInContext(read("game/"+n+".js"),ctx);
for(const n of ["player-cards.js","data/player-profiles.js","data/stadium-assets.js"])vm.runInContext(read(n),ctx);
vm.runInContext(read("game/game.js").replace(/\binit\(\);\s*$/,"")+`
 window.__result={ratingPanel,setup(s,l){leagues=[l];state.career=s;state.page="dashboard";state.tab="match"},render:matchReport,panels:matchResultPanels,colors:resultComparisonColors,bar:statBar,highlights:(f,observed,live)=>highlightPanel(f,observed,live)};
`,ctx);
const league=ctx.FIFOSCore.world([ctx.FORZAPlayerProfiles.enrichLeague(require("../data/england-division-1.json"))])[0];
const career=ctx.FIFOSCore.createCareer("결과 검수",league,league.teams[0].id,"result-ui-test");
test("match summary keeps actual officials, MOM, home/away and reverse crests",()=>{
 ctx.__result.setup(career,league);const session=ctx.FIFOSLive.create(career,league,"balanced");ctx.FIFOSLive.finish(session);const f=session.fixture,html=ctx.__result.render(f,career);
 assert.equal((html.match(/class="referee-official is-/g)||[]).length,3);
 assert.equal((html.match(/class="referee-official is-chief"/g)||[]).length,1);
 for(const role of ["주심","제1부심","제2부심"])assert.ok(html.includes(role));
 for(const official of ctx.FIFOSReferees.crew(career,f,true))assert.ok(html.includes(official.nameKo));
 assert.match(html,/result-mom/);assert.match(html,/match-summary-stats/);
 const panels=ctx.__result.panels(f,career),stats=ctx.__result.render(f,career,"stats");
 assert.deepEqual(Array.from(panels.matchAll(/data-lazy-section="([^"]+)"/g),m=>m[1]),["stats","ratings","analysis"]);
 assert.doesNotMatch(panels,/result-stat-team |result-highlights/);
 assert.match(stats,/result-stat-team home/);assert.match(stats,/result-stat-team away/);
 for(const side of ["home","away"]){const team=league.teams.find(t=>t.id===f[side]);assert.ok(html.includes(team.crest.reversePath));assert.ok(html.includes(team.nameKo));}
 const key=career.season+"|league|"+(f.id??f.round)+"|"+f.home+"|"+f.away;
 const rewarded={...career,matchRewards:{[key]:{ticket:1,ep:300,managerLevel:2,managerTickets:5}},finances:{[key]:{tv:137,gate:133,sponsor:0,wages:204,base:300,home:true,attendance:10982}}};
 const rewardHtml=ctx.__result.render(f,rewarded);
 assert.match(rewardHtml,/경기 정산 내역/);
 assert.match(rewardHtml,/선수 급여<\/dt><dd>-204 EP/);
 assert.doesNotMatch(rewardHtml,/정산 후 보유/);
 const reportBefore=JSON.stringify(f.report.ratings),panel=ctx.__result.ratingPanel(f);
 assert.match(panel,/평점순/);assert.match(panel,/출전순/);
 const teams=panel.split('data-rating-side="').slice(1);
 assert.equal(teams.length,2);
 for(const part of teams){
  const scores=Array.from(part.matchAll(/data-score="([0-9.]+)"/g),m=>Number(m[1]));
  assert.ok(scores.length>=11);assert.deepEqual(scores,[...scores].sort((a,b)=>b-a));
 }
 assert.equal(JSON.stringify(f.report.ratings),reportBefore);
 ctx.__result.setup({...career,clubId:f.away},league);
 assert.match(ctx.__result.ratingPanel(f),/data-side="away"/);
 ctx.__result.setup(career,league);
 assert.match(rewardHtml,/경기 순수입/);assert.match(rewardHtml,/\+366 <span>EP/);
 // Legacy ticket fields must not advertise a fresh grant on a regular result.
 assert.match(rewardHtml,/감독 레벨업<\/span><strong>LV\. 2<\/strong>/);
 assert.doesNotMatch(rewardHtml,/선수팩 티켓|class="match-ticket"/);
 assert.match(rewardHtml,/mom-header/);assert.match(rewardHtml,/경기 최우수 선수/);
 assert.match(stats,/경기 하이라이트/);
 assert.doesNotMatch(html+stats,/data-replay-|▶ 다시 보기|리플레이/);
 assert.doesNotMatch(html+stats,/<button[^>]*class="result-highlight-item/);
 const header=html.slice(html.indexOf('<div class="ft-stage"'),html.indexOf('<article class="result-mom"'));
 assert.doesNotMatch(header,/match-side-badge|내 구단|상대 구단/);
 assert.match(header,/<span class="ft-side">홈<\/span>/);
 assert.match(header,/<span class="ft-side">원정<\/span>/);
});
test("similar club colours stay distinct and zero-v-zero stats are neutral",()=>{
 const red={crest:{primaryColor:"#841C37"}},similar={crest:{primaryColor:"#901E29"}},blue={crest:{primaryColor:"#152A48"}};
 const contrast=ctx.__result.colors(red,similar);assert.notEqual(contrast.home,contrast.away);assert.notEqual(contrast.away,similar.crest.primaryColor);
 assert.equal(ctx.__result.colors(red,blue).away,blue.crest.primaryColor);
 assert.match(ctx.__result.bar("퇴장",0,0),/data-empty="true"/);assert.match(ctx.__result.bar("슈팅",1,2),/data-empty="false"/);
 const entry=read("game/index.html");assert.match(entry,/match-result-ui\.css\?v=1/);
 const style=read("game/match-result-ui.css");assert.match(style,/referee-crew\{display:grid;grid-template-columns:minmax\(0,1fr\)/);
});

test("live and completed match highlights are non-interactive event records, not replays",()=>{
 ctx.__result.setup(career,league);
 const home=league.teams[0],away=league.teams[1],p=home.players.find(x=>x.position!=="GK");
 const event={minute:16,type:"goal",side:"home",playerId:p.id,playerName:p.nameKo,xg:.4};
 const f={round:1,home:home.id,away:away.id,report:{timeline:[event]}};
 for(const [observed,live] of [[null,false],[[event],true]]){
  const html=ctx.__result.highlights(f,observed,live);
  assert.match(html,/<div class="result-highlight-item is-goal/);
  assert.ok(html.includes(p.nameKo));assert.match(html,/16′/);assert.match(html,/1 : 0/);
  assert.doesNotMatch(html,/<button|data-replay-|리플레이|다시 보기|기록만/);
 }
 assert.doesNotMatch(read("game/game.js"),/function openReplay\(|data-replay-index|match-replay-dialog/);
});

test("full-time score groups goals by player, keeps stoppage time and uses the shootout winner",()=>{
 ctx.__result.setup(career,league);
 const session=ctx.FIFOSLive.create(career,league,"balanced");
 ctx.FIFOSLive.finish(session);
 const f=session.fixture,home={side:"home",type:"goal",playerName:"같은 이름",playerId:"a"};
 const timeline=[
  {...home,minute:12},
  {...home,playerId:"b",minute:62},
  {...home,minute:90,stoppageMinute:4}
 ];
 const fixture={...f,homeGoals:3,awayGoals:3,shootout:"5–4",penaltyWinner:f.home,report:{...f.report,timeline}};
 const render=clubId=>ctx.__result.render(fixture,{...career,clubId});
 const html=render(f.home);
 const goals=html.split('<div class="ft-scorers">')[1].split("</div>")[0];
 assert.equal((goals.match(/같은 이름/g)||[]).length,2);
 assert.match(goals,/12′<\/i>, <i class="ft-minute">90\+4′/);
 assert.match(html,/class="ft-outcome win">PK 5–4 승리/);
 assert.match(render(f.away),/class="ft-outcome loss">PK 5–4 패배/);
});
