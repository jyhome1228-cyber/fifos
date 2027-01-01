"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
require("../game/engine.js");
const {encode,decode}=FIFOSCore;
const head="FIFOSPACK1\n",mark="\u0001";

test("bounded token batches reproduce the legacy packet, including escaped strings and unknown dictionary entries",()=>{
 const data=Array.from({length:2431},(_,round)=>({round,home:"서울",away:"골대 ⚽",score:round%6,
  note:'줄바꿈\n따옴표" 역슬래시\\'+mark,player:"A-"+round,short:"X",special:"a\tb"}));
 const packed=encode(data),json=JSON.stringify(data);
 assert.ok(packed.startsWith(head));
 const at=packed.indexOf("\n",head.length),dict=JSON.parse(packed.slice(head.length,at));
 const map=new Map(dict.map((s,i)=>[s,mark+String.fromCharCode(256+i)]));
 const body=json.replace(/"(?:[^"\\]|\\.)*"/g,s=>map.get(s)||s);
 assert.equal(packed,packed.slice(0,at+1)+body);
 assert.equal(decode(packed),json);
 assert.deepEqual(JSON.parse(decode(packed)),data);
 assert.equal(decode(encode([])),"[]");
 assert.throws(()=>decode(head+"[]\n"+mark+"a"),/토큰 손상/);
 assert.throws(()=>decode(head+"[false]\n"),/사전 손상/);
 assert.equal(decode(packed),json);
});
