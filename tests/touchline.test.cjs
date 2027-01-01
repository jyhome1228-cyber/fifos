'use strict';
// Run with node --test tests/touchline.test.cjs, without the browser or a saved career.
const test = require('node:test');
const assert = require('node:assert/strict');
require('../game/tactics.js');
require('../game/match.js');
require('../game/touchline.js');

const T = globalThis.FIFOSTactics;
const TL = globalThis.ForzaTouchline;
const plans = ['press', 'balanced', 'counter'];
const order = (minute, side = 'home', extra = {}) => ({
  minute, type: 'tactics', side, ai: false, ...TL.preset('press', T.DEFAULT), ...extra
});
const shot = (minute, side, xg = .1, extra = {}) => ({ minute, side, type: 'miss', xg, ...extra });
const visible = (home = 0, away = 0, events = [], incidents = []) => ({
  home: { goals: home }, away: { goals: away }, events, incidents
});
const session = (extra = {}) => ({
  minute: 74, ownHome: true, changes: [], fixture: { home: 'H', away: 'A', report: {} },
  ...TL.preset('balanced', T.DEFAULT), ...extra
});

test('Quick plans replace team instructions, preserve individual orders and recognize custom settings', () => {
  let old = T.toggleOrder({ ...T.DEFAULT, direction: 'right', width: 'wide' }, 'ENG3-B-10', 'mark');
  old = T.toggleOrder(old, 'ENG3-B-07', 'foot');
  const initial = structuredClone(old);
  for (const key of plans) {
    const p = TL.preset(key, old);
    assert.equal(p.tactic, T.PRESETS[key].tactic);
    assert.deepEqual(p.detail, T.withOrders(T.PRESETS[key].detail, old));
    assert.equal(TL.current(p.tactic, p.detail), key);
    assert.equal(TL.current(p.tactic, { ...p.detail, direction: 'left' }), '');
    assert.equal(TL.current('ultraAttacking', p.detail), '');
    p.detail.opposition['ENG3-B-10'].mark = false;
    assert.deepEqual(old, initial);
  }
  assert.equal(TL.current('balanced', undefined), 'balanced');
  for (const key of ['wide', 'unknown', '__proto__', undefined]) assert.equal(TL.preset(key, old), null);
});

test('The visible score and completed observations alone determine the recommendation', () => {
  const s = session();
  const v = visible(0, 1, [shot(72, 'away', .2, { type: 'goal' })]);
  const expected = TL.signal(s, v, 74, 'balanced');
  assert.equal(expected.key, 'press');
  // Change the unseen simulation, including the unannounced next goal.
  s.fixture.homeGoals = 5;
  s.fixture.awayGoals = 1;
  s.fixture.report = {
    timeline: [shot(75, 'home', .9, { type: 'goal' })],
    incidents: [{ minute: 80, side: 'home', type: 'red' }],
    changes: [order(79)], possessions: Array(90).fill(99)
  };
  assert.deepEqual(TL.signal(s, v, 74, 'balanced'), expected);
  assert.equal(TL.signal(s, visible(2, 1), 74, 'balanced').key, 'counter');
  assert.equal(TL.signal(s, v, 73, 'balanced'), null);
  assert.equal(TL.signal(s, v, 85, 'balanced'), null);
});

test('The second leg reverses the first-leg venues for both the home and away manager', () => {
  const fixture = { leg: 2, firstHome: 3, firstAway: 0 };
  // Current home leads 1–0, but trails 1–3 on aggregate.
  for (const ownHome of [true, false]) {
    const s = session({ ownHome, fixture });
    assert.equal(TL.signal(s, visible(1, 0), 74, 'balanced').key, ownHome ? 'press' : 'counter');
    assert.equal(TL.signal(s, visible(4, 0), 74, 'balanced').key, ownHome ? 'counter' : 'press');
  }
});

test('No competing hint during a manual instruction, dead ball, substitution or disciplinary scene', () => {
  const v = visible();
  for (const key of ['paused', 'finished', 'orderPending', 'goalScene', 'penaltyScene', 'ruling',
    'medicalScene', 'halftimeBreak', 'uiManagerOpen', 'firstKickoffDeadline', 'secondKickoffDeadline']) {
    assert.equal(TL.signal(session({ [key]: true }), v, 55, 'balanced'), null, key);
  }
  assert.equal(TL.signal(session({ changes: [order(54)] }), v, 55, 'balanced'), null);
  const sub = { minute: 54, type: 'sub' };
  assert.ok(TL.signal(session({ changes: [sub] }), v, 55, 'balanced'));
  const downToTen = visible(0, 1, [], [{ minute: 70, side: 'home', type: 'red' }]);
  assert.equal(TL.signal(session(), downToTen, 74, 'press').key, 'balanced');
  assert.notEqual(TL.signal(session(), downToTen, 74, 'balanced')?.key, 'press');
});

function report() {
  return {
    possessions: Array.from({ length: 90 }, (_, i) => i < 20 ? 31 : 69),
    timeline: [
      shot(13, 'home'), shot(15, 'home'), shot(18, 'away'),
      shot(20, 'home', .9, { type: 'goal' }), // The instruction minute is excluded.
      shot(21, 'away'), shot(22, 'home'), shot(23, 'home', .3, { type: 'save' }),
      shot(26, 'away'), shot(27, 'home', .6, { type: 'goal' }), shot(29, 'home')
    ]
  };
}
const numbers = text => (text.match(/\d+/g) || []).map(Number);

test('Review compares equal completed windows without the order minute or unrevealed future', () => {
  const r = report(), orders = [order(20)];
  assert.equal(TL.review(r, 'home', orders, 0, 22), null);
  assert.equal(TL.review({}, 'home', orders, 0, 90), null);
  const short = TL.review(r, 'home', orders, 0, 24);
  assert.equal(short.length, 4);
  assert.deepEqual(numbers(short.first), [0, 2]);
  assert.deepEqual(numbers(short.second), [31, 69]);
  const prefix = { possessions: r.possessions.slice(0, 24), timeline: r.timeline.filter(e => e.minute <= 24) };
  assert.deepEqual(TL.review(prefix, 'home', orders, 0, 24), short);
  const full = TL.review(r, 'home', orders, 0, 90);
  assert.equal(full.length, 8);
  assert.deepEqual(numbers(full.first), [2, 3]);
  assert.deepEqual(numbers(full.second), [1, 2]);
  const away = TL.review(r, 'away', [order(20, 'away')], 0, 90);
  assert.deepEqual(numbers(away.first), [1, 2]);
  assert.deepEqual(numbers(away.second), [2, 3]);
});

test('Adjacent user orders bound both sides of a review, including back-to-back changes', () => {
  const r = report();
  const bounded = TL.review(r, 'home', [order(16), order(20), order(25)], 1, 90);
  assert.equal(bounded.length, 3);
  assert.deepEqual(numbers(bounded.first), [0, 2]);
  assert.equal(TL.review(r, 'home', [order(20), order(23)], 0, 90), null);
  assert.equal(TL.review(r, 'home', [order(20), order(20)], 1, 90), null);
});

test('Recap selects only the user club’s tactical orders, preserving stoppage-time labels', () => {
  const f = { home: 'H', away: 'A', report: report() };
  const { report: r } = f;
  r.changes = [order(12, 'home', { ai: true }), { minute: 15, type: 'sub', side: 'home' },
    order(20, 'away'), order(45, 'home', { stoppageMinute: 2 }),
    order(90, 'home', { stoppageMinute: 4 })];
  const home = TL.recap(f, 'H');
  assert.equal((home.match(/<li\b/g) || []).length, 2);
  assert.match(home, /\+2\b/);
  assert.match(home, /\+4\b/);
  assert.equal((TL.recap(f, 'A').match(/<li\b/g) || []).length, 1);
  assert.equal(TL.recap(f, 'other'), '');
  assert.equal(TL.recap({ home: 'H', away: 'A' }, 'H'), '');
  r.changes = [order(12, 'home', { ai: true })];
  assert.equal(TL.recap(f, 'H'), '');
});

test('An added-time shot is not a regular-minute sample and a 90+ order has no later comparison', () => {
  const r = { possessions: Array(90).fill(50),
    timeline: [shot(45, 'home'), shot(45, 'home', .2, { stoppageMinute: 1 }), shot(48, 'home')] };
  const beforeHalf = TL.review(r, 'home', [order(42)], 0, 50);
  assert.deepEqual(numbers(beforeHalf.first), [0, 2]);
  assert.equal(TL.review(r, 'home', [order(90, 'home', { stoppageMinute: 4 })], 0, 90), null);
});

function touchlineNode() {
  const nodes = new Map();
  const buttons = plans.map(livePlan => ({
    dataset: { livePlan },
    setAttribute(key, value) { this[key] = value; },
    toggleAttribute(key, value) { this[key] = value; }
  }));
  return {
    dataset: {}, buttons,
    querySelector(key) {
      if (!nodes.has(key)) nodes.set(key, { textContent: '' });
      return nodes.get(key);
    },
    querySelectorAll() { return buttons; }
  };
}

test('Live review waits for completion of the third minute, even across a pending ruling', () => {
  const s = session({ minute: 23, changes: [order(20)], spatialProgress: .8,
    fixture: { report: report() }, ...TL.preset('press', T.DEFAULT) });
  const n = touchlineNode();
  TL.update(n, s, visible());
  assert.notEqual(n.dataset.mode, 'impact');
  s.spatialProgress = 1;
  s.ruling = { stage: 'checking' };
  TL.update(n, s, visible());
  assert.notEqual(n.dataset.mode, 'impact');
  s.ruling = null;
  TL.update(n, s, visible(), true); // A legacy report is still revealing the current minute.
  assert.notEqual(n.dataset.mode, 'impact');
  TL.update(n, s, visible());
  assert.equal(n.dataset.mode, 'impact');
  assert.deepEqual(numbers(n.querySelector('[data-tl-message]').textContent), [0, 2, 31, 69]);
});

test('A visible recommendation never changes the active tactic, and pending orders lock repeat input', () => {
  const n = touchlineNode();
  const s = session({ spatialProgress: .65 });
  const v = visible(0, 1);
  const starting = structuredClone(s);
  TL.update(n, s, v);
  assert.notEqual(n.dataset.mode, 'decision');
  s.spatialProgress = 1;
  TL.update(n, s, v);
  assert.equal(n.dataset.mode, 'decision');
  const selected = key => n.buttons.filter(b => b[key] === true || b[key] === 'true').map(b => b.dataset.livePlan);
  assert.deepEqual(selected('aria-pressed'), ['balanced']);
  assert.deepEqual(selected('data-suggested'), ['press']);
  assert.deepEqual(s, { ...starting, spatialProgress: 1 });
  s.orderPending = true;
  TL.update(n, s, v);
  assert.deepEqual(selected('data-suggested'), []);
  assert.ok(n.buttons.every(b => b.disabled));
  s.orderPending = false;
  s.finished = true;
  TL.update(n, s, v);
  assert.ok(n.buttons.every(b => b.disabled));
});

test('Late-game recommendations respect the first leg, a plan already in use and AI-only changes', () => {
  const s = session({ changes: [order(73, 'away', { ai: true })] });
  assert.equal(TL.signal(s, visible(0, 1), 74, 'balanced')?.key, 'press');
  assert.notEqual(TL.signal(s, visible(1, 0), 74, 'counter')?.key, 'press');
  assert.notEqual(TL.signal(s, visible(0, 1, [shot(71, 'away')]), 74, 'press')?.key, 'counter');
  s.fixture.leg = 1;
  assert.notEqual(TL.signal(s, visible(0, 1), 74, 'balanced')?.key, 'press');
});

test('The secondary comparison switches on actual opponent shot count, independent of xG', () => {
  const r = report();
  r.timeline = [shot(18, 'away', .4), shot(21, 'away', .3), shot(22, 'away', .1)];
  const compare = () => numbers(TL.review(r, 'home', [order(20)], 0, 24).second);
  assert.deepEqual(compare(), [1, 2]);
  r.timeline.pop();
  assert.deepEqual(compare(), [31, 69]);
});

test('Opponent goals, saves and misses each count as one attempt while added-time attempts stay out', () => {
  const r = report();
  r.timeline = [
    shot(40, 'away', .3, { type: 'goal' }),
    shot(42, 'away', .2, { type: 'save' }), // Instruction minute.
    shot(43, 'away', .4, { type: 'save' }),
    shot(44, 'away'),
    shot(45, 'away', .6, { type: 'goal' }),
    shot(45, 'away', .4, { type: 'goal', stoppageMinute: 2 })
  ];
  assert.deepEqual(numbers(TL.review(r, 'home', [order(42)], 0, 45).second), [1, 3]);
});

test('A late cue follows newly announced goals and disappears during a manual change', () => {
  const n = touchlineNode(), s = session({ minute: 82, spatialProgress: .45 });
  const active = () => n.buttons.filter(b => b['data-suggested']).map(b => b.dataset.livePlan);
  TL.update(n, s, visible(0, 1));
  assert.deepEqual(active(), ['press']);
  TL.update(n, s, visible(2, 1));
  assert.deepEqual(active(), ['counter']);
  s.uiManagerOpen = true;
  TL.update(n, s, visible(2, 1));
  assert.deepEqual(active(), []);
  s.uiManagerOpen = false;
  s.changes.push(order(82));
  TL.update(n, s, visible(2, 1));
  assert.deepEqual(active(), []);
});

test('Already active late-game decisions cannot be reversed by old shot pressure', () => {
  const s = session({ minute: 84 });
  const pressure = [shot(65, 'away'), shot(70, 'away'), shot(74, 'away', .6, { type: 'goal' })];
  for (const minute of [74, 79, 84]) {
    assert.equal(TL.signal(s, visible(0, 1, pressure), minute, 'press'), null);
    assert.equal(TL.signal(s, visible(1, 0), minute, 'counter'), null);
  }
});

test('A quiet spell uses the actual pass counts and strips stoppage-time possession and passes', () => {
  const r={possessions:Array(90).fill(50),timeline:[],spatialMetrics:Array.from({length:90},()=>({home:{completedPasses:2}}))};
  r.possessions[44]=89;
  r.spatialMetrics[44].home.completedPasses=15;
  r.addedTime={first:{possessionSamples:[41,100,100],metricSamples:[{home:{completedPasses:1}}]}};
  const before=structuredClone(r),a=TL.review(r,'home',[order(42)],0,45);
  assert.deepEqual(numbers(a.first),[6,5]);
  assert.deepEqual(numbers(a.second),[50,47]);
  assert.deepEqual(r,before);
});

test('Coach uses the latest completed ten minutes and never counts unannounced shots', () => {
  const s=session(),v=visible(0,0,[shot(3,'away'),shot(23,'away')]);
  assert.equal(TL.signal(s,v,12,'balanced')?.key,'counter');
  assert.equal(TL.signal(s,v,21,'balanced')?.key,'press');
});

test('Two changes a minute apart do not leave a misleading comparison on screen', () => {
  const n=touchlineNode(),s=session({minute:26,spatialProgress:1,changes:[order(19),order(20)],fixture:{report:report()},...TL.preset('press',T.DEFAULT)});
  TL.update(n,s,visible());
  assert.equal(n.dataset.mode,'applied');
  assert.match(n.querySelector('[data-tl-message]').textContent,/비교할 시간/);
});

test('Live ambience backs off on network errors and never sends an HTTP error page to the audio decoder', async () => {
  const vm=require('node:vm'),fs=require('node:fs');
  let now=0,tick,click,decodes=0,attempts=0;
  const session={quick:false};
  class AudioContext {
    state='running';
    currentTime=0;
    decodeAudioData(){decodes++;return Promise.resolve({});}
  }
  const context={
    URL,AudioContext,performance:{now:()=>now},localStorage:{getItem:()=>null},
    document:{currentScript:{src:'https://game.invalid/stadium-audio.js'},getElementById:()=>null,
      addEventListener(type,fn){if(type==='click')click=fn;}},
    window:{AudioContext,addEventListener(){}},setInterval(fn){tick=fn;},
    fetch:async url=>{
      let status=404;
      if(url.pathname.endsWith('stands8.mp3'))status=++attempts===1?503:404;
      return {ok:false,status,arrayBuffer(){throw Error('Unexpected download');}};
    }
  };
  vm.runInNewContext(fs.readFileSync(require.resolve('../game/stadium-audio.js'),'utf8'),context);
  const flush=()=>new Promise(resolve=>setImmediate(resolve));
  context.window.ForzaStadium.watch(()=>session,()=>'live');
  click({target:{}});await flush();
  for(now=250;now<5000;now+=250){tick();await flush();}
  assert.equal(attempts,1);
  tick();await flush();assert.equal(attempts,2);
  for(now=5250;now<65000;now+=250){tick();await flush();}
  assert.equal(attempts,2);tick();await flush();assert.equal(attempts,3);
  assert.equal(decodes,0);
});

test('a confirmed order stays visible during the goal, while an unconfirmed one never claims success',()=>{
 const n=touchlineNode(),s=session({minute:23,goalOrderMinute:22,goalScene:{},orderPending:true,
   changes:[{type:'tactics',minute:23}],spatialProgress:.67});
 TL.update(n,s,visible());
 assert.notEqual(n.dataset.mode,'applied');
 s.orderPending=false;
 TL.update(n,s,visible());
 assert.equal(n.dataset.mode,'applied');
 assert.match(n.querySelector('[data-tl-message]').textContent,/재개/);
 s.actionError='취소';TL.update(n,s,visible());
 assert.equal(n.dataset.mode,'error');
});
