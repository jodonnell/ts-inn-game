import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { asksAt } from "@/src/sim/stories/cast"
import type { BeatId, CastId, CastMember } from "@/src/sim/stories/memory"
import { settleDown } from "@/src/sim/stories/seated"
import { tick } from "@/src/sim/tick"
import { middleOf, type Place } from "@/src/sim/world"
import { HOUR } from "../saturday"
import { PRESS } from "../states"
import {
  answered,
  begun,
  castIn,
  innAt,
  playedUntil,
  standingAt,
} from "./playing"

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

/** Once somebody has come in for a part of a story, and has something to say. */
const comes = (
  beat: BeatId,
  who: CastId,
  start?: Parameters<typeof begun>[1],
) =>
  playedUntil(
    begun(beat, start),
    (state) => castIn(state, who)?.toTell !== undefined,
    2 * HOUR,
  )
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
  ["Dot, with what she has seen", "dot", () => comes("dot-1", "dot")],
  ["Dot, whose taxi is broken", "dot", () => comes("dot-2", "dot", { day: 3 })],
  [
    "Dot, once it runs",
    "dot",
    () => comes("dot-3", "dot", { past: [["dot-2"]] }),
  ],
  ["Helen, for car keys", "helen", () => comes("affair-5-collided", "helen")],
  [
    "Mr. Jones, who wants his money",
    "gordon",
    () => withCastOf({ ...asking("gordon"), toTell: "gordonWantsMoney" }),
  ],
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
    const start = standingAt(comes("dot-2", "dot", { day: 3 }), ALONG[0])
    const { id } = start.players[0]
    const talks = tick(world, start, { [id]: PRESS })
    expect(talks.players[0].talk?.guest).toBe("dot")
    const said = answered(talks, "noTaxiHelp")
    expect(said.players[0].said?.choice).toBe("noTaxiHelp")
  })

  it("can't while they have nothing to say", () => {
    for (const place of ALONG)
      expect(tapAt(withCastOf(asking("gordon")), place)).not.toMatchObject({
        kind: "talk",
      })
  })
})
