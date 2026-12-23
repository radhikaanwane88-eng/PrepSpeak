import nodemailer from "nodemailer";
import { NextResponse } from "next/server";
import { z } from "zod";
import { guardRateLimit, requireCsrf } from "@/lib/security/api-helpers";
import { db } from "@/lib/store/db";

const emailSchema = z.object({
  to: z.string().email().max(180),
  candidateName: z.string().min(2).max(120),
  roleTitle: z.string().min(2).max(120).default("Software Engineer"),
  status: z.enum(["SELECTED", "SHORTLISTED", "NEXT_ROUND", "NOT_SELECTED"]),
  overallScore: z.number().min(0).max(10),
  aptitudeScore: z.number().min(0).max(10).optional(),
  technicalScore: z.number().min(0).max(10).optional(),
  codingScore: z.number().min(0).max(10).optional(),
  hrScore: z.number().min(0).max(10).optional(),
  feedback: z.string().min(3).max(2000),
  // Optional session-only Gmail SMTP credentials (never persisted or logged)
  gmailUser: z.string().email().optional(),
  gmailAppPassword: z.string().min(8).max(64).optional(),
});

function buildEmailContent(d: z.infer<typeof emailSchema>) {
  const headline =
    d.status === "SELECTED"
      ? "Congratulations! You Have Been Selected 🎉"
      : d.status === "SHORTLISTED"
        ? "Great News — You Are Shortlisted!"
        : d.status === "NEXT_ROUND"
          ? "Invitation to Next Interview Round"
          : "Update on Your Interview Application";

  const subject = `[HireSense AI] ${headline} — ${d.roleTitle}`;
  const scoreRows = [
    d.aptitudeScore !== undefined ? `Reasoning & Aptitude: ${d.aptitudeScore}/10` : null,
    d.technicalScore !== undefined ? `Technical Round: ${d.technicalScore}/10` : null,
    d.codingScore !== undefined ? `Live Coding Review: ${d.codingScore}/10` : null,
    d.hrScore !== undefined ? `HR & Personal Interview: ${d.hrScore}/10` : null,
  ].filter(Boolean);

  const plainText = [
    `Hi ${d.candidateName},`,
    "",
    headline,
    `Role: ${d.roleTitle}`,
    `Final Decision Status: ${d.status.replace("_", " ")}`,
    `Composite Score: ${d.overallScore}/10`,
    "",
    ...scoreRows,
    "",
    "Interviewer Feedback:",
    d.feedback,
    "",
    "Note: All hiring decisions are finalized by human recruiters using evidence-backed scorecards.",
    "",
    "Best regards,",
    "HireSense AI Hiring Team",
  ].join("\n");

  const accent =
    d.status === "SELECTED"
      ? "#059669"
      : d.status === "SHORTLISTED"
        ? "#0d9488"
        : d.status === "NEXT_ROUND"
          ? "#4f46e5"
          : "#64748b";

  const html = `
  <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;background:#ffffff;color:#0f172a">
    <div style="background:linear-gradient(135deg,${accent},#0f172a);padding:24px;color:#ffffff">
      <p style="margin:0;font-size:12px;letter-spacing:1.2px;text-transform:uppercase;opacity:0.9">HireSense AI · Official Interview Result</p>
      <h1 style="margin:8px 0 0;font-size:22px">${headline}</h1>
    </div>
    <div style="padding:24px">
      <p style="font-size:15px">Hi <strong>${d.candidateName}</strong>,</p>
      <p style="font-size:14px;color:#334155">Thank you for completing the 5-step live interview process for <strong>${d.roleTitle}</strong>. Here is your official hiring scorecard summary:</p>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin:16px 0">
        <p style="margin:0;font-size:13px;color:#475569">Final Status: <strong style="color:${accent}">${d.status.replace("_", " ")}</strong></p>
        <p style="margin:6px 0 12px;font-size:28px;font-weight:700;color:#0f172a">${d.overallScore}/10</p>
        ${scoreRows.map((r) => `<p style="margin:4px 0;font-size:13px;color:#334155">• ${r}</p>`).join("")}
      </div>
      <div style="border-left:3px solid ${accent};padding-left:12px;margin:16px 0">
        <p style="margin:0;font-size:12px;text-transform:uppercase;color:#64748b;font-weight:600">Personalized Feedback</p>
        <p style="margin:6px 0 0;font-size:14px;color:#1e293b">${d.feedback.replace(/\n/g, "<br/>")}</p>
      </div>
      <p style="font-size:11px;color:#64748b;margin-top:20px">Human-in-the-loop safeguard: Final hiring selections are reviewed and confirmed by human recruiters.</p>
    </div>
  </div>`;

  const gmailComposeUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
    d.to
  )}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(plainText)}`;

  return { subject, plainText, html, gmailComposeUrl };
}

export async function POST(req: Request) {
  const rl = await guardRateLimit(req, "auth");
  if (rl.error) return rl.error;
  const csrfErr = requireCsrf(req);
  if (csrfErr) return csrfErr;

  const body = await req.json().catch(() => null);
  const parsed = emailSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid email payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const content = buildEmailContent(d);
  const smtpUser = d.gmailUser || process.env.GMAIL_USER || "";
  const smtpPass = d.gmailAppPassword || process.env.GMAIL_APP_PASSWORD || "";

  let sentViaSmtp = false;
  let smtpError: string | null = null;
  let messageId: string | undefined;

  if (smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: smtpUser,
          pass: smtpPass.replace(/\s+/g, ""),
        },
      });
      const info = await transporter.sendMail({
        from: `"HireSense AI Hiring Team" <${smtpUser}>`,
        to: d.to,
        subject: content.subject,
        text: content.plainText,
        html: content.html,
      });
      sentViaSmtp = true;
      messageId = info.messageId;
    } catch (err) {
      smtpError = err instanceof Error ? err.message : "Gmail SMTP dispatch failed.";
    }
  }

  db.appendAudit({
    orgId: "org_hiresense_demo",
    actorId: smtpUser || "recruiter",
    actorEmail: smtpUser || "recruiter@hiresense.ai",
    actorRole: "recruiter",
    action: "candidate.decision",
    resourceType: "gmail_selection_email",
    resourceId: d.to,
    ipHash: rl.ipHash,
    metadata: {
      status: d.status,
      overallScore: d.overallScore,
      sentViaSmtp,
      mode: sentViaSmtp ? "gmail_smtp_live" : "gmail_compose_ready",
    },
  });

  return NextResponse.json({
    ok: true,
    sentViaSmtp,
    messageId,
    subject: content.subject,
    gmailComposeUrl: content.gmailComposeUrl,
    smtpConfigured: Boolean(smtpUser && smtpPass),
    smtpError,
    note: sentViaSmtp
      ? `Email delivered directly to ${d.to} via Gmail SMTP!`
      : "No Gmail App Password configured on server — click 'Open in Gmail' to send directly from your logged-in Gmail account, or enter a Gmail App Password for automatic SMTP sending.",
  });
}
