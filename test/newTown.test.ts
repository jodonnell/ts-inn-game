// @vitest-environment jsdom
import { act, screen } from "@testing-library/react"
import { beforeEach, expect, it, vi } from "vitest"
import {
  inCleanPage,
  jukebox,
  soon,
  start as startHere,
  streetMusic,
} from "./game/page"
import { innWorld } from "@/src/sim/rooms"
import type { WholeState } from "@/src/game/sim/state"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import { DAY } from "@/src/outside/town/sim/hours"
import { atTime } from "./game/sim/days"
import { Howl } from "./shared/ui/fakeHowler"

/* The town as it is played in a window: the inn by day, and the street by night. */

/** Nobody hunts: who is caught on a slow computer wouldn't come home by the door. */
vi.mock("@/src/outside/town/sim/hunters", async (original) => ({
  ...(await original<object>()),
  firstHunters: (_: unknown, { foes }: Pick<Yard, "foes">) => ({ foes }),
}))

const start = (address: string) => {
  window.history.replaceState(null, "", address)
  return startHere()
}
const now = () => window.__newGameTestApi!.getState()
/** Before the front door as it gets dark. */
const atDoor = (state: WholeState): WholeState => {
  const evening = atTime(state, DAY.evening)
  const place = innWorld.wayOut!
  return {
    ...evening,
    players: evening.players.map((each) => ({ ...each, place })),
  }
}
const hearts = () => screen.queryByRole("img", { name: /hearts/ })
const plaque = () => document.querySelector(".clock")
/** The canvas that is seen, of the inn or of the street. */
const seen = () =>
  [...document.querySelectorAll("canvas")].filter(
    (each) => !each.closest("[hidden]"),
  )

inCleanPage()
beforeEach(() => {
  delete window.__newGameTestTown
})

it("begins at the inn on an afternoon, in what is built for players too", async () => {
  vi.stubEnv("MODE", "production")
  await start("/?new&event=town")
  await soon(() => expect(plaque()).not.toBeNull())
  expect(hearts()).toBeNull()
})

it("shows the street once one is out there, and the inn again after it, and saves none of it", async () => {
  localStorage.setItem("inn-game/kept", "as it was")
  const before = JSON.stringify(localStorage)
  window.__newGameTestTown = atDoor
  await start("/?new&e2e=1&event=town")
  await soon(() => expect(now().yard).toBeDefined())
  // The town is built before it is seen.
  await soon(() => expect(hearts()).not.toBeNull(), { timeout: 15_000 })
  expect(plaque()).toBeNull()
  expect(seen()).toHaveLength(1)
  const [street] = seen()
  await soon(() =>
    expect(streetMusic.now).toMatchObject({ much: 0, isDear: false }),
  )
  expect(jukebox.isPaused).toBe(true)

  const keys = (type: string, codes: readonly string[]) => {
    for (const code of codes)
      window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }))
  }
  // North, away from the door, and south again and in by it
  const [away, back] = [
    ["KeyW", "KeyD"],
    ["KeyS", "KeyA"],
  ]
  keys("keydown", away)
  await soon(
    () => expect(Object.keys(now().town!.night!.leaves)).toHaveLength(1),
    {
      timeout: 9000,
    },
  )
  keys("keyup", away)
  keys("keydown", back)
  await soon(() => expect(now().yard).toBeUndefined(), { timeout: 9000 })
  keys("keyup", back)
  // In the lobby at once, and not in bed
  await soon(() => expect(plaque()).not.toBeNull())
  expect(streetMusic.now).toBeNull()
  expect(document.querySelector("[data-is-dark=true]")).toBeNull()
  expect(now().players[0].inBed).toBeUndefined()
  expect(hearts()).toBeNull()
  expect(seen()).toHaveLength(1)
  expect(seen()[0]).not.toBe(street)
  expect(Object.values(now().town!.news!)[0]).toMatchObject({ kind: "home" })
  window.dispatchEvent(new Event("pagehide"))
  expect(JSON.stringify(localStorage)).toBe(before)
}, 40_000)

it("stops the music outside with the game, and has it as loud as the player says", async () => {
  window.__newGameTestTown = atDoor
  await start("/?new&e2e=1&event=town")
  await soon(() => expect(streetMusic.now).not.toBeNull(), { timeout: 15_000 })
  const escape = () =>
    act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))
    })
  const press = (name: string) =>
    act(async () => screen.getByRole("button", { name }).click())
  await escape()
  // Also in the pictures that are still drawn behind the menu
  await new Promise((resolve) => setTimeout(resolve, 200))
  expect(streetMusic.isPaused).toBe(true)
  expect(streetMusic.volume).toBe(1)
  await press("Music: on")
  expect(streetMusic.volume).toBeGreaterThan(0)
  expect(streetMusic.volume).toBeLessThan(1)
  await press("Music: quiet")
  expect(streetMusic.volume).toBe(0)
  await escape()
  await soon(() => expect(streetMusic.isPaused).toBe(false))
}, 40_000)

it("has what was brought home heard as it is counted up", async () => {
  vi.stubEnv("MODE", "test")
  window.__newGameTestTown = (state) => ({
    ...state,
    town: {
      ...state.town!,
      news: {
        [state.players[0].id]: {
          ...{ kind: "home", at: state.step, brought: ["tins"] },
        },
      },
    },
  })
  await start("/?new&event=town&e2e")
  Howl.played = []
  await soon(
    () =>
      expect(Howl.played.map(({ name }) => name)).toEqual(
        expect.arrayContaining(["clink", "register"]),
      ),
    { timeout: 5000 },
  )
})
