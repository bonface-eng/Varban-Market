/** Shared, validated Supabase project configuration. Never put secret keys here. */
export function getSupabasePublicConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY."
    );
  }

  let projectHost = "";
  try { projectHost = new URL(url).hostname; } catch {}
  if (projectHost !== "rduervwwhfdkkfnahsqq.supabase.co") {
    throw new Error("Supabase configuration points to the wrong project. Use rduervwwhfdkkfnahsqq.");
  }

  return { url, publishableKey };
}

export function getSupabaseSecretKey() {
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!secretKey) throw new Error("SUPABASE_SECRET_KEY is not configured for this server environment.");
  return secretKey;
}
