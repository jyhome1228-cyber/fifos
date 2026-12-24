# FIFOS

Independent fictional football game database — not an ELEVOS fork.

## Current England league structure

- Division 1: 20 clubs; Division 2: 24 clubs; Divisions 3 and 4: 18 clubs each (A–R).
- Divisions 3 and 4 use a 34-round home-and-away schedule (306 fixtures per division). Existing promotion and relegation rules are retained.
- The lower divisions plan 486 players and 54 portrait sheets each, at 27 players per club. Unproduced S–X clubs in each lower division are excluded.

## England Division 1

- 20 fictional clubs (A–T), based in English cities.
- 360 fictional named players: 18 per club (two squads of nine; 2 GK + 16 outfield).
- 40 transparent WebP portrait sprite sheets, retained at their original game-image dimensions (1254 × 1254).
- Each sheet contains nine portraits in a 3 × 3 layout. The JSON crop coordinates are row-major, in source pixels.
- Kit colors, club names and cities are draft world-building choices. Names and imagery are fictional; no real-player identity is implied.
- The portrait sheet files use stable team-letter and squad IDs, independent of club display names.

`data/england-division-1.json` is the roster source of truth. Each portrait's `path` is repository-relative; in a web framework serving `public/`, remove that prefix from the URL.

`data/portrait-manifest.json` records the file sizes and SHA-256 checksums.

## Squad and rating model (schema v2)

- Each team has a fixed initial 4-3-3 starting XI and seven substitutes. `squad` remains the original image-sheet identifier, not a starter flag. `startingXI` holds the ordered player IDs (GK, LB, CB, CB, RB, CDM, CM, CM, LW, ST, RW).
- Players have primary and secondary positions, age (as of 2026-12-23), unique club shirt number, overall rating and role-specific stats. Ages and ratings are fictional game data, not inferred from portraits.
- All attributes use the 1–99 scale. Outfield stats are pace, shooting, passing, dribbling, defending and physical. GK stats are diving, handling, kicking, reflexes and positioning. Overall is the rounded weighted mean defined by `league.overallWeights` in the order of `league.attributeKeys`.
- `strength.rating` is the 80% starting-XI plus 20% remaining-squad weighted mean; attack, midfield, defence and goalkeeper scores reflect the starting XI. Rank and tier describe preseason initial ratings, not league standings. The starting ratings are deliberately spread across four tier groups.
- Initial team strengths and player ratings are a balancing proposal; match results and tactical performance have not yet been simulated.

## Club worldbuilding (schema v3)

- Each club now has a founding year, bilingual origin summary and a chronological four-entry history timeline (founding plus three milestones).
- Each home stadium has a stable ID, original English and Korean name, home city, opening year and capacity. Stadium names, history, honours and capacities are fictional game-world data; cities are real English locations.
- Player identities, player portraits, squad selections and ratings remain unchanged. The club histories are fixed background lore, independent of future live season results.

## Rivalries (schema v4)

- There are 21 bilateral fictional rivalry records: 10 primary and 11 secondary. Every club has exactly one primary rivalry and at least one secondary rivalry.
- Each record has a stable ID, two team IDs, bilingual rivalry name, type, fictional inception year, narrative intensity (1–100) and Korean background lore. Team-level `rivalries` references point to the canonical league records.
- Intensity describes narrative significance only; it does not modify ratings or match results. No head-to-head results have been seeded.

Competition simulation and gameplay remain deferred. Original monochrome crest designs are now complete for both divisions.

Original PNGs remain in the source asset collection; these WebP files are web-optimized versions of the selected current artwork.


## England Division 2

- 24 fictional clubs, 432 players (18 each), 48 portrait sheets and 48 crest SVGs (primary/reverse).
- `data/england-division-2.json` is the separate roster source of truth. Division 2 history and rivalry details remain draft where the JSON indicates draft status.
- The league proposal contains 46 rounds, 552 fixtures, two automatic promotion spots and a four-club promotion playoff for one winner; three clubs are relegated to Division 3.

## Club and league directory

The GitHub Pages entry point, `index.html`, loads both source JSON files and uses `styles.css` and `app.js`.

- Club gallery: 44 clubs, league filtering, name/city search, power/founding year/stadium capacity sorting.
- Club detail: crest, history, stadium, rivals, starting XI and complete squad; player details are accessible from lineups and tables.
- League page: preseason power rankings, not match standings; no simulated match scores or points are generated.
- Player directory: 792 registered players, search, position/league filters, sort and pagination.
- Rivalry page: 33 canonical records from both divisions; missing draft details are not fabricated.
- Stable club routes use full IDs, e.g. `#club/ENG2-A`.

Run the website locally from the repository root with `python -m http.server 8000`. The dependency-free rendering/data regression test is `node tests/guide.test.cjs`.
