import { useEffect, useMemo, useState } from "react";

export default function Deadline({
    due,
    prefix = "Due",
    live = false,
    serverTime,
    grace = 15,
}: {
    due: string | null;
    prefix?: string;
    live?: boolean;
    serverTime?: string;
    grace?: number;
}) {
    const [now, setNow] = useState(Date.now);
    const offset = useMemo(() => (serverTime ? Date.parse(serverTime) - Date.now() : 0), [serverTime]);
    useEffect(() => {
        if (!due) return;
        const tick = () => setNow(Date.now());
        tick();
        const timer = window.setInterval(tick, live ? 250 : 15000);
        document.addEventListener("visibilitychange", tick);
        return () => {
            window.clearInterval(timer);
            document.removeEventListener("visibilitychange", tick);
        };
    }, [due, live, serverTime]);
    if (!due) return null;
    const left = Math.max(0, Date.parse(due) - now - offset);
    const seconds = Math.ceil(left / 1000);
    const reserve = live && seconds <= grace;
    const minutes = Math.ceil(left / 60000);
    const display = reserve ? seconds : seconds - grace;
    const remaining = live
        ? Math.floor(display / 60) + ":" + String(display % 60).padStart(2, "0")
        : minutes >= 60
          ? Math.floor(minutes / 60) + "h " + (minutes % 60) + "m"
          : minutes + "m";
    return (
        <time
            role="timer"
            aria-live="off"
            className={
                "deadline" +
                (live ? " live-clock" : "") +
                ((live ? reserve : minutes < 60) ? " urgent" : "")
            }
            dateTime={due}
            title={
                live
                    ? "Includes " + grace + " seconds of grace after the main timer."
                    : new Date(due).toLocaleString()
            }
        >
            {!left
                ? "Checking result…"
                : live
                  ? (reserve ? "Grace " : "") + remaining
                  : prefix + " in " + remaining}
        </time>
    );
}
