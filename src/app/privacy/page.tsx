import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export const metadata = {
  title: "Privacy Policy",
  description:
    "Privacy Policy for Osmida Real Estate AI — how WhatsApp buyer enquiries, site visit bookings, and builder workspace data are handled and protected.",
};

export default function PrivacyPage() {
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
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            <ShieldCheck size={14} /> Privacy Policy
          </div>
          <h1 className="mt-4 text-3xl font-extrabold text-white sm:text-4xl">
            Osmida Real Estate AI — Privacy Policy
          </h1>
          <p className="mt-2 text-sm text-teal-100/60">Last updated: November 2026</p>

          <div className="mt-8 space-y-6 text-sm leading-relaxed text-teal-100/80">
            <section>
              <h2 className="text-lg font-bold text-white">1. Overview</h2>
              <p className="mt-2">
                Osmida Real Estate AI (<span className="text-white">realestate.osmida.com</span>), operated by Osmida,
                provides 24/7 WhatsApp AI lead qualification, automated site-visit scheduling, and role-based CRM
                dashboards for real estate builders, developers, and authorized sales teams.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-bold text-white">2. Information We Process</h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                <li>
                  <strong className="text-white">Buyer Enquiry Data:</strong> Name, WhatsApp phone number, property
                  preferences, budget range, lead temperature score, chat history, and site-visit booking timestamps.
                </li>
                <li>
                  <strong className="text-white">Builder &amp; Staff Account Data:</strong> Name, business email,
                  assigned role (Owner, Project Manager, or Sales Agent), and project/venture details.
                </li>
                <li>
                  <strong className="text-white">Integration Credentials:</strong> Meta WhatsApp Cloud API tokens and
                  AI configuration keys are stored in server-only restricted storage and are never exposed to client
                  browsers.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-lg font-bold text-white">3. How Data Is Used</h2>
              <p className="mt-2">
                Data is used strictly to deliver automated WhatsApp buyer responses, qualify property leads, prevent
                double-booked site visits, send pre-visit reminders, and provide real-time analytics and AI Deal Closer
                coaching inside the builder&apos;s workspace. We do not sell or rent buyer or builder data to third
                parties.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-bold text-white">4. Multi-Tenant Isolation &amp; Security</h2>
              <p className="mt-2">
                All traffic is encrypted over HTTPS/TLS. Database access is protected by PostgreSQL Row-Level Security
                (RLS) and role-based access control so each real estate developer can only access their own leads,
                projects, and staff records.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-bold text-white">5. Data Retention &amp; Deletion Requests</h2>
              <p className="mt-2">
                Lead and conversation records are retained for as long as the builder&apos;s account remains active or
                as required by law. Builders or buyers may request data access, correction, or deletion by emailing{" "}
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
