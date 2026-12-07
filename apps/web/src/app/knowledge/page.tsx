"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { UnderTheHoodToggle } from "@/components/UnderTheHoodToggle";

interface DocItem {
  id: string;
  title: string;
  source_filename: string;
  created_at: string;
}

export default function KnowledgeBasePage() {
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [status, setStatus] = useState("");

  async function loadDocs() {
    const res = await fetch("/api/knowledge", { cache: "no-store" });
    const data = await res.json();
    setDocs(Array.isArray(data.documents) ? data.documents : []);
  }

  useEffect(() => {
    loadDocs();
  }, []);

  async function handleAddDoc() {
    if (!title.trim() || !content.trim()) {
      setStatus("Enter both a document title and content.");
      return;
    }
    setStatus("Chunking & embedding into pgvector...");
    const res = await fetch("/api/knowledge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, content }),
    });
    const data = await res.json();
    if (res.ok) {
      setStatus(`Indexed "${data.document.title}" (${data.chunksCreated} chunks).`);
      setTitle("");
      setContent("");
      loadDocs();
    } else {
      setStatus(data.error || "Failed to index document.");
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex items-center justify-between rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-800">
              Lakeshore People Academy · Knowledge Base
            </p>
            <h1 className="text-2xl font-bold">Approved Company Documents</h1>
          </div>
          <Link href="/dashboard" className="text-sm font-medium text-teal-800 underline">
            Back to Dashboard
          </Link>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-3">
            <h2 className="text-base font-semibold">Add Policy or Program Doc</h2>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Document title (e.g. Parking & Transit Policy)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              rows={6}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Paste approved policy, pricing, or workshop notes..."
              className="w-full rounded-lg border border-slate-300 p-3 text-sm"
            />
            <button
              type="button"
              onClick={handleAddDoc}
              className="rounded-lg bg-teal-900 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Index Document
            </button>
            {status && <p className="text-xs font-medium text-teal-900">{status}</p>}
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
            <h2 className="text-base font-semibold mb-3">Indexed Documents ({docs.length})</h2>
            <ul className="space-y-2 text-sm">
              {docs.map((d) => (
                <li key={d.id} className="rounded-xl border border-slate-200 p-3">
                  <p className="font-semibold">{d.title}</p>
                  <p className="text-xs text-slate-500">{d.source_filename}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <UnderTheHoodToggle>
          <pre>{JSON.stringify({ documentCount: docs.length, docs }, null, 2)}</pre>
        </UnderTheHoodToggle>
      </div>
    </main>
  );
}