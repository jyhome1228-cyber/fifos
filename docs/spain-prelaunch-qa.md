# Spain pre-release audit — 2026-12-27

**Not released.** Both league data files retain IN_DEVELOPMENT, and the public career, club directory, and competition country registries remain unchanged.

## Verified

- Division 1: 20 clubs, 540 players, 60 three-by-three portrait atlases; division 2: 18 clubs, 486 players, 54 atlases.
- All 114 actual WebP files downloaded and decoded, 1,254 × 1,254, with alpha, matching registered SHA-256 and length. All 1,026 crops had nonempty foreground and transparent pixels; crop and clipping coordinates are within bounds. All 76 primary/reverse SVG crest files parse.
- All 1,026 player IDs, normalized Latin and Korean names, portrait slots, birth date/age, positions, attributes, XI membership, and jersey numbers checked. 23 division-one overall values and six club strength values recalculated; ranks refreshed.
- Shared rules: two automatic promotions/relegations, third/fourth of tier two play upper tier's 17th/18th in one-leg retention playoffs, no lower relegation. 380 + 306 league fixtures and nine controlled season transition paths tested.
- Domestic cup: 38 entrants, preliminary six ties and 26 byes, 37 knockout ties. Five-country European expansion: 20 entrants in each tournament, four groups of five, 16 qualify, two legs to semifinal, single final.
- Regression: existing 10 leagues × four season transitions and 51 live-engine playoff/European matches passed.

- PC (1440×960) and mobile (390×844) local browser: Spain onboarding, standings for both tiers, domestic cup draw and all eight rounds, European group tables, third-place playoff and season rollover. No horizontal document overflow or JavaScript page errors. Five-cup selector and 12-league desktop grids adjusted. Three live-engine Spanish sessions (league, domestic cup, playoff) completed.

## Final preflight

- Replaced 36 portraits across 18 sheets, including two Q sheets. All 1,026 slots checked again. No top-edge carryover above the review threshold (27% opaque coverage across the top three rows). The central face patch correlation screen at 0.90 flagged 13 pairs before and zero after. It is a heuristic, not an identity guarantee.
- Three transparent 768px trophy renders wired to standings and cup views.
- Game switch in game/engine.js stays false. Local browser QA flips it in memory only. The public directory roster list remains separate and disabled for Spain.

## Reproduction

`node tests/spain-prelaunch.test.cjs` (full Spain asset/data and season model check)

Serve the repo on localhost, then run `SPAIN_QA_URL=http://127.0.0.1:8873 node tests/spain-prelaunch-browser.test.mjs` with Playwright installed. Test activation exists in that browser context only.
