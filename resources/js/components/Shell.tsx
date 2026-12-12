import { Link, router, usePage } from "@inertiajs/react";
import { useState, type ReactNode } from "react";
import {
    Bars3Icon,
    ArrowRightStartOnRectangleIcon,
    BookOpenIcon,
    HomeIcon,
} from "@heroicons/react/20/solid";
import type { Shared } from "../types";
import { Portrait } from "./CharacterCard";
import { Emblem, Panorama, Wordmark, type EmblemName } from "../court/Art";
import { useQueue } from "../court/Queue";
import { Overlay } from "../court/Panels";
import "../../css/arena.css";

export function ArenaHeader() {
    const { auth, progression } = usePage<Shared>().props;
    const [open, setOpen] = useState(false);
    const queue = useQueue();
    const url = usePage().url.split("?")[0];
    const unlocks = progression?.unlocks;
    const links: [string, string, EmblemName][] = [
        ["/", "Lobby", "attack"],
        ["/profile", "Profile", "blue"],
    ];
    if (unlocks?.loadouts) links.push(["/collection", "Your warband", "skill"]);
    if (unlocks?.rankings) links.push(["/rankings", "Rankings", "crown"]);
    links.push(
        ["/tactics", "Puzzles", "compass"],
        ["/replays", "Replays", "move"],
        ["/guide", "Field guide", "scroll"],
    );
    const user = auth.user!;
    return (
        <header className="arena-head">
            <Wordmark />
            <nav aria-label="Player">
                {unlocks?.crowns && (
                    <span className="arena-coins">
                        <Emblem name="crown" />
                        {user.currency}
                        <span className="sr-only"> crowns</span>
                    </span>
                )}
                <Link href="/profile" className="arena-profile" aria-label={user.name + "’s profile"}>
                    <Portrait id={user.avatar_character_id || "knight"} />
                    <span>{user.name}</span>
                </Link>
                {url === "/" ? (
                    <Link
                        href="/guide"
                        className="round-key"
                        aria-label="Field guide"
                        title="Field guide"
                    >
                        <BookOpenIcon />
                    </Link>
                ) : (
                    <Link href="/" className="round-key" aria-label="Lobby" title="Lobby">
                        <HomeIcon />
                    </Link>
                )}
                <button
                    type="button"
                    className="round-key"
                    onClick={() => setOpen(true)}
                    aria-label="Navigation"
                    aria-haspopup="dialog"
                    aria-expanded={open}
                >
                    <Bars3Icon />
                </button>
            </nav>
            {open && (
                <Overlay label={user.name} close={() => setOpen(false)}>
                    <div className="player-summary">
                        <Portrait id={user.avatar_character_id || "warden"} />
                        <div>
                            <strong>@{user.username}</strong>
                            {unlocks?.ranked && (
                                <span>
                                    {user.rating} Elo · {user.currency} crowns
                                </span>
                            )}
                        </div>
                    </div>
                    <nav className="pause-actions player-navigation" aria-label="Navigation">
                        {links.map(([href, name, icon]) => (
                            <Link
                                href={href}
                                key={href}
                                onClick={() => setOpen(false)}
                                aria-current={href === url ? "page" : undefined}
                            >
                                <Emblem name={icon} /> {name}
                            </Link>
                        ))}
                        {queue.ticket && (
                            <button type="button" onClick={() => void queue.cancel()}>
                                Cancel search
                            </button>
                        )}
                        <button type="button" onClick={() => router.post("/logout")}>
                            <ArrowRightStartOnRectangleIcon />
                            Sign out
                        </button>
                    </nav>
                </Overlay>
            )}
        </header>
    );
}

export default function Shell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
    const { flash } = usePage<Shared>().props;
    return (
        <div className="app-shell realm library">
            <Panorama />
            <ArenaHeader />
            {flash?.message && (
                <div role="status" className="flash">
                    {flash.message}
                </div>
            )}
            <main className={wide ? "main wide" : "main"}>{children}</main>
        </div>
    );
}
export function Eyebrow({ children }: { children: ReactNode }) {
    return <p className="eyebrow">{children}</p>;
}
export function ErrorBanner({ message }: { message: string }) {
    return message ? (
        <div className="error-banner" role="alert">
            {message}
        </div>
    ) : null;
}
