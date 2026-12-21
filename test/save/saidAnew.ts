type Said = Readonly<{ step: number; players: readonly object[] }>

/**
 * As a save of version 5 or before is read: whatever is being said is said anew,
 * from the step of the save.
 */
export const saidAnew = <T extends Said>(state: T): T => ({
  ...state,
  players: state.players.map((player) =>
    "talk" in player && player.talk
      ? { ...player, talk: { ...player.talk, since: state.step } }
      : player,
  ),
})
