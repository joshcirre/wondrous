import { useForm, usePage } from "@inertiajs/react";
import Account, { Errors } from "../court/Account";

export default function ResetPassword() {
    const { token, email } = usePage<{ token: string; email: string }>().props;
    const form = useForm({ token, email, password: "", password_confirmation: "" });
    return (
        <Account title="Reset password" recovery>
            <form
                className="entry-form"
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post("/reset-password", {
                        onFinish: () => form.reset("password", "password_confirmation"),
                    });
                }}
            >
                <label>
                    Recovery email
                    <input
                        type="email"
                        required
                        name="email"
                        autoComplete="email"
                        value={form.data.email}
                        onChange={(e) => form.setData("email", e.target.value)}
                    />
                </label>
                <label>
                    New password
                    <input
                        type="password"
                        required
                        name="password"
                        minLength={8}
                        autoComplete="new-password"
                        placeholder="At least 8 characters"
                        value={form.data.password}
                        onChange={(e) => form.setData("password", e.target.value)}
                    />
                </label>
                <label>
                    Confirm password
                    <input
                        type="password"
                        required
                        name="password_confirmation"
                        autoComplete="new-password"
                        value={form.data.password_confirmation}
                        onChange={(e) => form.setData("password_confirmation", e.target.value)}
                    />
                </label>
                <Errors errors={form.errors} />
                <button className="game-button go" type="submit" disabled={form.processing}>
                    {form.processing ? "Saving…" : "Reset password"}
                </button>
            </form>
        </Account>
    );
}
