"use strict";
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const {test} = require("node:test");
const {runInNewContext} = require("node:vm");

const script = readFileSync(process.env.ORDER_WORKER_SOURCE || join(__dirname, "../game/order-worker.js"), "utf8");
const stride = 22 * 4;
function minute(number) {
  const positions = new Float64Array(26 * stride);
  return Array.from({length: 26}, (_, i) => ({
    minute: number,
    players: {motion: positions.subarray(i * stride, (i + 1) * stride).fill(number + i / 100)}
  }));
}

function replay(frames, action) {
  const messages = [];
  const self = {
    postMessage(data, transfer) {
      // Use actual detachment semantics, including a second send of a stale buffer.
      messages.push(structuredClone(data, {transfer}));
    }
  };
  const FIFOSAI = {simulateOrder: () => ({run: {frames}})};
  runInNewContext(script, {self, FIFOSAI});
  self.onmessage({data: {args: {7: [action]}}});
  return messages;
}

test("a goal at 68 minutes stays readable on both sides of the batch boundary", () => {
  const frames = Array.from({length: 69}, (_, i) => minute(i + 1));
  const goalContact = {players: {motion: new Float64Array(stride).fill(0.375)}};
  frames[67][25].goalContact = frames[68][0].goalContact = frames[68][1].goalContact = goalContact;
  const [first, second, end] = replay(frames, {minute: 66, step: 1});
  assert.deepEqual([first.start, second.start], [65, 68]);
  const before = first.batch[2][25].goalContact;
  const after = second.batch[0][0].goalContact;
  assert.equal(goalContact.players.motion.byteLength, 704);
  assert.deepEqual(before.players.motion, goalContact.players.motion);
  assert.deepEqual(after.players.motion, goalContact.players.motion);
  assert.equal(after, second.batch[0][1].goalContact);
  assert.deepEqual(end, {run: {frames: null}, seed: undefined, cacheKey: 1, streamed: true});
});

test("normal minute buffers transfer once, preserving views and already played minutes", () => {
  const frames = Array.from({length: 5}, (_, i) => minute(i + 1));
  const buffers = frames.map(samples => samples[0].players.motion.buffer);
  const [first, last, end] = replay(frames, {minute: 1});
  assert.deepEqual([first.start, first.batch.length, last.start, last.batch.length], [1, 3, 4, 1]);
  assert.ok(buffers[0].byteLength > 0);
  assert.ok(buffers.slice(1).every(buffer => buffer.byteLength === 0));
  for (const samples of [...first.batch, ...last.batch]) {
    assert.equal(samples[0].players.motion.buffer, samples[25].players.motion.buffer);
    assert.equal(samples[25].players.motion[stride - 1], samples[0].minute + 0.25);
  }
  assert.equal(end.streamed, true);
});

test("superseded forecasts stop at a yield and the same worker can stream a fresh instruction",()=>{
 let scheduled,now=0,visits=0;
 const messages=[];
 const self={postMessage:data=>messages.push(data)};
 const FIFOSAI={
  *orderSteps(){visits++;yield 1;visits++;throw Error("resumed stale preview");},
  simulateOrder:()=>({run:{frames:[[],minute(2)]},seed:"next",segments:new Map()})
 };
 runInNewContext(script,{self,FIFOSAI,performance:{now:()=>now+=25},
  clearTimeout:()=>{},setTimeout:fn=>{scheduled=fn;return 1;}});
 const args={7:[{minute:1}]};
 self.onmessage({data:{args,previewId:12}});
 assert.equal(visits,1);assert.equal(typeof scheduled,"function");
 self.onmessage({data:{abortPreview:11}});
 assert.equal(messages.length,0);
 self.onmessage({data:{abortPreview:12}});scheduled();
 assert.equal(messages[0].aborted,12);assert.equal(visits,1);
 self.onmessage({data:{args}});
 assert.equal(messages[1].batch[0][0].minute,2);
 assert.equal(messages[2].cacheKey,1);
});
