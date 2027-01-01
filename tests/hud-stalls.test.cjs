"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {readFileSync}=require("node:fs"),{runInNewContext}=require("node:vm");
const source=readFileSync(require.resolve("../game/game.js"),"utf8");
require("../game/tactics.js");
require("../game/match.js");
require("../game/touchline.js");

test("ten quiet minutes leave the touchline labels and controls mounted without repeat writes",()=>{
 let writes=0;
 const watch=target=>new Proxy(target,{set(o,k,v){writes++;o[k]=v;return true;}});
 const fields={},buttons=["press","balanced","counter"].map(livePlan=>watch({
  dataset:{livePlan},getAttribute(k){return this[k];},setAttribute(k,v){this[k]=v;},
  hasAttribute(k){return !!this[k];},toggleAttribute(k,v){this[k]=v;}
 }));
 const node={dataset:watch({}),querySelector:q=>fields[q]??=watch({}),querySelectorAll:()=>buttons};
 const tl=globalThis.ForzaTouchline;
 const s={ownHome:true,changes:[],fixture:{report:{}},...tl.preset("balanced",{})};
 const v={events:[],incidents:[],home:{goals:0},away:{goals:0}};
 s.minute=1;tl.update(node,s,v);assert.ok(writes>0);
 writes=0;
 for(s.minute=2;s.minute<=11;s.minute++)tl.update(node,s,v);
 assert.equal(writes,0);
 s.orderPending=true;tl.update(node,s,v);
 assert.ok(buttons.every(b=>b.disabled));
 s.orderPending=false;Object.assign(s,tl.preset("press",{}));tl.update(node,s,v);
 assert.ok(buttons.every(b=>!b.disabled));
 assert.equal(buttons[0]["aria-pressed"],"true");
});

test("collapsed command replies update only visible labels and open with the latest options",()=>{
 let builds=0,content;
 const label={},fatigue={},manage={},summary={};
 const next={firstElementChild:{remove(){}},childNodes:["fresh"]};
 const detail={open:false,firstElementChild:summary,querySelector:()=>label,
  append(value){content=value;},ownerDocument:{createElement:()=>({content:{querySelector:()=>next}})}};
 const panel={querySelector:q=>({".tl-detail":detail,'[data-action="live-fatigue"]':fatigue,'[data-action="live-manage"]':manage})[q]};
 const ctx={match:globalThis.FIFOSMatch,details:globalThis.FIFOSTactics,live:{MAX_SUBS:5},
  el:{querySelector:()=>detail},broadcastCommands(s){builds++;assert.equal(s.subCount,3);return "fresh";}};
 runInNewContext(source.slice(source.indexOf("function patchCollapsedTactics("),source.indexOf("function broadcastStatBar(")),ctx);
 const s={minute:52,subCount:1,spatialHTML:{"broadcast-command":"old"},...globalThis.ForzaTouchline.preset("counter",{})};
 for(let i=1;i<=3;i++){
  s.subCount=i;
  assert.equal(ctx.patchCollapsedTactics(panel,s,s.spatialHTML),true);
  assert.equal(manage.textContent,"선수 교체 · "+i+"/5");
 }
 assert.match(label.textContent,/역습/);assert.equal(builds,0);
 assert.equal(s.spatialHTML["broadcast-command"],undefined);
 assert.equal(ctx.refreshTacticOptions({},s),false);
 assert.equal(ctx.refreshTacticOptions(detail,s),true);
 assert.equal(ctx.refreshTacticOptions(detail,s),false);
 assert.equal(detail.firstElementChild,summary);assert.equal(content,"fresh");assert.equal(builds,1);
 detail.open=true;assert.equal(ctx.patchCollapsedTactics(panel,s,s.spatialHTML),false);
 detail.open=false;s.halftimeBreak=true;assert.equal(ctx.patchCollapsedTactics(panel,s,s.spatialHTML),false);
});
