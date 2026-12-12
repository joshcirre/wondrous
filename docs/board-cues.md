# Reading the board

The board and command panel describe one decision at a time. A square stays in the same place through movement, targeting and handoff. Blue bases always belong to you. Red bases belong to the other player. The guest sees the board rotated 180 degrees. Coordinates stay attached to their original squares.

| What you see | What to do |
| --- | --- |
| Blue lit pieces | Choose one ready champion. Select a dim piece to check why it rests. |
| Gold border under a champion | This is the selected champion. Read its role under its portrait. |
| Blue tile with a dot | Move there. Point or use the arrow keys to see the path and destination. |
| Gold tile with a boot | A suggested opening move. You can still choose another legal tile. |
| Crossed swords on a blue tile | Moving here puts a basic attack in range. |
| Violet gem on a blue tile | Moving here puts a special in range. The fourth lesson highlights spell range. |
| Red target with a percentage | Choose the enemy to roll a basic attack. The chance includes blocking. |
| Violet target | Spend mana on a special. The badge previews damage. |
| Green target | Aid an ally. Healing previews stop at maximum health. |
| Check on a command | That action was spent. An amber cross shows a miss. A shield shows a block. |
| Four poses under Face & finish | Choose which side to guard. The gold outline marks the current direction. Choosing any pose ends the turn. |
| Green End turn button | Keep your current direction and hand over play. |
| Red ribbon | The other side is playing. The board animates resolved events in order. |
| Grey miniature with Zz or a star | Resting or stunned. Inspect the piece for duration and other effects. |

## Four guided turns

1. Move the selected Knight from D3 to D4, then attack the Warden on D5. A miss can immediately open Shield Bash. The Warden normally retreats on the computer's first turn.
2. The Knight rests. The Ranger can often fire from E1. If Shield Bash stunned the Warden, their Ranger advances instead. Move your Ranger into range first.
3. Facing arrows appear for the flank. Move the Rogue from G2 to G4 to get behind the Knight on G5.
4. Reach a violet target with the Arcanist. Arcane Lance ignores armor and costs two turns of recovery.

After the opening you normally choose a champion yourself. If exactly one champion can act it is preselected. A practice team entirely disabled by recovery or stun passes after a short notice. Opening a panel or leaving the tab pauses the countdown. A root alone never triggers it.

## Controls

- Tap, click or focus a square and press Enter or Space. Arrow keys move the board cursor. Tab leaves the board for the controls.
- M, A and S select Move, Attack and Special when available. Z takes back a practice move before combat. E ends the turn. Passing with an unspent action asks for confirmation.
- The compass turns a champion mid-turn. Hover a pose or use Tab to enter the group and the arrow keys to preview a direction. A click, tap or Enter commits it. The menu can keep facing arrows and coordinates visible.
- Choose a portrait to inspect stats, statuses and the special. Press ? for help and Escape to close. The menu also holds the battle log, sound and fullscreen where supported.
- Replays support stepping, jumping between turns, changing perspective and speed. With focus off the controls, Space toggles playback and Left or Right steps an action.

## Why the final choice stays with the player

A Warden can block 40% of basic hits from the front, 20% from the side and none from behind. Automatically passing after an attack took away that decision. A separate compass dialog followed by End turn took three clicks. The four finishing poses take one click and leave every board square visible, even in a corner or when an enemy stands next to the champion.

The poses replace spent commands only when the selected champion is committed and has no useful actions left. An unused move, a special after a miss and practice undo stay available whenever legal. The normal End turn button keeps its position.

## Implementation

[The turn guide](../resources/js/court/turn.ts) chooses a useful next step from versioned legal options. [The board](../resources/js/court/Board.tsx) maps one real button to each square. Range annotations describe potential follow-ups. The actual attack and special targets always come from the server after a move. [The match hook](../resources/js/court/useMatch.ts) keeps input locked through submissions and result playback. [The animation queue](../resources/js/lib/animationQueue.ts) follows confirmed paths and reveals damage at impact. Reduced motion preserves the result text.
