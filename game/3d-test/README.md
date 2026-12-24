# FORZA ELEVEN · 3D movement test

Standalone stage: `/game/3d-test/`. Existing career game, teams and match engine are untouched.

- Original Player 03 GLB, loaded once. 22 independent skinned clones share source geometry and 4 kit materials; away/keeper kit colors are generated from the existing texture.
- 105 × 68 m pitch, two 4-3-3 formations, scripted drill with local separation; 20 Hz worker simulation and interpolated rendering with independent Idle/Run blending.
- Three camera modes, adjustable rendering resolution, pause/resume/reset and speed. The ball is a moving reference, not an actual physics/match event.
- FPS/P95 frame duration, draw calls, triangles, render resolution and worker ticks are measured, not simulated. Auto quality adjusts resolution only. No real-time shadow passes, and spectator boxes are instanced.
- No asset CDN or runtime npm dependency. Three.js 0.180.0 (MIT) bundled locally from three, GLTFLoader and SkeletonUtils; see vendor/THREE-LICENSE.txt.

## Run locally

From repository root:

```sh
python -m http.server 8000
node game/3d-test/motion.test.mjs
```

Open http://localhost:8000/game/3d-test/ in a WebGL2-enabled browser. Test desktop and mobile: verify 22 players, moving formations, smooth camera, pause/resume/reset, quality settings. Target 60 FPS desktop / 30 FPS mobile; results depend on hardware and graphics drivers. For a meaningful performance baseline use the actual target devices with other tabs closed and observe the real FPS and P95.
