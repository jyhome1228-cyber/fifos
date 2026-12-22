# FIFOS

Independent fictional football game database — not an ELEVOS fork.

## England Division 1

- 20 fictional clubs (A–T), based in English cities.
- 360 fictional named players: 18 per club (two squads of nine; 2 GK + 16 outfield).
- 40 transparent WebP portrait sprite sheets, retained at their original game-image dimensions (1254 × 1254).
- Each sheet contains nine portraits in a 3 × 3 layout. The JSON crop coordinates are row-major, in source pixels.
- Kit colors, club names and cities are draft world-building choices. Names and imagery are fictional; no real-player identity is implied.
- The portrait sheet files use stable team-letter and squad IDs, independent of club display names.

`data/england-division-1.json` is the roster source of truth. Each portrait's `path` is repository-relative; in a web framework serving `public/`, remove that prefix from the URL.

`data/portrait-manifest.json` records the file sizes and SHA-256 checksums.

Deferred for later: club histories, bespoke emblems, detailed positions and player ratings/stats, competition rules and gameplay.

Original PNGs remain in the source asset collection; these WebP files are web-optimized versions of the selected current artwork.
