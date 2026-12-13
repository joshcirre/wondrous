# Browser verification

## Illustrated court

Build the app with `npm run build` and stop any Vite dev server. Install the test browsers with `npx playwright install chromium webkit firefox`. Run `npm run test:browser`. The Playwright configuration starts local Laravel servers on 18121, 18122 and 18123, each with an isolated SQLite database, cache, cookies, queue settings and demo accounts. Set `WONDROUS_PHP` if the default executable needs an override.

Separate local servers exercise hits, misses and blocks. It only works in the local environment. Remove any personal development roll override before testing. The suite creates no matches on the development server.

- Chromium, WebKit and Firefox exercise the first four turns, true misses, paid follow-ups, undo, the compass, keyboard previews, an early pass, inspection, settings persistence and the help panel. Each engine decodes both sets of thirteen strips and checks for four distinct silhouettes, visible content and clear edges.
- Select each Footman in turn. A Footman shows one health bar and no special, including after a keyboard shortcut. Move one Footman, reload and undo. Its partner must stay in place. The field guide describes both Footmen while the profile and collection still show twelve champions.
- A miss followed by Shield Bash must expose the four finishing poses. A single tap posts one versioned command, and reload must preserve the chosen guard. A mid-turn compass change leaves attack and undo available.
- The layout check covers 19 sizes from 320 × 568 to 1440 × 900, including landscape phones. It checks the board, action visibility, text overlap, overflow and tile size. Seven compact sizes are checked again for the special and for four 44 px or larger finishing controls.
- Each browser runs axe checks for the opening and its overlays, a virtual-clock check of a forced solo pass, and an interrupted network request. Only the forced-pass timing check simulates a late-game position.
- The Chromium multiplayer test uses independent desktop and touch browser sessions. It follows an invitation through registration, starts with two Footmen on each side, alternates eight champion picks, places hidden teams, locks them, exchanges turns, verifies opposite screen directions on each device, resigns and steps through a private replay from both sides. Saved practice checks resume, the progression into formation and draft, and the detailed timeline with WebGL disabled.

- Chromium and WebKit run independent searches on separate test databases to keep normal sign-in limits active. They cover blind acceptance, decline and requeue, profile navigation, placement points, draft clocks, rematch invites, countdown layout, hidden deployments and a dropped mobile connection. They also check accessible names and contrast on the lobby, profile, navigation, warband, match prompt and standings. A separate search plays a puzzle and waits through the real 30-second practice offer, then resumes the same practice game after the matched duel.
- Chromium and WebKit exercise all six tactics puzzles, seven viewport sizes, keyboard input, the exact saved Warden loss and return to the original result. The saved lesson must post no actions.

The default test servers log broadcast notifications so that the polling fallback is exercised. To verify sockets too, build with the local Reverb settings and start the matching Reverb instance. Then run the following command.

```sh
WONDROUS_TEST_BROADCAST=reverb WONDROUS_CAPTURE=1 npx playwright test --project=chromium tests/browser/multiplayer.spec.ts tests/browser/queue.spec.ts
```

Optional captures go to `output/playwright/`, which Git ignores. Browser emulation covers touch events and viewport sizes. It cannot validate physical tap comfort, phone thermals or a new player's understanding.

## Earlier interface

The September notes below describe the previous live 3D tabletop and earlier tests. Use the current suite above for the illustrated court.

Verified locally on September 6, 2026 (Phoenix), using two isolated Chromium sessions at 1440 × 1000 and a 390 × 844 narrow viewport. Local server: http://127.0.0.1:8005. Screenshots are local QA artifacts under `output/playwright/` and are ignored by Git.

## Completed journey

- Registered/authenticated separate accounts; opened arena and collection pages.
- Rowan summoned Frost Weaver for 100 crowns and saved it as a draft preference. The card appeared in the opening draft offer.
- Elara created ranked arena `7X3HD7`, The Sunken Court. Rowan joined by invitation. Both clients displayed Live.
- Alternated all twelve draft selections through the UI, producing six distinct characters on each team.
- Moved Ember Witch to B2 and Frost Weaver to B7 using the accessible destination control. Both locked formation; concealed opposing deployment became visible for battle.
- Moved Ember Witch to B4 and cast Wildfire on Frost Weaver: 26 damage after armor, burn applied. Rowan cast Winter Chains: 22 damage after armor and root applied. Burn ticked twice for 8 damage each.
- Received real `game.updated` WebSocket frames on the private match channel at versions 20 and 21. This independently confirms Reverb delivery beyond polling.
- Reloaded during battle and confirmed persisted health, mana, recovery, root, cooldowns and positions. Clicking the actual 3D miniature selected Ember Witch and displayed its correct state.
- Completed eight battle turns, then Rowan conceded through the confirmation dialog. Elara received +16 Elo and 100 crowns; Rowan received -16 Elo and 30 crowns.
- Elara kept the drafted Ember Witch. Reloading left crowns at 250 and removed all claim buttons; collection showed 9/12 owned. Rankings showed Elara 1016 (1 win) and Rowan 984 (1 loss).
- Narrow battlefield rendered at 390 px with document width 390 px: no horizontal overflow. Desktop remains the primary supported experience.
- Temporarily disabled the Vite hot-file marker and loaded the compiled production app from `/build/assets/app-B148F36R.js`. The 3D canvas rendered and private connection displayed Live. Restored the hot marker afterward.

## Visual artifacts

- `auth-desktop.png`: original knight artwork and authentication.
- `lobby-desktop.png`, `lobby-invite.png`: lobby and invitation.
- `draft-desktop.png`: three illustrated offers (captured before the final compact desktop spacing refinement).
- `battle-desktop.png`: actual two-player combat with distinct 3D miniatures.
- `battle-narrow.png`: narrow responsive battlefield.
- `victory-production.png`: completed match rendered with compiled production assets.

## Limits and observations

Stable gameplay and production rendering had zero application console errors. Three.js emits an upstream `THREE.Clock` deprecation warning through React Three Fiber. Rebuilding assets during the live QA session produced expected Inertia asset-version 409 reloads. The final compiled build loaded successfully.

Automated coverage additionally verifies illegal actions, privacy, reward idempotence and event replay. These checks do not establish competitive balance, production load capacity, broad GPU/browser compatibility, or Laravel Cloud deployment. No production deployment was performed.


## September 7: display, replay, correspondence, profiles and autumn UI

- Verified browser fullscreen with `document.fullscreenElement`, then exited via the visible button. Focus view fills the available window; full-width board was inspected at 1935 × 1131. Chronicle visibility and compact settings persisted after reload.
- Replayed prior completed match `7X3HD7`: action 20 restored Wildfire's original 26 damage, mana 65 → 43, recovery 0 → 2, cooldown 0 → 3, and burn 0 → 2. Previous/next actions, autoplay/pause and perspective selection worked. Replay archive showed the completed match and links correctly.
- Inspected autumn battlefield and corrected foreground tree/castle occlusion. All twelve miniatures now remain visible in the tested starting view. Original landscape appears in lobby and sign-in; woodland uses instanced trees/leaves.
- Created two unranked correspondence games through the UI: `DR0NOF` (Autumn Letters I) and `T047AA` (Autumn Letters II). Rowan joined both while the first was still active. Each received its own 24-hour draft deadline and both appeared in My games. These demo games remain open for review. Exact timeout/partial-action behavior is covered by automated time-travel tests.
- Profile rejected a profanity disguised with separators, then saved Rowan's Ashen Ranger avatar. Reload confirmed the portrait in the account navigation. Username `rowan` with existing demo password signed in successfully.
- Forgot-password form accepted the local demo recovery email and displayed its neutral confirmation. Local `MAIL_MAILER=log` was verified; no external email was sent. Full broker reset behavior is covered in tests.
- Replay, replay archive and profile had document width 390 at a 390 × 844 viewport. Profile exposes all twelve avatar choices. Desktop screenshots: `autumn-replay-focus.png`, `autumn-lobby.png`, `autumn-signin.png`, `profile-desktop.png`; narrow replay: `replay-narrow.png`.
- Started the scheduler and observed `games:expire` run successfully. Updated bin/dev starts it automatically on future runs.
- PHP: 53 tests / 729 assertions; TypeScript, Pint and production build pass. Remaining 3D bundle-size/Three.Clock warnings are upstream/rendering observations, not application errors.

Final production smoke: temporarily disabled Vite hot marker, loaded the compiled app bundle, and rendered the replay canvas at 1440 × 1000 with no application console errors; restored development hot marker.

## Practice and deployment continuity (2026-09-07)

Verified against an isolated SQLite preview database at localhost, with real browser session cookies:

- Registered a test account, opened Play against computer, and drafted six distinct champions from the full roster. The computer completed its draft and formation automatically.
- Locked formation and ended a turn. The computer moved its ranger and used Piercing Shot; control returned to the human on turn 3.
- Simulated a newer `/release` response while the game was open. The optional prompt appeared without navigation; Later collapsed it.
- Delayed an action request and asserted Refresh and resume was disabled during the pending command. After the response, refreshed and verified the same game URL and turn 3 were restored.
- Simulated a 503 on board polling. The saved board stayed visible with a reconnect notice, then recovered after the endpoint became available.
- Inspected 1440×1000 desktop and 390×844 mobile screenshots. The mobile update prompt remained usable and the page had no horizontal overflow.
- Screenshots are local artifacts in `output/playwright/` (gitignored). The injected 503 accounts for the expected browser console error during reconnection testing.
