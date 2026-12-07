export type NestEventName =
  | "session.created"
  | "consent.recorded"
  | "agent.state_changed"
  | "transcript.turn_added"
  | "intake.field_updated"
  | "knowledge.searched"
  | "tool.executed"
  | "booking.created"
  | "snapshot.captured"
  | "handoff.requested"
  | "handoff.completed"
  | "session.completed";

export interface NestEventEnvelope<T = Record<string, unknown>> {
  event_id: string;
  session_id: string;
  event_name: NestEventName;
  emitted_by: "web_api" | "agent_worker" | "dashboard" | "webhook";
  timestamp: string;
  data: T;
}
