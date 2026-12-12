import { Head, useForm, usePage } from "@inertiajs/react";
import { CheckIcon, LockClosedIcon } from "@heroicons/react/20/solid";
import Shell from "../components/Shell";
import { Emblem, Figurine, portrait } from "../court/Art";
import { Errors } from "../court/Account";
import type { Shared } from "../types";

export default function Profile() {
    const { auth, catalog, progression, placements } = usePage<Shared>().props;
    const user = auth.user!;
    const profile = useForm({
        name: user.name,
        username: user.username,
        email: user.email,
        avatar_character_id: user.avatar_character_id || "warden",
        current_password: "",
    });
    const password = useForm({ current_password: "", password: "", password_confirmation: "" });
    const chosen = catalog[profile.data.avatar_character_id] ?? catalog.warden;
    return (
        <Shell>
            <Head title="Profile" />
            <header className="identity-header">
                <h1>Profile</h1>
                {progression?.unlocks.ranked && (
                    <div className="rank-sign">
                        <Emblem name="blue" />
                        <strong>{user.rating} Elo</strong>
                        <span>
                            {user.ranked_games < placements
                                ? "Placing " + user.ranked_games + "/" + placements
                                : user.ranked_wins +
                                  " wins · " +
                                  (user.ranked_games - user.ranked_wins) +
                                  " losses"}
                        </span>
                    </div>
                )}
            </header>
            <form
                className="profile-layout"
                onSubmit={(e) => {
                    e.preventDefault();
                    profile.patch("/profile", {
                        preserveScroll: true,
                        onSuccess: () => profile.reset("current_password"),
                    });
                }}
            >
                <fieldset className="portrait-options">
                    <legend className="sr-only">Choose your avatar</legend>
                    <div className="commander-preview" aria-live="polite">
                        <img src={portrait(chosen.id)} alt="" />
                        <div>
                            <span>Your portrait</span>
                            <h2>{chosen.name}</h2>
                        </div>
                    </div>
                    <div className="portrait-grid">
                        {Object.values(catalog).map((champion) => (
                            <button
                                key={champion.id}
                                type="button"
                                aria-label={"Choose " + champion.name + " avatar"}
                                aria-pressed={chosen.id === champion.id}
                                title={champion.name}
                                onClick={() => profile.setData("avatar_character_id", champion.id)}
                            >
                                <img src={portrait(champion.id)} alt="" draggable={false} />
                                {chosen.id === champion.id && <CheckIcon />}
                            </button>
                        ))}
                    </div>
                </fieldset>
                <div className="entry-form identity-form">
                    <div className="name-preview">
                        <Figurine characterId={chosen.id} direction="south" />
                        <div>
                            <h2>{profile.data.name.trim() || "Your name"}</h2>
                            <span>@{profile.data.username}</span>
                        </div>
                    </div>
                    <label>
                        Commander name
                        <input
                            name="name"
                            autoComplete="nickname"
                            required
                            maxLength={24}
                            value={profile.data.name}
                            onChange={(e) => profile.setData("name", e.target.value)}
                        />
                    </label>
                    <label>
                        Username
                        <input
                            name="username"
                            autoComplete="username"
                            required
                            minLength={3}
                            maxLength={24}
                            pattern="[A-Za-z0-9_]+"
                            value={profile.data.username}
                            onChange={(e) => profile.setData("username", e.target.value)}
                        />
                    </label>
                    <p className="hint">Use this name to sign in.</p>
                    <label>
                        Recovery email
                        <input
                            name="email"
                            type="email"
                            autoComplete="email"
                            required
                            value={profile.data.email}
                            onChange={(e) => profile.setData("email", e.target.value)}
                        />
                    </label>
                    {profile.data.email !== user.email && (
                        <label>
                            Current password to change email
                            <input
                                name="current_password"
                                type="password"
                                autoComplete="current-password"
                                required
                                value={profile.data.current_password}
                                onChange={(e) => profile.setData("current_password", e.target.value)}
                            />
                        </label>
                    )}

                    <Errors errors={profile.errors} />
                    <button type="submit" className="game-button go" disabled={profile.processing}>
                        {profile.processing
                            ? "Saving…"
                            : profile.recentlySuccessful
                              ? "Saved!"
                              : "Save profile"}
                    </button>
                </div>
            </form>
            <details className="profile-security">
                <summary>
                    <LockClosedIcon />
                    Change password
                </summary>
                <form
                    className="entry-form"
                    onSubmit={(e) => {
                        e.preventDefault();
                        password.put("/profile/password", {
                            preserveScroll: true,
                            onSuccess: () => password.reset(),
                        });
                    }}
                >
                    <p>Choose at least eight characters.</p>
                    <input type="hidden" autoComplete="username" value={user.username} readOnly />
                    <label>
                        Current password
                        <input
                            name="current_password"
                            type="password"
                            autoComplete="current-password"
                            required
                            value={password.data.current_password}
                            onChange={(e) => password.setData("current_password", e.target.value)}
                        />
                    </label>
                    <label>
                        New password
                        <input
                            name="password"
                            type="password"
                            autoComplete="new-password"
                            minLength={8}
                            required
                            value={password.data.password}
                            onChange={(e) => password.setData("password", e.target.value)}
                        />
                    </label>
                    <label>
                        Confirm new password
                        <input
                            name="password_confirmation"
                            type="password"
                            autoComplete="new-password"
                            required
                            value={password.data.password_confirmation}
                            onChange={(e) => password.setData("password_confirmation", e.target.value)}
                        />
                    </label>

                    <Errors errors={password.errors} />
                    <button type="submit" className="game-button" disabled={password.processing}>
                        {password.processing ? "Updating…" : "Update password"}
                    </button>
                </form>
            </details>
        </Shell>
    );
}
