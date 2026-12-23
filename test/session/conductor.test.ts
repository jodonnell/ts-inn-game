import { expect, it } from "vitest"
import { createConductor } from "@/src/session/conductor"
import { frenzyOf } from "@/src/sim/frenzy"
import type { GameState } from "@/src/sim/state"
import { quietInn as innWorld } from "../quietInn"
import { BEHIND_DESK, gameWith, IN_HALLWAY } from "../ui/inn"

/** What the music is told as a player sees a state. */
const toldTo = (playerId: string, state: GameState) => {
  const told: [number | null, boolean][] = []
  createConductor({
    ...{ world: innWorld, playerId },
    follow: (frenzy, isTalking) => told.push([frenzy, isTalking]),
  })(state)
  return told
}
const guest = gameWith({}).guests[0].id
const state = gameWith({
  ann: {
    place: BEHIND_DESK,
    talk: { guest, line: "needsRoom", since: 0 },
  },
  bob: { place: IN_HALLWAY },
})

it("has the music go by how frantic it is, for every player", () => {
  const frenzy = frenzyOf(innWorld, state)
  expect(frenzy).not.toBeNull()
  for (const id of ["ann", "bob"]) expect(toldTo(id, state)[0][0]).toBe(frenzy)
})

it("tells only who talks to somebody to have it quieter", () => {
  expect(toldTo("ann", state)[0][1]).toBe(true)
  expect(toldTo("bob", state)[0][1]).toBe(false)
})
