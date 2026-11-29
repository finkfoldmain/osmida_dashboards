import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, FileText } from "lucide-react";

export const metadata = {
  title: "Terms of Service",
  description:
    "Terms of Service for Osmida Real Estate AI — SaaS usage, WhatsApp Business compliance, and builder workspace responsibilities.",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#04201f] text-[#e6f2f0]">
      <header className="border-b border-white/10 bg-[#04201f]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-5 py-4">
          <Link href="/" className="flex items-center gap-3">
            <Image
              src="/osmida-ai-logo.jpg"
              alt="Osmida Ai"
              width={1774}
              height={887}
              className="h-10 w-auto rounded-lg ring-1 ring-white/15"
            />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-100/80 transition hover:text-white"
          >
            <ArrowLeft size={16} /> Back to Home
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 py-12">
        <div className="rounded-3xl border border-white/10 bg-[#0b3532]/80 p-7 sm:p-10 backdrop-blur-xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-orange-400/25 bg-orange-400/10 px-3 py-1 text-xs font-semibold text-orange-300">
            <FileText size={14} /> Terms of Service
          </div>
          <h1 className="mt-4 text-3xl font-extrabold text-white sm:text-4xl">
            Osmida Real Estate AI — Terms of Service
          </h1>
          <p className="mt-2 text-sm text-teal-100/60">Last updated: November 2026</p>

          <div className="mt-8 space-y-6 text-sm leading-relaxed text-teal-100/80">
            <section>
              <h2 className="text-lg font-bold text-white">1. Acceptance of Terms</h2>
              <p className="mt-2">
                By accessing or using Osmida Real Estate AI (<span className="text-white">realestate.osmida.com</span>),
                you agree to these Terms of Service on behalf of yourself and the real estate organization you
                represent.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-bold text-white">2. Permitted Business Use</h2>
              <p className="mt-2">
                The platform is provided for legitimate real estate lead qualification, customer support, site-visit
                scheduling, and internal sales management. Users must comply with Meta&apos;s WhatsApp Business Policy,
                applicable RERA regulations, and local anti-spam laws. Automated unsolicited bulk messaging is strictly
                prohibited.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-bold text-white">3. Accounts &amp; Role Permissions</h2>
              <p className="mt-2">
                Client Owners are responsible for maintaining accurate project/pricing data, safeguarding login
                credentials, and managing access for their Project Managers and Sales Agents. Osmida reserves the right
                to suspend accounts for non-payment, abuse, or policy violations.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-bold text-white">4. AI Assistance Disclaimer</h2>
              <p className="mt-2">
                AI-generated WhatsApp replies and Deal Closer Coach suggestions are assistive tools based on the
                project details configured by the builder. Builders remain responsible for verifying final pricing,
                inventory availability, and legal terms communicated to buyers.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-bold text-white">5. Contact</h2>
              <p className="mt-2">
                For billing, support, or legal inquiries, contact{" "}
                <a href="mailto:osmidaindia@gmail.com" className="text-orange-300 hover:underline">
                  osmidaindia@gmail.com
                </a>
                .
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
