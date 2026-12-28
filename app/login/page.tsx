"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const { error } = await createSupabaseBrowserClient().auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;
      router.replace("/dashboard");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not sign in. Try again.",
      );
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F1F5F9] px-6 py-12 text-slate-800 dark:bg-[#121418] dark:text-slate-200">
      <section className="w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-7 shadow-xs dark:border-white/[0.08] dark:bg-[#1A1D24] sm:p-9">
        <Link
          href="/"
          className="text-sm font-bold tracking-tight text-slate-900 dark:text-white"
        >
          NetBrief
        </Link>
        <h1 className="mt-7 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Welcome back
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Sign in to open your command center.
        </p>

        <form onSubmit={handleSubmit} className="mt-7 space-y-4">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Email
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15 dark:border-white/[0.12] dark:bg-[#161920] dark:text-white dark:focus:border-blue-400"
            />
          </label>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Password
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15 dark:border-white/[0.12] dark:bg-[#161920] dark:text-white dark:focus:border-blue-400"
            />
          </label>
          {errorMessage && (
            <p
              role="alert"
              className="rounded-lg border border-rose-500/20 bg-rose-500/[0.06] px-3 py-2 text-sm text-rose-700 dark:text-rose-300"
            >
              {errorMessage}
            </p>
          )}
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#1E3A8A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#172554] disabled:cursor-wait disabled:opacity-70 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {isSubmitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-500 dark:text-slate-400">
          New to NetBrief?{" "}
          <Link
            href="/onboarding"
            className="font-medium text-[#1E3A8A] hover:underline dark:text-blue-300"
          >
            Create an account
          </Link>
        </p>
        <Link
          href="/demo"
          className="mt-4 inline-flex w-full justify-center text-sm font-medium text-[#1E3A8A] hover:underline dark:text-blue-300"
        >
          Explore the live demo instead
        </Link>
      </section>
    </main>
  );
}
