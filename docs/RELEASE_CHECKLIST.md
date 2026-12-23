# Ashen Crown release gates

A playable route to the credits is a release candidate, not evidence of a final campaign. This checklist applies to the existing free, non-commercial, offline-first game.

## Run before packaging

```sh
npm ci
npm test
npm run build
npm run test:browser
npm run test:connected-opening
npm run test:classic-loading
npm run test:passage-preparation
npm run test:classic-render
npm run test:ward
npm run test:emberfall-shelter
npm run test:outworks
npm run test:eastwatch
npm run test:customs
npm run test:warehouse-sluice
npm run test:crane-haul
npm run test:east-checkpoint
npm run test:backwash
npm run test:grain
npm run test:granary-yard
npm run test:north-pass
npm run test:frozen-river
npm run test:mender-yard
npm run test:textile-quarter
npm run test:cistern
npm run test:capstan
npm run test:market-arcade
npm run test:market-crossing
npm run test:awnings
npm run test:nave-screen
npm run test:ossuary
npm run test:relay
npm run test:watch-bell
npm run test:draft-pass
npm run test:signal-optic
npm run test:embers
npm run test:mint-transfer
npm run test:stair-balance
npm run test:vault-floor
npm run test:field-redoubt
npm run test:field-charge
npm run test:banner-ford
npm run test:banner
npm run test:ship-transition
npm run test:rolling-cargo
npm run test:public-approach
npm run test:gate-braces
npm run test:west-pass
npm run test:west-duel
npm run test:royal-stair
npm run test:pilgrim-trail
npm run test:wood-ford
ASHEN_FORD_ROUTE=bridge npm run test:wood-ford
npm run test:varric
npm run test:varric-wake
npm run test:campaign
npm run test:release
npm run test:route
npm run pack:release -- --label rc1
```

For constrained machines use a working Chromium path with `CHROMIUM_PATH`; for slow startup increase the general browser test timeout with `ASHEN_BROWSER_TIMEOUT=120000`. For focused scene sampling run `PERF_SCENES=campaign-ship,campaign-market PERF_PROFILE=1280x800-4x npm run perf`. The profiler records cold navigation-to-HUD time separately from frame intervals; override the navigation timeout with `PERF_TIMEOUT_MS` and use `PERF_GAME_URL` for an exact earlier offline build. The classic-loading check verifies cold allocation, save collision validation and actual portal revisits; `ASHEN_BASELINE_URL` optionally compares whole terrain pixels with a known earlier standalone build. The passage-preparation check exercises actual cold portals, a deliberately held worker result, compatibility fallback and cancellation without committing an incomplete destination. The classic-render check verifies integer viewport clipping, balanced canvas state, cached portal use, and changing portal phases against the original per-cell path; the same optional baseline URL compares complete initial scene pixels offline. The release browser test serves the production assets beneath a nested HTTP path, checks touch menu, save export, cancellation, import and persistence. The connected-opening browser check uses fresh offline Chromium, real input, read-only canvas positions and the persisted save chain through both opening chapters, both memories and Ironhold arrival. Optional `ASHEN_CONNECTED_QA` sets its screenshot/log directory; optional `ASHEN_CONNECTED_RESUME` restores only an exact checkpoint emitted by the test for debugging, and is not the fresh-run evidence. The ship-transition browser check starts at the cargo stair, drives the ladder, pump handle, lower passage fight, chalk and charged mast deck using real input, then restores an actual pump checkpoint and fits the handle with emulated touch. The route runner drives the simulation from the first post-Ironhold memories through the ending, not a human session.

## Before dropping the RC label

- Play Chapters I–XII on desktop and spot-check touch on a physical phone, including losing focus, switching input, death, reload and ending credits.
- Log active play excluding dialogue, title cards, pause, idle and menus. Journey counts input-active simulation steps, including Guard held without movement; it is a cross-check only, not evidence of meaningful gameplay. Use [the playtest record](PLAYTEST_LOG.md). Log manually from first playable control to last playable objective, excluding dialogue, title cards, menus, pause and genuine idle. Record build SHA, device/browser, start/end checkpoint, elapsed, excluded time, net play, Journey delta and friction notes. Do not treat a bot, scene seed, or menu-to-menu wall clock as a human measurement. Target: at least 15 minutes of meaningful play per chapter, without padding.
- Keep the screen readable during motion and storms; verify the Aled telegraph, Ironhold water and backwash boundary, lantern stealth, and the bilge-to-mast transition. Ensure the existing late-stage visual fixtures remain distinct.
- Ship default synthesized audio unless the rights for each optional recording are documented. Packages exclude optional recordings. Label shipped synthesized audio accurately and distinguish optional recordings that are absent from both ZIPs. Credit third-party fonts and AI assistance in game and distribution as applicable; keep the freely downloadable release non-commercial under the owner's current constraints.
- The release package and human log must identify the exact tested source (short Git SHA in archive label, full SHA in PLAY.txt or manifest); verify the checksum and source provenance. Do not claim a source SHA for a dirty or otherwise unverified snapshot.
- Extract both archives and validate them. The web ZIP contains index.html at its root and can be uploaded as a browser game. Offline ZIP loads its own HTML, pixel art and fonts without network. No archive or app is uploaded by the build.

## Current coverage

The release pass expands Chapters IV–XII into distinct places and objectives, including the ship’s bilge, lightning-conducting mast, Danek escort, the beacon optics, the cathedral's lighting, river stores, old gates and the structured Aled duel. The rapid scripted route demonstrates reachability but remains far below the per-chapter gameplay target. The release still needs encounter depth throughout, replayable human pacing data, physical-device testing and final per-chapter visual review. No public release was made.
