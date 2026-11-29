"use client";

import { useEffect, useState } from "react";
import {
  BarChart3,
  Bot,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Flame,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";

type RoleKey = "owner" | "manager" | "agent";

interface RoleData {
  key: RoleKey;
  label: string;
  title: string;
  scopeBadge: string;
  accentClass: string;
  kpis: { label: string; value: string; delta: string }[];
  funnel: { stage: string; count: string; pct: number }[];
  highlights: string[];
}

const ROLES: RoleData[] = [
  {
    key: "owner",
    label: "Owner",
    title: "Executive Builder Command Center",
    scopeBadge: "All Ventures & Global AI Control",
    accentClass: "text-orange-300 border-orange-400/30 bg-orange-400/10",
    kpis: [
      { label: "Total WhatsApp Leads", value: "342", delta: "+28% this month" },
      { label: "AI Scored HOT", value: "89", delta: "26% conversion" },
      { label: "Confirmed Visits", value: "47", delta: "Zero double-bookings" },
      { label: "Active Ventures", value: "4", delta: "Global AI: ON" },
    ],
    funnel: [
      { stage: "WhatsApp Enquiries", count: "342", pct: 100 },
      { stage: "AI Qualified (HOT / WARM)", count: "194", pct: 68 },
      { stage: "Slot Conflict Checked", count: "62", pct: 44 },
      { stage: "Site Visit Confirmed", count: "47", pct: 32 },
    ],
    highlights: [
      "Company-wide AI Kill Switch & project pricing control",
      "Cross-venture revenue, lead volume & agent performance",
      "Create Project Managers, Sales Agents & new Ventures",
    ],
  },
  {
    key: "manager",
    label: "Project Manager",
    title: "Venture Operations Workspace",
    scopeBadge: "Scoped to Assigned Venture Only",
    accentClass: "text-teal-200 border-teal-400/30 bg-teal-400/10",
    kpis: [
      { label: "Venture Enquiries", value: "128", delta: "Green Valley Phase 2" },
      { label: "Hot Buyers", value: "36", delta: "Ready for visit" },
      { label: "Scheduled Visits", value: "19", delta: "6 today" },
      { label: "Venture Agents", value: "5", delta: "Auto-routed" },
    ],
    funnel: [
      { stage: "Venture WhatsApp Leads", count: "128", pct: 100 },
      { stage: "Budget & BHK Matched", count: "81", pct: 72 },
      { stage: "Visit Slot Requested", count: "26", pct: 42 },
      { stage: "Confirmed on Calendar", count: "19", pct: 30 },
    ],
    highlights: [
      "Strictly isolated to assigned venture leads & visits",
      "Reassign leads & manage venture sales agents",
      "Track daily site-visit outcomes & agent follow-ups",
    ],
  },
  {
    key: "agent",
    label: "Sales Agent",
    title: "Personal Deal-Closing Desk",
    scopeBadge: "Assigned Leads Only",
    accentClass: "text-emerald-300 border-emerald-400/30 bg-emerald-400/10",
    kpis: [
      { label: "My Assigned Leads", value: "24", delta: "4 new today" },
      { label: "Hot Follow-ups", value: "9", delta: "Priority queue" },
      { label: "My Visits Today", value: "4", delta: "Reminders sent" },
      { label: "Manual Takeovers", value: "2", delta: "24h AI pause active" },
    ],
    funnel: [
      { stage: "Assigned Conversations", count: "24", pct: 100 },
      { stage: "AI Coach Analyzed", count: "18", pct: 75 },
      { stage: "Human Takeover Active", count: "9", pct: 48 },
      { stage: "Site Visits Completed", count: "6", pct: 34 },
    ],
    highlights: [
      "1-click 24h Human Takeover from the WhatsApp AI bot",
      "AI Deal Closer Coach with instant suggested replies",
      "Update visit outcomes (Visited / Confirmed / Rescheduled)",
    ],
  },
];

export default function RoleDashboardShowcase() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % ROLES.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [paused]);

  const role = ROLES[activeIdx];

  return (
    <div className="rounded-3xl border border-white/10 bg-[#0b3532]/85 p-5 sm:p-7 shadow-2xl backdrop-blur-xl">
      {/* Header + Role Switcher */}
      <div className="flex flex-col gap-4 border-b border-white/10 pb-5 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold text-orange-300">
            <BarChart3 size={17} /> Interactive Role-Based Dashboard Preview
          </p>
          <h3 className="mt-1 text-xl font-bold text-white">{role.title}</h3>
        </div>

        <div
          className="inline-flex rounded-2xl border border-white/10 bg-black/25 p-1"
          role="tablist"
          aria-label="Dashboard role views"
        >
          {ROLES.map((item, idx) => {
            const isActive = idx === activeIdx;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setActiveIdx(idx);
                  setPaused(true);
                }}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                  isActive
                    ? "bg-[#ff8a2e] text-[#04201f] shadow-md"
                    : "text-teal-100/70 hover:text-white"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scope Pill */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${role.accentClass}`}
        >
          {role.key === "owner" ? (
            <Building2 size={13} />
          ) : role.key === "manager" ? (
            <Users size={13} />
          ) : (
            <ShieldCheck size={13} />
          )}
          {role.scopeBadge}
        </span>
        <span className="flex items-center gap-1.5 text-xs text-teal-100/55">
          <Bot size={13} className="text-emerald-400" />
          {paused ? "Role selected" : "Auto-previewing all 3 portals"}
        </span>
      </div>

      {/* 4 Animated KPI Cards */}
      <div key={`${role.key}-kpis`} className="animate-pop mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {role.kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl border border-white/10 bg-black/25 p-4"
          >
            <p className="text-xs text-teal-100/60">{kpi.label}</p>
            <p className="mt-1.5 text-2xl font-extrabold text-white sm:text-3xl">{kpi.value}</p>
            <p className="mt-1 text-[11px] font-medium text-emerald-300">{kpi.delta}</p>
          </div>
        ))}
      </div>

      {/* Funnel + Role Highlights */}
      <div key={`${role.key}-body`} className="animate-pop mt-5 grid gap-5 lg:grid-cols-5">
        <div className="rounded-2xl border border-white/10 bg-black/25 p-4 lg:col-span-3">
          <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-100/70">
            <Flame size={14} className="text-orange-300" /> Live Conversion Funnel
          </p>
          <div className="space-y-3">
            {role.funnel.map((step) => (
              <div key={step.stage}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-teal-50/85">{step.stage}</span>
                  <span className="font-bold text-white">{step.count}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-2 rounded-full bg-gradient-to-r from-teal-400 to-[#ff8a2e] transition-all duration-700"
                    style={{ width: `${step.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/25 p-4 lg:col-span-2 flex flex-col justify-between">
          <div>
            <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-orange-300">
              <Sparkles size={14} /> What {role.label}s Can Do
            </p>
            <ul className="space-y-2.5 text-xs sm:text-sm text-teal-100/80">
              {role.highlights.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
            <CalendarCheck size={14} className="shrink-0" />
            <span>Synced in real time with WhatsApp &amp; Supabase RLS</span>
          </div>
        </div>
      </div>
    </div>
  );
}
