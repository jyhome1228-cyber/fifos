# FORZA ELEVEN · 3D test, v4 — finishing and goalkeepers

Standalone stage: `/game/3d-test/`. Existing career game, teams, league data and production match engine are untouched. **Ball play** is the default; select **이동** to return to the movement benchmark.

## What's new in v4

- Forward build-up and contextual shot selection based on distance/angle to the goal. The shooter decelerates, plants, faces the target, and launches at the existing Kick_R contact frame. Deterministic target variation (including occasional misses) is for testing, not a player-finishing skill or balanced match-result engine.
- A ball with rolling friction, gravity, bounce, and shot flight up to 27 m/s. The goal line uses a swept whole-ball crossing test, inner post/bar clearance and approximate swept sphere/capsule rebounds. Goal geometry is shared with rendering. There is no full rigid-body physics or detailed collision mesh.
- Keepers track the ball, react to incoming shots, and parry or catch based on approach/reach. Two new lateral save clips (SaveLeft, SaveRight) use the same original skinned rig. Predictive reach and contact are simplified, not dynamic hand IK or motion capture. Outfielders can block shots.
- The scoring team receives one goal per crossing; a goal overlay and actual live score are displayed. The ball slows to a stop in the net, then a short celebration hold ends with an explicitly cut kickoff reset for the conceding team. Players reset to formation only at that dead-ball cut (no cross-pitch interpolation). Boundary recovery clears a lane for the restart taker.
- HUD displays test shots, on-target outcomes (a shot ending in a goal or goalkeeper intervention), saves, passes, possession and interceptions. These are **drill statistics**, not official match analytics.
- Still missing: full football rules (offside, fouls, authentic set pieces), goalkeeper dive/landing ragdoll or hand IK, tactical/ability-driven outcomes, match clock/half/full-time regulations, and career data linkage.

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
node game/3d-test/shot-physics.test.mjs
node game/3d-test/render-policy.test.mjs
node game/3d-test/assets.test.mjs
```

Open http://localhost:8000/game/3d-test/ in a WebGL2 browser. Select 볼 플레이 (default), 2× speed to preview faster, and 중계 or 선수 추적 for motion inspection.

V4 deterministic 900-second regression: 22 players, 164 passes, 118 completions, 44 interceptions, 31 shots, 21 on-target outcomes, 12 goals, 9 goalkeeper saves, 1 outfield block, 3 woodwork contacts, 12 kickoffs; 8 boundary restarts. The same starting conditions give identical simulation states. Max sampled horizontal ball speed 25.047 m/s, min player gap 0.693 m. The high goal frequency is intentional only as a test of finishing interactions; match balance remains to be tuned.

Tests cover whole-ball goal detection in both directions, high/wide misses, frame contacts, duplicate score prevention, team-specific kickoff, reset snapshot cuts, deterministic simulation, boundary recovery, physics/locomotion limits and animation binding validation.

### Optional browser verification

With Playwright installed:

```sh
node game/3d-test/tools/browser-test.cjs
node game/3d-test/tools/ball-browser-test.cjs
node game/3d-test/tools/shot-browser-test.cjs
```

Optional `FORZA_TEST_URL`, `FORZA_CHROMIUM`, `FORZA_SOFTWARE=1`, `FORZA_SCREENSHOTS=1`. The shot browser test checks desktop/mobile viewports, actual shots, keeper action sampling, score and goal overlay, kickoff, mode changes, pause/resume, reset, one GLB request and overflow. Software-rendered Chromium readings are not physical device GPU performance guarantees.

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
