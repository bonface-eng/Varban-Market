export type PersistenceResult = { ok: true } | { ok: false; error: string };

export async function persistWithRollback(
  persist: () => Promise<unknown>,
  rollback: () => void,
  errorMessage = 'Persistence failed.'
): Promise<PersistenceResult> {
  try {
    await persist();
    return { ok: true };
  } catch {
    try { rollback(); } catch (rollbackError) { console.error('Balance rollback failed:', rollbackError); }
    return { ok: false, error: errorMessage };
  }
}
