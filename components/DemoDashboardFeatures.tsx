"use client";

import { useState } from "react";
import {
  BellRing,
  CheckCircle2,
  Eye,
  Hash,
  Mail,
  MessageCircle,
  ShieldAlert,
  TrendingDown,
} from "lucide-react";
import type { MockDemoFeatures } from "@/lib/mockStoreData";

const demoToast =
  "Simulated in Demo Mode — Connect your store to execute live";

const toneStyles = {
  emerald: {
    badge: "bg-emerald-500/10 text-emerald-400",
    value: "text-emerald-400",
  },
  rose: {
    badge: "bg-rose-500/10 text-rose-400",
    value: "text-rose-400",
  },
  amber: {
    badge: "bg-amber-500/10 text-amber-400",
    value: "text-amber-300",
  },
  violet: {
    badge: "bg-violet-500/10 text-violet-300",
    value: "text-violet-300",
  },
};

const channelIcons = {
  Email: Mail,
  Slack: Hash,
  WhatsApp: MessageCircle,
};

export default function DemoDashboardFeatures({
  features,
}: {
  features: MockDemoFeatures;
}) {
  const [notice, setNotice] = useState("");
  const [enabledChannels, setEnabledChannels] = useState<
    Record<MockDemoFeatures["digestChannels"][number]["name"], boolean>
  >({
    Email: true,
    Slack: true,
    WhatsApp: true,
  });

  const simulateAction = () => setNotice(demoToast);

  return (
    <section className="space-y-6" aria-label="Demo dashboard features">
      <section aria-labelledby="demo-diagnostics-heading">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="demo-diagnostics-heading"
              className="text-base font-semibold text-white"
            >
              6-in-1 Amazon Profit &amp; Risk Diagnostics
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Sample results across profit, ads, inventory, returns, and listing health.
            </p>
          </div>
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
            Demo data
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {features.diagnostics.map((diagnostic) => {
            const tone = toneStyles[diagnostic.tone];
            return (
              <article
                key={diagnostic.title}
                className="rounded-2xl border border-zinc-800/90 bg-[#111113] p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-zinc-100">
                    {diagnostic.title}
                  </h3>
                  <span
                    className={`rounded-md px-2.5 py-0.5 text-[11px] font-medium ${tone.badge}`}
                  >
                    {diagnostic.badge}
                  </span>
                </div>
                <p className={`mt-4 text-2xl font-bold ${tone.value}`}>
                  {diagnostic.value}{" "}
                  <span className="ml-1.5 text-xs font-normal text-zinc-400">
                    {diagnostic.detail}
                  </span>
                </p>
                <p className="mt-1 text-xs text-zinc-300">{diagnostic.note}</p>
                {diagnostic.action && (
                  <div className="mt-4 border-t border-zinc-800/80 pt-3">
                    <button
                      type="button"
                      onClick={simulateAction}
                      className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
                    >
                      {diagnostic.action}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="demo-suggestions-heading">
        <div className="mb-3">
          <h2
            id="demo-suggestions-heading"
            className="text-base font-semibold text-white"
          >
            AI actionable suggestions
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            Ranked by money saved and operational risk prevented.
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {features.suggestions.map((suggestion) => (
            <article
              key={suggestion.title}
              className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-medium text-white">
                  {suggestion.title}
                </h3>
                <span className="shrink-0 rounded-full bg-violet-500/10 px-2.5 py-0.5 text-[11px] text-violet-300">
                  {suggestion.impact}
                </span>
              </div>
              <p className="mt-2 text-xs leading-5 text-zinc-400">
                {suggestion.detail}
              </p>
              <button
                type="button"
                onClick={simulateAction}
                className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200"
              >
                Approve move
              </button>
            </article>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="demo-digest-heading"
          className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-400">
                <BellRing aria-hidden="true" className="h-4 w-4" />
              </div>
              <div>
                <h2
                  id="demo-digest-heading"
                  className="text-sm font-semibold text-white"
                >
                  Automated 8:00 AM Profit Digest
                </h2>
                <p className="text-xs text-zinc-400">
                  Daily net profit, Buy Box alerts &amp; protected ad spend
                </p>
              </div>
            </div>
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-400">
              8:00 AM IST
            </span>
          </div>

          <div className="mt-4 space-y-2.5">
            {features.digestChannels.map(({ name, description }) => {
              const Icon = channelIcons[name];
              return (
                <div
                  key={name}
                  className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950/70 px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Icon
                      aria-hidden="true"
                      className={`h-4 w-4 shrink-0 ${
                        name === "Slack"
                          ? "text-indigo-400"
                          : name === "WhatsApp"
                            ? "text-emerald-400"
                            : "text-sky-400"
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-zinc-100">
                        {name} 8:00 AM Digest
                      </p>
                      <p className="truncate text-[11px] text-zinc-400">
                        {description}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-label={`${name} digest`}
                    aria-checked={enabledChannels[name]}
                    onClick={() =>
                      setEnabledChannels((current) => ({
                        ...current,
                        [name]: !current[name],
                      }))
                    }
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                      enabledChannels[name] ? "bg-emerald-600" : "bg-zinc-700"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                        enabledChannels[name]
                          ? "translate-x-4"
                          : "translate-x-0.5"
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        <section
          aria-labelledby="demo-radar-heading"
          className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-5"
        >
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-purple-500/10 p-2 text-purple-400">
              <Eye aria-hidden="true" className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="demo-radar-heading"
                className="text-sm font-semibold text-white"
              >
                Competitor Price &amp; Buy Box Radar
              </h2>
              <p className="text-xs text-zinc-400">
                2 tracked rival ASINs · Sample monitoring results
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-2">
            {features.rivals.map((rival) => (
              <article
                key={rival.rivalAsin}
                className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-zinc-200">
                      {rival.product}
                    </p>
                    <p className="mt-1 font-mono text-[10px] text-zinc-400">
                      Your {rival.ownAsin} · Rival {rival.rivalAsin}
                    </p>
                  </div>
                  {rival.status.includes("undercuts") ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-300">
                      <TrendingDown aria-hidden="true" className="h-3 w-3" />
                      Price alert
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-300">
                      <CheckCircle2 aria-hidden="true" className="h-3 w-3" />
                      Buy Box held
                    </span>
                  )}
                </div>
                <p className="mt-2 text-[11px] text-zinc-400">
                  {rival.sku} · You ₹{rival.ownPrice.toLocaleString("en-IN")} vs
                  rival ₹{rival.rivalPrice.toLocaleString("en-IN")} ·{" "}
                  {rival.status}
                </p>
              </article>
            ))}
          </div>
        </section>
      </div>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-50 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2 rounded-xl border border-emerald-500/30 bg-zinc-900 px-4 py-3 text-sm text-emerald-100 shadow-xl"
        >
          <ShieldAlert aria-hidden="true" className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{notice}</span>
        </div>
      )}
    </section>
  );
}
