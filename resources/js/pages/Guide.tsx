import { Head, Link, usePage } from "@inertiajs/react";
import { useState } from "react";
import Shell from "../components/Shell";
import { Emblem, art } from "../court/Art";
import { Help } from "../court/Panels";
import { roles } from "../court/Orders";
import { restLabel } from "../court/turn";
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
                    <Help rules={{ rear_hits: true, ally_pass: true }} />
                    <details>
                        <summary>Moving and blocking</summary>
                        <p>
                            Move horizontally or vertically through allies to an empty square.
                            Enemies block your path. Ranged attacks can cross occupied tiles.
                        </p>
                        <p>
                            Your shield blocks best from the front, half as often from the sides and
                            never from behind. Rear attacks always hit. The target percentage includes accuracy and
                            blocking. Armor reduces damage to a minimum of 1.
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
                            Moving alone lets a champion act again next turn. Attacking or casting makes
                            them rest for one turn. Arcane Lance costs two turns of rest.
                        </p>
                        <p>
                            Every living champion regains 5 mana at the end of your turn. Specials also
                            need time to recharge.
                        </p>
                        <p>
                            Stun prevents all actions. Root stops movement. Burn deals 8 damage at the
                            end of each affected turn. Ward adds 12 armor. Inspect a champion to check
                            time remaining.
                        </p>
                    </details>
                    <details>
                        <summary>Draft and formation</summary>
                        <p>
                            Take turns picking six different champions. Your opponent sees your picks.
                            Next, place them in your two home rows. Pick two pieces to swap them. Both
                            formations stay hidden until both players lock in.
                        </p>
                        <p>
                            In solo practice, you unlock formation after one finished match and the
                            draft after two.
                        </p>
                    </details>
                    <details>
                        <summary>Multiplayer and rewards</summary>
                        <p>
                            Live matches have no clock. In correspondence, you have 24 hours for each
                            pick, your formation and each full turn. If time runs out, you forfeit. If
                            neither player locks a formation, it’s a draw.
                        </p>
                        <p>
                            Ranked results change your rating. Once eight battle turns have ended, a
                            multiplayer win earns 100 crowns and a loss earns 30. The winner can keep
                            one drafted specialist.
                        </p>
                        <p>
                            A summon costs 100 crowns. The four specialists have equal odds. A duplicate
                            gives you 40 crowns. Collection choices influence your draft odds. Every
                            player uses the same champion stats.
                        </p>
                    </details>
                </section>
                <section className="champion-book">
                    <h2>Meet the champions</h2>
                    <div className="book-picks">
                        {Object.values(catalog).map((champ) => (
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
                                {c.hp} HP · {c.mana} mana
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
                    <div className="skill-note">
                        <Emblem name="skill" />
                        <div>
                            <h3>{c.skill.name}</h3>
                            <p>{c.skill.description}</p>
                            <small>
                                {c.skill.cost} mana ·{" "}
                                {c.skill.range ? "Range " + c.skill.range : "All allies"} ·{" "}
                                {restLabel(c)} · {c.skill.cooldown} turns to recharge
                            </small>
                        </div>
                    </div>
                    {id === "herald" && <p>{c.passive}</p>}
                    <Link href="/" className="game-button go">
                        Back to arena
                    </Link>
                </section>
            </div>
        </Shell>
    );
}
