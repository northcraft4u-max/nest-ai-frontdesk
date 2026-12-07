"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Room, RoomEvent, Track } from "livekit-client";
import { UnderTheHoodToggle } from "@/components/UnderTheHoodToggle";

type RoleOption = "client" | "staff" | "ai_host" | "observer";

export default function WorkshopVideoRoomPage() {
  const params = useParams<{ code: string }>();
  const roomCode = params?.code || "lpa-leadership-room";

  const [role, setRole] = useState<RoleOption>("client");
  const [participantName, setParticipantName] = useState("Asif (Toronto)");
  const [sessionId, setSessionId] = useState<string>("");
  const [origin, setOrigin] = useState<string>("");
  const [connected, setConnected] = useState(false);
  const [joining, setJoining] = useState(false);
  const [statusText, setStatusText] = useState("Ready to join Lakeshore People Academy room.");
  const [checklist, setChecklist] = useState<Record<string, boolean>>({
    disclosed_ai: true,
    confirmed_cohort: false,
    reviewed_agenda: false,
    shared_inspect_link: false,
  });
  const [aiNotes, setAiNotes] = useState<string[]>([
    "AI Host greeting ready for early arrivals to Leadership Essentials (Toronto).",
    "Warm-up poll queued: 'What is your #1 goal for people leadership this quarter?'",
  ]);
  const [transferBrief, setTransferBrief] = useState(
    "Attendee asked about March Leadership Essentials seats and CPD details; handing off to trainer."
  );
  const [transferLog, setTransferLog] = useState<string>("");
  const [debugInfo, setDebugInfo] = useState<Record<string, unknown>>({});

  const roomRef = useRef<Room | null>(null);
  const stageHostRef = useRef<HTMLDivElement | null>(null);
  const mediaMountRef = useRef<HTMLDivElement | null>(null);
  const audioSinkRef = useRef<HTMLAudioElement | null>(null);

  function ensureMediaMount(): HTMLDivElement | null {
    if (!stageHostRef.current) return null;
    if (!mediaMountRef.current) {
      const mount = document.createElement("div");
      mount.className = "flex flex-wrap gap-3 items-center justify-center w-full";
      stageHostRef.current.appendChild(mount);
      mediaMountRef.current = mount;
    }
    return mediaMountRef.current;
  }

  function clearMediaMount() {
    if (mediaMountRef.current) {
      mediaMountRef.current.innerHTML = "";
    }
  }

  function attachTrackToStage(track: Track, label: string, muted = false) {
    const mount = ensureMediaMount();
    if (!mount) return;
    const el = track.attach();
    if (el instanceof HTMLVideoElement) {
      el.muted = muted;
      el.playsInline = true;
      el.autoplay = true;
      el.className = "w-full max-w-md rounded-xl border border-slate-700 bg-black object-cover";
    } else if (el instanceof HTMLAudioElement) {
      el.autoplay = true;
      el.muted = false;
      el.play().catch(() => {});
    }
    el.setAttribute("data-label", label);
    mount.appendChild(el);
  }

  useEffect(() => {
    setOrigin(window.location.origin);
    ensureMediaMount();

    const disconnectRoom = () => {
      void roomRef.current?.disconnect();
      roomRef.current = null;
    };
    window.addEventListener("beforeunload", disconnectRoom);

    return () => {
      window.removeEventListener("beforeunload", disconnectRoom);
      disconnectRoom();
      if (mediaMountRef.current && mediaMountRef.current.parentNode) {
        mediaMountRef.current.parentNode.removeChild(mediaMountRef.current);
      }
      mediaMountRef.current = null;
    };
  }, []);

  const dispatchedRoomsRef = useRef<Set<string>>(new Set());

  async function dispatchAiAgent(targetSessionId: string, force = false) {
    if (!force && dispatchedRoomsRef.current.has(roomCode)) {
      return;
    }
    try {
      const res = await fetch("/api/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomName: roomCode,
          sessionId: targetSessionId,
        }),
      });
      if (res.ok) {
        dispatchedRoomsRef.current.add(roomCode);
        setAiNotes((prev) => [
          `AI Front Desk worker dispatched to "${roomCode}".`,
          ...prev,
        ]);
      }
    } catch {
      // ignore if dispatch route not available
    }
  }

  async function handleJoinRoom(targetRole: RoleOption = role) {
    if (joining) return;
    setJoining(true);
    setStatusText(`Connecting as ${targetRole.toUpperCase()}...`);

    try {
      if (roomRef.current) {
        try {
          await roomRef.current.disconnect();
        } catch {
          // ignore disconnect error
        }
        roomRef.current = null;
      }
      clearMediaMount();

      const res = await fetch("/api/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: targetRole,
          participantName: participantName.trim() || "Guest",
          roomName: roomCode,
          channel: "video",
          callerName: participantName.trim() || "Guest",
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setConnected(false);
        setStatusText(data.error || "Could not join room.");
        setJoining(false);
        return;
      }

      setSessionId(data.sessionId);
      setDebugInfo({
        sessionId: data.sessionId,
        roomName: data.roomName,
        role: data.role,
        url: data.url,
      });

      const lkRoom = new Room({ audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });

      lkRoom.on(RoomEvent.ParticipantConnected, (participant) => {
        setAiNotes((prev) => [
          `Joined room: ${participant.name || participant.identity}`,
          ...prev,
        ]);
      });

      lkRoom.on(RoomEvent.TrackSubscribed, (track, _publication, participant) => {
        if (track.kind === Track.Kind.Audio && audioSinkRef.current) {
          const audio = audioSinkRef.current;
          audio.muted = false;
          audio.autoplay = true;
          track.attach(audio);
          audio.play().catch(() => {});
        } else if (track.kind === Track.Kind.Video) {
          attachTrackToStage(track, participant.identity, false);
        }
        setAiNotes((prev) => [
          `Live stream active from: ${participant.name || participant.identity}`,
          ...prev,
        ]);
      });

      lkRoom.on(RoomEvent.Disconnected, () => {
        setConnected(false);
        setStatusText("Disconnected from room.");
      });

      await lkRoom.connect(data.url, data.token);
      await lkRoom.startAudio();

      if (targetRole !== "observer") {
        try {
          await lkRoom.localParticipant.setCameraEnabled(true);
          await lkRoom.localParticipant.setMicrophoneEnabled(true);

          lkRoom.localParticipant.videoTrackPublications.forEach((pub) => {
            if (pub.track) {
              attachTrackToStage(pub.track, "local-camera", true);
            }
          });
        } catch {
          setStatusText(
            `Connected as ${targetRole.toUpperCase()} in "${roomCode}" (camera/mic permission skipped or unavailable).`
          );
        }
      }

      roomRef.current = lkRoom;
      setConnected(true);
      setStatusText(
        targetRole === "observer"
          ? `Connected as OBSERVER (read-only) in room "${roomCode}".`
          : `Connected as ${targetRole.toUpperCase()} in room "${roomCode}".`
      );

      if (targetRole === "client" || targetRole === "ai_host") {
        await dispatchAiAgent(data.sessionId);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Connection failed";
      setConnected(false);
      setStatusText(`Join error: ${msg}`);
    } finally {
      setJoining(false);
    }
  }

  async function handleLeaveRoom() {
    try {
      await roomRef.current?.disconnect();
    } catch {
      // ignore disconnect error
    }
    roomRef.current = null;
    clearMediaMount();
    setConnected(false);
    setStatusText("Left room.");
  }

  async function handleRoleChange(nextRole: RoleOption) {
    setRole(nextRole);
    if (connected) {
      await handleJoinRoom(nextRole);
    }
  }

  async function handleSimulatedWarmTransfer() {
    const activeSessionId = sessionId || `sess_local_${roomCode}`;
    const res = await fetch("/api/handoff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId: activeSessionId,
        reason: "Warm transfer to Lakeshore People Academy trainer",
        briefSpoken: transferBrief,
        urgent: false,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      const msg = `Simulated warm transfer to ${data.handoff.target}: "${data.handoff.brief_spoken}"`;
      setTransferLog(msg);
      setAiNotes((prev) => [msg, ...prev]);
    }
  }

  const inspectorPath = `/inspect/${sessionId || `sess_local_${roomCode}`}`;
  const inspectorLink = origin ? `${origin}${inspectorPath}` : inspectorPath;

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-800">
              Lakeshore People Academy · Toronto
            </p>
            <h1 className="text-2xl font-bold text-slate-900">
              Workshop & Discovery Room: {roomCode}
            </h1>
            <p className="text-sm text-slate-600 mt-1">{statusText}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={participantName}
              onChange={(e) => setParticipantName(e.target.value)}
              placeholder="Your name"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={role}
              onChange={(e) => handleRoleChange(e.target.value as RoleOption)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="client">Client (Attendee)</option>
              <option value="staff">Staff (Trainer / Coordinator)</option>
              <option value="ai_host">AI Host</option>
              <option value="observer">Observer (Read-only)</option>
            </select>
            {!connected ? (
              <button
                type="button"
                disabled={joining}
                onClick={() => handleJoinRoom(role)}
                className="rounded-lg bg-teal-900 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {joining ? "Joining..." : "Join Room"}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => dispatchAiAgent(sessionId || `sess_${roomCode}`, true)}
                  className="rounded-lg border border-teal-800 px-3 py-2 text-sm font-semibold text-teal-900 hover:bg-teal-50"
                >
                  Invite AI Host
                </button>
                <button
                  type="button"
                  onClick={handleLeaveRoom}
                  className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-600"
                >
                  Leave
                </button>
              </>
            )}
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="lg:col-span-2 space-y-6">
            <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-lg font-semibold">Live Room Stage</h2>
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-900">
                  AI Host Active · Disclosure On
                </span>
              </div>
              <div
                ref={stageHostRef}
                className="min-h-64 rounded-xl border border-dashed border-slate-300 bg-slate-900/95 p-4 text-white flex flex-col gap-3 items-center justify-center"
              >
                {!connected && (
                  <p className="text-sm text-slate-300">
                    Click <strong>Join Room</strong> to connect camera/mic and dispatch the AI Host.
                  </p>
                )}
                {connected && role === "observer" && (
                  <p className="text-sm text-slate-300">
                    Observer mode connected (read-only). Remote streams appear here when published.
                  </p>
                )}
              </div>
              <audio ref={audioSinkRef} autoPlay playsInline className="hidden" />

              <div className="mt-4 rounded-xl bg-teal-50/70 border border-teal-200 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-teal-900">
                  Camera & Document Inspector Link (SMS / Mobile)
                </p>
                <a
                  href={inspectorPath}
                  className="text-sm text-teal-900 underline mt-1 block break-all"
                >
                  {inspectorLink}
                </a>
              </div>
            </div>

            <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
              <h2 className="text-lg font-semibold mb-2">Simulated Warm Transfer to Trainer</h2>
              <p className="text-sm text-slate-600 mb-3">
                Tests the spoken brief and coordinator handoff before connecting a live SIP phone line.
              </p>
              <textarea
                rows={2}
                value={transferBrief}
                onChange={(e) => setTransferBrief(e.target.value)}
                className="w-full rounded-lg border border-slate-300 p-2.5 text-sm"
              />
              <div className="mt-3 flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleSimulatedWarmTransfer}
                  className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-500"
                >
                  Simulate Warm Transfer
                </button>
                {transferLog && (
                  <span className="text-xs font-medium text-emerald-700">{transferLog}</span>
                )}
              </div>
            </div>
          </section>

          <aside className="space-y-6">
            <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
              <h2 className="text-base font-semibold mb-3">Session Checklist</h2>
              <ul className="space-y-2.5 text-sm">
                {[
                  ["disclosed_ai", "AI disclosure & consent confirmed"],
                  ["confirmed_cohort", "Workshop or corporate team size noted"],
                  ["reviewed_agenda", "Venue / virtual joining details shared"],
                  ["shared_inspect_link", "Camera inspector link sent if needed"],
                ].map(([key, label]) => (
                  <li key={key} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={Boolean(checklist[key])}
                      onChange={(e) =>
                        setChecklist((prev) => ({ ...prev, [key]: e.target.checked }))
                      }
                      className="h-4 w-4 rounded border-slate-300"
                    />
                    <span>{label}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
              <h2 className="text-base font-semibold mb-3">AI Host Live Notes</h2>
              <ul className="space-y-2 text-sm text-slate-700">
                {aiNotes.map((note, i) => (
                  <li key={i} className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
                    {note}
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>

        <UnderTheHoodToggle>
          <pre>{JSON.stringify(debugInfo, null, 2)}</pre>
        </UnderTheHoodToggle>
      </div>
    </main>
  );
}
