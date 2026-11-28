import Link from 'next/link';
import Image from 'next/image';
import OsmidaBrand from '@/components/OsmidaBrand';
import {
  Bot,
  CalendarCheck,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Building2,
  Users,
  CheckCircle2,
  Languages,
} from 'lucide-react';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-primary text-text-primary flex flex-col">
      {/* Top Navbar */}
      <header className="border-b border-border/80 bg-secondary/70 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3">
            <Image
              src="/logo.png"
              alt="Osmida Ai"
              width={36}
              height={36}
              className="h-9 w-9 rounded-xl object-cover border border-accent/25 shadow-sm"
              priority
            />
            <OsmidaBrand size="md" showSubtitle subtitleText="Real Estate AI" />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-text-secondary">
            <a href="#how-it-works" className="hover:text-text-primary transition-colors">How It Works</a>
            <a href="#features" className="hover:text-text-primary transition-colors">Capabilities</a>
            <a href="#roles" className="hover:text-text-primary transition-colors">Team Portals</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <a
              href="https://wa.me/919849274708?text=Hi%20Osmida%20Ai%2C%20I%20want%20to%20book%20a%20live%20demo%20for%20our%20real%20estate%20projects"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border bg-card hover:border-accent/40 text-xs font-semibold text-text-primary transition-colors"
            >
              Book Live Demo
            </a>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-accent hover:bg-accent-hover text-white text-xs font-bold shadow-md shadow-accent/20 transition-all"
            >
              <span>Client Login</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-14 pb-16 sm:pt-20 sm:pb-24 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/15 border border-accent/30 text-accent text-xs font-semibold mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            <span>24/7 WhatsApp AI &amp; CRM Built for Indian Builders &amp; Land Developers</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-text-primary max-w-4xl mx-auto leading-tight">
            Turn Every WhatsApp Inquiry into a{' '}
            <span className="text-accent">Confirmed Site Visit</span>
          </h1>

          <p className="text-sm sm:text-base text-text-secondary max-w-2xl mx-auto mt-5 leading-relaxed">
            Osmida Ai answers property buyers in seconds across English, Telugu, Tenglish, Hindi, Tamil &amp; Kannada — shares project photos, brochures &amp; map pins, checks slot availability in real time, and hands hot buyers straight to your sales team.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-8">
            <Link
              href="/login"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-accent hover:bg-accent-hover text-white text-sm font-bold shadow-lg shadow-accent/25 transition-all"
            >
              <span>Client Portal Login</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="https://wa.me/919849274708?text=Hi%20Osmida%20Ai%2C%20I%20would%20like%20a%20demo%20for%20my%20real%20estate%20business"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-card hover:bg-secondary border border-border text-text-primary text-sm font-semibold transition-all"
            >
              <MessageSquare className="w-4 h-4 text-accent" />
              <span>Book a Live Demo on WhatsApp</span>
            </a>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="border-t border-border/70 bg-secondary/40 py-14 sm:py-18">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="text-center mb-10">
              <h2 className="text-xl sm:text-2xl font-bold text-text-primary">How Osmida Ai Works</h2>
              <p className="text-xs sm:text-sm text-text-muted mt-1">From first WhatsApp message to site visit &amp; deal closure</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {[
                {
                  step: '01',
                  icon: Languages,
                  title: 'Instant Multilingual Replies',
                  desc: 'Responds 24/7 to text & voice notes in English, Telugu, Hindi, Tamil, Kannada & natural mixes.',
                },
                {
                  step: '02',
                  icon: Building2,
                  title: 'Live Inventory & Brochures',
                  desc: 'Pulls real-time pricing, RERA/CRDA approvals, plot sizes, photos & Google Maps pins from your inventory.',
                },
                {
                  step: '03',
                  icon: CalendarCheck,
                  title: 'Conflict-Free Visit Booking',
                  desc: 'Checks open time slots, books or reschedules site visits automatically, and prevents double-booking.',
                },
                {
                  step: '04',
                  icon: Bot,
                  title: '24/7 Takeover & AI Coach',
                  desc: 'Agents can pause AI with 1 click, chat directly on WhatsApp, and get AI Deal Closer tips to win faster.',
                },
              ].map((item) => (
                <div key={item.step} className="bg-card border border-border rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="p-2.5 rounded-xl bg-accent/15 text-accent">
                      <item.icon className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-mono font-bold text-text-muted">{item.step}</span>
                  </div>
                  <h3 className="text-sm font-bold text-text-primary">{item.title}</h3>
                  <p className="text-xs text-text-muted leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Capabilities & Role Portals */}
        <section id="features" className="py-14 sm:py-18 max-w-6xl mx-auto px-4 sm:px-6">
          <div id="roles" className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-card border border-border rounded-2xl p-6 space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-accent">
                <ShieldCheck className="w-4 h-4" />
                <span>Builder Owner Portal</span>
              </div>
              <h3 className="text-base font-bold text-text-primary">Full Company Command Center</h3>
              <ul className="space-y-2 text-xs text-text-secondary">
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-accent shrink-0" /> Real-time leads, hot buyers &amp; AI automation metrics</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-accent shrink-0" /> Add ventures, plot sizes, photos &amp; PDF brochures</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-accent shrink-0" /> Provision Project Managers &amp; Sales Agents</li>
              </ul>
            </div>

            <div className="bg-card border border-border rounded-2xl p-6 space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
                <Building2 className="w-4 h-4" />
                <span>Project Manager Portal</span>
              </div>
              <h3 className="text-base font-bold text-text-primary">Venture-Scoped Operations</h3>
              <ul className="space-y-2 text-xs text-text-secondary">
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> Dedicated view for their assigned venture only</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> Manage project sales agents &amp; reassign leads</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> Track site visit outcomes &amp; buyer feedback</li>
              </ul>
            </div>

            <div className="bg-card border border-border rounded-2xl p-6 space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-warm">
                <Users className="w-4 h-4" />
                <span>Sales Agent Workspace</span>
              </div>
              <h3 className="text-base font-bold text-text-primary">Built to Close Faster</h3>
              <ul className="space-y-2 text-xs text-text-secondary">
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-warm shrink-0" /> Complete WhatsApp chat history &amp; buyer dossier</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-warm shrink-0" /> 1-click AI takeover &amp; live Meta WhatsApp replies</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-warm shrink-0" /> AI Deal Closer Coach with suggested follow-ups</li>
              </ul>
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
          <div className="rounded-2xl border border-accent/30 bg-gradient-to-r from-card via-[#0b2428] to-card p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-text-primary">Already an Osmida Ai Builder Partner?</h2>
              <p className="text-xs sm:text-sm text-text-muted mt-1">
                Sign in to manage your leads, live WhatsApp conversations, and site visits.
              </p>
            </div>
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-accent hover:bg-accent-hover text-white text-sm font-bold shadow-md shadow-accent/20 transition-all shrink-0"
            >
              <span>Client Login</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border py-6 text-center text-xs text-text-muted">
        <p>© {new Date().getFullYear()} Osmida Ai — Real Estate AI &amp; WhatsApp CRM</p>
      </footer>
    </div>
  );
}
