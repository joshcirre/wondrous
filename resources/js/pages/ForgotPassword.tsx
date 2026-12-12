import { useForm } from "@inertiajs/react";
import Account, { Errors } from "../court/Account";

export default function ForgotPassword() {
    const form = useForm({ email: "" });
    return (
        <Account title="Forgot password?" recovery>
            <p>Enter your recovery email to get a password reset link.</p>
            <form
                className="entry-form"
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post("/forgot-password");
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
                <Errors errors={form.errors} />
                <button className="game-button go" type="submit" disabled={form.processing}>
                    {form.processing ? "Sending…" : "Send reset link"}
                </button>
            </form>
        </Account>
    );
}
