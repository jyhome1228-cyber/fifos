"use strict";
const assert=require("node:assert/strict");
require("../game/game-dialog.js");
require("../game/finance.js");
const api=globalThis.FIFOSDialogs;
const p=ClubFinance.partners.find(p=>p.name==="KAVORA");
const data={title:"스폰서 계약",brand:{name:p.name,src:"/sponsors/"+p.id+".svg"},amount:p.upfront,amountLabel:"즉시 지급 계약금",facts:[["계약 기간","2026/27 시즌 종료까지"]],copy:"이번 시즌에는 변경할 수 없습니다.",action:"계약 확정"};
const markup=api.markup(data,false);assert(markup.includes("KAVORA"));assert(markup.includes("2,380"));assert(markup.includes("계약 확정"));assert(markup.includes('data-decision="cancel"'));assert(api.markup({title:"<script>"},true).includes("&lt;script&gt;"));
let current,focused=0,removed=0;
const origin={isConnected:true,focus(){focused++}};
globalThis.document={activeElement:origin,body:{insertAdjacentHTML(_,html){const handlers={};current={html,open:false,addEventListener(k,fn){handlers[k]=fn},showModal(){this.open=true},close(){this.open=false;handlers.close?.()},remove(){removed++},querySelector(){return {focus(){}}},act(value){handlers.click({target:{closest(){return {dataset:{decision:value}}}},stopPropagation(){}})},escape(){handlers.cancel({preventDefault(){}})}};this.lastElementChild=current;}}};
(async()=>{
 let career={season:"2026/27",sponsorIncome:0};
 async function choose(){if(await api.ask(data))career=ClubFinance.sign(career,p.id);}
 let pending=choose();current.act("cancel");await pending;assert.equal(career.sponsorIncome,0);
 pending=choose();current.escape();await pending;assert.equal(career.sponsorIncome,0);
 pending=choose();assert.equal(await api.ask(data),false);current.act("confirm");await pending;assert.equal(career.sponsorIncome,p.upfront);assert.equal(career.sponsor.id,p.id);assert.throws(()=>ClubFinance.sign(career,p.id));
 const receipt=api.notice({kind:"success",title:"스폰서 계약 완료",amount:p.upfront});assert(current.html.includes("스폰서 계약 완료"));current.act("confirm");assert.equal(await receipt,true);
 assert.equal(removed,4);assert.equal(focused,4);
 console.log("PASS: sponsor confirmation, cancellation, Escape, one active modal, duplicate contract protection, receipt, focus restore and HTML escaping");
})().catch(e=>{console.error(e);process.exitCode=1});
