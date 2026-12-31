# FORZA ELEVEN · UI 2.0 design system
Status: proposed migration specification (existing game screens are not yet fully migrated).
Scope: original game UI, PC and mobile. Preserve game rules, career saves, player assets, existing transfer and match behavior.

## Visual tokens
- Typeface: Pretendard, -0.03em tracking; numeric data tabular. Font sizes in CSS px: 12 (labels), 14 (body and controls), 16 (sections), 20 (player/club identity), 24 (page heading). Larger only for meaningful score/OVR/hero data. Prefer 400/500/600/700 weights.
- Primary navy #14283D; action navy #173854; hover/secondary #294A65; text #132336; surface white #FFFFFF; canvas #EEF2F5; border #CBD5DF. Semantic green/red for positive/negative statuses, coupled with text/icons. Lime only for critical notifications or reward cues, never in-game buttons or OVR. No one-sided colored stripes, U-shaped outlines, unnecessary partial borders, gradient decoration, or heavy shadows.
- 4px radius for buttons, inputs, panels, menus and dialogs. Lists/table cells and player portraits use square geometry. List rows should use neutral alternating fill or spacing instead of incomplete individual outlines. Border-bearing interactive cards use a complete 1px outline; hover changes fill only. Focus ring is a complete outline, never a left stripe.
- Spacing scale 4/8/12/16/24/32 CSS px. Controls 40px desktop, 44px minimum for key actions and touch hit area. Keep label-to-input gaps and peer control heights consistent.
- Grid: use full available shell width with intentional internal columns, aligned numeric columns, no extreme horizontal separation. Breakpoints are based on component fit; QA at 320, 390, 768, 1024, 1440 and 1920 CSS px. Wide tables reflow into logical information groups on mobile; do not crop controls.
- Icon system: consistent outline family, 16/18/20/24px; accessible name for icon-only controls. No decorative badges or arrows that do not communicate an action.
- Motion: fast subtle transitions; respect reduced motion. No animation-induced layout shifts; gameplay animation unchanged.

## Reusable components and behavior
- Shell/navigation, heading, section, tabs, search/filter bar, select/dropdown, segmented option, inputs, buttons, bookmark, player list, player card, stat, status, table, pagination, dialog and notification. Each component uses common tokens rather than screen-specific style copies.
- States: default, hover, focus-visible, selected, pressed, disabled, loading, empty, success, error. Disabled controls explain why when useful. Keyboard access, strong focus indication, screen-reader accessible labels, adequate contrast (WCAG AA target) and no horizontal mobile overflow.
- Search: visible submit, clear, filters, result count, bottom pagination, selected filter status. Opening/closing a player profile preserves query, filters, page and scroll. Player list item and bookmark have separate actions.
- Player profile: single shared component for squad and market with a mode-aware action area. Header shows portrait, player identity, role and OVR (white/navy). Tabs: ability, profile, scouting and relevant contract/transfer controls; squad-only actions must not appear for opponents. Preserve accurate existing data; no duplicated profile popup or invented stats.
- Transfer offer: show actual engine outcome. Rejected offer dialog displays original offer and club counteroffer. No EP is deducted until confirmation if that is the underlying rule. Accepted offers follow existing contract flow. No forced rejection based purely on percentage.
- Dialog system: compact title, relevant data, direct next action. Native modal keyboard/escape/focus restore. Confirmation for irreversible actions or spending; success/error/decline result when relevant. Avoid unnecessary stacked modal layers. Secondary action and primary navy button; never lime CTA.
- Responsive fixed action regions only when they improve usability; long content scrolls internally with close and relevant actions reachable. Dropdowns overlay rather than shifting unrelated content if space allows.

## 15-stage migration
1. Inventory existing CSS cascade and component variants; capture baseline screenshots, freeze approved tokens and identify obsolete duplicates.
2. Establish shared token and primitive component styles, visual state/focus behavior, responsive rules; eliminate conflicting overrides by migration rather than global blind resets.
3. Shell/navigation, header, footer, account/career menu.
4. Shared player profile (squad and market), dialogs/transaction feedback.
5. Home dashboard and club identity sections.
6. Squad player list, starter/substitution and player management.
7. Tactics, lineup, training and development.
8. Recruitment, search, interest list, scouting, transfers/contracts.
9. Pack opening, rewards, inventory routes (hidden features remain recoverable).
10. Match preparation, matchday and in-match HUD.
11. Substitution/halftime/analysis/post-match screens.
12. Club finance, sponsor, contracts, reputation.
13. Competitions, standings, season and promotion/achievement screens.
14. Onboarding, empty/error/loading states, notification and accessibility review.
15. End-to-end desktop/mobile visual and functional regression; retain only migrated, used styles.

## Definition of done for each migration
- Match approved design tokens; no one-sided decorative border, inconsistent radius or lime action buttons.
- Verify visual snapshots at target viewport sizes and zoom; no unexpected clipping, overlap, wrapping, layout shift or overflow.
- Test interactions with keyboard and pointer/touch, including disabled, selected, empty and error states.
- Verify actual gameplay/transfer actions and persistence in a test career; never alter existing saved careers without authorization. Verify cloud persistence when available.
- Check current branch/deployment, syntax and relevant QA workflows. Record evidence and limitations; do not claim production or mobile verification when not performed.

## Stage 2 component ownership
- `game/frame.css`: primitive design tokens; no per-screen token forks.
- `game/controls.css`: standard career menu buttons, native inputs/selects, tabs, market action controls, table typography and responsive touch sizing. `fe-controls` layer protects the shared contract from older page-specific resets. Keep one canonical full-border rule; no U-shaped or hover edge stripes.
- `game/control-surfaces.css`: legacy visual cleanup and special presentation exceptions. Cards, logos, portraits, pitch markers and pack artwork are not standard button primitives.
- `game/ui-dialogs10.css`: standard popup viewport/typography/decision footer (44px). `game/market-review.css`: market layout, result rows and modal content; shared colors and geometry belong to controls.
- Table header: 12px, body 14px (12px compact mobile), square cells. Retain promotion/relegation and own-team semantics; allow deliberate horizontal table scrolling where necessary.
- Stage 2 QA extends the actual local-career Chromium browser test at 1440/390/320: visible search submit, input/select type and height, expanded filters, tab radius, real league table and 80% transfer rejection/counteroffer without EP deduction. Results/artifacts are in the existing foundation QA workflow. A successful source commit is not proof of a successful deployment or browser test.
- Subsequent stage: migrate shell/navigation and account screens, then player profile; do not impose the management-button contract on collectible cards, pitch indicators or match graphics.

## Stage 3: career shell
- `game/career-shell-ui.css` owns the career shell's outer geometry; stage 2 retains shared control colors, focus and component states. Navy primary bar, five equal destinations, 4px active fill, no decorative selection stripe.
- Align the utility bar, five-area nav, subnav and workspace to a single responsive gutter: 16–32px desktop, 12px mobile, 8px at <=360px. Workspace vertical gap 16px desktop, 12px mobile. Preserve full-width layout, club crests, stadium art and existing career routes.
- Semantic existing route titles use 20px desktop / 18px compact. Add a title for squad list (previously no route title); omit redundant single-destination subnav for the default market route. Keep routes and link actions unchanged.
- Full menu uses existing grouping and semantic buttons, compact responsive columns, complete navy active fill. No change to pack cards, pitch markers or match HUD.
- Browser QA clicks Home, Squad, Training, Schedule, More > Club and Market at 1440/768/390/320; checks equal nav widths, single active tab, aligned gutters, page title size, modal bounds and single-route menu. Retain stage 1/2 search, table, rejection/EP regression.
