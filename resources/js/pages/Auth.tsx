import { Link, useForm } from "@inertiajs/react";
import { useState } from "react";
import { ArrowRightIcon } from "@heroicons/react/20/solid";
import Account, { Errors } from "../court/Account";

export default function Auth() {
    const [register, setRegister] = useState(false);
    const form = useForm({
        name: "",
        username: "",
        email: "",
        password: "",
        password_confirmation: "",
        remember: true,
    });
    const title = register ? "Create account" : "Sign in";
    return (
        <Account title={title}>
            <form
                className="entry-form"
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post(register ? "/register" : "/login", {
                        onError: () => form.reset("password", "password_confirmation"),
                    });
                }}
            >
                {register && (
                    <label>
                        Display name
                        <input
                            name="name"
                            required
                            maxLength={24}
                            autoComplete="nickname"
                            value={form.data.name}
                            onChange={(e) => form.setData("name", e.target.value)}
                            placeholder="Shown to other players"
                        />
                    </label>
                )}
                <label>
                    Username
                    <input
                        name="username"
                        required
                        autoComplete="username"
                        minLength={3}
                        maxLength={24}
                        pattern="[A-Za-z0-9_]+"
                        autoCapitalize="none"
                        spellCheck={false}
                        value={form.data.username}
                        onChange={(e) => form.setData("username", e.target.value)}
                        aria-describedby={register ? "username-help" : undefined}
                    />
                    {register && (
                        <small id="username-help">Use 3–24 letters, numbers or underscores.</small>
                    )}
                </label>
                {register && (
                    <label>
                        Recovery email
                        <input
                            name="email"
                            autoComplete="email"
                            type="email"
                            required
                            value={form.data.email}
                            onChange={(e) => form.setData("email", e.target.value)}
                        />
                    </label>
                )}
                <label>
                    Password
                    <input
                        name="password"
                        type="password"
                        autoComplete={register ? "new-password" : "current-password"}
                        required
                        minLength={register ? 8 : undefined}
                        value={form.data.password}
                        onChange={(e) => form.setData("password", e.target.value)}
                        placeholder={register ? "At least 8 characters" : undefined}
                    />
                </label>
                {register ? (
                    <label>
                        Confirm password
                        <input
                            name="password_confirmation"
                            autoComplete="new-password"
                            type="password"
                            required
                            value={form.data.password_confirmation}
                            onChange={(e) => form.setData("password_confirmation", e.target.value)}
                        />
                    </label>
                ) : (
                    <div className="login-options">
                        <label>
                            <input
                                type="checkbox"
                                checked={form.data.remember}
                                onChange={(e) => form.setData("remember", e.target.checked)}
                            />
                            Remember me
                        </label>
                        <Link href="/forgot-password">Forgot password?</Link>
                    </div>
                )}
                <Errors errors={form.errors} />
                <button type="submit" disabled={form.processing} className="game-button go">
                    {form.processing ? (register ? "Creating account…" : "Signing in…") : title}
                    <ArrowRightIcon />
                </button>
            </form>
            <button
                type="button"
                className="switch-mode"
                disabled={form.processing}
                onClick={() => {
                    form.clearErrors();
                    form.reset("password", "password_confirmation");
                    setRegister(!register);
                }}
            >
                {register ? "Already a player? Sign in" : "Create account"}
            </button>
        </Account>
    );
}
