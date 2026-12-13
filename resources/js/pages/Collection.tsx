import { Head, router, usePage } from "@inertiajs/react";
import { useState } from "react";
import { CheckIcon } from "@heroicons/react/20/solid";
import Shell from "../components/Shell";
import { Emblem, portrait } from "../court/Art";
import { Overlay } from "../court/Panels";
import { roles } from "../court/Orders";
import { api, errorMessage } from "../api";
import type { Shared } from "../types";

export default function Collection() {
    const { auth, catalog, owned, loadout, progression } = usePage<
        Shared & { owned: string[]; loadout: string[] }
    >().props;
    const [collection, setCollection] = useState(owned);
    const [crowns, setCrowns] = useState(auth.user!.currency);
    const [order, setOrder] = useState(loadout);
    const [filter, setFilter] = useState("Specialists");
    const [selected, select] = useState("");
    const [recruited, setRecruited] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const champion = catalog[selected];
    const specialists = Object.values(catalog).filter((c) => !c.standard);
    const preferred = (id: string) => order.includes(id);
    const inWarband = (id: string) => catalog[id].standard || collection.includes(id);
    function dismiss() {
        if (busy) return;
        select("");
        setError("");
        setRecruited("");
    }
    async function recruit() {
        if (busy) return;
        setBusy(true);
        setError("");
        try {
            const { data } = await api.post("/collection/recruit", { character_id: selected });
            setCollection(data.owned);
            setCrowns(data.currency);
            setRecruited(data.character_id);
            router.reload({ only: ["auth", "owned"] });
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    }
    function save(next: string[]) {
        if (busy) return;
        setBusy(true);
        setError("");
        router.post(
            "/collection/loadout",
            { cards: next },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setOrder(next);
                    select("");
                    setRecruited("");
                },
                onError: () => setError("Couldn’t save your draft. Please try again."),
                onFinish: () => setBusy(false),
            },
        );
    }
    const list = Object.values(catalog).filter(
        (c) => filter === "All" || (filter === "Specialists" ? !c.standard : inWarband(c.id)),
    );
    return (
        <Shell>
            <Head title="Your warband" />
            <header className="identity-header">
                <h1>Your warband</h1>
                <div className="rank-sign">
                    <Emblem name="crown" />
                    <strong>{crowns} crowns</strong>
                    <span>
                        {collection.length} of {specialists.length} specialists
                    </span>
                </div>
            </header>
            {!progression?.unlocks.loadouts ? (
                <p>{progression?.hints.loadouts}</p>
            ) : (
                <>
                    <div className="preferences-row">
                        <div>
                            <h2>Draft preferences</h2>
                            <p>
                                Your first choice always appears in a casual opening. Others appear more
                                often. Ranked uses equal odds for everyone.
                            </p>
                        </div>
                        <div className="preference-slots">
                            {specialists.map((_, i) =>
                                order[i] ? (
                                    <button
                                        key={i}
                                        type="button"
                                        disabled={busy}
                                        aria-label={
                                            "Remove " + catalog[order[i]].name + " from preferences"
                                        }
                                        onClick={() => save(order.filter((_, index) => index !== i))}
                                    >
                                        <img src={portrait(order[i])} alt="" />
                                    </button>
                                ) : (
                                    <span key={i}>{i + 1}</span>
                                ),
                            )}
                        </div>
                    </div>
                    <div className="roster-filters" role="group" aria-label="Show champions">
                        {["Specialists", "Owned", "All"].map((name) => (
                            <button
                                type="button"
                                key={name}
                                aria-pressed={name === filter}
                                onClick={() => setFilter(name)}
                            >
                                {name}
                            </button>
                        ))}
                    </div>
                    {error && !selected && (
                        <p role="alert" className="entry-errors">
                            {error}
                        </p>
                    )}
                    <div className="roster">
                        {list.map((c) => (
                            <button key={c.id} type="button" onClick={() => select(c.id)}>
                                <img src={portrait(c.id)} alt="" loading="lazy" />
                                <strong>{c.name}</strong>
                                <small>{roles[c.id].split(" · ")[1]}</small>
                                <span>
                                    {c.standard ? (
                                        "Standard"
                                    ) : preferred(c.id) ? (
                                        "Preferred · " + (order.indexOf(c.id) + 1)
                                    ) : inWarband(c.id) ? (
                                        "Owned"
                                    ) : (
                                        <>
                                            <Emblem name="crown" />
                                            Recruit · 100
                                        </>
                                    )}
                                </span>
                            </button>
                        ))}
                    </div>
                    <p className="roster-tip">
                        Try any specialist on loan. Keep one after a qualifying win or recruit one here.
                    </p>
                </>
            )}
            {champion?.skill && (
                <Overlay label={champion.name} close={dismiss}>
                    <img className="recruit-portrait" src={portrait(selected)} alt="" />
                    <p>{roles[selected]}</p>
                    <p>
                        <strong>{champion.skill.name}</strong> · {champion.skill.description}
                    </p>
                    <p>
                        {champion.hp} HP · {champion.attack} attack · {champion.move} move ·{" "}
                        {champion.block}% front block
                    </p>
                    {error && (
                        <p role="alert" className="entry-errors">
                            {error}
                        </p>
                    )}
                    {selected === recruited && (
                        <p role="status">{champion.name} joined your warband!</p>
                    )}
                    {!inWarband(selected) ? (
                        <>
                            <button
                                className="game-button go"
                                type="button"
                                disabled={busy || crowns < 100}
                                onClick={() => void recruit()}
                            >
                                <Emblem name="crown" />
                                Recruit for 100 crowns
                            </button>
                            <p>
                                {crowns < 100
                                    ? "You need " + (100 - crowns) + " more crowns."
                                    : "You have " + crowns + " crowns."}
                            </p>
                        </>
                    ) : !champion.standard ? (
                        <button
                            className="game-button"
                            type="button"
                            disabled={busy}
                            onClick={() =>
                                save(
                                    preferred(selected)
                                        ? order.filter((id) => id !== selected)
                                        : [...order, selected],
                                )
                            }
                        >
                            {preferred(selected) ? (
                                "Remove preference"
                            ) : (
                                <>
                                    <CheckIcon />
                                    Prefer in casual draft
                                </>
                            )}
                        </button>
                    ) : (
                        <p>Available to every player.</p>
                    )}
                </Overlay>
            )}
        </Shell>
    );
}
