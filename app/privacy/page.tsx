import type { Metadata } from "next";
import Link from "next/link";
import InfoPageLayout from "@/components/InfoPageLayout";

export const metadata: Metadata = {
  title: "Privacy Policy | NetBrief",
  description:
    "Learn how NetBrief collects, protects, and handles account and store data.",
};

const sectionClass =
  "rounded-2xl border border-zinc-800 bg-[#111113]/90 p-5 sm:p-7";
const headingClass = "text-lg font-semibold tracking-tight text-white";
const paragraphClass = "mt-3 text-sm leading-7 text-zinc-400";

export default function PrivacyPage() {
  return (
    <InfoPageLayout
      title="Privacy Policy"
      eyebrow="NetBrief · Privacy"
      lastUpdated="December 2026"
    >
      <section className={sectionClass}>
        <h2 className={headingClass}>Information We Collect</h2>
        <p className={paragraphClass}>
          We collect account details such as your email address and name through
          Supabase Auth. When you connect a store, NetBrief syncs store metrics
          through read-only APIs, including sales, fees, ad spend, inventory,
          and SKU cost of goods (COGS). If you choose to receive daily profit
          digests on WhatsApp, we also collect your WhatsApp number.
        </p>
      </section>

      <section className={sectionClass}>
        <h2 className={headingClass}>Amazon SP-API &amp; Store Data Protection</h2>
        <p className={paragraphClass}>
          NetBrief uses 100% read-only access to connected marketplace data. We
          never modify product listings, pricing, or advertising campaigns.
          NetBrief never sells seller data or shares it with third parties or
          competitors for their own use. Our infrastructure providers process
          data only as needed to operate the service. Store metrics and access
          tokens are encrypted at rest and in transit.
        </p>
      </section>

      <section className={sectionClass}>
        <h2 className={headingClass}>Third-Party Infrastructure</h2>
        <p className={paragraphClass}>
          NetBrief is securely hosted using Supabase and Vercel. These
          infrastructure providers process data as needed to host and operate
          the service. WhatsApp digests are sent strictly to numbers that users
          have opted in to provide.
        </p>
      </section>

      <section className={sectionClass}>
        <h2 className={headingClass}>Data Retention &amp; Deletion</h2>
        <p className={paragraphClass}>
          You can disconnect your store at any time. You may also request
          permanent deletion of all account and store data at any time by
          contacting{" "}
          <Link
            href="mailto:support@netbrief.in"
            className="text-emerald-300 underline decoration-emerald-500/40 underline-offset-4 hover:text-emerald-200"
          >
            support@netbrief.in
          </Link>
          .
        </p>
      </section>

      <section className={sectionClass}>
        <h2 className={headingClass}>Compliance &amp; Contact</h2>
        <p className={paragraphClass}>
          NetBrief is committed to complying with India&apos;s Digital Personal
          Data Protection (DPDP) Act and following standard global SaaS privacy
          practices. For privacy questions or requests, email{" "}
          <Link
            href="mailto:support@netbrief.in"
            className="text-emerald-300 underline decoration-emerald-500/40 underline-offset-4 hover:text-emerald-200"
          >
            support@netbrief.in
          </Link>
          .
        </p>
      </section>
    </InfoPageLayout>
  );
}
