# UI 2.0 stage 1 — CSS inventory and migration record

## Scope and method
Audit snapshot: all 127 stylesheet links in game/index.html (1,628,521 characters), six inline style elements. The static scanner recorded 15,416 ordinary flat/conditional rule blocks; it deliberately skips nested and keyframe rules, and counts identical selectors/properties only, not all possible CSS specificity interactions. The linked Pretendard external stylesheet was identified but not modified. This is not a claim that all styles outside the game are reviewed.
- 10 identical same-file rules in 6 files removed only when both selector, enclosing at-rule context and normalized body are equal; keep the later occurrence.
- 275 differing declarations at identical selector + at-rule context for selected visual properties identified as candidates, not all bugs (many are intentional overrides). Priority conflicts fixed: radius token drift in controls/menu, hardcoded zero-radius market controls, dialog tap/typography/color overrides, partial tab borders, top/left decorative dialog stripes.
- The canonical UI token source is game/frame.css. Existing --frame-* and --fe-*-radius aliases remain compatible with legacy CSS; game/controls.css consumes rather than defines them. Market controls use 4px while data rows and photos remain square. Club-specific branding, match canvas and collectible art are intentionally excluded from generic action overrides.
- No game rules, data, engine or save format changed by this migration.
- Desktop production test before stage 1 asset deployment: QA career, Jonas Feldtman, 80% offer 4,920 EP rejected; counteroffer 5,689 EP; withdrawal restores offer screen, remaining 6,213 EP unchanged. Prior dialog computed 13px/40px despite response styling, identified as a legacy UI dialog conflict.
- Browser regression test tests/ui2-stage1-browser.test.mjs & workflow .github/workflows/ui2-stage1-qa.yml cover 1440/390/320 widths, actual recruitment rejection, radius, navy button and EP retention. CI results must be checked before declaring mobile verification.
- Later stages should migrate intentional overrides area by area instead of deleting all 275 candidates blindly.

## Inventory
| Stylesheet | Parsed rules | Same-file duplicate candidates | Conflicting declaration candidates |
|---|---:|---:|---:|
| portal.css | 666 | 0 | 0 |
| game/world-season.css | 571 | 0 | 5 |
| game/coaches.css | 26 | 0 | 0 |
| game/career-ui.css | 1849 | 1 | 3 |
| stadiums.css | 9 | 0 | 0 |
| game/stadium-2d.css | 4 | 0 | 0 |
| game/player-packs.css | 252 | 0 | 0 |
| game/enhancement.css | 95 | 0 | 0 |
| player-cards.css | 32 | 0 | 0 |
| game/onboarding.css | 541 | 0 | 9 |
| game/career-setup.css | 224 | 0 | 1 |
| game/career-launch.css | 62 | 0 | 0 |
| game/player-profile.css | 116 | 0 | 0 |
| game/referees.css | 43 | 0 | 0 |
| game/match-highlights.css | 27 | 0 | 0 |
| game/prematch.css | 479 | 3 | 13 |
| game/match-scenes.css | 41 | 0 | 0 |
| game/club-book.css | 55 | 0 | 0 |
| game/game-dialog.css | 49 | 0 | 0 |
| game/legendary-league.css | 138 | 0 | 0 |
| game/legend-catalog.css | 93 | 0 | 1 |
| game/star-challenger-league.css | 69 | 0 | 0 |
| game/star-up.css | 163 | 0 | 4 |
| game/hidden-skills.css | 158 | 0 | 0 |
| game/season-plan.css | 44 | 0 | 0 |
| game/coach-advice.css | 27 | 0 | 0 |
| game/matchdesk.css | 130 | 0 | 9 |
| game/frame.css | 80 | 0 | 0 |
| game/career-stage.css | 98 | 0 | 22 |
| game/squad-stage.css | 77 | 0 | 1 |
| game/air.css | 264 | 0 | 0 |
| game/profile-match-polish.css | 241 | 0 | 6 |
| game/match-layout.css | 104 | 0 | 0 |
| game/match-result-ui.css | 170 | 0 | 0 |
| game/pack-draw.css | 26 | 0 | 0 |
| game/growth.css | 259 | 2 | 18 |
| game/live-flow.css | 87 | 0 | 0 |
| game/club-theme.css | 202 | 0 | 12 |
| game/collection-upgrade.css | 63 | 0 | 5 |
| game/match-finale.css | 143 | 0 | 8 |
| game/cup-rise.css | 43 | 0 | 0 |
| game/squad-editor.css | 141 | 1 | 0 |
| game/phase-flow.css | 36 | 0 | 0 |
| game/mindset.css | 11 | 0 | 0 |
| game/office.css | 27 | 0 | 0 |
| game/welcome-motion.css | 12 | 0 | 0 |
| game/kit-packs.css | 14 | 0 | 0 |
| game/home-hub.css | 95 | 0 | 0 |
| game/onboarding-missions.css | 198 | 0 | 0 |
| game/manager-book.css | 132 | 1 | 13 |
| game/market.css | 47 | 0 | 0 |
| game/squad-board.css | 244 | 0 | 0 |
| game/manager-level.css | 17 | 0 | 0 |
| game/polish-core.css | 202 | 0 | 1 |
| game/polish-squad.css | 71 | 0 | 0 |
| game/polish-cards.css | 69 | 0 | 0 |
| game/polish-match.css | 112 | 0 | 0 |
| game/live-command.css | 56 | 0 | 0 |
| game/club-desk.css | 339 | 0 | 15 |
| game/finance.css | 38 | 0 | 0 |
| game/pack-edition.css | 149 | 0 | 7 |
| game/press.css | 131 | 0 | 0 |
| game/pack-shop.css | 126 | 0 | 0 |
| game/match-display.css | 45 | 0 | 0 |
| game/player-transactions.css | 93 | 0 | 0 |
| game/honours.css | 157 | 0 | 0 |
| game/operations.css | 115 | 0 | 4 |
| game/pack-catalog.css | 112 | 0 | 0 |
| game/pack-stage.css | 89 | 0 | 0 |
| game/pack-profile-edition.css | 136 | 0 | 0 |
| game/pack-ticket.css | 63 | 0 | 0 |
| game/formations.css | 16 | 0 | 0 |
| game/account.css | 33 | 0 | 0 |
| game/decision-overlay.css | 96 | 0 | 4 |
| game/quick.css | 42 | 0 | 0 |
| game/entry.css | 14 | 0 | 2 |
| game/dialogs.css | 70 | 0 | 1 |
| game/mobile-play.css | 45 | 0 | 0 |
| game/first-match.css | 19 | 0 | 0 |
| game/club-tools.css | 61 | 0 | 0 |
| game/matchday-ui.css | 261 | 0 | 20 |
| game/tactics-studio.css | 126 | 0 | 0 |
| game/trading.css | 198 | 0 | 5 |
| game/development.css | 48 | 0 | 0 |
| game/pack-ten.css | 139 | 0 | 1 |
| game/club-office.css | 103 | 0 | 1 |
| game/competitions-ui.css | 110 | 0 | 1 |
| game/news-profile.css | 75 | 0 | 2 |
| game/career-finish.css | 192 | 0 | 11 |
| game/ui-management10.css | 42 | 0 | 0 |
| game/ui-match10.css | 118 | 0 | 1 |
| game/ui-dialogs10.css | 90 | 0 | 0 |
| game/pack-award.css | 70 | 0 | 1 |
| game/award-xi.css | 44 | 0 | 0 |
| game/special-competition-ui.css | 240 | 0 | 0 |
| premium-player-cards.css | 51 | 0 | 0 |
| game/cup-trophy-art.css | 25 | 0 | 0 |
| game/card-sale.css | 34 | 0 | 0 |
| game/challenger-foil.css | 8 | 0 | 0 |
| game/broadcast-sound.css | 9 | 0 | 0 |
| game/growth-traits.css | 12 | 0 | 0 |
| game/first-match-guide.css | 43 | 0 | 0 |
| game/league-guide.css | 126 | 0 | 0 |
| game/training-tabs.css | 98 | 0 | 0 |
| player-stories.css | 54 | 0 | 0 |
| game/player-journey.css | 31 | 0 | 1 |
| game/player-value.css | 44 | 0 | 0 |
| game/player-compare.css | 66 | 0 | 0 |
| game/player-plan.css | 75 | 0 | 0 |
| game/player-events.css | 48 | 0 | 0 |
| game/squad-chemistry.css | 27 | 0 | 0 |
| game/match-analysis.css | 80 | 0 | 0 |
| game/coach-dialog.css | 134 | 2 | 17 |
| game/desk-review.css | 59 | 0 | 5 |
| game/career-focus.css | 101 | 0 | 0 |
| game/training-focus.css | 48 | 0 | 0 |
| game/lineup-focus.css | 78 | 0 | 0 |
| game/market-focus.css | 43 | 0 | 0 |
| game/squad-focus.css | 70 | 0 | 0 |
| game/touchline.css | 56 | 0 | 0 |
| game/management-unified.css | 154 | 0 | 2 |
| game/squad-review.css | 146 | 0 | 26 |
| game/market-review.css | 169 | 0 | 5 |
| game/controls.css | 199 | 0 | 12 |
| game/menu-hub.css | 57 | 0 | 0 |
| game/control-surfaces.css | 21 | 0 | 0 |
| game/standings.css | 101 | 0 | 0 |

## Modified stylesheet files
- game/career-ui.css
- game/prematch.css
- game/growth.css
- game/squad-editor.css
- game/manager-book.css
- game/coach-dialog.css
- game/frame.css
- game/controls.css
- game/menu-hub.css
- game/market-review.css
- game/ui-dialogs10.css
- game/control-surfaces.css
- game/game-dialog.css

## Conflict queue (remaining review)
- game/world-season.css: .season-podium[data-promoted=true] .promotion-title — font-size: clamp(19px,3.2vw,29px) → clamp(24px,4.8vw,42px) (previous game/world-season.css)
- game/world-season.css: .promotion-league — background: #092037b5 → #0c2640 (previous game/world-season.css)
- game/world-season.css: .promotion-league.is-destination — background: #f7e6af12 → linear-gradient(150deg,#ddbf7030,#193048 74%) (previous game/world-season.css)
- game/world-season.css: .promotion-direction — font-size: 19px → 20px (previous game/world-season.css)
- game/world-season.css: .promotion-direction — font-weight: 700 → 600 (previous game/world-season.css)
- game/career-ui.css: .game — background: var(--wash) → #f3f5f7 (previous portal.css)
- game/career-ui.css: .game — background: #f3f5f7 → #fff (previous game/career-ui.css)
- game/career-ui.css: .game .game-onboarding — background: var(--selector-bg) → #fff (previous game/career-ui.css)
- game/onboarding.css: #game-app .draft-onboarding .onboarding-intro — border-bottom: 1px solid #d7dce1 → 2px solid #dce1e6 (previous game/onboarding.css)
- game/onboarding.css: #game-app .draft-onboarding .select-club-hero-shade — background: linear-gradient(90deg,#111d2dd9,#15233150 76%),linear-gradient(0deg,#111d2dbf,transparent 76%) → linear-gradient(110deg,color-mix(in srgb,var(--club-color) 65%,#111b29) 0%,color-mix(in srgb,var(--club-color) 25%,#111b29cc) 40%,#111b2920 83%),linear-gradient(0deg,#111b29c9,transparent 80%) (previous game/onboarding.css)
- game/onboarding.css: #game-app .draft-onboarding .onboarding-intro — border-bottom: 2px solid #dce1e6 → 0 (previous game/onboarding.css)
- game/onboarding.css: #game-app .draft-onboarding .draft-orbit-controls select — background: #fff → transparent (previous game/onboarding.css)
- game/onboarding.css: #game-app .draft-onboarding .draft-orbit-controls select — border: 1px solid #d5dce2 → 0 (previous game/onboarding.css)
- game/onboarding.css: #game-app .draft-onboarding .onboarding-actions — box-shadow: 0 -3px 16px #18212b0a → none (previous game/onboarding.css)
- game/onboarding.css: #game-app .draft-onboarding .onboarding-actions — background: #fff → linear-gradient(0deg,#f2f4f6 0%,#f2f4f6 82%,#f2f4f6e3 100%) (previous game/onboarding.css)
- game/onboarding.css: #game-app .draft-onboarding .draft-appointment-hero — border-bottom: 5px solid var(--club-color) → 0 (previous game/onboarding.css)
- game/onboarding.css: #game-app .draft-onboarding .draft-appointment-hero .draft-region-shade — background: linear-gradient(110deg,color-mix(in srgb,var(--club-color) 49%,#14202c) 0%,#111d2d25 85%),linear-gradient(0deg,#111d2dd9,transparent 80%) → linear-gradient(105deg,color-mix(in srgb,var(--club-color) 62%,#101b2c) 0%,color-mix(in srgb,var(--club-color) 35%,#101b2c) 33%,#111d2d60 100%),linear-gradient(0deg,#101b2cdd,transparent 100%) (previous game/onboarding.css)
- game/career-setup.css: #game-app .appointment-handoff-inner strong — font-weight: 900 → 700 (previous game/onboarding.css)
- game/prematch.css: .pm-hero-shade — background: linear-gradient(90deg,rgba(8,19,34,.93),rgba(8,24,41,.68) 50%,rgba(8,19,34,.93)),linear-gradient(0deg,#091827bb,transparent) → linear-gradient(90deg,#0b1725e8,#091a2b94 50%,#0b1725e8) (previous game/prematch.css)
- game/prematch.css: .pm-team-hero .pm-crest-frame — box-shadow: 0 3px 0 var(--club-color,#345) → none (previous game/prematch.css)
- game/prematch.css: .pm-team-hero h2 — font-size: clamp(18px,2.45vw,32px) → clamp(18px,2.2vw,29px) (previous game/prematch.css)
- game/prematch.css: .pm-vs — font-size: clamp(28px,4vw,56px) → clamp(28px,4vw,46px) (previous game/prematch.css)
- game/prematch.css: .pm-lineup-pitch — background: repeating-linear-gradient(0deg,#28674d 0,#28674d 14.285%,#2f7456 14.285%,#2f7456 28.57%) → repeating-linear-gradient(0deg,#1e5645 0,#1e5645 14.285%,#28634e 14.285%,#28634e 28.57%) (previous game/prematch.css)
- game/prematch.css: .pm-shirt-number — font-size: 11px → 10px (previous game/prematch.css)
- game/prematch.css: .pm-venue-header h3 — font-size: 22px → 19px (previous game/prematch.css)
- game/prematch.css: .pm-venue-details dl div — font-size: 13px → 12px (previous game/prematch.css)
- game/prematch.css: .pm-vs — font-size: 26px → 23px (previous game/prematch.css)
- game/prematch.css: .broadcast-stadium-shade — background: linear-gradient(90deg,#101d31df,#101d3180 50%,#101d31df),linear-gradient(0deg,#101d31d8,transparent 90%) → linear-gradient(90deg,color-mix(in srgb,var(--broadcast-home,#172a45) 35%,#0c1726) 0%,#101d3180 50%,color-mix(in srgb,var(--broadcast-away,#172a45) 35%,#0c1726) 100%),linear-gradient(0deg,#101d31cf,transparent) (previous game/career-ui.css)
- game/prematch.css: .broadcast-score-center>strong — font-size: clamp(40px,5vw,62px) → clamp(36px,4.4vw,56px) (previous game/career-ui.css)
- game/prematch.css: .broadcast-goals — font-size: 12px → 11px (previous game/career-ui.css)
- game/prematch.css: .broadcast-quick-tactic button — font-weight: 750 → 700 (previous game/career-ui.css)
- game/legend-catalog.css: .legend-catalog-grid — background: #e8eff4 → #e5ecf1 (previous game/legend-catalog.css)
- game/star-up.css: #game-app .su-head — background: #102d48 → linear-gradient(110deg,#0d263e,#204865) (previous game/star-up.css)
- game/star-up.css: .su-pitch — background: radial-gradient(ellipse at 50% 43%,#325b80,#102d48 68%,#0c2239) → radial-gradient(ellipse 34% 4% at 50% 81%,#90d9ff42,transparent),conic-gradient(from 155deg at 50% -20%,transparent, #88caff20 12deg, transparent 18deg,#88caff18 36deg,transparent 50deg),radial-gradient(ellipse at 50% 49%,#376a97,#102d48 64%,#0a1e32) (previous game/star-up.css)
- game/star-up.css: .su-result — background: #e9f1f8 → #e7eef5 (previous game/star-up.css)
- game/star-up.css: .su-result.won — background: #ffefbf → linear-gradient(105deg,#f8e2ac,#fff6de 50%,#f7de9f) (previous game/star-up.css)
- game/matchdesk.css: #game-app .career-launch-scene .welcome-menu-panel — background: #fff → none (previous game/career-launch.css)
- game/matchdesk.css: #game-app .career-launch-scene .welcome-menu-panel — box-shadow: 0 10px 32px rgba(13,30,46,.14) → none (previous game/career-launch.css)
- game/matchdesk.css: #game-app .career-launch-scene .welcome-menu-panel — border: 1px solid rgba(215,224,231,.96) → 0 (previous game/career-launch.css)
- game/matchdesk.css: #game-app .career-launch-scene .welcome-menu-heading h1 — font-size: clamp(28px,2.15vw,36px) → clamp(30px,3vw,44px) (previous game/career-launch.css)
- game/matchdesk.css: #game-app .career-launch-scene .welcome-menu-heading .welcome-season — font-weight: 600 → 700 (previous game/career-launch.css)
- game/matchdesk.css: #game-app .career-setup .onboarding-steps li.current — background: #fff → #172b44 (previous game/career-setup.css)
- game/matchdesk.css: #game-app .career-launch-scene — background: #eef2f5 → #122740 (previous game/career-launch.css)
- game/matchdesk.css: #game-app .career-launch-scene .welcome-menu-heading h1 — font-size: 28px → 27px (previous game/career-launch.css)
- game/matchdesk.css: #game-app .career-setup .onboarding-steps li small — font-size: 10px → 11px (previous game/career-setup.css)
- game/career-stage.css: #game-app .career-launch-scene .welcome-image:after — background: linear-gradient(90deg,#071b35dc 0%,#1027448f 34%,#0e233619 75%),linear-gradient(0deg,#091c3360,transparent 50%) → linear-gradient(93deg,#06162df7,#0a2039bd 34%,transparent 79%),linear-gradient(0deg,#06182dbb,transparent 42%) (previous game/matchdesk.css)
- game/career-stage.css: #game-app .career-launch-scene .welcome-menu-heading h1 — font-size: clamp(30px,3vw,44px) → clamp(35px,4vw,58px) (previous game/matchdesk.css)
- game/career-stage.css: #game-app .career-launch-scene .welcome-menu-heading h1 — letter-spacing: -.035em → -.03em (previous game/career-launch.css)
- game/career-stage.css: #game-app .career-setup — background: var(--setup-bg) → linear-gradient(158deg,#0a1b31 10%,#183957 65%,#0b233d) (previous game/career-setup.css)
- game/career-stage.css: #game-app .career-setup .onboarding-steps — background: #fff → transparent (previous game/career-setup.css)
- game/career-stage.css: #game-app .career-setup .onboarding-steps — border: 1px solid var(--setup-line) → 0 (previous game/career-setup.css)
- game/career-stage.css: #game-app .career-setup .onboarding-steps li — background: #fff → #ffffff09 (previous game/career-setup.css)
- game/career-stage.css: #game-app .career-setup .onboarding-steps li — border-bottom: 3px solid transparent → 3px solid #ffffff26 (previous game/career-setup.css)
- game/career-stage.css: #game-app .career-setup .onboarding-steps li.complete — background: #f6f8f9 → #183856 (previous game/career-setup.css)
- game/career-stage.css: #game-app .career-setup .onboarding-steps li.current — background: #172b44 → #245177 (previous game/matchdesk.css)
- game/career-stage.css: #game-app .career-setup .onboarding-scene — border: 1px solid var(--setup-line) → 0 (previous game/career-setup.css)
- game/career-stage.css: #game-app .career-setup .onboarding-scene — box-shadow: 0 12px 30px #1428410a → 0 24px 60px #020f2138 (previous game/matchdesk.css)
- game/career-stage.css: #game-app .career-setup .onboarding-scene — background: white → #edf3f8 (previous game/career-setup.css)
- game/career-stage.css: #game-app .career-setup .onboarding-actions — border-top: 1px solid var(--setup-line) → 1px solid #d3dfeb (previous game/career-setup.css)
- game/career-stage.css: #game-app .career-setup.onboarding-step-1 .coach-carousel — background: transparent → radial-gradient(ellipse at center,#e9f5ff,#afc5da) (previous game/career-setup.css)
- game/career-stage.css: #game-app .career-setup .draft-orbit[data-orbit-view="grid"] .draft-orbit-card — background: white → transparent (previous game/career-setup.css)
- game/career-stage.css: #game-app .career-setup .draft-orbit[data-orbit-view="grid"] .draft-orbit-card — border: 1px solid #d9e0e7 → 0 (previous game/career-setup.css)
- game/career-stage.css: #game-app .career-setup .draft-orbit[data-orbit-view="grid"] .draft-orbit-card[aria-pressed=true] — box-shadow: inset 0 0 0 2px var(--orbit-color) → inset 0 -3px var(--orbit-color) (previous game/matchdesk.css)
- game/career-stage.css: #game-app .career-setup .draft-region-hero .draft-region-shade — background: linear-gradient(0deg,#101f33ed,#14263c22 80%) → linear-gradient(110deg,#071930dc,#11294447),linear-gradient(0deg,#091a30cc,transparent) (previous game/career-setup.css)
- game/career-stage.css: #game-app .career-setup .draft-appointment-hero .draft-region-shade — background: linear-gradient(90deg,#0e1b2fdf 0%,#13263d6f 55%,#13263d2b 100%),linear-gradient(0deg,#101c2bb8,transparent 62%) → linear-gradient(105deg,#071a32ed,color-mix(in srgb,var(--club-color) 53%,#081d37ba),#071b35ad) (previous game/career-setup.css)
- game/career-stage.css: #game-app .hub-stadium:after — background: linear-gradient(#081c35dc,#0a1e36a8 40%,#071b34eb) → linear-gradient(#071932eb,#091f39a8 40%,#07172cf5) (previous game/matchdesk.css)
- game/career-stage.css: #game-app .hub-versus — font-size: 23px → 24px (previous game/matchdesk.css)
- game/squad-stage.css: #game-app .upgrade-preview .upgrade-card-compare — background: radial-gradient(ellipse at 50% 20%,#385579,#162d49 76%) → radial-gradient(ellipse at 75% 44%,color-mix(in srgb,var(--action) 52%,#638bb5),transparent 57%),linear-gradient(108deg,#0c213a,#183653) (previous game/frame.css)
- game/profile-match-polish.css: .game .squad-player-profile .profile-top — background: #0e233c → #fff (previous game/squad-stage.css)
- game/profile-match-polish.css: .game .squad-player-profile .profile-top .squad-close — background: none → transparent (previous game/squad-stage.css)
- game/profile-match-polish.css: .game .squad-player-profile .profile-top .squad-close:hover — background: #294766 → #e8eef3 (previous game/squad-stage.css)
- game/profile-match-polish.css: .game .squad-player-profile .profile-rail — background: #eef4f9 → #f3f6f8 (previous game/squad-stage.css)
- game/profile-match-polish.css: .game .squad-player-profile .profile-card-stage — background: radial-gradient(ellipse at 50% 35%,color-mix(in srgb,var(--club-color) 50%,#47688b),#0d223c 82%) → linear-gradient(150deg,#fff 5%,#e8eef4 70%,color-mix(in srgb,var(--club-color,#172a45) 17%,#e6edf5)) (previous game/squad-stage.css)
- game/profile-match-polish.css: .game .squad-player-profile .profile-card-stage — border: 0 → 1px solid #dce3ea (previous game/squad-stage.css)
- game/growth.css: #game-app .growth-header — background: linear-gradient(100deg,#101d31,color-mix(in srgb,var(--club-color,#172a45) 30%,#0a192b)) → linear-gradient(108deg,#102237,#1d435e) (previous game/growth.css)
- game/growth.css: #game-app .growth-header h2 — font-size: 22px → 23px (previous game/growth.css)
- game/growth.css: #game-app .growth-header p — font-size: 12px → 13px (previous game/growth.css)
- game/growth.css: #game-app .growth-total span — font-size: 11px → 12px (previous game/growth.css)
- game/growth.css: #game-app .growth-total strong — font-size: 22px → 25px (previous game/growth.css)
- game/growth.css: #game-app .growth-total small — font-size: 11px → 12px (previous game/growth.css)
- game/growth.css: #game-app .growth-player.active — background: #edf3f8 → #e6f0f8 (previous game/growth.css)
- game/growth.css: #game-app .growth-player.active — box-shadow: inset 3px 0 var(--club-color,#244b74) → inset 3px 0 var(--training-navy) (previous game/growth.css)
- game/growth.css: #game-app .growth-player-points.available — font-size: 17px → 15px (previous game/growth.css)
- game/growth.css: #game-app .growth-identity>strong — font-size: 19px → 22px (previous game/growth.css)
- game/growth.css: #game-app .growth-meter — background: #e1e7ee → #d9e3ec (previous game/growth.css)
- game/growth.css: #game-app .growth-meter i — background: var(--club-color,#244b74) → linear-gradient(90deg,#244865,#6ca9ca) (previous game/growth.css)
- game/growth.css: #game-app .growth-stat button — background: var(--club-color,#244b74) → var(--training-navy) (previous game/growth.css)
- game/growth.css: #game-app .growth-stat button:disabled — background: #e9edf1 → #e9eef2 (previous game/growth.css)
- game/growth.css: #game-app .growth-identity>strong — font-size: 22px → 21px (previous game/growth.css)
- game/growth.css: #game-app .growth-balance>b — font-size: 25px → 27px (previous game/growth.css)
- game/growth.css: #game-app .growth-player-name strong — font-size: 13px → 14px (previous game/growth.css)
- game/growth.css: #game-app .growth-stat-label>span — font-size: 13px → 14px (previous game/growth.css)
- game/club-theme.css: #game-app[data-club-theme="true"] .tac-pitch — background-color: var(--theme-stage) → var(--theme-deep) (previous game/club-theme.css)
- game/club-theme.css: #game-app[data-club-theme="true"] .tac-pitch .tac-pitch-player.selected — background: var(--theme-ui) → var(--theme-stage) (previous game/club-theme.css)
- game/club-theme.css: #game-app[data-club-theme="true"] .career-shell .hub-nav — background: var(--frame-base) → linear-gradient(105deg,#11243b,#203b59) (previous game/club-theme.css)
- game/club-theme.css: #game-app[data-club-theme="true"] .career-shell .hub-season-metrics — background: var(--theme-deep) → linear-gradient(105deg,#11243b,#203b59) (previous game/club-theme.css)
- game/club-theme.css: #game-app .result-match-details .result-highlight-item.is-own-event — box-shadow: inset 3px 0 var(--report-own) → inset 3px 0 var(--ui-home) (previous game/match-result-ui.css)
- game/club-theme.css: #game-app .result-match-details .result-highlight-item.is-rival-event — box-shadow: inset 3px 0 var(--report-rival) → inset 3px 0 var(--ui-away) (previous game/match-result-ui.css)
- game/club-theme.css: #game-app .result-match-details .result-highlight-item.is-goal — background: #e9f2fa → #e7f0f8 (previous game/match-result-ui.css)
- game/club-theme.css: .cup-night — background: radial-gradient(ellipse at 50% 40%,#ffd46d52,transparent 62%),linear-gradient(120deg,#06182b,color-mix(in srgb,var(--winner) 48%,#0a1b32),#071528) → radial-gradient(ellipse at 50% 40%,#ffd46d52,transparent 62%),linear-gradient(120deg,#06182b,#203b59,#071528) (previous game/air.css)
- game/club-theme.css: #pack-reveal.pack-award .pack-profile-layout — background: linear-gradient(109deg,#102744 0 21%,#e9f1fa 21.1%,#fff 61%) → #f2f6fa (previous game/air.css)
- game/club-theme.css: #pack-reveal.legend-draw.pack-award .pack-profile-layout — background: linear-gradient(110deg,#60330f,#e6b55e 26%,#fff4d9 26.1%,white 69%) → #fff8e8 (previous game/pack-draw.css)
- game/club-theme.css: #game-app .result-match-details .result-highlight-item.is-own-event — box-shadow: inset 3px 0 var(--ui-home) → inset 4px 0 var(--report-own) (previous game/club-theme.css)
- game/club-theme.css: #game-app .result-match-details .result-highlight-item.is-rival-event — box-shadow: inset 3px 0 var(--ui-away) → inset 4px 0 var(--report-rival) (previous game/club-theme.css)
- game/collection-upgrade.css: #game-app .menu-cards .pack-owned-item — background: transparent → white (previous game/air.css)
- game/collection-upgrade.css: #game-app .menu-cards .pack-owned-item — box-shadow: none → 0 2px 6px #142c4417 (previous game/air.css)
- game/collection-upgrade.css: #game-app .upgrade-layout .upgrade-roster-item.active — background: #dcecf9 → #e8f2fd (previous game/air.css)
- game/collection-upgrade.css: #game-app .upgrade-layout .upgrade-roster-item.active — box-shadow: inset 4px 0 #1773b5 → inset 3px 0 #204f7b (previous game/air.css)
- game/collection-upgrade.css: #game-app .upgrade-layout .upgrade-preview .upgrade-card-compare>div>span:first-child — font-size: 13px → 14px (previous game/air.css)
- game/match-finale.css: #game-app .broadcast-pitch-alert .player-event-meta — font-size: 11px → 10px (previous game/live-flow.css)
- game/match-finale.css: #game-app .broadcast-pitch-alert .player-event-title — font-size: 14px → clamp(16px,1.8vw,24px) (previous game/live-flow.css)
- game/match-finale.css: #game-app .broadcast-pitch-alert .player-event-title — font-weight: 800 → 850 (previous game/live-flow.css)
- game/match-finale.css: #game-app .broadcast-pitch-alert .player-event-info>strong — font-size: clamp(17px,2vw,23px) → clamp(15px,1.75vw,22px) (previous game/live-flow.css)
- game/match-finale.css: #game-app .broadcast-pitch-alert .player-event-title — font-size: 12px → 14px (previous game/live-flow.css)
- game/match-finale.css: #game-app .broadcast-pitch-alert .player-event-info>strong — font-size: 15px → 14px (previous game/live-flow.css)
- game/match-finale.css: #game-app .broadcast-event-dock .event-photo-number — font-size: 64px → clamp(65px,7vw,91px) (previous game/match-finale.css)
- game/match-finale.css: #game-app .broadcast-event-dock .event-photo-number — font-size: 48px → 64px (previous game/match-finale.css)
- game/manager-book.css: .manager-book — letter-spacing: -.025em → -.03em (previous game/manager-book.css)
- game/manager-book.css: .mb-head — background: #17314b → linear-gradient(112deg,#102b45,#1c4462) (previous game/manager-book.css)
- game/manager-book.css: .mb-head h1 — font-size: 23px → 20px (previous game/manager-book.css)
- game/manager-book.css: .mb-stats>div — border: 1px solid #d1dce6 → 0 (previous game/manager-book.css)
- game/manager-book.css: .mb-route-step small — font-size: 11px → 12px (previous game/manager-book.css)
- game/manager-book.css: .mb-medal — background: #f6f8fa → white (previous game/manager-book.css)
- game/manager-book.css: .mb-medal-mark — border: 1px solid #a5b7c8 → 0 (previous game/manager-book.css)
- game/manager-book.css: .mb-medal-mark — border-radius: 50% → 0 (previous game/manager-book.css)
- game/manager-book.css: .mb-medal.earned — background: #edf3f7 → #f6f8fa (previous game/manager-book.css)
- game/manager-book.css: .mb-medal strong — font-size: 13px → 14px (previous game/manager-book.css)
- game/manager-book.css: .mb-bar i — background: #b8934f → #256089 (previous game/manager-book.css)
- game/manager-book.css: .mb-route-step small — font-size: 10px → 11px (previous game/manager-book.css)
- game/manager-book.css: .mb-route-step span — font-size: 10px → 11px (previous game/manager-book.css)
- game/polish-core.css: #game-app .career-hub .office-row>b — font-size: 12px → 13px (previous game/home-hub.css)
- game/club-desk.css: .desk-dot — box-shadow: 0 0 0 2px #172d46 → 0 0 0 2px #11243b,0 0 6px #ceff3955 (previous game/club-desk.css)
- game/club-desk.css: #game-app #upgrade-dialog.tx-done .upgrade-tx-level — background: #e7f1fc → #142f4d (previous game/enhancement.css)
- game/club-desk.css: #gift-box .gift-campaigns — border: 1px solid #dbe3ed → 0 (previous game/club-desk.css)
- game/club-desk.css: #gift-box — letter-spacing: -.03em → 0 (previous game/club-desk.css)
- game/club-desk.css: #gift-box .gift-steps .done — background: #e6eef5 → #e9f1ec (previous game/club-desk.css)
- game/club-desk.css: #gift-box .gift-time — font-size: 17px → 18px (previous game/club-desk.css)
- game/club-desk.css: #gift-box .gift-count — font-size: 20px → 23px (previous game/club-desk.css)
- game/club-desk.css: #gift-box .gift-count-block small — font-size: 11px → 12px (previous game/club-desk.css)
- game/club-desk.css: #gift-box .gift-progress-caption — font-size: 12px → 13px (previous game/club-desk.css)
- game/club-desk.css: #gift-box .gift-steps small — font-size: 11px → 12px (previous game/club-desk.css)
- game/club-desk.css: #gift-box .gift-event-status — font-size: 11px → 12px (previous game/club-desk.css)
- game/club-desk.css: #gift-box .gift-milestone small — font-size: 11px → 12px (previous game/club-desk.css)
- game/club-desk.css: #gift-box .gift-footer-summary — font-size: 12px → 13px (previous game/club-desk.css)
- game/club-desk.css: #gift-box .gift-time — font-size: 15px → 16px (previous game/club-desk.css)
- game/club-desk.css: #gift-box .gift-count — font-size: 17px → 20px (previous game/club-desk.css)
- game/pack-edition.css: #game-app .pack-workspace .pack-offers .pack-offer — border: 1px solid #d7dce2 → 1px solid #d5dce4 (previous game/player-packs.css)
- game/pack-edition.css: #game-app .pack-workspace .pack-offers .pack-offer — box-shadow: 0 3px 9px #18243109 → 0 2px 8px #10243b08 (previous game/player-packs.css)
- game/pack-edition.css: #game-app .pack-info .pack-offer-meta h3 — font-size: 21px → 20px (previous game/player-packs.css)
- game/pack-edition.css: #pack-reveal .opening — background: radial-gradient(ellipse at center,#223e5c,#081525 72%) → radial-gradient(ellipse at 50% 48%,#324f6e,#10273f 62%,#071728) (previous game/pack-draw.css)
- game/pack-edition.css: #pack-reveal.legend-draw .opening — background: radial-gradient(ellipse,#7c4517,#1d120d 63%,#090b14) → radial-gradient(ellipse at 50% 54%,#61513a,#12283e 59%,#071728) (previous game/pack-draw.css)
- game/pack-edition.css: #pack-reveal .draw-title — letter-spacing: .08em → .06em (previous game/pack-draw.css)
- game/pack-edition.css: #pack-reveal .pack-profile-footer .pack-recruit-actions .pack-btn — font-size: 13px → 12px (previous game/polish-cards.css)
- game/operations.css: #game-app .career-shell button.ops-next — background: #173957 → #ffda79 (previous game/world-season.css)
- game/operations.css: #game-app .career-shell button.ops-next — border: 1px solid #57708a → 1px solid #d3a646 (previous game/world-season.css)
- game/operations.css: #game-app .career-shell button.ops-next — box-shadow: none → 0 3px 0 #946b21 (previous game/world-season.css)
- game/operations.css: #game-app .career-shell button.ops-next:hover — background: #dceaf7 → #ffe8ad (previous game/world-season.css)
- game/decision-overlay.css: #game-app .broadcast-event-dock .player-event-title — font-size: 18px → clamp(14px,4.4cqw,17px) (previous game/match-finale.css)
- game/decision-overlay.css: #game-app .broadcast-event-dock .player-event-info>strong — font-size: clamp(16px,1.5vw,19px) → clamp(13px,4.2cqw,16px) (previous game/live-flow.css)
- game/decision-overlay.css: #game-app .broadcast-event-dock .event-score-block b — font-size: 25px → clamp(18px,5.2cqw,22px) (previous game/match-finale.css)
- game/decision-overlay.css: #game-app .broadcast-event-dock .event-score-block small — font-size: 9px → 10px (previous game/match-finale.css)
- game/entry.css: #game-app .account-shell — background: #10283ee8 → #08131fee (previous game/account.css)
- game/entry.css: #game-app .account-shell — border: 1px solid #53748d → 1px solid #ffffff35 (previous game/account.css)
- game/dialogs.css: #gift-box progress::-webkit-progress-value — background: #e4ab36 → #598dbb (previous game/club-desk.css)
- game/matchday-ui.css: #game-app .career-shell .hub-subnav button — font-size: 14px → 13px (previous game/frame.css)
- game/matchday-ui.css: #game-app .first-match h2 — font-size: 17px → 15px (previous game/first-match.css)
- game/matchday-ui.css: #game-app .career-hub .hub-greeting .hub-my-rank — background: linear-gradient(115deg,#132a43,#254b6c) → linear-gradient(110deg,#102640,#1e4566) (previous game/home-hub.css)
- game/matchday-ui.css: #game-app .career-hub .hub-my-rank>span — font-weight: 500 → 650 (previous game/home-hub.css)
- game/matchday-ui.css: #game-app .career-hub .hub-my-rank>strong — font-size: clamp(24px,2vw,30px) → 19px (previous game/home-hub.css)
- game/matchday-ui.css: #game-app .career-hub .hub-my-rank>b — font-size: 13px → 12px (previous game/home-hub.css)
- game/matchday-ui.css: #game-app .career-hub .hub-panel-heading>h2 — font-size: 17px → 15px (previous game/home-hub.css)
- game/matchday-ui.css: #game-app .career-hub .hub-panel-heading .hub-text-link — font-size: 13px → 12px (previous game/home-hub.css)
- game/matchday-ui.css: #game-app .career-hub .hub-match-team strong — font-size: clamp(16px,1.4vw,23px) → clamp(15px,1.25vw,18px) (previous game/home-hub.css)
- game/matchday-ui.css: #game-app .career-hub .hub-match-actions .button — font-size: 14px → 13px (previous game/home-hub.css)
- game/matchday-ui.css: #game-app .career-hub .hub-match .referee-compact h3 — font-size: 13px → 12px (previous game/home-hub.css)
- game/matchday-ui.css: #game-app .career-hub .hub-match .referee-official — background: #f3f6f8 → none (previous game/home-hub.css)
- game/matchday-ui.css: #game-app .career-hub .hub-match .referee-official — border: 1px solid #dce4eb → 0 (previous game/home-hub.css)
- game/matchday-ui.css: #game-app .career-hub .hub-match .referee-person strong — font-size: 13px → 12px (previous game/home-hub.css)
- game/matchday-ui.css: #game-app .career-hub .hub-readiness .hub-condition strong — font-size: 26px → 19px (previous game/home-hub.css)
- game/matchday-ui.css: #game-app .career-hub .hub-readiness .hub-facts dt — font-size: 12px → 11px (previous game/home-hub.css)
- game/matchday-ui.css: #game-app .career-hub .hub-readiness .hub-facts dd — font-size: 17px → 14px (previous game/home-hub.css)
- game/matchday-ui.css: #game-app .career-shell .career-hub .hub-greeting h1 — font-size: 19px → 16px (previous game/club-tools.css)
- game/matchday-ui.css: #game-app .broadcast-shell .broadcast-goals span — font-size: 12px → 11px (previous game/polish-match.css)
- game/matchday-ui.css: #game-app .broadcast-shell .broadcast-panel-head h2 — font-size: 16px → 14px (previous game/match-layout.css)
- game/trading.css: #game-app .menu-cards .pack-collection header h3 — font-size: 19px → 15px (previous game/collection-upgrade.css)
- game/trading.css: #game-app .menu-cards .pack-collection .pack-collection-grid — background: #edf2f7 → #e5edf4 (previous game/collection-upgrade.css)
- game/trading.css: #game-app .menu-cards .pack-owned-item — border: 0 → 1px solid #cfdae5 (previous game/air.css)
- game/trading.css: #game-app .menu-cards .pack-owned-label — font-size: 13px → 12px (previous game/collection-upgrade.css)
- game/trading.css: #game-app .card-trade-list button[aria-pressed=true] — background: #e8f2fa → #fff (previous game/trading.css)
- game/pack-ten.css: #game-app .pack-player-card[data-grade] .fe-card::after — box-shadow: inset 0 0 0 2px var(--rarity) → none (previous game/development.css)
- game/club-office.css: #game-app .fin h2 — font-size: 18px → 15px (previous game/finance.css)
- game/competitions-ui.css: #game-app .record-leader .squad-portrait — background: linear-gradient(125deg,#e9f1f9,#91afc6) → transparent (previous game/competitions-ui.css)
- game/news-profile.css: #game-app .squad-player-profile .profile-top — background: linear-gradient(105deg,#102942,#204662) → linear-gradient(105deg,#0b223c,#204a69) (previous game/tactics-studio.css)
- game/news-profile.css: #game-app .squad-player-profile .profile-card-stage — background: radial-gradient(ellipse at 50% 28%,#40698a,#112d49) → linear-gradient(125deg,#d7e3ed,#f6f9fb) (previous game/tactics-studio.css)
- game/career-finish.css: #game-app .career-shell .hub-subnav button.active — background: var(--theme-soft) → #e8f3fc (previous game/frame.css)
- game/career-finish.css: #game-app .career-shell .hub-subnav button.active — box-shadow: inset 0 -3px var(--action) → inset 0 -3px #21597f (previous game/frame.css)
- game/career-finish.css: #game-app .career-hub .hub-match .hub-versus — letter-spacing: -.06em → -.04em (previous game/matchday-ui.css)
- game/career-finish.css: #game-app .career-hub .hub-match .hub-versus — font-size: 17px → 20px (previous game/matchday-ui.css)
- game/career-finish.css: #game-app .career-launch-scene .welcome-menu-heading h1 — font-size: clamp(35px,4vw,58px) → clamp(23px,2vw,30px) (previous game/career-stage.css)
- game/career-finish.css: #game-app .career-launch-scene .welcome-menu-heading h1 — font-weight: 700 → 750 (previous game/career-stage.css)
- game/career-finish.css: #game-app .career-launch-scene .welcome-actions .button strong — font-size: 16px → 15px (previous game/career-launch.css)
- game/career-finish.css: #game-app .career-setup .onboarding-prompt p — font-size: 14px → 13px (previous game/career-setup.css)
- game/career-finish.css: #game-app .career-setup .onboarding-actions .button — font-size: 14px → 13px (previous game/career-setup.css)
- game/career-finish.css: #game-app .career-launch-scene .welcome-image::after — background: linear-gradient(0deg,rgba(16,34,53,.18),transparent 50%) → linear-gradient(transparent 35%,#122740 100%) (previous game/career-launch.css)
- game/career-finish.css: #game-app .career-launch-scene .welcome-menu-heading h1 — font-size: 27px → 22px (previous game/matchdesk.css)
- game/ui-match10.css: #game-app .broadcast-pitch-wrap :is(.pitch-kickoff-alert,.pitch-goal-flash,.pitch-end-alert)>strong — letter-spacing: -.035em → .045em (previous game/match-scenes.css)
- game/pack-award.css: #game-app #pack-reveal.pack-award .pack-profile-reveal[data-grade] — border-top: 3px solid var(--draw-metal) → 0 (previous game/development.css)
- game/player-journey.css: .journey-metrics strong — font-size: 22px → 15px (previous game/career-ui.css)
- game/coach-dialog.css: #game-app .career-setup .onboarding-actions .button — border-radius: 0 → 4px!important (previous game/career-setup.css)
- game/coach-dialog.css: #game-app .career-setup .onboarding-actions .button — font-weight: 700 → 600 (previous game/career-setup.css)
- game/coach-dialog.css: #game-app #om-body-debut .om-row.is-next — box-shadow: inset 3px 0 #b79a59 → none (previous game/onboarding-missions.css)
- game/coach-dialog.css: #game-app .coach-entry-note — background: #f4f7fb → transparent (previous game/first-match-guide.css)
- game/coach-dialog.css: #game-app .coach-entry-note — border: 1px solid #cbd8e5 → 0 (previous game/first-match-guide.css)
- game/coach-dialog.css: #game-app .first-match-step-tip — background: #fff6d8 → #f5f7f9 (previous game/first-match-guide.css)
- game/coach-dialog.css: #game-app .first-match-step-tip — border: 1px solid #c5a757 → 1px solid #d3dee8 (previous game/first-match-guide.css)
- game/coach-dialog.css: #game-app .first-match-step-tip strong — font-weight: 800 → 600 (previous game/first-match-guide.css)
- game/coach-dialog.css: #game-app .first-match-step-tip::after — background: #fff6d8 → #f5f7f9 (previous game/first-match-guide.css)
- game/coach-dialog.css: #game-app .career-setup .onboarding-steps li — background: #ffffff09 → transparent (previous game/career-stage.css)
- game/coach-dialog.css: #game-app .career-setup .onboarding-steps li — border-bottom: 3px solid #ffffff26 → 2px solid #405970 (previous game/career-stage.css)
- game/coach-dialog.css: #game-app .career-setup .onboarding-steps li.current — background: #245177 → transparent (previous game/career-stage.css)
- game/coach-dialog.css: #game-app .career-setup .onboarding-steps li.complete — background: #183856 → transparent (previous game/career-stage.css)
- game/coach-dialog.css: #game-app dialog.coach-tour-dialog — box-shadow: 0 18px 65px #081a2d50 → 0 16px 48px #081a2d40 (previous game/coach-dialog.css)
- game/coach-dialog.css: #game-app dialog.coach-tour-dialog::backdrop — background: rgba(10,25,43,.56) → rgba(10,25,43,.42) (previous game/coach-dialog.css)
- game/coach-dialog.css: #game-app dialog.coach-tour-dialog .coach-speech — background: #f5f7f9 → #f5f7fa (previous game/coach-dialog.css)
- game/coach-dialog.css: #game-app dialog.coach-tour-dialog .coach-guide-copy h2 — font-size: 19px → 18px (previous game/coach-dialog.css)
- game/desk-review.css: #game-app .career-shell .career-content .hub-greeting h1 — font-size: 16px → 19px (previous game/career-finish.css)
- game/desk-review.css: #game-app[data-club-theme] .career-shell .career-bar .hub-nav button.active — background: linear-gradient(0deg,#8ad8ff29,#8ad8ff0b) → linear-gradient(0deg,color-mix(in srgb,var(--team-deep) 65%,#274865),#203c58) (previous game/career-finish.css)
- game/desk-review.css: #game-app[data-club-theme] .career-shell .career-bar .hub-nav button.active — box-shadow: inset 0 -3px var(--fe-accent) → inset 0 -3px var(--kit-light) (previous game/career-finish.css)
- game/desk-review.css: #game-app .career-shell .hub-subnav button.active — background: #e8f3fc → color-mix(in srgb,var(--team-kit) 7%,white) (previous game/career-finish.css)
- game/desk-review.css: #game-app .career-shell .hub-subnav button.active — box-shadow: inset 0 -3px #21597f → inset 0 -2px var(--team-deep) (previous game/career-finish.css)
- game/management-unified.css: #game-app .menu-hidden-skills .hs-management>header — background: linear-gradient(112deg,#122b46,#1d4260) → #17344f (previous game/hidden-skills.css)
- game/management-unified.css: #game-app .menu-market .market .scout>summary — font-size: 15px → 14px (previous game/market-focus.css)
- game/squad-review.css: #game-app .menu-squad .sq-banner — background: white → #fff (previous game/squad-focus.css)
- game/squad-review.css: #game-app .menu-squad .sq-banner>button — border: none → 1px solid #b6c5d4 (previous game/squad-focus.css)
- game/squad-review.css: #game-app .menu-squad .sq-banner>button — background: #f3f7fb → #fff (previous game/squad-focus.css)
- game/squad-review.css: #game-app .menu-squad .sq-spotlight — background: #152e48 → linear-gradient(110deg,var(--review-deep),#142b44 72%) (previous game/management-unified.css)
- game/squad-review.css: #game-app .menu-squad .sq-spotlight:before — background: linear-gradient(180deg,#142b4450,#142b44 78%) → linear-gradient(180deg,#142b4426,#142b44d9) (previous game/management-unified.css)
- game/squad-review.css: #game-app .menu-squad .sq-profile .sq-meta b — background: #ebf2f9 → #fff (previous game/management-unified.css)
- game/squad-review.css: #game-app .menu-squad .squad-command-tools — background: #375673 → #fff (previous game/squad-focus.css)
- game/squad-review.css: #game-app .menu-squad .sq-actions [data-card-return] — border: none → 1px solid var(--review-line) (previous game/squad-focus.css)
- game/squad-review.css: #game-app .career-shell .menu-squad .squad-board-toolbar .squad-filters button[aria-pressed=true] — background: #edf2f6 → #e9eff5 (previous game/management-unified.css)
- game/squad-review.css: #game-app .career-shell .menu-squad .squad-board-toolbar .squad-filters button[aria-pressed=true] — box-shadow: inset 0 -2px #254b74 → none (previous game/management-unified.css)
- game/squad-review.css: #game-app .menu-squad .sq-rosters .squad-board-column>header — background: #eff4f8 → #f6f8fa (previous game/management-unified.css)
- game/squad-review.css: #game-app .menu-squad .squad-board-row.selected — background: #eaf2f9 → var(--review-selected) (previous game/squad-focus.css)
- game/squad-review.css: #game-app .menu-squad .squad-board-row.selected — box-shadow: inset 3px 0 var(--team-deep,#1c496e) → inset 0 0 0 1px color-mix(in srgb,var(--review-deep) 47%,#fff) (previous game/squad-focus.css)
- game/squad-review.css: #game-app .squad-placement-dialog — border-radius: 0 → 6px (previous game/squad-board.css)
- game/squad-review.css: #game-app .squad-player-profile .profile-top — background: linear-gradient(105deg,#0b223c,#204a69) → linear-gradient(108deg,var(--review-deep),#17334e 50%) (previous game/news-profile.css)
- game/squad-review.css: #game-app .squad-player-profile .profile-switch button[aria-pressed=true] — background: #143e60 → #17334e (previous game/news-profile.css)
- game/squad-review.css: #game-app .squad-player-profile .profile-switch button[aria-pressed=true] — box-shadow: inset 0 -3px #8edcff → none (previous game/news-profile.css)
- game/squad-review.css: #game-app .squad-player-profile .profile-card-stage — background: linear-gradient(125deg,#d7e3ed,#f6f9fb) → radial-gradient(ellipse at 50% 24%,color-mix(in srgb,var(--review-deep) 64%,#7695b5),#142e49) (previous game/news-profile.css)
- game/squad-review.css: #game-app .squad-player-profile .profile-identity h2 — font-size: 18px → 20px (previous game/tactics-studio.css)
- game/squad-review.css: #game-app .squad-player-profile .profile-stat-list .squad-detail-stat.is-key — background: #eef7ff → var(--review-selected) (previous game/news-profile.css)
- game/squad-review.css: #game-app .menu-lineup .lf-workspace .tac-advanced-toggle[aria-expanded=true] — background: #e4eff9 → #e9eff5 (previous game/lineup-focus.css)
- game/squad-review.css: #game-app .menu-lineup .lf-workspace .tac-selected-player — background: var(--lf-ink) → linear-gradient(105deg,var(--review-deep),#17334e 62%) (previous game/lineup-focus.css)
- game/squad-review.css: #game-app .menu-lineup .lf-workspace .lf-modes — border: 1px solid var(--lf-rule) → 0 (previous game/lineup-focus.css)
- game/squad-review.css: #game-app .menu-lineup .lf-workspace .lf-modes button — border-radius: 0 → 4px (previous game/lineup-focus.css)
- game/squad-review.css: #game-app .menu-squad .sq-profile h3 — font-size: 15px → 16px (previous game/squad-focus.css)
- game/squad-review.css: #game-app .squad-player-profile .profile-identity h2 — font-size: 16px → 17px (previous game/tactics-studio.css)
- game/market-review.css: #game-app .menu-market .market .scout-list nav — background: #f1f5f8 → #f3f6f9 (previous game/management-unified.css)
- game/market-review.css: #game-app .menu-market .market .scout-list nav — background: #f3f6f9 → transparent (previous game/market-review.css)
- game/market-review.css: #game-app .menu-market .market .scout-list nav button — border: 1px solid #bdcad8 → 1px solid #b8cad8 (previous game/management-unified.css)
- game/market-review.css: #game-app .menu-market .market .scout-list nav button — background: white → #fff (previous game/management-unified.css)
- game/market-review.css: #game-app .menu-market .market .scout+.development-desk — border: 0 → 1px solid #d4dee7 (previous game/market-focus.css)
- game/controls.css: #game-app .career-launch-scene .account-shell — background: #081d32ed → linear-gradient(150deg,#102b46f7,#081c31fa) (previous game/career-finish.css)
- game/controls.css: #game-app .career-launch-scene .account-shell :is(.account-primary,.account-secondary) — font-size: 13px → 14px (previous game/career-finish.css)
- game/controls.css: #game-app .account-shell [data-account-action=local] — background: #122539 → #183551 (previous game/entry.css)
- game/controls.css: #game-app .career-launch-scene .career-slot-delete — font-size: 11px → 12px (previous game/career-stage.css)
- game/controls.css: #game-app .career-launch-scene .career-slot-play — font-size: 11px → 12px (previous game/career-stage.css)
- game/controls.css: #game-app .career-launch-scene .career-slot-empty — background: #102b45a8 → #153553e0 (previous game/career-stage.css)
- game/controls.css: #game-app .career-launch-scene .welcome-actions .button:disabled — background: #10263bd6 → #0d2038da (previous game/matchdesk.css)
- game/controls.css: #game-app[data-club-theme] .career-shell .focus-career-bar .hub-nav button.active — background: #294966 → #2b4c6a (previous game/career-focus.css)
- game/controls.css: #game-app[data-club-theme] .career-shell .focus-career-bar .hub-nav button.active — box-shadow: inset 0 -3px #90cbee → inset 0 0 0 1px #8ec2e542 (previous game/career-focus.css)
- game/controls.css: #game-app .career-shell .focus-subnav button.active — background: #edf2f6 → #e5eff9 (previous game/career-focus.css)
- game/controls.css: #game-app .career-shell .focus-subnav button.active — box-shadow: inset 0 -2px #254b74 → inset 0 0 0 1px #c0d6e9 (previous game/career-focus.css)
- game/controls.css: #game-app #touchline .tl-head button — border: 0 → 1px solid #c7d8e8 (previous game/touchline.css)
