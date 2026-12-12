import { useLayoutEffect, useState, type CSSProperties } from "react";
import type { QueueView } from "../lib/animationQueue";
import type { Unit } from "../types";
import { art, Emblem } from "./Art";
import { facing, onScreen } from "./turn";
import type { Playback } from "./useMatch";
import { sound } from "./sound";

interface Props {
    viewer: number;
    flipped: boolean;
    selected?: string;
    active: string | null;
    units: Unit[];
    facingOn: boolean;
    quiet?: boolean;
    playback: Playback | null;
    finish: () => void;
}

function positions(x: number, y: number, flipped: boolean) {
    return {
        left: (onScreen(x, flipped) + 0.5) * 12.5 + "%",
        top: (onScreen(y, flipped) + 0.5) * 12.5 + "%",
    };
}

export default function Pieces({
    units,
    viewer,
    flipped,
    selected,
    active,
    facingOn,
    playback,
    finish,
    quiet,
}: Props) {
    // Only the pieces animate. A quiet board has no JavaScript render loop.
    const [view, setView] = useState<QueueView | null>(null);
    useLayoutEffect(() => {
        if (!playback) {
            setView(null);
            return;
        }
        const cue = quiet ? () => {} : sound;
        let frame: number;
        let beat: string | null = null;
        let lastStep = "";
        let float = "";
        const tick = () => {
            const next = playback.queue.advance();
            if (next.currentType !== beat) {
                beat = next.currentType;
                if (beat === "skill" || beat === "attack") cue(beat);
                if (beat === "turn_start" && !next.opponentPlaying) cue("turn");
                if (beat === "swap" || beat === "face") cue("step");
            }
            if (beat === "move") {
                const step = Object.values(next.poses)
                    .map((p) => [Math.round(p.x), Math.round(p.y)])
                    .join();
                if (lastStep && step !== lastStep) cue("step");
                lastStep = step;
            }
            if (next.floats[0] && next.floats[0].id !== float) {
                float = next.floats[0].id;
                cue(next.floats[0].kind);
            }
            setView(next);
            if (next.busy) frame = requestAnimationFrame(tick);
            else finish();
        };
        tick();
        return () => cancelAnimationFrame(frame);
    }, [playback, finish, quiet]);

    return (
        <div className="pieces" aria-hidden="true">
            {units.map((u) => {
                const prior = playback?.before.find((p) => p.id === u.id);
                const pose = playback && view?.poses[u.id];
                if ((u.hp <= 0 && !prior?.hp) || pose?.hideMiniature) return null;
                const mine = u.owner_id === viewer;
                const focus = selected === u.id;
                const rest = u.recovery > 0 && active !== u.id;
                const statuses = Object.keys(u.statuses).filter((s) => u.statuses[s]);
                const direction = (facing.findIndex((d) => d === u.facing) + (flipped ? 2 : 0)) % 4;
                const x = pose?.x ?? u.x;
                const y = pose?.y ?? u.y;
                const float = view?.floats.find((f) => f.unitId === u.id);
                const hp = Math.min(pose?.hp ?? u.hp, u.max_hp);
                const lookLeft = direction === 3 || (direction !== 1 && !mine);
                const offset = {
                    ...positions(
                        x + (pose?.lungeX || 0) + (pose?.sidestep || 0),
                        y + (pose?.lungeZ || 0),
                        flipped,
                    ),
                    zIndex:
                        Math.round(onScreen(y, flipped) * 10) +
                        10 +
                        (pose?.lift || pose?.lungeX || pose?.lungeZ ? 100 : 0),
                    "--lift": -(pose?.lift || 0) * 100 + "%",
                    "--angle": direction * 90 + "deg",
                    "--flash": 1 + (pose?.flash ?? 0) * 2,
                    opacity: 1 - (pose?.sink || 0),
                } as CSSProperties;
                return (
                    <div
                        key={u.id}
                        data-unit={u.id}
                        className={[
                            "piece",
                            mine ? "friendly" : "enemy",
                            focus ? "chosen" : "",
                            rest || u.statuses.stun ? "resting" : "",
                        ].join(" ")}
                        style={offset}
                    >
                        <div className="footprint" />
                        <img
                            className="figurine"
                            draggable={false}
                            style={{ transform: "scaleX(" + (lookLeft ? -1 : 1) + ")" }}
                            src={art + "pieces/" + (mine ? "" : "red-") + u.character_id + ".webp"}
                            alt=""
                        />
                        <div className="lifeline">
                            <i style={{ width: (hp / u.max_hp) * 100 + "%" }} />
                        </div>
                        {facingOn && <i className="direction" />}
                        {!float && (
                            <div className="conditions">
                                {rest && (
                                    <b className="rest">
                                        Z<span>z</span>
                                    </b>
                                )}
                                {statuses.map((s) => (
                                    <b className={s} key={s}>
                                        {{ burn: "✹", root: "⌘", stun: "★", ward: "◆" }[s]}
                                        {u.statuses[s]}
                                    </b>
                                ))}
                            </div>
                        )}
                    </div>
                );
            })}
            {view?.effects.map((fx) => {
                const [x, y] = fx.from;
                const [tx, ty] = fx.to;
                const t = fx.progress;
                const size = Math.hypot(tx - x, ty - y);
                const angle = Math.atan2(ty - y, tx - x) + (flipped ? Math.PI : 0);
                return (
                    <div
                        key={fx.id}
                        className={"cast-fx " + fx.kind}
                        style={{
                            ...positions(x + (tx - x) * t, y + (ty - y) * t, flipped),
                            color: fx.color,
                            transform:
                                "translate(-50%, -50%) rotate(" +
                                angle +
                                "rad) scale(" +
                                (size < 1 ? 0.4 + t : 1) +
                                ")",
                        }}
                    >
                        {fx.kind === "shield" && <Emblem name="blue" />}
                    </div>
                );
            })}
            {view?.floats.map((f) => (
                <div
                    className={"impact " + f.kind}
                    key={f.id}
                    style={{ ...positions(f.x, f.y, flipped), opacity: f.opacity, marginTop: -f.rise }}
                >
                    <i />
                    {f.value != null ? (f.kind === "heal" ? "+" : "−") + f.value : f.title}
                </div>
            ))}
        </div>
    );
}
