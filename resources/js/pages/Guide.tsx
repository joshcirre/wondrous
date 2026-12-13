import { Head, Link, usePage } from "@inertiajs/react";
import { useState } from "react";
import Shell from "../components/Shell";
import { art } from "../court/Art";
import { Help, AbilityNote } from "../court/Panels";
import { roles } from "../court/Orders";
import type { Shared } from "../types";

export default function Guide() {
    const { catalog } = usePage<Shared>().props;
    const [id, pick] = useState("knight");
    const c = catalog[id];
    return (
        <Shell>
            <Head title="Field guide" />
            <div className="field-guide">
                <section>
                    <h1>How to play</h1>
                    <Help rules={{ rear_hits: true, ally_pass: true, footmen: true }} />
                    <details>
                        <summary>Moving and blocking</summary>
                        <p>
                            Move horizontally or vertically through allies to an empty square. Enemies
                            block your path. Ranged attacks can cross occupied tiles.
                        </p>
                        <p>
                            Your shield blocks best from the front, half as often from the sides and
                            never from behind. Rear attacks always hit. The target percentage includes
                            accuracy and blocking. Armor reduces damage to a minimum of 1.
                        </p>
                        <p>
                            Blocking turns you toward the attacker. Each front or side hit that gets
                            through adds 5 points to front block, up to +10 until your next block.
                            Misses, rear hits and specials leave the bonus alone.
                        </p>
                    </details>
                    <details>
                        <summary>Rest, mana and effects</summary>
                        <p>
                            Moving alone lets a piece act again next turn. Attacking or casting makes
                            them rest for one turn. Arcane Lance costs two turns of rest.
                        </p>
                        <p>
                            Every living champion regains 5 mana at the end of your turn. Specials also
                            need time to recharge.
                        </p>
                        <p>
                            Stun prevents all actions. Root stops movement. Burn deals 8 damage at the
                            end of each affected turn. Ward adds 12 armor. Inspect a piece to check
                            time remaining.
                        </p>
                    </details>
                    <details>
                        <summary>Draft and formation</summary>
                        <p>
                            Casual, practice and private games give you two Footmen. Pick four different
                            champions to join them. In Ranked, pick six different champions instead.
                        </p>
                        <p>
                            Your opponent sees your picks. Arrange your six pieces in your two home rows.
                            Tap two to swap them. Both formations stay hidden until both players lock in.
                        </p>
                        <p>
                            In solo practice, you unlock formation after one finished match and the
                            draft after two.
                        </p>
                    </details>
                    <details>
                        <summary>Multiplayer and rewards</summary>
                        <p>
                            Find match pairs two players. Both have 20 seconds to accept. Each draft
                            pick has 45 seconds, formation gets 90, and each turn gets 75. A 15-second
                            grace period follows each clock. Reconnect before it ends to keep playing.
                        </p>
                        <p>
                            Private live games have no timer. Correspondence allows 24 hours per pick,
                            formation or turn. Running out of time forfeits the match. If neither player
                            locks a formation, the game is a draw.
                        </p>
                        <p>
                            Ranked starts at 1,000 Elo. Once both players accept, resigning or timing
                            out counts as a loss, even during the draft. A match between equal players
                            is worth 16 points. Win against a stronger opponent to earn more.
                        </p>
                        <p>
                            After eight completed battle turns, multiplayer wins earn 100 crowns and
                            losses earn 30. A winner may keep one drafted specialist. Friendly rematches
                            swap sides and repeat the offers. They award no Elo, champions or crowns.
                        </p>
                        <p>
                            Recruit a specialist of your choice for 100 crowns. Owning champions lets
                            you favor them in casual drafts. Ranked always uses the same odds for both
                            players.
                        </p>
                    </details>
                </section>
                <section className="champion-book">
                    <h2>Meet the pieces</h2>
                    <div className="book-picks">
                        <button
                            type="button"
                            className="book-footmen"
                            onClick={() => pick("footman")}
                            aria-pressed={id === "footman"}
                        >
                            <img src={art + "pieces/footman.webp"} alt="" />
                            <img src={art + "pieces/footman.webp"} alt="" />
                            Footmen
                        </button>
                        {Object.values(catalog).filter((champ) => champ.skill).map((champ) => (
                            <button
                                key={champ.id}
                                type="button"
                                onClick={() => pick(champ.id)}
                                aria-pressed={champ.id === id}
                                title={champ.name}
                                aria-label={champ.name}
                            >
                                <img src={art + "heroes/" + champ.id + ".webp"} alt="" />
                            </button>
                        ))}
                    </div>
                    <div className="book-preview" aria-live="polite">
                        <img src={art + "pieces/" + id + ".webp"} alt="" />
                        <div>
                            <h3>{c.name}</h3>
                            <p>{roles[id]}</p>
                            <p>
                                {c.hp} HP{c.skill && ` · ${c.mana} mana`}
                            </p>
                        </div>
                    </div>
                    <div className="stat-boxes">
                        <div>
                            <b>{c.move}</b>Move
                        </div>
                        <div>
                            <b>{c.range}</b>Range
                        </div>
                        <div>
                            <b>{c.attack}</b>Attack
                        </div>
                        <div>
                            <b>{c.armor}</b>Armor
                        </div>
                    </div>
                    <AbilityNote character={c} />
                    {id === "herald" && <p>{c.passive}</p>}
                    <Link href="/" className="game-button go">
                        Back to lobby
                    </Link>
                </section>
            </div>
        </Shell>
    );
}
