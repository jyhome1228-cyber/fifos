# Serie Quarta (ITA4) — pre-release audit

2026-12-29 · Tested against source commit `a243e1f9b884a37797ec31292265cec98f53dcdb`.

**Release gate: CLOSED.** ITA3 and ITA4 remain staged (`enabled:false`, `ready:false`); ITA4 clubs remain inactive. No public game/encyclopedia registry was enabled. The isolated preview builds temporary enabled league data and patches only temporary copies of the game source. The preview server must be bound to loopback.

## Roster and visual QA

- All 16 clubs (432 players, 27 each, 48 3×3 alpha WebP atlases at 1254×1254) inspected in contact sheets and checked for valid IDs, atlas cell positions, positions, age/stat ranges, and paths.
- Alpha segmentation: no top-of-frame head clipping (main component top <3px) or detached fragments >=180px found in final 432 cells. This is a structural check, supplemented by visual inspection, not a guarantee about every possible pose.
- Regenerated 36 individual portraits across 22 sheets with distinct facial features, hairstyles and poses, younger-looking age-appropriate keepers where selected, kit colors maintained, clean chest-up crops, no kit badges or sponsor logos. Preserved player IDs, names, ages, positions and numerical skills; synchronized changed appearance fields.
- Duplicate screening uses normalized grayscale central head-crop correlation, not biometric recognition. Pairs at correlation >=0.87 went from 23 to 2; final two pairs (ITA4-B slot 10/ITA4-P slot 19 and ITA4-L slot 19/ITA4-M slot 7) visually reviewed as distinct. Lower similarity candidates are not proof of identity duplication.
- New league emblem: `public/assets/brand/leagues/ITA4.svg`; new transparent silver/gold/navy trophy: `public/assets/brand/trophies/ITA4-3D.webp`.

## Isolated competition QA

- Private preview registers 20/16/16/16 Italian clubs across four tiers, 68 total. ITA4: 30 rounds, 240 league fixtures; 1st/2nd automatic promotion and 3rd/4th survival playoff with the tier above, bottom-tier relegation disabled.
- All adjacent tier exchanges verified. Existing 36-club and staged 52-club in-progress cup draws preserved; new seasons use 68 entrants. Preliminary round (4 ties, 60 byes), 64/32/16 rounds, home-and-away quarterfinals and semifinals, final; nine round records and reverse-leg consistency checked.
- Sixteen simulated careers using deterministic random seeds and original match-engine scores; three promoted (ITA4-B via 4th-place playoff, ITA4-D and ITA4-K as champions). Next-season league opening fixtures and cups checked. No scores forced.
- Scoped broadcast logo styling fix for ITA3/ITA4 in private preview avoids turning full-color emblem into white block.

## Browser smoke test

Local Chromium with SwiftShader WebGL, PC viewport 1440×900 and touch/mobile viewport 390×844. Local test career bypassed the mandatory first-career ENG3 restriction only in its browser storage. Actual 3D play, 22 players, full-time result and result saving confirmed.

| Mode | PC | Mobile emulation |
| --- | --- | --- |
| League A vs P | 2–1, round advances to 2 | 0–1, round advances to 2 |
| Cup round of 64 C vs A | 0–1, cup result saved | 1–0, cup result saved |
| Uncaught JS errors / failed HTTP requests | 0 / 0 | 0 / 0 |

Cup entry setup simulated six league rounds using unmodified engine outcomes; the cup match itself ran in the real game UI/3D engine. Sampled kickoff FPS: league 21.0 / 26.7, cup 24.7 / 4.9 (PC/mobile). Software rendering with concurrent browsers is not representative of physical devices; low mobile cup sample remains a performance risk to investigate before opening. No physical phone GPU or public deployment test performed. Individual close-up 3D facial likeness was not exhaustively checked.

## Reproduction

From full checkout with Node.js, sharp and Playwright/Chromium installed:

```sh
node tests/italy-division-4-plan.test.mjs
node tests/italy-division-4-a.test.mjs
node tests/italy-division-4-staged.test.mjs
node staging/check-italy4-portraits.cjs
node staging/audit-italy4-portraits.cjs
PREVIEW=$(node staging/preview-italy4.mjs)
node staging/check-italy4-season.cjs "$PREVIEW"
python3 -m http.server 8767 --bind 127.0.0.1 --directory "$PREVIEW"
# In a second terminal:
node staging/check-italy4-browser.mjs
ITA4_QA_MATCH=cup node staging/check-italy4-browser.mjs
```

Set `CHROMIUM_PATH` if using a system Chromium binary, and `ITA4_QA_URL` for another loopback port. Never enable these staged leagues in the public registry without explicit release approval.
