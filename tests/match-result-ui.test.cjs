"use strict";
const assert=require("node:assert/strict"),{test}=require("node:test"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const node={innerHTML:"",dataset:{},style:{setProperty(){}},addEventListener(){},querySelector(){return null}};
const mem={value:null,getItem(){return this.value},setItem(k,v){this.value=v}};
const ctx=vm.createContext({URL,console,localStorage:mem,document:{getElementById(){return node},currentScript:{src:"https://example.test/game/game.js"}},window:null,setTimeout(){},clearTimeout(){},scrollTo(){}});ctx.window=ctx;
for(const n of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","live","player-packs","enhancement","roster","coaches","match-view","match-scenes","match-highlights"])vm.runInContext(read("game/"+n+".js"),ctx);
for(const n of ["player-cards.js","data/player-profiles.js","data/stadium-assets.js"])vm.runInContext(read(n),ctx);
vm.runInContext(read("game/game.js").replace(/\binit\(\);\s*$/,"")+`
 window.__result={setup(s,l){leagues=[l];state.career=s;state.page="dashboard";state.tab="match"},render:(f,s)=>matchReport(f,s),colors:resultComparisonColors,bar:statBar};
`,ctx);
const league=ctx.FIFOSCore.world([ctx.FORZAPlayerProfiles.enrichLeague(require("../data/england-division-1.json"))])[0];
const career=ctx.FIFOSCore.createCareer("결과 검수",league,league.teams[0].id,"result-ui-test");
test("match summary keeps actual officials, MOM, home/away and reverse crests",()=>{
 ctx.__result.setup(career,league);const session=ctx.FIFOSLive.create(career,league,"balanced");ctx.FIFOSLive.finish(session);const f=session.fixture,html=ctx.__result.render(f,career);
 assert.equal((html.match(/class="referee-official is-/g)||[]).length,3);
 assert.equal((html.match(/class="referee-official is-chief"/g)||[]).length,1);
 for(const role of ["주심","제1부심","제2부심"])assert.ok(html.includes(role));
 for(const official of ctx.FIFOSReferees.crew(career,f,true))assert.ok(html.includes(official.nameKo));
 assert.match(html,/result-mom/);assert.match(html,/result-stat-team home/);assert.match(html,/result-stat-team away/);
 for(const side of ["home","away"]){const team=league.teams.find(t=>t.id===f[side]);assert.ok(html.includes(team.crest.reversePath));assert.ok(html.includes(team.nameKo));}
 assert.match(html,/경기 하이라이트/);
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
