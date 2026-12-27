/** What the state of any game has, for it to be run, shown and sent. */
export type AnyState = Readonly<{
  /** Counts the steps, from 0. */
  step: number
  /** The step from which on it is played, or null during an opening scene. */
  playFrom: number | null
  players: readonly Readonly<{ id: string }>[]
}>
