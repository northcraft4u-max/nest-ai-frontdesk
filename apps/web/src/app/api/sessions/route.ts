import { NextRequest, NextResponse } from "next/server";
import { loadWorkshopConfig } from "@/lib/config";
import { getSupabaseServerClient } from "@/lib/supabase";

const memorySessions = new Map<string, Record<string, unknown>>();

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  const supabase = getSupabaseServerClient();

  if (supabase) {
    if (id) {
      const { data, error } = await supabase.from("sessions").select("*").eq("id", id).single();
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 404 });
      }
      return NextResponse.json({ session: data });
    }

    const { data, error } = await supabase
      .from("sessions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ sessions: data || [] });
  }

  if (id) {
    const item = memorySessions.get(id);
    if (!item) return NextResponse.json({ error: "Session not found" }, { status: 404 });
    return NextResponse.json({ session: item });
  }

  return NextResponse.json({ sessions: Array.from(memorySessions.values()) });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const config = loadWorkshopConfig();
    const nowIso = new Date().toISOString();
    const sessionId: string = body.id || `sess_${crypto.randomUUID()}`;

    const record: Record<string, unknown> = {
      id: sessionId,
      client_id: body.client_id || config.client_id,
      project: body.project || config.project_key,
      channel: body.channel || "web",
      room_name: body.room_name || `lpa-room-${sessionId.slice(-6)}`,
      caller: body.caller || {
        name: null,
        phone: null,
        email: null,
        role_in_org: null,
        team_size: null
      },
      language: body.language || "en-CA",
      intent: body.intent ?? null,
      urgency: body.urgency || "normal",
      agent_state: body.agent_state || "listening",
      intake: body.intake || {},
      consent: body.consent || {
        ai_disclosed: false,
        recording: null,
        sms: null,
        privacy_acknowledged: false,
        recorded_at: null
      },
      booking: body.booking || {
        status: "none",
        booking_type: null,
        reference_id: null,
        workshop_id: null,
        title: null,
        scheduled_for: null,
        payment_link_sent: false
      },
      handoff: body.handoff || {
        required: false,
        mode: "none",
        target: null,
        reason: null,
        brief_spoken: null,
        completed_at: null
      },
      transcript: body.transcript || [],
      snapshots: body.snapshots || [],
      events: body.events || [
        { type: "session.created", timestamp: nowIso, payload: { session_id: sessionId } }
      ],
      knowledge_citations: body.knowledge_citations || [],
      recording_url: body.recording_url ?? null,
      summary: body.summary ?? null,
      latency: body.latency || { ttfb_ms: null, stt_ms: null, llm_ms: null, tts_ms: null },
      outcome: body.outcome || "open",
      created_at: body.created_at || nowIso,
      updated_at: nowIso
    };

    const supabase = getSupabaseServerClient();
    if (supabase) {
      const { data, error } = await supabase
        .from("sessions")
        .upsert(record, { onConflict: "id" })
        .select("*")
        .single();
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ session: data });
    }

    memorySessions.set(sessionId, record);
    return NextResponse.json({ session: record });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save session";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id: string | undefined = body.id;
    if (!id) {
      return NextResponse.json({ error: "Session id is required" }, { status: 400 });
    }

    const nowIso = new Date().toISOString();
    const supabase = getSupabaseServerClient();

    if (supabase) {
      const { data: existing } = await supabase.from("sessions").select("*").eq("id", id).single();
      const currentEvents = Array.isArray(existing?.events) ? existing.events : [];
      const newEvent = body.event
        ? [...currentEvents, { ...body.event, timestamp: body.event.timestamp || nowIso }]
        : currentEvents;

      const patchPayload: Record<string, unknown> = {
        ...body.updates,
        events: newEvent,
        updated_at: nowIso
      };

      const { data, error } = await supabase
        .from("sessions")
        .update(patchPayload)
        .eq("id", id)
        .select("*")
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ session: data });
    }

    const existing = memorySessions.get(id) || { id, events: [] };
    const prevEvents = Array.isArray(existing.events) ? existing.events : [];
    const updated = {
      ...existing,
      ...(body.updates || {}),
      events: body.event
        ? [...prevEvents, { ...body.event, timestamp: body.event.timestamp || nowIso }]
        : prevEvents,
      updated_at: nowIso
    };
    memorySessions.set(id, updated);
    return NextResponse.json({ session: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update session";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
