# Wondrous architecture

Laravel 13 / PHP 8.4.1+, React 19 + TypeScript / Inertia 2, Three.js via React Three Fiber, Laravel Reverb, Thunk Verbs 0.9. The installed Verbs release supports Laravel 13. Sessions use JSON serialization and cache values do not allow PHP object deserialization.

## Entry and storage

A guest request to `/` opens the guided battle. `GuestPractice` stores a private board under a hash of the Laravel session ID in the configured cache, with a sliding expiry based on the session lifetime. A per-session lock serializes commands across tabs. A restart changes the board ID, so even two opening boards at version 1 cannot be confused. The guest engine uses local IDs 1 and −1. The cache is temporary and independent of signed-in saves. Starting an account session does not migrate the guest board.

Each guest submission runs the same validation and computer player as a saved practice match. A single version contains all events from the submission and any computer reply, in order. This path never creates users, matches, event records or reward entries. The public entry point for authentication is `/login`.

## Authoritative saved match state

The client only sends intent. `GameEngine` validates participant, phase, turn, ownership, reachability, target, resources, and recovery. Only the server rolls randomness. An accepted command produces a resolved board and a `MatchAdvanced` Verbs event; its `apply()` restores that result without executing randomness. Full resolved state in each event is a deliberate MVP tradeoff: larger events, simple reliable replay and a stable record across balancing changes. `MatchState` is rebuilt from events; `games.state` is the indexed query projection. `game_records` is a sequential diagnostic history, unique on game/version.

Match mutations acquire a shared cache lock and a DB row lock, require the expected version, then commit board, event, audit history and any rewards inside one database transaction. Explicit Verbs commits run before releasing the lock; auto-commit is disabled. Cache/session/queue defaults are database-backed, so one app instance requires no Redis. The exception to exact version matching is simultaneous multiplayer deployment. While holding both locks, the server can accept a placement or lock if every intervening version is the other player arranging or locking their separate home rows. Stale same-side edits, unknown history, phase changes and all battle commands still fail. Creation and joining also share a per-player activity lock to permit at most one active live match per player. Correspondence matches have no such per-player limit.

`GameUpdated` broadcasts only a version on a private participant channel, after transaction commit. Clients fetch their filtered view: opponent offers/deck provenance and deployment positions stay private. A three-second polling fallback and focus/reconnect refresh recover from dropped messages or socket interruption. The lobby uses a public invalidation-only channel with no private data.

## Pairing, clocks and replay

[Matchmaker](../app/Services/Matchmaker.php) stores one ticket per account. A ticket and a proposal have separate IDs. Private queue notifications contain only a refresh signal. On mutual acceptance the service locks the two accounts, checks their availability and starts an ordinary versioned game directly in draft. Row locks and transactions protect against competing accept, join and cancel requests. SQLite uses immediate write transactions to avoid lock upgrades. See [pairing rules](MATCHMAKING.md).

Matchmade games carry their clock settings in the original state. The UI uses server time and the absolute deadline. Moving, reloading, a partial deployment and reconnecting never renew the clock. Private live invitations remain untimed.

Games default to `time_control=live`. `correspondence` games are always unranked and can run alongside a live match or other correspondence matches. An indexed `games.turn_due_at` stores the obligation deadline. Lobbies have no clock. Joining starts a 24-hour draft-pick deadline; every accepted draft pick resets it for the next picker. Entering deployment starts a shared 24-hour deadline: each player must ready before that same cutoff. Repositioning or the first ready never extends it. Battle gives 24 hours per whole player turn. Move, attack, skill, and facing actions never extend the clock; end turn does.

`games:expire` runs every minute through Laravel's scheduler; match reads and actions also resolve overdue games under the same cache and row locks as player commands. Deadline equality counts as expired. Overdue commands are rejected after the timeout transaction commits. A timed-out player loses; if both players miss deployment, the result is a draw. System timeouts are versioned Verbs events and audit frames with a null actor, and settlement runs once. Correspondence never changes Elo, including timeouts. Battle wins/losses and earned currency follow the existing completed-turn reward gate; draft/deployment timeouts and draws pay nothing.

Participants can view completed matches at `/games/{code}/replay` or fetch `/games/{code}/replay-data`. Frames are ordered accepted-command records, preserving resolved outcomes rather than re-running the engine. All historical offers, pools, loadouts, and reward candidates are stripped for both players. Deployment units are fully revealed only in the completed-match replay. Replays do not expose action payloads or permit mutations; the action endpoint independently rejects completed matches.

## Collection and rewards

[Formation](../app/Game/Formation.php) freezes the lineup through the game state. A new unranked game sets `rules.footmen` and adds two Footmen per side at deployment. Ranked and games without the flag take six distinct picks. Rematches preserve the original format. Persisted `draft_picks` contain champions only. Commands, replays and board animations identify each piece by its stable unit ID, including the two Footmen who share a catalog entry.

Ranked ignores personal preferences. Each side gets the full 12-character pool with equal weights. In casual drafts the following preferences apply. Eight are standard; four can be owned or borrowed. The first owned preference is guaranteed in the opening offer; preferences have double weight in random draws. This is a preference, not a stat buff. User collection/loadout is stored as arrays for the small MVP roster.

Settlement locks both user rows in ascending order and writes one ledger entry per player. Elo starts at 1,000 and uses K = 32. After both players accept a ranked match, a forfeit or timeout counts in the draft, deployment and battle. Eight complete battle turns are required for currency and loan claims. Recruiting costs 100 crowns and rejects duplicates. A winning loan claim can be made once and credits 40 crowns for a duplicate. Practice and friendly rematches grant no rewards.

## Rendering

The live court uses a fixed, keyboard-operable 8 × 8 button grid. Decorative WebP pieces, paths, combat impacts and health strips share the same coordinates. [The turn guide](../resources/js/court/turn.ts) maps versioned options to a suggested piece, command and targets. A move preview estimates what will be in range. Only a subsequent server response enables an attack. A practice undo walks the original path backwards.

The input hook owns a single in-flight command and waits for confirmed results. The board runs an animation loop only while it is playing events. The queue starts from the prior board, replays paths in order and changes health at impact. An interrupted connection triggers a state read. The client never resends a command automatically. Browser preferences store sound, coordinates and facing arrows locally.

The renderer reads one four-frame WebP strip per champion and team. Its screen direction and the compass share the same half-turn transform for the second seat. During playback, each hop points along the path, strikes and casts temporarily face the target, and a confirmed guard persists. The `end_turn` command accepts an optional facing for the active champion. The server records the turn and handoff together so a client cannot disconnect between them.

The same illustration renders replays. The detailed replay loads the original Three.js tabletop on demand if WebGL 2 is available. Other views require no GPU context or external model, texture or font server. Echo and Pusher load on demand for the signed-in lobby and multiplayer.

## MVP boundaries

Players can find a live opponent or use a private invite link. Spectators, chat, paid currency and stat upgrades are outside the current scope. Accounts sign in with a unique username and password, using Laravel session auth with CSRF, rate limits, password hashing and session regeneration. Profiles provide a moderated display name, a username, a recovery email and any of the twelve character avatars. Email and password changes require the current password. Laravel’s password broker provides email reset links with expiring, single-use tokens; local mail uses the log driver. Display-name and username moderation is a local baseline filter, not comprehensive contextual abuse detection. Public production should configure transactional email delivery and add verified email before broad distribution. The board supports desktop and mobile layouts, touch, keyboard and reduced motion.

Match balance is initial tuning, not proven fairness. Stronger players still benefit from skill. Rank never grants mechanical power. Full board event snapshots should be compacted/versioned if event volume becomes large. Use managed Postgres/MySQL and optional shared Redis for scaled Cloud deployments; don't split Verbs connections because transaction atomicity relies on one database.


## Practice games

`games.mode` separates `multiplayer` (the default for existing games) and `practice`. Practice has one real host, no guest user row, and a computer participant with ID `-1` only inside engine state. Computer audit actors are null. Access and private channel authorization still use actual game participants. Practice never enters public joinable listings and cannot be joined by another user.

Each user can keep one active practice game alongside their live and correspondence games. Creating practice again resumes it. Standard practice starts with an assembled team, unlocks formation after one finish and the full draft after two. In a new full practice draft the human can pick any four distinct champions and the computer draws normal offers. Both receive two Footmen. In this format the computer looks for rear attacks and targets healers when two enemies can heal each other. The optional guided scenario bypasses both draft and formation. Formation privacy and combat rules are unchanged. Practice has no deadline, rating, wins/losses, currency, or card claims. Finished games remain available as private replays.

The guided scenario attempts three scripted turns with normal legality checks. The computer then performs a bounded tactical search using an isolated, deterministic engine for candidate evaluation, then executes selected commands through the real engine. It values damage, finishing blows, healing, useful statuses, movement into range, and exposure. It does not inspect the human's hidden draft offers or deployment positions. Simulated randomness never affects actual combat rolls. A human command and the resulting computer draft/deployment/turn commit atomically under the existing game lock, including individual event/replay frames. No pending bot job can be lost during a deployment. This is a baseline tactical practice opponent, not a difficulty-scaled or learning AI.

## Practice positions

The same illustrated board replays a closed set of legal alternatives for each puzzle. After a direct defeat the server looks up the start of the previous turn, its handoff, the position before the strike and its result. It tests alternative final directions against recorded rolls. If none works it tries an intercept or a move outside every legal pursuit by that attacker. A guest keeps only the small required snapshots in the session cache. A saved match uses a version index and reads the candidate frames from its existing history. A lesson sends pieces and animation cues only. No command, rating change or replay event is recorded.

## Deployment continuity

Vite emits a fresh `build/release.json` on every production build. Its opaque hash is exposed in initial Inertia props and the uncached `/release` endpoint. An app-level prompt checks every 30 seconds and on focus/reconnect. Updates stay optional; Later collapses the prompt. Refresh is disabled while an API mutation or Inertia visit is pending and reloads the current URL. Mutations are never automatically retried. Missing lazy assets and expired sessions offer deliberate recovery instead of silently discarding the board. Login returns to the intended game URL.

Inertia asset mismatch redirects are disabled in favor of this prompt, including requests from the previous frontend release. Existing boards remain rendered during network interruptions; version-ordered polling restores authoritative state. The first release introducing this prompt needs to be loaded once before a tab can display future update notices.

Keep APP_KEY, session cookie name, session driver/storage, and session serialization stable across routine deployments. Database migrations and state/API changes must remain additive and compatible with open clients and persisted matches; retire old fields only after a compatibility window. A toast does not make a breaking combat-rule change safe. Do not flush sessions, reset games, or seed production as part of deploy. Cloud uses a shared database, stable sessions, managed queues, and Reverb.
