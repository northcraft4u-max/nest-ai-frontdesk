"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { UnderTheHoodToggle } from "@/components/UnderTheHoodToggle";

interface SessionItem {
  id: string;
  channel: string;
  room_name: string;
  urgency: string;
  agent_state: string;
  outcome: string;
  summary?: string | null;
  caller?: { name?: string | null; email?: string | null };
  handoff?: { mode?: string; target?: string | null; reason?: string | null };
  intake?: Record<string, { value?: unknown; status?: string }>;
  transcript?: Array<{ turn: number; speaker: string; text: string }>;
  updated_at?: string;
}

export default function OpsDashboardPage() {
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [modeBanner, setModeBanner] = useState<string>("Monitoring live sessions.");
  const [actionBadge, setActionBadge] = useState<string>("Standby");
  const [emailStatus, setEmailStatus] = useState<string>("");
  const [seats, setSeats] = useState([
    { title: "Leadership Essentials (Mar 18–19, 2027)", remaining: 12, total: 20 },
    { title: "Difficult Conversations (Mar 25, 2027)", remaining: 9, total: 18 },
    { title: "HR for Small Business (Apr 8 & 15, 2027)", remaining: 14, total: 20 },
  ]);

  async function loadSessions() {
    try {
      const res = await fetch("/api/sessions", { cache: "no-store" });
      const data = await res.json();
      const list: SessionItem[] = Array.isArray(data.sessions) ? data.sessions : [];
      setSessions(list);
      setSelectedId((prev) => prev || (list[0]?.id ?? ""));
    } catch {
      // ignore transient poll error
    }
  }

  useEffect(() => {
    loadSessions();
    const timer = setInterval(loadSessions, 4000);
    return () => clearInterval(timer);
  }, []);

  const activeSession = sessions.find((s) => s.id === selectedId) || sessions[0] || null;

  async function handleControlMode(mode: "listen_in" | "take_over") {
    const label = mode === "listen_in" ? "Listening in (Silent)" : "Taken over by Coordinator";
    setActionBadge(label);

    if (!activeSession) {
      setModeBanner(`${label} — ready for next session.`);
      return;
    }

    setModeBanner(`${label} on session ${activeSession.id}...`);
    await fetch("/api/sessions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: activeSession.id,
        event: {
          type: "handoff.requested",
          payload: { mode, actor: "coordinator" },
        },
        updates: {
          handoff: {
            required: mode === "take_over",
            mode,
            target: "coordinator_console",
            reason:
              mode === "take_over"
                ? "Coordinator took over live session"
                : "Coordinator listening in silently",
            brief_spoken: null,
            completed_at: new Date().toISOString(),
          },
        },
      }),
    });

    setModeBanner(`${label} for session ${activeSession.id}.`);
    loadSessions();
  }

  async function handleSendReport(
    reportType: "session_report" | "urgent_alert" | "daily_digest" | "monthly_report"
  ) {
    setEmailStatus(`Sending ${reportType}...`);
    const res = await fetch("/api/reports/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reportType,
        session: activeSession,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setEmailStatus(
        data.delivery?.sent
          ? `Sent ${reportType} to ${data.delivery.to}`
          : `Prepared ${reportType} (${data.delivery?.reason || "local mode"})`
      );
    } else {
      setEmailStatus(data.error || "Could not send report");
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-800">
              Lakeshore People Academy · Live Ops
            </p>
            <h1 className="text-2xl font-bold">Workshop Desk Command Dashboard</h1>
            <p className="text-sm text-slate-600 mt-1">{modeBanner}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-teal-100 px-3 py-1 text-xs font-semibold text-teal-900">
              {actionBadge}
            </span>
            <Link
              href="/room/lpa-march-cohort"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium bg-white hover:bg-slate-50"
            >
              Video Room
            </Link>
            <Link
              href="/knowledge"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium bg-white hover:bg-slate-50"
            >
              Knowledge Base
            </Link>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="space-y-6">
            <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200">
              <h2 className="text-base font-semibold mb-3">
                Live Call & Room Board ({sessions.length})
              </h2>
              {sessions.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No sessions recorded yet. Join a room or start a session to see live activity.
                </p>
              ) : (
                <div className="space-y-2">
                  {sessions.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedId(s.id)}
                      className={`w-full text-left rounded-xl border p-3 transition ${
                        activeSession?.id === s.id
                          ? "border-teal-700 bg-teal-50/60"
                          : "border-slate-200 bg-white hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span>{s.caller?.name || s.room_name}</span>
                        <span className="uppercase text-teal-800">{s.agent_state}</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        {s.channel.toUpperCase()} · Urgency: {s.urgency} · {s.outcome}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200">
              <h2 className="text-base font-semibold mb-3">Live Workshop Seats</h2>
              <div className="space-y-3">
                {seats.map((w, idx) => (
                  <div
                    key={w.title}
                    className="rounded-xl bg-slate-50 p-3 border border-slate-100"
                  >
                    <p className="text-sm font-medium">{w.title}</p>
                    <div className="mt-1 flex items-center justify-between text-xs text-slate-600">
                      <span>
                        {w.remaining} of {w.total} seats left
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSeats((prev) =>
                            prev.map((item, i) =>
                              i === idx && item.remaining > 0
                                ? { ...item, remaining: item.remaining - 1 }
                                : item
                            )
                          )
                        }
                        className="rounded bg-teal-900 px-2 py-1 text-white font-medium"
                      >
                        -1 Seat
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="lg:col-span-2 space-y-6">
            <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-lg font-semibold">
                    {activeSession
                      ? `Session: ${activeSession.id}`
                      : "Live Transcript & Intake Card"}
                  </h2>
                  {activeSession && (
                    <Link
                      href={`/sessions/${activeSession.id}`}
                      className="text-xs text-teal-800 underline"
                    >
                      Open full session & report view
                    </Link>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleControlMode("listen_in")}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50"
                  >
                    Listen in
                  </button>
                  <button
                    type="button"
                    onClick={() => handleControlMode("take_over")}
                    className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500"
                  >
                    Take over
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/60">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                    Intake Card
                  </h3>
                  {activeSession?.intake && Object.keys(activeSession.intake).length > 0 ? (
                    <ul className="space-y-2 text-sm">
                      {Object.entries(activeSession.intake).map(([k, v]) => (
                        <li
                          key={k}
                          className="flex items-center justify-between rounded bg-white p-2 border border-slate-100"
                        >
                          <span className="font-medium text-slate-700">{k}</span>
                          <span className="text-xs px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-semibold">
                            {String(v?.value ?? "—")} ({v?.status || "empty"})
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Intake fields populate as conversation progresses.
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/60">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                    Streaming Transcript
                  </h3>
                  {activeSession?.transcript && activeSession.transcript.length > 0 ? (
                    <div className="space-y-2 max-h-56 overflow-y-auto text-sm">
                      {activeSession.transcript.map((t) => (
                        <div
                          key={t.turn}
                          className="rounded bg-white p-2 border border-slate-100"
                        >
                          <span className="font-semibold uppercase text-xs text-teal-900">
                            {t.speaker}:{" "}
                          </span>
                          <span>{t.text}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">No transcript turns captured yet.</p>
                  )}
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-200">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  Email & PDF Reports (Resend)
                </h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleSendReport("session_report")}
                    className="rounded-lg bg-teal-900 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    Send Session Report (HTML + PDF)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSendReport("urgent_alert")}
                    className="rounded-lg bg-rose-700 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-600"
                  >
                    Send Urgent Alert
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSendReport("daily_digest")}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-slate-50"
                  >
                    Send Daily Digest
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSendReport("monthly_report")}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-slate-50"
                  >
                    Send Monthly PDF
                  </button>
                </div>
                {emailStatus && (
                  <p className="mt-2 text-xs font-medium text-teal-900">{emailStatus}</p>
                )}
              </div>
            </div>
          </section>
        </div>

        <UnderTheHoodToggle>
          <pre>{JSON.stringify({ sessionCount: sessions.length, activeSession }, null, 2)}</pre>
        </UnderTheHoodToggle>
      </div>
    </main>
  );
}