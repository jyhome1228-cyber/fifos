"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const source=fs.readFileSync(path.join(__dirname,"../game.js"),"utf8");
const code=source.slice(source.indexOf("function stageMatchPitch("),source.indexOf("function createMatchPitch("))+source.slice(source.indexOf("const MATCH_LOADING_MS="),source.indexOf("function renderPrematch(){"));
let now=0,id=0,markup="",opened=false,focused=false,reduced=false,click,cancel;
const scheduled=new Map(),routes=[],scrolls=[];
const button={
 focus(){focused=true},
 addEventListener(name,cb){if(name==="click")click=cb}
};
const dialog={
 showModal(){opened=true},
 addEventListener(name,cb){if(name==="cancel")cancel=cb},
 querySelector(sel){return sel==="button"?button:null}
};
const el={
 querySelector(sel){
  if(sel==="#match-loading"&&markup.includes('id="match-loading"'))return dialog;
  if(sel===".broadcast-pitch-wrap"&&context.state.page==="live")return {getBoundingClientRect:()=>({top:660,height:500})};
  return null;
 },
 set innerHTML(v){markup=v}
};
const home={nameKo:"테스트 홈",color:"#120011",stadium:{nameKo:"테스트 경기장"}},away={nameKo:"테스트 원정",color:"#342288"};
const context={
 window:{performance:{now:()=>now},matchMedia:()=>({matches:reduced}),scrollBy:options=>scrolls.push(options.top)},
 requestAnimationFrame(fn){fn(now)},innerHeight:900,
 state:{page:"prematch"},prematchStep:2,liveSession:null,el,
 prematchTeam:(s,side)=>(side==="home")===s.ownHome?s.team:s.opponent,
 clubColor:t=>t.color,
 logo:(t,c,night)=>{assert.equal(night,true);return '<img class="'+c+'" alt="'+t.nameKo+'">'},
 stadiumPhoto:()=>'<img loading="lazy">',cupLabel:()=>"1라운드",esc:String,
 render(){routes.push(context.state.page);if(context.state.page==="match-loading")context.renderMatchLoading();else markup=""},
 setTimeout(fn,ms){scheduled.set(++id,{fn,at:now+ms});return id},clearTimeout(id){scheduled.delete(id)}
};
vm.createContext(context);vm.runInContext(code,context);
function advance(ms){now+=ms;for(const [id,t] of [...scheduled])if(t.at<=now){scheduled.delete(id);t.fn()}}
function start(ownHome=true){
 opened=focused=false;markup="";click=cancel=null;
 context.state.page="prematch";
 const s=context.liveSession={minute:0,ownHome,league:{id:"ENG1",nameKo:"크라운 리그"},fixture:{round:1},team:ownHome?home:away,opponent:ownHome?away:home};
 context.startPrematchKickoff(s);
 assert.equal(context.state.page,"match-loading");assert.equal(opened,true);assert.equal(focused,true);
 assert.match(markup,/<small>HOME<\/small>.*<strong>테스트 홈<\/strong>.*<small>AWAY<\/small>.*<strong>테스트 원정<\/strong>/);
 assert.ok(markup.includes("--club:"+s.team.color+";--home:"+home.color+";--away:"+away.color));
 assert.match(markup,/테스트 경기장/);assert.match(markup,/loading="eager"/);assert.equal(s.paused,true);
 return s;
}
let s=start();
assert.match(markup,/--length:3600ms/);assert.match(markup,/>MATCHDAY</);
context.startPrematchKickoff(s);assert.equal(scheduled.size,1);
advance(3599);assert.equal(context.state.page,"match-loading");assert.equal(s.minute,0);assert.equal(s.firstKickoffDeadline,undefined);
advance(1);assert.equal(context.state.page,"live");assert.equal(s.firstKickoffDeadline,true);assert.equal(s.minute,0);
assert.deepEqual(routes,["match-loading","live"]);assert.deepEqual(scrolls,[370]);
s=start(false);
let prevented=false;cancel({preventDefault(){prevented=true}});
assert.equal(prevented,true);assert.equal(context.state.page,"live");assert.equal(s.firstKickoffDeadline,true);assert.equal(scheduled.size,0);
s=start();
let stopped=false;click({stopPropagation(){stopped=true}});
assert.equal(stopped,true);assert.equal(context.state.page,"live");assert.equal(s.minute,0);assert.equal(scheduled.size,0);
reduced=true;s=start();assert.match(markup,/--length:1200ms/);assert.doesNotMatch(markup,/>MATCHDAY</);
advance(1199);assert.equal(context.state.page,"match-loading");
advance(1);assert.equal(context.state.page,"live");assert.equal(s.firstKickoffDeadline,true);
s=start(false);context.clearMatchLoading();context.state.page="dashboard";advance(5000);
assert.equal(context.state.page,"dashboard");assert.equal(s.firstKickoffDeadline,undefined);assert.equal(scheduled.size,0);
assert.match(source,/function stopLivePitch\(\)\{clearMatchLoading\(\)/);assert.match(source,/if\(state.page==="match-loading"\)return renderMatchLoading\(\)/);
console.log("PASS: home/away matchday dialog, eager artwork, 3.6s and 1.2s handoffs, skip, cancellation and pitch positioning");
