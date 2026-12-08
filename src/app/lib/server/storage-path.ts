/**
 * Validate user-supplied R2 object keys and prefixes before any admin operation.
 * Object keys are not filesystem paths, but traversal-like segments and
 * ambiguous separators are rejected to keep scope checks predictable.
 */
export function isSafeStoragePath(value: unknown, allowTrailingSlash = true): value is string {
  if (typeof value !== "string" || !value || value.length > 1024) return false;
  if (value.startsWith("/") || value.includes("\\") || /[\u0000-\u001f\u007f]/.test(value)) return false;
  if (value.includes("//")) return false;
  const normalized = allowTrailingSlash ? value.replace(/\/+$/, "") : value;
  if (!normalized) return false;
  const segments = normalized.split("/");
  return segments.every(segment => segment.length > 0 && segment !== "." && segment !== "..");
}

export function isSafeStoragePrefix(value: unknown): value is string {
  if (value === "") return true;
  return isSafeStoragePath(value, true);
}
