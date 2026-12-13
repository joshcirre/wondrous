import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import type { Catalog, Facing, Game, Unit } from "../types";
import { badge, coordinate, forecast, isHere, onScreen, type Square, type Turn } from "./turn";
import { art, Emblem } from "./Art";
import Pieces from "./Pieces";
import type { Playback } from "./useMatch";
import { statusBadgeRow } from "../lib/statusCues";

interface BoardProps {
    game: Pick<Game, "version"> & {
        state: Pick<
            Game["state"],
            "units" | "host_id" | "turn_number" | "phase" | "moved" | "acted" | "active_unit_id"
        >;
    };
    viewer: number;
    turn: Pick<
        Turn,
        | "piece"
        | "champion"
        | "suggested"
        | "targets"
        | "threats"
        | "step"
        | "units"
        | "ready"
        | "allies"
        | "moves"
        | "spells"
        | "specialMove"
    >;
    exercise?: { targets: string[]; focus: string };
    catalog: Catalog;
    locked: boolean;
    aim: Square | null;
    setAim: (aim: Square | null) => void;
    play: (at: Square, unit?: Unit) => void;
    playback: Playback | null;
    finish: () => void;
    showFacing: boolean;
    previewFacing?: Facing;
    coordinates: boolean;
    quiet?: boolean;
}

export default function Board({
    game,
    viewer,
    turn,
    catalog,
    locked,
    aim,
    setAim,
    play,
    playback,
    finish,
    showFacing,
    previewFacing,
    coordinates,
    quiet,
    exercise,
}: BoardProps) {
    const { piece, champion, suggested, targets, threats, step } = turn;
    const { state } = game;
    const flipped = viewer !== state.host_id;
    const screen = (n: number) => onScreen(n, flipped);
    const grid = useRef<HTMLDivElement>(null);
    const [cursor, setCursor] = useState<number>();
    const [keyed, setKeyed] = useState(false);
    const at = (i: number) => ({ x: screen(i % 8), y: screen(Math.floor(i / 8)) });
    const index = (p: Square) => screen(p.x) + 8 * screen(p.y);
    const lead =
        (exercise && turn.units.find((u) => exercise.targets.includes(coordinate(u)))) ??
        (exercise && turn.moves[0]) ??
        turn.units.find((u) => u.id === targets[0]?.target_id) ??
        suggested ??
        piece ??
        turn.ready[0] ??
        turn.allies[0];
    const initial = lead ? index(lead) : 0;
    const active = cursor ?? initial;
    const path = step === "move" && turn.moves.find((m) => isHere(m, aim))?.path;
    const lastTouch = useRef(0);
    function focusTile(i: number) {
        setCursor(i);
        setAim(at(i));
        grid.current?.querySelectorAll("button")[i]?.focus({ preventScroll: true });
    }
    useLayoutEffect(() => {
        if (!locked && keyed && grid.current?.contains(document.activeElement)) focusTile(initial);
        else if (!keyed) setCursor(undefined);
    }, [game.version, step, locked]);
    function travel(e: KeyboardEvent<HTMLDivElement>) {
        const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
        const dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
        if (!dx && !dy) return;
        e.preventDefault();
        setKeyed(true);
        if (
            (active % 8) + dx < 0 ||
            (active % 8) + dx > 7 ||
            active + 8 * dy < 0 ||
            active + 8 * dy > 63
        )
            return;
        focusTile(active + 8 * dy + dx);
    }
    return (
        <div
            className="war-table"
            data-phase={state.phase}
            data-turn={state.turn_number}
            data-selected={piece?.id ?? ""}
            data-step={step}
            data-busy={locked}
            data-moved={state.moved}
            data-acted={state.acted}
        >
            <img
                src={art + "board.webp"}
                className="game-board-art"
                fetchPriority="high"
                alt=""
                draggable={false}
            />
            <div className="fields">
                {coordinates && (
                    <div aria-hidden="true" className="axes">
                        {Array.from({ length: 8 }, (_, i) => (
                            <div key={i}>
                                <span style={{ top: (i + 0.5) * 12.5 + "%" }}>{8 - screen(i)}</span>
                                <b style={{ left: (i + 0.5) * 12.5 + "%" }}>{"ABCDEFGH"[screen(i)]}</b>
                            </div>
                        ))}
                    </div>
                )}
                <div
                    className="board-input"
                    ref={grid}
                    role="group"
                    aria-label="Battlefield. Arrow keys move, Enter selects."
                    onKeyDown={travel}
                    onPointerLeave={() => {
                        if (!keyed) setAim(null);
                    }}
                    onBlur={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget)) {
                            setKeyed(false);
                            setAim(null);
                            setCursor(undefined);
                        }
                    }}
                >
                    {Array.from({ length: 64 }, (_, i) => {
                        const pos = at(i);
                        const coord = coordinate(pos);
                        const unit = turn.units.find((u) => isHere(u, pos));
                        const selected = piece && unit?.id === piece.id;
                        const candidate = exercise?.targets.includes(coord);
                        const dest = step === "move" && turn.moves.some((m) => isHere(m, pos));
                        const home = step === "deploy" && !!piece && i >= 48 && !selected;
                        const target = !playback && targets.find((t) => t.target_id === unit?.id);
                        const above = i >= 8 && turn.units.some((u) => isHere(u, at(i - 8)));
                        const best = suggested && isHere(pos, suggested);
                        const hover = isHere(pos, aim);
                        const onPath =
                            path && path.slice(1).some(([x, y]) => x === pos.x && y === pos.y);
                        const color =
                            step === "skill" && champion?.skill?.target !== "enemy" ? "healing" : step;
                        const ready =
                            (step === "choose" || (step === "deploy" && !piece)) &&
                            turn.ready.some((u) => u.id === unit?.id);
                        const moveKind = best
                            ? "recommended"
                            : threats.has(coord)
                              ? "threat"
                              : turn.spells.has(coord)
                                ? "spell"
                                : "open";
                        let label = coord;
                        if (dest || (home && !unit)) {
                            label = "Move to " + coord + (best ? ", suggested" : "");
                            if (
                                dest &&
                                (turn.spells.has(coord) || (turn.specialMove && threats.has(coord)))
                            )
                                label += ", special in range";
                            else if (dest && threats.has(coord)) label += ", enemy in reach";
                        }
                        if (unit) {
                            const name = catalog[unit.character_id].name;
                            const owner = unit.owner_id === viewer ? "Your " : "Enemy ";
                            const known = statusBadgeRow({
                                statuses: unit.statuses,
                                recovery: unit.id === state.active_unit_id ? 0 : unit.recovery,
                            }).map((s) => s.label);
                            label =
                                (target && champion
                                    ? (step === "skill" && champion.skill ? champion.skill.name + " on " : "Attack ") +
                                      name +
                                      ", " +
                                      forecast(target, unit, champion)
                                    : (home ? "Swap with " : "") + owner + name) +
                                ", " +
                                coord +
                                ", " +
                                unit.hp +
                                " HP, facing " +
                                unit.facing +
                                (known.length ? ", " + known.join(", ") : "");
                        }
                        if (candidate) label = "Choose " + label;
                        const cls = [
                            "square",
                            selected && "current",
                            dest && "walk " + moveKind,
                            ready && "selectable",
                            target && "target " + color,
                            home && "home",
                            candidate && "target skill exercise-option",
                            unit && exercise?.focus === unit.id && "exercise-focus",
                            hover && "aiming",
                            unit && "occupied",
                            onPath && "path",
                        ]
                            .filter(Boolean)
                            .join(" ");
                        return (
                            <button
                                key={i}
                                type="button"
                                tabIndex={i === active ? 0 : -1}
                                data-square={coord}
                                data-action={
                                    dest
                                        ? "move"
                                        : home
                                          ? "deploy"
                                          : target || candidate
                                            ? step
                                            : ready
                                              ? "choose"
                                              : unit
                                                ? "inspect"
                                                : undefined
                                }
                                aria-label={label}
                                aria-pressed={unit ? !!selected : undefined}
                                aria-disabled={locked || !(unit || dest || home)}
                                className={cls}
                                onKeyDown={(e) => {
                                    if (e.repeat && (e.key === "Enter" || e.key === " "))
                                        e.preventDefault();
                                }}
                                onFocus={(e) => {
                                    if (e.currentTarget.matches(":focus-visible")) {
                                        setKeyed(true);
                                        setAim(pos);
                                    }
                                }}
                                onPointerDown={(e) => {
                                    setKeyed(false);
                                    if (e.pointerType === "touch")
                                        lastTouch.current = performance.now();
                                }}
                                onPointerMove={(e) => {
                                    if (
                                        e.pointerType === "mouse" &&
                                        performance.now() - lastTouch.current > 80 &&
                                        !hover
                                    ) {
                                        setKeyed(false);
                                        setAim(pos);
                                    }
                                }}
                                onClick={(e) => {
                                    if (!locked && e.detail < 2 && (unit || dest || home))
                                        play(pos, unit);
                                }}
                            >
                                {(dest || home) && (
                                    <i className="tile-mark" aria-hidden="true">
                                        {best ? (
                                            <Emblem name="move" />
                                        ) : dest && threats.has(coord) ? (
                                            <Emblem name={turn.specialMove ? "skill" : "attack"} />
                                        ) : turn.spells.has(coord) ? (
                                            <Emblem name="skill" />
                                        ) : null}
                                    </i>
                                )}
                                {candidate && <Emblem name="skill" className="exercise-mark" />}
                                {target && unit && (
                                    <div
                                        className={"strike-mark" + (above ? " crowded" : "")}
                                        aria-hidden="true"
                                    >
                                        <Emblem name={step === "skill" ? "skill" : "attack"} />
                                        <span>{badge(target, unit)}</span>
                                    </div>
                                )}
                            </button>
                        );
                    })}
                </div>
                <Pieces
                    quiet={quiet}
                    units={state.units}
                    viewer={viewer}
                    flipped={flipped}
                    active={state.active_unit_id}
                    selected={piece?.id}
                    facingOn={showFacing}
                    previewFacing={previewFacing}
                    playback={playback}
                    finish={finish}
                />
            </div>
        </div>
    );
}
