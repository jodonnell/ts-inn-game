/**
 * Random numbers from 0 to 1 that are the same every time, for how things are laid out or
 * drawn. What happens in a game is never drawn with it, as no state keeps it.
 */
export const randomFrom = (seed: number) => {
  let state = seed
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 0x100000000
  }
}
