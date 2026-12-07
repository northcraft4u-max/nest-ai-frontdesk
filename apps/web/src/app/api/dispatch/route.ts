import { NextRequest, NextResponse } from "next/server";
import { AgentDispatchClient } from "livekit-server-sdk";
import { loadWorkshopConfig } from "@/lib/config";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const roomName: string | undefined = body.roomName;
    const sessionId: string | undefined = body.sessionId;
    const agentName: string = body.agentName || "nest-workshop-desk";

    if (!roomName) {
      return NextResponse.json({ error: "roomName is required" }, { status: 400 });
    }

    const livekitUrl = process.env.LIVEKIT_URL;
    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;

    if (!livekitUrl || !apiKey || !apiSecret) {
      return NextResponse.json(
        { error: "LiveKit credentials missing in environment variables." },
        { status: 500 }
      );
    }

    const config = loadWorkshopConfig();
    const httpUrl = livekitUrl.replace(/^wss:\/\//i, "https://").replace(/^ws:\/\//i, "http://");
    const dispatchClient = new AgentDispatchClient(httpUrl, apiKey, apiSecret);

    const existing = await dispatchClient.listDispatch(roomName);
    const isActivelyRunning = existing.some((d) =>
      d.state?.jobs?.some((j) => j.state?.status === 1)
    );
    if (isActivelyRunning) {
      return NextResponse.json({ ok: true, roomName, alreadyDispatched: true });
    }
    await Promise.all(existing.map((d) => dispatchClient.deleteDispatch(d.id, roomName)));

    const metadata = JSON.stringify({
      session_id: sessionId || `sess_${roomName}`,
      client_id: config.client_id,
      project: config.project_key,
    });

    const dispatch = await dispatchClient.createDispatch(roomName, agentName, {
      metadata,
    });
    console.log("[dispatch]", roomName, agentName, dispatch.id);

    return NextResponse.json({ ok: true, roomName, dispatch });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to dispatch AI agent";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
