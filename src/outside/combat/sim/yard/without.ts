/** Without what is no more: a state has no fields for nothing. */
export const without = <T extends object, K extends keyof T>(
  from: T,
  key: K,
): Omit<T, K> => {
  if (!(key in from)) return from
  const { [key]: _, ...rest } = from
  void _
  return rest
}
