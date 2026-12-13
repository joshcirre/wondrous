# How Wondrous finds a match

## What players see

Choose **Casual** or **Ranked** and press **Find match**. The lobby looks for a human opponent. While waiting, try a puzzle. After 30 seconds you can start or resume a practice game without giving up your place. A match prompt can appear on any Wondrous page. Keep a Wondrous tab visible while you search.

Each player has 20 seconds to accept. The game reveals both names and starts the draft only after both accept. Declining before that costs no points. If the other player declines you keep your place. If time runs out, only a player who accepted and is still present stays in the queue.

**Play a friend** creates a private link and six-character code. This is also where you can choose a 24-hour correspondence game. Both options leave Elo unchanged.

## What informed the design

- [Chess.com describes starting a search close to the player's rating and widening the interval over time](https://support.chess.com/en/articles/8639319-how-does-matchmaking-work-in-live-chess). Wondrous has fewer players to draw from at launch. Its first interval is wider. A cap in Ranked protects the value of a win.
- [Amazon GameLift describes expanding matchmaking rules as tickets age](https://docs.aws.amazon.com/gameliftservers/latest/flexmatchguide/match-rulesets-components-expansion.html). Wondrous checks both players' ranges. Someone who's waited a minute cannot immediately pull a new player into a large rating gap.
- [GameLift's acceptance flow](https://docs.aws.amazon.com/gameliftservers/latest/flexmatchguide/match-configuration-options.html) preserves the place of players who answered yes. Wondrous also keeps the pairing anonymous until both accept so nobody can choose an opponent or inspect their draft first.
- [Chess.com explains how its server deals with interrupted connections and abandonment](https://support.chess.com/en/articles/8593801-how-does-game-abandonment-work). Wondrous keeps one authoritative deadline and makes grace visible to both players. Opening a menu, moving one tile and reconnecting all leave that deadline intact.
- [Lichess explains why it uses Glicko-2 and why rating scales vary between games](https://lichess.org/page/rating-systems). Wondrous keeps its existing Elo scale so a player can see the exact stakes before a move. The placement label tells players the record is short. It is a count, with no hidden rating or uncertainty adjustment.

These are design references. Wondrous runs its own matchmaker in Laravel. The timings and thresholds below are starting values for playtesting.

## How pairing works

| Mode | Starting gap | Expansion | Stopping point |
| --- | --- | --- | --- |
| Casual | 200 Elo | Open after 30 seconds | Any eligible human |
| Ranked | 100 Elo | Add 50 every 15 seconds | 300 Elo |
| Friendly rematch | Same two players | Both request the same finished live game | No third player |

Among eligible tickets the closest rating wins, then the oldest ticket. Each account can hold one ticket or one live multiplayer seat. Practice and correspondence can continue independently. Ranked unlocks after a win or five finishes past turn eight. A given pair can settle at most two ranked games in a rolling 24-hour window. Casual play remains available.

The first seat is random. Each side sees three offers at a time. Casual includes two Footmen and four champion picks, with personal preferences applied. Ranked draws six distinct champions from the same twelve at equal weights. Friendly rematches keep the original game’s lineup rules. Both modes conceal the other side's placements until both formations lock.

## Time and scoring

A pick gets 45 seconds, deployment gets a shared 90 seconds and each battle turn gets 75 seconds. The clock shows **Grace** for the final 15 additional seconds. Failure to respond in time loses the match. Two missed formation locks void it. The server checks deadlines on reads and commands, and the scheduled expiry task runs every minute.

Ranked starts at 1,000. The first ten completed, scored games are placements. The game menu shows both possible rating changes. The winner takes the rounded value of `32 × (1 − expected win probability)`, capped at the loser's current points. The loser's rating drops by exactly that amount. Expected win probability is `1 / (1 + 10 ^ ((opponent − self) / 400))`.

- At 1,000 each, the winner goes to 1,016 and the other player goes to 984.
- Against a player rated 1,100, a 1,000 player gains 20 for a win or loses 12 for a defeat.
- Once both players accept, ranked losses count from draft onward. A short forfeit cannot grant crowns or a specialist.
- After eight complete battle turns, the winner earns 100 crowns and can keep a drafted loan. The other player earns 30 crowns. A player can recruit a chosen specialist for 100 crowns. Ownership never improves stats.
- Both players can request a friendly rematch on the result screen. Seats reverse and the original clock settings carry over, including untimed invitations. The draft reuses each player's past offers where possible. Changed picks can open a slot for a replacement. Rematches award no rating, crowns, unlock progress or champions.

## How to evaluate it

Run `php artisan games:ranked-report --days=30` for an aggregate report from saved ranked games. It lists timeout losses, early finishes, voids and first-seat outcomes. Games that reach turn nine and finish by elimination or resignation count for seat and champion outcomes. The champion table counts only games where one side picked that champion. The prediction table uses the ratings at acceptance, excludes equal ratings and requires both players to have finished placements before the game. Empty groups show a dash. The report omits names, codes and account IDs and writes nothing.

During an opt-in playtest also record queue waits and declines by mode. Cancelled searches leave no permanent ticket, so the saved results cannot answer how many players gave up on the queue. Watch whether each champion has credible answers across different drafts. A high first-seat win rate or a dominant draft can make ratings look stable while undermining fair play.

A 90% hit chance is unrelated to a 90% skill goal. For balance tests, pair stronger and weaker decision policies on the same openings, swap seats and rerun with different combat rolls. Separate advantages from seats, picks and rolls. Then check those findings against player replays and whether a losing player can identify a better decision. Bot performance alone cannot establish a percentage of human skill.

## Operations

Tickets live in `match_tickets`. A visible tab renews a search every 3.5 seconds and checks pending offers every 1.8 seconds. The queue drops absent players after 18 seconds outside an active acceptance window. Private Reverb messages request a fresh read. They carry no opponent information. Polling remains active if a socket or queue worker fails. A new server request checks both accounts again before creating a game. A retry after acceptance returns the same live game.

Apply the additive migration, keep the queue worker and scheduler running, and build with the correct Reverb variables. The migration counts previously scored wins and losses for placements without changing existing ratings. See [deployment](LARAVEL-CLOUD.md), [requests and responses](CONTRACT.md) and [two-player verification](BROWSER-QA.md).
