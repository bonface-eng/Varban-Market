import "server-only";

const RESEND_ENDPOINT = "https://api.resend.com/emails";
function escapeHtml(value: string) {
  const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return value.replace(/[&<>"']/g, (char) => entities[char] || char);
}
export async function sendResendEmail(input: { to: string; subject: string; html: string; text?: string; replyTo?: string }) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!key || !from) throw new Error("Resend is not configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL.");
  const response = await fetch(RESEND_ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [input.to], subject: input.subject, html: input.html, text: input.text, ...(input.replyTo ? { reply_to: input.replyTo } : {}) }),
    cache: "no-store",
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof result?.message === "string" ? result.message : `Resend delivery failed (${response.status}).`);
  return { id: typeof result?.id === "string" ? result.id : null };
}
export function brandedEmail(title: string, intro: string, actionLabel?: string, actionUrl?: string, note?: string) {
  const button = actionLabel && actionUrl ? `<p style="margin:28px 0"><a href="${escapeHtml(actionUrl)}" style="background:#191719;color:#fff;padding:14px 22px;text-decoration:none;font-weight:700;border-radius:6px;display:inline-block">${escapeHtml(actionLabel)}</a></p>` : "";
  return `<!doctype html><html><body style="margin:0;background:#f7f7f5;font-family:Arial,sans-serif;color:#191719"><div style="max-width:600px;margin:32px auto;background:#fff;border:1px solid #e5e7eb;padding:36px 28px"><p style="font-size:12px;letter-spacing:2px;font-weight:700;color:#64748b">SKYDALE GLOBAL MARKET</p><h1 style="font-size:24px">${escapeHtml(title)}</h1><p style="font-size:15px;line-height:1.7">${escapeHtml(intro)}</p>${button}${note ? `<p style="font-size:12px;line-height:1.6;color:#64748b">${escapeHtml(note)}</p>` : ""}<hr style="border:0;border-top:1px solid #e5e7eb;margin:28px 0"><p style="font-size:11px;color:#64748b">If you did not request this message, you can safely ignore it. Skydale Global Market will never ask you to disclose your password or verification code.</p></div></body></html>`;
}
export function safeEmailText(value: unknown, max = 5000) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
