"use client";

import { useState, type FormEvent } from "react";
import { ArrowUpRight, Mail } from "lucide-react";

const fieldClass =
  "mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950/70 px-3.5 py-3 text-sm text-zinc-100 outline-none transition-colors placeholder:text-zinc-600 focus:border-emerald-500/70 focus:ring-2 focus:ring-emerald-500/15";
const labelClass = "text-sm font-medium text-zinc-200";

export default function ContactForm() {
  const [emailDraft, setEmailDraft] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const topic = String(formData.get("topic") ?? "").trim();
    const message = String(formData.get("message") ?? "").trim();
    const subject = `NetBrief support: ${topic}`;
    const body = [`Name: ${name}`, `Email: ${email}`, `Topic: ${topic}`, "", message].join(
      "\n",
    );

    setEmailDraft(
      `mailto:support@netbrief.in?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
    );
  }

  return (
    <div>
      <form className="space-y-5" onSubmit={handleSubmit}>
        <div className="grid gap-5 sm:grid-cols-2">
          <label className={labelClass}>
            Name
            <input
              autoComplete="name"
              className={fieldClass}
              name="name"
              placeholder="Your name"
              required
            />
          </label>
          <label className={labelClass}>
            Email
            <input
              autoComplete="email"
              className={fieldClass}
              name="email"
              placeholder="you@store.com"
              required
              type="email"
            />
          </label>
        </div>

        <label className={labelClass}>
          Store Platform / Topic
          <select className={fieldClass} defaultValue="" name="topic" required>
            <option disabled value="">
              Choose a platform or topic
            </option>
            <option>Amazon</option>
            <option>Shopify</option>
            <option>WooCommerce</option>
            <option>Billing &amp; plans</option>
            <option>General support</option>
            <option>Other</option>
          </select>
        </label>

        <label className={labelClass}>
          Message
          <textarea
            className={`${fieldClass} min-h-36 resize-y`}
            name="message"
            placeholder="How can we help?"
            required
            rows={5}
          />
        </label>

        <button
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-emerald-400 px-5 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-300 sm:w-auto"
          type="submit"
        >
          Prepare email
          <Mail aria-hidden="true" className="h-4 w-4" />
        </button>
      </form>

      {emailDraft && (
        <div
          aria-live="polite"
          className="mt-6 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] p-4"
          role="status"
        >
          <p className="text-sm font-semibold text-emerald-200">
            Your message is ready to send.
          </p>
          <p className="mt-1 text-sm leading-6 text-zinc-400">
            Your email app will open with the details filled in. The message
            won&apos;t be sent until you review and send it there.
          </p>
          <a
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-300 hover:text-emerald-200"
            href={emailDraft}
          >
            Open email draft
            <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </a>
        </div>
      )}
    </div>
  );
}
