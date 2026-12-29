# Italy IV → III: live, unforced season QA (2026-12-29)

## Method
Independent test-only local careers on the deployed FORZA ELEVEN game, 1440×900 desktop and 390×844 mobile touch emulation (headless Chromium / SwiftShader). Club: ITA4-N, Forge del Sannio. Used the actual quick-match/live engine and normal cup/playoff simulation, paid contract renewal and regular save/settlement functions. The isolated harness skips only the first-career England restriction and quick-match UI quota; it never assigns winning results, points, rankings or a destination league. The same club continues until actual promotion. Not every pre-promotion fixture was visually rendered. After promotion, both the season opener and the subsequent domestic Cup game were played through the actual 3D UI and full-time result screen on each viewport.

| Viewport | Season | End position | Points | Actual result |
| --- | --- | ---: | ---: | --- |
| PC | 2026/27 | 6 | 43 | Remained in Italy IV |
| PC | 2027/28 | 1 | 70 | Champions, automatic promotion to Italy III |
| Mobile | 2026/27 | 3 | 53 | Playoff vs ITA3-I, 0–0, won 5–4 on penalties, promoted to Italy III |

Every completed season had 240/240 league results, 30 user-club matches, a completed 68-club Coppa Prima and no outstanding playoff. Season confirmation and opening dialogs rendered without horizontal overflow or hidden action rows. Following promotion, the club remained the same, the next season correctly began at round 1, Italy division sizes were 20/16/16/16, Cup membership remained 68, and the new season and archived old division were present in the game state.

| Viewport | Next season 3D match | Result (user club first) | Frame-rate median (software-rendered) |
| --- | --- | --- | ---: |
| PC | Italy III round 1 | 0–1 | 21.6 |
| PC | Coppa Prima round of 64 | 4–1 | 35.6 |
| Mobile | Italy III round 1 | 2–1 | 55.4 |
| Mobile | Coppa Prima round of 64 | 2–0 | 41.7 |

All four matches reached full-time with 22 3D players and a recorded result in active career state. No renderer crash occurred. FPS is indicative only: both browser instances shared software rendering resources, and brief low-FPS samples were observed. No physical-device FPS claim is made.

## Fixes and remaining limitations
- Show previous and promoted division explicitly, highlight confirmed destination, preserve established logo assets and short reduced-motion-aware transitions.
- Show actual playoff score (including shootout) on season confirmation rather than discarding it.
- Remove empty third cell in the two-item carryover asset row.
- Added reproducible browser harness with correct persistence API, `core.read`, and support for preliminary cup ties before the first league game.
- Original live run reached and recorded all matches but its post-reload assertion invoked nonexistent `core.load`; the browser test itself failed at that step. No claim of live post-reload verification for those careers. The independent world-season regression passed 68 rollovers with persistent reload and stale-write checks; Italian release data and promotion-rule regression passed.
- Two existing Netherlands trophy URLs returned 404 in the deployed site; no Italy asset failure observed. This release does not alter Netherlands assets or 3D rendering budget.
- German division 3 is staged only: no production registration or changes to active German competition rules.
