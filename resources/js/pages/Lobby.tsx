import { Head, Link, router, usePage } from "@inertiajs/react";
import { useEffect, useState } from "react";
import { ArrowRightIcon, ChevronRightIcon, PlusIcon } from "@heroicons/react/20/solid";
import { ArenaHeader } from "../components/Shell";
import Deadline from "../components/Deadline";
import { api, errorMessage, subscribe } from "../api";
import { Emblem, Gilt, Panorama, art } from "../court/Art";
import { Overlay } from "../court/Panels";
import type { Shared, Game, State } from "../types";

type OpenTable = Pick<Game, "code" | "name" | "time_control" | "ranked" | "created_at"> & {
    host: string;
};
type Active = Pick<Game, "code" | "name" | "mode" | "time_control" | "turn_due_at"> &
    Pick<State, "phase" | "turn_player_id" | "players" | "ready">;
type LobbyProps = Shared & {
    first_match_available: boolean;
    games: OpenTable[];
    active: string | null;
    active_games: Active[];
    recent: (Pick<Game, "name" | "code"> & { won: boolean; draw?: boolean })[];
};
type Panel = "games" | "multiplayer" | "host" | "solo";
type Mode = "ranked" | "friendly" | "correspondence";

function needsPlay(board: Active, id: number) {
    return board.phase === "deployment" ? !board.ready.includes(id) : board.turn_player_id === id;
}
function kind(board: OpenTable) {
    return board.time_control === "correspondence"
        ? "24 hours per turn"
        : board.ranked
          ? "Ranked"
          : "Friendly";
}

export default function Lobby() {
    const { auth, games, active, active_games, recent, first_match_available, progression, flash } =
        usePage<LobbyProps>().props;
    const user = auth.user!;
    const unlocks = progression!.unlocks;
    const [name, setName] = useState(user.name + "’s arena");
    const [mode, setMode] = useState<Mode>("friendly");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [code, setCode] = useState("");
    const [panel, setPanel] = useState<Panel | null>(null);
    const [reduced, setReduced] = useState(false);
    useEffect(() => {
        const refresh = () => {
            if (!document.hidden)
                router.reload({
                    only: [
                        "games",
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
        const timer = window.setInterval(refresh, 10000);
        document.addEventListener("visibilitychange", refresh);
        return () => {
            leave?.();
            window.clearInterval(timer);
            document.removeEventListener("visibilitychange", refresh);
        };
    }, []);
    const ongoing = [...active_games].sort(
        (a, b) =>
            Number(needsPlay(b, user.id)) - Number(needsPlay(a, user.id)) ||
            (a.turn_due_at || "z").localeCompare(b.turn_due_at || "z"),
    );
    const practice = ongoing.find((g) => g.mode === "practice");
    const next = ongoing.find((g) => needsPlay(g, user.id)) ?? practice ?? ongoing[0];
    const openGames = games.filter((g) => !ongoing.some((m) => m.code === g.code));
    const liveBlocked = active && mode !== "correspondence";
    function show(which: Panel | null) {
        setError("");
        setPanel(which);
    }
    function visit(key: string) {
        router.visit("/games/" + key, { onFinish: () => setBusy(false) });
    }
    async function create(which: "guided" | "practice" | "host") {
        if (busy) return;
        setBusy(true);
        setError("");
        const guided = which === "guided";
        try {
            const { data } = await api.post<{ code: string }>(
                "/games",
                which === "host"
                    ? {
                          name: name.trim(),
                          ranked: mode === "ranked",
                          time_control: mode === "correspondence" ? "correspondence" : "live",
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
    return (
        <div className="realm arena-scene">
            <Head title="Arena" />
            <Panorama />
            <ArenaHeader />
            <main className="arena-home">
                <div className="arena-party">
                    <img src={art + "party.webp"} className="party-art" alt="" draggable={false} />
                </div>
                <Gilt className="play-menu">
                    <h1>{next ? next.name : "The arena"}</h1>
                    <p>
                        {next
                            ? next.phase === "lobby"
                                ? "Waiting for a challenger"
                                : needsPlay(next, user.id)
                                  ? "Your turn"
                                  : "Opponent’s turn"
                            : first_match_available
                              ? "Learn as you play against the computer."
                              : "Command one champion each turn. Defeat all six to win."}
                    </p>
                    {next?.turn_due_at && <Deadline due={next.turn_due_at} />}
                    {flash?.message && <p role="status">{flash.message}</p>}
                    {!panel && message}
                    {next ? (
                        <Link className="game-button go" href={"/games/" + next.code}>
                            <Emblem name="end" />
                            {next.phase === "lobby"
                                ? "View invitation"
                                : next.mode === "practice"
                                  ? "Resume practice"
                                  : "Resume match"}
                            <ArrowRightIcon />
                        </Link>
                    ) : (
                        <button
                            type="button"
                            disabled={busy}
                            className="game-button go"
                            onClick={() => void create(first_match_available ? "guided" : "practice")}
                        >
                            <Emblem name="blue" />
                            {busy
                                ? "Starting…"
                                : first_match_available
                                  ? "Play first match"
                                  : "Play the computer"}
                            <ArrowRightIcon />
                        </button>
                    )}
                    {next && !practice && (
                        <button
                            type="button"
                            className="game-button"
                            disabled={busy}
                            onClick={() => void create(first_match_available ? "guided" : "practice")}
                        >
                            <Emblem name="blue" />
                            Play the computer
                        </button>
                    )}
                    <button className="game-button" type="button" onClick={() => show("multiplayer")}>
                        <Emblem name="attack" />
                        Multiplayer
                    </button>
                    {(ongoing.length > 1 || recent.length > 0) && (
                        <button type="button" className="game-button" onClick={() => show("games")}>
                            <Emblem name="scroll" />
                            My matches
                        </button>
                    )}
                    {!practice && (
                        <button type="button" className="switch-mode" onClick={() => show("solo")}>
                            Practice options
                        </button>
                    )}
                </Gilt>
            </main>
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
                            ? "Choose six champions, then set your formation."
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
            {panel === "multiplayer" && (
                <Overlay label="Multiplayer" close={close}>
                    <button type="button" className="game-button go" onClick={() => show("host")}>
                        <PlusIcon />
                        Host a match
                    </button>
                    <form
                        className="entry-form"
                        onSubmit={(e) => {
                            e.preventDefault();
                            void join();
                        }}
                    >
                        <label>
                            Join with a code
                            <span className="code-entry">
                                <input
                                    name="code"
                                    autoCapitalize="characters"
                                    autoComplete="off"
                                    spellCheck={false}
                                    maxLength={6}
                                    pattern="[a-zA-Z0-9]{6}"
                                    placeholder="ABC123"
                                    value={code}
                                    onChange={(e) => setCode(e.target.value.trim().toUpperCase())}
                                />
                                <button
                                    className="game-button"
                                    type="submit"
                                    disabled={code.length !== 6 || busy}
                                >
                                    Join
                                </button>
                            </span>
                        </label>
                        {message}
                    </form>
                    {openGames.length > 0 && (
                        <>
                            <h3>Open matches</h3>
                            <div className="match-list">
                                {openGames.map((g) => (
                                    <Link key={g.code} href={"/games/" + g.code}>
                                        <span>
                                            {g.name}
                                            <small>
                                                {g.host} · {kind(g)}
                                            </small>
                                        </span>
                                        <ChevronRightIcon />
                                    </Link>
                                ))}
                            </div>
                        </>
                    )}
                </Overlay>
            )}
            {panel === "host" && (
                <Overlay label="Host a match" close={close}>
                    <p>Open to other players. Share your invitation to play a friend.</p>
                    <form
                        className="entry-form"
                        onSubmit={(e) => {
                            e.preventDefault();
                            void create("host");
                        }}
                    >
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
                        {(unlocks.ranked || unlocks.correspondence) && (
                            <label>
                                Match type
                                <select value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
                                    <option value="friendly">Friendly · Live</option>
                                    {unlocks.ranked && <option value="ranked">Ranked · Live</option>}
                                    {unlocks.correspondence && (
                                        <option value="correspondence">
                                            Friendly · 24 hours per turn
                                        </option>
                                    )}
                                </select>
                            </label>
                        )}
                        {settings}
                        {message}
                        {liveBlocked ? (
                            <Link className="game-button go" href={"/games/" + active}>
                                Return to live match
                            </Link>
                        ) : (
                            <button
                                className="game-button go"
                                disabled={busy || !name.trim()}
                                type="submit"
                            >
                                Create invitation
                                <ArrowRightIcon />
                            </button>
                        )}
                    </form>
                    {!unlocks.ranked && <p>{progression!.hints.ranked}</p>}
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
                                        <Deadline due={g.turn_due_at} />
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
