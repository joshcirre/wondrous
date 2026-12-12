import { router, usePage } from "@inertiajs/react";
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
    type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { api, errorMessage, subscribe } from "../api";
import type { Shared, User } from "../types";
import { Emblem, portrait } from "./Art";
import "../../css/queue.css";

type Pool = "casual" | "ranked" | "rematch";
type Ticket = {
    id: string;
    pool: Pool;
    status: "waiting" | "ready" | "accepted";
    proposal: string | null;
    remaining: number | null;
    waited: number;
    range: number | null;
};
type Status = Ticket | { status: "idle" } | { status: "matched"; code: string };
type Session = Ticket & { received: number };
type Action = "search" | "cancel" | "accept" | "pulse" | "restore";

function useSearch(user: User | null, initial?: Ticket | null) {
    const [ticket, setTicket] = useState<Session | null>(() =>
        initial ? { ...initial, received: Date.now() } : null,
    );
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const current = useRef(ticket);
    const sequence = useRef(0);
    const sending = useRef<Action | null>(null);
    const leaving = useRef(false);

    const send = useCallback(async (action: Action, pool?: Pool, code?: string) => {
        const before = current.current;
        const background = action === "pulse" || action === "restore";
        if (leaving.current || (sending.current && (sending.current !== "pulse" || background))) return;
        if (action !== "search" && action !== "restore" && !before) return;
        const order = ++sequence.current;
        sending.current = action;
        if (!background) {
            setBusy(true);
            setError("");
            setNotice("");
        }
        try {
            const response =
                action === "search"
                    ? await api.post<Status>("/matchmaking", { pool, code })
                    : action === "restore"
                      ? await api.get<Status>("/matchmaking")
                      : await api.post<Status>(
                            "/matchmaking/update",
                            {
                                id: before!.id,
                                action,
                                proposal: before!.proposal,
                            },
                            { timeout: 6500 },
                        );
            if (order !== sequence.current) return;
            const next = response.data;
            setError("");
            if (next.status === "idle" || next.status === "matched") {
                current.current = null;
                setTicket(null);
                if (next.status === "matched") {
                    leaving.current = true;
                    router.visit("/games/" + next.code, {
                        onFinish: () => {
                            leaving.current = false;
                        },
                    });
                } else if (before && action !== "cancel") {
                    setNotice("Your search expired. Find a match when you’re ready.");
                }
                return;
            }
            if (before?.proposal && next.status === "waiting") {
                setNotice("Your opponent left. You kept your place.");
            } else if (next.status !== "waiting") setNotice("");
            current.current = { ...next, received: Date.now() };
            setTicket(current.current);
        } catch (e) {
            if (order !== sequence.current) return;
            const status = api.isAxiosError(e) ? e.response?.status : undefined;
            setError(background ? "Reconnecting to the lobby…" : errorMessage(e));
            if (action === "search" && (!status || status === 409 || status >= 500)) {
                // A response can be lost after commit. Read the ticket without repeating the request.
                sending.current = null;
                await send("restore");
            }
        } finally {
            if (order === sequence.current) {
                sending.current = null;
                setBusy(false);
            }
        }
    }, []);

    useEffect(() => {
        if (!user || !ticket?.id) return;
        const check = () => {
            if (!document.hidden) void send("pulse");
        };
        const leave = subscribe("queue." + user.id, check, check);
        const timer = window.setInterval(check, ticket.proposal ? 1800 : 3500);
        window.addEventListener("online", check);
        window.addEventListener("focus", check);
        document.addEventListener("visibilitychange", check);
        check();
        return () => {
            window.clearInterval(timer);
            window.removeEventListener("online", check);
            window.removeEventListener("focus", check);
            document.removeEventListener("visibilitychange", check);
            leave?.();
        };
    }, [user?.id, ticket?.id, ticket?.proposal, send]);

    useEffect(
        () => () => {
            sequence.current++;
        },
        [],
    );
    return {
        ticket,
        busy,
        error,
        notice,
        search: (pool: Pool, code?: string) => send("search", pool, code),
        accept: () => send("accept"),
        cancel: () => send("cancel"),
    };
}

const Queue = createContext<ReturnType<typeof useSearch> | null>(null);

export function useQueue() {
    return useContext(Queue)!;
}

export function useSearchSeconds(ticket: Session) {
    const [time, setTime] = useState(Date.now);
    useEffect(() => {
        const timer = window.setInterval(() => setTime(Date.now()), 500);
        return () => window.clearInterval(timer);
    }, []);
    const elapsed = Math.max(0, Math.floor((time - ticket.received) / 1000));
    return ticket.remaining == null ? ticket.waited + elapsed : Math.max(0, ticket.remaining - elapsed);
}

export function duration(seconds: number) {
    return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

export function QueueDuel({ avatar, ready = false }: { avatar: string; ready?: boolean }) {
    return (
        <div className={"duel-emblems" + (ready ? " found" : "")} aria-hidden="true">
            <div>
                <img src={portrait(avatar || "knight")} alt="" />
                <Emblem name="blue" />
            </div>
            <Emblem name="attack" />
            <div>
                <strong>?</strong>
                <Emblem name="red" />
            </div>
        </div>
    );
}

function Ready({ user, ticket }: { user: User; ticket: Session }) {
    const { accept, cancel, busy, error } = useQueue();
    const { liveClock } = usePage<Shared>().props;
    const seconds = useSearchSeconds(ticket);
    const dialog = useRef<HTMLDialogElement>(null);
    const accepted = ticket.status === "accepted";
    useEffect(() => {
        const element = dialog.current!;
        element.showModal();
        const key = (e: KeyboardEvent) => {
            e.stopPropagation();
            if (e.key !== "Tab") return;
            // iOS can skip buttons when tabbing. Keep both decisions reachable on an attached keyboard.
            e.preventDefault();
            const choices = [...element.querySelectorAll<HTMLButtonElement>("button:enabled")];
            if (!choices.length) return;
            const at = choices.findIndex((choice) => choice === document.activeElement);
            const next = at < 0 ? 0 : (at + (e.shiftKey ? -1 : 1) + choices.length) % choices.length;
            choices[next].focus();
        };
        element.addEventListener("keydown", key);
        return () => {
            element.removeEventListener("keydown", key);
            element.close();
        };
    }, []);
    useEffect(() => {
        if (accepted && !busy)
            dialog.current?.querySelector<HTMLButtonElement>(".quiet-cancel")?.focus();
    }, [accepted, busy]);
    return (
        <dialog
            className="court-modal ready-check"
            aria-labelledby="ready-title"
            ref={dialog}
            onCancel={(event) => event.preventDefault()}
        >
            <QueueDuel avatar={user.avatar_character_id} ready />
            <h2 id="ready-title" aria-live="polite">
                {accepted ? "You’re ready" : "Match found!"}
            </h2>
            <p>
                {accepted
                    ? "Waiting for your opponent."
                    : ticket.pool === "ranked"
                      ? "Ranked duel · Elo is at stake from the draft."
                      : "Casual duel · Your Elo stays the same."}
            </p>
            {!accepted && (
                <p className="ready-pace">
                    {liveClock.draft}s per pick · {liveClock.battle}s per turn · {liveClock.grace}s
                    grace
                </p>
            )}
            <div className="ready-clock">
                <time>{duration(seconds)}</time>
                <progress value={seconds} max={liveClock.acceptance} aria-label="Time to accept" />
            </div>
            {error && <p role="alert">{error}</p>}
            {!accepted && (
                <button
                    className="game-button go"
                    disabled={busy || !seconds}
                    type="button"
                    onClick={() => void accept()}
                >
                    {seconds ? "Accept match" : "Checking…"}
                </button>
            )}
            <button
                className="quiet-cancel"
                type="button"
                disabled={busy}
                onClick={() => void cancel()}
            >
                {accepted ? "Cancel search" : "Decline"}
            </button>
        </dialog>
    );
}

// Persist across Inertia visits so a player can practise or browse while finding a human.
function SessionProvider({
    user,
    initial,
    children,
}: {
    user: User | null;
    initial?: Ticket | null;
    children: ReactNode;
}) {
    const queue = useSearch(user, initial);
    return (
        <Queue.Provider value={queue}>
            {children}
            {/* Menus make the app root inert. A live invitation still needs keyboard and touch input. */}
            {user &&
                queue.ticket?.proposal &&
                createPortal(
                    <Ready key={queue.ticket.proposal} ticket={queue.ticket} user={user} />,
                    document.body,
                )}
        </Queue.Provider>
    );
}

export function QueueLayout({ children }: { children: ReactNode }) {
    const { auth, ticket } = usePage<Shared & { ticket?: Ticket | null }>().props;
    const user = auth?.user ?? null;
    return (
        <SessionProvider key={user?.id ?? "guest"} user={user} initial={ticket}>
            {children}
        </SessionProvider>
    );
}
