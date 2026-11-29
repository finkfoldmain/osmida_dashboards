import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Bot,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Languages,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import Reveal from "@/components/Reveal";
import ChatDemo from "@/components/ChatDemo";

const WHATSAPP_DEMO =
  "https://wa.me/919849274708?text=Hi%20Osmida%20Ai%2C%20I%20want%20to%20book%20a%20live%20demo%20for%20our%20real%20estate%20projects";
const EMAIL = "osmidaindia@gmail.com";

const card = "rounded-3xl border border-white/10 bg-[#0b3532]/80 backdrop-blur-xl";
const cta =
  "btn-shine inline-flex items-center gap-2 rounded-xl bg-[#ff8a2e] px-5 py-3 font-semibold text-[#04201f] shadow-lg shadow-orange-500/20 transition hover:bg-[#ff9d4f] hover:-translate-y-0.5";
const langs = ["English", "తెలుగు", "Tenglish", "हिन्दी", "தமிழ்", "ಕನ್ನಡ"];

function Logo({ className = "" }: { className?: string }) {
  return (
    <Image
      src="/osmida-ai-logo.jpg"
      alt="Osmida Ai"
      width={1774}
      height={887}
      priority
      className={className}
    />
  );
}

export default function HomePage() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#04201f] text-[#e6f2f0]">
      {/* Ambient Background */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="animate-float absolute -left-24 top-0 h-96 w-96 rounded-full bg-teal-500/20 blur-3xl" />
        <div className="animate-float-slow absolute right-0 top-48 h-96 w-96 rounded-full bg-orange-500/15 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,.05)_1px,transparent_0)] [background-size:32px_32px]" />
      </div>

      {/* Navbar */}
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#04201f]/80 backdrop-blur-xl">
        <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3">
          <Link href="/" aria-label="Osmida Real Estate AI Home" className="flex items-center gap-3">
            <Logo className="h-11 w-auto rounded-xl ring-1 ring-white/15 sm:h-12" />
            <span className="hidden rounded-full border border-orange-400/30 bg-orange-400/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-orange-300 sm:inline-block">
              Real Estate AI
            </span>
          </Link>

          <div className="hidden items-center gap-7 text-sm text-teal-100/80 md:flex">
            <a href="#how-it-works" className="transition hover:text-white">
              How It Works
            </a>
            <a href="#capabilities" className="transition hover:text-white">
              Capabilities
            </a>
            <a href="#portals" className="transition hover:text-white">
              Team Portals
            </a>
          </div>

          <div className="flex items-center gap-2.5">
            <a
              href={WHATSAPP_DEMO}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-teal-50 transition hover:border-orange-300/40 hover:bg-white/10 sm:inline-flex sm:items-center sm:gap-1.5"
            >
              <MessageCircle size={14} className="text-emerald-400" />
              Book Live Demo
            </a>
            <Link href="/login" className={`${cta} !px-4 !py-2 text-xs sm:text-sm`}>
              Client Login <ArrowRight size={15} />
            </Link>
          </div>
        </nav>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-5 pb-14 pt-10 sm:pt-16">
          <div className="animate-rise text-center">
            <div className="relative mx-auto w-fit">
              <span aria-hidden className="dot-orbit absolute -right-3 -top-3 h-4 w-4 rounded-full bg-[#ff8a2e]" />
              <span
                aria-hidden
                className="dot-orbit absolute -bottom-3 -left-3 h-3 w-3 rounded-full bg-[#ff8a2e]/70"
                style={{ animationDelay: "1.2s" }}
              />
              <Logo className="mx-auto h-24 w-auto rounded-3xl shadow-[0_0_80px_-10px_rgba(255,138,46,.35)] ring-1 ring-white/15 sm:h-36" />
            </div>

            <div className="mx-auto mt-7 inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold text-emerald-300">
              <span className="live-dot h-2 w-2 rounded-full bg-emerald-400" />
              24/7 WhatsApp AI for Real Estate Developers
            </div>

            <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-extrabold leading-tight text-white sm:text-6xl">
              Turn WhatsApp enquiries into{" "}
              <span className="text-shimmer">booked site visits.</span>
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-base text-teal-100/75 sm:text-lg">
              Osmida Real Estate AI replies in seconds, qualifies buyer budgets in English &amp; regional
              languages, checks live slot conflicts, and syncs directly with your builder sales dashboard.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
              <a
                href={WHATSAPP_DEMO}
                target="_blank"
                rel="noopener noreferrer"
                className={cta}
              >
                <MessageCircle size={18} />
                Book a Live Demo on WhatsApp
              </a>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#0b3532]/80 px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:border-orange-300/40"
              >
                Client Portal Login
                <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </section>

        {/* Languages Marquee */}
        <div aria-label="Languages supported" className="border-y border-white/10 bg-black/20 py-4">
          <div className="mx-auto flex max-w-6xl items-center gap-4 overflow-hidden px-5">
            <span className="flex shrink-0 items-center gap-2 text-sm font-medium text-orange-300">
              <Languages size={16} /> AI replies in
            </span>
            <div className="relative flex-1 overflow-hidden">
              <div className="marquee flex w-max gap-10 text-lg font-semibold text-teal-50/85">
                {[...langs, ...langs, ...langs, ...langs].map((l, i) => (
                  <span key={i}>{l}</span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* How It Works + Live Chat Demo */}
        <section id="how-it-works" className="mx-auto max-w-6xl px-5 py-16">
          <Reveal>
            <h2 className="text-center text-3xl font-bold text-white sm:text-4xl">
              From WhatsApp ping to confirmed site visit
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-center text-teal-100/65">
              Zero missed leads — even at 11:30 PM or during busy Sunday launches.
            </p>
          </Reveal>

          <div className="mt-12 grid items-center gap-10 lg:grid-cols-2">
            <Reveal>
              <div className={`${card} p-7`}>
                <p className="mb-6 flex items-center gap-2 font-semibold text-orange-300">
                  <Bot size={18} /> Automated 3-Step Buyer Flow
                </p>
                <div className="grid gap-6 sm:grid-cols-3">
                  {[
                    {
                      i: <MessageCircle size={22} />,
                      l: "Instant Reply",
                      s: "Answers 24/7 with project brochures & pricing",
                    },
                    {
                      i: <UserCheck size={22} />,
                      l: "Qualifies Buyer",
                      s: "Scores HOT / WARM / COLD by budget & timeline",
                    },
                    {
                      i: <CalendarCheck size={22} />,
                      l: "Books Visit",
                      s: "Checks slot conflicts & notifies your agent",
                    },
                  ].map((x, k) => (
                    <div key={x.l} className="text-center">
                      <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-orange-400/15 text-orange-300 ring-1 ring-white/10">
                        {x.i}
                      </div>
                      <p className="mt-3 font-semibold text-white">
                        {k + 1}. {x.l}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-teal-100/65">{x.s}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-6 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="steps in">
                    <div className="step-line h-1.5 rounded-full bg-gradient-to-r from-teal-300 to-[#ff8a2e]" />
                  </div>
                </div>
              </div>
            </Reveal>

            <Reveal delay={150}>
              <p className="mb-4 text-center text-sm font-semibold text-orange-300 lg:text-left">
                Live WhatsApp AI conversation preview
              </p>
              <ChatDemo />
            </Reveal>
          </div>

          {/* Animated Builder Dashboard Bar */}
          <Reveal className="mt-12">
            <div className={`${card} p-7`}>
              <p className="mb-4 flex items-center gap-2 font-semibold text-orange-300">
                <BarChart3 size={18} /> Builder Executive Dashboard: Every Lead &amp; Visit in One View
              </p>
              <div className="steps in flex h-28 items-end gap-2">
                {[35, 55, 42, 72, 64, 86, 96].map((h, i) => (
                  <div
                    key={i}
                    className="bar flex-1 rounded-t-lg bg-gradient-to-t from-teal-600 to-[#ff8a2e]"
                    style={{ height: `${h}%`, ["--d" as string]: `${i * 120}ms` }}
                  />
                ))}
              </div>
              <p className="mt-3 text-sm text-teal-100/65">
                Qualified buyer leads, 24h human takeover controls, and confirmed site visits sync in real time.
              </p>
            </div>
          </Reveal>
        </section>

        {/* Capabilities */}
        <section id="capabilities" className="mx-auto max-w-6xl px-5 pb-16">
          <Reveal>
            <h2 className="text-center text-3xl font-bold text-white">Built for real estate teams</h2>
          </Reveal>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                icon: <ShieldCheck size={20} />,
                title: "Human Takeover Anytime",
                desc: "Pause the AI for 24 hours on any chat with one click and reply manually from your dashboard.",
              },
              {
                icon: <Sparkles size={20} />,
                title: "AI Deal Closer Coach",
                desc: "One-click buyer intent analysis, objection detection, and ready-to-send WhatsApp closing replies.",
              },
              {
                icon: <CalendarCheck size={20} />,
                title: "Zero Double-Bookings",
                desc: "Atomic database slot checks + automated pre-visit WhatsApp reminders reduce no-shows.",
              },
            ].map((item, idx) => (
              <Reveal key={item.title} delay={idx * 120}>
                <div
                  className={`${card} h-full p-6 transition duration-300 hover:-translate-y-1 hover:border-orange-300/40`}
                >
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-orange-400/15 text-orange-300">
                    {item.icon}
                  </span>
                  <h3 className="mt-4 text-lg font-semibold text-white">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-teal-100/65">{item.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* 3 Role Portals */}
        <section id="portals" className="mx-auto max-w-6xl px-5 pb-16">
          <Reveal>
            <div className="text-center">
              <h2 className="text-3xl font-bold text-white">One platform. Three role-scoped portals.</h2>
              <p className="mt-2 text-sm text-teal-100/65">
                Strict data separation between Owners, Project Managers, and Sales Agents.
              </p>
            </div>
          </Reveal>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                icon: <Building2 size={20} />,
                role: "Builder / Owner",
                points: [
                  "All ventures & inventory overview",
                  "Global AI Kill Switch & settings",
                  "Full team & lead assignment control",
                ],
              },
              {
                icon: <Users size={20} />,
                role: "Project Manager",
                points: [
                  "Scoped to assigned venture only",
                  "Manage venture sales agents",
                  "Track site visits & hot buyers",
                ],
              },
              {
                icon: <CheckCircle2 size={20} />,
                role: "Sales Agent",
                points: [
                  "Only leads assigned to them",
                  "WhatsApp takeover & AI Closer Coach",
                  "Update visit outcomes in real time",
                ],
              },
            ].map((p, idx) => (
              <Reveal key={p.role} delay={idx * 120}>
                <div className={`${card} h-full p-6`}>
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-teal-400/15 text-teal-200">
                      {p.icon}
                    </span>
                    <h3 className="text-lg font-bold text-white">{p.role}</h3>
                  </div>
                  <ul className="mt-4 space-y-2.5 text-sm text-teal-100/75">
                    {p.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2">
                        <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-400" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="mx-auto max-w-4xl px-5 pb-20">
          <Reveal>
            <div className={`${card} border-orange-300/25 p-8 text-center sm:p-10`}>
              <h2 className="text-2xl font-extrabold text-white sm:text-3xl">
                Ready to automate your real estate sales?
              </h2>
              <p className="mx-auto mt-2 max-w-xl text-sm text-teal-100/70">
                See Osmida Real Estate AI live on WhatsApp or sign in to your builder workspace.
              </p>
              <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <a
                  href={WHATSAPP_DEMO}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cta}
                >
                  <MessageCircle size={18} />
                  Book Demo on WhatsApp
                </a>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  Client Login <ArrowRight size={16} />
                </Link>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-black/20">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm text-teal-100/60 sm:flex-row">
          <Logo className="h-9 w-auto rounded-lg" />
          <p>© {new Date().getFullYear()} Osmida Real Estate AI. All rights reserved.</p>
          <p>
            Support:{" "}
            <a href={`mailto:${EMAIL}`} className="text-orange-300 hover:underline">
              {EMAIL}
            </a>
          </p>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <Link href="/privacy" className="hover:text-white">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-white">
              Terms
            </Link>
            <a href="https://osmida.com" className="hover:text-white">
              Osmida Hub
            </a>
            <Link href="/login" className="hover:text-white">
              Client Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
