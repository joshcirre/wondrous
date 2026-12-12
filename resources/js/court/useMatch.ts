import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage, subscribe } from "../api";
import { needsRefresh } from "../releases";
import type { Game, GameEvent, GameEventFrame, Unit } from "../types";
import {
    createAnimationQueue,
    detectConfirmedSwap,
    type AnimationQueue,
    type ConfirmedSwap,
} from "../lib/animationQueue";
import { sound } from "./sound";

export type Playback = {
    queue: AnimationQueue;
    before: Unit[];
    events: GameEvent[];
    opponent: boolean;
};
export type Command = (type: string, payload?: Record<string, unknown>) => Promise<boolean>;

export function makePlayback(
    before: Game,
    next: Game,
    events: GameEvent[],
    viewer: number,
    speed = 1,
): Playback | null {
    if (!["battle", "deployment"].includes(before.state.phase) || before.id !== next.id) return null;
    const units = before.state.units;
    const swap = before.state.phase === "deployment" && detectConfirmedSwap(units, next.state.units);
    return playLine(
        units,
        events,
        viewer,
        (id) => next.state.players.find((p) => p.id === id)?.name || "Opponent",
        speed,
        swap || null,
    );
}

export function playLine(
    units: Unit[],
    events: GameEvent[],
    viewer: number,
    playerName: (id: number) => string,
    speed = 1,
    swap: ConfirmedSwap | null = null,
): Playback | null {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const queue = createAnimationQueue({
        viewerId: viewer,
        playerName,
        reducedMotion,
        timeScale: (reducedMotion ? 0.55 : 0.83) / speed,
    });
    if (swap) queue.pushSwap(swap, { units });
    if (events.length) queue.pushEvents(events, swap ? {} : { units });
    if (!queue.isInputLocked()) return null;
    const opponent = events.some(
        (e) =>
            (e.type === "turn_start" && e.player_id !== viewer) ||
            ("owner_id" in e &&
                e.owner_id !== viewer &&
                ["attack", "skill", "move", "face"].includes(e.type)),
    );
    return { queue, before: units, events, opponent };
}

// The server owns the position. Never replay a command on reconnect. A response
// can include multiple computer actions or catch up several multiplayer versions.
export function useMatch(initial: Game, viewer: number, guest: boolean) {
    const [game, setGame] = useState(initial);
    const current = useRef(initial);
    const [pending, setPending] = useState("");
    const [playback, setPlayback] = useState<Playback | null>(null);
    const [error, setError] = useState("");
    const [syncing, setSyncing] = useState(false);
    const [unavailable, setUnavailable] = useState(false);
    const posting = useRef(false);
    const reading = useRef(false);
    const animating = useRef(false);
    const base = guest ? "/practice" : "/games/" + initial.code;
    const mine = game.state.players.some((p) => p.id === viewer);
    const complete = game.state.phase === "finished";

    const finishAnimation = useCallback(() => {
        animating.current = false;
        setPlayback(null);
    }, []);

    const receive = useCallback(
        async (next: Game, animate = true) => {
            const before = current.current;
            if (next.id === before.id && next.version <= before.version) {
                // Back navigation can restore an old server timestamp with the same board version.
                if (
                    !animate &&
                    next.version === before.version &&
                    next.turn_due_at &&
                    next.server_time
                ) {
                    current.current = { ...before, server_time: next.server_time };
                    setGame(current.current);
                }
                return;
            }
            current.current = next;
            let events = next.state.events ?? [];
            if (animate && next.id === before.id && next.version > before.version + 1) {
                // A long absence should open the current position immediately.
                if (guest || next.version - before.version > 10 || before.state.phase !== "battle")
                    events = [];
                else {
                    try {
                        const response = await api.get<{ events: GameEventFrame[] }>(
                            base + "/events?since=" + before.version,
                            { timeout: 2500 },
                        );
                        events = response.data.events.filter((e) => e.version <= next.version);
                    } catch {
                        events = [];
                    }
                }
            }
            if (current.current !== next) return;
            const animation = animate ? makePlayback(before, next, events, viewer) : null;
            animating.current = !!animation;
            setPlayback(animation);
            setGame(next);
            setError("");
            if (
                !animation &&
                next.state.phase === "battle" &&
                next.state.turn_player_id === viewer &&
                before.state.turn_player_id !== viewer
            )
                sound("turn");
        },
        [base, viewer, guest],
    );

    const refresh = useCallback(
        async (animate = true) => {
            if (reading.current || posting.current || animating.current) return;
            reading.current = true;
            const previous = current.current;
            try {
                const { data } = await api.get<{ game: Game }>(base + "/state");
                if (!data?.game) {
                    // A guest who signed in on another tab may receive the redirected arena page.
                    needsRefresh("session");
                    setUnavailable(true);
                } else if (current.current === previous && !posting.current)
                    await receive(data.game, animate);
                setSyncing(false);
            } catch (error) {
                if (current.current !== previous || posting.current) return;
                if (
                    api.isAxiosError(error) &&
                    [401, 403, 404, 419].includes(error.response?.status ?? 0)
                ) {
                    setSyncing(false);
                    setUnavailable(true);
                } else setSyncing(true);
            } finally {
                reading.current = false;
            }
        },
        [base, receive],
    );

    useEffect(() => {
        if (unavailable || (complete && !guest)) return;
        const topic = mine ? "game." + game.id : "lobby";
        const check = () => {
            if (!document.hidden) void refresh();
        };
        const resume = () => {
            if (!document.hidden) void refresh(false);
        };
        const leave = game.mode === "multiplayer" ? subscribe(topic, check, check) : undefined;
        const timer = guest && !syncing ? undefined : window.setInterval(check, 3000);
        window.addEventListener("focus", resume);
        window.addEventListener("online", resume);
        document.addEventListener("visibilitychange", resume);
        // Inertia may restore an earlier page from history.
        resume();
        return () => {
            window.clearInterval(timer);
            window.removeEventListener("focus", resume);
            window.removeEventListener("online", resume);
            document.removeEventListener("visibilitychange", resume);
            leave?.();
        };
    }, [complete, game.id, game.mode, guest, mine, refresh, syncing, unavailable]);

    const command: Command = async (type, payload = {}) => {
        if (posting.current || animating.current || syncing || unavailable || game !== current.current)
            return false;
        posting.current = true;
        setPending(type);
        setError("");
        if (type === "end_turn") sound("end");
        try {
            const { data } = await api.post<{ game: Game }>(
                type === "claim" ? base + "/claim" : base + "/actions",
                {
                    ...payload,
                    type,
                    version: game.version,
                    ...(guest && { id: game.id }),
                },
            );
            if (!data?.game) {
                needsRefresh("session");
                setUnavailable(true);
                return false;
            } else if (type === "claim") {
                current.current = data.game;
                setGame(data.game);
            } else {
                await receive(data.game);
            }
            return true;
        } catch (e) {
            posting.current = false;
            await refresh(false);
            setError(errorMessage(e));
            return false;
        } finally {
            posting.current = false;
            setPending("");
        }
    };
    return {
        game,
        command,
        pending,
        playback,
        finishAnimation,
        syncing,
        unavailable,
        error,
        clearError: () => setError(""),
        locked: !!pending || !!playback || syncing || unavailable,
        mine,
    };
}
