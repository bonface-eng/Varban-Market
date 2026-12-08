/**
 * @fileOverview Password policy for email/password sign-up.
 *
 * Supabase Auth enforces the server-side password rules. This file gives users
 * immediate feedback; keep it aligned with the target project's Auth settings.
 */

export const PASSWORD_POLICY = {
  minLength: 8,
  maxLength: 128,
  requireUppercase: true,
  requireLowercase: true,
  requireNumeric: true,
  requireSpecial: true,
} as const;

/** The exact characters Firebase counts as "special" (anything else does not satisfy the rule). */
export const PASSWORD_SPECIAL_CHARACTERS = "^$*.[]{}()?-\"!@#%&/\\,><':;|_~`+=";

export interface PasswordCheck {
  id: "length" | "uppercase" | "lowercase" | "numeric" | "special";
  label: string;
  met: boolean;
}

export function evaluatePassword(password: string): { checks: PasswordCheck[]; valid: boolean } {
  const p = PASSWORD_POLICY;
  const checks: PasswordCheck[] = [
    {
      id: "length",
      label: `At least ${p.minLength} characters`,
      met: password.length >= p.minLength && password.length <= p.maxLength,
    },
  ];
  if (p.requireUppercase) checks.push({ id: "uppercase", label: "One uppercase letter (A-Z)", met: /[A-Z]/.test(password) });
  if (p.requireLowercase) checks.push({ id: "lowercase", label: "One lowercase letter (a-z)", met: /[a-z]/.test(password) });
  if (p.requireNumeric) checks.push({ id: "numeric", label: "One number (0-9)", met: /[0-9]/.test(password) });
  if (p.requireSpecial) {
    checks.push({
      id: "special",
      label: "One special character (e.g. ! @ # $ %)",
      met: [...password].some((c) => PASSWORD_SPECIAL_CHARACTERS.includes(c)),
    });
  }
  return { checks, valid: checks.every((c) => c.met) };
}

export const PASSWORD_POLICY_ERROR_CODE = "weak_password";

export function isPasswordPolicyError(err: any): boolean {
  const text = `${err?.code || ""} ${err?.message || ""}`;
  return text.includes(PASSWORD_POLICY_ERROR_CODE);
}
