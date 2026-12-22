import { NextResponse } from "next/server";
import { db } from "@/lib/store/db";
import { verifySignedUrlToken } from "@/lib/security/crypto";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token");
  if (!token) {
    return NextResponse.json({ error: "Missing signed URL token." }, { status: 401 });
  }

  const check = verifySignedUrlToken(token);
  if (!check.valid) {
    return NextResponse.json({ error: `Signed URL rejected: ${check.reason}` }, { status: 403 });
  }

  const blob = db.getDecryptedBlob(check.blobKey);
  if (!blob) {
    return NextResponse.json({ error: "Encrypted object not found or expired per retention policy." }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(blob.data), {
    status: 200,
    headers: {
      "Content-Type": blob.contentType,
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
