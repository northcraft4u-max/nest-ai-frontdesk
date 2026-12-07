import Link from "next/link";
import { loadWorkshopConfig } from "@/lib/config";
import { UnderTheHoodToggle } from "@/components/UnderTheHoodToggle";

const FEATURED_WORKSHOPS = [
  {
    id: "ws_leadership_mar2027",
    title: "Leadership Essentials for New Managers",
    dates: "March 18–19, 2027",
    format: "In-Person (Toronto) or Live Virtual",
    price: "$895 CAD + HST",
    seats: "12 seats remaining",
    summary: "Transitioning from peer to manager, 1-on-1 cadence, expectations, and delegation.",
  },
  {
    id: "ws_difficult_conv_mar2027",
    title: "Managing Difficult Conversations at Work",
    dates: "March 25, 2027",
    format: "Live Virtual or In-Person (Toronto)",
    price: "$545 CAD + HST",
    seats: "9 seats remaining",
    summary: "Structured scripts, de-escalation habits, fair documentation, and HR escalation.",
  },
  {
    id: "ws_hr_smb_apr2027",
    title: "HR for Small Business & Growing Teams",
    dates: "April 8 & April 15, 2027",
    format: "Live Virtual (2 half-days)",
    price: "$625 CAD + HST",
    seats: "14 seats remaining",
    summary: "Onboarding checklists, job descriptions, policies, and Ontario workplace awareness.",
  },
];

export default function LakeshoreShowcasePage() {
  const config = loadWorkshopConfig();

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-6xl px-6 py-10 space-y-10">
        <section className="rounded-3xl bg-teal-950 text-white p-8 md:p-12 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="rounded-full bg-amber-400/20 border border-amber-300/40 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-amber-200">
              {config.project_name} · {config.demo_client.city}
            </span>
            <span className="text-xs text-teal-200">
              AI Disclosed · No SIN/Card Numbers Over Voice · Ontario & CASL Aware
            </span>
          </div>

          <h1 className="mt-6 text-3xl md:text-5xl font-bold tracking-tight max-w-3xl">
            {config.demo_client.name} — Voice, Video & Front Desk Coordinator
          </h1>
          <p className="mt-4 text-base md:text-lg text-teal-100 max-w-2xl leading-relaxed">
            Built for people leaders, HR teams, and managers in Toronto and the GTA. Answers
            questions strictly from approved academy documents, registers workshop seats, books
            10+ seat corporate discovery calls, and hands off warmly to trainers.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/room/lpa-march-cohort"
              className="rounded-xl bg-amber-500 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-amber-400 transition"
            >
              Launch Live Workshop Room
            </Link>
            <Link
              href="/dashboard"
              className="rounded-xl bg-white/10 border border-white/20 px-5 py-3 text-sm font-semibold text-white hover:bg-white/15 transition"
            >
              Open Ops Dashboard
            </Link>
            <Link
              href="/knowledge"
              className="rounded-xl bg-white/10 border border-white/20 px-5 py-3 text-sm font-semibold text-white hover:bg-white/15 transition"
            >
              Manage Knowledge Base
            </Link>
            <Link
              href="/inspect/sess_lpa_demo"
              className="rounded-xl bg-white/10 border border-white/20 px-5 py-3 text-sm font-semibold text-white hover:bg-white/15 transition"
            >
              Camera Inspector
            </Link>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-800">
                2027 Public Cohorts
              </p>
              <h2 className="text-2xl font-bold">Featured Workshops & Programs</h2>
            </div>
            <p className="text-sm text-slate-600">
              Studio: {config.demo_client.address || "215 Spadina Ave, Suite 400, Toronto, ON"}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {FEATURED_WORKSHOPS.map((ws) => (
              <div
                key={ws.id}
                className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-teal-800">{ws.dates}</p>
                  <h3 className="text-lg font-bold text-slate-900">{ws.title}</h3>
                  <p className="text-sm text-slate-600">{ws.summary}</p>
                </div>
                <div className="pt-3 border-t border-slate-100 space-y-1 text-xs text-slate-700">
                  <p>
                    <strong>Format:</strong> {ws.format}
                  </p>
                  <p>
                    <strong>Tuition:</strong> {ws.price}
                  </p>
                  <p className="text-emerald-800 font-semibold">{ws.seats}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
            <h3 className="font-bold text-base">1. Grounded Voice & FAQ Triage</h3>
            <p className="text-sm text-slate-600 mt-2">
              Checks approved workshop catalogues, refund/transfer policies, parking & transit
              directions, FAQs, and trainer bios before answering.
            </p>
          </div>
          <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
            <h3 className="font-bold text-base">2. Live Video Room & Camera Link</h3>
            <p className="text-sm text-slate-600 mt-2">
              Role-aware rooms (`client`, `staff`, `ai_host`, `observer`), mobile camera
              snapshot inspector, and simulated warm trainer handoffs.
            </p>
          </div>
          <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
            <h3 className="font-bold text-base">3. Real-Time Ops & Email/PDF Logs</h3>
            <p className="text-sm text-slate-600 mt-2">
              Tracks intake fields, live seats, `Listen in` / `Take over` controls, and
              Resend HTML + PDF reports for session summaries, alerts, digests, and monthly reviews.
            </p>
          </div>
        </section>

        <UnderTheHoodToggle>
          <pre>{JSON.stringify(config, null, 2)}</pre>
        </UnderTheHoodToggle>
      </div>
    </main>
  );
}
