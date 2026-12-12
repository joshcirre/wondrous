import axios from "axios";
import { mutationStarted, mutationFinished, needsRefresh } from "./releases";
axios.defaults.headers.common["X-Requested-With"] = "XMLHttpRequest";
axios.defaults.withCredentials = true;
const mutations = new WeakSet<object>();
axios.defaults.timeout = 15000;
axios.interceptors.request.use((config) => {
    if (!["get", "head", "options"].includes(config.method || "get")) {
        mutations.add(config);
        mutationStarted();
    }
    return config;
});
function completed(config: object | undefined) {
    if (config && mutations.delete(config)) mutationFinished();
}
axios.interceptors.response.use(
    (response) => {
        completed(response.config);
        return response;
    },
    (error) => {
        // Keep the board in place on expiry. A deliberate refresh restores the intended game URL.
        if ([401, 419].includes(error.response?.status)) needsRefresh("session");
        completed(error.config);
        return Promise.reject(error);
    },
);
export const api = axios;
export const errorMessage = (e: unknown): string =>
    axios.isAxiosError(e)
        ? e.response?.data?.message || "Connection interrupted. Please try again."
        : "Something went wrong. Please try again.";

// Solo boards do not need socket clients. Polling still works if a connection fails.
export function subscribe(topic: string, onUpdate: () => void, onConnected?: () => void) {
    if (!import.meta.env.VITE_REVERB_APP_KEY) return;
    let closed = false;
    let leave: (() => void) | undefined;
    void import("./echo")
        .then(({ realtime }) => {
            if (closed) return;
            const echo = realtime();
            if (!echo) return;
            const lobby = topic === "lobby";
            const channel = lobby ? echo.channel(topic) : echo.private(topic);
            const event = lobby ? ".lobby.updated" : topic.startsWith("queue.") ? ".queue.changed" : ".game.updated";
            channel.listen(event, onUpdate);
            if (onConnected) channel.subscribed(onConnected);
            leave = () => echo.leave(topic);
        })
        .catch(() => {
            /* The polling path stays active. */
        });
    return () => {
        closed = true;
        leave?.();
    };
}
