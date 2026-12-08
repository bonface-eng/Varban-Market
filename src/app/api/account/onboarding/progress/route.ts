import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { createUserServerClient } from "@/lib/supabase/user-server";

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "no-store" };
function guideId(value: unknown) {
  if (typeof value !== "string" || value.length < 1 || value.length > 120 || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  return value;
}
function authFailure(error: unknown) {
  if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status, headers: noStore });
  console.error("[Onboarding progress] Request failed", error instanceof Error ? error.message : "Unknown error");
  return NextResponse.json({ error: "Guide progress is temporarily unavailable. Please retry." }, { status: 500, headers: noStore });
}

export async function GET(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const id = guideId(req.nextUrl.searchParams.get("guideId"));
    if (!id) return NextResponse.json({ error: "A valid guide identifier is required." }, { status: 400, headers: noStore });
    const db = createUserServerClient(user.idToken);
    const { data, error } = await db.from("onboarding_progress").select("guide_id,current_step,total_steps,completed_steps,completed,dismissed,completed_at,updated_at")
      .eq("user_id", user.uid).eq("guide_id", id).maybeSingle();
    if (error) throw error;
    return NextResponse.json({ progress: data ? {
      guideId: data.guide_id, currentStep: data.current_step, totalSteps: data.total_steps,
      completedSteps: data.completed_steps, completed: data.completed, dismissed: data.dismissed,
      completedAt: data.completed_at, updatedAt: data.updated_at,
    } : null }, { headers: noStore });
  } catch (error) { return authFailure(error); }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const body = await req.json().catch(() => null);
    const id = guideId(body?.guideId);
    const totalSteps = Number(body?.totalSteps);
    const currentStep = Number(body?.currentStep);
    if (!body || !id || !Number.isInteger(totalSteps) || totalSteps < 1 || totalSteps > 200 || !Number.isInteger(currentStep) || currentStep < 0 || currentStep >= totalSteps || typeof body.completed !== "boolean" || typeof body.dismissed !== "boolean") {
      return NextResponse.json({ error: "Guide progress is invalid." }, { status: 400, headers: noStore });
    }
    const completedSteps = Array.isArray(body.completedSteps)
      ? [...new Set<number>(body.completedSteps.filter((step: unknown): step is number => Number.isInteger(step) && Number(step) >= 0 && Number(step) < totalSteps))].sort((a, b) => a - b)
      : [];
    const db = createUserServerClient(user.idToken);
    const now = new Date().toISOString();
    const { data, error } = await db.from("onboarding_progress").upsert({
      user_id: user.uid, guide_id: id, current_step: currentStep, total_steps: totalSteps,
      completed_steps: completedSteps, completed: body.completed, dismissed: body.dismissed,
      completed_at: body.completed ? now : null, updated_at: now,
    }, { onConflict: "user_id,guide_id" }).select("guide_id,current_step,total_steps,completed_steps,completed,dismissed,completed_at,updated_at").single();
    if (error) throw error;
    return NextResponse.json({ ok: true, progress: data }, { headers: noStore });
  } catch (error) { return authFailure(error); }
}
