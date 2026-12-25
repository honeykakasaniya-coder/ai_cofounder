import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  CircleHelp,
  Mail,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import ContactForm from "@/components/ContactForm";
import InfoPageLayout from "@/components/InfoPageLayout";

export const metadata: Metadata = {
  title: "Contact & Support | NetBrief",
  description:
    "Get help connecting your store, managing billing, or using NetBrief.",
};

const cardClass =
  "rounded-2xl border border-zinc-800 bg-[#111113]/90 p-5 sm:p-6";
const iconClass =
  "flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-300";

const whatsappHref =
  "https://wa.me/?text=Hi%20NetBrief%2C%20I%20need%20help%20with%20onboarding%20or%20billing.";

export default function ContactPage() {
  return (
    <InfoPageLayout title="Contact & Support" eyebrow="NetBrief · Support">
      <div className="grid gap-4 md:grid-cols-2">
        <section className={cardClass}>
          <div className={iconClass}>
            <Mail aria-hidden="true" className="h-5 w-5" />
          </div>
          <h2 className="mt-5 text-lg font-semibold text-white">Email Support</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-400">
            Send us a note and our team will get back to you within 24 hours.
          </p>
          <Link
            className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-emerald-300 hover:text-emerald-200"
            href="mailto:support@netbrief.in"
          >
            support@netbrief.in
            <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </section>

        <section className={cardClass}>
          <div className={iconClass}>
            <MessageCircle aria-hidden="true" className="h-5 w-5" />
          </div>
          <h2 className="mt-5 text-lg font-semibold text-white">
            WhatsApp Priority Support
          </h2>
          <p className="mt-2 text-sm leading-6 text-zinc-400">
            Start a WhatsApp message for quick onboarding or billing help.
          </p>
          <a
            className="mt-4 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm font-semibold text-emerald-300 transition-colors hover:border-emerald-400/50 hover:bg-emerald-500/15"
            href={whatsappHref}
            rel="noopener noreferrer"
            target="_blank"
          >
            Message on WhatsApp
            <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </a>
        </section>
      </div>

      <section className={cardClass}>
        <div className={iconClass}>
          <CircleHelp aria-hidden="true" className="h-5 w-5" />
        </div>
        <h2 className="mt-5 text-lg font-semibold text-white">
          Store Connection &amp; Billing FAQ
        </h2>
        <div className="mt-5 divide-y divide-zinc-800">
          <details className="py-4 first:pt-0">
            <summary className="cursor-pointer text-sm font-medium text-zinc-200 marker:text-emerald-400">
              How does read-only store sync work?
            </summary>
            <p className="mt-3 text-sm leading-6 text-zinc-400">
              NetBrief reads the marketplace metrics needed for your analytics.
              It does not change listings, pricing, or ad campaigns, and you
              can disconnect your store whenever you like.
            </p>
          </details>
          <details className="py-4">
            <summary className="cursor-pointer text-sm font-medium text-zinc-200 marker:text-emerald-400">
              How can I cancel or change my plan?
            </summary>
            <p className="mt-3 text-sm leading-6 text-zinc-400">
              You can cancel at any time without a penalty. To change your
              plan or get help with billing, email{" "}
              <Link
                className="text-emerald-300 underline decoration-emerald-500/40 underline-offset-4 hover:text-emerald-200"
                href="mailto:support@netbrief.in"
              >
                support@netbrief.in
              </Link>{" "}
              from the email on your account.
            </p>
          </details>
          <details className="py-4 last:pb-0">
            <summary className="cursor-pointer text-sm font-medium text-zinc-200 marker:text-emerald-400">
              How do I delete my store data?
            </summary>
            <p className="mt-3 text-sm leading-6 text-zinc-400">
              Disconnect your store from NetBrief, then email support to request
              permanent deletion of your account and associated store data.
            </p>
          </details>
        </div>
      </section>

      <section className={`${cardClass} grid gap-6 lg:grid-cols-[0.8fr_1.2fr]`}>
        <div>
          <div className={iconClass}>
            <ShieldCheck aria-hidden="true" className="h-5 w-5" />
          </div>
          <h2 className="mt-5 text-lg font-semibold text-white">
            Send us a message
          </h2>
          <p className="mt-2 text-sm leading-6 text-zinc-400">
            Fill out the form to prepare an email to our support team. Your
            details stay in this page until you choose to open and send the
            draft from your email app.
          </p>
          <p className="mt-4 text-xs leading-5 text-zinc-500">
            For privacy or data deletion requests, email{" "}
            <Link
              className="text-emerald-300 hover:text-emerald-200"
              href="mailto:support@netbrief.in"
            >
              support@netbrief.in
            </Link>
            .
          </p>
        </div>
        <ContactForm />
      </section>
    </InfoPageLayout>
  );
}
