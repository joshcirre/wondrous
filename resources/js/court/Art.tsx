import { Link } from "@inertiajs/react";
import type { ComponentProps, ReactNode } from "react";
import Deadline from "../components/Deadline";
import type { Facing, Game } from "../types";
import { facing, type Turn } from "./turn";

export const art = "/images/court/";
export function portrait(id: string, rival = false) {
    const team = rival && ["rogue", "herald", "pyromancer", "footman"].includes(id) ? "red-" : "";
    return art + "heroes/" + team + id + ".webp";
}

/** Square frames in compass order. One download covers every turn and preview. */
export function Figurine({
    characterId,
    direction,
    rival = false,
    className = "",
    ...props
}: Omit<ComponentProps<"img">, "src" | "srcSet" | "style"> & {
    characterId: string;
    direction: Facing;
    rival?: boolean;
}) {
    return (
        <img
            className={"champion-pose " + className}
            alt=""
            draggable={false}
            {...props}
            data-facing={direction}
            src={art + "poses/" + (rival ? "red-" : "") + characterId + ".webp"}
            style={{ objectPosition: (facing.indexOf(direction) * 100) / 3 + "% 50%" }}
        />
    );
}

export type EmblemName =
    | "move"
    | "attack"
    | "skill"
    | "end"
    | "hp"
    | "mana"
    | "blue"
    | "red"
    | "crown"
    | "range"
    | "scroll"
    | "compass";

export function Emblem({ name, className = "" }: { name: EmblemName; className?: string }) {
    return (
        <img
            draggable={false}
            className={"emblem " + className}
            src={art + "icons/" + name + ".webp"}
            alt=""
        />
    );
}

export function Wordmark({ href = "/" }: { href?: string }) {
    return (
        <Link className="wordmark" href={href} aria-label="Wondrous home">
            <img src={art + "wordmark.webp"} alt="Wondrous" fetchPriority="high" draggable={false} />
        </Link>
    );
}

export function Panorama() {
    return (
        <div aria-hidden="true" className="panorama">
            <img
                className="glade"
                alt=""
                src={art + "glade.webp"}
                fetchPriority="high"
                draggable={false}
            />
            <div className="motes">
                {Array.from({ length: 24 }, (_, i) => (
                    <i
                        key={i}
                        style={{
                            left: ((i * 37.7) % 100) + "%",
                            top: ((i * i * 6.7) % 100) + "%",
                            animationDelay: -i * 1.45 + "s",
                            animationDuration: 10 + (i % 9) + "s",
                        }}
                    />
                ))}
            </div>
        </div>
    );
}

export function TurnBanner({
    game,
    turn,
    watching,
    viewer,
}: {
    game: Game;
    turn: Turn;
    watching: boolean;
    viewer: number;
}) {
    const { state } = game;
    const deployment = state.phase === "deployment";
    const waiting = state.phase === "finished" ? state.winner_id !== viewer : !turn.myTurn || watching;
    const opponent = state.players.find((p) => p.id !== viewer);
    const theirName = game.mode === "practice" ? "CPU" : opponent?.name;
    const label =
        state.phase === "finished"
            ? "Match over"
            : deployment
              ? waiting
                  ? "Waiting"
                  : "Formation"
              : waiting
                ? game.mode === "practice"
                    ? "CPU turn"
                    : "Their turn"
                : "Your turn";
    return (
        <div
            className={"match-ribbon-group" + (waiting ? " their-turn" : "")}
            role="status"
            aria-live="polite"
        >
            <div className="count-wing own-count">
                <Emblem name="blue" />
                <span>You</span>
                <strong>{turn.allies.length}</strong>
            </div>
            <div className="ribbon">
                <img src={art + "ribbon.webp"} alt="" draggable={false} />
                <strong>{label}</strong>
                {!deployment && (
                    <span>
                        Turn {Math.max(1, state.turn_number - (watching && turn.myTurn ? 1 : 0))}
                    </span>
                )}
            </div>
            <div className="count-wing rival-count">
                <strong>{deployment ? 6 : turn.enemies.length}</strong>
                <span>{theirName}</span>
                <Emblem name="red" />
            </div>
            {game.turn_due_at && (
                <Deadline
                    due={game.turn_due_at}
                    prefix={deployment ? "Lock" : "Play"}
                    live={!!state.matchmaking}
                    serverTime={game.server_time}
                    grace={state.matchmaking?.grace}
                />
            )}
        </div>
    );
}

export function Gilt({ children, className = "" }: { children: ReactNode; className?: string }) {
    return (
        <div className={"gilt " + className}>
            {children}
            <i className="gold-stud nw" aria-hidden="true" />
            <i className="gold-stud ne" aria-hidden="true" />
            <i className="gold-stud se" aria-hidden="true" />
            <i className="gold-stud sw" aria-hidden="true" />
        </div>
    );
}
