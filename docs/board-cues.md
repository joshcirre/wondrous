# Reading the board

The board and command panel describe one decision at a time. A square stays in the same place through movement, targeting and handoff. Blue bases always belong to you. Red bases belong to the other player. The guest sees the board rotated 180 degrees. Coordinates stay attached to their original squares.

| What you see | What to do |
| --- | --- |
| Blue lit pieces | Choose one ready piece. Select a dim piece to check why it rests. |
| Gold border under a piece | This is the selected piece. Read its role under its portrait. |
| Two matching helmets | Each Footman moves and rests separately. Both can attack, and neither has mana or a special. |
| Blue tile with a dot | Move there. Allies along the path step aside. Enemies block the path. |
| Gold tile with a boot | A suggested opening move. You can still choose another legal tile. |
| Crossed swords on a blue tile | Moving here puts a basic attack in range. |
| Violet gem on a blue tile | Moving here puts a special in range. The fourth lesson highlights spell range. |
| Red target with a percentage | Choose the enemy to roll a basic attack. The chance includes blocking. Rear attacks always hit in new matches. |
| Violet target | Spend mana on a special. The badge previews damage. The prompt shows how many of your turns the caster will rest. |
| Green target | Aid an ally. Healing previews stop at maximum health. |
| Check on a command | That action was spent. An amber cross shows a miss. A shield shows a block. |
| Four poses under Face & finish | Choose which side to guard. The gold outline marks the current direction. Choosing any pose ends the turn. After attacking in place you can face immediately or move to a blue tile first. |
| Green End turn button | Keep your current direction and hand over play. |
| Red ribbon | The other side is playing. The board animates resolved events in order. |
| Grey miniature with Zz or a star | Resting or stunned. Inspect the piece for duration and other effects. |

## Timed duels and puzzles

In a match found through the lobby, the clock below the ribbon covers the entire turn. **Grace** marks the extra 15 seconds. The menu shows both possible Elo changes in Ranked. A lost connection keeps the board in place while the game fetches the latest turn. The clock continues.

In **Puzzles**, choose a marked tile, target or pose. The board plays out the consequences. **Try again** restores the starting position. In a personal loss review, **Watch turn** shows the recorded hit and **Match result** returns you to your original result.

## Four guided turns

1. Move the selected Knight from D3 to D4, then attack the Warden on D5. A miss can immediately open Shield Bash. The Warden normally retreats on the computer's first turn.
2. The Knight rests, including after a special. The Ranger can often fire from E1. If Shield Bash stunned the Warden, their Ranger advances instead. Move your Ranger into range first.
3. Facing arrows appear for the flank. Move the Rogue from G2 to G4 to get behind the Knight on G5.
4. Reach a violet target with the Arcanist. Arcane Lance ignores armor and costs two turns of recovery.

After the opening you normally choose a champion yourself. If exactly one champion can act it is preselected. A practice team entirely disabled by recovery or stun passes after a short notice. Opening a panel or leaving the tab pauses the countdown. A root alone never triggers it.

## Controls

- Tap, click or focus a square and press Enter or Space. Arrow keys move the board cursor. Tab leaves the board for the controls.
- M, A and S select Move, Attack and Special when available. Z takes back a practice move before combat. E ends the turn. Passing with an unspent action asks for confirmation.
- The compass turns a champion mid-turn. Hover a pose or use Tab to enter the group and the arrow keys to preview a direction. A click, tap or Enter commits it. The menu can keep facing arrows and coordinates visible.
- Choose a portrait to inspect stats, current front and side block chances, statuses and the special. Press ? for help and Escape to close. The menu also holds the battle log, sound and fullscreen where supported.
- Replays support stepping, jumping between turns, changing perspective and speed. With focus off the controls, Space toggles playback and Left or Right steps an action.

## Why the final choice stays with the player

A Warden starts with 40% block in front, 20% from the side and none from behind. Front and side hits that get through raise front block by 5 points each, up to 10 extra points. Blocking turns a champion toward the attacker and clears the bonus. That can leave a different side exposed. Automatically passing after an attack took away that decision. A separate compass dialog followed by End turn took three clicks. The four finishing poses take one click and leave every board square visible, even in a corner or when an enemy stands next to the champion.

After an attack or cast, pick a finishing pose to stay in place, or tap a blue square to move first. You can move through allies, including resting allies. You must finish on an empty square. If you miss with a special available, the special gets priority. During practice, Undo replaces Move until you commit to combat. If the four finishing poses have already replaced the commands, Undo sits beside End turn.

On a phone, the recap occupies one line when possible. The prompt and End turn share a row. Health and mana sit side by side above your commands. On shorter screens the menu holds the sound switch.

## Implementation

[The turn guide](../resources/js/court/turn.ts) chooses a useful next step from versioned legal options. [The board](../resources/js/court/Board.tsx) maps one real button to each square. Range annotations describe potential follow-ups. The actual attack and special targets always come from the server after a move. [The match hook](../resources/js/court/useMatch.ts) keeps input locked through submissions and result playback. [The animation queue](../resources/js/lib/animationQueue.ts) follows confirmed paths and reveals damage at impact. Reduced motion preserves the result text.
