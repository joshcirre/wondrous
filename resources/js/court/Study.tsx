import { Head, Link, usePage } from "@inertiajs/react";
import {
    ArrowLeftIcon,
    ArrowRightIcon,
    ArrowPathIcon,
    LightBulbIcon,
    PlayIcon,
} from "@heroicons/react/20/solid";
import { useCallback, useEffect, useState } from "react";
import { detectConfirmedSwap } from "../lib/animationQueue";
import type { Facing, GameEvent, Shared, Unit } from "../types";
import { Gilt, Panorama, Wordmark, portrait } from "./Art";
import Board from "./Board";
import FacingChoices from "./FacingChoices";
import { Inspect, Overlay } from "./Panels";
import { coordinate, type Square } from "./turn";
import { playLine, type Playback } from "./useMatch";
import { useQueue } from "./Queue";
import "../../css/court.css";
import "../../css/study.css";

type Line = { units: Unit[]; events: GameEvent[]; detail: string; swap?: string[] };
type Choice = Line & { key: string; solved: boolean; title: string };
type Original = Line & { before: Unit[]; turn: number };
export type Exercise = {
    title: string;
    prompt: string;
    hint: string;
    piece: string;
    focus: string;
    turn: number;
    viewer: number;
    host: number;
    units: Unit[];
    kind: "face" | "move" | "target";
    choices: Choice[];
    original?: Original;
    experimental?: boolean;
};

export default function Study({
    lesson,
    index,
    total,
    go,
    close,
}: {
    lesson: Exercise;
    index?: number;
    total?: number;
    go?: (index: number) => void;
    close?: () => void;
}) {
    const { catalog, status_catalog, auth } = usePage<Shared>().props;
    const queue = useQueue();
    const { viewer, host, choices, original } = lesson;
    const [aim, setAim] = useState<Square | null>(null);
    const [look, setLook] = useState<Facing>();
    const [inspect, setInspect] = useState<Unit | null>(null);
    const [hint, showHint] = useState(false);
    const [line, setLine] = useState<Choice | Original | null>(null);
    const [playback, setPlayback] = useState<Playback | null>(null);
    const finish = useCallback(() => setPlayback(null), []);
    const result = line && "solved" in line ? line : null;
    const viewing = !!line && !result;
    const units = line?.units ?? lesson.units;
    const living = units.filter((unit) => unit.hp > 0);
    const piece = lesson.units.find((unit) => unit.id === lesson.piece)!;
    const champion = catalog[piece.character_id];
    const moves =
        !line && lesson.kind === "move"
            ? choices.flatMap((choice) => {
                  const event = choice.events.find((e) => e.type === "move" && e.unit_id === piece.id);
                  return event?.type === "move"
                      ? [{ x: event.to[0], y: event.to[1], path: event.path }]
                      : [];
              })
            : [];
    const targets = !line && lesson.kind === "target" ? choices.map((c) => c.key) : [];
    const showGuard = !line && lesson.kind === "face";
    const solved = result?.solved;
    const last = index !== undefined && index + 1 === total;
    const section = close ? "Your turn " + lesson.turn : "Puzzle " + (index! + 1) + " of " + total;
    const heading = result?.title ?? (viewing ? "What happened" : lesson.title);
    const action =
        lesson.kind === "move"
            ? "Pick a blue tile"
            : lesson.kind === "target"
              ? "Pick a violet target"
              : "Choose a direction";

    function start(next: Choice | Original | null) {
        setAim(null);
        setLook(undefined);
        showHint(false);
        setLine(next);
        if (!next) return finish();
        const before = "before" in next ? next.before : lesson.units;
        const swap =
            next.swap &&
            detectConfirmedSwap(
                before,
                next.units.filter((u) => next.swap!.includes(u.id)),
            );
        setPlayback(
            playLine(
                before,
                next.events,
                viewer,
                (id) => (id === viewer ? "You" : "Opponent"),
                1,
                swap,
            ),
        );
    }
    function choose(key: string, unit?: Unit) {
        if (playback) return;
        const choice = !line && choices.find((c) => c.key === key);
        if (choice) start(choice);
        else if (unit) setInspect(unit);
    }

    useEffect(() => {
        const key = (e: KeyboardEvent) => {
            if (e.key !== "Escape" || inspect || document.querySelector("dialog[open]")) return;
            if (line || hint) start(null);
            else close?.();
        };
        window.addEventListener("keydown", key);
        return () => window.removeEventListener("keydown", key);
    });

    const exit = close ? "Match result" : auth.user ? "Lobby" : "Back to game";
    return (
        <main className="court study">
            <Head title={lesson.title} />
            <Panorama />
            <header className="study-head">
                <Wordmark />
                {queue.ticket && (
                    <button type="button" className="study-cancel" onClick={() => void queue.cancel()}>
                        Cancel search
                    </button>
                )}
                {close ? (
                    <button type="button" onClick={close} className="game-link">
                        <ArrowLeftIcon />
                        {exit}
                    </button>
                ) : (
                    <Link href="/" className="game-link">
                        <ArrowLeftIcon />
                        {exit}
                    </Link>
                )}
            </header>
            <div className="play-space">
                <Board
                    game={{
                        version: line ? 2 : 1,
                        state: {
                            units,
                            host_id: host,
                            phase: "battle",
                            turn_number: lesson.turn,
                            moved: false,
                            acted: false,
                            active_unit_id: line ? null : piece.id,
                        },
                    }}
                    turn={{
                        piece: line ? undefined : piece,
                        champion,
                        targets: [],
                        moves,
                        threats: new Map(),
                        spells: new Map(),
                        suggested: undefined,
                        step: line
                            ? "wait"
                            : lesson.kind === "move"
                              ? "move"
                              : lesson.kind === "target"
                                ? "skill"
                                : "end",
                        units: living,
                        allies: living.filter((unit) => unit.owner_id === viewer),
                        ready: [],
                        specialMove: false,
                    }}
                    exercise={line ? undefined : { targets, focus: lesson.focus }}
                    catalog={catalog}
                    viewer={viewer}
                    aim={aim}
                    setAim={setAim}
                    locked={!!playback}
                    play={(at, unit) => choose(coordinate(at), unit)}
                    playback={playback}
                    finish={finish}
                    showFacing
                    previewFacing={look}
                    coordinates
                    quiet
                />
                <Gilt className="study-panel">
                    <div className="study-prompt">
                        <img src={portrait(piece.character_id)} alt={champion.name} />
                        <div>
                            <span>{lesson.experimental ? "Experimental spell" : section}</span>
                            <h1 aria-live="polite">{heading}</h1>
                        </div>
                        {showGuard && (
                            <button
                                type="button"
                                aria-pressed={hint}
                                className="guard-hint"
                                aria-label={hint ? "Show goal" : "Hint"}
                                onClick={() => showHint(!hint)}
                            >
                                <LightBulbIcon />
                            </button>
                        )}
                    </div>
                    <p role="status">{line?.detail ?? (hint ? lesson.hint : lesson.prompt)}</p>
                    {showGuard && (
                        <FacingChoices
                            variant="finish"
                            flipped={viewer !== host}
                            disabled={!!playback}
                            piece={piece}
                            onChoose={(direction) => choose(direction)}
                            onPreview={setLook}
                        />
                    )}
                    {line ? (
                        <div className="study-actions">
                            {!viewing && solved && (close || !last) && (
                                <button
                                    type="button"
                                    className="game-button go"
                                    disabled={!!playback}
                                    onClick={() => (close ? close() : go?.(index! + 1))}
                                >
                                    {close ? "Match result" : "Next puzzle"} <ArrowRightIcon />
                                </button>
                            )}
                            {solved && last && (
                                <Link className="game-button go" href="/">
                                    Finish <ArrowRightIcon />
                                </Link>
                            )}
                            <button
                                type="button"
                                className={"game-button" + (solved ? "" : " go")}
                                disabled={!!playback}
                                onClick={() => start(null)}
                            >
                                <ArrowPathIcon />
                                {viewing ? "Try that turn" : solved ? "Reset" : "Try again"}
                            </button>
                        </div>
                    ) : (
                        (!showGuard || original) && (
                            <div className="study-tools">
                                {!original && <strong>{action}</strong>}
                                {original && (
                                    <button type="button" onClick={() => start(original)}>
                                        <PlayIcon />
                                        Watch turn {original.turn}
                                    </button>
                                )}
                                {!showGuard && (
                                    <button
                                        type="button"
                                        onClick={() => showHint(!hint)}
                                        aria-pressed={hint}
                                    >
                                        <LightBulbIcon />
                                        {hint ? "Show goal" : "Hint"}
                                    </button>
                                )}
                            </div>
                        )
                    )}
                    {index !== undefined && total && go && (
                        <nav aria-label="Puzzles" className="puzzle-tabs">
                            {Array.from({ length: total }, (_, i) => (
                                <button
                                    type="button"
                                    aria-label={"Puzzle " + (i + 1)}
                                    aria-current={i === index ? "step" : undefined}
                                    key={i}
                                    onClick={() => go(i)}
                                >
                                    {i + 1}
                                </button>
                            ))}
                        </nav>
                    )}
                </Gilt>
            </div>
            {inspect && (
                <Overlay label={catalog[inspect.character_id].name} close={() => setInspect(null)}>
                    <Inspect
                        unit={inspect}
                        catalog={catalog}
                        mine={inspect.owner_id === viewer}
                        flipped={viewer !== host}
                        active={inspect.id === lesson.piece}
                        facts={status_catalog}
                    />
                </Overlay>
            )}
        </main>
    );
}
