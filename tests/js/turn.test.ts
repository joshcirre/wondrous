import assert from "node:assert/strict";
import { lineup } from "../../resources/js/court/formation.ts";
import { describe, it } from "node:test";
import {
    badge,
    blockOdds,
    commandOptions,
    coordinate,
    forecast,
    getTurn,
    hint,
    onScreen,
    recap,
    facing,
    viewFacing,
} from "../../resources/js/court/turn.ts";
import type {
    Character,
    Game,
    LegalAttack,
    LegalSkillTarget,
    Unit,
    UnitOptions,
} from "../../resources/js/types.ts";

const knight: Character = {
    id: "knight",
    name: "Dawn Knight",
    role: "Fighter",
    title: "",
    standard: true,
    color: "",
    description: "",
    passive: "",
    attack: 29,
    hp: 110,
    armor: 6,
    mana: 50,
    move: 3,
    range: 1,
    accuracy: 95,
    block: 28,
    skill: {
        name: "Shield Bash",
        description: "",
        target: "enemy",
        range: 1,
        cost: 20,
        cooldown: 3,
        recovery: 1,
    },
};
const warden: Character = { ...knight, id: "warden", name: "Iron Warden", block: 40 };
const ranger: Character = {
    ...knight,
    id: "ranger",
    name: "Ashen Ranger",
    range: 4,
    skill: { ...knight.skill, name: "Piercing Shot", range: 5 },
};
const cleric: Character = {
    ...knight,
    id: "cleric",
    name: "Sun Cleric",
    skill: { ...knight.skill, name: "Mending Light", target: "ally", range: 3 },
};
const catalog = { knight, warden, ranger, cleric };
const attack: LegalAttack = {
    target_id: "2-warden",
    hit_chance: 95,
    block_side: "rear",
    block_chance: 0,
    damage_on_hit: 20,
    land_chance: 95,
    lethal: false,
    block_chances: { front: 40, side: 20, rear: 0 },
};
const spell: LegalSkillTarget = {
    target_id: "2-warden",
    effect: "damage",
    amount: 22,
    damage_on_hit: 13,
    always_hits: true,
    land_chance: 100,
    lethal: false,
};

function unit(c: Character, owner_id: number, x: number, y: number): Unit {
    return {
        id: owner_id + "-" + c.id,
        owner_id,
        character_id: c.id,
        hp: c.hp,
        max_hp: c.hp,
        mana: c.mana,
        max_mana: c.mana,
        x,
        y,
        facing: "north",
        recovery: 0,
        cooldown: 0,
        statuses: {},
    };
}
function legal(): UnitOptions {
    return {
        can_activate: true,
        reason: null,
        moves: [],
        attack: [],
        skill: { usable: false, targets: [], cost: 20, reason: null },
        facing: ["north", "east", "south", "west"],
    };
}
function setup() {
    const first = unit(knight, 1, 3, 5),
        second = unit(ranger, 1, 4, 7),
        foe = unit(warden, 2, 3, 3);
    const entry = legal(),
        backup = legal();
    entry.moves = [
        {
            x: 2,
            y: 3,
            path: [
                [3, 5],
                [2, 5],
                [2, 4],
                [2, 3],
            ],
        },
        {
            x: 3,
            y: 4,
            path: [
                [3, 5],
                [3, 4],
            ],
        },
    ];
    const game: Game = {
        id: "game",
        name: "Test",
        code: "ABCDEF",
        ranked: false,
        mode: "practice",
        version: 1,
        time_control: "live",
        turn_due_at: null,
        created_at: "2026-01-01",
        lesson: { step: 1, title: "", variant: null, body: "" },
        state: {
            turn_number: 1,
            turn_player_id: 1,
            phase: "battle",
            host_id: 1,
            players: [
                { id: 1, name: "You" },
                { id: 2, name: "Rival" },
            ],
            draft_picks: {},
            offers: {},
            pool: {},
            ready: [1, 2],
            active_unit_id: null,
            moved: false,
            acted: false,
            winner_id: null,
            units: [second, first, foe],
            reward_candidates: {},
            log: [],
        },
        options: {
            version: 1,
            cues: { skill_strip: false, breakdown: false },
            units: { [first.id]: entry, [second.id]: backup },
        },
    };
    const read = (selected: string | null = null, mode: "attack" | "move" | "skill" | null = null) =>
        getTurn(game, catalog, 1, selected, mode);
    return { game, state: game.state, entry, backup, first, second, foe, read };
}

describe("the turn guide", () => {
    it("keeps both Footmen in draft and replay lineups without counting them as picks", () => {
        const { state } = setup();
        state.draft_picks = { 1: ["knight", "ranger"] };
        assert.equal(lineup(state, 1).limit, 6);
        state.rules = { rear_hits: true, ally_pass: true, footmen: true };
        assert.deepEqual(lineup(state, 1), {
            pieces: ["footman", "footman", "knight", "ranger"],
            fixed: 2,
            limit: 4,
            picks: ["knight", "ranger"],
        });
        assert.deepEqual(state.draft_picks[1], ["knight", "ranger"]);
    });
    it("switches between identical Footmen and ignores a stale special selection", () => {
        const { state, game, entry, backup, foe } = setup();
        const soldier = { ...knight, id: "footman", name: "Footman", skill: null, mana: 0 };
        const left = { ...unit(soldier, 1, 2, 3), id: "1-footman-1" };
        const right = { ...unit(soldier, 1, 4, 3), id: "1-footman-2" };
        state.units = [left, right, foe];
        game.lesson = null;
        backup.attack = [attack];
        game.options!.units = { [left.id]: entry, [right.id]: backup };
        game.options!.cues!.skill_strip = true;
        const turn = (id: string) => getTurn(game, { ...catalog, footman: soldier }, 1, id, "skill");
        assert.equal(turn(left.id).step, "move");
        assert.equal(turn(right.id).step, "attack");
        assert.equal(turn(right.id).showSkill, false);
        assert.deepEqual(commandOptions(game, turn(right.id)).map((c) => c.mode), ["move", "attack"]);
        state.active_unit_id = left.id;
        assert.equal(turn(right.id).piece?.id, left.id);
    });
    it("rotates the entire pose and the controls together for the second seat", () => {
        assert.deepEqual(
            facing.map((d) => viewFacing(d, false)),
            facing,
        );
        assert.deepEqual(
            facing.map((d) => viewFacing(d, true)),
            ["south", "west", "north", "east"],
        );
        for (const direction of facing) {
            assert.equal(viewFacing(viewFacing(direction, true), true), direction);
        }
    });
    it("shows finishing poses only for an active piece with no remaining actions", () => {
        const { state, game, entry, first, read } = setup();
        entry.moves = [];
        assert.equal(read().canFinishFacing, false);
        state.active_unit_id = first.id;
        state.moved = true;
        assert.equal(read().canFinishFacing, true);
        entry.attack = [attack];
        assert.equal(read().canFinishFacing, false);
        entry.attack = [];
        game.options!.cues!.skill_strip = true;
        entry.skill = { ...entry.skill, usable: true, targets: [spell] };
        assert.equal(read().canFinishFacing, false);
        entry.skill.usable = false;
        assert.equal(read().canFinishFacing, true);
        assert.equal(getTurn(game, catalog, 1, null, null, true).canFinishFacing, false);
        entry.facing = [];
        assert.equal(read().canFinishFacing, false);
        entry.facing = [...facing];
        game.version++;
        assert.equal(read().canFinishFacing, false);
    });
    it("opens on the Knight and suggests the shortest legal step into reach", () => {
        const { read, game, second } = setup();
        const turn = read();
        assert.equal(turn.step, "move");
        assert.equal(turn.piece?.character_id, "knight");
        assert.equal(turn.showSkill, false);
        assert.equal(coordinate(turn.suggested!), "D4");
        assert.deepEqual(hint(game, turn, catalog, turn.suggested!), [
            "Move to D4",
            "Then attack Iron Warden.",
        ]);
        assert.equal(read(second.id).piece, second);
    });
    it("uses the committed piece even when another is selected and advances to attack", () => {
        const { state, read, first, second, entry, game } = setup();
        state.active_unit_id = first.id;
        state.moved = true;
        entry.moves = [];
        entry.attack = [attack];
        const turn = read(second.id, "move");
        assert.equal(turn.piece, first);
        assert.equal(turn.step, "attack");
        assert.deepEqual(hint(game, turn, catalog, null), ["Attack Iron Warden", "20 damage · 95% hit"]);
    });
    it("can attack first and still reposition after a hit, without offering another cast", () => {
        const { game, state, entry, read } = setup();
        game.options!.cues!.skill_strip = true;
        entry.attack = [attack];
        assert.equal(read().step, "attack");
        assert.equal(read(null, "move").step, "move");
        state.acted = true;
        state.active_unit_id = "1-knight";
        state.last_action = {
            type: "attack",
            unit_id: "1-knight",
            owner_id: 1,
            target_id: "2-warden",
            target_owner_id: 2,
            outcome: "hit",
            damage: 20,
            side: "rear",
            roll: { accuracy: 95, hit_roll: 30, block_chance: 0, block_roll: 95 },
        };
        entry.attack = [];
        assert.equal(read().step, "move");
        assert.equal(read().showSkill, true);
        assert.equal(read().canFinishFacing, true);
        assert.equal(hint(game, read(), catalog, null)[1], "Move to a blue tile or face & finish.");
        assert.equal(read(null, "move").step, "move");
        assert.equal(read(null, "move").threats.size, 0);
        assert.equal(read().canCast, false);
    });
    it("shows the current block chances in inspection and one combined hit chance while aiming", () => {
        const defender = unit(warden, 2, 3, 3);
        assert.deepEqual(blockOdds(defender, warden), { front: 40, side: 20 });
        defender.block_bonus = 5;
        assert.deepEqual(blockOdds(defender, warden), { front: 45, side: 22 });
        const shot = { ...attack, block_side: "side" as const, block_chance: 22, land_chance: 74 };
        assert.equal(forecast(shot, defender, knight), "20 damage · 74% hit");
        assert.equal(badge(shot, defender), "74%");
    });
    it("offers a ready paid follow-up only on a genuine miss", () => {
        const { state, game, read, entry, first } = setup();
        state.acted = true;
        state.active_unit_id = first.id;
        state.last_action = {
            type: "attack",
            unit_id: first.id,
            owner_id: 1,
            target_id: "2-warden",
            target_owner_id: 2,
            outcome: "miss",
            side: "front",
            damage: 0,
            roll: { accuracy: 95, hit_roll: 99, block_chance: 40, block_roll: null },
        };
        entry.skill = { ...entry.skill, usable: true, targets: [spell] };
        game.options!.cues!.skill_strip = true;
        entry.moves = [];
        state.moved = true;
        assert.equal(read().step, "skill");
        assert.equal(read().canFinishFacing, false);
        assert.deepEqual(hint(game, read(), catalog, null), [
            "Miss! Try Shield Bash",
            "13 damage · Stuns · Rest 1 turn",
        ]);
        state.last_action.outcome = "block";
        assert.equal(read().step, "end");
        assert.equal(read().canFinishFacing, true);
        assert.equal(hint(game, read(), catalog, null)[0], "Blocked!");
        state.last_action.side = "side";
        state.last_action.target_facing = "south";
        assert.equal(hint(game, read(), catalog, null)[1], "They turned to face you.");
        assert.equal(commandOptions(game, read())[1].result, "Blocked");
        assert.equal(commandOptions(game, read())[2].result, "Skipped");
        state.last_action.outcome = "miss";
        entry.skill.usable = false;
        first.mana = 2;
        assert.equal(read().step, "end");
        assert.match(hint(game, read(), catalog, null)[1], /mana/);
        first.cooldown = 2;
        assert.match(hint(game, read(), catalog, null)[1], /cooling down/);
    });
    it("keeps the actual special outcome and a short handoff recap", () => {
        const { game, state, first, read, foe } = setup();
        state.active_unit_id = first.id;
        state.acted = state.moved = true;
        state.last_action = {
            type: "skill",
            unit_id: first.id,
            owner_id: first.owner_id,
            follow_up: true,
            skill: "Shield Bash",
            target_ids: [foe.id],
            amounts: { [foe.id]: 13 },
            statuses: { [foe.id]: { stun: 1 } },
        };
        assert.deepEqual(
            commandOptions(game, read()).map((o) => o.result),
            ["Used", "Missed", "Used"],
        );
        assert.deepEqual(hint(game, read(), catalog, null), [
            "Shield Bash!",
            "13 damage · Stunned for one turn.",
        ]);
        state.previous_turn = {
            unit_id: first.id,
            owner_id: first.owner_id,
            action: state.last_action,
            moved: true,
        };
        assert.equal(recap(game, catalog, 1), undefined);
        assert.equal(recap(game, catalog, 2), "Shield Bash hit your Warden for 13.");
    });
    it("previews spells at the edge of range without granting an action", () => {
        const { game, second, foe, read, backup } = setup();
        game.lesson = null;
        game.options!.cues!.skill_strip = true;
        foe.x = 1;
        foe.y = 3;
        backup.moves = [
            {
                x: 3,
                y: 6,
                path: [
                    [4, 7],
                    [3, 7],
                    [3, 6],
                ],
            },
        ];
        const turn = read(second.id);
        assert.equal(turn.spells.get("D2"), foe);
        assert.equal(turn.canCast, false);
        assert.equal(turn.targets.length, 0);
        assert.equal(hint(game, turn, catalog, backup.moves[0])[1], "Then cast on Iron Warden.");
        second.cooldown = 1;
        assert.equal(read(second.id).spells.size, 0);
    });
    it("aims heals at injured allies and displays only the health they can gain", () => {
        const { game, first, read } = setup();
        game.lesson = null;
        game.options!.cues!.skill_strip = true;
        const healer = unit(cleric, 1, 4, 5);
        game.state.units.push(healer);
        const restore = { ...spell, target_id: first.id, effect: "heal", amount: 38 };
        const options = legal();
        options.skill = { ...options.skill, usable: true, targets: [restore] };
        options.moves = [
            {
                x: 4,
                y: 6,
                path: [
                    [4, 5],
                    [4, 6],
                ],
            },
        ];
        game.options!.units[healer.id] = options;
        assert.equal(read(healer.id).step, "move");
        first.hp -= 7;
        assert.equal(read(healer.id).step, "skill");
        assert.equal(badge(restore, first), "+7");
        assert.equal(forecast(restore, first, cleric), "+7 HP");
    });
    it("requires a choice after the lessons and drops a stale selection", () => {
        const { game, read, first, second, entry } = setup();
        game.lesson = null;
        assert.equal(read().step, "choose");
        entry.can_activate = false;
        first.recovery = 1;
        assert.equal(read(first.id).piece, second);
    });
    it("passes only a fully disabled solo team with matching server options", () => {
        const { game, state, read, first, second, entry, backup } = setup();
        entry.can_activate = backup.can_activate = false;
        first.recovery = 1;
        second.statuses.stun = 1;
        assert.equal(read().forcedPass, true);
        assert.equal(read().step, "end");
        assert.equal(getTurn(game, catalog, 1, null, null, true).forcedPass, false);
        game.mode = "multiplayer";
        assert.equal(read().forcedPass, false);
        game.mode = "practice";
        game.version++;
        assert.equal(read().forcedPass, false);
        game.options!.version = game.version;
        second.statuses = { root: 1 };
        assert.equal(read().forcedPass, false);
        state.turn_player_id = 2;
        assert.equal(read().step, "wait");
        assert.equal(read().piece, undefined);
        assert.deepEqual(read().targets, []);
    });
    it("takes the guest's perspective without changing board coordinates", () => {
        const { game } = setup();
        game.state.phase = "deployment";
        game.state.ready = [];
        game.options = null;
        const turn = getTurn(game, catalog, 2, null, null);
        assert.equal(turn.step, "deploy");
        assert.equal(turn.ready.length, 1);
        assert.equal(coordinate({ x: onScreen(0, true), y: onScreen(7, true) }), "H8");
    });
});
