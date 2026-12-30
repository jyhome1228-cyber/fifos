# Meisterliga 4 — private QA, 2026-12-30

GER3 and GER4 remain disabled and not ready. This change does not add either division to the live registry, career selector, player directory, market, packs, or domestic cup. All expanded-division match tests used a localhost-only preview of the real game engine and renderer. No live careers were altered.

## Assets and checks

- 16 clubs, 432 unique players, 48 transparent 3×3 portrait sheets (1254×1254), 32 crest variants.
- Examined every portrait as a contact sheet and scanned alpha components for top clipping and detached fragments. No such flags before or after the repairs. Screened visually similar faces with central grayscale correlation, then reviewed the top 100 pairs visually; replaced 9 portraits across 8 clubs and synchronized corresponding player appearance metadata and sheet hashes.
- Added original Meisterliga 4 shield mark and bronze football trophy. The compact mark is visible on the desktop and narrow mobile broadcast topbar in the local preview. Both layouts render the league trophy on the standings screen.
- Verified 33 plan/club tests and full roster/portrait integrity, including player ID, name, DOB/age, position, nationality, shirt number, stat range, 20-style haircut values, skin/hair RGB, atlas crops, content SHA-256 and crest paths.
- 16 club-specific, unforced season simulations validated 240 league fixtures, two automatic promotions/relegations and two one-leg survival playoffs at each adjacent German tier boundary, 68 unique league members, and next-season schedule/save consistency. Extra natural-outcome trials produced a GER4-G promotion on the tested base; subsequent engine changes can alter the match results.
- 68-club Meister Cup: 4 preliminaries, 60 byes, round of 64/32/16, two-leg quarterfinals and semifinals, final, shootout/aggregate rules, season history and entrant migration from 36/52. Existing live save behavior is left unchanged.

## Reproduce

From repository root (Node, sharp, Playwright, a WebGL-capable Chromium installed):

- `node staging/check-germany4-data.cjs`
- `node staging/audit-germany4-portraits.cjs`
- `node --test tests/germany-division-4*.test.mjs`
- `preview=$(node staging/preview-germany4.mjs)`
- `node staging/check-germany4-season.cjs "$preview"`
- `GER4_QA_SEED=promotion-5 GER4_QA_TEAMS=GER4-G,GER4-M node staging/check-germany4-season.cjs "$preview"`
- Serve the preview on loopback ONLY: `python -m http.server 8785 --bind 127.0.0.1 --directory "$preview"`.
- `GER4_QA_URL=http://127.0.0.1:8785/game/ GER4_QA_DEVICE=desktop node staging/check-germany4-browser.mjs`. Repeat with `GER4_QA_DEVICE=mobile` and `GER4_QA_MATCH=cup`. Run sequentially on constrained software-rendered hosts.

The image similarity score is a screening aid, not identity recognition or proof no similar-looking people remain. Hardware performance, a real phone, simultaneous browser stability, and cloud saving require a subsequent real-device/release QA. The browser QA uses actual 3D rendering with desktop and mobile viewport emulation, local saves, software WebGL, not the live service. The first sparse-checkout tests completed the matches but flagged missing pre-existing sponsor/stadium/opponent portrait assets; these were restored from the repository before rechecks. A concurrent software-rendering mobile recheck crashed once; the separate mobile league recheck completed without JS or HTTP errors. See JSON evidence for precise results and snapshots.

Final full-match rechecks: PC league 1–1, mobile league 2–1, PC cup round of 64 1–3, mobile cup round of 64 1–1 (5–6 on penalties). All four reached the stored result, the 3D renderer reported 22 players, and every recheck had zero JS errors and failed local HTTP requests. The mobile shootout exposed a white-filtered GER4 emblem; the isolated preview now preserves GER3/4 crest colors in the shootout and league logo colors on dark/pre-match surfaces. Both desktop and mobile focused natural-draw shootout renders confirmed both crest images loaded and filter:none, with zero JS and HTTP errors. Run GER4_QA_MATCH=crest to repeat that focused visual check.
