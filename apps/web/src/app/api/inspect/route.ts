import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase";

const memorySnapshots = new Map<string, Array<Record<string, unknown>>>();

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const sessionId: string | undefined = body.sessionId;
    const imageDataUrl: string | undefined = body.imageDataUrl;
    const caption: string = body.caption || "Uploaded inspection frame";

    if (!sessionId || !imageDataUrl) {
      return NextResponse.json(
        { error: "sessionId and imageDataUrl are required" },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    const snapId = `snap_${crypto.randomUUID().slice(0, 8)}`;
    const snapshotRecord = {
      id: snapId,
      url: imageDataUrl,
      caption,
      captured_at: nowIso,
    };

    const supabase = getSupabaseServerClient();
    if (supabase) {
      const { data: existing } = await supabase
        .from("sessions")
        .select("snapshots, events")
        .eq("id", sessionId)
        .single();

      const currentSnaps = Array.isArray(existing?.snapshots) ? existing.snapshots : [];
      const currentEvents = Array.isArray(existing?.events) ? existing.events : [];

      const nextSnaps = [...currentSnaps, snapshotRecord];
      const nextEvents = [
        ...currentEvents,
        {
          type: "snapshot.captured",
          timestamp: nowIso,
          payload: { snapshot_id: snapId, caption },
        },
      ];

      await supabase
        .from("sessions")
        .update({
          snapshots: nextSnaps,
          events: nextEvents,
          updated_at: nowIso,
        })
        .eq("id", sessionId);
    } else {
      const list = memorySnapshots.get(sessionId) || [];
      list.push(snapshotRecord);
      memorySnapshots.set(sessionId, list);
    }

    return NextResponse.json({ ok: true, snapshot: snapshotRecord });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save snapshot";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}