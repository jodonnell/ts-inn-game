// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest"
import type { WholeState } from "@/src/game/sim/state"
import { createHumAudio } from "@/src/game/ui/humAudio"
import { Howl, resetHowler } from "../../shared/ui/fakeHowler"

vi.mock("howler", () => import("../../shared/ui/fakeHowler"))

/* A sound that goes on for as long as one hears it, as loud and as high as it is at the time. */

beforeEach(resetHowler)

const hears = (loud: number, pitch: number) =>
  ({ loud, pitch }) as unknown as WholeState
const told = (state: WholeState) =>
  state as unknown as Readonly<{ loud: number; pitch: number }>
const start = () =>
  createHumAudio(
    ...(["/hum.wav", 1] as const),
    (state) => told(state).loud,
    (state) => told(state).pitch,
  )

it("is as high as it is said to be, also as that changes", () => {
  const hum = start()
  hum.follow(hears(1, 0.8))
  expect(Howl.played).toMatchObject([{ rate: 0.8 }])
  hum.follow(hears(1, 0.5))
  expect(Howl.played).toMatchObject([{ rate: 0.5 }])
})

it("keeps the pitch that it had while it fades, and doesn't start for that", () => {
  const hum = start()
  hum.follow(hears(0, 0.5))
  expect(Howl.played).toEqual([])
  hum.follow(hears(1, 0.8))
  hum.follow(hears(0, 0.5))
  expect(Howl.played).toMatchObject([{ rate: 0.8 }])
})

it("has its pitch again after it was quiet for a while", () => {
  const hum = start()
  hum.follow(hears(1, 0.8))
  hum.quiet()
  hum.follow(hears(1, 0.8))
  expect(Howl.played.at(-1)).toMatchObject({ rate: 0.8 })
  expect(Howl.played).toHaveLength(2)
})
