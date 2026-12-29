# Serie Terza (ITA3) — staged audit (2026-12-29)

**Release gate: CLOSED.** Neither ITA3 nor ITA4 is registered in the public game, homepage, packs or active league data. The following is local staging only; the preview generator creates a temporary directory and never modifies the production files.

## Artwork and roster
- 16 clubs, 432 unique fictional players, 48 distinct transparent 1254 × 1254 WebP atlases, 27 players/3 GK per club, 32 crest SVG variants.
- Reviewed every portrait as a contact sheet and screened perceptually similar head crops, then reviewed candidate pairs visually. Similarity screening is not biometric identity recognition and does not prove every face is dissimilar.
- Initial alpha component check flagged 16 tiles (head clearance <3 px or separate fragment ≥180 px): A-01 through A-09, A-17/18, B-07/08/09/14/25. Reworked A-01/02 atlases, cleaned five B cells; generated nine differentiated portraits: G-08, N-01/06/24, P-03/15, A-27, L-10, H-01. Repacked 13 atlases. Final alpha check: 432 tiles, zero flags at those thresholds. Reviewed the 32 changed crops.
- Kept player IDs, names, nationalities, ages, numbers, positions and stats. Updated hashes, asset versions and card-sampled appearance values for regenerated portraits. Visual palettes are approximate; in-engine close-up comparison is pending.
- Original league wordmark: `public/assets/brand/leagues/ITA3.svg`. Transparent 1024px trophy: `public/assets/brand/trophies/ITA3-3D.webp`.

## Competition integration (private preview)
- Italy 20/16/16 teams; ITA3 30 rounds/240 matches. Top two automatic promotion; third and fourth enter one-match playoffs with ITA2 retention positions. ITA3 is bottom division until ITA4 is integrated.
- All 16 ITA3 club careers simulated with the existing match engine for the regular league; 3 naturally promoted (A, E, G), with all next-season memberships, opening fixtures and playoff winner paths validated. Results were simulated with deterministic seeds, not preset.
- Italy national cup: 52 entrants, eight round/leg records including two-leg quarters and semis; final champion recorded; subsequent season cup count verified for each career. Already-started legacy Italy cups retain their 36-team draw; new seasons use 52.
- All ITA3 existing staging tests and new ITA4 planning test passed.

## Reproduction
From the repository root with Node and the test dependencies installed:
```sh
node tests/italy-division-3-plan.test.mjs
node tests/italy-division-3-a.test.mjs
node tests/italy-division-3-staged.test.mjs
node staging/check-italy3-portraits.cjs  # sharp
PREVIEW="$(node staging/preview-italy.mjs)"
node staging/check-italy3-season.cjs "$PREVIEW"
node tests/italy-division-4-plan.test.mjs
```
For the browser check, serve that **temporary preview** on loopback:
```sh
python3 -m http.server --bind 127.0.0.1 --directory "$PREVIEW" 8767
# In a separate terminal with Playwright and Chromium installed:
node staging/check-italy3-browser.mjs
```
The browser test covers club selection, 3D kickoff, complete match, desktop/mobile viewport, and cup screen. **Not passed in this run:** the executor lacked a Chromium binary and the separate browser could not reach the preview loopback server. Actual desktop/mobile render, close-ups and visual UX validation remain pending. Do not open the league on the strength of engine-only testing.

## Next: ITA4
Private plan for 16 clubs, 432 player slots, 48 atlas slots and 240 fixtures. 68-team domestic cup on future integration. No ITA4 roster/portrait/crest production or public release in this audit.
