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
import { Emblem, Panorama, Wordmark } from "../court/Art";
import { Overlay } from "../court/Panels";
import "../../css/arena.css";

export function ArenaHeader() {
    const { auth, progression } = usePage<Shared>().props;
    const [open, setOpen] = useState(false);
    const url = usePage().url.split("?")[0];
    const unlocks = progression?.unlocks;
    const links = [
        ["/", "Arena"],
        ...(unlocks?.loadouts ? [["/collection", "Your warband"]] : []),
        ...(unlocks?.rankings ? [["/rankings", "Rankings"]] : []),
        ["/replays", "Replays"],
        ["/guide", "Field guide"],
        ["/profile", "Profile"],
    ];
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
                    <Link href="/" className="round-key" aria-label="Arena" title="Arena">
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
                    <nav className="pause-actions" aria-label="Navigation">
                        {links.map(([href, name]) => (
                            <Link
                                href={href}
                                key={href}
                                onClick={() => setOpen(false)}
                                aria-current={href === url ? "page" : undefined}
                            >
                                {name}
                            </Link>
                        ))}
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
