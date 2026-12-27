import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { asksAt } from "@/src/sim/stories/cast"
import type { CastId, CastMember } from "@/src/sim/stories/memory"
import { settleDown } from "@/src/sim/stories/seated"
import { tick } from "@/src/sim/tick"
import { middleOf, type Place } from "@/src/sim/world"
import { HOUR } from "../saturday"
import { PRESS } from "../states"
import { answered, castIn, innAt, standingAt } from "./playing"

/*
 * Those of the stories who stand at the desk, or lean on it, and have something to say there.
 */

const { behind } = world.counter!
const { playerHalfSize } = CONFIG
/** All along behind the desk, where a player stands for whoever comes. */
const ALONG = Array.from({ length: 15 }, (_, i): Place => ({
  x:
    behind.x +
    playerHalfSize +
    Math.round((i * (behind.width - 2 * playerHalfSize)) / 14),
  y: middleOf(behind).y,
}))
const tapAt = (state: GameState, place: Place) => {
  const there = standingAt(state, place)
  return interactionsOf(world, there, there.players[0], CONFIG).tap
}

/** An inn with one of them where who comes to the desk to ask stands. */
const inn = innAt(16 * HOUR)
const asking = (who: CastId): CastMember => ({
  ...{ who, does: "asks", since: inn.step, place: asksAt(world, CONFIG) },
})
const withCastOf = (member: CastMember): GameState => ({
  ...inn,
  stories: { beats: [], cast: [member] },
})
const noSeats = { ...world, seats: [] }

const THERE: [string, CastId, () => GameState][] = [
  [
    "who finds no free seat to wait in",
    "crewe",
    () => {
      const member = asking("crewe")
      const state = withCastOf(member)
      return settleDown(noSeats, state, member, "creweWaits", CONFIG)
    },
  ],
]

describe("who stands at the desk in a story", () => {
  it.each(THERE)("%s, can be talked to from all behind it", (_, who, there) => {
    const state = there()
    for (const place of ALONG)
      expect(tapAt(state, place)).toEqual({ kind: "talk", guest: who })
    // And from beside them, as ever
    const { place } = castIn(state, who)!
    expect(tapAt(state, place)).toEqual({ kind: "talk", guest: who })
  })

  it("are heard out from there", () => {
    const start = standingAt(
      withCastOf({ ...asking("crewe"), toTell: "creweAsks" }),
      ALONG[0],
    )
    const { id } = start.players[0]
    const talks = tick(world, start, { [id]: PRESS })
    expect(talks.players[0].talk?.guest).toBe("crewe")
    const said = answered(talks, "coverForHer")
    expect(said.players[0].said?.choice).toBe("coverForHer")
  })

  it("can't while they have nothing to say", () => {
    for (const place of ALONG)
      expect(tapAt(withCastOf(asking("crewe")), place)).not.toMatchObject({
        kind: "talk",
      })
  })
})
