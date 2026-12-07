import { NextRequest, NextResponse } from "next/server";
import { loadWorkshopConfig } from "@/lib/config";
import { sendNestReportEmail } from "@/lib/reports";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const reportType = body.reportType || "session_report";
    const session = body.session || {};
    const config = loadWorkshopConfig();

    const callerName = session?.caller?.name || "Prospective Attendee";
    const outcome = session?.outcome || "open";
    const summary =
      session?.summary ||
      "Lakeshore People Academy front-desk session logged with intake, consent, and workshop details.";

    const subjectMap: Record<string, string> = {
      session_report: `[Nest Workshop Desk] Session Report: ${callerName} (${outcome})`,
      urgent_alert: `[URGENT] High-Priority Enquiry / Handoff — ${config.demo_client.name}`,
      daily_digest: `[7:00 AM Digest] Daily Workshop Registrations & Enquiries — ${config.demo_client.name}`,
      monthly_report: `[Monthly PDF Report] Performance & Seat Summary — ${config.demo_client.name}`,
    };

    const subject = body.subject || subjectMap[reportType] || subjectMap.session_report;

    const html = `
      <div style="font-family: sans-serif; color: #0f172a; line-height: 1.5;">
        <h2>${config.demo_client.name} — ${reportType.replace("_", " ").toUpperCase()}</h2>
        <p><strong>Caller / Attendee:</strong> ${callerName}</p>
        <p><strong>Outcome:</strong> ${outcome}</p>
        <p><strong>Summary:</strong> ${summary}</p>
        <p>A PDF summary is attached to this email.</p>
      </div>
    `;

    const pdfLines = [
      `Client: ${config.demo_client.name} (${config.demo_client.city})`,
      `Report Type: ${reportType}`,
      `Caller: ${callerName}`,
      `Outcome: ${outcome}`,
      `Summary: ${summary}`,
    ];

    const delivery = await sendNestReportEmail({
      reportType,
      subject,
      html,
      pdfTitle: `${config.project_name} - ${reportType}`,
      pdfLines,
      toEmail: body.toEmail,
    });

    return NextResponse.json({ ok: true, delivery });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to send report email";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}