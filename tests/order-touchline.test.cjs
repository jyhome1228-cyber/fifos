"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
require("../game/tactics.js");
require("../game/touchline.js");
const tl=globalThis.ForzaTouchline;

function setup(){
 const buttons=["press","balanced","counter"].map(livePlan=>({
  dataset:{livePlan},
  setAttribute(k,v){this[k]=v;},
  toggleAttribute(k,v){this[k]=v;}
 }));
 const parts={};
 const node={dataset:{},querySelector:k=>parts[k]??={},querySelectorAll:()=>buttons};
 const visible={home:{goals:0},away:{goals:0},incidents:[],events:[]};
 const s={minute:50,ownHome:true,fixture:{report:{}},changes:[],priorOrder:{},
  ...tl.preset("balanced"),orderPending:true,orderPlayback:{}};
 function check(selected,locked){
  tl.update(node,s,visible);
  assert.deepEqual(buttons.filter(b=>b["aria-pressed"]==="true").map(b=>b.dataset.livePlan),selected?[selected]:[]);
  assert.ok(buttons.every(b=>b.disabled===locked));
  assert.equal(parts["[data-action=live-restore]"].disabled,locked);
 }
 return {s,node,parts,check};
}

test("touchline follows verified play, keeps the controls locked and waits for final validation",()=>{
 const {s,node,parts,check}=setup();
 const order=tl.preset("counter");
 check("balanced",true);
 assert.match(parts["[data-tl-message]"].textContent,/전달/);
 s.orderPlayback.playingPlan=order;
 check("counter",true);
 assert.equal(node.dataset.mode,"playing");
 assert.equal(parts["[data-tl-title]"].textContent,"빠른 역습");
 assert.equal(parts["[data-tl-stamp]"].textContent,"반영 중");
 assert.equal(tl.current(s.tactic,s.detail),"balanced");
 assert.deepEqual(s.changes,[]);
 Object.assign(s,order,{orderPending:false,changes:[{...order,type:"tactics",minute:50}]});
 delete s.orderPlayback;
 check("counter",false);
 assert.equal(node.dataset.mode,"applied");
 assert.equal(parts["[data-tl-stamp]"].textContent,"적용");
});

test("a discarded stream or a failure restores the previous selection without another clock tick",()=>{
 const {s,node,parts,check}=setup();
 s.orderPlayback.playingPlan=tl.preset("press");
 check("press",true);
 delete s.orderPlayback.playingPlan;
 check("balanced",true);
 const custom=tl.preset("balanced");
 s.orderPlayback.playingPlan={...custom,detail:{...custom.detail,direction:"left"}};
 check(null,true);
 assert.equal(node.dataset.mode,"playing");
 s.actionError="전술 적용 실패";
 check("balanced",true);
 assert.equal(node.dataset.mode,"error");
 assert.equal(parts["[data-tl-message]"].textContent,s.actionError);
 s.orderPending=false;
 s.actionError="";
 check("balanced",false);
 assert.equal(node.dataset.mode,"normal");
});
