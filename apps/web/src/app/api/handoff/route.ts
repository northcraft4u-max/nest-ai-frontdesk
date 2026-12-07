import { NextRequest, NextResponse } from "next/server";
import { loadWorkshopConfig } from "@/lib/config";
import { getSupabaseServerClient } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const sessionId: string | undefined = body.sessionId;
    const reason: string = body.reason || "Attendee requested trainer / coordinator";
    const briefSpoken: string =
      body.briefSpoken ||
      "Caller is asking about workshop seats/corporate training and requested a warm handoff.";
    const urgent: boolean = Boolean(body.urgent);

    if (!sessionId) {
      return NextResponse.json({ error: "sessionId is required" }, { status: 400 });
    }

    const config = loadWorkshopConfig();
    const nowIso = new Date().toISOString();

    const handoffRecord = {
      required: true,
      mode: "warm_transfer",
      target: config.demo_client.transfer_phone,
      reason,
      brief_spoken: briefSpoken,
      completed_at: nowIso,
    };

    const supabase = getSupabaseServerClient();
    if (supabase) {
      const { data: existing } = await supabase
        .from("sessions")
        .select("events")
        .eq("id", sessionId)
        .single();

      const currentEvents = Array.isArray(existing?.events) ? existing.events : [];
      const nextEvents = [
        ...currentEvents,
        {
          type: "handoff.requested",
          timestamp: nowIso,
          payload: {
            mode: "warm_transfer",
            target: config.demo_client.transfer_phone,
            reason,
            brief_spoken: briefSpoken,
            simulated_local: true,
          },
        },
      ];

      await supabase
        .from("sessions")
        .update({
          handoff: handoffRecord,
          urgency: urgent ? "high" : "normal",
          agent_state: "transferred",
          outcome: "escalated",
          events: nextEvents,
          updated_at: nowIso,
        })
        .eq("id", sessionId);
    }

    return NextResponse.json({
      ok: true,
      simulated: true,
      handoff: handoffRecord,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to trigger warm transfer";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}