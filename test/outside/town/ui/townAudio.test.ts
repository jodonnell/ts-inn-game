import { packOf } from "@/src/outside/town/sim/packing"
import { beforeEach, expect, it, vi } from "vitest"
import type { Night } from "@/src/outside/town/sim/state"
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
  const baker = { ...quiet.baker!, does: "follows" as const }
  expect(heard(quiet, { ...quiet, baker })).toHaveLength(1)
})

it("gurgles every now and then while fuel runs out of the car beside one", () => {
  const { id, cap } = TOWN.cars![0]
  const gurgles = (at: Point, runs: number) => {
    const audio = createTownAudio("ann")
    for (let ran = 0; ran <= runs; ran += 1)
      audio.follow({ ...quiet, cars: { [id]: ran } }, { map: TOWN, at })
    const { length } = Howl.played
    Howl.played = []
    return length
  }
  const { takes, reach } = NIGHT.siphon
  expect(gurgles(cap, 0)).toBe(0)
  expect(gurgles(cap, takes)).toBeGreaterThan(3)
  expect(gurgles(cap, takes)).toBeLessThan(takes / 10)
  expect(gurgles({ x: cap.x + 3 * reach, y: cap.y }, takes)).toBe(0)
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
})
