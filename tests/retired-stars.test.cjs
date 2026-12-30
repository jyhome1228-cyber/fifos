"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
require("../game/player-packs");
require("../game/enhancement");
require("../game/roster");
require("../game/star-up");
require("../player-cards");

const player = { id: "ENG3-E-02", nameKo: "마마두 사르 디엔", position: "CB", overall: 65,
  stats: { pace: 56, shooting: 43, passing: 55, dribbling: 54, defending: 67, physical: 74 } };
const materials = [1, 2, 3].map(n => ({ id: "material-" + n, overall: 65 }));
const team = { id: "ENG3-E", players: [player, ...materials] };

test("retired star upgrades preserve old boosts, consumed cards and EP on reload", () => {
  const history = materials.map((p, i) => ({
    cardId: "card-" + (i + 1), playerId: p.id, packId: "reward", cost: 0, matchKey: "legacy-" + i
  }));
  const save = {
    clubId: team.id, fixtures: [], sponsorIncome: 9000,
    specialPacks: { version: FIFOSPlayerPacks.VERSION, history, spent: 0, owned: history.map(h => h.playerId) },
    matchRewards: Object.fromEntries(history.map(h => [h.matchKey, h])),
    starAttempts: history.map((h, from) => ({ id: player.id, from, success: true, cardId: h.cardId, material: h.playerId }))
  };
  FIFOSPlayerPacks.ledger(save, team.players);
  assert.throws(() => FEStars.attempt(save, team, team.players, player.id, "card-1"), /스타 강화가 종료/);
  assert.equal(FIFOSEnhancement.ledger(save).spent, 6000);
  assert.deepEqual(FIFOSPlayerPacks.cardCopies(save).map(c => c.state), ["sold", "sold", "sold"]);
  const boosted = FIFOSRoster.withTeam(save, team).players.find(p => p.id === player.id);
  assert.equal(boosted.overall, player.overall + 3);
  for (const [key, value] of Object.entries(player.stats)) assert.equal(boosted.stats[key], value + 3);
  assert.deepEqual(FIFOSEnhancement.player(JSON.parse(JSON.stringify(save)), boosted), boosted);
});

test("squad, profile and player cards omit retired stars while keeping current enhancement badges", () => {
  const source = readFileSync(require.resolve("../game/game.js"), "utf8");
  const squad = source.slice(source.indexOf("function squadBoardRow("), source.indexOf("function handlePlayerPlan("));
  assert.match(squad, /squad-board-ovr/);
  assert.match(squad, /profile-overall/);
  assert.doesNotMatch(squad, /sq-stars|profile-stars|스타 강화|★|☆/);
  for (const starLevel of [0, 3, 5]) {
    const html = FIFOSPlayerCards.art({ ...player, starLevel, enhancementLevel: 2 }, team, "http://localhost/");
    assert.doesNotMatch(html, /fe-stars|★|☆|aria-label="\d성"/);
    assert.match(html, /aria-label="강화 \+2"/);
    if (starLevel === 5) assert.match(html, /fe-apex/);
  }
});
