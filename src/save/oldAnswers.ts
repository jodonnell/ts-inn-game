import type { SaidId } from "@/src/sim/dialogue"

/*
 * Answers that named a room, by the one that is there now, which names none. A save may have
 * one over somebody's head, and is read as if they had said the new one.
 */
const NOW: Readonly<Record<string, SaidId>> = {
  ...{ offerRoom5: "weHaveRoom", offerRoom: "weHaveRoom" },
  ...{ offerMaster: "weHaveRoom", letThemChoose: "weHaveRoom" },
  offerOther: "offerOther",
}

type Saying = Readonly<{
  said?: Readonly<{ choice?: string; since?: unknown }>
}>

/**
 * What a save says of the state, with the answers that there are now. None of them names a
 * room, as those did. What is no state at all is left for others to refuse.
 */
export const withNewAnswers = <T extends Readonly<Record<string, unknown>>>(
  state: T,
): T => {
  const { players } = state
  if (!Array.isArray(players)) return state
  return {
    ...state,
    players: (players as readonly (Saying | null)[]).map((player) => {
      const { choice = "", since } = player?.said ?? {}
      return Object.hasOwn(NOW, choice)
        ? { ...player, said: { choice: NOW[choice], since } }
        : player
    }),
  }
}
