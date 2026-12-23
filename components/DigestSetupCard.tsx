"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function DigestSetupCard() {
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadNumber() {
      try {
        const supabase = createSupabaseBrowserClient();
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!user) throw new Error("Please sign in again to set up your digest.");

        const { data, error: profileError } = await supabase
          .from("profiles")
          .select("whatsapp_number")
          .eq("id", user.id)
          .maybeSingle();
        if (profileError) throw profileError;
        if (active) setWhatsappNumber(data?.whatsapp_number || "");
      } catch (caughtError) {
        if (active) {
          setError(
            caughtError instanceof Error
              ? caughtError.message
              : "Could not load your WhatsApp number.",
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadNumber();
    return () => {
      active = false;
    };
  }, []);

  async function saveNumber(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const normalized = whatsappNumber.replace(/[\s()-]/g, "");
    if (!/^\+[1-9]\d{7,14}$/.test(normalized)) {
      setError("Enter a valid international number, including + and country code.");
      return;
    }

    setIsSaving(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) throw new Error("Please sign in again to save your number.");

      const { data, error: profileError } = await supabase
        .from("profiles")
        .update({ whatsapp_number: normalized })
        .eq("id", user.id)
        .select("id")
        .maybeSingle();
      if (profileError) throw profileError;
      if (!data) throw new Error("Your profile could not be found.");

      setWhatsappNumber(normalized);
      setNotice("Your number is saved for the 8:00 AM daily digest.");
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not save your WhatsApp number.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-800 bg-[#111113] p-5 sm:p-6">
      <div>
        <h2 className="text-base font-semibold text-white">
          Set up your WhatsApp digest
        </h2>
        <p className="mt-1 text-sm text-zinc-400">
          Add your number to receive the daily store digest at 8:00 AM.
        </p>
      </div>
      <form onSubmit={(event) => void saveNumber(event)} className="mt-4">
        <label
          htmlFor="digest-whatsapp-number"
          className="mb-2 block text-xs font-medium text-zinc-300"
        >
          WhatsApp number
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id="digest-whatsapp-number"
            type="tel"
            autoComplete="tel"
            placeholder="+91 98765 43210"
            value={whatsappNumber}
            onChange={(event) => setWhatsappNumber(event.target.value)}
            disabled={isLoading || isSaving}
            className="h-10 min-w-0 flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-emerald-500 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={isLoading || isSaving}
            className="h-10 rounded-lg bg-emerald-400 px-4 text-sm font-semibold text-zinc-950 hover:bg-emerald-300 disabled:cursor-wait disabled:opacity-60"
          >
            {isSaving ? "Saving..." : "Save number"}
          </button>
        </div>
        <p className="mt-2 text-xs text-zinc-500">
          Include the country code, for example +91.
        </p>
        {error && (
          <p role="alert" className="mt-3 text-sm text-rose-300">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="mt-3 text-sm text-emerald-300">
            {notice}
          </p>
        )}
      </form>
    </section>
  );
}
