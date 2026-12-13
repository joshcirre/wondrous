import {
    ArrowTurnUpLeftIcon,
    ArrowRightIcon,
    InformationCircleIcon,
    CheckIcon,
    XMarkIcon,
    ShieldCheckIcon,
} from "@heroicons/react/20/solid";
import { type ReactNode } from "react";
import type { Game, Catalog, Facing, Unit } from "../types";
import FacingChoices from "./FacingChoices";
import { portrait, Emblem, Gilt, type EmblemName } from "./Art";
import { commandOptions, hint, recap, type Intent, type Square, type Turn } from "./turn";

export const roles: Record<string, string> = {
    footman: "Melee · Can only be blocked",
    knight: "Fighter · Stuns with a shield",
    ranger: "Archer · Shoots over pieces",
    warden: "Tank · Shields nearby allies",
    arcanist: "Mage · Blasts through armor",
    rogue: "Assassin · Stronger from behind",
    cleric: "Healer · Restores health",
    pikeman: "Lancer · Pins foes in place",
    herald: "Support · Guards nearby allies",
    pyromancer: "Mage · Burns foes for two turns",
    frostweaver: "Mage · Freezes foes in place",
    druid: "Healer · Lifts harmful effects",
    revenant: "Fighter · Drains enemy health",
};

export function Resources({ unit }: { unit: Unit }) {
    return (
        <div className="resources">
            {(["hp", "mana"] as const).map((type) => {
                const max = type === "hp" ? unit.max_hp : unit.max_mana;
                if (!max) return null;
                return (
                    <div
                        key={type}
                        className={"gauge " + type}
                        role="meter"
                        aria-label={type === "hp" ? "Health" : "Mana"}
                        aria-valuenow={unit[type]}
                        aria-valuemin={0}
                        aria-valuemax={max}
                    >
                        <i style={{ width: (unit[type] / max) * 100 + "%" }} />
                        <Emblem name={type} />
                        <span>
                            {unit[type]} / {max}
                        </span>
                    </div>
                );
            })}
        </div>
    );
}

interface Props {
    game: Game;
    viewer: number;
    turn: Turn;
    catalog: Catalog;
    aim: Square | null;
    watching: boolean;
    locked: boolean;
    change: (mode: Intent) => void;
    inspect: (unit: Unit) => void;
    choose: (unit: Unit) => void;
    end: () => void;
    undo: () => void;
    face: () => void;
    faceAndFinish: (direction: Facing) => void;
    preview: (direction?: Facing) => void;
    deploy: () => void;
    children?: ReactNode;
}

export default function Orders({
    game,
    viewer,
    turn,
    catalog,
    aim,
    watching,
    locked,
    change,
    inspect,
    choose,
    end,
    undo,
    face,
    faceAndFinish,
    preview,
    deploy,
    children,
}: Props) {
    const { state } = game;
    const { piece, champion, step } = turn;
    const waiting = watching || step === "wait";
    const placement = state.phase === "deployment";
    const finished = step === "finished";
    const ready = step === "end" || turn.canFinishFacing;
    const [title, detail] = hint(game, turn, catalog, aim);
    const undoable = !!state.move_origin && !state.acted;
    const faceable = !turn.canFinishFacing && (!!turn.active || ready) && !!turn.legal?.facing.length;
    const phaseIcon: EmblemName = ready
        ? "end"
        : step === "attack" || step === "skill" || step === "move"
          ? step
          : "blue";
    const rival =
        game.mode === "practice" ? "Computer" : state.players.find((p) => p.id !== viewer)?.name;
    const acting =
        waiting &&
        turn.enemies.find(
            (u) => u.id === (turn.myTurn ? state.previous_turn?.unit_id : state.active_unit_id),
        );
    const summary = placement
        ? "Your formation stays hidden until both teams lock in."
        : (recap(game, catalog, viewer) ?? "Defeat all six red pieces to win.");
    return (
        <aside className="orders" aria-label="Turn controls">
            {children ?? (
                <>
                    {piece && champion && !waiting ? (
                        <Gilt className="hero-sheet">
                            <button
                                className="hero-cover"
                                type="button"
                                onClick={() => inspect(piece)}
                                aria-haspopup="dialog"
                            >
                                <span className="sr-only">Inspect </span>
                                <img
                                    src={portrait(piece.character_id)}
                                    alt=""
                                    className="cover-art"
                                    draggable={false}
                                />
                                <InformationCircleIcon className="info-icon" />
                                <div className="hero-title">
                                    <h1>{champion.name}</h1>
                                    <p>{roles[champion.id]}</p>
                                </div>
                            </button>
                            <Resources unit={piece} />
                            {turn.canFinishFacing && (
                                <FacingChoices
                                    variant="finish"
                                    piece={piece}
                                    flipped={viewer !== state.host_id}
                                    disabled={locked}
                                    onChoose={faceAndFinish}
                                    onPreview={preview}
                                />
                            )}
                            {!placement && !turn.canFinishFacing && (
                                <div className="action-slots" role="group" aria-label="Commands">
                                    {commandOptions(game, turn).map(
                                        ({ mode, available, label, detail, result }) => {
                                            if (mode === "move" && undoable) {
                                                return (
                                                    <button
                                                        key="undo"
                                                        className="order undo"
                                                        type="button"
                                                        onClick={undo}
                                                        disabled={locked}
                                                        aria-label="Undo move"
                                                    >
                                                        <span className="order-medal">
                                                            <ArrowTurnUpLeftIcon />
                                                        </span>
                                                        <span>
                                                            Undo<small>Move</small>
                                                        </span>
                                                    </button>
                                                );
                                            }
                                            return (
                                                <button
                                                    key={mode}
                                                    className={"order " + mode}
                                                    type="button"
                                                    aria-pressed={step === mode}
                                                    disabled={!available || locked}
                                                    onClick={() => change(mode)}
                                                >
                                                    <span className="order-medal">
                                                        {result === "Missed" ? (
                                                            <XMarkIcon className="miss-mark" />
                                                        ) : result === "Blocked" ? (
                                                            <ShieldCheckIcon className="block-mark" />
                                                        ) : result === "Used" ? (
                                                            <CheckIcon />
                                                        ) : (
                                                            <Emblem name={mode} />
                                                        )}
                                                    </span>
                                                    <span>
                                                        {label}
                                                        <small>{result ?? detail}</small>
                                                    </span>
                                                </button>
                                            );
                                        },
                                    )}
                                </div>
                            )}
                        </Gilt>
                    ) : (
                        <Gilt className={"formation-sheet" + (waiting ? " waiting" : "")}>
                            <Emblem name={waiting ? "red" : "blue"} />
                            <h2>
                                {waiting
                                    ? placement
                                        ? "Formation locked"
                                        : rival + "’s turn"
                                    : "Your team"}
                            </h2>
                            <p role="status">
                                {waiting
                                    ? placement
                                        ? "Your rival is placing their pieces."
                                        : acting
                                          ? "Playing " + catalog[acting.character_id].name + "."
                                          : "Watch the board for their move."
                                    : summary}
                            </p>
                            <div className="company">
                                {(waiting ? turn.enemies : turn.allies).map((u) => {
                                    const canChoose = !waiting && turn.ready.includes(u);
                                    return (
                                        <button
                                            type="button"
                                            key={u.id}
                                            disabled={watching || locked}
                                            className={
                                                acting === u
                                                    ? "acting"
                                                    : !waiting && !canChoose
                                                      ? "unavailable"
                                                      : ""
                                            }
                                            onClick={() => (canChoose ? choose(u) : inspect(u))}
                                            aria-label={
                                                (canChoose ? "Choose " : "Inspect ") +
                                                catalog[u.character_id].name
                                            }
                                        >
                                            <img alt="" src={portrait(u.character_id, waiting)} />
                                        </button>
                                    );
                                })}
                            </div>
                        </Gilt>
                    )}
                    {!waiting && !finished && (
                        <div
                            className={"instruction " + step}
                            role="status"
                            aria-live="polite"
                            aria-atomic="true"
                        >
                            <Emblem name={phaseIcon} />
                            <div>
                                <h2>{title}</h2>
                                <p>{detail}</p>
                            </div>
                        </div>
                    )}
                    {!waiting && !finished && (
                        <div className="end-row">
                            {undoable && turn.canFinishFacing && (
                                <button
                                    className="round-key"
                                    onClick={undo}
                                    disabled={locked}
                                    type="button"
                                    aria-label="Undo move"
                                    title="Undo move"
                                >
                                    <ArrowTurnUpLeftIcon />
                                </button>
                            )}
                            {faceable && (
                                <button
                                    className="round-key"
                                    onClick={face}
                                    disabled={locked}
                                    type="button"
                                    aria-label="Change facing"
                                    title="Change facing"
                                >
                                    <Emblem name="compass" />
                                </button>
                            )}
                            <button
                                type="button"
                                data-testid="end-turn"
                                onClick={placement ? deploy : end}
                                className={
                                    "game-button finish-turn " + (ready || placement ? "go" : "subtle")
                                }
                                disabled={locked}
                            >
                                {placement
                                    ? "Lock formation"
                                    : turn.forcedPass
                                      ? "Pass now"
                                      : "End turn"}{" "}
                                <ArrowRightIcon />
                            </button>
                        </div>
                    )}
                </>
            )}
        </aside>
    );
}
