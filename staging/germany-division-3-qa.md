# Meisterliga 3 — private QA, 2026-12-29
GER3 remains disabled and not ready; GER4 is a plan only. No game registry, website roster directory, player packs, or production cup was changed. Newly generated assets are staged for later activation.
 
## Reproduce
From repository root (Node, sharp and Playwright installed):
 
- `node staging/check-germany3-data.cjs`
- `node staging/audit-germany3-portraits.cjs`
- `node --test tests/germany-division-3-plan.test.mjs tests/germany-division-4-plan.test.mjs`
- `preview=$(node staging/preview-germany3.mjs)`
- `node staging/check-germany3-season.cjs "$preview"`
- Serve the private preview on localhost ONLY (e.g. a local static file server). Run `GER3_QA_URL=http://127.0.0.1:8784/game/ GER3_QA_DEVICE=desktop node staging/check-germany3-browser.mjs`, likewise with `GER3_QA_DEVICE=mobile` and `GER3_QA_MATCH=cup`.
 
See the JSON report for test outcomes and changes. The grayscale correlation check is a screening tool, not biometric identification; similarity cannot be guaranteed absent. In-game PC/mobile browser QA was executed locally using viewport emulation and software rendering. Performance on real hardware and cloud saving after public release require separate verification. 
