/** Remove Firestore-invalid values without discarding valid finite numbers. */
export function cleanFirestoreData<T extends Record<string, any>>(value: T): T {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {} as T;
  return Object.fromEntries(
    Object.entries(value).filter(([, item]) =>
      item !== undefined && !(typeof item === 'number' && !Number.isFinite(item))
    )
  ) as T;
}
