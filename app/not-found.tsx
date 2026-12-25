import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-zinc-800/40 via-[#09090B] to-[#09090B] px-6 text-center text-zinc-300">
      <div className="max-w-lg">
        <Link
          href="/"
          className="text-lg font-bold tracking-tight text-white"
          aria-label="NetBrief home"
        >
          NetBrief
        </Link>
        <p className="mt-12 text-sm font-semibold uppercase tracking-[0.2em] text-emerald-400">
          404 · Page not found
        </p>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-5xl">
          This page isn&apos;t in your brief.
        </h1>
        <p className="mt-4 text-sm leading-6 text-zinc-400 sm:text-base">
          The link may be outdated, or the page may have moved.
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex items-center justify-center rounded-full bg-emerald-400 px-5 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-300"
        >
          Back to NetBrief
        </Link>
      </div>
    </main>
  );
}
