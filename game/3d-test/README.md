# FORZA ELEVEN · 3D test, v3 — ball play

Standalone stage: `/game/3d-test/`. Existing career game, teams, league data and production match engine are untouched. **Ball play** is the default; select **이동** (Movement) to return to the previous 22-player rendering benchmark.

## Ball interaction (v3)

- A single ball with a 0.11 m radius, position, rolling velocity, small ground-pass hop, gravity, friction, swept contact tests and rolling visual rotation. Physics runs in the existing fixed 20 Hz worker, not the renderer.
- Exactly one owner or no owner. Dribbling uses the owner's heading, speed, alternating foot-touch offsets and a bounded-acceleration ball follower; it has inertia and can genuinely become loose. This is a simplified contact-driven model, **not a physically solved foot/ball collision system**.
- Contextual pass selection evaluates teammate distance, forward progress, lane clearance and receiver space. The owner brakes and faces the selected teammate before kicking. Pass direction is locked for contact, and the ball travels to the receiving space without teleporting.
- The original Kick_R right-foot action is normalized to a 0.90 s clip; launch is synchronized to the authored contact at 13/30 s. New Trap (0.60 s) is authored on the same rig. A receiver anticipates the ball, cushions it with a damped velocity change and blends the action into locomotion.
- Opponents can cut a ground-pass path and recover loose balls. A nearest-player recovery lane prevents deadlock on a stationary ball. Touchline exits roll the ball inward after a player approaches the boundary; this is a **simplified restart**, not throw-ins, corners or the full laws of football.
- Match HUD: possession, actual successful/attempted passes, intercepts, current action and ball/owner marks. Player-tracking camera follows the ball owner or intended receiver.
- No shots, goals, final score, offsides, fouls, tackling animations, goalkeeper intelligence, or actual tactical match outcomes yet. All states are from the deterministic drill, not real league match data.

## Movement and rendering (v2 carried forward)

- Original Player 03 GLB remains byte-for-byte unchanged and is fetched once. 22 independent skinned clones share geometry and kit materials.
- Idle, Walk, Jog, Sprint clips use speed-linked gait phases. Original action/locomotion layer weights blend at contact. Full dynamic foot locking and perfect motion capture are not implemented.
- Same fixed-step acceleration (3.8 m/s²), braking (5.5 m/s²), run speed (6.4 m/s), yaw limits, prediction-based local avoidance, timestamped snapshots and render interpolation.
- Two 4-3-3 formations; ball play adds support, pressing, passing and receiving targets using the same movement integrator.

| Level | Triangles / player | Use |
|---|---:|---|
| Original | 10,946 | Close player inspection |
| Medium | 3,000 | Near match-camera view |
| Low | 950 | Wide pitch view |

- Distance-based LOD hysteresis, pose sampling frequency, frustum culling, shared reduced-size textures, adaptive quality and pitch mipmaps retained. Only the ball, owner ring, and ball ground marker are additional visual elements.
- Four camera modes; quality/scale auto tuning; pause/hidden screen stops continuous draws. Ball physics and formation state continue independently of visibility when playing.
- Three.js 0.180.0 bundled locally with license. No runtime npm or CDN dependency. meshoptimizer is only used offline for generating index buffers.

## Run and verify

From repository root:

```sh
python -m http.server 8000
node game/3d-test/motion.test.mjs
node game/3d-test/ball-motion.test.mjs
node game/3d-test/render-policy.test.mjs
node game/3d-test/assets.test.mjs
```

Open http://localhost:8000/game/3d-test/ in a WebGL2 browser. Select 볼 플레이 (default) and watch the ball; use 선수 추적 to inspect passing/trapping. Select 이동 for independent motion rendering comparisons.

The v3 deterministic 900-second regression tests 22 players, speed/turn/braking limits, pass/referee-independent interceptions, contact sync, continuous ball travel, boundary recovery and no stationary-ball deadlock. Result: 192 passes, 167 completed, 21 interceptions, 3 loose-ball recoveries, longest gap between passes 8.25 seconds, and max ball displacement 0.639 m per 50 ms world step. Simulation statistics are from a test drill, not a real match.

### Optional browser tests

With Playwright installed (see scripts), run:

```sh
node game/3d-test/tools/browser-test.cjs
node game/3d-test/tools/ball-browser-test.cjs
```

`FORZA_TEST_URL`, `FORZA_CHROMIUM`, `FORZA_SOFTWARE=1`, and `FORZA_SCREENSHOTS=1` are optional. Movement test compares original and LOD modes; ball test checks loading, real pass completion, action animation sampling, camera, pause/resume, mode switching, reset and desktop/mobile viewport overflow.

Prior v2 software-rendered Chromium 1366×768 sample: 268,126 triangles/9.8 FPS in original comparison, 31,190 triangles/15.6 FPS in balanced, 31,190 triangles/23.1 FPS in low. These are short software-GPU readings, not guarantees or physical device performance.

## Rebuild offline assets (optional)

LOD generation: install `meshoptimizer@0.25.0` offline and run `node tools/build-lods.cjs` in this directory. The source GLB checksum and all indices are verified by tests.

Gait and trap authoring use the original Player 03 Blender file (Blender 4.3):

```sh
blender -b /path/to/FORZA_ELEVEN_Player_03.blend -P tools/bake-gaits.py -- /tmp/forza-gaits.glb
python tools/extract-gaits.py /tmp/forza-gaits.glb
blender -b /path/to/FORZA_ELEVEN_Player_03.blend -P tools/bake-trap.py -- /tmp/forza-trap.glb
python tools/extract-actions.py /tmp/forza-trap.glb
```

Only reduced index buffers and animation channels are extracted. The original mesh/texture/GLB remain unchanged.
