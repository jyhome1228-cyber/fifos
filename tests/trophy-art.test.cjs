"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const {art,trophy}=require("../tools/build-trophies.cjs");

const src=fs.readFileSync(require.resolve("../game/game.js"),"utf8");
function section(start,end){
 const a=src.indexOf(start),b=src.indexOf(end,a);
 assert.ok(a>=0&&b>a,start);
 return src.slice(a,b);
}
const ctx={base:"https://game.test/",URL,esc:String,logo:(_,cls)=>'<img class="'+cls+'">',rawClub:()=>({nameKo:"그레이브리지 시티"}),
 byClub:()=>({players:[]}),clubColor:()=>"#172943",goalVerdict:()=>"",stadiumPhoto:()=>'<img src="club-stadium.webp" loading="lazy">'};
vm.runInNewContext(section("const LEAGUE_COLORS=","function leagueLogo(")+
 section("function competitionTrophy(","function victoryStage(")+
 section("function seasonPodium(","function seasonCeremony("),ctx);

test("each cup uses its own source artwork and a current, standalone SVG",()=>{
 const ids=["ENG-CUP","GER-CUP","FRA-CUP","ITA-CUP","CEC","CONF"];
 assert.deepEqual(Object.keys(art).sort(),ids.sort());
 const forms=new Set();
 for(const id of ids){
  const svg=fs.readFileSync(path.join(__dirname,"../public/assets/brand/trophies",id+".svg"),"utf8");
  assert.equal(svg,trophy(id));
  assert.doesNotMatch(svg,/NaN|undefined|<image|<script/);
  forms.add(svg.match(/<g id="form"[\s\S]*?<\/g>/)?.[0]);
  assert.ok(ctx.competitionTrophy(id,"test").includes("/trophies/"+id+".svg"));
 }
 assert.equal(forms.size,ids.length);
 assert.equal(ctx.competitionTrophy("OUTSIDE","test"),"");
});

test("league podium uses its national cup only when the managed team wins",()=>{
 const own={id:"G",rank:1,points:64,w:18,d:10,l:10,gf:63,ga:37};
 for(const league of ["ENG1","ENG2","ENG3","ENG4","FRA1","FRA2","GER1","GER2","ITA1","ITA2"]){
  const html=ctx.seasonPodium(league,own,null,{});
  assert.ok(html.includes("/trophies/"+league.slice(0,3)+"-CUP.svg"));
  assert.match(html,/CHAMPIONS/);
  assert.match(html,/data-won="true"/);
  assert.match(html,/class="champion-scene champion-cinema"/);
  assert.match(html,/class="champion-ground"[^>]+championship-night\.webp[^>]+loading="eager"/);
  assert.match(html,/class="champion-emblem"/);
  assert.match(html,/<h3>그레이브리지 시티<\/h3>/);
  assert.match(html,/<strong>리그 우승<\/strong>/);
  assert.equal((html.match(/class="champion-trophy"/g)||[]).length,1);
  assert.doesNotMatch(html,/club-stadium|undefined/);
  for(const [label,value] of [["승점",64],["승",18],["무",10],["패",10]]){
   assert.ok(html.includes('<dt>'+label+'</dt><dd>'+value+'</dd>'));
  }
  assert.equal(html.match(/승점/g)?.length,1);
  assert.match(html,/63득점.*37실점/);
  const runnerUp=ctx.seasonPodium(league,{...own,rank:2},null,{});
  assert.doesNotMatch(runnerUp,/CHAMPIONS|trophies|리그 우승|champion-cinema|championship-night/);
  assert.match(runnerUp,/data-won="false"/);
  assert.match(runnerUp,/class="season-emblem"/);
  assert.match(runnerUp,/club-stadium\.webp" loading="eager"/);
  assert.match(runnerUp,/리그 2위/);
 }
 assert.doesNotMatch(ctx.seasonPodium("ENG1",null,null,{}),/trophies|undefined/);
});
