import { packOf } from "@/src/outside/town/sim/packing"
import { beforeEach, expect, it, vi } from "vitest"
import type { Night } from "@/src/outside/town/sim/state"
import { WARES } from "@/src/outside/town/sim/gives"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { TOWN } from "@/src/outside/town/sim/theMap"
import type { Point } from "@/src/shared/sim/places"
import { createTownAudio } from "@/src/outside/town/ui/townAudio"
import { street } from "../sim/field"
import { Howl, resetHowler } from "../../../shared/ui/fakeHowler"

vi.mock("howler", () => import("../../../shared/ui/fakeHowler"))
beforeEach(() => resetHowler())

const quiet = street(["ann", "ben"]).night
const search = { spot: "box", since: 0 }
const open: Night = {
  ...quiet,
  lies: { box: ["tins", "silver"] },
  uncovered: { box: { shown: 0, took: 1 } },
  searches: { ann: search },
}
const shown = (many: number): Night => ({
  ...open,
  uncovered: { box: { shown: many, took: 0 } },
})
/** What is heard as one becomes the other. */
const heard = (...nights: readonly (Night | undefined)[]) => {
  const audio = createTownAudio("ann")
  audio.follow(nights[0])
  Howl.played = []
  nights.slice(1).forEach((night) => audio.follow(night))
  return Howl.played.map(({ name, rate }) => `${name} ${rate}`)
}

it("is quiet while nothing happens", () => {
  expect(heard(undefined, quiet, quiet)).toEqual([])
  expect(heard(open, open)).toEqual([])
})

it("has something opened, and each thing uncovered, heard, the better the finer", () => {
  expect(heard(quiet, open)).toHaveLength(1)
  const common = heard(open, shown(1))
  const rare = heard(shown(1), shown(2))
  expect(common).toHaveLength(1)
  expect(rare).toHaveLength(1)
  expect(rare).not.toEqual(common)
})

it("has what is taken, a bag that is fetched and the baker's freedom heard", () => {
  const took: Night = {
    ...open,
    packs: { ...open.packs, ann: packOf(["tins"]) },
  }
  expect(heard(open, took)).toHaveLength(1)
  const bag = { x: 0, y: 0, owner: "ann", what: ["tins"] as const, foes: [] }
  expect(heard({ ...quiet, bags: [bag] }, quiet)).toHaveLength(1)
  const drops = { one: { x: 0, y: 0, what: "cartridges" as const } }
  expect(heard({ ...quiet, drops }, quiet)).toHaveLength(1)
  expect(heard(quiet, { ...quiet, drops })).toEqual([])
  const captive = { ...quiet.captive!, does: "follows" as const }
  expect(heard(quiet, { ...quiet, captive })).toHaveLength(1)
})

it("has each stroke of the siphon heard by who is beside it", () => {
  const { id, cap } = TOWN.cars![0]
  const strokes = (at: Point, runs: number, first = 0, each = 1) => {
    const audio = createTownAudio("ann")
    for (let ran = first; ran <= runs; ran += each)
      audio.follow({ ...quiet, cars: { [id]: ran } }, { map: TOWN, at })
    const { length } = Howl.played.filter(({ name }) => name === "siphon")
    Howl.played = []
    return length
  }
  const { takes, reach, stroke } = NIGHT.siphon
  expect(strokes(cap, 0)).toBe(0)
  expect(strokes(cap, takes)).toBe(takes / stroke)
  expect(strokes({ x: cap.x + 3 * reach, y: cap.y }, takes)).toBe(0)
  // A slow window doesn't get to see each step.
  expect(strokes(cap, takes, 1, 2)).toBeGreaterThanOrEqual(takes / stroke - 1)
})

it("lets what the other one looks into be", () => {
  const theirs: Night = { ...open, searches: { ben: search } }
  expect(heard(quiet, theirs)).toEqual([])
})

it("counts what was brought home", () => {
  const audio = createTownAudio("ann")
  audio.count("piece")
  audio.count("all")
  const names = Howl.played.map(({ name }) => name)
  expect(new Set(names).size).toBe(2)
})

it("is gone once it is over", () => {
  createTownAudio("ann").dispose()
  expect(Howl.all.length).toBeGreaterThan(0)
  for (const { isUnloaded } of Howl.all) expect(isUnloaded).toBe(true)
})

it("ticks each second once one's time outdoors gets short", () => {
  const { most, warns } = NIGHT.clock
  const left = (steps: number, id = "ann"): Night => ({
    ...quiet,
    spent: { [id]: most - steps },
  })
  expect(heard(left(warns + 41), left(warns + 40))).toEqual([])
  expect(heard(left(warns - 19), left(warns - 20))).toHaveLength(1)
  expect(heard(left(warns - 25), left(warns - 26))).toEqual([])
  expect(heard(left(41, "ben"), left(40, "ben"))).toEqual([])
  // Who can be out longer has it get short later.
  const long = (night: Night) => ({ ...night, outdoors: { ann: 2 * most } })
  expect(heard(long(left(warns - 19)), long(left(warns - 20)))).toEqual([])
})

it("ticks at the end of the time that there is with a filter, and not at that without", () => {
  const { most, warns } = NIGHT.clock
  const { night } = street(["ann"], undefined, 1, ["filter"])
  const at = (steps: number): Night => ({ ...night, spent: { ann: steps } })
  expect(heard(at(most - 21), at(most - 20))).toEqual([])
  const { outdoors } = WARES.filter
  const last = outdoors - warns
  expect(heard(at(last + 19), at(last + 20))).toHaveLength(1)
})
