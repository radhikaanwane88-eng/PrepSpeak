import { NextResponse } from "next/server";
import { db } from "@/lib/store/db";
import { auditEntriesToCsv, verifyAuditChain } from "@/lib/security/audit";
import { requireRecruiterRole } from "@/lib/security/api-helpers";
import { hashIdentifier } from "@/lib/security/crypto";
import { getClientIp } from "@/lib/security/rate-limit";

export async function GET(req: Request) {
  const auth = requireRecruiterRole(req, "recruiter");
  if (auth.error) return auth.error;

  const url = new URL(req.url);
  const format = url.searchParams.get("format");
  const entries = db.listAudit(auth.session.orgId);
  const integrity = verifyAuditChain(entries);

  if (format === "csv") {
    db.appendAudit({
      orgId: auth.session.orgId,
      actorId: auth.session.userId,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "audit.exported",
      resourceType: "audit_log",
      resourceId: auth.session.orgId,
      ipHash: hashIdentifier(getClientIp(req), "ip-v1"),
      metadata: { rowCount: entries.length, format: "csv" },
    });
    const csv = auditEntriesToCsv(db.listAudit(auth.session.orgId));
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="hiresense-audit-log.csv"',
      },
    });
  }

  return NextResponse.json({
    entries: [...entries].reverse(),
    integrity,
  });
}
