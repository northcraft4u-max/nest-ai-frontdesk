"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { UnderTheHoodToggle } from "@/components/UnderTheHoodToggle";

export default function SessionDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id || "";
  const [session, setSession] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    if (!id) return;
    fetch(`/api/sessions?id=${encodeURIComponent(id)}`)
      .then((r) => r.json())
      .then((d) => setSession(d.session || null))
      .catch(() => {});
  }, [id]);

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 p-6">
      <div className="mx-auto max-w-4xl space-y-6 rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold">Session Report View: {id}</h1>
          <Link href="/dashboard" className="text-sm font-medium text-teal-800 underline">
            Back to Dashboard
          </Link>
        </div>
        <p className="text-sm text-slate-700">
          {String(session?.summary || "Session details and logged events for Lakeshore People Academy.")}
        </p>
        <UnderTheHoodToggle>
          <pre>{JSON.stringify(session, null, 2)}</pre>
        </UnderTheHoodToggle>
      </div>
    </main>
  );
}