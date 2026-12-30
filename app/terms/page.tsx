import type { Metadata } from "next";
import Link from "next/link";
import InfoPageLayout from "@/components/InfoPageLayout";

export const metadata: Metadata = {
  title: "Terms of Service | Margin.os",
  description:
    "Review the terms for using Margin.os's e-commerce profit analytics and briefing platform.",
};

const sectionClass =
  "rounded-2xl border border-zinc-800 bg-[#111113]/90 p-5 sm:p-7";
const headingClass = "text-lg font-semibold tracking-tight text-white";
const paragraphClass = "mt-3 text-sm leading-7 text-zinc-400";

export default function TermsPage() {
  return (
    <InfoPageLayout
      title="Terms of Service"
      eyebrow="Margin.os · Terms"
      lastUpdated="December 2026"
    >
      <section className={sectionClass}>
        <h2 className={headingClass}>Service Description</h2>
        <p className={paragraphClass}>
          Margin.os is an AI-powered profit analytics, risk-monitoring, and
          daily briefing platform for e-commerce and Amazon sellers — your
          “One-Desk Operator.” The service brings store signals and
          decision-support insights together in one place.
        </p>
      </section>

      <section className={sectionClass}>
        <h2 className={headingClass}>Account &amp; Store Authorization</h2>
        <p className={paragraphClass}>
          You confirm that you own, or are authorized to act for, every seller
          account and store you connect to Margin.os. You are responsible for
          keeping your account credentials secure and for ensuring that your
          use of connected accounts complies with the applicable marketplace
          terms.
        </p>
      </section>

      <section className={sectionClass}>
        <h2 className={headingClass}>Financial &amp; AI Disclaimer</h2>
        <p className={paragraphClass}>
          Profit calculations, GST and tax estimates, risk signals, and AI
          recommendations are decision-support tools based on the COGS you
          provide and marketplace data that syncs to Margin.os. They are not
          certified accounting, tax, financial, or legal advice. Verify
          important figures and consult a qualified professional before making
          financial, tax, or legal decisions.
        </p>
      </section>

      <section className={sectionClass}>
        <h2 className={headingClass}>Subscriptions &amp; Free Trial</h2>
        <p className={paragraphClass}>
          Eligible new accounts receive a 30-day free trial. After the trial,
          the plan you select is billed monthly unless you cancel before the
          next billing period. You may cancel or change your plan at any time;
          cancellation carries no penalty and stops future renewals. Any
          applicable charges and plan details are shown when you subscribe.
        </p>
      </section>

      <section className={sectionClass}>
        <h2 className={headingClass}>
          Limitation of Liability &amp; Governing Law
        </h2>
        <p className={paragraphClass}>
          To the extent permitted by applicable law, Margin.os&apos;s total
          liability arising from or related to the service is limited to the
          fees you paid to Margin.os during the three months immediately before
          the event giving rise to the claim. Nothing in these terms limits
          liability that cannot lawfully be limited. These terms are governed
          by the laws of India, and courts in Gujarat, India have jurisdiction,
          subject to applicable law.
        </p>
        <p className={paragraphClass}>
          Questions about these terms? Contact{" "}
          <Link
            href="mailto:support@margin.os"
            className="text-emerald-300 underline decoration-emerald-500/40 underline-offset-4 hover:text-emerald-200"
          >
            support@margin.os
          </Link>
          .
        </p>
      </section>
    </InfoPageLayout>
  );
}
