import { expect, it } from "vitest"
import { createEars, type HowHeard, type Sound } from "@/src/session/sounds"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import type { Junk, Place } from "@/src/sim/world"
import { emptyInn } from "../sim/sallysDay"
import { HOUR } from "../sim/saturday"

/*
 * What is heard of junk that somebody breaks up in the cellar.
 */

const room = world.rooms[world.cellar!]
const { hitEvery } = CONFIG.cellar
const JUNK: readonly string[] = ["chop", "clang", "crash"]
const one = (kind: Junk["kind"]) =>
  room.junk!.find((piece) => piece.kind === kind)!

/** What ann hears of it who stands there while it gets so much work in each step. */
const heardOf = (
  kind: Junk["kind"],
  {
    place = room.markers.entrance,
    steps = 2 * hitEvery,
    perStep = 1,
  }: { place?: Place; steps?: number; perStep?: number } = {},
) => {
  const { id } = one(kind)
  const { workSteps } = CONFIG.cellar.junk[kind]
  const heard: { sound: Sound; at: number; how?: HowHeard }[] = []
  let at = 0
  const ears = createEars({
    ...{ world, playerId: "ann", loop: () => {}, hush: () => {} },
    play: (sound, how) => {
      if (JUNK.includes(sound)) heard.push({ sound, at, how })
    },
  })
  const start = emptyInn(CONFIG.cellar.opensOn, 12 * HOUR)
  for (; at <= steps; at += 1) {
    const work = workSteps - steps + perStep * at
    const junk: GameState["junk"] = {
      [id]: work >= workSteps ? "gone" : { work },
    }
    ears({
      ...{ ...start, step: start.step + at, junk },
      players: [{ id: "ann", place }],
    })
  }
  return heard
}
const names = (heard: ReturnType<typeof heardOf>) =>
  heard.map(({ sound }) => sound)

it("is a blow every now and then, of wood or of iron, and a crash at the end", () => {
  for (const kind of ["chair", "wardrobe"] as const) {
    const heard = names(heardOf(kind))
    expect(heard.filter((each) => each === "crash")).toHaveLength(1)
    expect(heard).toContain("chop")
    expect(heard).not.toContain("clang")
  }
  const bed = names(heardOf("bedframe"))
  expect(bed).toContain("clang")
  expect(bed.filter((each) => each === "crash")).toHaveLength(1)
  const blows = heardOf("wardrobe", { steps: 5 * hitEvery }).filter(
    ({ sound }) => sound === "chop",
  )
  for (const [i, { at }] of blows.slice(1).entries())
    expect(at - blows[i].at).toBe(hitEvery)
})

it("is nothing of a piece that is only begun", () => {
  expect(heardOf("wardrobe", { perStep: 0 })).toEqual([])
})

it("is heard faintly next door, and not at the other end of the inn", () => {
  const closet = world.rooms["supply-closet"].markers["cellar-door"]
  const { how: near } = heardOf("wardrobe")[0]
  const { how: beyond } = heardOf("wardrobe", { place: closet })[0]
  expect(beyond!.loudness).toBeGreaterThan(0)
  expect(beyond!.loudness).toBeLessThan(near!.loudness / 2)
  const far = world.rooms["manager-room"].floors[0]
  expect(heardOf("wardrobe", { place: far })).toEqual([])
})
