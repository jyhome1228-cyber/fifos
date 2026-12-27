"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const src=fs.readFileSync(path.join(__dirname,"../game/game.js"),"utf8");
function section(a,b){return src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));}
const ctx={URL,base:"https://test.example/",esc:String,core:{NAMES:{ENG1:"England Division 1"}},cupLogo:(id,cls)=>'<img class="'+cls+'" src="'+id+'.svg">',window:{FIFOSLegendaryLeague:{current:()=>null,eligibility:()=>({canEnter:false,status:"pending"})},FIFOSStarChallengerLeague:{current:()=>null,eligibility:()=>({canEnter:false,status:"pending"})}}};
vm.runInNewContext(section("function competitionTrophy(","function honourPhoto(")+section("function specialCompetitionHub(","function selectSpecialView("),ctx);
test("two transparent original WebP trophies are shared by league hub, result and history rendering",()=>{
 const files=["LEGENDARY","STAR-CHALLENGER"];
 for(const id of files){
  const f=fs.readFileSync(path.join(__dirname,"../public/assets/brand/trophies",id+"-3D.webp"));
  assert.equal(f.toString("ascii",0,4),"RIFF");
  assert.equal(f.toString("ascii",8,12),"WEBP");
  assert.equal(f.toString("ascii",12,16),"VP8X");
  assert.ok(f[20]&0x10,"alpha channel");
  assert.ok(f.length<250000,"optimized asset");
  assert.match(ctx.competitionTrophy(id,"honour"),new RegExp(id+"-3D\\.webp"));
 }
 const home=ctx.specialCompetitionHub({season:"2026/27",clubId:"HOME"});
 assert.equal((home.match(/class="sp-hub-cta"/g)||[]).length,2);
 assert.ok(!home.includes("참가 가능"));
 assert.equal((home.match(/sp-hub-locked/g)||[]).length,2);
 assert.equal((home.match(/시즌 종료 후 자격 확정/g)||[]).length,2);
 assert.equal((home.match(/class="sp-hub-trophy"/g)||[]).length,2);
 for(const id of files)assert(home.includes(id+"-3D.webp"));
 assert.match(ctx.competitionTrophy("ENG1","honour"),/ENG1-3D\.webp/);
 assert.match(ctx.competitionTrophy("CEC","honour"),/CEC-3D\.webp/);
 assert.equal(ctx.competitionTrophy("OUTSIDE","honour"),"");
});
