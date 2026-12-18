/** Puts something in place of a part of a shader, which must be there. */
export const replaceIn = (code: string, part: string, by: string) => {
  if (!code.includes(part)) throw new Error(`The shader has no "${part}"`)
  return code.replace(part, by)
}
