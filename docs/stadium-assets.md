# FORZA ELEVEN stadium assets

40 original fictional stadium illustrations, WebP 1920×1280. Each stadium is a separately generated, full-frame photorealistic aerial view, exported as WebP; no contact-sheet crops are used. The 10 colour families each have small, medium, large and elite styles.

`data/stadium-assets.js` is the shared source of truth for the art, not for the venues themselves. All 234 clubs in 12 divisions are assigned an image using primary club colour and its existing capacity. The original club data (including stadium names and capacities) is unchanged. White/neutral club colours use black-white artwork. Teal, pink and other unavailable colours use the closest family. Current assignments use 37 of 40 templates; the 3 unassigned templates remain available as the game expands.

Capacity bands: <10,000 small; 10,000–22,499 medium; 22,500–44,999 large; ≥45,000 elite. Artwork is illustrative; the capacity in league data is authoritative. Shared assets appear in the club picker, career home, next fixture, match preparation, club detail and public database.

Run `node tests/stadiums.test.cjs` to validate club coverage, size bands and all 40 WebP dimensions.
