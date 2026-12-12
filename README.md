# Wondrous

Six champions per side. One champion per turn. Win by taking the last red piece on an 8 × 8 fantasy chessboard.

[Play locally](http://127.0.0.1:8005) after setup. The first visit opens a real match against the computer, ready to play in the browser.

## Start the game

Install PHP 8.4.1 through 8.5.x, Composer 2, Node 22.12 or newer and npm. PHP 8.5 and Node 24 LTS are good defaults. The project uses SQLite locally.

```sh
./bin/setup
./bin/dev
```

The development process runs Laravel on port 8005, Vite, a queue worker, Reverb on 8080 and the correspondence scheduler. The scripts try the default PHP, then versioned executables and Homebrew paths. Set `WONDROUS_PHP` to select an executable explicitly. To change the web port, run `WONDROUS_PORT=8006 ./bin/dev` and adjust `APP_URL` in your local environment.

## Play your first turn

1. The Dawn Knight is selected. Choose the boot on the gold square directly ahead.
2. Choose the marked Iron Warden. The percentage includes the chance of a block.
3. If the attack misses, a violet target offers Shield Bash. It costs 20 mana and always lands. A hit or a block spends the attack.
4. Under **Face & finish**, choose the pose that faces the next threat. That hands over play immediately. **End turn** keeps your current direction. Watch the computer respond while the Knight rests.

You can change pieces until you commit a move, change facing, attack or cast. You can also attack first. In practice, the undo arrow reverses a move made before combat. Open a portrait to inspect a champion. The question mark brings up the short rules and keyboard controls. Sound, coordinates and facing arrows are in the game menu.

The first four turns introduce movement, recovery, a rear strike and magic. The gold boot suggests one legal move. You can take another route or use a different champion. [Board cues and controls](docs/board-cues.md) · [Full rules](docs/RULES.md)

## Guest, account and multiplayer play

- **Guest practice** stays with the browser session. Reloading the page resumes that board while the session and cache entry last. Signing in starts a separate account session. Guest practice creates no account, permanent replay or rewards.
- **Account play** starts at [Sign in](http://127.0.0.1:8005/login). Play a guided match or choose standard practice. Standard practice introduces formations after one finish and the full draft after two. An unfinished practice game can stay open alongside multiplayer. Practice has no timer, rating changes, crowns or card claims.
- **Multiplayer** lets you host a match or join by code or invitation link. Each player drafts six champions, then sets a hidden formation. Live matches have no turn clock. Correspondence allows 24 hours for a pick, formation or complete turn. Ranked and correspondence play unlock after a win or five qualifying finishes.
- **Replays** are private to participants in finished account games. Review actions on the illustrated board, flip perspective, change playback speed or open the detailed timeline and optional 3D view.
- **Collection** choices influence draft offers. Everyone can play the same twelve champions with the same stats, including four specialists available on loan.

To try multiplayer locally, open two independent browser profiles. You can register new accounts or run `php artisan db:seed --class=DemoSeeder` locally to add `rowan` and `elara`, both with password `wondrous-demo`. The demo seeder refuses production and leaves existing accounts alone.

Use your username to sign in. Your email is for account recovery. In local development Laravel writes reset messages to its private log when `MAIL_MAILER=log`. Configure mail delivery in production and keep reset links private.

## Verify changes

Use the same PHP version in your shell. In Bash, `source bin/php-env` selects the project runtime.

```sh
php artisan test
npm run typecheck
npm run test:js
npm run build
npx playwright install chromium webkit firefox
npm run test:browser
```

The browser suite runs the compiled app against disposable databases. Stop the Vite development server before testing a production build so Laravel uses the manifest. See [browser verification](docs/BROWSER-QA.md) for the two-player and real-time configurations.

## Implementation

Laravel 13 runs the rules, saved events, account sessions and filtered match views. React 19, Inertia 2 and TypeScript render an illustrated board with keyboard, mouse and touch input. Reverb delivers private match updates with a polling fallback. The WebGL viewer loads only when requested in a replay.

[Architecture](docs/ARCHITECTURE.md) · [HTTP contract](docs/CONTRACT.md) · [Court art and generation prompts](docs/court-art.md) · [Laravel Cloud setup](docs/LARAVEL-CLOUD.md)
