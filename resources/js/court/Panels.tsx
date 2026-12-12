import { Link } from "@inertiajs/react";
import { useState, type ReactNode } from "react";
import {
    ArrowUpIcon,
    XMarkIcon,
    ArrowsPointingOutIcon,
    ArrowPathIcon,
    ArrowLeftIcon,
    FlagIcon,
    BookOpenIcon,
    ClockIcon,
} from "@heroicons/react/20/solid";
import Dialog from "../components/Dialog";
import { statusBadgeRow } from "../lib/statusCues";
import type { Catalog, Game, StatusCatalog, Unit } from "../types";
import { coordinate, facing } from "./turn";
import { Emblem, art, portrait } from "./Art";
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

export function Help() {
    return (
        <>
            <p className="goal">
                Defeat all six red champions. You command one blue champion each turn.
            </p>
            <ol className="lesson-list">
                <li>
                    <Emblem name="move" />
                    <span>
                        <strong>Move</strong> Pick a blue piece, then a marked square. Swords mark moves
                        that put you in range.
                    </span>
                </li>
                <li>
                    <Emblem name="attack" />
                    <span>
                        <strong>Attack</strong> Pick a red target. Its percentage shows your chance to
                        land the hit. Attacks from behind bypass blocks.
                    </span>
                </li>
                <li>
                    <Emblem name="skill" />
                    <span>
                        <strong>Special</strong> Spend mana instead of attacking, or after a miss.
                        Specials always land. A block stops your attack.
                    </span>
                </li>
                <li>
                    <Emblem name="end" />
                    <span>
                        <strong>End turn</strong> Hand over play. Anyone who attacked or used a special
                        rests next turn.
                    </span>
                </li>
            </ol>
            <details>
                <summary>More tactics and controls</summary>
                <p>
                    Violet gems show moves that bring a special into range. You can attack before
                    moving. Use the compass to face incoming attacks. Each turn restores 5 mana. Select
                    a portrait for details.
                </p>
                <p>
                    Arrow keys explore the board. Enter selects. M moves, A attacks and S readies a
                    special. Z undoes a practice move. E ends your turn. Escape closes a panel.
                </p>
            </details>
        </>
    );
}

export function Inspect({
    unit,
    catalog,
    facts,
    mine,
    active,
}: {
    unit: Unit;
    catalog: Catalog;
    facts?: StatusCatalog;
    mine: boolean;
    active: boolean;
}) {
    const c = catalog[unit.character_id];
    const cooldown = Math.max(0, unit.cooldown - Number(active));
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
                <img src={portrait(c.id, !mine)} alt="" />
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
                {c.accuracy}% accuracy · {c.block}% front block
            </p>
            <div className="skill-note">
                <Emblem name="skill" />
                <div>
                    <h3>{c.skill.name}</h3>
                    <p>{c.skill.description}</p>
                    <small>
                        {c.skill.cost} mana · {c.skill.range ? "Range " + c.skill.range : "All allies"}{" "}
                        ·{" "}
                        {cooldown
                            ? "Ready in " + cooldown + (cooldown === 1 ? " turn" : " turns")
                            : c.skill.cooldown + " turns to recharge"}
                    </small>
                </div>
            </div>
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
    const exit = quick ? "End practice" : state.phase === "lobby" ? "Close arena" : "Resign match";
    function confirm(type: string, payload?: Record<string, unknown>) {
        close();
        void command(type, payload);
    }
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
                    active={u.id === state.active_unit_id}
                />
            </Overlay>
        ) : null;
    }
    if (modal === "help")
        return (
            <Overlay label="How to play" close={close}>
                <Help />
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
        return u && state.turn_player_id === viewer ? (
            <Overlay label="Change facing" close={close}>
                <p>
                    Face a threat to block it. {catalog[u.character_id].name} blocks{" "}
                    {catalog[u.character_id].block}% from the front,{" "}
                    {Math.floor(catalog[u.character_id].block / 2)}% from the side and none from behind.
                </p>
                <div className="face-controls">
                    {facing.map((name, i) => {
                        const angle = (i + (state.host_id === viewer ? 0 : 2)) % 4;
                        return (
                            <button
                                type="button"
                                key={name}
                                className={"face-" + angle}
                                disabled={locked}
                                onClick={() => confirm("face", { unit_id: u.id, facing: name })}
                                aria-pressed={u.facing === name}
                            >
                                <ArrowUpIcon style={{ transform: "rotate(" + angle * 90 + "deg)" }} />
                                {name}
                            </button>
                        );
                    })}
                    <img src={art + "pieces/" + u.character_id + ".webp"} alt="" />
                </div>
            </Overlay>
        ) : null;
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
                <div className="pause-actions">
                    <button type="button" onClick={() => open("help")}>
                        <BookOpenIcon />
                        How to play
                    </button>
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
                    {guest ? "Sign in or register" : "Back to arena"}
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
                        ? "You can still act with this champion."
                        : "You can still take an action this turn."
                    : restart
                      ? "This will replace your current practice board."
                      : quick
                        ? "Your match will be saved as a replay."
                        : state.phase === "lobby"
                          ? "The invitation will stop working."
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
