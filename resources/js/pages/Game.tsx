import { Head, Link, usePage } from "@inertiajs/react";
import { useEffect, useEffectEvent, useState } from "react";
import {
    Bars3Icon,
    QuestionMarkCircleIcon,
    SpeakerWaveIcon,
    SpeakerXMarkIcon,
    XMarkIcon,
} from "@heroicons/react/20/solid";
import { Emblem, Gilt, Panorama, TurnBanner, Wordmark } from "../court/Art";
import Board from "../court/Board";
import Orders from "../court/Orders";
import Panels, { type Modal, type Preferences } from "../court/Panels";
import Prepare, { Result } from "../court/Prepare";
import { useMatch } from "../court/useMatch";
import { api } from "../api";
import Study, { type Exercise } from "../court/Study";
import { getTurn, isHere, type Intent, type Square } from "../court/turn";
import { sound, unlockSound } from "../court/sound";
import type { Facing, Game as Match, Shared, Unit } from "../types";
import "../../css/court.css";

function preferences(): Preferences {
    const defaults = { sound: true, coordinates: false, facing: false };
    try {
        return { ...defaults, ...JSON.parse(localStorage.getItem("wondrous.court") ?? "{}") };
    } catch {
        return defaults;
    }
}

export default function Game() {
    const { game, auth, catalog, status_catalog } = usePage<Shared & { game: Match | null }>().props;
    if (!game) {
        return (
            <main className="court preparation">
                <Head title="Match unavailable" />
                <Panorama />
                <header className="match-top">
                    <Wordmark />
                </header>
                <Gilt className="invite-sheet">
                    <Emblem name="end" />
                    <h1>Match unavailable</h1>
                    <p>This link may be out of date or the match may already be full.</p>
                    <Link className="game-button go" href="/">
                        Back to lobby
                    </Link>
                </Gilt>
            </main>
        );
    }
    return (
        <MatchPage
            key={game.id}
            initial={game}
            guest={!auth.user}
            viewer={auth.user?.id ?? game.state.host_id}
            catalog={catalog}
            facts={status_catalog}
        />
    );
}

function MatchPage({
    initial,
    guest,
    viewer,
    catalog,
    facts,
}: {
    initial: Match;
    guest: boolean;
    viewer: number;
    catalog: Shared["catalog"];
    facts: Shared["status_catalog"];
}) {
    const {
        game,
        command,
        playback,
        finishAnimation,
        syncing,
        unavailable,
        error,
        clearError,
        locked,
        mine,
    } = useMatch(initial, viewer, guest);
    const { state } = game;
    const [prefs, setPrefs] = useState(preferences);
    const [modal, open] = useState<Modal>(null);
    const [aim, setAim] = useState<Square | null>(null);
    const [previewFacing, preview] = useState<Facing>();
    const [selected, select] = useState<string | null>(null);
    const [intent, setIntent] = useState<Intent | null>(null);
    const watching = !!playback?.opponent;
    const turn = getTurn(game, catalog, viewer, selected, intent, watching);
    const { piece, step } = turn;
    const finished = state.phase === "finished";
    const beforeBattle = finished && !playback && state.turn_number === 0;
    const preparation = state.phase === "lobby" || state.phase === "draft" || beforeBattle;
    const [lesson, setLesson] = useState<Exercise | null>(null);
    const [studying, study] = useState(false);
    useEffect(() => {
        study(false);
        setLesson(null);
        if (!finished || state.finish_reason !== "elimination" || state.winner_id === viewer) return;
        const controller = new AbortController();
        const url = guest
            ? "/practice/lesson?id=" + encodeURIComponent(game.id)
            : "/games/" + game.code + "/lesson";
        void api
            .get<{ lesson: Exercise | null }>(url, { signal: controller.signal })
            .then(({ data }) => {
                if (!controller.signal.aborted) setLesson(data.lesson);
            })
            .catch(() => {
                /* An optional puzzle must never block the result or replay. */
            });
        return () => controller.abort();
    }, [game.id, game.code, viewer, guest, finished, state.finish_reason, state.winner_id]);
    function toggle(key: keyof Preferences) {
        const next = { ...prefs, [key]: !prefs[key] };
        setPrefs(next);
        if (key === "sound") {
            unlockSound(next.sound);
            sound("select");
        }
        try {
            localStorage.setItem("wondrous.court", JSON.stringify(next));
        } catch {
            /* Optional. */
        }
    }

    useEffect(() => {
        select(null);
        setIntent(null);
        setAim(null);
        open(null);
    }, [game.id, state.phase, state.turn_number]);
    useEffect(() => {
        setIntent(null);
        setAim(null);
        preview(undefined);
    }, [game.version]);
    useEffect(() => {
        if (finished && !playback) sound(state.winner_id === viewer ? "victory" : "loss");
    }, [finished, playback, viewer, state.winner_id]);

    const inspect = (unit: Unit) => open({ inspect: unit.id });
    function choose(unit: Unit) {
        sound("select");
        select(unit.id);
        setAim(null);
        setIntent(null);
        clearError();
    }
    function change(mode: Intent) {
        if (locked) return;
        setAim(null);
        setIntent(mode);
        sound("select");
    }
    function play(at: Square, unit?: Unit) {
        if (locked) return;
        if (step === "deploy" && piece && (viewer === state.host_id ? at.y >= 6 : at.y < 2)) {
            if (unit?.id === piece.id) select(null);
            else
                void command("deploy", { unit_id: piece.id, ...at }).then((ok) => {
                    if (ok) select(null);
                });
            return;
        }
        if (unit) {
            if (piece && turn.targets.some((t) => t.target_id === unit.id)) {
                void command(step, { unit_id: piece.id, target_id: unit.id });
            } else if (unit.id === piece?.id) {
                inspect(unit);
            } else if (turn.ready.includes(unit)) {
                choose(unit);
            } else {
                inspect(unit);
            }
            return;
        }
        if (piece && step === "move" && turn.moves.some((m) => isHere(m, at))) {
            void command("move", { unit_id: piece.id, ...at });
        }
    }
    function end() {
        if (locked || !turn.myTurn || state.phase !== "battle") return;
        if (!state.acted && step !== "end") open("pass");
        else void command("end_turn");
    }
    function faceAndFinish(direction: Facing) {
        if (locked || !turn.canFinishFacing || !piece) return;
        void command("end_turn", { unit_id: piece.id, facing: direction });
    }
    const undo = () => {
        if (state.move_origin && piece) void command("undo_move", { unit_id: piece.id });
    };
    const handOver = useEffectEvent(() => {
        if (turn.forcedPass && !document.hidden && !modal && !locked && !error) end();
    });
    const passing = turn.forcedPass && !modal && !locked && !error;
    useEffect(() => {
        if (!passing) return;
        let timer: number;
        const schedule = () => {
            window.clearTimeout(timer);
            if (!document.hidden) timer = window.setTimeout(handOver, 1850);
        };
        schedule();
        document.addEventListener("visibilitychange", schedule);
        return () => {
            window.clearTimeout(timer);
            document.removeEventListener("visibilitychange", schedule);
        };
    }, [passing, game.id, game.version]);

    useEffect(() => {
        const shortcuts = (event: KeyboardEvent) => {
            if (
                event.altKey ||
                event.metaKey ||
                event.ctrlKey ||
                event.repeat ||
                event.isComposing ||
                studying ||
                modal ||
                (event.target instanceof HTMLElement &&
                    event.target.closest("input,textarea,select,[role=dialog],[contenteditable=true]"))
            )
                return;
            if (event.key === "Escape") {
                if (intent) setIntent(null);
                else open("menu");
                return;
            }
            if (event.key === "?") open("help");
            if (locked || state.phase !== "battle" || !turn.myTurn) return;
            switch (event.key.toLowerCase()) {
                case "a":
                    if (turn.canAttack) change("attack");
                    break;
                case "s":
                    if (turn.canCast) change("skill");
                    break;
                case "m":
                    if (turn.canMove) change("move");
                    break;
                case "z":
                    undo();
                    break;
                case "e":
                    end();
                    break;
            }
        };
        window.addEventListener("keydown", shortcuts);
        return () => window.removeEventListener("keydown", shortcuts);
    });
    if (studying && lesson) {
        return <Study lesson={lesson} close={() => study(false)} />;
    }
    const result =
        finished && !playback ? (
            <Result
                tryTurn={lesson ? () => study(true) : undefined}
                game={game}
                viewer={viewer}
                command={command}
                guest={guest}
                locked={locked}
                catalog={catalog}
            />
        ) : null;
    return (
        <main
            className={preparation ? "court preparation" : "court in-match"}
            onPointerDownCapture={() => unlockSound(prefs.sound)}
            onKeyDownCapture={() => unlockSound(prefs.sound)}
        >
            <Head title={game.name} />
            <Panorama />
            <header className="match-top">
                <Wordmark />
                {!preparation && (
                    <TurnBanner game={game} viewer={viewer} turn={turn} watching={watching} />
                )}
                <nav aria-label="Game" className="match-tools">
                    <button
                        type="button"
                        className="round-key sound-switch"
                        onClick={() => toggle("sound")}
                        aria-label={prefs.sound ? "Mute sounds" : "Enable sounds"}
                        aria-pressed={prefs.sound}
                    >
                        {prefs.sound ? <SpeakerWaveIcon /> : <SpeakerXMarkIcon />}
                    </button>
                    <button
                        type="button"
                        className="round-key"
                        aria-label="How to play"
                        title="How to play"
                        onClick={() => open("help")}
                    >
                        <QuestionMarkCircleIcon />
                    </button>
                    <button
                        type="button"
                        className="round-key"
                        aria-label="Game menu"
                        title="Game menu"
                        onClick={() => open("menu")}
                    >
                        <Bars3Icon />
                    </button>
                    <Link href={guest ? "/login" : "/"} className="game-link">
                        {guest ? "Sign in" : "Lobby"}
                    </Link>
                </nav>
            </header>
            {unavailable ? (
                <div className="match-error" role="alert">
                    {mine
                        ? "This board is no longer available in this session."
                        : "This invitation is no longer open."}
                    <Link className="game-link" href="/">
                        Go home
                    </Link>
                </div>
            ) : (
                (syncing || error) && (
                    <div className="match-error" role="alert">
                        {syncing ? "Reconnecting to your board…" : error}
                        {!syncing && (
                            <button type="button" aria-label="Dismiss error" onClick={clearError}>
                                <XMarkIcon />
                            </button>
                        )}
                    </div>
                )
            )}
            {beforeBattle ? (
                result
            ) : preparation ? (
                <Prepare
                    game={game}
                    viewer={viewer}
                    catalog={catalog}
                    command={command}
                    locked={locked}
                    mine={mine}
                />
            ) : (
                <div className="play-space">
                    <Board
                        game={game}
                        turn={turn}
                        catalog={catalog}
                        viewer={viewer}
                        aim={aim}
                        setAim={setAim}
                        locked={locked}
                        play={play}
                        playback={playback}
                        finish={finishAnimation}
                        coordinates={prefs.coordinates}
                        previewFacing={turn.canFinishFacing && !modal ? previewFacing : undefined}
                        showFacing={prefs.facing || game.lesson?.step === 3 || modal === "face"}
                    />
                    <Orders
                        game={game}
                        viewer={viewer}
                        turn={turn}
                        catalog={catalog}
                        aim={aim}
                        watching={watching}
                        locked={locked}
                        change={change}
                        end={end}
                        undo={undo}
                        face={() => open("face")}
                        faceAndFinish={faceAndFinish}
                        preview={preview}
                        inspect={inspect}
                        choose={choose}
                        deploy={() => void command("ready")}
                    >
                        {result}
                    </Orders>
                </div>
            )}
            <Panels
                game={game}
                guest={guest}
                viewer={viewer}
                selected={piece?.id}
                catalog={catalog}
                facts={facts}
                modal={modal}
                open={open}
                preferences={prefs}
                toggle={toggle}
                command={command}
                locked={locked}
                mine={mine}
            />
        </main>
    );
}
