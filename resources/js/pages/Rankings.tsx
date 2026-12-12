import { Head, Link, usePage } from "@inertiajs/react";
import Shell from "../components/Shell";
import { Emblem, portrait } from "../court/Art";
import type { Shared, User } from "../types";

type Standing = Pick<
    User,
    "id" | "name" | "avatar_character_id" | "rating" | "ranked_wins" | "ranked_games"
>;

export default function Rankings() {
    const { players, auth, placements } = usePage<Shared & { players: Standing[] }>().props;
    const user = auth.user!;
    return (
        <Shell>
            <Head title="Rankings" />
            <header className="identity-header">
                <h1>Rankings</h1>
                <div className="rank-sign">
                    <Emblem name="blue" />
                    <strong>{user.rating} Elo</strong>
                    <span>
                        {user.ranked_games < placements
                            ? "Placing " + user.ranked_games + "/" + placements
                            : user.ranked_wins +
                              " wins · " +
                              (user.ranked_games - user.ranked_wins) +
                              " losses"}
                    </span>
                </div>
            </header>
            {players.length ? (
                <ol className="ladder" aria-label="Ranked players">
                    {players.map((player, i) => (
                        <li key={player.id} aria-current={player.id === user.id ? "true" : undefined}>
                            <span className="place">
                                {i === 0 ? (
                                    <>
                                        <Emblem name="crown" />
                                        <span className="sr-only">First</span>
                                    </>
                                ) : (
                                    i + 1
                                )}
                            </span>
                            <img
                                src={portrait(player.avatar_character_id || "warden")}
                                alt=""
                                loading="lazy"
                            />
                            <div>
                                <h2>
                                    {player.name}
                                    {player.id === user.id && <small> You</small>}
                                </h2>
                                <span>
                                    {player.ranked_wins}W · {player.ranked_games - player.ranked_wins}L
                                </span>
                            </div>
                            <div className="standing-elo">
                                <strong>{player.rating} Elo</strong>
                                {player.ranked_games < placements && (
                                    <span>
                                        Placing {player.ranked_games}/{placements}
                                    </span>
                                )}
                            </div>
                        </li>
                    ))}
                </ol>
            ) : (
                <section className="empty-ladder">
                    <Emblem name="crown" />
                    <h2>Be first on the board</h2>
                    <p>Finish a ranked duel to earn your place.</p>
                    <Link href="/?mode=ranked" className="game-button go">
                        Ranked lobby
                    </Link>
                </section>
            )}
            <details className="profile-security">
                <summary>How Elo works</summary>
                <p>
                    Everyone starts at 1,000 Elo. Equal opponents play for 16 points. Beating a stronger
                    opponent earns more. Your first {placements} ranked games show a placement label
                    while you establish a rating. A quit counts from the moment both players accept.
                </p>
            </details>
        </Shell>
    );
}
