import { beforeEach, expect, it, vi } from "vitest"
import { goOut } from "@/src/sim/town/leaving"
import type { Night } from "@/src/sim/town/state"
import { createSearchAudio } from "@/src/ui/town/searchAudio"
import { begun } from "../../sim/town/days"
import { Howl, resetHowler } from "../fakeHowler"

vi.mock("howler", () => import("../fakeHowler"))
beforeEach(() => resetHowler())

const first = begun(["ann", "ben"])
const quiet = goOut(first, first.town!).town!.night!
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
  const audio = createSearchAudio("ann")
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
  const took: Night = { ...open, packs: { ...open.packs, ann: ["tins"] } }
  expect(heard(open, took)).toHaveLength(1)
  const bag = { x: 0, y: 0, owner: "ann", what: ["tins"] as const, foes: [] }
  expect(heard({ ...quiet, bags: [bag] }, quiet)).toHaveLength(1)
  const baker = { ...quiet.baker!, does: "follows" as const }
  expect(heard(quiet, { ...quiet, baker })).toHaveLength(1)
})

it("lets what the other one looks into be", () => {
  const theirs: Night = { ...open, searches: { ben: search } }
  expect(heard(quiet, theirs)).toEqual([])
})

it("counts what was brought home", () => {
  const audio = createSearchAudio("ann")
  audio.count("piece")
  audio.count("all")
  const names = Howl.played.map(({ name }) => name)
  expect(new Set(names).size).toBe(2)
})

it("is gone once it is over", () => {
  createSearchAudio("ann").dispose()
  expect(Howl.all.length).toBeGreaterThan(0)
  for (const { isUnloaded } of Howl.all) expect(isUnloaded).toBe(true)
})
