export interface IntakeFieldSpec {
  key: string;
  label: string;
  type: "string" | "number" | "boolean";
  required: boolean;
}

export interface DemoClientProfile {
  name: string;
  city: string;
  address?: string;
  contact_email: string;
  transfer_phone: string;
  timezone: string;
}

export interface BrandingSpec {
  primary_color: string;
  accent_color: string;
  surface_color: string;
  voice_persona: string;
}

export interface ComplianceSpec {
  ai_disclosure_required: boolean;
  recording_consent_required: boolean;
  forbidden_voice_fields: string[];
  outbound_requires_existing_relationship: boolean;
  escalation_rules: string[];
}

export interface EmailConfigSpec {
  session_report_enabled: boolean;
  urgent_alert_enabled: boolean;
  daily_digest_time: string;
  weekly_summary_day: string;
  weekly_summary_time: string;
  monthly_report_day: number;
  include_transcript_in_email: boolean;
}

export interface NicheConfig {
  client_id: string;
  project_key: string;
  project_name: string;
  niche_label: string;
  tagline: string;
  demo_client: DemoClientProfile;
  branding: BrandingSpec;
  supported_languages: string[];
  compliance: ComplianceSpec;
  intake_fields: IntakeFieldSpec[];
  enabled_tools: string[];
  demo_docs: string[];
  email_config: EmailConfigSpec;
  dashboard_widgets: string[];
}
