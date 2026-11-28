"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  LoaderCircle,
  Mail,
  UserRound,
  X,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type Profile = {
  id: string;
  full_name: string | null;
  primary_role: string | null;
  commitment: string | null;
  proof_of_work: string | null;
  core_skills: string[] | string | null;
};

type IntroRequest = {
  id: string;
  sender_id: string;
  receiver_id: string;
  pitch: string;
  status: string;
};

type RequestWithProfile = IntroRequest & { profile: Profile | null };
type PrivateContact = {
  calendar_link: string | null;
  contact_info: string | null;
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

function getSafeUrl(value: string | null) {
  if (!value?.trim()) {
    return null;
  }

  try {
    const url = new URL(
      value.startsWith("http://") || value.startsWith("https://")
        ? value
        : `https://${value}`,
    );
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

function statusLabel(status: string) {
  switch (status) {
    case "accepted":
      return "Accepted";
    case "declined":
      return "Declined";
    default:
      return "Awaiting response";
  }
}

export default function RequestsPage() {
  const [incomingRequests, setIncomingRequests] = useState<
    RequestWithProfile[]
  >([]);
  const [sentRequests, setSentRequests] = useState<RequestWithProfile[]>([]);
  const [privateContacts, setPrivateContacts] = useState<
    Record<string, PrivateContact>
  >({});
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [updatingRequestId, setUpdatingRequestId] = useState<string | null>(
    null,
  );

  useEffect(() => {
    let active = true;

    async function loadRequests() {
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
            setPageError("Sign in to view your introduction requests.");
          }
          return;
        }

        const [incomingResult, sentResult] = await Promise.all([
          supabase
            .from("intro_requests")
            .select("id, sender_id, receiver_id, pitch, status")
            .eq("receiver_id", user.id),
          supabase
            .from("intro_requests")
            .select("id, sender_id, receiver_id, pitch, status")
            .eq("sender_id", user.id),
        ]);

        if (incomingResult.error) {
          throw incomingResult.error;
        }
        if (sentResult.error) {
          throw sentResult.error;
        }

        const incoming = incomingResult.data ?? [];
        const sent = sentResult.data ?? [];
        const counterpartIds = [
          ...new Set([
            ...incoming.map((request) => request.sender_id),
            ...sent.map((request) => request.receiver_id),
          ]),
        ];
        const acceptedCounterpartIds = [
          ...new Set([
            ...incoming
              .filter((request) => request.status === "accepted")
              .map((request) => request.sender_id),
            ...sent
              .filter((request) => request.status === "accepted")
              .map((request) => request.receiver_id),
          ]),
        ];

        const profilesResult = counterpartIds.length
          ? await supabase
              .from("profiles")
              .select(profileFields)
              .in("id", counterpartIds)
          : { data: [], error: null };

        if (profilesResult.error) {
          throw profilesResult.error;
        }

        const contactsResult = acceptedCounterpartIds.length
          ? await supabase
              .from("profiles")
              .select("id, calendar_link, contact_info")
              .in("id", acceptedCounterpartIds)
          : { data: [], error: null };

        if (contactsResult.error) {
          throw contactsResult.error;
        }

        if (!active) {
          return;
        }

        const profilesById = new Map(
          (profilesResult.data ?? []).map((profile) => [profile.id, profile]),
        );
        setCurrentUserId(user.id);
        setIncomingRequests(
          incoming.map((request) => ({
            ...request,
            profile: profilesById.get(request.sender_id) ?? null,
          })),
        );
        setSentRequests(
          sent.map((request) => ({
            ...request,
            profile: profilesById.get(request.receiver_id) ?? null,
          })),
        );
        setPrivateContacts(
          Object.fromEntries(
            (contactsResult.data ?? []).map(({ id, ...contact }) => [
              id,
              contact,
            ]),
          ),
        );
      } catch (error) {
        if (active) {
          setPageError(
            error instanceof Error
              ? error.message
              : "We couldn't load your requests. Please try again.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadRequests();
    return () => {
      active = false;
    };
  }, []);

  async function respondToRequest(
    request: RequestWithProfile,
    status: "accepted" | "declined",
  ) {
    if (!currentUserId || request.status !== "pending") {
      return;
    }

    setUpdatingRequestId(request.id);
    setActionError(null);

    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("intro_requests")
        .update({ status })
        .eq("id", request.id)
        .eq("receiver_id", currentUserId)
        .eq("status", "pending")
        .select("id")
        .maybeSingle();

      if (error) {
        throw error;
      }
      if (!data) {
        throw new Error(
          "This request has already been updated. Refresh to see its latest status.",
        );
      }

      setIncomingRequests((requests) =>
        requests.map((item) =>
          item.id === request.id ? { ...item, status } : item,
        ),
      );

      if (status === "accepted" && request.profile) {
        const { data: contact, error: contactError } = await supabase
          .from("profiles")
          .select("id, calendar_link, contact_info")
          .eq("id", request.profile.id)
          .maybeSingle();

        if (contactError) {
          throw contactError;
        }
        if (contact) {
          setPrivateContacts((contacts) => ({
            ...contacts,
            [contact.id]: {
              calendar_link: contact.calendar_link,
              contact_info: contact.contact_info,
            },
          }));
        }
      }
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "We couldn't update this request. Please try again.",
      );
    } finally {
      setUpdatingRequestId(null);
    }
  }

  function renderPrivateContact(profile: Profile | null) {
    if (!profile) {
      return null;
    }

    const contact = privateContacts[profile.id];
    if (!contact) {
      return (
        <p className="mt-4 text-sm text-zinc-500">
          Contact details are not available yet.
        </p>
      );
    }

    const calendarUrl = getSafeUrl(contact.calendar_link);
    return (
      <div className="mt-5 rounded-xl border border-emerald-900/70 bg-emerald-950/20 p-4">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-emerald-300">
          <Check aria-hidden="true" className="h-3.5 w-3.5" />
          You’re connected
        </p>
        <div className="mt-3 flex flex-col gap-2.5 text-sm">
          {calendarUrl && (
            <a
              href={calendarUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex w-fit items-center gap-2 font-medium text-white transition-colors hover:text-emerald-200"
            >
              <CalendarDays aria-hidden="true" className="h-4 w-4" />
              Book a call
              <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
            </a>
          )}
          {contact.contact_info && (
            <p className="flex items-start gap-2 whitespace-pre-wrap break-words leading-6 text-zinc-300">
              <Mail
                aria-hidden="true"
                className="mt-1 h-4 w-4 shrink-0 text-zinc-500"
              />
              {contact.contact_info}
            </p>
          )}
          {!calendarUrl && !contact.contact_info && (
            <p className="text-zinc-500">
              No calendar or contact details have been added.
            </p>
          )}
        </div>
      </div>
    );
  }

  function renderProfile(profile: Profile | null) {
    if (!profile) {
      return (
        <p className="mt-4 text-sm text-zinc-500">
          Profile details are unavailable.
        </p>
      );
    }

    const skills = getSkills(profile.core_skills);
    const proofUrl = getSafeUrl(profile.proof_of_work);

    return (
      <div className="mt-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="font-medium text-zinc-200">
            {profile.primary_role || "Founder"}
          </span>
          {profile.commitment && (
            <>
              <span aria-hidden="true" className="text-zinc-700">
                ·
              </span>
              <span className="text-zinc-400">{profile.commitment}</span>
            </>
          )}
        </div>
        {skills.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {skills.map((skill) => (
              <span
                key={skill}
                className="rounded-md border border-zinc-800 bg-zinc-900/80 px-2.5 py-1 text-xs text-zinc-300"
              >
                {skill}
              </span>
            ))}
          </div>
        )}
        {proofUrl && (
          <a
            href={proofUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition-colors hover:text-white"
          >
            View proof of work
            <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
          </a>
        )}
      </div>
    );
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
            href="/discover"
            className="inline-flex items-center gap-2 text-sm font-medium text-zinc-400 transition-colors hover:text-white"
          >
            Discover founders
            <ChevronRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-14 sm:py-20">
        <section className="mb-10 sm:mb-12">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-[#111113] px-3 py-1.5 text-xs font-medium text-zinc-300">
            <Mail aria-hidden="true" className="h-3.5 w-3.5" />
            Your founder network
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">
            Introductions
            <span className="block text-zinc-400">with intention.</span>
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400 sm:text-base">
            Review thoughtful introductions, connect when there’s a fit, and
            keep track of the conversations you’ve started.
          </p>
        </section>

        {actionError && (
          <p
            role="alert"
            className="mb-6 rounded-xl border border-red-900/70 bg-red-950/30 px-4 py-3 text-sm text-red-300"
          >
            {actionError}
          </p>
        )}

        {loading ? (
          <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-zinc-500">
            <LoaderCircle
              aria-hidden="true"
              className="h-5 w-5 animate-spin"
            />
            Loading your introductions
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
        ) : (
          <div className="grid gap-10 lg:grid-cols-2 lg:gap-8">
            <section aria-labelledby="incoming-heading">
              <div className="mb-5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">
                    Your next conversation
                  </p>
                  <h2
                    id="incoming-heading"
                    className="mt-2 text-xl font-semibold tracking-tight text-white"
                  >
                    Incoming requests
                  </h2>
                </div>
                <span className="rounded-full border border-zinc-800 bg-[#111113] px-3 py-1 text-xs text-zinc-400">
                  {incomingRequests.length}
                </span>
              </div>

              {incomingRequests.length === 0 ? (
                <div className="rounded-2xl border border-zinc-800 bg-[#111113] px-6 py-12 text-center">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-zinc-800 bg-zinc-900 text-zinc-300">
                    <UserRound aria-hidden="true" className="h-5 w-5" />
                  </div>
                  <p className="mt-4 text-sm font-medium text-white">
                    No introductions waiting.
                  </p>
                  <p className="mt-1 text-sm text-zinc-500">
                    New requests will show up here.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {incomingRequests.map((request) => {
                    const profile = request.profile;
                    const isUpdating = updatingRequestId === request.id;

                    return (
                      <article
                        key={request.id}
                        className="rounded-2xl border border-zinc-800 bg-[#111113] p-5 sm:p-6"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-500">
                              {profile?.primary_role || "Founder"}
                            </p>
                            <h3 className="mt-2 text-lg font-semibold tracking-tight text-white">
                              {profile?.full_name || "Founder"}
                            </h3>
                          </div>
                          <span
                            className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium ${
                              request.status === "accepted"
                                ? "border-emerald-900/70 bg-emerald-950/30 text-emerald-300"
                                : request.status === "declined"
                                  ? "border-zinc-800 bg-zinc-900 text-zinc-400"
                                  : "border-amber-900/70 bg-amber-950/20 text-amber-300"
                            }`}
                          >
                            {statusLabel(request.status)}
                          </span>
                        </div>

                        {renderProfile(profile)}

                        <div className="mt-5 border-t border-zinc-800 pt-4">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                            Their two-sentence pitch
                          </p>
                          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-zinc-300">
                            {request.pitch}
                          </p>
                        </div>

                        {request.status === "pending" ? (
                          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() =>
                                void respondToRequest(request, "declined")
                              }
                              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-zinc-700 px-4 text-sm font-medium text-zinc-300 transition-colors hover:border-zinc-500 hover:bg-zinc-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {isUpdating ? (
                                <LoaderCircle
                                  aria-hidden="true"
                                  className="h-4 w-4 animate-spin"
                                />
                              ) : (
                                <X aria-hidden="true" className="h-4 w-4" />
                              )}
                              Decline
                            </button>
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() =>
                                void respondToRequest(request, "accepted")
                              }
                              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-400"
                            >
                              {isUpdating ? (
                                <LoaderCircle
                                  aria-hidden="true"
                                  className="h-4 w-4 animate-spin"
                                />
                              ) : (
                                <Check
                                  aria-hidden="true"
                                  className="h-4 w-4"
                                />
                              )}
                              Accept
                            </button>
                          </div>
                        ) : (
                          request.status === "accepted" &&
                          renderPrivateContact(profile)
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            <section aria-labelledby="sent-heading">
              <div className="mb-5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">
                    Keep the momentum
                  </p>
                  <h2
                    id="sent-heading"
                    className="mt-2 text-xl font-semibold tracking-tight text-white"
                  >
                    Sent requests
                  </h2>
                </div>
                <span className="rounded-full border border-zinc-800 bg-[#111113] px-3 py-1 text-xs text-zinc-400">
                  {sentRequests.length}
                </span>
              </div>

              {sentRequests.length === 0 ? (
                <div className="rounded-2xl border border-zinc-800 bg-[#111113] px-6 py-12 text-center">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-zinc-800 bg-zinc-900 text-zinc-300">
                    <Clock3 aria-hidden="true" className="h-5 w-5" />
                  </div>
                  <p className="mt-4 text-sm font-medium text-white">
                    You haven’t sent a request yet.
                  </p>
                  <p className="mt-1 text-sm text-zinc-500">
                    Introductions you start will be tracked here.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {sentRequests.map((request) => {
                    const profile = request.profile;
                    return (
                      <article
                        key={request.id}
                        className="rounded-2xl border border-zinc-800 bg-[#111113] p-5 sm:p-6"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-500">
                              {profile?.primary_role || "Founder"}
                            </p>
                            <h3 className="mt-2 text-lg font-semibold tracking-tight text-white">
                              {profile?.full_name || "Founder"}
                            </h3>
                          </div>
                          <span
                            className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium ${
                              request.status === "accepted"
                                ? "border-emerald-900/70 bg-emerald-950/30 text-emerald-300"
                                : request.status === "declined"
                                  ? "border-zinc-800 bg-zinc-900 text-zinc-400"
                                  : "border-amber-900/70 bg-amber-950/20 text-amber-300"
                            }`}
                          >
                            {statusLabel(request.status)}
                          </span>
                        </div>
                        {renderProfile(profile)}
                        <div className="mt-5 border-t border-zinc-800 pt-4">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                            Your pitch
                          </p>
                          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-zinc-300">
                            {request.pitch}
                          </p>
                        </div>
                        {request.status === "accepted" &&
                          renderPrivateContact(profile)}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
