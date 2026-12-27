import { beforeEach, describe, expect, it, vi } from "vitest"
import { huntingAt } from "@/src/outside/combat/sim/raid/hunting"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { heardFrom, SLOT } from "@/src/outside/combat/sim/raid/hearing"
import type { Mood } from "@/src/outside/combat/sim/raid/state"
import type { Happening } from "@/src/outside/combat/sim/yard/happenings"
import type { HunterKind, Yard } from "@/src/outside/combat/sim/yard/state"
import { HUNTER_NOISES } from "@/src/outside/combat/ui/raid/hunterNoises"
import { createYardAudio } from "@/src/outside/combat/ui/yard/yardAudio"
import { Howl, resetHowler } from "../../../../shared/ui/fakeHowler"
import { heightOf, listenTo, RATE } from "../../../../shared/ui/listening"
import { EMPTY, quietYard, runner, TILE } from "../../sim/yard/play"

vi.mock("howler", () => import("../../../../shared/ui/fakeHowler"))
beforeEach(() => resetHowler())

/* What tells of those who hunt before one sees them, as scripts/make-hunters.mjs makes it. */

const EAR = EMPTY.starts[0]
const yardWith = (kind: HunterKind, tiles: number, mood: Mood): Yard => {
  const at = { x: EAR.x + tiles * TILE, y: EAR.y }
  const mind = { ...huntingAt(at, 0), mood }
  return {
    ...{ ...quietYard(), arena: "street" },
    foes: { foe: { ...runner(at.x, at.y, { mind }), kind } },
  }
}
const heard = (kind: HunterKind, tiles: number, mood: Mood) => [
  ...new Set(
    Array.from({ length: 30 }, (_, i) =>
      heardFrom(EMPTY, yardWith(kind, tiles, mood), i * SLOT, EAR),
    )
      .flat()
      .map(({ sound }) => sound),
  ),
]

describe("those who hunt", () => {
  it("are told apart by their steps, and one hears if one of clay is after somebody", () => {
    expect(heard("clay", 4, "hunts")).toEqual(["pads"])
    expect(heard("clay", 4, "chases")).toEqual(["gallops"])
    for (const mood of ["hunts", "chases", "listens"] as const)
      expect(heard("glazed", 4, mood)).toEqual(["clinks"])
  })

  it("are heard as they come running from further off than one sees", () => {
    const far = RAID.sight.far / TILE + 2
    expect(heard("clay", far, "chases")).toEqual(["gallops"])
    expect(heard("clay", far, "hunts")).toEqual([])
  })

  it("make noises of their own as they warn, shoot and break", () => {
    const at = { x: EAR.x, y: EAR.y }
    const all: Happening[] = (["clay", "glazed"] as const).flatMap((what) => [
      { ...at, kind: "warns", id: what, what },
      { ...at, kind: "burst", id: what, what, way: 0 },
    ])
    const audio = createYardAudio({ playerId: "ann", hasSides: true })
    Howl.played = []
    for (const each of [...all, { ...at, kind: "bang", way: 0 } as const])
      audio.hear(each, EAR)
    const names = Howl.played.map(({ name }) => name)
    expect(new Set(names).size).toBe(5)
    for (const name of names) expect(Object.keys(HUNTER_NOISES)).toContain(name)
  })
})

describe("each sound of theirs", () => {
  const files = Object.keys(HUNTER_NOISES)
  const lengthOf = (name: string) => listenTo(`hunter-${name}`).length / RATE

  it.each(files)(
    "%s is short, never clipped, and silent at its ends",
    (name) => {
      const samples = listenTo(`hunter-${name}`)
      const most = samples.reduce(
        (top, each) => Math.max(top, Math.abs(each)),
        0,
      )
      expect(lengthOf(name)).toBeLessThan(1.6)
      expect(most).toBeGreaterThan(0.4)
      expect(most).toBeLessThan(0.95)
      for (const each of [samples[0], ...samples.slice(-RATE / 200)])
        expect(Math.abs(each)).toBeLessThan(0.02)
    },
  )

  it("is low if it is clay, and high if it is porcelain", () => {
    const [low, high] = [
      ["gallops", "pads", "lumps"],
      ["clinks", "cocks", "shatters"],
    ].map((names) => names.map((name) => heightOf(listenTo(`hunter-${name}`))))
    expect(Math.max(...low)).toBeLessThan(Math.min(...high))
  })
})
