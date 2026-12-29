# Serie Terza and Serie Quarta public release QA — 2026-12-29

Public game and directory released at commit `a9e09e4ed08b43572fcd2c5d1d79c1aba51538a4`, followed by corrected release `24194badc1720ba64a46fcdef0c04bd2b6b20397`. GitHub Pages deployment succeeded; live game references `ita34live2`, and both live league JSON SHA-256 hashes matched the corrected release files.

## Release scope

- ITA3 and ITA4 each 16 teams, 27 players per team (32 clubs, 864 players, 96 alpha WebP atlases total). 17 regular active leagues, 306 clubs, 8,118 players.
- Public game registry and directory use identical league lists; homepage offers all four Italian divisions. Original staged sources remain as historical inputs, not a second active registry.
- Verified 96 new atlas hashes and exact original roster player records. Existing player skills, IDs, names and age unchanged. Recomputed 16 ITA4 club summary ratings using the existing 80% starters / 20% bench formula; corrected associated averages and rank ordering. New league marks and trophies, stadium photo catalogue assignment and alpha-cell crop entries included.
- 864 player appearance palettes now available synchronously by exact artwork path and tile; same skin, hair and haircut for pack aliases. Existing card-palette regression: 8,536 profiles, 2,201 photo-informed traits, pass. New lower-league release test and six staged-source checks pass. Player stories still use the existing rollout fallback for clubs not yet authored.

## Performance

- Compact precipitation from 1,500 to 900 particles (heavy weather still doubles count); max 24 Hz compact uploads, no repeated paused uploads.
- Compact resolution can step down after sustained measured GPU pressure, with a 0.55 ratio floor and a smaller backing-buffer budget. Do not upscale strained compact GPU during restarts/celebration; avoid tiny repeated canvas resizes. No change to player geometry, game rules or score calculations.
- Pre-release local solo mobile viewport 390×844, 4th-tier rainy cup: median 57.7 FPS, sampled min 32.1, max 60.1. Previous pre-fix 4.9 was one kickoff sample in a concurrent software-rendered run, **not** a controlled before/after comparison.
- Public tests below use Chromium SwiftShader with two concurrent browser processes. FPS are sampled renderer metrics (median/min/max), not physical-device benchmarks. Significant PC/mobile transient lows remain; further real hardware performance profiling is recommended.

## Public browser verification

Actual URL https://forzaeleven.com/game/ ; fresh isolated local careers, existing first-career ENG3 restriction bypassed solely for testing through fresh browser storage. No user/cloud account data changed. PC viewport 1440×900; mobile touch emulation 390×844. All games used actual 3D renderer with 22 players and complete result, no preset score. Cup lead-in simulated six ordinary league rounds using unmodified engine outcomes, then played round of 64 in the UI. Tests ran in two concurrent pairs.

| Device | Division | Competition | Result (home–away) | Result saved | FPS median/min/max |
|---|---|---|---|---|---|
| PC | ITA3 | League | ITA3-A 1–1 ITA3-P | Round 2 | 23.5 / 6.7 / 46.2 |
| Mobile | ITA3 | League | ITA3-A 3–1 ITA3-P | Round 2 | 46.1 / 14.0 / 60.1 |
| PC | ITA4 | Cup round of 64 | ITA4-C 1–0 ITA4-A | Cup saved, round 7 | 22.2 / 6.5 / 37.9 |
| Mobile | ITA4 | Cup round of 64 | ITA4-C 0–0 ITA4-A | Cup saved, round 7 | 44.5 / 9.2 / 57.8 |

All four matches had zero uncaught JS errors, zero failed same-origin HTTP requests. Rain effect reports 900 particles in both cup games. Competition mark renders original colors on PC (filter none); mobile layout intentionally hides the mark on narrow viewport. Scorelines above are normal-time score fields; shootout winner is not inferred from a draw.

Live homepage/directory browser check on both viewports: four Italian divisions, 16 club cards per new league, 27 roster cards in sample club A of each tier, player detail opened and source portrait fetched HTTP 200, JS errors 0. First released UI verified, corrected live JSON and asset cache-version verified subsequently.

## Competition season regression

Run the original match engine on the corrected release code with all 16 clubs per tier (32 careers, natural engine results, deterministic QA seeds). ITA3-A/E/G promoted to ITA2; ITA4-B/D/K promoted to ITA3. ITA4-B qualified via 4th-place playoff. Reciprocal relegations/retention and team membership checked at each adjacent tier, next season opening fixture and domestic cup count checked.

Italy 68 entrants (20/16/16/16); each lower tier 30 rounds and 240 fixtures. Cup: 4 preliminary ties with 60 byes, round of 64/32/16, quarterfinals and semifinals two legs, final. All 9 cup stage records and reversed second legs validated; existing already-started 36-team and intermediate 52-team saves preserve entrants, next season expands to 68. This uses engine season simulation, not physically playing every fixture's 3D animation.

## Remaining broader regression notes

- The first release exposed stale ITA4 team strength and missing static palettes, fixed in corrected release.
- Player profile CI then failed because full-league test was not merging the Italy-specific alpha clip file. Regression fixture now includes it, in line with game and directory. The focused release test verifies all 864 clips and atlas hashes. A complete-checkout rerun is needed to verify the full profile CI; the local sparse assets do not include all earlier leagues.
- Existing special competition reward and football-flow average goal failures also reproduce before this release (prior workflow and baseline test, respectively). Separate magazine browser selector and general career 3D browser automation timeouts are still reported by broader CI, not fixed or hidden by this targeted release. Approved head, event, player stories workflows passed on corrected release; the four targeted production browser tests passed independently.
- No physical phone, cloud-account synchronization, or individual close-up inspection of all 864 3D faces. Existing ENG3 first-career policy remains intact.

## Reproduction

```sh
node tests/italy-lower-release.test.cjs
node tests/card-palette.test.mjs
node staging/check-italy4-season.cjs .
ITA_QA_TIER=ITA3 node staging/check-italy4-season.cjs .
ITA4_QA_URL=https://forzaeleven.com/game/ ITA_QA_TIER=ITA3 ITA4_QA_DEVICE=desktop ITA4_QA_MATCH=league node tests/italy-lower-browser.test.mjs
ITA4_QA_URL=https://forzaeleven.com/game/ ITA_QA_TIER=ITA4 ITA4_QA_DEVICE=mobile ITA4_QA_MATCH=cup node tests/italy-lower-browser.test.mjs
node tests/italy-lower-portal.test.cjs
```

Use Playwright Chromium, optionally `CHROMIUM_PATH` and `ITA_QA_PROXY` for the browser environment. Repeat each game command with the other device to reproduce all four cases.
