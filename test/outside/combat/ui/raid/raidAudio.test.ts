import { beforeEach, expect, it, vi } from "vitest"
import { SLOT } from "@/src/outside/combat/sim/raid/hearing"
import { mindAt } from "@/src/outside/combat/sim/raid/minds"
import type { Mood } from "@/src/outside/combat/sim/raid/state"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import { createRaidAudio } from "@/src/outside/combat/ui/raid/raidAudio"
import { EMPTY, quietYard, runner, TILE } from "../../sim/yard/play"
import { Howl, resetHowler } from "../../../../shared/ui/fakeHowler"

vi.mock("howler", () => import("../../../../shared/ui/fakeHowler"))
beforeEach(() => resetHowler())

const EAR = EMPTY.starts[0]
const yardWith = (mood: Mood, tiles = 3): Yard => {
  const at = { x: EAR.x + tiles * TILE, y: EAR.y }
  const mind = { ...mindAt({ ...at, wanders: 0 }, 0), mood }
  return { ...quietYard(), foes: { foe: runner(at.x, at.y, { mind }) } }
}
const listen = (yards: readonly Yard[]) => {
  const audio = createRaidAudio(EMPTY)
  yards.forEach((yard, now) => audio.hear(yard, now, EAR))
}

it("plays each sound once, from the side that it comes from", () => {
  listen(Array.from({ length: 4 * SLOT }, () => yardWith("wanders")))
  expect(Howl.played.length).toBeGreaterThan(2)
  expect(Howl.played.length).toBeLessThan(6)
  for (const { pan } of Howl.played) expect(pan).toBeGreaterThan(0)
})

it("plays it more softly from further away", () => {
  const loud = (tiles: number) => {
    resetHowler()
    listen(Array.from({ length: 2 * SLOT }, () => yardWith("wanders", tiles)))
    return Math.max(...Howl.played.map(({ volume }) => volume))
  }
  expect(loud(2)).toBeGreaterThan(loud(7))
})

it("tells at once of who has noticed somebody", () => {
  listen([yardWith("dozes"), yardWith("dozes")])
  const before = Howl.played.length
  listen([yardWith("dozes"), yardWith("chases")])
  expect(Howl.started.slice(before)).toContain("shout")
})
