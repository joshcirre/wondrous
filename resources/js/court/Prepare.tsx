import { useEffect, useState } from "react";
import { api, subscribe } from "../api";
import { ArrowRightIcon, CheckIcon, ClipboardIcon } from "@heroicons/react/20/solid";
import { Link } from "@inertiajs/react";
import type { Game, Catalog } from "../types";
import type { Command } from "./useMatch";
import { roles } from "./Orders";
import { art, Emblem, Gilt } from "./Art";
import { lineup } from "./formation";
import { useQueue } from "./Queue";
import Deadline from "../components/Deadline";

export default function Prepare({
    game,
    viewer,
    catalog,
    command,
    locked,
    mine,
}: {
    game: Game;
    viewer: number;
    catalog: Catalog;
    command: Command;
    locked: boolean;
    mine: boolean;
}) {
    const [copied, setCopied] = useState(false);
    const [codeOnly, setCodeOnly] = useState(false);
    const [pick, setPick] = useState("");
    const { state } = game;
    if (state.phase === "lobby")
        return (
            <Gilt className="invite-sheet">
                <Emblem name="attack" />
                <h1>{game.name}</h1>
                <p>
                    {game.ranked
                        ? "Ranked"
                        : game.time_control === "correspondence"
                          ? "24 hours per turn"
                          : "Friendly match"}{" "}
                    · {state.players[0].name}
                </p>
                {mine ? (
                    <>
                        <h2>Invite a friend</h2>
                        <p>Share this code or send the link. The draft starts when they join.</p>
                        <div className="invite-pin">{game.code}</div>
                        <button
                            className="game-button go"
                            type="button"
                            onClick={async () => {
                                try {
                                    await navigator.clipboard.writeText(
                                        window.location.origin + "/games/" + game.code,
                                    );
                                    setCopied(true);
                                } catch {
                                    setCodeOnly(true);
                                }
                            }}
                        >
                            {copied ? <CheckIcon /> : <ClipboardIcon />}
                            {copied ? "Link copied" : "Copy invitation"}
                        </button>
                        {codeOnly && (
                            <p role="status">Copy the address from your browser to share this match.</p>
                        )}
                    </>
                ) : (
                    <>
                        <p>
                            {state.rules?.footmen
                                ? "You each get two Footmen. Take turns picking four champions."
                                : "Take turns choosing six champions, then arrange your formation."}
                        </p>
                        <button
                            type="button"
                            className="game-button go"
                            disabled={locked}
                            onClick={() => void command("join")}
                        >
                            Join match <ArrowRightIcon />
                        </button>
                    </>
                )}
                <Link href="/">Back to lobby</Link>
            </Gilt>
        );

    const foe = state.players.find((p) => p.id !== viewer)!;
    const own = lineup(state, viewer);
    const opposing = lineup(state, foe.id);
    const complete = own.picks.length === own.limit;
    const choosing = state.turn_player_id === viewer;
    const offers = state.offers[viewer] ?? [];
    const chosen = offers.includes(pick) && catalog[pick];
    const practice = game.mode === "practice";
    function row({ pieces, fixed }: ReturnType<typeof lineup>, enemy: boolean) {
        return (
            <div className="lineup" role="group" aria-label={enemy ? "Their pieces" : "Your pieces"}>
                <Emblem name={enemy ? "red" : "blue"} />
                {Array.from({ length: 6 }, (_, i) => (
                    <div key={i} className={i < fixed ? "soldier-slot" : undefined}>
                        {pieces[i] ? (
                            <img
                                src={art + "pieces/" + (enemy ? "red-" : "") + pieces[i] + ".webp"}
                                alt={catalog[pieces[i]].name}
                                title={catalog[pieces[i]].name}
                            />
                        ) : (
                            <span>{i + 1 - fixed}</span>
                        )}
                    </div>
                ))}
            </div>
        );
    }
    return (
        <Gilt className="prepare-sheet">
            <div className="prepare-intro" role="status">
                <h1>{choosing ? "Pick a champion" : foe.name + " is picking"}</h1>
                <p>
                    {complete
                        ? "Your team is ready."
                        : choosing
                          ? "Pick " + (own.picks.length + 1) + " of " + own.limit
                          : "Plan your next pick."}
                    {!!own.fixed && !complete && " · Two Footmen included"}
                </p>
                <Deadline
                    due={game.turn_due_at}
                    prefix="Pick"
                    live={!!state.matchmaking}
                    serverTime={game.server_time}
                    grace={state.matchmaking?.grace}
                />
            </div>
            <div className="lineups">
                {row(own, false)}
                {row(opposing, true)}
            </div>
            {complete ? (
                <p className="team-ready">Arrange your pieces after their last pick.</p>
            ) : (
                <>
                    <div className={"picks" + (practice ? " wide-picks" : "")}>
                        {offers.map((id) => (
                            <button
                                key={id}
                                type="button"
                                aria-pressed={id === pick}
                                disabled={locked}
                                onClick={() => setPick(id)}
                            >
                                <img alt="" src={art + "heroes/" + id + ".webp"} />
                                <strong>{catalog[id].name}</strong>
                                <small>{catalog[id].role}</small>
                            </button>
                        ))}
                    </div>
                    <div className="pick-foot">
                        {chosen && chosen.skill ? (
                            <div>
                                <h3>{roles[chosen.id]}</h3>
                                <p>
                                    <b>{chosen.skill.name}</b> · {chosen.skill.description}
                                </p>
                                <p>
                                    {chosen.hp} HP · Move {chosen.move} · Range {chosen.range} · Attack{" "}
                                    {chosen.attack}
                                </p>
                            </div>
                        ) : (
                            <p>Select a portrait to see what the champion does.</p>
                        )}
                        <button
                            type="button"
                            className="game-button go"
                            disabled={!choosing || !chosen || locked}
                            onClick={() =>
                                void command("draft", { character_id: pick }).then((ok) => {
                                    if (ok) setPick("");
                                })
                            }
                        >
                            {!choosing ? "Their pick" : chosen ? "Pick " + chosen.name : "Choose a champion"}
                            <ArrowRightIcon />
                        </button>
                    </div>
                </>
            )}
        </Gilt>
    );
}

function Rematch({ game, viewer }: { game: Game; viewer: number }) {
    const queue = useQueue();
    const [invited, setInvited] = useState(false);
    const other = game.state.players.find((p) => p.id !== viewer);
    useEffect(() => {
        if (queue.ticket) return;
        let sequence = 0;
        const check = async () => {
            if (document.hidden) return;
            const request = ++sequence;
            try {
                const { data } = await api.get<{ invited: boolean }>(
                    "/games/" + game.code + "/rematch",
                    { timeout: 4000 },
                );
                if (sequence === request) setInvited(data.invited);
            } catch {
                if (sequence === request) setInvited(false);
            }
        };
        const leave = subscribe("game." + game.id, check, check);
        const timer = window.setInterval(check, 5000);
        document.addEventListener("visibilitychange", check);
        void check();
        return () => {
            sequence++;
            leave?.();
            window.clearInterval(timer);
            document.removeEventListener("visibilitychange", check);
        };
    }, [game.id, game.code, queue.ticket?.id]);
    return (
        <div className="play-again">
            {queue.ticket ? (
                <>
                    <p role="status">
                        {queue.ticket.pool === "rematch"
                            ? "Waiting for your opponent…"
                            : "Finding a match…"}
                    </p>
                    <button
                        type="button"
                        disabled={queue.busy}
                        onClick={() => void queue.cancel()}
                        className="quiet-cancel"
                    >
                        Cancel search
                    </button>
                </>
            ) : (
                <>
                    {invited && <p role="status">{other?.name} wants a rematch.</p>}
                    <button
                        type="button"
                        disabled={queue.busy}
                        className={"game-button" + (invited ? " sun" : "")}
                        onClick={() => void queue.search("rematch", game.code)}
                    >
                        {invited ? "Accept rematch" : "Rematch"}
                    </button>
                    <p>Swap sides · Same offers · Unrated</p>
                </>
            )}
            {queue.error && <p role="alert">{queue.error}</p>}
        </div>
    );
}

export function Result({
    tryTurn,
    game,
    viewer,
    command,
    guest,
    locked,
    catalog,
}: {
    game: Game;
    viewer: number;
    command: Command;
    guest: boolean;
    tryTurn?: () => void;
    locked: boolean;
    catalog: Catalog;
}) {
    const { state } = game;
    const won = state.winner_id === viewer;
    const practice = game.mode === "practice";
    const reward = state.rewards?.[viewer];
    const loans = state.reward_candidates[viewer] ?? [];
    const ended = state.finish_reason === "resign" && (practice || state.winner_id == null);
    return (
        <Gilt className={"result-sheet" + (won ? " victorious" : "")}>
            <div className="result-title" role="status">
                {ended || state.winner_id == null ? (
                    <Emblem name="end" />
                ) : (
                    <img
                        className="result-art"
                        alt=""
                        src={art + (won ? "victory" : "defeat") + ".webp"}
                    />
                )}
                <h1>
                    {state.winner_id == null
                        ? state.finish_reason === "resign"
                            ? "Invitation cancelled"
                            : "Draw"
                        : won
                          ? "Victory!"
                          : ended
                            ? "Practice ended"
                            : "Defeat"}
                </h1>
            </div>
            {state.deciding?.text && (
                <p>
                    {state.finish_reason === "elimination" && (
                        <strong className="result-highlight">Turning point</strong>
                    )}
                    {state.deciding.text}
                </p>
            )}
            {state.finish_reason === "elimination" && state.deciding?.lesson && (
                <p>{state.deciding.lesson.text}</p>
            )}
            {tryTurn && (
                <button className="game-button sun" type="button" onClick={tryTurn}>
                    <Emblem name="compass" />
                    Try that turn
                </button>
            )}
            {!practice && reward && (!!reward.currency || game.ranked) && (
                <div className="duel-reward">
                    {game.ranked && (
                        <strong>
                            {reward.rating !== undefined && reward.rating + " Elo · "}
                            {reward.rating_delta > 0 ? "+" : ""}
                            {reward.rating_delta}
                            {reward.rating === undefined && " Elo"}
                        </strong>
                    )}
                    {reward.currency > 0 && (
                        <span>
                            <Emblem name="crown" />+{reward.currency} crowns
                        </span>
                    )}
                </div>
            )}
            {!practice && game.time_control === "live" && state.players.length === 2 && (
                <Rematch game={game} viewer={viewer} />
            )}
            {!practice &&
                won &&
                state.turn_number >= 9 &&
                !!loans.length &&
                (game.reward_claimed ? (
                    <p>Champion claimed</p>
                ) : (
                    <>
                        <p>Keep one specialist. Duplicates grant 40 crowns.</p>
                        {loans.map((id) => (
                            <button
                                type="button"
                                className="game-button"
                                key={id}
                                disabled={locked}
                                onClick={() => void command("claim", { character_id: id })}
                            >
                                {catalog[id].name}
                            </button>
                        ))}
                    </>
                ))}
            {guest ? (
                <>
                    <button
                        className="game-button go"
                        type="button"
                        disabled={locked}
                        onClick={() => void command("restart")}
                    >
                        Play again
                    </button>
                    <Link href="/login">Sign in for multiplayer</Link>
                </>
            ) : (
                <>
                    <Link href={game.ranked ? "/?mode=ranked" : "/"} className="game-button go">
                        Back to lobby
                    </Link>
                    <Link href={"/games/" + game.code + "/replay"}>Review match</Link>
                </>
            )}
        </Gilt>
    );
}
