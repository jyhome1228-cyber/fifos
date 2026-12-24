# FORZA ELEVEN · 3D movement test, v2

Standalone stage: `/game/3d-test/`. Existing career game, teams and match engine are untouched.

## Movement

- Player 03 GLB remains byte-for-byte unchanged and is fetched once. 22 independent skinned clones use shared geometry and kit materials.
- The original rig has new, baked **Walk / Jog / Sprint** gait cycles, plus its original Idle pose. The original Kick_R clip remains available in the GLB but is not activated in this movement-only drill.
- Phase advances with actual simulated travel, and adjacent gait weights blend smoothly. The three baked cycles have reference stride lengths of 1.40, 2.40 and 3.12 m. Contact paths and ankle targets were adjusted on the original rig to reduce sliding; full dynamic foot locking and physics-driven contacts are not yet implemented.
- Fixed-step 20 Hz worker with acceleration (3.8 m/s²), braking (5.5 m/s²), run speed (6.4 m/s), yaw limits, prediction-based local avoidance, and a timestamped interpolated render buffer. Time scale does not enlarge the integration step.
- Two 4-3-3 formations follow scripted support/shift movements on a 105 × 68 m pitch. The moving ball is a reference, not actual ball ownership, physics, scoring, or match AI.

## Rendering / LOD

| Level | Triangles / player | Use |
|---|---:|---|
| Original | 10,946 | Close player inspection |
| Medium | 3,000 | Near match-camera view |
| Low | 950 | Wide pitch view |

LOD files are small index buffers derived offline with meshoptimizer 0.25.0. All retain the original skin weights, joint indices, source positions and UVs; no extra player GLB file is downloaded. The original GLB SHA-256 and index compatibility are checked by `assets.test.mjs`.

- Screen-space LOD with hysteresis; animation sampling frequency scales by visible detail; camera-frustum culling suppresses off-camera rendering and pose updates but not simulated positions.
- Low/medium mesh shaders use shared reduced-size atlas textures. Crowd geometry switches by quality, and a single mipmapped pitch texture replaces thin subpixel marking strips.
- Auto quality adjusts LOD policy, crowd geometry, pose sampling rate and render pixel density using sustained FPS and P95 frame time. Paused or hidden test views stop issuing continuous draw calls.
- Four cameras: full pitch, broadcast, close, player tracking. **Original comparison** uses original mesh detail, full-resolution kit materials and original crowd geometry at 1× rendering; compare it against **Balanced** (also 1× on a 1× device) and **Low** (0.65×). It is a render-profile A/B comparison, not a replay of the prior software version.
- FPS, P95, visible player count, LOD counts, draw calls, triangles, pixel density and worker ticks are measured, not simulated.
- No asset CDN or runtime npm dependency. Three.js 0.180.0 (MIT), GLTFLoader and SkeletonUtils are bundled locally; see vendor licenses. meshoptimizer is an offline-only authoring dependency.

## Run and verify locally

From repository root:

```sh
python -m http.server 8000
node game/3d-test/motion.test.mjs
node game/3d-test/render-policy.test.mjs
node game/3d-test/assets.test.mjs
```

Open http://localhost:8000/game/3d-test/ in a WebGL2-enabled browser. Verify full-pitch formation, player tracking, quality comparison, pause/resume/reset, 0.5× and 2× playback. Target 60 FPS desktop / 30 FPS mobile; actual performance depends on hardware, browsers and drivers. Software-rendered headless-browser measurements are not real-device FPS guarantees.

## Rebuild offline assets (optional)

`tools/build-lods.cjs` requires Node and `meshoptimizer@0.25.0`. Run it from this folder after making that dependency available. No runtime install is required.

Gait source is the original Player 03 Blender file; using Blender 4.3, run:

```sh
blender -b /path/to/FORZA_ELEVEN_Player_03.blend -P tools/bake-gaits.py -- /tmp/forza-gaits.glb
python tools/extract-gaits.py /tmp/forza-gaits.glb
```

Only animation data is extracted. The original GLB, texture and mesh remain unchanged.

### Optional browser smoke test and recorded benchmark

With Playwright available, run `node game/3d-test/tools/browser-test.cjs` against the local server above. `FORZA_TEST_URL` and `FORZA_CHROMIUM` allow custom URLs / Chromium paths; `FORZA_SOFTWARE=1` uses SwiftShader. This checks all 22 clones, one GLB fetch, LOD/frustum behavior, pause/resume/reset, 2× speed, viewport overflow, and browser errors.

Example software-rendered Chromium run (1366×768 viewport; each profile averaged over a short 5-second sample, 22 visible players):

| Render profile | Total triangles | FPS |
|---|---:|---:|
| Original comparison, 1× | 268,126 | 9.8 |
| Balanced, 1× | 31,190 | 15.6 |
| Low, 0.65× | 31,190 | 23.1 |

The 390×844 mobile **viewport emulation**, not a physical phone, measured 26.7 FPS in Low. Desktop and mobile smoke checks passed. These are short, software-GPU samples; they demonstrate the measured rendering workload reduction, not a guarantee of sustained device frame rates.
