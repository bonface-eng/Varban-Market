"use client";

import type { User } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Supabase Auth user with the small compatibility surface used by existing UI. */
export type AppUser = User & {
  uid: string;
  emailVerified: boolean;
  displayName: string | null;
  photoURL: string | null;
  getIdToken: (forceRefresh?: boolean) => Promise<string>;
  reload: () => Promise<void>;
};

export function toAppUser(user: User, supabase: SupabaseClient): AppUser {
  const metadata = user.user_metadata || {};
  return Object.assign({}, user, {
    uid: user.id,
    emailVerified: Boolean(user.email_confirmed_at),
    displayName: typeof metadata.full_name === "string" ? metadata.full_name : null,
    photoURL: typeof metadata.avatar_url === "string" ? metadata.avatar_url : null,
    async getIdToken(forceRefresh = false) {
      if (forceRefresh) await supabase.auth.refreshSession();
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session?.access_token) throw error || new Error("Your sign-in session has expired.");
      return data.session.access_token;
    },
    async reload() {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) throw error || new Error("Your sign-in session has expired.");
    },
  });
}
