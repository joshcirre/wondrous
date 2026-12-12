import { Head, Link, usePage } from "@inertiajs/react";
import type { ReactNode } from "react";
import { art, Emblem, Gilt, Panorama, Wordmark } from "./Art";
import type { Shared } from "../types";
import "../../css/arena.css";

export default function Account({
    title,
    children,
    recovery = false,
}: {
    title: string;
    children: ReactNode;
    recovery?: boolean;
}) {
    const { flash } = usePage<Shared>().props;
    return (
        <main className="realm account-scene">
            <Head title={title} />
            <Panorama />
            <div className="account-art">
                <Wordmark />
                <img src={art + "party.webp"} alt="" className="party-art" draggable={false} />
            </div>
            <Gilt className="account-panel">
                <h1>{title}</h1>
                {flash?.message && <p role="status">{flash.message}</p>}
                {children}
                <Link href={recovery ? "/login" : "/"} className="back-to-play">
                    {!recovery && <Emblem name="blue" />}
                    {recovery ? "Back to sign in" : "Play as guest"}
                </Link>
            </Gilt>
        </main>
    );
}

export function Errors({ errors }: { errors: Record<string, string> }) {
    if (!Object.keys(errors).length) return null;
    return (
        <div role="alert" className="entry-errors">
            {Object.entries(errors).map(([key, error]) => (
                <p key={key}>{error}</p>
            ))}
        </div>
    );
}
