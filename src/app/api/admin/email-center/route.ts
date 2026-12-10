import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { sendResendEmail, safeEmailText } from "@/app/lib/server/resend-email";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  try {
    await verifyAdmin(req);
    const db = getAdminFirestore();
    const snap = await db.collection("users").limit(500).get();
    const recipients = snap.docs.map(doc => {
      const data = doc.data(), profile = data.profile || {}, status = data.status || {};
      const email = typeof profile.email === "string" ? profile.email : "";
      return { uid: doc.id, email, name: profile.fullName || [profile.firstName, profile.lastName].filter(Boolean).join(" ") || email, role: status.role || "Trader" };
    }).filter(item => item.email.includes("@"));
    return NextResponse.json({ recipients }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Admin email center GET]", error);
    return NextResponse.json({ error: "Recipient directory could not be loaded." }, { status: 503 });
  }
}
export async function POST(req: NextRequest) {
  try {
    const admin = await verifyAdmin(req);
    const body = await req.json().catch(() => ({}));
    const subject = safeEmailText(body.subject, 180);
    const message = safeEmailText(body.message, 10000);
    const ids = Array.isArray(body.recipientIds) ? [...new Set(body.recipientIds.filter((id: unknown) => typeof id === "string"))] : [];
    if (ids.length > 100) return NextResponse.json({ error: "Send to a maximum of 100 recipients per campaign. Split larger audiences into separate sends." }, { status: 400 });
    if (!subject || !message || !ids.length) return NextResponse.json({ error: "Choose recipients and enter a subject and message." }, { status: 400 });
    const db = getAdminFirestore();
    const docs = await Promise.all(ids.map((uid: string) => db.collection("users").doc(uid).get()));
    const targets = docs.map(doc => {
      const data = doc.data() || {}, email = data.profile?.email;
      return { uid: doc.id, email: typeof email === "string" ? email.trim() : "" };
    }).filter(item => item.email.includes("@"));
    if (!targets.length) return NextResponse.json({ error: "No valid recipient email addresses were found." }, { status: 400 });
    const htmlEntities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    const htmlMessage = message.split(/\n{2,}/).map((part: string) => `<p style="line-height:1.7">${part.replace(/[&<>"']/g, (character: string) => htmlEntities[character] || character).replace(/\n/g, "<br>")}</p>`).join("");
    let sent = 0;
    let failed = 0;
    for (let offset = 0; offset < targets.length; offset += 5) {
      const batch = targets.slice(offset, offset + 5);
      const results = await Promise.allSettled(batch.map(async target => {
        const result = await sendResendEmail({ to: target.email, subject, html: `<div style="max-width:620px;margin:24px auto;padding:28px;font-family:Arial,sans-serif;color:#191719;background:#fff;border:1px solid #e5e7eb"><p style="font-size:12px;font-weight:bold;letter-spacing:2px">SKYDALE GLOBAL MARKET</p><h2>${subject.replace(/[&<>"']/g, "")}</h2>${htmlMessage}<hr style="border:0;border-top:1px solid #eee;margin-top:28px"><p style="font-size:11px;color:#777477">Sent by Skydale Global Market administration.</p></div>` });
        return { uid: target.uid, email: target.email, resendId: result.id };
      }));
      sent += results.filter(result => result.status === "fulfilled").length;
      failed += results.length - results.filter(result => result.status === "fulfilled").length;
    }
    await db.collection("adminEmailLogs").add({ subject, message, audienceCount: targets.length, sent, failed, recipientIds: targets.map(t => t.uid), sentBy: admin.uid, sentByEmail: admin.email || null, createdAt: Date.now() });
    return NextResponse.json({ ok: failed === 0, sent, failed, total: targets.length });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Admin email center POST]", error);
    return NextResponse.json({ error: "Email campaign could not be sent." }, { status: 503 });
  }
}
