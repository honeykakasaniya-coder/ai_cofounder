"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  Compass,
  LoaderCircle,
  Send,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type Profile = {
  id: string;
  full_name: string | null;
  primary_role: string | null;
  commitment: string | null;
  proof_of_work: string | null;
  core_skills: string[] | string | null;
};

const profileFields =
  "id, full_name, primary_role, commitment, proof_of_work, core_skills";

function getSkills(skills: Profile["core_skills"]) {
  if (Array.isArray(skills)) {
    return skills.map((skill) => skill.trim()).filter(Boolean);
  }

  return skills
    ? skills
        .split(",")
        .map((skill) => skill.trim())
        .filter(Boolean)
    : [];
}

function calculateMatchScore(ownProfile: Profile, founder: Profile) {
  const ownSkills = new Set(
    getSkills(ownProfile.core_skills).map((skill) => skill.toLowerCase()),
  );
  const founderSkills = new Set(
    getSkills(founder.core_skills).map((skill) => skill.toLowerCase()),
  );
  const sharedSkills = [...ownSkills].filter((skill) =>
    founderSkills.has(skill),
  ).length;
  const skillUnion = new Set([...ownSkills, ...founderSkills]).size;
  const skillOverlap = skillUnion ? sharedSkills / skillUnion : 0;
  const rolesComplement =
    ownProfile.primary_role?.trim().toLowerCase() !==
    founder.primary_role?.trim().toLowerCase();
  const commitmentsAlign =
    Boolean(ownProfile.commitment?.trim()) &&
    ownProfile.commitment?.trim().toLowerCase() ===
      founder.commitment?.trim().toLowerCase();

  return Math.min(
    100,
    35 +
      (rolesComplement ? 30 : 10) +
      Math.round(skillOverlap * 20) +
      (commitmentsAlign ? 15 : 5),
  );
}

function getProofUrl(proof: string | null) {
  if (!proof?.trim()) {
    return null;
  }

  try {
    const url = new URL(
      proof.startsWith("http://") || proof.startsWith("https://")
        ? proof
        : `https://${proof}`,
    );
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

function getSentenceCount(value: string) {
  const pitch = value.trim();
  if (!pitch || !/[.!?]["')\]]*$/.test(pitch)) {
    return 0;
  }

  return pitch
    .split(/[.!?]+["')\]]*(?:\s+|$)/)
    .filter((sentence) => sentence.trim()).length;
}

export default function DiscoverPage() {
  const [founders, setFounders] = useState<Profile[]>([]);
  const [ownProfile, setOwnProfile] = useState<Profile | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [needsProfile, setNeedsProfile] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [selectedFounder, setSelectedFounder] = useState<Profile | null>(null);
  const [pitch, setPitch] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadFounders() {
      setLoading(true);
      setPageError(null);

      try {
        const supabase = createSupabaseBrowserClient();
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) {
          throw authError;
        }
        if (!user) {
          if (active) {
            setNeedsSignIn(true);
            setPageError("Sign in to discover founders.");
          }
          return;
        }

        const [foundersResult, ownProfileResult] = await Promise.all([
          supabase
            .from("profiles")
            .select(profileFields)
            .neq("id", user.id)
            .order("full_name"),
          supabase
            .from("profiles")
            .select(profileFields)
            .eq("id", user.id)
            .maybeSingle(),
        ]);

        if (foundersResult.error) {
          throw foundersResult.error;
        }
        if (ownProfileResult.error) {
          throw ownProfileResult.error;
        }
        if (active) {
          setCurrentUserId(user.id);
          if (!ownProfileResult.data) {
            setNeedsProfile(true);
            return;
          }

          setOwnProfile(ownProfileResult.data);
          setFounders(foundersResult.data ?? []);
        }
      } catch (error) {
        if (active) {
          setPageError(
            error instanceof Error
              ? error.message
              : "We couldn't load founder profiles. Please try again.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadFounders();
    return () => {
      active = false;
    };
  }, []);

  const sentenceCount = useMemo(() => getSentenceCount(pitch), [pitch]);

  function openIntro(founder: Profile) {
    setSelectedFounder(founder);
    setPitch("");
    setSubmitError(null);
    setSuccessMessage(null);
  }

  async function submitIntro(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedFounder || !currentUserId || sentenceCount !== 2) {
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from("intro_requests").insert({
        sender_id: currentUserId,
        receiver_id: selectedFounder.id,
        pitch: pitch.trim(),
        status: "pending",
      });

      if (error) {
        throw error;
      }

      setSuccessMessage(`Your introduction to ${selectedFounder.full_name ?? "this founder"} has been sent.`);
      setSelectedFounder(null);
      setPitch("");
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "We couldn't send your request. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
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

      <main className="mx-auto max-w-6xl px-6 py-14 sm:py-20">
        <section className="mb-10 flex flex-col gap-6 sm:mb-12 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-[#111113] px-3 py-1.5 text-xs font-medium text-zinc-300">
              <Compass aria-hidden="true" className="h-3.5 w-3.5" />
              The founder network
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">
              Meet your next
              <span className="block text-zinc-400">co-founder.</span>
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400 sm:text-base">
              Explore builders with the skills, commitment, and momentum to
              create something meaningful together.
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-zinc-500">
            <Users aria-hidden="true" className="h-4 w-4" />
            {loading ? "Finding founders…" : `${founders.length} founders`}
          </div>
        </section>

        {successMessage && (
          <div
            role="status"
            className="mb-6 flex items-center gap-2 rounded-xl border border-emerald-900/80 bg-emerald-950/30 px-4 py-3 text-sm text-emerald-300"
          >
            <Check aria-hidden="true" className="h-4 w-4 shrink-0" />
            {successMessage}
          </div>
        )}

        {loading ? (
          <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-zinc-500">
            <LoaderCircle
              aria-hidden="true"
              className="h-5 w-5 animate-spin"
            />
            Finding founders for you
          </div>
        ) : pageError ? (
          <div
            role="alert"
            className="rounded-2xl border border-zinc-800 bg-[#111113] px-6 py-12 text-center"
          >
            <p className="text-base font-medium text-white">{pageError}</p>
            {needsSignIn && (
              <Link
                href="/onboarding"
                className="mt-5 inline-flex rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200"
              >
                Sign in
              </Link>
            )}
          </div>
        ) : needsProfile ? (
          <div className="rounded-2xl border border-zinc-800 bg-[#111113] px-6 py-12 text-center">
            <p className="text-base font-medium text-white">
              Complete your founder profile to discover matches.
            </p>
            <Link
              href="/onboarding"
              className="mt-5 inline-flex rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200"
            >
              Complete your profile
            </Link>
          </div>
        ) : founders.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-[#111113] px-6 py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-zinc-800 bg-zinc-900 text-zinc-300">
              <Users aria-hidden="true" className="h-5 w-5" />
            </div>
            <h2 className="mt-5 text-lg font-semibold text-white">
              Your next co-founder is on their way.
            </h2>
            <p className="mt-2 text-sm text-zinc-500">
              There are no other founder profiles to show just yet.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {ownProfile &&
              founders.map((founder) => {
                const skills = getSkills(founder.core_skills);
                const proofUrl = getProofUrl(founder.proof_of_work);
                const matchScore = calculateMatchScore(ownProfile, founder);

                return (
                  <article
                    key={founder.id}
                    className="flex flex-col rounded-2xl border border-zinc-800 bg-[#111113] p-6 transition-colors hover:border-zinc-700 sm:p-7"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-medium uppercase tracking-[0.16em] text-zinc-500">
                          {founder.primary_role || "Founder"}
                        </p>
                        <h2 className="mt-2 text-xl font-semibold tracking-tight text-white">
                          {founder.full_name || "Founder"}
                        </h2>
                      </div>
                      <div className="shrink-0 rounded-xl border border-emerald-900/70 bg-emerald-950/30 px-3 py-2 text-right">
                        <p className="flex items-center justify-end gap-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-400">
                          <Sparkles aria-hidden="true" className="h-3 w-3" />
                          AI match
                        </p>
                        <p className="mt-0.5 text-lg font-semibold leading-none text-emerald-300">
                          {matchScore}%
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs font-medium text-zinc-300">
                        {founder.commitment || "Commitment not listed"}
                      </span>
                      {proofUrl ? (
                        <a
                          href={proofUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 px-3 py-1 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-600 hover:text-white"
                        >
                          Proof of work
                          <ArrowUpRight
                            aria-hidden="true"
                            className="h-3.5 w-3.5"
                          />
                        </a>
                      ) : (
                        <span className="rounded-full border border-zinc-800 px-3 py-1 text-xs text-zinc-500">
                          Proof of work not linked
                        </span>
                      )}
                    </div>

                    <div className="mt-6 border-t border-zinc-800 pt-5">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
                        Core skills
                      </p>
                      <div className="mt-3 flex min-h-7 flex-wrap gap-2">
                        {skills.length ? (
                          skills.map((skill) => (
                            <span
                              key={skill}
                              className="rounded-md bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300"
                            >
                              {skill}
                            </span>
                          ))
                        ) : (
                          <span className="text-sm text-zinc-500">
                            Skills not listed
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openIntro(founder)}
                      className="mt-7 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                    >
                      <Send aria-hidden="true" className="h-4 w-4" />
                      Request intro
                    </button>
                  </article>
                );
              })}
          </div>
        )}

        <p className="mt-8 text-center text-xs leading-5 text-zinc-600">
          Match scores are estimates based on skill overlap, complementary
          roles, and commitment alignment.
        </p>
      </main>

      <Dialog
        open={selectedFounder !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedFounder(null);
            setSubmitError(null);
          }
        }}
      >
        <DialogContent className="max-w-lg border border-zinc-800 bg-[#111113] p-6 text-zinc-300 shadow-2xl shadow-black/50 sm:p-7">
          <DialogHeader className="gap-2">
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-200">
              <Send aria-hidden="true" className="h-4 w-4" />
            </div>
            <DialogTitle className="text-xl font-semibold tracking-tight text-white">
              Request an introduction
            </DialogTitle>
            <DialogDescription className="leading-6 text-zinc-400">
              {selectedFounder
                ? `Tell ${selectedFounder.full_name || "this founder"} why you'd like to build together.`
                : "Tell this founder why you'd like to build together."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={(event) => void submitIntro(event)}>
            <label
              htmlFor="intro-pitch"
              className="mb-2 mt-6 block text-sm font-medium text-zinc-200"
            >
              Your two-sentence pitch
            </label>
            <Textarea
              id="intro-pitch"
              value={pitch}
              onChange={(event) => setPitch(event.target.value)}
              placeholder="Share what you're building and why you think you'd make a great team."
              maxLength={1000}
              rows={5}
              required
              aria-describedby="pitch-guidance"
              className="min-h-32 resize-y border-zinc-700 bg-zinc-950/70 text-sm leading-6 text-white placeholder:text-zinc-600 focus-visible:border-zinc-500 focus-visible:ring-zinc-500/30"
            />
            <div
              id="pitch-guidance"
              className="mt-2 flex items-center justify-between gap-4 text-xs"
            >
              <span
                className={
                  sentenceCount === 2 ? "text-emerald-400" : "text-zinc-500"
                }
              >
                {sentenceCount}/2 sentences
              </span>
              <span className="text-zinc-600">{pitch.length}/1000</span>
            </div>

            {submitError && (
              <p role="alert" className="mt-3 text-sm text-red-400">
                {submitError}
              </p>
            )}

            <DialogFooter className="mt-7 flex-row justify-end gap-2 border-0 bg-transparent p-0">
              <DialogClose
                type="button"
                disabled={submitting}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-zinc-700 px-4 text-sm font-medium text-zinc-300 transition-colors hover:bg-zinc-900 hover:text-white disabled:opacity-50"
              >
                <X aria-hidden="true" className="h-4 w-4" />
                Cancel
              </DialogClose>
              <button
                type="submit"
                disabled={submitting || sentenceCount !== 2}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-400"
              >
                {submitting ? (
                  <LoaderCircle
                    aria-hidden="true"
                    className="h-4 w-4 animate-spin"
                  />
                ) : (
                  <Send aria-hidden="true" className="h-4 w-4" />
                )}
                Send request
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
