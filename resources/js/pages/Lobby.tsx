import { Head, Link, router, usePage } from "@inertiajs/react";
import { useEffect, useState } from "react";
import { ArrowRightIcon, ChevronRightIcon, LockClosedIcon } from "@heroicons/react/20/solid";
import { ArenaHeader } from "../components/Shell";
import Deadline from "../components/Deadline";
import { api, errorMessage, subscribe } from "../api";
import { Emblem, Gilt, Panorama, art } from "../court/Art";
import { Overlay } from "../court/Panels";
import { QueueDuel, duration, useQueue, useSearchSeconds } from "../court/Queue";
import type { Shared, Game, State } from "../types";

type Active = Pick<Game, "code" | "name" | "mode" | "time_control" | "turn_due_at" | "server_time"> &
    Pick<State, "phase" | "turn_player_id" | "players" | "ready">;
type LobbyProps = Shared & {
    first_match_available: boolean;
    active: string | null;
    active_games: Active[];
    recent: (Pick<Game, "name" | "code"> & { won: boolean; draw?: boolean })[];
};
type Panel = "games" | "friend" | "solo" | "unlock";

function needsPlay(board: Active, id: number) {
    return board.phase === "deployment" ? !board.ready.includes(id) : board.turn_player_id === id;
}

function Searching({
    practice,
    play,
    disabled,
}: {
    practice?: Active;
    play: () => void;
    disabled: boolean;
}) {
    const { ticket, cancel, notice, busy } = useQueue();
    const { auth } = usePage<Shared>().props;
    const seconds = useSearchSeconds(ticket!);
    const rematch = ticket!.pool === "rematch";
    const ranked = ticket!.pool === "ranked";
    return (
        <>
            <h1 aria-live="polite">
                {rematch ? "Rematch requested" : ticket!.proposal ? "Match found!" : "Finding a match"}
            </h1>
            <QueueDuel avatar={auth.user!.avatar_character_id} ready={!!ticket!.proposal} />
            <div className="search-details">
                <strong>
                    {rematch ? "Friendly rematch" : ranked ? "Ranked" : "Casual"} ·{" "}
                    <time>{duration(seconds)}</time>
                </strong>
                <p>
                    {notice ||
                        (rematch
                            ? "Waiting for the other player."
                            : ranked
                              ? "Looking within " + ticket!.range + " Elo."
                              : "Looking for another player.")}
                </p>
            </div>
            <button className="game-button" type="button" onClick={() => void cancel()} disabled={busy}>
                Cancel search
            </button>
            {!rematch &&
                (seconds >= 30 ? (
                    <button type="button" disabled={disabled} className="switch-mode" onClick={play}>
                        {practice ? "Resume practice" : "Play the computer"} while you wait
                    </button>
                ) : (
                    <Link className="switch-mode" href="/tactics">
                        Try a puzzle while you wait
                    </Link>
                ))}
        </>
    );
}

export default function Lobby() {
    const {
        auth,
        active,
        active_games,
        recent,
        first_match_available,
        progression,
        flash,
        placements,
    } = usePage<LobbyProps>().props;
    const user = auth.user!;
    const unlocks = progression!.unlocks;
    const queue = useQueue();
    const [ranked, setRanked] = useState(
        () => unlocks.ranked && new URLSearchParams(window.location.search).get("mode") === "ranked",
    );
    const [letters, setLetters] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [code, setCode] = useState("");
    const [panel, setPanel] = useState<Panel | null>(null);
    const [reduced, setReduced] = useState(false);
    const [name, setName] = useState(user.name + "’s duel");
    const searching = !!queue.ticket;
    useEffect(() => {
        if (searching) return;
        const refresh = () => {
            if (!document.hidden)
                router.reload({
                    only: [
                        "active",
                        "active_games",
                        "recent",
                        "first_match_available",
                        "auth",
                        "progression",
                    ],
                });
        };
        const leave = subscribe("lobby", refresh);
        const timer = window.setInterval(refresh, 15000);
        document.addEventListener("visibilitychange", refresh);
        return () => {
            leave?.();
            window.clearInterval(timer);
            document.removeEventListener("visibilitychange", refresh);
        };
    }, [searching]);
    const ongoing = [...active_games].sort(
        (a, b) =>
            Number(needsPlay(b, user.id)) - Number(needsPlay(a, user.id)) ||
            (a.turn_due_at || "z").localeCompare(b.turn_due_at || "z"),
    );
    const practice = ongoing.find((g) => g.mode === "practice");
    const live = ongoing.find((g) => g.code === active);
    const waiting = ongoing.filter(
        (g) => g.time_control === "correspondence" && needsPlay(g, user.id),
    ).length;
    function show(which: Panel | null) {
        setError("");
        setPanel(which);
    }
    function visit(key: string) {
        router.visit("/games/" + key, { onFinish: () => setBusy(false) });
    }
    async function create(which: "guided" | "practice" | "friend") {
        if (busy) return;
        if (practice && which !== "friend") return visit(practice.code);
        setBusy(true);
        setError("");
        const guided = which === "guided";
        try {
            const { data } = await api.post<{ code: string }>(
                "/games",
                which === "friend"
                    ? {
                          name: name.trim(),
                          ranked: false,
                          time_control: letters ? "correspondence" : "live",
                          reduced_board: reduced,
                      }
                    : {
                          name: guided ? "First match" : "The Sunlit Glade",
                          mode: "practice",
                          ranked: false,
                          reduced_board: guided || reduced,
                          ...(guided && { scenario: "first_match" }),
                      },
            );
            visit(data.code);
        } catch (e) {
            setBusy(false);
            setError(errorMessage(e));
        }
    }
    async function join() {
        const key = code.trim().toUpperCase();
        if (busy || !key) return;
        setBusy(true);
        setError("");
        try {
            await api.get("/games/" + encodeURIComponent(key) + "/state");
            visit(key);
        } catch {
            setError("Couldn’t find an open match. Check the six-character code.");
            setBusy(false);
        }
    }
    const close = () => show(null);
    const settings = (
        <label className="entry-check">
            <input type="checkbox" checked={reduced} onChange={(e) => setReduced(e.target.checked)} />
            Introduce specials on turn four or after a miss
        </label>
    );
    const message = error && (
        <p role="alert" className="entry-errors">
            {error}
        </p>
    );
    const practiceLabel = first_match_available ? "Play first match" : "Play the computer";
    function play() {
        void create(first_match_available ? "guided" : "practice");
    }
    return (
        <div className="realm arena-scene">
            <Head title="Lobby" />
            <Panorama />
            <ArenaHeader />
            <main className="arena-home">
                <div className="arena-party">
                    <img src={art + "party.webp"} className="party-art" alt="" draggable={false} />
                </div>
                <Gilt className="play-menu lobby-menu">
                    {flash?.message && <p role="status">{flash.message}</p>}
                    {!panel && message}
                    {queue.error && (
                        <p role="alert" className="entry-errors">
                            {queue.error}
                        </p>
                    )}
                    {searching ? (
                        <Searching play={play} practice={practice} disabled={busy} />
                    ) : (
                        <>
                            {live ? (
                                <>
                                    <h1>{live.phase === "lobby" ? "Invitation ready" : live.name}</h1>
                                    <p>
                                        {live.phase === "lobby"
                                            ? "Share your private link with a friend."
                                            : needsPlay(live, user.id)
                                              ? "Your turn"
                                              : "Opponent’s turn"}
                                    </p>
                                    <Deadline
                                        due={live.turn_due_at}
                                        serverTime={live.server_time}
                                        live={live.time_control === "live"}
                                    />
                                    <Link className="game-button go" href={"/games/" + live.code}>
                                        <Emblem name="end" />
                                        {live.phase === "lobby" ? "View invitation" : "Resume match"}
                                    </Link>
                                </>
                            ) : (
                                <>
                                    <h1 className="lobby-heading">Lobby</h1>
                                    <div className="pool-options" role="group" aria-label="Match type">
                                        <button
                                            type="button"
                                            aria-pressed={!ranked}
                                            onClick={() => setRanked(false)}
                                        >
                                            <Emblem name="blue" />
                                            Casual
                                        </button>
                                        <button
                                            type="button"
                                            aria-pressed={ranked}
                                            onClick={() =>
                                                unlocks.ranked ? setRanked(true) : show("unlock")
                                            }
                                        >
                                            {unlocks.ranked ? (
                                                <Emblem name="crown" />
                                            ) : (
                                                <LockClosedIcon />
                                            )}{" "}
                                            Ranked
                                        </button>
                                    </div>
                                    <p className="pool-description">
                                        {queue.notice ||
                                            (ranked
                                                ? user.rating +
                                                  " Elo" +
                                                  (user.ranked_games < placements
                                                      ? " · Placing " +
                                                        user.ranked_games +
                                                        "/" +
                                                        placements
                                                      : " · Ranked duel")
                                                : "2 Footmen + 4 champions · Unrated")}
                                    </p>
                                    <button
                                        type="button"
                                        disabled={queue.busy || busy}
                                        className="game-button go"
                                        onClick={() => void queue.search(ranked ? "ranked" : "casual")}
                                    >
                                        <Emblem name="attack" />
                                        Find match
                                    </button>
                                </>
                            )}
                            <div className="lobby-alternatives">
                                <button
                                    type="button"
                                    disabled={busy}
                                    className="game-button"
                                    onClick={() => show("friend")}
                                >
                                    <Emblem name="red" />
                                    Play a friend
                                </button>
                                {practice ? (
                                    <Link className="game-button" href={"/games/" + practice.code}>
                                        <Emblem name="move" />
                                        Resume practice
                                    </Link>
                                ) : (
                                    <button
                                        className="game-button"
                                        type="button"
                                        disabled={busy}
                                        onClick={play}
                                    >
                                        <Emblem name="move" />
                                        {practiceLabel}
                                    </button>
                                )}
                            </div>
                            <div className="lobby-links">
                                <Link href="/tactics">Puzzles</Link>
                                {!!(ongoing.length || recent.length) && (
                                    <button type="button" onClick={() => show("games")}>
                                        My matches{waiting > 0 && " (" + waiting + ")"}
                                    </button>
                                )}
                                {!practice && (
                                    <button type="button" onClick={() => show("solo")}>
                                        Practice options
                                    </button>
                                )}
                            </div>
                        </>
                    )}
                </Gilt>
            </main>
            {panel === "unlock" && (
                <Overlay label="Ranked duels" close={close}>
                    <p>{progression!.hints.ranked}</p>
                    <p>
                        Everyone starts at 1,000 Elo. An even match is worth 16 points. Quitting after
                        both players accept counts as a loss.
                    </p>
                    <button type="button" className="game-button go" onClick={close}>
                        Got it
                    </button>
                </Overlay>
            )}
            {panel === "friend" && (
                <Overlay label="Play a friend" close={close}>
                    <p>Private games leave your Elo unchanged.</p>
                    <form
                        className="entry-form"
                        onSubmit={(e) => {
                            e.preventDefault();
                            void create("friend");
                        }}
                    >
                        {unlocks.correspondence && (
                            <label>
                                Turn length
                                <select
                                    value={letters ? "day" : "live"}
                                    onChange={(e) => setLetters(e.target.value === "day")}
                                >
                                    <option value="live">Live · No timer</option>
                                    <option value="day">24 hours per turn</option>
                                </select>
                            </label>
                        )}
                        {live && !letters ? (
                            <Link className="game-button go" href={"/games/" + live.code}>
                                Return to live match
                            </Link>
                        ) : (
                            <>
                                <details>
                                    <summary>Match options</summary>
                                    <label>
                                        Match name
                                        <input
                                            name="name"
                                            value={name}
                                            required
                                            maxLength={60}
                                            onChange={(e) => setName(e.target.value)}
                                        />
                                    </label>
                                    {settings}
                                </details>
                                <button
                                    className="game-button go"
                                    disabled={busy || !name.trim()}
                                    type="submit"
                                >
                                    Create invitation
                                    <ArrowRightIcon />
                                </button>
                            </>
                        )}
                    </form>
                    <h3>Have a code?</h3>
                    <form
                        className="entry-form code-entry"
                        onSubmit={(e) => {
                            e.preventDefault();
                            void join();
                        }}
                    >
                        <input
                            aria-label="Invitation code"
                            value={code}
                            required
                            minLength={6}
                            maxLength={6}
                            pattern="[A-Za-z0-9]{6}"
                            placeholder="ABC123"
                            autoCapitalize="characters"
                            onChange={(e) => setCode(e.target.value.toUpperCase())}
                        />
                        <button
                            type="submit"
                            disabled={busy || code.trim().length !== 6}
                            className="game-button"
                        >
                            Join
                        </button>
                    </form>
                    {message}
                </Overlay>
            )}
            {panel === "solo" && (
                <Overlay label="Solo practice" close={close}>
                    <p>Practice saves automatically. Play at your own pace.</p>
                    {message}
                    <button
                        type="button"
                        disabled={busy}
                        className="game-button go"
                        onClick={() => void create("guided")}
                    >
                        Guided match
                    </button>
                    <p>
                        {unlocks.draft
                            ? "Two Footmen join your four champion picks."
                            : unlocks.formation
                              ? "Set your formation with the starter team."
                              : "Start with a ready-made team."}
                    </p>
                    {settings}
                    <button
                        type="button"
                        disabled={busy}
                        className="game-button"
                        onClick={() => void create("practice")}
                    >
                        Standard practice
                    </button>
                </Overlay>
            )}
            {panel === "games" && (
                <Overlay label="My matches" close={close}>
                    {!!ongoing.length && (
                        <div className="match-list">
                            {ongoing.map((g) => (
                                <Link key={g.code} href={"/games/" + g.code}>
                                    <span>
                                        {g.name}
                                        <small>
                                            {g.players.find((p) => p.id !== user.id)?.name ||
                                                "Waiting for a challenger"}
                                            {needsPlay(g, user.id) && " · Your turn"}
                                        </small>
                                        <Deadline
                                            due={g.turn_due_at}
                                            serverTime={g.server_time}
                                            live={g.time_control === "live"}
                                        />
                                    </span>
                                    <ChevronRightIcon />
                                </Link>
                            ))}
                        </div>
                    )}
                    {!!recent.length && (
                        <>
                            <h3>Recent results</h3>
                            <div className="match-list">
                                {recent.map((g) => (
                                    <Link key={g.code} href={"/games/" + g.code}>
                                        <span>
                                            {g.name}
                                            <small>
                                                {g.draw ? "Draw" : g.won ? "Victory" : "Defeat"}
                                            </small>
                                        </span>
                                        <ChevronRightIcon />
                                    </Link>
                                ))}
                            </div>
                        </>
                    )}
                    <Link href="/replays" className="game-button">
                        All replays
                    </Link>
                </Overlay>
            )}
        </div>
    );
}
