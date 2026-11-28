"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ChevronRight,
  LoaderCircle,
  LockKeyhole,
  Sparkles,
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type ProfileForm = {
  fullName: string;
  primaryRole: string;
  commitment: string;
  proofOfWork: string;
  coreSkills: string;
  contactLink: string;
};

const emptyProfile: ProfileForm = {
  fullName: "",
  primaryRole: "",
  commitment: "",
  proofOfWork: "",
  coreSkills: "",
  contactLink: "",
};

const profileFields =
  "id, full_name, primary_role, commitment, proof_of_work, core_skills, calendar_link, contact_info";

const inputClassName =
  "h-11 w-full rounded-xl border border-zinc-700 bg-zinc-950/70 px-3.5 text-sm text-white outline-none transition-colors placeholder:text-zinc-600 focus:border-zinc-500 focus:ring-2 focus:ring-zinc-500/20";

const selectClassName =
  "h-11 w-full appearance-none rounded-xl border border-zinc-700 bg-zinc-950/70 px-3.5 text-sm text-white outline-none transition-colors focus:border-zinc-500 focus:ring-2 focus:ring-zinc-500/20";

const labelClassName = "mb-2 block text-sm font-medium text-zinc-200";

export default function OnboardingPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ProfileForm>(emptyProfile);
  const [isLoading, setIsLoading] = useState(true);
  const [isSignUp, setIsSignUp] = useState(true);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadCurrentUser() {
      try {
        const supabase = createSupabaseBrowserClient();
        const {
          data: { user: currentUser },
          error,
        } = await supabase.auth.getUser();

        if (error) {
          throw error;
        }

        if (currentUser) {
          const { data, error: profileError } = await supabase
            .from("profiles")
            .select(profileFields)
            .eq("id", currentUser.id)
            .maybeSingle();

          if (profileError) {
            throw profileError;
          }

          if (active) {
            setUser(currentUser);
            if (data) {
              setProfile({
                fullName: data.full_name ?? "",
                primaryRole: data.primary_role ?? "",
                commitment: data.commitment ?? "",
                proofOfWork: data.proof_of_work ?? "",
                coreSkills: Array.isArray(data.core_skills)
                  ? data.core_skills.join(", ")
                  : data.core_skills ?? "",
                contactLink: data.calendar_link ?? data.contact_info ?? "",
              });
            }
          }
        }
      } catch (error) {
        if (active) {
          setAuthError(
            error instanceof Error
              ? error.message
              : "We couldn't check your sign-in. Please try again.",
          );
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void loadCurrentUser();
    return () => {
      active = false;
    };
  }, []);

  async function handleAuthentication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsAuthenticating(true);
    setAuthError(null);
    setNotice(null);

    try {
      const supabase = createSupabaseBrowserClient();
      const result = isSignUp
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });

      if (result.error) {
        throw result.error;
      }

      if (!result.data.session || !result.data.user) {
        setNotice(
          "Check your email for a confirmation link. Once confirmed, sign in to continue.",
        );
        setIsSignUp(false);
        return;
      }

      setUser(result.data.user);
      const { data, error } = await supabase
        .from("profiles")
        .select(profileFields)
        .eq("id", result.data.user.id)
        .maybeSingle();

      if (error) {
        throw error;
      }

      if (data) {
        setProfile({
          fullName: data.full_name ?? "",
          primaryRole: data.primary_role ?? "",
          commitment: data.commitment ?? "",
          proofOfWork: data.proof_of_work ?? "",
          coreSkills: Array.isArray(data.core_skills)
            ? data.core_skills.join(", ")
            : data.core_skills ?? "",
          contactLink: data.calendar_link ?? data.contact_info ?? "",
        });
      }
    } catch (error) {
      setAuthError(
        error instanceof Error
          ? error.message
          : "We couldn't authenticate you. Please try again.",
      );
    } finally {
      setIsAuthenticating(false);
    }
  }

  async function handleProfileSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) {
      return;
    }

    setIsSaving(true);
    setFormError(null);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from("profiles").upsert(
        {
          id: user.id,
          full_name: profile.fullName.trim(),
          primary_role: profile.primaryRole,
          commitment: profile.commitment,
          proof_of_work: profile.proofOfWork.trim(),
          core_skills: profile.coreSkills.trim(),
          calendar_link: profile.contactLink.trim(),
          contact_info: null,
        },
        { onConflict: "id" },
      );

      if (error) {
        throw error;
      }

      router.push("/discover");
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "We couldn't save your profile. Please try again.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  function updateProfile<K extends keyof ProfileForm>(
    key: K,
    value: ProfileForm[K],
  ) {
    setProfile((current) => ({ ...current, [key]: value }));
  }

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-400">
      <header className="border-b border-zinc-800/80 bg-[#09090B]/90">
        <nav
          aria-label="Main navigation"
          className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6"
        >
          <Link
            href="/"
            className="text-lg font-bold tracking-tight text-white"
          >
            CoFounder<span className="text-zinc-500">.ai</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-zinc-400 transition-colors hover:text-white"
          >
            Back to home
            <ChevronRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-12 sm:py-16">
        <div className="mx-auto max-w-2xl">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-[#111113] px-3 py-1.5 text-xs font-medium text-zinc-300">
            <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
            A more intentional way to build
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">
            {user ? "Your founder profile" : "Find your co-founder."}
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400 sm:text-base">
            {user
              ? "Give the community a clear picture of what you bring and who you hope to build with."
              : "Create your account, then share what you bring to the table."}
          </p>

          {isLoading ? (
            <div className="mt-10 flex min-h-56 items-center justify-center gap-3 rounded-2xl border border-zinc-800 bg-[#111113] text-sm text-zinc-500">
              <LoaderCircle
                aria-hidden="true"
                className="h-5 w-5 animate-spin"
              />
              Checking your account
            </div>
          ) : !user ? (
            <section className="mt-9 rounded-2xl border border-zinc-800 bg-[#111113] p-6 sm:p-8">
              <div className="mb-6 flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-200">
                <LockKeyhole aria-hidden="true" className="h-5 w-5" />
              </div>
              <h2 className="text-xl font-semibold tracking-tight text-white">
                {isSignUp ? "Create your account" : "Welcome back"}
              </h2>
              <p className="mt-2 text-sm leading-6 text-zinc-500">
                {isSignUp
                  ? "Sign up with your email to start your founder profile."
                  : "Sign in to continue your founder profile."}
              </p>

              {notice && (
                <p
                  role="status"
                  className="mt-5 rounded-xl border border-emerald-900/80 bg-emerald-950/30 px-4 py-3 text-sm leading-6 text-emerald-300"
                >
                  {notice}
                </p>
              )}
              {authError && (
                <p
                  role="alert"
                  className="mt-5 rounded-xl border border-red-900/70 bg-red-950/30 px-4 py-3 text-sm leading-6 text-red-300"
                >
                  {authError}
                </p>
              )}

              <form
                className="mt-6 space-y-5"
                onSubmit={(event) => void handleAuthentication(event)}
              >
                <div>
                  <label htmlFor="auth-email" className={labelClassName}>
                    Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                    className={inputClassName}
                    placeholder="you@example.com"
                  />
                </div>
                <div>
                  <label htmlFor="auth-password" className={labelClassName}>
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    autoComplete={
                      isSignUp ? "new-password" : "current-password"
                    }
                    minLength={6}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    className={inputClassName}
                    placeholder="At least 6 characters"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isAuthenticating}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-400"
                >
                  {isAuthenticating ? (
                    <LoaderCircle
                      aria-hidden="true"
                      className="h-4 w-4 animate-spin"
                    />
                  ) : (
                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  )}
                  {isSignUp ? "Create account" : "Sign in"}
                </button>
              </form>

              <p className="mt-6 text-center text-sm text-zinc-500">
                {isSignUp ? "Already have an account?" : "New to CoFounder.ai?"}{" "}
                <button
                  type="button"
                  onClick={() => {
                    setIsSignUp((current) => !current);
                    setAuthError(null);
                    setNotice(null);
                  }}
                  className="font-medium text-zinc-200 transition-colors hover:text-white"
                >
                  {isSignUp ? "Sign in" : "Create an account"}
                </button>
              </p>
            </section>
          ) : (
            <section className="mt-9 rounded-2xl border border-zinc-800 bg-[#111113] p-6 sm:p-8">
              <form
                className="space-y-5"
                onSubmit={(event) => void handleProfileSave(event)}
              >
                <div>
                  <label htmlFor="full-name" className={labelClassName}>
                    Full name
                  </label>
                  <input
                    id="full-name"
                    type="text"
                    autoComplete="name"
                    value={profile.fullName}
                    onChange={(event) =>
                      updateProfile("fullName", event.target.value)
                    }
                    required
                    maxLength={120}
                    className={inputClassName}
                    placeholder="How should founders address you?"
                  />
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="primary-role" className={labelClassName}>
                      Primary role
                    </label>
                    <select
                      id="primary-role"
                      value={profile.primaryRole}
                      onChange={(event) =>
                        updateProfile("primaryRole", event.target.value)
                      }
                      required
                      className={selectClassName}
                    >
                      <option value="" disabled>
                        Choose your role
                      </option>
                      <option value="AI/ML Engineer">AI/ML Engineer</option>
                      <option value="Full-Stack Dev">Full-Stack Dev</option>
                      <option value="Growth/Sales">Growth/Sales</option>
                      <option value="Product">Product</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="commitment" className={labelClassName}>
                      Commitment
                    </label>
                    <select
                      id="commitment"
                      value={profile.commitment}
                      onChange={(event) =>
                        updateProfile("commitment", event.target.value)
                      }
                      required
                      className={selectClassName}
                    >
                      <option value="" disabled>
                        Choose your commitment
                      </option>
                      <option value="Full-Time Ready">Full-Time Ready</option>
                      <option value="Nights & Weekends">
                        Nights &amp; Weekends
                      </option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="proof-of-work" className={labelClassName}>
                    Proof of work
                  </label>
                  <input
                    id="proof-of-work"
                    type="url"
                    value={profile.proofOfWork}
                    onChange={(event) =>
                      updateProfile("proofOfWork", event.target.value)
                    }
                    required
                    className={inputClassName}
                    placeholder="https://github.com/you"
                  />
                  <p className="mt-2 text-xs leading-5 text-zinc-500">
                    Link a GitHub, portfolio, or live product.
                  </p>
                </div>

                <div>
                  <label htmlFor="core-skills" className={labelClassName}>
                    Core skills &amp; what you&apos;re looking for
                  </label>
                  <Textarea
                    id="core-skills"
                    value={profile.coreSkills}
                    onChange={(event) =>
                      updateProfile("coreSkills", event.target.value)
                    }
                    required
                    maxLength={2000}
                    rows={4}
                    placeholder="Your strengths, skills, and the kind of co-founder or opportunity you’re looking for."
                    className="min-h-28 resize-y rounded-xl border-zinc-700 bg-zinc-950/70 text-sm leading-6 text-white placeholder:text-zinc-600 focus-visible:border-zinc-500 focus-visible:ring-zinc-500/30"
                  />
                </div>

                <div>
                  <label htmlFor="contact-link" className={labelClassName}>
                    Calendar or contact link
                  </label>
                  <input
                    id="contact-link"
                    type="url"
                    value={profile.contactLink}
                    onChange={(event) =>
                      updateProfile("contactLink", event.target.value)
                    }
                    required
                    className={inputClassName}
                    placeholder="https://calendly.com/you"
                  />
                  <p className="mt-2 flex items-start gap-2 text-xs leading-5 text-zinc-500">
                    <LockKeyhole
                      aria-hidden="true"
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    />
                    Calendly, LinkedIn, or WhatsApp. Kept private until an
                    introduction is accepted.
                  </p>
                </div>

                {formError && (
                  <p
                    role="alert"
                    className="rounded-xl border border-red-900/70 bg-red-950/30 px-4 py-3 text-sm leading-6 text-red-300"
                  >
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-400"
                >
                  {isSaving ? (
                    <LoaderCircle
                      aria-hidden="true"
                      className="h-4 w-4 animate-spin"
                    />
                  ) : (
                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  )}
                  Save profile and discover founders
                </button>
              </form>
            </section>
          )}

          <p className="mt-6 text-center text-xs leading-5 text-zinc-600">
            Your profile helps us find thoughtful, complementary founder
            matches.
          </p>
        </div>
      </main>
    </div>
  );
}
