'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

for (const name of ['referees', 'engine', 'competitions', 'discipline', 'fitness',
  'lineup', 'tactics', 'season-stats', 'ratings', 'ai', 'match', 'spatial-engine', 'live']) {
  require('../game/' + name + '.js');
}
const { FIFOSCore: core, FIFOSLive: live, FIFOSTactics: details, FIFOSLineup: lineup } = globalThis;

async function kickoff() {
  // Run a compact league through the regular seeded engine, including replay frames.
  const league = core.world([require('../data/england-division-3.json')])[0];
  league.teams = league.teams.slice(0, 2);
  const [own, rival] = league.teams;
  const career = core.createCareer('QA', league, own.id, 'qa-live');
  career.detailTactics = details.toggleOrder({ ...details.DEFAULT, direction: 'right' },
    rival.players[0].id, 'press');
  const session = await live.create(career, league, 'balanced', false, true);
  assert.ok(session.frames.length);
  return session;
}

function advance(s, minute) {
  s.paused = false;
  while (s.minute < minute && !s.finished) live.tick(s);
  s.paused = true;
  assert.equal(s.minute, minute);
}

function order(s, key) {
  const preset = details.PRESETS[key];
  return live.setTactics(s, preset.tactic, details.withOrders(preset.detail, s.detail), true);
}

async function checkCommit(s, apply) {
  const minute = s.minute;
  const past = structuredClone(live.snapshot(s.fixture, minute));
  const frames = s.frames.slice(0, minute);
  const changes = structuredClone(s.changes);
  await apply();
  assert.equal(s.minute, minute);
  assert.deepEqual(live.snapshot(s.fixture, minute), past);
  assert.ok(frames.every((frame, i) => frame === s.frames[i]), 'Played replay minutes must be retained');
  assert.deepEqual(s.changes.slice(0, -1), changes);
  assert.equal(s.actions.length, changes.length + 1);
  assert.equal(s.changes.length, s.actions.length);
}

test('Live presets preserve confirmed play, substitutions, personal orders and the saved starting plan', async () => {
  const s = await kickoff();
  const career = structuredClone(s.previous);
  const startingPlan = structuredClone(s.plan);
  const side = s.ownHome ? 'home' : 'away';
  const storage = { getItem() { return this.data ?? null; }, setItem(key, value) { this.data = value; } };
  core.write(storage, s.previous);

  advance(s, 60);
  s.paused = false;
  assert.throws(() => order(s, 'press'), /일시정지/);
  s.paused = true;
  await checkCommit(s, () => order(s, 'press'));
  assert.equal(s.tactic, 'attacking');
  assert.equal(s.detail.pressing, 'high');
  assert.equal(s.detail.direction, 'free');
  assert.deepEqual(s.detail.opposition, career.detailTactics.opposition);
  const fixture = s.fixture;
  assert.ok(order(s, 'press') === s, 'Selecting the active preset must be a synchronous no-op');
  assert.ok(s.fixture === fixture);
  assert.equal(s.actions.length, 1);

  advance(s, 69);
  const byId = new Map(s.team.players.map(p => [p.id, p]));
  const sentOff = new Set(live.snapshot(s.fixture, s.minute).incidents.filter(e => e.type === 'red').map(e => e.playerId));
  const pair = lineup.slots(s.plan.formation).map((slot, index) => ({
    index, id: s.plan.bench.find(id => lineup.fit(byId.get(id), slot.position) > 0)
  })).find(({index, id}) => id && !sentOff.has(s.plan.ids[index]));
  assert.ok(pair && live.canSub(s));
  await checkCommit(s, () => live.substitute(s, pair.index, pair.id, true));
  advance(s, 74);
  await checkCommit(s, () => order(s, 'counter'));
  assert.equal(s.detail.approach, 'counter');
  advance(s, 82);
  await checkCommit(s, () => order(s, 'balanced'));
  assert.equal(s.tactic, 'balanced');
  assert.equal(s.subCount, 1);
  assert.deepEqual(s.windows, [69]);
  assert.equal(s.plan.ids[pair.index], pair.id);
  assert.deepEqual(s.previous, career);

  live.finish(s);
  assert.throws(() => order(s, 'press'), /일시정지/);
  const result = live.forStorage(s);
  core.update(storage, s.previous, result);
  const [saved] = core.read(storage);
  assert.deepEqual(saved.lineup, startingPlan);
  assert.equal(saved.tactic, 'balanced');
  assert.deepEqual(saved.detailTactics, career.detailTactics);
  const savedMatch = saved.fixtures.find(f => f.round === career.round);
  const { report } = savedMatch;
  const changes = report.changes.filter(c => !c.ai && c.side === side);
  assert.deepEqual(changes.map(c => [c.minute, c.type, c.tactic || c.in]), [
    [60, 'tactics', 'attacking'], [69, 'sub', pair.id],
    [74, 'tactics', 'defensive'], [82, 'tactics', 'balanced']
  ]);
  for (const change of changes.filter(c => c.type === 'tactics')) {
    assert.deepEqual(change.detail.opposition, career.detailTactics.opposition);
  }
  assert.deepEqual(changes, s.changes.map(change => ({ ...change, side, ai: false })));
  // Match the save format, which omits undefined optional fields such as offenderId.
  assert.deepEqual(live.snapshot(savedMatch, 90), JSON.parse(JSON.stringify(live.snapshot(s.fixture, 90))));
  const impact = details.impact(report, side, 90);
  assert.equal(impact.minute, 82);
  assert.ok(impact.before && impact.after && impact.length >= 3);
});

test('A late asynchronous order cannot replace a newer minute', async () => {
  const s = await kickoff();
  advance(s, 71);
  const fixture = s.fixture;
  const original = structuredClone(s.detail);
  const pending = order(s, 'counter');
  advance(s, 72);
  await assert.rejects(pending, /경기 상태가 변경/);
  assert.ok(s.fixture === fixture);
  assert.deepEqual(s.detail, original);
  assert.equal(s.tactic, 'balanced');
  assert.deepEqual(s.changes, []);
  assert.deepEqual(s.actions, []);
});
