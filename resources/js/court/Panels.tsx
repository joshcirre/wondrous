import { Link } from "@inertiajs/react";
import { useState, type ReactNode } from "react";
import {
    XMarkIcon,
    ArrowsPointingOutIcon,
    ArrowPathIcon,
    ArrowLeftIcon,
    FlagIcon,
    BookOpenIcon,
    ClockIcon,
} from "@heroicons/react/20/solid";
import { useQueue } from "./Queue";
import Dialog from "../components/Dialog";
import { statusBadgeRow } from "../lib/statusCues";
import type { Catalog, Character, Game, State, StatusCatalog, Unit } from "../types";
import { blockOdds, coordinate, restLabel, viewFacing } from "./turn";
import FacingChoices from "./FacingChoices";
import { Emblem, Figurine } from "./Art";
import { Resources, roles } from "./Orders";
import type { Command } from "./useMatch";

export type Modal =
    "help" | "menu" | "history" | "restart" | "resign" | "pass" | "face" | { inspect: string } | null;
export type Preferences = { sound: boolean; facing: boolean; coordinates: boolean };

export function Overlay({
    label,
    close,
    children,
}: {
    label: string;
    close: () => void;
    children: ReactNode;
}) {
    return (
        <Dialog key={label} className="court-modal" label={label} onClose={close}>
            <button type="button" className="close-panel" onClick={close} aria-label="Close">
                <XMarkIcon />
            </button>
            <h2>{label}</h2>
            {children}
        </Dialog>
    );
}

export function Help({ guard, rules }: Pick<State, "guard" | "rules">) {
    return (
        <>
            <p className="goal">
                Defeat all six red pieces. You control one blue piece each turn.
            </p>
            <ol className="lesson-list">
                <li>
                    <Emblem name="move" />
                    <span>
                        <strong>Move</strong> Pick a blue piece, then a marked square. Swords mark moves
                        that put you in range.{rules?.ally_pass && " Allies step aside as you pass."}
                    </span>
                </li>
                <li>
                    <Emblem name="attack" />
                    <span>
                        <strong>Attack</strong> Pick a red target. Its percentage shows your chance to
                        land the hit.{" "}
                        {rules?.rear_hits
                            ? "Attacks from behind always hit."
                            : "Attacks from behind bypass blocks."}
                    </span>
                </li>
                <li>
                    <Emblem name="skill" />
                    <span>
                        <strong>Special</strong> Champions can spend mana instead of attacking, or after a miss.
                        Specials always land. A block stops your attack.
                    </span>
                </li>
                <li>
                    <Emblem name="end" />
                    <span>
                        <strong>Face &amp; finish</strong> Pick a pose to guard that side and end your
                        turn. End turn keeps your current direction.
                    </span>
                </li>
            </ol>
            <details>
                <summary>More tactics and controls</summary>
                <p>
                    Violet gems show moves that bring a special into range. After attacking in place,
                    move to a blue square or choose a pose to finish. Attacking or casting costs one
                    turn of rest, or two for Arcane Lance. Champions regain 5 mana each turn.
                </p>
                {rules?.footmen && (
                    <p>
                        Your two Footmen can move and attack. They have no special. Put one on each
                        side of an enemy. If they block one Footman, their back faces the other.
                    </p>
                )}
                {guard && (
                    <p>
                        A block turns you toward the attacker. Each front or side hit that gets through
                        adds {guard.step} points to front block, up to +{guard.cap} until you block.
                        Side block is half. Rear strikes and specials bypass guard.
                    </p>
                )}
                <p>
                    Arrow keys explore the board. Enter selects. M moves, A attacks and S readies a
                    special. Z undoes a practice move. E ends your turn. Escape closes a panel.
                </p>
            </details>
        </>
    );
}

export function AbilityNote({ character: c, cooldown = 0 }: { character: Character; cooldown?: number }) {
    if (!c.skill) {
        return (
            <div className="skill-note">
                <Emblem name="attack" />
                <div>
                    <h3>Basic attack</h3>
                    <p>{c.passive}</p>
                    <small>Rest 1 turn · No special</small>
                </div>
            </div>
        );
    }
    return (
        <div className="skill-note">
            <Emblem name="skill" />
            <div>
                <h3>{c.skill.name}</h3>
                <p>{c.skill.description}</p>
                <small>
                    {c.skill.cost} mana · {c.skill.range ? "Range " + c.skill.range : "All allies"}{" "}
                    · {restLabel(c)} ·{" "}
                    {cooldown
                        ? "Ready in " + cooldown + (cooldown === 1 ? " turn" : " turns")
                        : c.skill.cooldown + " turns to recharge"}
                </small>
            </div>
        </div>
    );
}

export function Inspect({
    unit,
    catalog,
    facts,
    mine,
    active,
    flipped,
}: {
    unit: Unit;
    catalog: Catalog;
    facts?: StatusCatalog;
    mine: boolean;
    active: boolean;
    flipped: boolean;
}) {
    const c = catalog[unit.character_id];
    const guard = blockOdds(unit, c);
    // A fresh cast includes the rest of this activation. Moving a champion
    // whose spell is already recharging must not shorten its displayed timer.
    const cooldown = Math.min(unit.cooldown, c.skill?.cooldown ?? 0);
    const badges = statusBadgeRow({
        statuses: unit.statuses,
        facts,
        recovery: Math.max(0, unit.recovery - Number(active)),
    });
    return (
        <>
            <p className="inspect-tag">
                {mine ? "Your team" : "Enemy"} · {coordinate(unit)} · Facing {unit.facing}
            </p>
            <div className="inspect-header">
                <Figurine
                    characterId={c.id}
                    rival={!mine}
                    direction={viewFacing(unit.facing, flipped)}
                />
                <div>
                    <strong>{roles[c.id]}</strong>
                    <Resources unit={unit} />
                </div>
            </div>
            {badges.map((b) => (
                <p className="condition-copy" key={b.id}>
                    {b.label}
                </p>
            ))}
            <div className="stat-boxes">
                <div>
                    <b>{c.move}</b>Move
                </div>
                <div>
                    <b>{c.range}</b>Range
                </div>
                <div>
                    <b>{c.attack}</b>Attack
                </div>
                <div>
                    <b>{c.armor}</b>Armor
                </div>
            </div>
            <p>
                {c.accuracy}% accuracy · {guard.front}% front block · {guard.side}% side
                {!!unit.block_bonus && <strong> (+{unit.block_bonus} front until next block)</strong>}
            </p>
            <AbilityNote character={c} cooldown={cooldown} />
            {c.id === "herald" && <p>{c.passive}</p>}
        </>
    );
}

interface Props {
    game: Game;
    guest: boolean;
    viewer: number;
    selected?: string;
    catalog: Catalog;
    facts?: StatusCatalog;
    modal: Modal;
    open: (modal: Modal) => void;
    preferences: Preferences;
    toggle: (key: keyof Preferences) => void;
    command: Command;
    locked: boolean;
    mine: boolean;
}
export default function Panels({
    game,
    guest,
    viewer,
    selected,
    catalog,
    facts,
    modal,
    open,
    preferences,
    toggle,
    command,
    locked,
    mine,
}: Props) {
    const [fullscreenError, setFullscreenError] = useState(false);
    const close = () => open(null);
    const { state } = game;
    const quick = game.mode === "practice";
    const rival = state.players.find((p) => p.id !== viewer);
    const exit = quick
        ? "End practice"
        : state.phase === "lobby"
          ? "Cancel invitation"
          : "Resign match";
    function confirm(type: string, payload?: Record<string, unknown>) {
        close();
        void command(type, payload);
    }
    const queue = useQueue();
    if (!modal) return null;
    if (typeof modal === "object") {
        const u = state.units.find((u) => u.id === modal.inspect);
        return u ? (
            <Overlay label={catalog[u.character_id].name} close={close}>
                <Inspect
                    unit={u}
                    catalog={catalog}
                    facts={facts}
                    mine={viewer === u.owner_id}
                    flipped={viewer !== state.host_id}
                    active={u.id === state.active_unit_id}
                />
            </Overlay>
        ) : null;
    }
    if (modal === "help")
        return (
            <Overlay label="How to play" close={close}>
                <Help guard={state.guard} rules={state.rules} />
                {game.reduced_board && (
                    <p>In guided play, specials appear on your fourth turn or after a miss.</p>
                )}
                <button className="game-button go" type="button" onClick={close}>
                    Back to the board
                </button>
            </Overlay>
        );
    if (modal === "face") {
        const u = state.units.find((u) => u.id === (state.active_unit_id ?? selected));
        if (!u || state.turn_player_id !== viewer) return null;
        const guard = blockOdds(u, catalog[u.character_id]);
        return (
            <Overlay label="Change facing" close={close}>
                <p>
                    Face a threat to block it. {catalog[u.character_id].name} blocks {guard.front}% from
                    the front, {guard.side}% from the side and none from behind.
                </p>
                <FacingChoices
                    piece={u}
                    flipped={viewer !== state.host_id}
                    disabled={locked}
                    onChoose={(facing) => confirm("face", { unit_id: u.id, facing })}
                />
            </Overlay>
        );
    }
    if (modal === "history")
        return (
            <Overlay label="Battle log" close={close}>
                <ol className="record-list">
                    {state.log
                        .slice()
                        .reverse()
                        .map((entry, i) => (
                            <li key={i}>
                                <small>{entry.turn ? "Turn " + entry.turn : "Setup"}</small>
                                {entry.text}
                            </li>
                        ))}
                </ol>
            </Overlay>
        );
    if (modal === "menu")
        return (
            <Overlay label="Game menu" close={close}>
                <p>
                    {game.name} · {quick ? (guest ? "Guest practice" : "Practice") : game.code}
                </p>
                {rival && game.stakes && state.ratings && (
                    <p>
                        {rival.name} · {state.ratings[rival.id]} Elo
                        <br />
                        Win +{game.stakes.win} · Lose −{game.stakes.loss}
                    </p>
                )}
                <div className="pause-actions">
                    <button type="button" onClick={() => open("help")}>
                        <BookOpenIcon />
                        How to play
                    </button>
                    {game.mode === "practice" && (
                        <Link href="/tactics" onClick={close}>
                            <Emblem name="compass" />
                            Tactics puzzles
                        </Link>
                    )}
                    {queue.ticket && (
                        <button type="button" onClick={() => void queue.cancel()}>
                            Cancel search
                        </button>
                    )}
                    <button type="button" onClick={() => open("history")}>
                        <ClockIcon />
                        Battle log
                    </button>
                    {document.fullscreenEnabled && (
                        <button
                            type="button"
                            onClick={() => {
                                const task = document.fullscreenElement
                                    ? document.exitFullscreen()
                                    : document.documentElement.requestFullscreen();
                                task.then(close).catch(() => setFullscreenError(true));
                            }}
                        >
                            <ArrowsPointingOutIcon />{" "}
                            {document.fullscreenElement ? "Exit fullscreen" : "Fullscreen"}
                        </button>
                    )}
                    {fullscreenError && <p role="status">Fullscreen is unavailable in this window.</p>}
                    {(["sound", "facing", "coordinates"] as const).map((key) => (
                        <button
                            key={key}
                            type="button"
                            role="switch"
                            aria-checked={preferences[key]}
                            onClick={() => toggle(key)}
                        >
                            {
                                {
                                    sound: "Sound effects",
                                    facing: "Facing arrows",
                                    coordinates: "Coordinates",
                                }[key]
                            }
                            <i className="switch" />
                        </button>
                    ))}
                    {guest && (
                        <button disabled={locked} type="button" onClick={() => open("restart")}>
                            <ArrowPathIcon />
                            Restart practice
                        </button>
                    )}
                    {!guest && mine && state.phase !== "finished" && (
                        <button type="button" disabled={locked} onClick={() => open("resign")}>
                            <FlagIcon />
                            {exit}
                        </button>
                    )}
                </div>
                {guest && (
                    <p>
                        Guest practice lasts for this browser session. Sign in for saved matches and
                        multiplayer.
                    </p>
                )}
                <Link href={guest ? "/login" : "/"} className="game-button">
                    <ArrowLeftIcon />
                    {guest ? "Sign in or register" : "Back to lobby"}
                </Link>
            </Overlay>
        );
    const pass = modal === "pass";
    const restart = modal === "restart";
    return (
        <Overlay label={pass ? "End turn early?" : restart ? "Start over?" : exit + "?"} close={close}>
            <p>
                {pass
                    ? state.moved
                        ? "You can still act with this piece."
                        : "You can still take an action this turn."
                    : restart
                      ? "This will replace your current practice board."
                      : quick
                        ? "Your match will be saved as a replay."
                        : state.phase === "lobby"
                          ? "The invitation will stop working."
                          : game.stakes
                            ? "Your opponent will win. You’ll lose " + game.stakes.loss + " Elo."
                            : "Your opponent will win this match."}
            </p>
            <div className="decide">
                <button className="game-button" type="button" onClick={close}>
                    Keep playing
                </button>
                <button
                    className="game-button go"
                    type="button"
                    disabled={locked}
                    onClick={() => confirm(pass ? "end_turn" : restart ? "restart" : "resign")}
                >
                    {pass ? "End turn" : restart ? "Restart" : exit}
                </button>
            </div>
        </Overlay>
    );
}
