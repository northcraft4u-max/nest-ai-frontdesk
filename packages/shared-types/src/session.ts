export type SessionChannel = "phone" | "web" | "video";
export type SessionUrgency = "low" | "normal" | "high" | "emergency";
export type AgentState = "idle" | "listening" | "thinking" | "speaking" | "transferred";
export type IntakeFieldStatus = "empty" | "partial" | "confirmed";
export type BookingStatus = "none" | "pending" | "confirmed" | "waitlisted" | "cancelled" | "rescheduled";
export type HandoffMode = "none" | "listen_in" | "take_over" | "warm_transfer";
export type SessionOutcome = "open" | "booked" | "waitlisted" | "escalated" | "info_only" | "abandoned";

export interface CallerInfo {
  name: string | null;
  phone: string | null;
  email: string | null;
  role_in_org: string | null;
  team_size: number | null;
}

export interface IntakeFieldValue {
  value: string | number | boolean | null;
  status: IntakeFieldStatus;
  source_turn: number | null;
}

export interface ConsentRecord {
  ai_disclosed: boolean;
  recording: boolean | null;
  sms: boolean | null;
  privacy_acknowledged: boolean;
  recorded_at: string | null;
}

export interface BookingRecord {
  status: BookingStatus;
  booking_type: string | null;
  reference_id: string | null;
  workshop_id: string | null;
  title: string | null;
  scheduled_for: string | null;
  payment_link_sent: boolean;
}

export interface HandoffRecord {
  required: boolean;
  mode: HandoffMode;
  target: string | null;
  reason: string | null;
  brief_spoken: string | null;
  completed_at: string | null;
}

export interface TranscriptTurn {
  turn: number;
  speaker: "agent" | "caller" | "staff";
  text: string;
  timestamp: string;
}

export interface CameraSnapshot {
  id: string;
  url: string;
  caption: string;
  captured_at: string;
}

export interface SessionEventItem {
  type: string;
  timestamp: string;
  payload: Record<string, unknown>;
}

export interface KnowledgeCitation {
  doc_title: string;
  section: string;
  question: string;
  timestamp: string;
}

export interface LatencyMetrics {
  ttfb_ms: number | null;
  stt_ms: number | null;
  llm_ms: number | null;
  tts_ms: number | null;
}

export interface SessionRecord {
  id: string;
  client_id: string;
  project: string;
  channel: SessionChannel;
  room_name: string;
  caller: CallerInfo;
  language: string;
  intent: string | null;
  urgency: SessionUrgency;
  agent_state: AgentState;
  intake: Record<string, IntakeFieldValue>;
  consent: ConsentRecord;
  booking: BookingRecord;
  handoff: HandoffRecord;
  transcript: TranscriptTurn[];
  snapshots: CameraSnapshot[];
  events: SessionEventItem[];
  knowledge_citations: KnowledgeCitation[];
  recording_url: string | null;
  summary: string | null;
  latency: LatencyMetrics;
  outcome: SessionOutcome;
  created_at: string;
  updated_at: string;
}
