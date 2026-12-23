import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { clockAt, weekdayOf } from "@/src/sim/clock"
import { CONFIG, type PurposeId, type TraitId } from "@/src/sim/config"
import { purposesFor } from "@/src/sim/purposes"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"

const PURPOSES = Object.keys(CONFIG.purposes) as PurposeId[]
const TRAITS = Object.keys(CONFIG.traits) as TraitId[]
const LATE: readonly TraitId[] = ["nightOwl", "partyAnimal"]
const games = Array.from({ length: 60 }, (_, seed) =>
  createGame(world, { seed, players: ["ann"] }),
)
const staying = games.map(({ guests }) =>
  guests.filter(({ wasHere }) => wasHere),
)

describe("what guests are here for", () => {
  it("is something else for each of the first four, and differs between games", () => {
    for (const guests of staying)
      expect(new Set(guests.map(({ purpose }) => purpose))).toEqual(
        new Set(PURPOSES),
      )
    for (const index of PURPOSES.keys())
      expect(new Set(staying.map((guests) => guests[index].purpose)).size).toBe(
        PURPOSES.length,
      )
  })

  it("shows a routine on the first day about every other time, by one who works and stays", () => {
    const working = staying.filter((guests) =>
      guests.some(
        ({ purpose, checksOut }) => purpose === "work" && checksOut > 0,
      ),
    )
    expect(working.length / staying.length).toBeGreaterThan(0.35)
    expect(working.length / staying.length).toBeLessThan(0.65)
  })

  it("can be anything for the walk-in", () => {
    const all = games.map(
      ({ guests }) => guests.find(({ wasHere }) => !wasHere)!.purpose,
    )
    expect(new Set(all)).toEqual(new Set(PURPOSES))
  })

  it("is to party for one who is up late, if there is one", () => {
    for (const guests of staying) {
      const { trait } = guests.find(({ purpose }) => purpose === "party")!
      expect(LATE).toContain(trait)
    }
    const early: TraitId[] = TRAITS.map(() => "earlyBird")
    const { purposes } = purposesFor(early, 1, CONFIG)
    expect(purposes.toSorted()).toEqual(PURPOSES.toSorted())
  })

  it("is besides their trait: who is here for work can have any", () => {
    const traits = staying.map(
      (guests) => guests.find(({ purpose }) => purpose === "work")!.trait,
    )
    expect(new Set(traits)).toEqual(new Set(TRAITS))
  })

  it("is work that they do from the inn for about half of those who work", () => {
    const all = games.flatMap(({ guests }) => guests)
    const workers = all.filter(({ purpose }) => purpose === "work")
    const here = workers.filter(({ worksHere }) => worksHere)
    expect(here.length / workers.length).toBeGreaterThan(0.35)
    expect(here.length / workers.length).toBeLessThan(0.65)
    expect(all.filter(({ worksHere }) => worksHere)).toEqual(here)
  })

  it("is secret: nothing that draws, says or shows anything asks for it", () => {
    for (const folder of ["src/ui", "src/render", "src/session"])
      for (const file of readdirSync(folder, { recursive: true })) {
        const path = join(folder, file.toString())
        if (!/\.tsx?$/.test(path)) continue
        expect(readFileSync(path, "utf8"), path).not.toMatch(
          /\b(purposes?|worksHere)\b/,
        )
      }
  })
})

it("has the days of the week that the date on screen has", () => {
  for (let day = 0; day < 9; day += 1)
    expect(weekdayOf(day)).toBe(clockAt(day * CONFIG.stepsPerDay).weekday)
})
