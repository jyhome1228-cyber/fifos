# FORZA ELEVEN · 3D test, v9 — match rules and individual referees

Standalone stage: `/game/3d-test/`. Existing career game, teams, league data and production match engine are untouched. **Ball play** is the default; select **이동** to return to the movement benchmark.

## What's new in v9

- A 90-minute match (45+45, 6× match clock relative to the 20 Hz physics clock), estimated stoppage time, halftime break, opposite-team kickoff, mirrored presentation of switched ends, and a frozen final score/individual ratings. Full-time commands are disabled. A 1-minute verification mode is selectable for UI QA.
- The existing 18 fictional referee profiles in `game/referees.js` supply a fixture-scoped crew (chief plus two assistants); the chief may be selected before restart. The contact-based foul model uses actual reach, relative movement and fatigue, with deterministic calls/cards influenced by the crew's three weighted traits. Cards are attached to player identity: a second caution or direct red removes the player from participation and the rendered pitch, cannot be substituted, and fewer than seven active players abandons the match.
- Offside candidates are evaluated at kick contact against the ball/second-last opponent and penalized only on involvement by touching the ball. Direct goal-kick/corner/throw-in recipients are exempt. Whole-ball swept boundaries select throw-in, goal kick or corner from last touch; defensive-area fouls become penalties. Set pieces use dead-ball placement plus actual kick/ball physics and keeper response, with automatic substitutions at legal dead-ball cuts. Throw-ins currently use raised release physics rather than a bespoke animation.
- Test evidence: two independently simulated 90-minute matches with the same starting squad: RF-08 lenient, HOME 3–2 AWAY, four fouls, one caution, zero dismissals, ten offsides; RF-02 strict, HOME 3–0 AWAY, fifteen fouls, six cautions, one dismissal, eleven offsides. Same-contact synthetic test: 37 vs 15 calls, 16 vs 2 card decisions per 100 identical contact samples. These are deterministic scenarios, not claims about expected league averages. Other restart types including penalties were exercised with controlled awards and physical release, not artificially counted in the natural matches.
- Verification: `node --test game/3d-test/*.test.mjs` (14 passing tests). `node game/3d-test/tools/rules-browser-test.cjs` ran a real WebGL/worker short match, referee selection, formation change, one substitution, halftime, full-time, 23 ratings, one GLB load, no browser page errors, and no overflow at 390px. Software renderer was slow (9.6 FPS sampled); hardware performance has not been certified.
- Scope: this is the standalone 3D test, not yet wired to career fixtures/results. It implements core match rules, not the full Laws of the Game: no VAR, advantage, handling, interference-only offside, keeper fouls, restart infringements, competition-specific substitution windows/extra time/shootouts, or bespoke referee/throw-in animations. Stoppage time and ratings are gameplay approximations; penalty-area/spacing setup uses a simplified stopped-play cut.

## What's new in v8

- Both teams independently select **4-3-3, 4-4-2, 4-2-3-1 or 3-5-2** (plus the v6 mentality presets). Each has a genuine role-specific attacking/defending shape, unique formation slots, contextual support, marking, press and run selection. Formation orders or outfield role swaps update the planned targets immediately and filter physical movement using the existing acceleration/yaw limits. They do not change the current score, clock, player positions or pending kick. The goalkeeper slot stays protected.
- Role assignments are separate from logical player identity and visual slots. Position fit is based on the player's original test position and current assigned role; unfamiliar roles moderately reduce the effective technical/decision/defensive ratings, not the original ratings or condition. Shape changes persist through goals and restarts. The manager's mean CB line uses the current actual two or three centre backs.
- Seven distinct synthetic substitutes per side (GK, CB, FB, DM, CM, winger, striker); up to five substitutions per side. Orders reserve both outgoing slot/identity and incoming reserve, can be cancelled, reject stale identities, duplicate reservations, wrong-team and incompatible keeper changes. The bench cannot re-enter after use. No mid-action replacement: queued orders are applied only on a simulation tick at goal-to-kickoff or a genuine out-of-play boundary restart. A substitution during a boundary restart holds the stationary ball for a short 1.6-second stoppage.
- A substitute starts at full condition with original bench ratings and a fresh individual record; outgoing condition, movement and stats are archived under the original identity. Team stats/score remain unchanged. The same 22 renderer slots are reused; the swap happens at a stopped-play cut (not a simulated walk to/from the touchline), with a separately timed HOME/AWAY substitution overlay. Goal/event labels preserve the identity at the time of the event. Existing goal/kickoff cuts place players into the currently selected formation with non-overlapping start positions.
- Formation board, bench selection with position fit, condition, queue/cancel, position exchange, remaining quota and archived player records are integrated in the test screen. The worker sends static lineup/identity data only on revision, rather than every 20 Hz physics snapshot. No additional meshes, GLBs, animation mixers or renderer AI. Explicit reset restores original lineups, bench and 4-3-3.

### V8 validation

Four paired branches from the identical 12-second live match state produced distinct physical trajectories 8 seconds after a formation order. The order itself did not move any player or alter time, ball action or team statistics. Position swaps also preserve the immediate physical state; the new role's fit enters on the next physics tick.

Four 900-second checks (all formations) plus a changing-formation match were run. The changing-formation drill issued eight formation orders and made five substitutions per side, retaining a unique 22-player active group and ten archived identities. It produced 181 passes, 29 shots and a 2:2 score; maximum event gap 8.2 s and minimum sampled separation 0.866 m. The fixture checks individual-plus-archived totals against team totals, valid bounds/acceleration, queue/cancel, stale identity and team validation, goalkeeper replacement, goal attribution, real boundary hold, kickoff and reset. A 4-2-3-1 kickoff overlap discovered during testing was fixed by separating the attacking midfielder's restart position from the striker. Results are deterministic drill statistics, not production match balance.

The desktop and mobile Chromium UI integration test demonstrates independently changing formations, a role swap, queue/cancel/requeue, a real goal/boundary stoppage, two substituted identities, incoming player profile and condition, archive, overlay, resume, later live formation change, legacy movement mode and fresh lineup reset. At low quality both retained one GLB load and about 31,550 triangles / 38 draw calls. The original v1–v7 tests also continue to pass. An isolated software-rendered desktop A/B (1366×768, low quality, pitch visible) measured V7 at 17.0 / 14.4 FPS and V8 at 18.4 / 18.4 FPS over 4.5-second samples with the same geometry budget. The interactive post-substitution browser samples were more variable (desktop 4.2 FPS, emulated mobile 22.9 FPS); real GPU performance and sustained frame rate remain unverified.

Limitations: the browser path is still a test match with synthetic profiles, not the career squad, league schedule or production match result engine. Five substitutions are an explicit test rule, not full competition-specific rules (substitution windows, extra time, halftime or red-card adjustments). No animated touchline walk, physical device GPU benchmark or deployment verification is implied.

## Individual abilities and fatigue (v7 carried forward)

- The browser's ball-play mode enables 22 distinct synthetic profiles with nine ratings (1–99): pace, acceleration, passing, control, finishing, defending, decisions, stamina and goalkeeping. They are role-specific **test players**, not yet connected to the career roster.
- Pace and acceleration scale the existing movement caps. Running consumes continuous condition according to actual speed and exertion; endurance mitigates drain, walking/standing can recover a small amount. Fatigue progressively reduces movement, technical input ratings and reaction ability. Acceleration, braking and yaw remain bounded, and gait playback still follows actual speed. No new animation rig, player GLB or per-frame AI.
- Decision rating influences kick timing, pass-lane selection and support-run/press assignment. Passing and finishing introduce deterministic skill-dependent spatial error at the **actual animated kick contact**, rather than overriding final outcomes. Real interception, goal-frame and goalkeeper collision still decide the result. Control affects capture and trap delay. Defensive rating and opponent control influence contact reach and a seeded controlled-steal attempt with a cooldown. Keeper rating affects anticipation and swept save reach.
- Worker condition and cumulative individual statistics persist through goal/kickoff cuts and live manager orders; a fresh match resets them. The HUD shows each team's mean condition and selectable ratings, current speed, cumulative actual movement, passes, shots, steals and saves for every test player. Individual action counters reconcile with team totals. Fixes v6 team-pass HUD refresh during live events.
- The legacy engine fixtures still call `createBallDrill()` without attributes to reproduce the v6 benchmark; v7 test fixtures call `createBallDrill({abilities:true})`, while the v8 browser and worker use `createBallDrill({abilities:true,lineups:true})`. The optional `profiles` array accepts 22 normalized rating objects for controlled experiments.

### Controlled v7 tests

| Same initial state and physical command | Rating 40 | Rating 94 |
|---|---:|---:|
| Actual speed after 3 s (m/s), pace + acceleration varied | 5.179 | 6.296 |
| Travel after 3 s (m) | 10.903 | 13.564 |
| Mean actual release target error, 64 passes (m) | 0.684 | 0.130 |
| Mean actual release target error, 64 shots (m) | 1.934 | 0.340 |
| Shot target inside goal-frame clearance, out of 64 | 35 | 64 |
| Successful controlled steals, 64 identical reachable-contact fixtures | 0 | 39 |

Shot-target clearance is **not a goal or final on-target outcome**: real keeper/defender/goal-frame collisions can still intervene. The duel fixture places the ball near the low defender's reach limit; the results are not general success percentages. With the same 94 pace/acceleration at 35% starting condition, peak speed fell to 5.396 m/s and travel to 11.692 m. The 900-second full-match fixtures produced HOME mean condition of 97.8% defensive, 93.1% balanced and 92.3% attacking. Same starting conditions reproduce exactly.

A 5,400-second (108,000-tick) stress drill with 45 live manager order attempts ended with 68.2% / 70.4% mean condition, 1,212 passes, 112 shots, no prolonged stationary-ball deadlock (maximum event gap 7.3 s), minimum sampled player gap 0.812 m and max speed 6.277 m/s. It produced 35 goals, which explicitly requires future match-balance tuning; this is not a regulation 90-minute match with halftime, fouls or authentic set pieces. The CPU simulation alone measured about 0.027–0.053 ms/tick across short local runs; this is not a GPU benchmark.

Desktop (1366×768) and emulated mobile (390×844) Chromium browser checks passed: all 22 ratings selectable, real worker distance/condition changes, ability state unchanged while paused or giving manager orders, reset/mode switching, one original GLB fetch and no horizontal overflow. Sampled 31,454/31,550 triangles and 36/38 draws. Software-rendered short samples were 18.3/25.4 FPS; real device GPU performance and production deployment remain unverified.

## Live manager tactics (v6 carried forward)

- Live, independent HOME/AWAY manager orders: **수비형 (defensive), 균형형 (balanced), 공격형 (attacking)**. The default balanced preset preserves v5 behavior. The active 4-3-3 roles are unchanged; this is a mentality switch, not a new formation system.
- Presets affect actual simulation decisions: defensive/attacking line depth, team width, fullback overlap, press selection/reach/commitment, cover, counterattack and counterpress, support runs, pass preference, dribbling and shot selection. Targets are filtered, with the existing physical acceleration/turning limits; changing an order does not teleport players.
- The worker applies each validated order without advancing the physics clock, sends a revision/acknowledgment to the HUD, and retains tactics after goals and kickoffs. Explicit match reset restores balanced orders. The controls work while playing or paused; an order neither resets the score nor discards ongoing ball action.
- HUD displays the actual mean center-back distance from the team's own goal line and actual outfield team width. No renderer-driven AI, extra player geometry or duplicate GLB downloads. The stationary loose-ball recovery boundary now matches the pitch, including near the touchlines.

### Deterministic 22-player live tactics checks

Same seed, starting formation and balanced opponent, 900 simulation seconds per HOME preset:

| HOME preset | Mean CB line (m) | Mean width (m) | Press active (s) | HOME shots |
|---|---:|---:|---:|---:|
| Defensive | 18.22 | 35.34 | 333.3 | 1 |
| Balanced | 31.33 | 41.58 | 417.9 | 9 |
| Attacking | 37.01 | 43.48 | 490.7 | 17 |

A paired comparison forks an identical live state at 12 s and advances each preset another 8 s: defensive/attacking mean CB line 23.36/30.91 m, mean width 32.69/38.40 m. Physical state is identical at the instant of the order, then trajectories diverge. A fourth 900 s drill applies eight live orders across both teams, reaches the end without a stationary-ball deadlock, retains tactics across goals and produces 197 passes and 13 shots. These are deterministic drill outcomes, not calibrated league statistics or expected score guarantees.

The Chromium manager browser test checks live orders, paused physical-state invariance, independent team orders, rapid sequential acknowledgment, resume, explicit reset, legacy movement mode, render budget and responsive layout at desktop and emulated mobile viewports. Both passed with 31,454 rendered triangles, 36 draw calls, one original GLB fetch and 22 players in the sampled low-quality view. Software-rendered short FPS samples were 18.1 / 24.3; no physical GPU or deployment-performance claim is implied.

## Positional tactics (v5 carried forward)

- 4-3-3 roles: GK, LB, LCB, RCB, RB, LCM, DM, RCM, LW, ST, RW. In possession, the ball-side fullback can overlap while the far-side fullback and center backs preserve rest defense. The DM supports behind the ball; the two CMs form passing angles, the wingers retain width or attack the far post, and the striker stretches the back line.
- Out of possession: coordinated back line, distinct goal-side zonal marking of nearby threats, midfield screen and higher outlet. One committed primary presser and one cover player per defending team; commitment/hysteresis limit reassignment. A support runner holds a run briefly; conservative defender-depth cue prevents some premature runs but **does not adjudicate offside**.
- Possession/field position switch between build-up, progression, final third, counterattack, counterpress, defending, loose-ball contest and restart. Shape targets update at 5 Hz (or immediate possession change), then filter between plans. Physics and 22-player locomotion remain at fixed 20 Hz. No new per-frame renderer AI or geometry.
- Pass choice now uses projected opponent movement, receiver support/run, angle, progress and clearance. The dribbler chooses an open lane rather than a scripted sinusoidal zigzag and commits to that lane for ~0.48 s. When a committed presser is genuinely within ball reach and facing it, a controlled steal uses existing trap contact; no teleporting the ball. This is a simplified standing ball recovery, not a tackle animation, referee or foul system.
- Tactical movement has stronger relative-velocity braking, pitch-position smoothing, contact-aware steering and separation near congested positions. Players retain bounded acceleration, braking, turning and speed-dependent gait animation; movement benchmark remains unchanged. Not perfect collision physics or full foot IK.
- Live HUD displays each team's current phase, presser/cover or runner, role names and actual ball steals. The stage still supports wide, broadcast, close and player-tracking cameras.

## Finishing and goalkeeper mechanics (v4 carried forward)

- Forward build-up and contextual shot selection based on distance/angle to the goal. The shooter decelerates, plants, faces the target, and launches at the existing Kick_R contact frame. Deterministic target variation (including occasional misses) is for testing, not a player-finishing skill or balanced match-result engine.
- A ball with rolling friction, gravity, bounce, and shot flight up to 27 m/s. The goal line uses a swept whole-ball crossing test, inner post/bar clearance and approximate swept sphere/capsule rebounds. Goal geometry is shared with rendering. There is no full rigid-body physics or detailed collision mesh.
- Keepers track the ball, react to incoming shots, and parry or catch based on approach/reach. Two new lateral save clips (SaveLeft, SaveRight) use the same original skinned rig. Predictive reach and contact are simplified, not dynamic hand IK or motion capture. Outfielders can block shots.
- The scoring team receives one goal per crossing; a goal overlay and actual live score are displayed. The ball slows to a stop in the net, then a short celebration hold ends with an explicitly cut kickoff reset for the conceding team. Players reset to formation only at that dead-ball cut (no cross-pitch interpolation). Boundary recovery clears a lane for the restart taker.
- HUD displays test shots, on-target outcomes (a shot ending in a goal or goalkeeper intervention), saves, passes, possession and interceptions. These are **drill statistics**, not official match analytics.
- Still missing: full football rules (offside, fouls, authentic set pieces), goalkeeper dive/landing ragdoll or hand IK, calibrated player-ability-driven match outcomes (v7 introduces the underlying ability effects), match clock/half/full-time regulations, and career data linkage.

## Ball and movement engine carried forward

- A single ball with 0.11 m radius and exactly one owner or no owner. Dribbling uses bounded acceleration and alternating offsets; the ball can become loose. Simplified contact model rather than physically solved foot/ball collision.
- Passing evaluates distance, forward progress, lane clearance and receiver space. Kick_R is 0.90 s, with contact at 13/30 s; Trap is 0.60 s. Opponents can intercept. Nearest-player recovery lane prevents stationary-ball deadlocks. Boundary restart is simplified, not authentic throw-ins/corners.
- Fixed 20 Hz worker, 22 independent player states, acceleration (3.8 m/s²), braking (5.5 m/s²), max running speed (6.4 m/s), yaw limits, predictive local avoidance, timestamped snapshot interpolation.
- Original Player 03 GLB is unchanged and fetched once. 22 independent skinned clones share geometry and kit materials. Idle, Walk, Jog, Sprint use speed-linked gait phases; actions blend into locomotion.
- Two 4-3-3 formations; ball play adds support, pressing, passing, receiving and finishing targets using the same movement integrator.

| Level | Triangles / player | Use |
|---|---:|---|
| Original | 10,946 | Close player inspection |
| Medium | 3,000 | Near match-camera view |
| Low | 950 | Wide pitch view |

- Distance-based LOD hysteresis, pose frequency, frustum culling, shared reduced-size textures, adaptive quality and pitch mipmaps retained. No added player meshes; goal overlay is HTML, keeper clips add only animation channels.
- Four camera modes; automatic quality scaling; pause/hidden screen stops continuous draws. Ball physics is independent of render visibility while playing.
- Three.js 0.180.0 bundled locally with license. No runtime npm or CDN dependency. meshoptimizer is only used offline to generate index buffers.

## Run and verify

From repository root:

```sh
python -m http.server 8000
node game/3d-test/motion.test.mjs
node game/3d-test/ball-motion.test.mjs
node game/3d-test/tactics.test.mjs
node game/3d-test/manager-tactics.test.mjs
node game/3d-test/player-abilities.test.mjs
node game/3d-test/lineup.test.mjs
node game/3d-test/shot-physics.test.mjs
node game/3d-test/render-policy.test.mjs
node game/3d-test/assets.test.mjs
```

Open http://localhost:8000/game/3d-test/ in a WebGL2 browser. Select 볼 플레이 (default), 2× speed to preview faster, and 중계 or 선수 추적 for motion inspection.

V5 deterministic 900-second regression (reproduced by the v6 balanced preset): 22 players, 201 passes, 163 completions, 38 interceptions, 17 shots, 14 on-target outcomes, 8 goals (4:4), 6 goalkeeper saves, 1 outfield block, 2 woodwork contacts, 16 controlled steals, 58 possession transitions, 8 kickoffs and 2 boundary restarts. All eight tactical phases and 16 distinct role/intent targets were exercised. Minimum sampled player gap 0.818 m (v4 baseline 0.693 m), max horizontal ball speed 24.901 m/s. 4,423 tactical plans for 18,000 physics ticks. Same starting conditions give identical snapshots. These are drill results, not match balance or official analytics; 8 goals in 15 minutes is not a production tuning target.

CPU-only 900-second simulation repeated four times on this environment: 0.028–0.041 ms per physics tick (including initial warmup; no renderer). Software-rendered Chromium low-quality wide view: 31,550 triangles, 38 draws, 22 models; short sample 19.6 FPS at desktop 1366×768 / 26.1 FPS at emulated mobile 390×844. Actual GPU, thermal load and device performance remain unverified.

Tests cover role/formation fixtures, overlap and rest defense, unique defensive marking, locked presser, filtered target transitions, role/phase invariants, controlled steals, whole-ball goal detection in both directions, high/wide misses, frame contacts, duplicate score prevention, team-specific kickoff, reset snapshot cuts, deterministic simulation, boundary recovery, physics/locomotion limits and animation binding validation.

### Optional browser verification

With Playwright installed:

```sh
node game/3d-test/tools/browser-test.cjs
node game/3d-test/tools/ball-browser-test.cjs
node game/3d-test/tools/shot-browser-test.cjs
node game/3d-test/tools/tactics-browser-test.cjs
node game/3d-test/tools/manager-browser-test.cjs
node game/3d-test/tools/lineup-browser-test.cjs
```

Optional `FORZA_TEST_URL`, `FORZA_CHROMIUM`, `FORZA_SOFTWARE=1`, `FORZA_SCREENSHOTS=1`. The shot browser test checks desktop/mobile viewports, actual shots, keeper action sampling, score and goal overlay, kickoff, mode changes, pause/resume, reset, one GLB request and overflow. The v5 tactics browser test checks real ball steals/transition HUD, 22-player load, wide rendering budget, tracking LOD, pause/resume, mode changes/reset, one GLB load and desktop/mobile layout. Software-rendered Chromium readings are not physical device GPU performance guarantees.

## Rebuild offline assets (optional)

LOD: install `meshoptimizer@0.25.0` offline and run `node tools/build-lods.cjs` in this directory. Tests verify source GLB checksum and indices.

Original Player 03 Blender file (Blender 4.3):

```sh
blender -b /path/to/FORZA_ELEVEN_Player_03.blend -P tools/bake-gaits.py -- /tmp/forza-gaits.glb
python tools/extract-gaits.py /tmp/forza-gaits.glb
blender -b /path/to/FORZA_ELEVEN_Player_03.blend -P tools/bake-trap.py -- /tmp/forza-trap.glb
blender -b /path/to/FORZA_ELEVEN_Player_03.blend -P tools/bake-saves.py -- /tmp/forza-saves.glb
python tools/extract-actions.py /tmp/forza-trap.glb /tmp/forza-saves.glb
```

Only reduced index buffers and animation channels are extracted. Original mesh, texture and GLB remain unchanged.
