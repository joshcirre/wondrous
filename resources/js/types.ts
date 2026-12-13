export type Character = {
    id: string;
    name: string;
    title: string;
    role: string;
    standard: boolean;
    color: string;
    description: string;
    hp: number;
    mana: number;
    attack: number;
    armor: number;
    move: number;
    range: number;
    accuracy: number;
    block: number;
    skill: {
        name: string;
        description: string;
        cost: number;
        cooldown: number;
        recovery: number;
        range: number;
        target: string;
    } | null;
    passive: string;
};
export type Catalog = Record<string, Character>;
export type User = {
    username: string;
    email: string;
    avatar_character_id: string;
    id: number;
    name: string;
    rating: number;
    ranked_games: number;
    ranked_wins: number;
    currency: number;
    wins: number;
    losses: number;
};
export type Unit = {
    id: string;
    character_id: string;
    owner_id: number;
    x: number;
    y: number;
    hp: number;
    max_hp: number;
    mana: number;
    max_mana: number;
    facing: Facing;
    block_bonus?: number;
    recovery: number;
    cooldown: number;
    statuses: Record<string, number>;
};
export type Tile = [number, number];
export type Facing = "north" | "east" | "south" | "west";
export type AttackSide = "front" | "side" | "rear";
export type AttackOutcome = "hit" | "miss" | "block";
export type AttackRoll = {
    accuracy: number;
    hit_roll: number | null;
    block_chance: number;
    block_roll: number | null;
};
export type MoveEvent = {
    type: "move";
    unit_id: string;
    owner_id: number;
    from: Tile;
    to: Tile;
    path: Tile[];
    /** Final guard, including an undo. Absent on older replay frames. */
    facing?: Facing;
};
export type FaceEvent = {
    type: "face";
    unit_id: string;
    owner_id: number;
    from: Facing;
    to: Facing;
};
export type AttackEvent = {
    type: "attack";
    unit_id: string;
    owner_id: number;
    target_id: string;
    target_owner_id: number;
    side: AttackSide;
    roll: AttackRoll;
    outcome: AttackOutcome;
    /** The recorded direction at impact. Older games did not turn on block. */
    target_facing?: Facing;
    damage: number;
};
export type SkillEvent = {
    type: "skill";
    unit_id: string;
    owner_id: number;
    skill: string;
    target_ids: string[];
    amounts: Record<string, number>;
    statuses: Record<string, Record<string, number>>;
};
export type StatusTickEvent = {
    type: "status_tick";
    unit_id: string;
    owner_id: number;
    status: string;
    amount?: number;
};
export type DeathEvent = {
    type: "death";
    unit_id: string;
    owner_id: number;
    by: number;
};
export type TurnStartEvent = {
    type: "turn_start";
    player_id: number;
    turn_number: number;
};
export type GameOverEvent = {
    type: "game_over";
    winner_id: number | null;
};
export type GameEvent =
    | MoveEvent
    | FaceEvent
    | AttackEvent
    | SkillEvent
    | StatusTickEvent
    | DeathEvent
    | TurnStartEvent
    | GameOverEvent;
export type GameEventFrame = GameEvent & { version: number; index: number };
export type State = {
    guard?: { step: number; cap: number };
    rules?: { rear_hits: boolean; ally_pass: boolean; footmen?: boolean };
    matchmaking?: { pool: "ranked" | "casual" | "rematch"; grace: number; draft: number; deployment: number; battle: number };
    ratings?: Record<string, number>;
    phase: "lobby" | "draft" | "deployment" | "battle" | "finished";
    players: { id: number; name: string }[];
    host_id: number;
    turn_player_id: number | null;
    turn_number: number;
    draft_picks: Record<string, string[]>;
    offers: Record<string, string[]>;
    pool: Record<string, string[]>;
    units: Unit[];
    ready: number[];
    active_unit_id: string | null;
    last_action?: AttackEvent | (SkillEvent & { follow_up?: boolean });
    previous_turn?: {
        owner_id: number;
        unit_id: string | null;
        moved: boolean;
        action: AttackEvent | SkillEvent | null;
    };
    move_origin?: { path: Tile[]; facing: Facing; active: string | null };
    moved: boolean;
    acted: boolean;
    winner_id: number | null;
    finish_reason?: string;
    expired_player_ids?: number[];
    deciding?: {
        rule: string;
        text: string;
        turn?: number | null;
        names?: string[];
        lesson?: { rule: string; text: string } | null;
    };
    log: { turn: number; text: string }[];
    events?: GameEvent[];
    reward_candidates: Record<string, string[]>;
    rewards?: Record<string, { currency: number; rating_delta: number; rating?: number; ranked_games?: number }>;
    scenario?: string;
    lesson_step?: number | null;
    lesson_variant?: string | null;
};
export type Lesson = {
    step: number;
    variant: string | null;
    title: string;
    body: string;
};
export type LegalMove = {
    x: number;
    y: number;
    path: [number, number][];
};
export type LegalAttack = {
    target_id: string;
    hit_chance: number;
    block_side: "front" | "side" | "rear";
    block_chance: number;
    damage_on_hit: number;
    land_chance: number;
    lethal: boolean;
    block_chances: { front: number; side: number; rear: number };
};
export type LegalSkillTarget = {
    target_id: string;
    effect: string;
    amount: number;
    always_hits: true;
    land_chance: number;
    lethal: boolean;
    damage_on_hit?: number;
};
export type LegalSkill = {
    usable: boolean;
    reason: string | null;
    cost: number;
    targets: LegalSkillTarget[];
};
export type UnitOptions = {
    can_activate: boolean;
    reason: string | null;
    reason_code?: string | null;
    spent?: boolean;
    spent_reason?: string | null;
    moves: LegalMove[];
    attack: LegalAttack[];
    skill: LegalSkill;
    facing: Facing[];
};
export type LegalOptions = {
    version: number;
    units: Record<string, UnitOptions>;
    cues?: { breakdown: boolean; skill_strip: boolean };
};
export type Game = {
    id: string;
    code: string;
    name: string;
    ranked: boolean;
    stakes?: { win: number; loss: number };
    mode: "multiplayer" | "practice";
    time_control: "live" | "correspondence";
    reduced_board?: boolean;
    turn_due_at: string | null;
    server_time?: string;
    version: number;
    state: State;
    options: LegalOptions | null;
    lesson?: Lesson | null;
    created_at: string;
    reward_claimed?: boolean;
};
export type StatusFact = {
    id?: string;
    name: string;
    amount?: number | null;
    label: string;
};
export type StatusCatalog = Record<string, StatusFact>;
export type ProgressionUnlocks = {
    formation: boolean;
    draft: boolean;
    specialists: boolean;
    loadouts: boolean;
    ranked: boolean;
    crowns: boolean;
    correspondence: boolean;
    rankings: boolean;
};
export type Progression = {
    matches_finished: number;
    has_won: boolean;
    unlocks: ProgressionUnlocks;
    hints: {
        ranked: string;
        correspondence: string;
        loadouts: string;
        rankings: string;
        crowns: string;
    };
};
export type Shared = {
    auth: { user: User | null };
    placements: number;
    liveClock: { acceptance: number; draft: number; battle: number; deployment: number; grace: number };
    flash?: { message?: string };
    catalog: Catalog;
    status_catalog?: StatusCatalog;
    progression?: Progression;
    [key: string]: unknown;
};
