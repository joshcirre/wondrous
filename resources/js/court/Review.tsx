import { Head, Link } from "@inertiajs/react";
import {
    BackwardIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    ForwardIcon,
    PauseIcon,
    PlayIcon,
    ArrowPathRoundedSquareIcon,
    CubeIcon,
    ArrowLeftIcon,
} from "@heroicons/react/20/solid";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { Panorama, Gilt, Wordmark, Emblem, art, portrait } from "./Art";
import { Inspect, Overlay } from "./Panels";
import { makePlayback, type Playback } from "./useMatch";
import { getTurn, type Square } from "./turn";
import { lineup } from "./formation";
import type { Catalog, Game, State, StatusCatalog, Unit } from "../types";
import Board from "./Board";
import "../../css/court.css";
import "../../css/review.css";

interface ReviewProps {
    game: Game;
    catalog: Catalog;
    facts?: StatusCatalog;
    actor: string;
    title: string;
    action: string;
    index: number;
    length: number;
    boundaries: number[];
    playing: boolean;
    perspective: number;
    speed: number;
    log: State["log"];
    seek: (i: number) => void;
    togglePlayback: () => void;
    setSpeed: (v: number) => void;
    setPerspective: (id: number) => void;
    detailed: () => void;
}

// A frame is a recorded snapshot. There are no actions, sockets, or live requests in review.
export default function Review({
    game,
    catalog,
    facts,
    actor,
    title,
    action,
    index,
    length,
    boundaries,
    playing,
    perspective,
    speed,
    log,
    seek,
    togglePlayback,
    setSpeed,
    setPerspective,
    detailed,
}: ReviewProps) {
    const { state } = game;
    const turn = getTurn(game, catalog, perspective, null, null, true);
    const [aim, setAim] = useState<Square | null>(null);
    const [inspecting, inspect] = useState<Unit>();
    const [playback, animate] = useState<Playback | null>(null);
    const previous = useRef(game);
    const finish = useCallback(() => animate(null), []);
    useLayoutEffect(() => {
        const before = previous.current;
        previous.current = game;
        if (before.version + 1 === game.version && state.units.length) {
            animate(makePlayback(before, game, state.events ?? [], perspective, speed));
        } else animate(null);
        inspect(undefined);
        setAim(null);
    }, [game.version, perspective]);
    const event = state.events?.find((e) => "unit_id" in e);
    const unit = event && state.units.find((u) => u.id === event.unit_id);
    const other = game.state.players.find((p) => p.id !== perspective);
    const before = boundaries.filter((i) => i < index).at(-1);
    const after = boundaries.find((i) => i > index);
    const guard =
        event?.type === "face" && unit
            ? catalog[unit.character_id].name + " faces " + event.to + "."
            : undefined;
    const outcome =
        guard ||
        log.at(-1)?.text ||
        (state.phase === "battle"
            ? state.players.find((p) => p.id === state.turn_player_id)?.name + " to play."
            : actor);
    function examine(unit: Unit) {
        if (playing) togglePlayback();
        inspect(unit);
    }
    return (
        <main className="court review-scene">
            <Head title={"Replay · " + game.name} />
            <Panorama />
            <header className="match-top">
                <Wordmark />
                <div className="review-title">
                    <h1>Replay</h1>
                    <span>{title}</span>
                </div>
                <nav className="match-tools" aria-label="Replay">
                    <button
                        type="button"
                        title="Detailed 3D review"
                        aria-label="Detailed 3D review"
                        className="round-key"
                        onClick={detailed}
                    >
                        <CubeIcon />
                    </button>
                    <Link
                        href={"/games/" + game.code}
                        className="round-key"
                        title="Match result"
                        aria-label="Match result"
                    >
                        <ArrowLeftIcon />
                    </Link>
                </nav>
            </header>
            <div className="play-space">
                {state.units.length ? (
                    <Board
                        game={game}
                        viewer={perspective}
                        turn={turn}
                        catalog={catalog}
                        locked={false}
                        coordinates
                        showFacing
                        playback={playback}
                        finish={finish}
                        aim={aim}
                        setAim={setAim}
                        play={(_, unit) => {
                            if (unit) examine(unit);
                        }}
                        quiet
                    />
                ) : (
                    <Gilt className="review-lineups">
                        {state.players.map((p) => (
                            <div key={p.id}>
                                <h2>{p.name}</h2>
                                <div>
                                    {lineup(state, p.id).pieces.map((id, slot) => (
                                        <img
                                            key={slot}
                                            alt={catalog[id].name}
                                            src={
                                                art +
                                                "pieces/" +
                                                (p.id === perspective ? "" : "red-") +
                                                id +
                                                ".webp"
                                            }
                                        />
                                    ))}
                                </div>
                            </div>
                        ))}
                    </Gilt>
                )}
                <aside className="orders" aria-label="Replay controls">
                    <Gilt className="review-action">
                        {unit ? (
                            <img
                                className="review-portrait"
                                alt=""
                                src={portrait(unit.character_id, unit.owner_id !== perspective)}
                            />
                        ) : (
                            <Emblem name={state.phase === "finished" ? "crown" : "scroll"} />
                        )}
                        <div aria-live="polite">
                            <small>{actor}</small>
                            <h2>{action}</h2>
                            {outcome !== actor && <p>{outcome}</p>}
                        </div>
                    </Gilt>
                    <Gilt className="review-player">
                        <label>
                            Action {index + 1} of {length}
                            <input
                                type="range"
                                aria-label="Replay position"
                                min={0}
                                max={length - 1}
                                value={index}
                                onChange={(e) => seek(Number(e.target.value))}
                            />
                        </label>
                        <div className="review-controls">
                            <button
                                type="button"
                                aria-label="First action"
                                disabled={!index}
                                onClick={() => seek(0)}
                            >
                                <BackwardIcon />
                            </button>
                            <button
                                type="button"
                                aria-label="Previous action"
                                disabled={!index}
                                onClick={() => seek(index - 1)}
                            >
                                <ChevronLeftIcon />
                            </button>
                            <button
                                type="button"
                                className="game-button go"
                                disabled={length < 2}
                                onClick={togglePlayback}
                            >
                                {playing ? <PauseIcon /> : <PlayIcon />}
                                {playing ? "Pause" : "Play"}
                            </button>
                            <button
                                type="button"
                                aria-label="Next action"
                                disabled={index === length - 1}
                                onClick={() => seek(index + 1)}
                            >
                                <ChevronRightIcon />
                            </button>
                            <button
                                type="button"
                                aria-label="Last action"
                                disabled={index === length - 1}
                                onClick={() => seek(length - 1)}
                            >
                                <ForwardIcon />
                            </button>
                        </div>
                        <div className="review-options">
                            <button
                                type="button"
                                disabled={before === undefined}
                                onClick={() => seek(before!)}
                            >
                                Previous turn
                            </button>
                            <button
                                type="button"
                                disabled={after === undefined}
                                onClick={() => seek(after!)}
                            >
                                Next turn
                            </button>
                            <button
                                type="button"
                                disabled={!other}
                                onClick={() => setPerspective(other!.id)}
                                aria-label="Switch perspective"
                                title="Switch perspective"
                            >
                                <ArrowPathRoundedSquareIcon />
                                Flip
                            </button>
                            <button
                                type="button"
                                aria-label={"Speed " + speed + "×"}
                                title="Playback speed"
                                onClick={() => setSpeed(speed === 4 ? 0.5 : speed * 2)}
                            >
                                {speed}×
                            </button>
                        </div>
                    </Gilt>
                </aside>
            </div>
            {inspecting && (
                <Overlay label={catalog[inspecting.character_id].name} close={() => inspect(undefined)}>
                    <Inspect
                        unit={inspecting}
                        catalog={catalog}
                        facts={facts}
                        mine={perspective === inspecting.owner_id}
                        flipped={perspective !== state.host_id}
                        active={state.active_unit_id === inspecting.id}
                    />
                </Overlay>
            )}
        </main>
    );
}
