import { expect, it } from "vitest"
import { createEars, type Sound } from "@/src/session/sounds"
import { THUMPS_EVERY } from "@/src/session/sounds/washer"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState, type Walker } from "@/src/sim/state"
import { hallwayOf } from "@/src/sim/washer"
import { middleOf, type Place } from "@/src/sim/world"

const HALLWAY = middleOf(innWorld.rooms[hallwayOf(innWorld)!].floors[0])
const game = createGame(innWorld, { seed: 1, players: ["ann"] })

/** What is heard at a place of a washer that does this, step by step, and how loud. */
const heardAt = (place: Place, all: readonly Walker["does"][]) => {
  const heard: { sound: Sound; loudness: number }[] = []
  const listen = createEars({
    ...{ world: innWorld, playerId: "ann", hush() {}, loop() {} },
    play: (sound, how) => {
      if (sound === "clunk" || sound === "powerOut")
        heard.push({ sound, loudness: how?.loudness ?? 1 })
    },
  })
  all.forEach((does, step) => {
    const walker: Walker = {
      ...{ place: HALLWAY, random: 1, began: 0, since: 0 },
      does,
    }
    const state: GameState = {
      ...{ ...game, step, playFrom: 0, walker },
      players: [{ id: "ann", place }],
    }
    listen(state)
  })
  return heard
}
const during = (does: Walker["does"], count = 3 * THUMPS_EVERY + 1) =>
  Array.from({ length: count }, () => does)

it("thumps as often as it shakes, loudest at a door, and not once it is off", () => {
  const [walks, bangs] = (["walks", "bangs"] as const).map((does) =>
    heardAt(HALLWAY, during(does)),
  )
  expect(walks.map(({ sound }) => sound)).toEqual(["clunk", "clunk", "clunk"])
  expect(bangs).toHaveLength(3)
  expect(bangs[0].loudness).toBeGreaterThan(walks[0].loudness)
  expect(heardAt(HALLWAY, during("off"))).toEqual([])
})

it("is heard behind the desk too, but softly", () => {
  const [far] = heardAt(innWorld.desk, during("bangs"))
  const [near] = heardAt(HALLWAY, during("bangs"))
  expect(far.loudness).toBeGreaterThan(0)
  expect(far.loudness).toBeLessThan(near.loudness / 2)
})

it("runs down as its plug is out", () => {
  const heard = heardAt(HALLWAY, ["held", "off", "off"])
  expect(heard.map(({ sound }) => sound)).toEqual(["powerOut"])
})
