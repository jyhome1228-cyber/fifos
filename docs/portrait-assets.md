# Original club player portrait standard

Each 27-player squad uses three transparent 1254 × 1254 WebP atlases, each with nine upper-body cutouts in a regular 3 × 3 grid (418 × 418 cells). The goalkeeper is the first player in each atlas. Use the original club kit consistently: no logo, sponsor, badge, numbering or text on the shirt. Keep identities distinct and the assigned age and nationality data unchanged when refreshing a portrait.

## Composition and pose direction

The visual target is a football game player-card portrait, not a passport or staff-directory headshot. Include the chest and enough upper torso to show gestures. Mix front, three-quarter and side-facing angles; give every cell a distinct silhouette and expression. Across nine players, include goalkeeper glove gestures, fist pumps, shouts, pointing at the viewer or sky, salutes, hands over the chest, and natural smiling or focused poses. Avoid repeating neutral, straight-on expressions across a sheet, even if faces differ.

Keep hands and complete heads inside each cell and leave transparent separation. Do not include another player's shoulders or hands in the crop. Verify all nine images visually before registering the sheet. When replacing an existing sheet, retain the roster IDs and data and update the asset hash and portrait manifest to invalidate cached images.

Reference for expressive composition: FRA2-I player atlases.

## Clip coordinate contract

`portrait.crop` is the atlas-space rectangle. Every point in `data/portrait-clips.json` is **local to the cropped cell**, in the range `0..418` for a 418 × 418 portrait. For a full-cell mask, use `[0,0,418,0,418,418,0,418]` regardless of row/column; do not add the atlas crop origin. The targeted regression test is `node tests/eng4-portrait-clips.test.cjs`.
