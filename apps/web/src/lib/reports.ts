import { Resend } from "resend";

function escapePdfText(input: string): string {
  return input
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

export function buildSimplePdfBuffer(title: string, lines: string[]): Buffer {
  const safeLines = [title, "", ...lines].slice(0, 42);
  const contentOps: string[] = ["BT", "/F1 12 Tf", "50 740 Td", "16 TL"];

  safeLines.forEach((line, idx) => {
    const clean = escapePdfText(line.slice(0, 92));
    if (idx === 0) {
      contentOps.push(`(${clean}) Tj`);
    } else {
      contentOps.push(`T* (${clean}) Tj`);
    }
  });

  contentOps.push("ET");
  const streamData = contentOps.join("\n");

  const objects: string[] = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamData, "utf8")} >>\nstream\n${streamData}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }

  const xrefStart = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return Buffer.from(pdf, "utf8");
}

export async function sendNestReportEmail(params: {
  reportType: "session_report" | "urgent_alert" | "daily_digest" | "monthly_report";
  subject: string;
  html: string;
  pdfTitle: string;
  pdfLines: string[];
  toEmail?: string;
}) {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.REPORT_FROM_EMAIL || "onboarding@resend.dev";
  const toEmail = params.toEmail || process.env.REPORT_TO_EMAIL || "northcraft4u@gmail.com";

  const pdfBuffer = buildSimplePdfBuffer(params.pdfTitle, params.pdfLines);

  if (!apiKey || apiKey.startsWith("your_")) {
    return {
      sent: false,
      simulated: true,
      reason: "RESEND_API_KEY not configured; generated report payload locally.",
      to: toEmail,
      from: fromEmail,
      pdfBytes: pdfBuffer.length,
    };
  }

  const resend = new Resend(apiKey);
  const result = await resend.emails.send({
    from: fromEmail,
    to: toEmail,
    subject: params.subject,
    html: params.html,
    attachments: [
      {
        filename: `${params.reportType}-${Date.now()}.pdf`,
        content: pdfBuffer.toString("base64"),
      },
    ],
  });

  return {
    sent: true,
    simulated: false,
    to: toEmail,
    from: fromEmail,
    pdfBytes: pdfBuffer.length,
    result,
  };
}