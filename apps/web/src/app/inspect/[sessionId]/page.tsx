"use client";

import { useState, type ChangeEvent } from "react";
import { useParams } from "next/navigation";
import { UnderTheHoodToggle } from "@/components/UnderTheHoodToggle";

export default function CameraInspectorPage() {
  const params = useParams<{ sessionId: string }>();
  const sessionId = params?.sessionId || "sess_demo_001";

  const [caption, setCaption] = useState("Certificate / workshop document");
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [status, setStatus] = useState<string>("Capture or choose a photo to attach to this session.");
  const [saving, setSaving] = useState(false);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPreviewUrl(reader.result);
        setStatus(`Photo ready (${file.name}).`);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSendSnapshot() {
    if (!previewUrl) {
      setStatus("Please take or choose a photo first.");
      return;
    }
    setSaving(true);
    setStatus("Sending snapshot to session...");
    const res = await fetch("/api/inspect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId,
        imageDataUrl: previewUrl,
        caption,
      }),
    });
    const data = await res.json();
    setSaving(false);
    if (res.ok) {
      setStatus(`Snapshot saved (${data.snapshot.id}). The coordinator can now view it.`);
    } else {
      setStatus(data.error || "Failed to save snapshot.");
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 p-5">
      <div className="mx-auto max-w-md rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-teal-800">
          Lakeshore People Academy · Camera Inspector
        </p>
        <h1 className="text-xl font-bold">Share a Photo or Document</h1>
        <p className="text-sm text-slate-600">{status}</p>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            What are you showing?
          </label>
          <input
            type="text"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Open Camera or Pick Image
          </label>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="w-full text-sm text-slate-700"
          />
        </div>

        {previewUrl && (
          <img
            src={previewUrl}
            alt="Inspection preview"
            className="w-full rounded-xl border border-slate-200 object-cover max-h-64"
          />
        )}

        <button
          type="button"
          disabled={saving}
          onClick={handleSendSnapshot}
          className="w-full rounded-lg bg-teal-900 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
        >
          {saving ? "Uploading..." : "Send to Session"}
        </button>

        <UnderTheHoodToggle>
          <pre>{JSON.stringify({ sessionId, hasPreview: Boolean(previewUrl), caption }, null, 2)}</pre>
        </UnderTheHoodToggle>
      </div>
    </main>
  );
}