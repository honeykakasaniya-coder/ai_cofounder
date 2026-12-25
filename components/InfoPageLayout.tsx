import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

type InfoPageLayoutProps = {
  title: string;
  eyebrow: string;
  lastUpdated?: string;
  children: ReactNode;
};

export default function InfoPageLayout({
  title,
  eyebrow,
  lastUpdated,
  children,
}: InfoPageLayoutProps) {
  return (
    <main className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-zinc-800/40 via-[#09090B] to-[#09090B] px-5 py-8 text-zinc-300 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/70 px-4 py-2 text-sm font-medium text-zinc-300 transition-colors hover:border-zinc-600 hover:text-white"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Back to Home
        </Link>

        <header className="mx-auto max-w-3xl pb-9 pt-12 sm:pb-12 sm:pt-16">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
            {eyebrow}
          </p>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-5xl">
            {title}
          </h1>
          {lastUpdated && (
            <p className="mt-4 text-sm text-zinc-500">
              Last updated: {lastUpdated}
            </p>
          )}
        </header>

        <div className="mx-auto max-w-3xl space-y-5 pb-16">{children}</div>
      </div>
    </main>
  );
}
