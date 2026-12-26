"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const vm=require("node:vm"),fs=require("node:fs");

function canvas(){
 const log=[],listeners={};
 const ctx=new Proxy({measureText:()=>({width:32})},{
  get(target,key){return target[key]??((...args)=>log.push([key,...args]));}
 });
 return {log,listeners,getContext:()=>ctx,addEventListener:(k,fn)=>listeners[k]=fn,removeEventListener:k=>delete listeners[k],
  getBoundingClientRect:()=>({left:4,top:6,width:520,height:310})};
}
function setup(layer){
 const scope={document:{createElement:()=>layer}};
 vm.runInNewContext(fs.readFileSync(require.resolve("../game/match-view.js"),"utf8"),scope);
 const field=canvas(),selected=[];
 const pitch=scope.FIFOSPitch.mount(field,id=>selected.push(id));
 const players=Array.from({length:22},(_,i)=>({id:"p"+i,number:i+1,side:i<11?"home":"away",own:i<11,x:.1+(i%11)*.06,y:i<11?.2:.8}));
 const model={players,colors:{home:"#123456",away:"#cc3344"},ball:{x:.25,y:.5},phase:"패스"};
 return {field,selected,pitch,model,paint:()=>pitch.drawModel({ownHome:true},model)};
}
const numbers=c=>c.log.filter(([fn,text])=>fn==="fillText"&&/^\d+$/.test(text));
test("2D pitch reuses numbers without caching movement, active labels or selection",()=>{
 const layer=canvas(),{field,selected,pitch,model,paint}=setup(layer);
 paint();
 assert.equal(numbers(layer).length,22);
 const moved=model.players[2];
 moved.x=.9;moved.y=.4;moved.name="프랭크";moved.active=true;
 for(let i=0;i<10;i++)paint();
 assert.equal(numbers(layer).length,22);
 assert.equal(numbers(field).length,0);
 assert.equal(field.log.filter(([fn,image])=>fn==="drawImage"&&image===layer).length,11*22);
 assert.ok(field.log.some(([fn,text])=>fn==="fillText"&&text===moved.name));
 const click=(x,y)=>field.listeners.click({clientX:4+(62+x*916)/2,clientY:6+(52+y*516)/2});
 click(.22,.2);click(.1,.8);click(.9,.4);
 assert.deepEqual(selected,["p2"]);
 moved.number=91;paint();
 assert.equal(numbers(layer).length,23);
 assert.equal(numbers(layer).at(-1)[1],"91");
 model.colors.away="#0066cc";paint();
 assert.equal(numbers(layer).length,34);
 pitch.destroy();
 assert.equal(field.listeners.click,undefined);
});
test("markers fall back to drawing directly when no offscreen context is available",()=>{
 const {field,pitch,paint}=setup({getContext:()=>null});
 paint();
 assert.equal(numbers(field).length,22);
 pitch.destroy();
});
