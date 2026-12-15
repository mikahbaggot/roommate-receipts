"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

type Mode = "signin" | "signup";

export default function LoginForm({ nextPath }: { nextPath: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);

    const supabase = createClient();
    const { data, error } =
      mode === "signin"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password });

    if (error) {
      setError(error.message);
      setBusy(false);
      return;
    }

    if (!data.session) {
      // Happens only if "Confirm email" is still turned on in Supabase.
      setError(
        "Account created, but Supabase is asking for email confirmation. Turn off “Confirm email” in Supabase (Authentication → Sign In / Providers → Email)."
      );
      setBusy(false);
      return;
    }

    router.replace(nextPath);
    router.refresh();
  }

  const isSignIn = mode === "signin";
  const input =
    "mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 outline-none transition-shadow focus:border-berry-400 focus:ring-4 focus:ring-berry-100";

  return (
    <div>
      <h1 className="text-3xl font-extrabold tracking-tight text-berry-700">
        {isSignIn ? "Log in" : "Create an account"}
      </h1>
      <p className="mt-1 text-sm text-stone-600">
        {isSignIn
          ? "Log in to see your household bills and purchases."
          : "Sign up with your email and a password."}
      </p>

      <form
        onSubmit={handleSubmit}
        className="mt-6 space-y-4 rounded-3xl bg-white p-6 shadow-soft ring-1 ring-berry-100"
      >
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-stone-700">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={input}
          />
        </div>
        <div>
          <label htmlFor="password" className="block text-sm font-medium text-stone-700">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete={isSignIn ? "current-password" : "new-password"}
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={input}
          />
          {!isSignIn && (
            <p className="mt-1 text-xs text-stone-500">At least 6 characters.</p>
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800 ring-1 ring-red-200"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-full bg-berry-700 py-3 font-semibold text-white shadow-sm transition-colors hover:bg-berry-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry-700 disabled:opacity-60"
        >
          {busy ? "Please wait…" : isSignIn ? "Log in" : "Sign up"}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-stone-600">
        {isSignIn ? "New here?" : "Already have an account?"}{" "}
        <button
          type="button"
          onClick={() => {
            setMode(isSignIn ? "signup" : "signin");
            setError("");
          }}
          className="font-semibold text-berry-700 hover:underline"
        >
          {isSignIn ? "Create an account" : "Log in"}
        </button>
      </p>
    </div>
  );
}
