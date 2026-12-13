import type {
    Catalog,
    Character,
    Facing,
    Game,
    LegalAttack,
    LegalMove,
    LegalSkillTarget,
    SkillEvent,
    Unit,
} from "../types";

export type Intent = "move" | "attack" | "skill";
export type Step = Intent | "choose" | "end" | "wait" | "deploy" | "finished";
export type Square = { x: number; y: number };
export type Target = LegalAttack | LegalSkillTarget;

export const coordinate = ({ x, y }: Square) => "ABCDEFGH"[x] + (8 - y);
export const distance = (a: Square, b: Square) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const facing = ["north", "east", "south", "west"] as const;
// A guest sees the board rotated 180°. The same transform maps a choice back.
export const viewFacing = (direction: Facing, flipped: boolean): Facing =>
    flipped ? facing[(facing.indexOf(direction) + 2) % 4] : direction;
export const onScreen = (n: number, flipped: boolean) => (flipped ? 7 - n : n);
export const isHere = (a: Square, b?: Square | null) => a.x === b?.x && a.y === b?.y;

// Guide the opening with a suggestion, never an irreversible command. The player
// may switch pieces until they move, change facing, attack or cast.
function openingPiece(game: Game, viewer: number) {
    const { state, options } = game;
    const lesson = game.lesson?.step;
    if (state.phase === "deployment") return;
    const ready = state.units.filter((u) => options?.units[u.id]?.can_activate);
    if (!lesson || state.turn_player_id !== viewer) return ready.length === 1 ? ready[0] : undefined;
    const wanted = ["knight", "ranger", "rogue", "arcanist"][lesson - 1];
    return (
        ready.find((u) => u.character_id === wanted) ??
        ready.find((u) => options?.units[u.id].attack.length) ??
        ready[0]
    );
}

export function healingHelps(c: Character, u: Unit) {
    if (c.id !== "cleric" && c.id !== "druid") return true;
    return (
        u.hp < u.max_hp ||
        (c.id === "druid" && !!(u.statuses.burn || u.statuses.stun || u.statuses.root))
    );
}

// The Rogue can strike only an orthogonally adjacent piece.
function isBehind(tile: Square, foe: Unit) {
    const dx = tile.x - foe.x,
        dy = tile.y - foe.y;
    return distance(tile, foe) === 1 && { north: dy, south: -dy, east: -dx, west: dx }[foe.facing] === 1;
}

export function reachableFrom(move: Square, champion: Character, enemies: Unit[], special: boolean) {
    return enemies.filter((u) => distance(move, u) <= (special ? (champion.skill?.range ?? 0) : champion.range));
}

export function getTurn(
    game: Game,
    catalog: Catalog,
    viewer: number,
    selected: string | null,
    intent: Intent | null,
    watching = false,
) {
    const { state, options } = game;
    const units = state.units.filter((u) => u.hp > 0);
    const allies = units.filter((u) => u.owner_id === viewer);
    const enemies = units.filter((u) => u.owner_id !== viewer);
    const deploying = state.phase === "deployment";
    const myTurn = deploying ? !state.ready.includes(viewer) : state.turn_player_id === viewer;
    const finished = state.phase === "finished";
    const active = !deploying && state.turn_player_id === viewer ? state.active_unit_id : null;
    const picked = allies.find(
        (u) =>
            u.id === (active || selected) &&
            (deploying || active === u.id || options?.units[u.id]?.can_activate),
    );
    const piece = myTurn && !watching && !finished ? picked || openingPiece(game, viewer) : undefined;
    const champion = piece && catalog[piece.character_id];
    const legal = piece && options?.units[piece.id];
    const moves = state.moved ? [] : legal?.moves ?? [];
    const attacks = state.acted ? [] : legal?.attack ?? [];
    const missed = state.last_action?.type === "attack" && state.last_action.outcome === "miss";
    const showSkill = !!champion?.skill && !!legal && !!(options?.cues?.skill_strip ?? true);
    const skills =
        showSkill && (!state.acted || missed) && legal?.skill.usable && champion
            ? legal.skill.targets.filter((t) => {
                  const unit = units.find((u) => u.id === t.target_id);
                  return unit && healingHelps(champion, unit);
              })
            : [];
    const ready =
        deploying && myTurn ? allies : allies.filter((u) => options?.units[u.id]?.can_activate);
    const canMove = moves.length > 0;
    const canAttack = attacks.length > 0;
    const canCast = skills.length > 0;
    // A rooted champion can still attack or change facing. Only a whole team
    // disabled by stun or recovery has no choice at all.
    const forcedPass =
        game.mode === "practice" &&
        state.phase === "battle" &&
        myTurn &&
        !watching &&
        options?.version === game.version &&
        !active &&
        !state.acted &&
        !state.moved &&
        !ready.length &&
        allies.length > 0 &&
        allies.every((u) => u.recovery > 0 || u.statuses.stun > 0);
    const wantsSpecial = game.lesson?.step === 4 && champion?.skill?.target === "enemy";
    const charged = !!(
        showSkill &&
        champion?.skill &&
        piece &&
        !piece.cooldown &&
        piece.mana >= champion.skill.cost
    );
    const specialMove = !!(wantsSpecial && !canCast && charged);
    const healer = champion?.id === "cleric" || champion?.id === "druid";
    let step: Step;
    if (finished) step = "finished";
    else if (!myTurn || watching) step = "wait";
    else if (deploying) step = "deploy";
    else if (!piece) step = ready.length ? "choose" : "end";
    else if (intent === "skill" && canCast) step = "skill";
    else if (intent === "attack" && canAttack) step = "attack";
    else if (intent === "move" && canMove) step = "move";
    else if (missed && canCast) step = "skill";
    else if (state.acted) step = canMove ? "move" : "end";
    else if (wantsSpecial && canCast) step = "skill";
    else if (canAttack) step = "attack";
    else if (healer && canCast) step = "skill";
    else if (canMove) step = "move";
    else if (canCast) step = "skill";
    else step = "end";

    const canFinishFacing =
        (step === "end" || (step === "move" && state.acted)) &&
        !!active &&
        (state.acted || state.moved) &&
        !canAttack &&
        !canCast &&
        options?.version === game.version &&
        legal?.facing.length === facing.length;

    // Distances are used only to explain what a legal move would threaten.
    // Never send a target until it appears in the server's next legal options.
    const threats = new Map<string, Unit[]>();
    const spells = new Map<string, Unit>();
    let suggested: LegalMove | undefined;
    if (step === "move" && champion && piece && !state.acted) {
        // Only mark a special when it opens up a target the basic attack
        // cannot reach. Self-casts and wards would light up every square.
        const spellCandidates =
            !charged || specialMove
                ? []
                : healer
                  ? allies.filter((u) => u !== piece && healingHelps(champion, u))
                  : champion.skill?.target === "enemy"
                    ? enemies
                    : [];
        for (const move of moves) {
            const inRange = reachableFrom(move, champion, enemies, specialMove);
            if (inRange.length) threats.set(coordinate(move), inRange);
            else {
                const spell = spellCandidates.find((u) => distance(move, u) <= (champion.skill?.range ?? 0));
                if (spell) spells.set(coordinate(move), spell);
            }
        }
        if (game.lesson) {
            suggested = moves
                .filter((m) => threats.has(coordinate(m)))
                .sort(
                    (a, b) =>
                        a.path.length - b.path.length ||
                        Math.abs(a.x - piece!.x) - Math.abs(b.x - piece!.x),
                )[0];
        }
    }
    const targets: Target[] = step === "skill" ? skills : step === "attack" ? attacks : [];
    return {
        step,
        piece,
        champion,
        legal,
        moves,
        attacks,
        skills,
        targets,
        canCast,
        canMove,
        canAttack,
        ready,
        myTurn,
        enemies,
        allies,
        units,
        missed,
        threats,
        spells,
        suggested,
        showSkill,
        specialMove,
        active,
        forcedPass,
        canFinishFacing,
    };
}

export type Turn = ReturnType<typeof getTurn>;

// Keep the handoff to one line of useful information. Longer rolls and
// earlier actions stay available in the battle log.
export function recap(game: Game, catalog: Catalog, viewer: number) {
    const previous = game.state.previous_turn;
    if (!previous || previous.owner_id === viewer) return;
    if (!previous.unit_id) return "Your opponent passed.";
    const find = (id: string) => game.state.units.find((u) => u.id === id);
    const actor = find(previous.unit_id);
    if (!actor) return;
    const shortName = (unit: Unit) => catalog[unit.character_id].name.split(" ").at(-1);
    const name = "Their " + shortName(actor);
    const event = previous.action;
    if (!event)
        return name + (previous.moved ? " moved to " + coordinate(actor) + "." : " changed facing.");
    if (event.type === "skill") {
        const target = find(event.target_ids[0]);
        const amount = target && event.amounts[target.id];
        if (target && amount && target.owner_id === viewer)
            return event.skill + " hit your " + shortName(target) + " for " + amount + ".";
        return name + " used " + event.skill + ".";
    }
    const target = find(event.target_id);
    if (!target) return;
    if (event.outcome === "miss") return name + " missed your " + shortName(target) + ".";
    if (event.outcome === "block")
        return "Your " + shortName(target) +
            (event.side === "side" && event.target_facing ? " turned to block their " : " blocked their ") +
            shortName(actor) + ".";
    return name + " hit your " + shortName(target) + " for " + event.damage + ".";
}

export function badge(target: Target, unit: Unit) {
    if ("block_side" in target) return target.land_chance + "%";
    if (target.effect === "damage") return "−" + target.damage_on_hit;
    if (target.effect === "ward") return "+" + target.amount;
    const heal = Math.min(target.amount, unit.max_hp - unit.hp);
    return heal ? "+" + heal : "";
}

export function blockOdds(unit: Unit, champion: Character) {
    const front = Math.min(100, champion.block + (unit.block_bonus ?? 0));
    return { front, side: Math.floor(front / 2) };
}

export function restLabel(champion: Character) {
    const turns = champion.skill?.recovery ?? 1;
    return turns === 1 ? "Rest 1 turn" : "Rest " + turns + " turns";
}

export function forecast(target: Target, unit: Unit, champion: Character) {
    if ("effect" in target) {
        if (target.effect === "ward") return "+" + target.amount + " armor";
        if (champion.id === "herald") return "Team gains 12 HP and 12 mana";
        if (target.effect === "heal") {
            const amount = Math.min(target.amount, unit.max_hp - unit.hp);
            return amount ? "+" + amount + " HP" : "Cleanse";
        }
        const effects: Record<string, string> = {
            knight: "Stuns",
            pyromancer: "Burns",
            pikeman: "Roots",
            frostweaver: "Roots",
            revenant: "Drains HP",
        };
        return (
            target.damage_on_hit +
            " damage · " +
            (target.lethal ? "Finisher" : (effects[champion.id] ?? "Always hits"))
        );
    }
    return (
        (target.block_side === "rear" && target.land_chance === 100 ? "Rear · " : "") +
        target.damage_on_hit +
        (target.lethal ? " to defeat" : " damage") +
        " · " +
        target.land_chance +
        "% hit"
    );
}

type CommandOption = {
    mode: Intent;
    label: string;
    detail: string;
    available: boolean;
    result?: "Used" | "Missed" | "Blocked" | "Skipped";
};

export function commandOptions(game: Game, turn: Turn): CommandOption[] {
    const { champion, piece, missed } = turn;
    if (!champion || !piece) return [];
    const { acted, moved, last_action: action } = game.state;
    const cast = action?.type === "skill" ? action : undefined;
    let strike: CommandOption["result"];
    if (missed || cast?.follow_up) strike = "Missed";
    else if (cast) strike = "Skipped";
    else if (action?.type === "attack" && action.outcome === "block") strike = "Blocked";
    else if (acted) strike = "Used";
    const options: CommandOption[] = [
        {
            mode: "move",
            label: "Move",
            detail: piece.statuses.root ? "Rooted" : champion.move + " tiles",
            available: turn.canMove,
            result: moved ? "Used" : undefined,
        },
        {
            mode: "attack",
            label: "Attack",
            detail: "Range " + champion.range,
            available: turn.canAttack,
            result: strike,
        },
    ];
    if (champion.skill && (turn.showSkill || cast)) {
        let detail = "No target";
        if (turn.canCast) detail = champion.skill.cost + " mana";
        else if (piece.cooldown) detail = piece.cooldown + (piece.cooldown === 1 ? " turn" : " turns");
        else if (piece.mana < champion.skill.cost) detail = "Low mana";
        options.push({
            mode: "skill",
            label: "Special",
            detail,
            available: turn.canCast,
            result: cast ? "Used" : acted && !missed ? "Skipped" : undefined,
        });
    }
    return options;
}

function castResult(event: SkillEvent, caster: Unit) {
    const target = event.target_ids[0];
    const amount = event.amounts[target] ?? 0;
    const effects = event.statuses[target];
    if (caster.character_id === "herald") return "Allies recovered HP and mana.";
    if (caster.character_id === "cleric") return "Restored " + amount + " HP.";
    if (caster.character_id === "druid")
        return amount ? "Cleansed and restored " + amount + " HP." : "Harmful effects cleared.";
    if (effects?.ward) return "Ally gains armor for two turns.";
    if (effects?.stun) return amount + " damage · Stunned for one turn.";
    if (effects?.burn) return amount + " damage · Burning for two turns.";
    if (effects?.root) return amount + " damage · Rooted for two turns.";
    if (caster.character_id === "revenant")
        return amount + " damage · Drained " + (event.amounts[caster.id] ?? 0) + " HP.";
    return amount + " damage · Rest for " + (caster.recovery > 2 ? "two turns." : "one turn.");
}

export function hint(game: Game, turn: Turn, catalog: Catalog, aim: Square | null) {
    const { step, piece, champion, targets, threats, suggested, missed, specialMove } = turn;
    const state = game.state;
    if (step === "choose") {
        const unit = aim && turn.units.find((u) => isHere(u, aim));
        if (unit) {
            const stats = catalog[unit.character_id];
            const status = unit.statuses.stun ? "Stunned" : unit.recovery ? "Resting" : stats.role;
            return [stats.name, status + " · " + unit.hp + " HP · Range " + stats.range];
        }
        return ["Choose a piece", "Pick a blue piece that’s ready."];
    }
    if (step === "wait") return ["Opponent’s turn", "Watch their move or inspect a piece."];
    if (step === "deploy")
        return piece
            ? ["Place your " + champion?.name.split(" ").at(-1), "Pick a home tile to move or swap."]
            : ["Set your formation", state.rules?.footmen ? "Your Footmen start up front. Tap to rearrange." : "Pick a piece to rearrange your back rows."];
    if (step === "end") {
        if (turn.forcedPass) return ["No one can act", "Passing to the computer…"];
        const action = state.last_action;
        if (missed)
            return [
                "Missed",
                piece?.cooldown
                    ? "Your special is cooling down."
                    : piece && champion?.skill && piece.mana < champion.skill.cost
                      ? "Not enough mana for your special."
                      : "No special targets in reach.",
            ];
        if (action?.type === "attack" && action.outcome === "block")
            return [
                "Blocked!",
                action.side === "side" && action.target_facing
                    ? "They turned to face you."
                    : "Strike from behind to avoid blocks.",
            ];
        if (action?.type === "attack" && action.side !== "rear") {
            const defender = turn.enemies.find((u) => u.id === action.target_id);
            if (defender?.block_bonus) {
                const guard = blockOdds(defender, catalog[defender.character_id]);
                return [action.damage + " damage!", "Their front block is now " + guard.front + "%."];
            }
        }
        if (action?.type === "attack" && game.lesson?.step === 1)
            return [action.damage + " damage!", "Face the threat to block it."];
        if (action?.type === "attack")
            return [
                action.damage + " damage!",
                action.side === "rear"
                    ? state.rules?.rear_hits ? "Rear attacks always hit." : "A rear attack can’t be blocked."
                    : "This piece rests next turn.",
            ];
        if (action?.type === "skill" && piece) return [action.skill + "!", castResult(action, piece)];
        if (!piece) return ["No one is ready", "End your turn to recover."];
        return [
            "No target in range",
            state.move_origin
                ? "Undo your move or end your turn."
                : "End your turn to hold this square.",
        ];
    }
    if (!piece || !champion) return ["Battle complete", ""];
    if (step === "move") {
        if (aim && turn.moves.some((m) => isHere(m, aim))) {
            const enemy = threats.get(coordinate(aim))?.[0];
            const spell = turn.spells.get(coordinate(aim));
            if (spell)
                return [
                    "Move to " + coordinate(aim),
                    "Then cast on " + catalog[spell.character_id].name + ".",
                ];
            return [
                "Move to " + coordinate(aim),
                enemy
                    ? (specialMove ? "Cast on " : "Then attack ") +
                      catalog[enemy.character_id].name +
                      "."
                    : state.acted
                      ? "Reposition before ending your turn."
                      : "No basic attack from here.",
            ];
        }
        if (state.acted) {
            const action = state.last_action;
            const result = action?.type === "skill" ? action.skill
                : action?.outcome === "hit" ? action.damage + " damage!"
                  : action?.outcome === "block" ? "Blocked!" : "Missed";
            return [result, "Move to a blue tile or face & finish."];
        }
        if (game.lesson?.step === 3 && piece.character_id === "rogue" && suggested) {
            const rear = threats.get(coordinate(suggested))?.some((u) => isBehind(suggested!, u));
            if (rear) return ["Sneak behind them", "Pick the boot for a rear strike."];
        }
        if (specialMove && suggested) return ["Get in spell range", "Pick the boot to set up a spell."];
        return [
            "Move your " + champion.name.split(" ").at(-1),
            suggested
                ? "Pick the boot to get in range."
                : threats.size
                  ? "Tiles with swords set up an attack."
                  : turn.spells.size
                    ? "Violet gems put a special in range."
                    : "Choose a blue tile to move.",
        ];
    }
    const target =
        targets.find((t) => turn.units.some((u) => u.id === t.target_id && aim && isHere(u, aim))) ??
        (targets.length === 1 ? targets[0] : undefined);
    const unit = target && turn.units.find((u) => u.id === target.target_id);
    if (step === "skill" && champion.skill) {
        const ally = champion.skill.target === "ally";
        const text = missed ? "Miss! Try " + champion.skill.name : champion.skill.name;
        const effect =
            target && unit
                ? forecast(target, unit, champion)
                : ally
                  ? "Choose a green ally"
                  : "Pick a violet target";
        return [text, effect + " · " + restLabel(champion)];
    }
    if (unit && target)
        return ["Attack " + catalog[unit.character_id].name, forecast(target, unit, champion)];
    return ["Choose an enemy", "Strike a target marked in red."];
}
