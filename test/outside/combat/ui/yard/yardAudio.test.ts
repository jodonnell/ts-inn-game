import { beforeEach, expect, it, vi } from "vitest"
import type { Happening } from "@/src/outside/combat/sim/yard/happenings"
import { createYardAudio } from "@/src/outside/combat/ui/yard/yardAudio"
import { Howl, resetHowler } from "../../../../shared/ui/fakeHowler"

vi.mock("howler", () => import("../../../../shared/ui/fakeHowler"))
beforeEach(() => resetHowler())

const HERE = { x: 0, y: 0 }
const splash = (x = 0): Happening => ({ kind: "splash", x, y: 0 })
const hurt = (id: string): Happening => ({ kind: "hurt", id, ...HERE })
/** All but the crickets of the night */
const played = () => Howl.played.filter(({ name }) => name !== "crickets")
const mount = () => createYardAudio({ playerId: "ann", now: () => 0 })

it("plays what happens, and more softly further away", () => {
  const audio = mount()
  audio.hear(splash(), HERE)
  audio.hear(splash(12 * 3200), HERE)
  const [near, far] = played()
  expect(near.name).toBe("splash")
  expect(far.volume).toBeLessThan(near.volume)
})

it("plays only a few of the same at once, however many there are", () => {
  const audio = mount()
  for (let i = 0; i < 14; i += 1) audio.hear(splash(), HERE)
  expect(played().length).toBeLessThan(4)
})

it("is louder for who is hurt here than for the other", () => {
  const audio = mount()
  audio.hear(hurt("ann"), HERE)
  audio.hear(hurt("ben"), HERE)
  const [own, other] = played()
  expect(own.volume).toBeGreaterThan(other.volume)
})

it("is quiet once it is over", () => {
  mount().dispose()
  expect(Howl.all.length).toBeGreaterThan(5)
  for (const { isUnloaded } of Howl.all) expect(isUnloaded).toBe(true)
})
