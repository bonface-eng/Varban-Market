import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function safeNextPath(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/client/dashboard";
  return value;
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return NextResponse.redirect(new URL("/login?authError=link", request.url));
  } else if (tokenHash && (type === "signup" || type === "recovery" || type === "email_change" || type === "magiclink")) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (error) return NextResponse.redirect(new URL("/login?authError=link", request.url));
  } else {
    return NextResponse.redirect(new URL("/login?authError=link", request.url));
  }

  const next = safeNextPath(url.searchParams.get("next"));
  return NextResponse.redirect(new URL(next, request.url));
}
