import { NextRequest, NextResponse } from "next/server";
import { AccessToken } from "livekit-server-sdk";
import { loadWorkshopConfig } from "@/lib/config";
import { getSupabaseServerClient } from "@/lib/supabase";

type ParticipantRole = "client" | "staff" | "ai_host" | "observer";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const role: ParticipantRole = body.role || "client";
    const participantName: string = body.participantName || `${role}-${Date.now()}`;
    const roomName: string = body.roomName || `lpa-room-${Date.now()}`;
    const channel: "phone" | "web" | "video" = body.channel || "web";
    const callerName: string | null = body.callerName || null;

    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;
    const livekitUrl = process.env.LIVEKIT_URL;

    if (!apiKey || !apiSecret || !livekitUrl) {
      return NextResponse.json(
        { error: "LiveKit credentials are missing in environment variables." },
        { status: 500 }
      );
    }

    const config = loadWorkshopConfig();
    const sessionId = body.sessionId || `sess_${crypto.randomUUID()}`;

    const isObserver = role === "observer";
    const at = new AccessToken(apiKey, apiSecret, {
      identity: `${role}:${participantName}:${crypto.randomUUID().slice(0, 6)}`,
      name: participantName,
      ttl: "1h",
      metadata: JSON.stringify({
        session_id: sessionId,
        client_id: config.client_id,
        project: config.project_key,
        role
      })
    });

    at.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: !isObserver,
      canSubscribe: true,
      canPublishData: !isObserver,
      roomAdmin: role === "staff"
    });

    const token = await at.toJwt();
    const supabase = getSupabaseServerClient();

    if (supabase && role === "client") {
      const nowIso = new Date().toISOString();
      await supabase.from("sessions").upsert(
        {
          id: sessionId,
          client_id: config.client_id,
          project: config.project_key,
          channel,
          room_name: roomName,
          caller: {
            name: callerName,
            phone: null,
            email: null,
            role_in_org: null,
            team_size: null
          },
          language: "en-CA",
          intent: null,
          urgency: "normal",
          agent_state: "listening",
          intake: {},
          consent: {
            ai_disclosed: false,
            recording: null,
            sms: null,
            privacy_acknowledged: false,
            recorded_at: null
          },
          booking: {
            status: "none",
            booking_type: null,
            reference_id: null,
            workshop_id: null,
            title: null,
            scheduled_for: null,
            payment_link_sent: false
          },
          handoff: {
            required: false,
            mode: "none",
            target: null,
            reason: null,
            brief_spoken: null,
            completed_at: null
          },
          transcript: [],
          snapshots: [],
          events: [
            {
              type: "session.created",
              timestamp: nowIso,
              payload: { session_id: sessionId, room_name: roomName, channel }
            }
          ],
          knowledge_citations: [],
          recording_url: null,
          summary: null,
          latency: { ttfb_ms: null, stt_ms: null, llm_ms: null, tts_ms: null },
          outcome: "open",
          created_at: nowIso,
          updated_at: nowIso
        },
        { onConflict: "id", ignoreDuplicates: true }
      );
    }

    return NextResponse.json({
      token,
      url: livekitUrl,
      roomName,
      sessionId,
      role,
      project: config.project_key
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to generate token";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
