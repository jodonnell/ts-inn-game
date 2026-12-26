// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { createAutosave } from "@/src/session/autosave"
import { createWatchers } from "@/src/session/watchers"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { afternoonInTown } from "@/src/sim/town/begin"
import { nightInYard } from "@/src/sim/yard/night"
import { setVisibility } from "./fakeFrames"

const STEPS_APART = 5 * CONFIG.stepsPerSecond

const START = {
  ...createGame(innWorld, { seed: 1, players: ["p1"] }),
  step: 100,
}
let state: GameState
let watchers: ReturnType<typeof createWatchers<GameState>>
const keep = vi.fn<(state: GameState) => boolean>()
const onKept = vi.fn()
const isTaken = vi.fn<() => boolean>()
const onTaken = vi.fn()
/** Lets the game go on by so many steps. */
const run = (steps: number) => {
  for (let i = 0; i < steps; i += 1) {
    state = { ...state, step: state.step + 1 }
    watchers.tell(state)
  }
}
const kept = () => keep.mock.calls.map(([{ step }]) => step)

let autosave: ReturnType<typeof createAutosave>
beforeEach(() => {
  state = START
  watchers = createWatchers(() => state)
  vi.clearAllMocks()
  keep.mockReturnValue(true)
  isTaken.mockReturnValue(false)
  autosave = createAutosave({
    ...{ game: watchers, keep, onKept, isTaken, onTaken },
  })
})
afterEach(() => {
  autosave.stop()
  setVisibility("visible")
})

it("saves as the game begins to run, and every few seconds of it", () => {
  // It may never run, as where it can't be drawn.
  expect(keep).not.toHaveBeenCalled()
  run(12 * CONFIG.stepsPerSecond)
  expect(kept()).toEqual([101, 201, 301])
})

it.each([
  ["a fight in the yard", nightInYard],
  ["a game in the town, not at the inn either", afternoonInTown],
])(
  "never saves %s, nor ends it for what another window saves",
  async (_, begin) => {
    autosave.stop()
    vi.clearAllMocks()
    state = begin(innWorld, { seed: 1, players: ["p1"] })
    autosave = createAutosave({
      ...{ game: watchers, keep, onKept, isTaken, onTaken },
    })
    isTaken.mockReturnValue(true)
    run(12 * CONFIG.stepsPerSecond)
    setVisibility("hidden")
    setVisibility("visible")
    window.dispatchEvent(new Event("pagehide"))
    autosave.stop()
    await Promise.resolve()
    expect(keep).not.toHaveBeenCalled()
    expect(onTaken).not.toHaveBeenCalled()
  },
)

it("saves as the page is hidden, or closed, and as the game ends", () => {
  run(10)
  setVisibility("hidden")
  expect(kept()).toEqual([101, 110])
  setVisibility("visible")
  run(10)
  window.dispatchEvent(new Event("pagehide"))
  expect(kept()).toEqual([101, 110, 120])
  run(10)
  autosave.stop()
  expect(kept()).toEqual([101, 110, 120, 130])
  // And then never again
  run(500)
  setVisibility("hidden")
  window.dispatchEvent(new Event("pagehide"))
  autosave.stop()
  expect(kept()).toHaveLength(4)
})

it("doesn't save what is saved already, or never ran", () => {
  setVisibility("hidden")
  window.dispatchEvent(new Event("pagehide"))
  expect(keep).not.toHaveBeenCalled()
  run(1)
  setVisibility("hidden")
  window.dispatchEvent(new Event("pagehide"))
  autosave.stop()
  expect(kept()).toEqual([101])
})

it("tries again when it couldn't save, also if nothing has changed", () => {
  keep.mockReturnValue(false)
  run(1)
  window.dispatchEvent(new Event("pagehide"))
  expect(kept()).toEqual([101, 101])
  // Not in every step, though
  run(STEPS_APART)
  expect(kept()).toEqual([101, 101, 201])
})

it("tells whether the game is saved, each time that this changes", () => {
  run(STEPS_APART * 3)
  expect(onKept.mock.calls).toEqual([[true]])
  keep.mockReturnValue(false)
  run(STEPS_APART * 2)
  expect(onKept.mock.calls).toEqual([[true], [false]])
})

it.each([
  ["as it would save", () => run(STEPS_APART)],
  ["as the page is shown again", () => setVisibility("visible")],
  [
    "as soon as the other one saves",
    () => window.dispatchEvent(new Event("storage")),
  ],
])("tells when another window has gone on with it: %s", async (_, notice) => {
  run(1)
  notice()
  await Promise.resolve()
  expect(onTaken).not.toHaveBeenCalled()
  keep.mockReturnValue(false)
  isTaken.mockReturnValue(true)
  notice()
  // Not in the middle of a step, as whoever draws may have asked for it.
  expect(onTaken).not.toHaveBeenCalled()
  await Promise.resolve()
  expect(onTaken).toHaveBeenCalled()

  // Once it has ended, it is nobody's business any more.
  onTaken.mockClear()
  notice()
  autosave.stop()
  notice()
  await Promise.resolve()
  expect(onTaken).not.toHaveBeenCalled()
})
