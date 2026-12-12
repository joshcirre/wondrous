import Echo from "laravel-echo";
import Pusher from "pusher-js";
import { api } from "./api";

let echo: Echo<"reverb"> | undefined;
export function realtime() {
    if (!import.meta.env.VITE_REVERB_APP_KEY) return;
    if (!echo) {
        (window as unknown as { Pusher: typeof Pusher }).Pusher = Pusher;
        echo = new Echo({
            broadcaster: "reverb",
            key: import.meta.env.VITE_REVERB_APP_KEY,
            wsHost: import.meta.env.VITE_REVERB_HOST || window.location.hostname,
            wsPort: Number(import.meta.env.VITE_REVERB_PORT || 8080),
            wssPort: Number(import.meta.env.VITE_REVERB_PORT || 443),
            forceTLS: import.meta.env.VITE_REVERB_SCHEME === "https",
            enabledTransports: ["ws", "wss"],
            authorizer: (channel) => ({
                authorize: (socketId, callback) => {
                    api.post("/broadcasting/auth", {
                        socket_id: socketId,
                        channel_name: channel.name,
                    })
                        .then((response) => callback(null, response.data))
                        .catch((error) => callback(error, null));
                },
            }),
        });
    }
    return echo;
}
