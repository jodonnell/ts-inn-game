// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import { createWatchers } from "@/src/shared/session/watchers"
import { cutPower } from "@/src/sim/power"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { createGameAudio } from "@/src/ui/gameAudio"
import { Howl, resetHowler } from "../shared/ui/fakeHowler"

vi.mock("howler", () => import("../shared/ui/fakeHowler"))
const { silent } = vi.hoisted(() => ({
  silent: () => ({
    ...{ follow() {}, pause() {}, setVolume() {}, dispose() {} },
    isHeardWithin: () => false,
  }),
}))
vi.mock("@/src/ui/music", () => ({ createMusic: silent }))
vi.mock("@/src/ui/morningMood", () => ({ createMorningMood: silent }))
vi.mock("@/src/ui/jukebox", () => ({ createJukebox: silent }))

beforeEach(resetHowler)

const first = createGame(innWorld, { seed: 1, players: ["ann"] })

/** The sound of it, by the end of the name of its file */
const LIGHTS_OUT = "out"

/** What is heard as the next state that is shown comes, of so many steps later. */
const heardAfter = (steps: number, isQuiet: boolean) => {
  let state: GameState = first
  const watchers = createWatchers(() => state)
  const audio = createGameAudio({
    ...{ world: innWorld, playerId: "ann", watch: watchers.watch },
    setting: "off",
  })
  if (isQuiet) audio.quiet()
  Howl.played = []
  state = cutPower({ ...first, step: first.step + steps })
  watchers.tell(state)
  const heard = Howl.played.map(({ name }) => name)
  audio.dispose()
  return heard
}

it("has the lights heard as they go out, also just after a menu was open", () => {
  expect(heardAfter(1, false)).toContain(LIGHTS_OUT)
  expect(heardAfter(1, true)).toContain(LIGHTS_OUT)
})

it("has nothing heard of lights that went out while nobody heard the inn", () => {
  const minute = 60 * STEPS_PER_SECOND
  expect(heardAfter(minute, true)).not.toContain(LIGHTS_OUT)
})
