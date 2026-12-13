# Wondrous rules

## The first match

Guests start in a private guided battle. Signed-in players can choose the same opening or standard practice. Each side starts with two Footmen and four champions in the guided battle. The computer tries three legal opening responses before using its tactical search. When a response is impossible it considers the actual position.

Each player controls one piece per turn. The number at the top counts turns by both sides. On a guided board, each side normally unlocks specials on its fourth personal turn. A missed basic attack can unlock a follow-up earlier on that same turn. Matchmaking always allows specials from the start. In standard practice or a private invitation you can choose a gradual introduction.

See [the board guide](board-cues.md) for the opening, symbols and shortcuts.

## Equal access and draft

Each side fields six pieces. New Casual, private and practice games give each player **two Footmen and four distinct champions**. The Footmen are free and always included. Ranked keeps six distinct champions. An existing game or a friendly rematch keeps the format it started with.

In multiplayer, take turns picking from three randomized offers. Each pick is visible to both players. Standard practice lets you choose any four champions once the draft unlocks. The shared pool has eight standard champions and four specialist loans. Owning cards never increases combat stats or removes your opponent's access. Ranked gives every undrafted champion one draw ticket. It ignores ownership. In Casual and private drafts you can prefer up to four owned specialists. Your first preference is guaranteed in the first offer. Remaining offer slots use weighted sampling without replacement from that player's undrafted pool: each character has one draw ticket, and every preferred owned specialist has one extra ticket (weight two). All four preferences therefore influence offers throughout the draft, while both players retain the full shared pool. Choosing a character removes both of its tickets, so an offer cannot contain duplicates. Each side can field the same character as its opponent, but cannot draft a character twice themselves.

After eight completed battle turns, multiplayer awards 100 crowns to the winner and 30 to the other player. The winner can keep one specialist drafted on loan. A duplicate claim grants 40 crowns. You can spend 100 crowns to recruit a specific unowned specialist. Practice and friendly rematches pay no rewards. Match persistence determines winner rewards, currency and ranked rating. Rating and currency never modify the engine's combat stats. Strategic skill still matters: equal access does not promise equal win rates between players of very different skill.

## Playing the Footmen

A Footman has 80 health, 4 armor and 24 attack. Move up to three squares and strike an adjacent enemy. A Footman has 100% accuracy, so only a block can stop the attack. Its own base block is 24% from the front and 12% from the side. A Footman has no mana or special. After attacking it rests for one of your turns. Its partner can still act on your next turn.

Try putting your two Footmen on opposite sides of an enemy. If the enemy blocks the first, it turns its back to the second. Your opponent gets one turn to move, turn around or answer the threat. You can also use the pair to block two paths to a vulnerable champion. Puzzle six, **Hold the line**, teaches that defense.

## Deployment and turns

The board is 8 × 8. Host deploys in rows 6 and 7, guest in rows 0 and 1. Moving onto another friendly deployment tile swaps units. Ready locks that player's deployment. Both must ready before battle; host acts first.

The player activates one living piece free of stun and recovery. A move, facing change, attack or special commits that piece. Move once and take one combat action in either order. The compass changes facing during the activation. A player can pass, including after moving. In solo play a fully stunned or resting team automatically passes after a short notice. Multiplayer always waits for the player to hand over. Each living champion regains five mana at the end of its owner’s turn, capped at maximum.

After you attack or cast, **Face & finish** offers four directions. If you can still move, the blue tiles stay active too. A special available after a miss takes priority. Picking one sets the defensive facing and ends the turn in one action. **End turn** keeps the current direction. The board shows a back when a champion faces up and a face when they look down. A champion briefly faces a target during a strike or cast, then resumes the saved guard.

In practice, a player can undo their own move before combat. Undo restores the original square, facing and prior activation. It cannot reverse a roll, special or opponent action. Multiplayer moves are final.

Movement is orthogonal, measured by a shortest traversable path. You can pass through allies at the normal cost per tile. They step aside and return to their squares. Living enemies stop your path. Your destination must be empty of living pieces. Attacks and skills measure Manhattan distance. Ranged attacks and spells arc over intervening units: this MVP does not use line of sight or terrain occlusion.

## Combat and timing

Front and side attacks roll accuracy on the server (1–100), then directional block. Each piece has a base block chance. An Iron Warden starts at 40%, a Dawn Knight at 28% and a Violet Arcanist at 5%. A front attack uses the full chance. Side attacks use half, rounded down. Rear attacks always land and skip both rolls. For diagonal shots the longer axis determines the direction, with vertical taking precedence on a tie. Armor reduces damage to a minimum of one on a hit.

A piece that survives a basic hit from the front or side gains **5 percentage points of front block**, up to **10 extra points**. A Warden goes from 40% to 45% to 50% in front, and from 20% to 22% to 25% on either side. The bonus lasts until that piece blocks. Passing, moving, turning, misses, rear hits, spells and status damage leave it unchanged.

**A successful block turns the defender toward the attacker** and resets the bonus. It uses the angle and odds from before the turn. The defender spends no action and can block while resting. Each new game stores these rules when created. Earlier games keep their original rules for movement, accuracy and guard, including when replayed.

The target badge shows the chance to deal damage, rounded to the nearest percent. For example, a 95% accurate attack against 40% front block has a 57% chance to land. The log records a hit with the combined chance, a miss with the chance to fail accuracy, and a block with the defender's chance after accuracy succeeds. The last 80 messages stay on the board. Persistent events preserve the rolls, angle and result. A finished match also records a deciding moment and a lesson for the defeated player.

Skills always hit valid targets and bypass block. Armor still applies unless the skill explicitly ignores armor. A skill costs mana and starts its individual cooldown even if its healing would exceed maximum health. A basic attack always causes recovery and can only be rolled once. A hit or block spends the combat action. A miss allows the same champion one special if its mana, cooldown and target permit. A move or facing change preserves the miss until handoff. The special pays the usual cost and sets its normal cooldown and recovery. Movement remains possible after combat if the champion has not already moved.

Recovery and cooldown are separate. A cast spends the combat action immediately. After a basic attack or special, the piece skips its owner's next turn. Arcane Lance costs two owner turns of rest. After recovery, the champion may attack even if the special is still recharging. Movement or facing alone does not cause recovery. Cooldowns indicate subsequent owner turns during which the skill cannot be used. Internally both are assigned one extra counter on activation, because counters tick at the end of the owner's current turn. Thus a freshly acting unit may show recovery 2; after ending that turn it shows 1, remains unavailable next owner turn, and becomes available the following owner turn.

Statuses count down at the end of their owner's turn. Stun prevents activation for one enemy turn; stunned characters still block normally. Root prevents movement for two enemy turns but allows attacking, casting, and facing. Burn deals eight damage at the end of each of the next two enemy turns. Ward adds twelve armor while active (two owner end-turn ticks). Druid Renewal removes burn, root, and stun; it cannot revive defeated characters. Healing and mana restoration are capped.

## Characters

| Character | Tactical role | Skill |
| --- | --- | --- |
| Footman | Screens allies and flanks | Basic attack only |
| Iron Warden | Frontal tank | Bastion grants an ally +12 armor |
| Ashen Ranger | Ranged pressure | Piercing Shot ignores armor |
| Dawn Knight | Durable melee | Shield Bash damages and stuns |
| Violet Arcanist | Burst mage | Arcane Lance ignores armor with extra recovery |
| Sun Cleric | Healer | Mending Light restores 38 health |
| Velvet Rogue | Mobile assassin | Backstab deals extra damage from behind |
| Thorn Pikeman | Reach fighter | Pinning Thrust damages and roots |
| Crown Herald | Aura support | Rally heals and restores mana to all allies |
| Ember Witch | Damage over time | Wildfire damages and burns |
| Frost Weaver | Movement control | Winter Chains damages and roots |
| Briar Druid | Counter support | Renewal heals and cleanses |
| Hollow Revenant | Sustained melee | Soul Tithe ignores armor and heals for damage dealt |

The living Herald grants +4 armor to allies, including itself, within Manhattan distance two. On its defeat, the opposing team gains twelve mana per living unit. Burn kills grant that benefit to the originating enemy team. Victory requires eliminating all opposing characters. A participant may resign during any unfinished phase. Finished matches reject further game actions.

## Authority

The server validates phase, membership, turn, ownership, recovery, targeting, resources, range and board geometry. Coordinates must be actual integers from 0 through 7. Clients supply intentions, never resulting health, random rolls, mana, positions for enemy units, or a winner. The persistence layer serializes actions with a version precondition to prevent concurrent double actions. The pure engine accepts an injectable random callback for repeatable tests; production uses `random_int`.


## Matchmaking

Choose Casual to play without rating changes. Choose Ranked to play for Elo. Both players have 20 seconds to accept. You see the opponent after both accept. During the game, the menu shows the Elo you can gain or lose. Ranked forfeits and timeouts count from the first draft pick. The first ten games are labeled placements.

The first player is chosen at random. Each draft pick gets 45 seconds. Both formations share 90 seconds, then each full turn gets 75 seconds. A 15-second grace period follows each countdown. Partial moves, reconnecting and opening a menu leave the deadline unchanged. The player who misses a deadline loses. If both players miss deployment the match is void.

A friendly rematch reverses seats, repeats each player's earlier offers while their picks still match and leaves ratings unchanged. See [pairing and scoring](MATCHMAKING.md).

## Private invitations

Private live invitations have no clock. Each player can play one live multiplayer game at a time. Correspondence matches are unranked, allow multiple simultaneous games, and give 24 hours per draft pick or complete battle turn. The clock begins when an opponent joins; an empty lobby never expires. Each new picker or player turn starts a fresh 24-hour window. Moving, attacking, casting, and changing facing do not restart it.

Deployment gives both players the same 24-hour window. Ready locks your formation and satisfies your deadline; it does not extend the opponent's time. If one player misses the cutoff, the ready player wins. If both miss it, the match is a draw. A missed draft or battle deadline loses the match. The server resolves deadlines even if the browser is closed, with a scheduled check every minute and an immediate check when the match is read or acted on. Correspondence never changes ranked rating. Battle rewards still require eight completed turns; earlier phases and draws award none.

## Learning from a loss

**Try that turn** shows a decision from your own game when the engine can verify an alternative. Watch the recorded strike, then test a different facing, an interception or a safe tile. A successful retry only addresses the named threat. It cannot change the match result, the replay or your Elo.

The six standalone puzzles include an experimental Glacial Swap. Frost Weaver still roots enemies in regular games.

After a match finishes, both participants can replay its recorded decisions and combat outcomes. Replays reveal both deployments but omit every player's private draft offers and collection provenance.
