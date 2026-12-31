/** What the state of any game has, for it to be run, shown and sent. */
export type AnyState = Readonly<{
  /** Counts the steps, from 0. */
  step: number
  players: readonly Readonly<{ id: string }>[]
}>
