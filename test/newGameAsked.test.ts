// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest"
import {
  expectMouseOn,
  inCleanPage,
  open,
  playButton,
  soon,
  start,
  stateNow,
} from "./game/page"
import { fireEvent, screen } from "@testing-library/react"
import { clockAt } from "@/src/sim/clock"
import { TOWN_WORDS } from "@/src/outside/town/ui/townWords"
import { CONFIG } from "@/src/sim/config"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { firstDayOf, needsRainOn } from "@/src/sim/pickEvents"
import { TOWN_TRIALS } from "@/src/game/sim/events/tryOut"
import { nowOf } from "@/src/game/sim/weather"
import { weatherAt } from "@/src/shared/sim/weather"
import { isBarOpen } from "@/src/sim/bar"
import { isTruckToCome } from "@/src/sim/garbage"

describe("startGame", () => {
  inCleanPage()

  it("begins shortly before an event of a later day, if asked to", async () => {
    const address = "/?new&e2e=1&event=mouse&day=3"
    window.history.replaceState(null, "", address)
    await start()
    expectMouseOn(3, stateNow()!)
    expect(stateNow()!.players).toHaveLength(1)
  })

  it.each(["nope&day=3", "mouse&day=0", "mouse&day=soon"])(
    "still begins if what is asked for makes no sense: %s",
    async (asked) => {
      const warn = vi.spyOn(console, "warn").mockReturnValue()
      window.history.replaceState(null, "", `/?new&e2e=1&event=${asked}`)
      await start()
      expect(stateNow()).toBeDefined()
      expect(warn).toHaveBeenCalledWith(expect.stringContaining("mouse"))
      warn.mockRestore()
    },
  )

  it("begins on a day with rain, for what only comes in that", async () => {
    const warn = vi.spyOn(console, "warn").mockReturnValue()
    const first = firstDayOf(LATER_EVENTS, "roof-leaks", CONFIG)
    const dry = first + 1
    expect(needsRainOn(LATER_EVENTS, "roof-leaks", dry, CONFIG)).toBe(true)
    const address = `/?new&e2e=1&event=roof-leaks&day=${dry}`
    window.history.replaceState(null, "", address)
    await start()
    expect(stateNow()!.troubles).toMatchObject({
      ...{ day: first, due: [{ id: "roof-leaks" }] },
    })
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("roof-leaks"))
    warn.mockRestore()
  })

  it("begins before the garbage truck comes, if asked to", async () => {
    const address = "/?new&e2e=1&event=garbage"
    window.history.replaceState(null, "", address)
    await start()
    expect(isTruckToCome(stateNow()!, CONFIG)).toBe(true)
    expect(stateNow()!.players).toHaveLength(1)
  })

  it("begins in a kitchen that makes everything, if asked for its menu", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1&event=menu")
    await start()
    expect(stateNow()!.kitchen!.menu).toHaveProperty("soup")
  })

  it.each([
    ["town", false],
    ["town&kitchen", true],
  ])("begins with %s in an inn with a kitchen: %s", async (event, has) => {
    window.history.replaceState(null, "", `/?new&e2e=1&event=${event}`)
    await start()
    expect(stateNow()!.kitchen !== null).toBe(has)
  })

  it("begins as the bar opens, if asked to", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1&event=bar")
    await start()
    expect(isBarOpen(stateNow()!, CONFIG)).toBe(true)
    expect(stateNow()!.players).toHaveLength(1)
  })

  it("begins in the yard, if asked to", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1&event=yard")
    await start()
    const own = () => Object.values(stateNow()!.yard!.fighters)[0]
    expect(Object.keys(stateNow()!.yard!.fighters)).toHaveLength(1)
    // The hearts, and not the plaque of the inn
    expect(screen.getByRole("img", { name: /6 of 6/ })).toBeDefined()
    fireEvent.mouseDown(document.body, { button: 0 })
    await soon(() => expect(own().fired).toBeGreaterThan(0))
    fireEvent.mouseUp(document.body, { button: 0 })
  })

  it("begins in the yard in what is built for players too, for them to try it", async () => {
    vi.stubEnv("MODE", "production")
    window.history.replaceState(null, "", "/?new&event=yard")
    await start()
    expect(screen.getByRole("img", { name: /6 of 6/ })).toBeDefined()
  })

  it("begins out in the town at night, in what is built for players too", async () => {
    vi.stubEnv("MODE", "production")
    window.history.replaceState(null, "", "/?new&event=night")
    await start()
    await soon(
      () => expect(screen.getByRole("img", { name: /hearts/ })).toBeDefined(),
      { timeout: 15_000 },
    )
  })

  it("begins out in the town at an hour of the day, if asked for one", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1&event=night&hour=10")
    await start()
    expect(clockAt(stateNow()!.step).hour).toBe(10)
    await stop()
    window.history.replaceState(null, "", "/?new&e2e=1&event=stroll&hour=6.5")
    await start()
    expect(stateNow()!.yard!.stroll!.minute).toBe(6.5 * 60)
  })

  it.each(["24", "-1", "noon", ""])(
    "begins there as ever if there is no such hour: %s",
    async (hour) => {
      const warn = vi.spyOn(console, "warn").mockReturnValue()
      const address = `/?new&e2e=1&event=stroll&hour=${hour}`
      window.history.replaceState(null, "", address)
      await start()
      expect(stateNow()!.yard!.stroll).not.toHaveProperty("minute")
      expect(warn).toHaveBeenCalledWith(expect.stringContaining("hour"))
      warn.mockRestore()
    },
  )

  it.each([
    ["town", "storm", "thunderstorm"],
    ["night", "rain", "rain"],
    ["first-trip", "dry", "dry"],
    ["stroll&night=2", "dry", "dry"],
  ])(
    "begins with %s in the weather asked for: %s",
    async (event, asked, is) => {
      const address = `/?new&e2e=1&event=${event}&weather=${asked}`
      window.history.replaceState(null, "", address)
      await start()
      const { weather, ...state } = stateNow()!
      expect(weatherAt(weather!, nowOf(state)).is).toBe(is)
    },
  )

  it.each(["town&weather=snow", "yard&weather=rain", "mouse&weather=rain"])(
    "says so if there is no such weather, and begins as ever: %s",
    async (asked) => {
      const warn = vi.spyOn(console, "warn").mockReturnValue()
      window.history.replaceState(null, "", `/?new&e2e=1&event=${asked}`)
      await start()
      expect(stateNow()!.weather ?? {}).not.toHaveProperty("always")
      expect(warn).toHaveBeenCalledWith(expect.stringContaining("weather"))
      warn.mockRestore()
    },
  )

  it("begins on the first trip, in what is built for players too", async () => {
    vi.stubEnv("MODE", "production")
    window.history.replaceState(null, "", "/?new&event=first-trip")
    await start()
    await soon(
      () =>
        expect(screen.getByText(TOWN_WORDS.en.hints.fuel.does)).toBeDefined(),
      { timeout: 15_000 },
    )
  })

  it("begins with the opening, in what is built for players too, which a held key skips", async () => {
    vi.stubEnv("MODE", "production")
    window.history.replaceState(null, "", "/?new&event=opening")
    await start()
    // In an inn without any light nobody has a clock over it.
    await soon(() => expect(screen.getByText(/to skip/)).toBeDefined(), {
      timeout: 15_000,
    })
    fireEvent.keyDown(window, { code: "KeyX" })
    await soon(() => expect(screen.queryByText(/to skip/)).toBeNull(), {
      timeout: 15_000,
    })
    fireEvent.keyUp(window, { code: "KeyX" })
    await soon(() =>
      expect(screen.getByText(/^Friday, Spring 13/)).toBeDefined(),
    )
  })

  it.each(["/?new", "/?new&event=mouse"])(
    "begins with the opening if nothing is asked for that players can have: %s",
    async (address) => {
      vi.stubEnv("MODE", "production")
      window.history.replaceState(null, "", address)
      await start()
      await soon(() => expect(screen.getByText(/to skip/)).toBeDefined(), {
        timeout: 15_000,
      })
    },
  )

  it.each([
    ["/?new", true],
    ["/?new&event=opening", false],
    ["/?new&event=town", false],
  ])(
    "saves a game that is the usual one alone: %s, %s",
    async (address, is) => {
      window.history.replaceState(null, "", address)
      await start()
      await soon(() => expect(document.querySelector("canvas")).not.toBeNull())
      // A game alone is saved in its first step, and once more as the page is closed.
      if (is) await soon(() => expect(localStorage).toHaveLength(1))
      window.dispatchEvent(new Event("pagehide"))
      expect(localStorage).toHaveLength(is ? 1 : 0)
    },
  )

  it("begins as for players in a browser test that asks for the town", async () => {
    window.history.replaceState(null, "", "/?new&e2e=town")
    await start()
    expect(stateNow()!.town!.opening).toBeDefined()
  })

  it.each(["/", "/?seat=1", "/?event=spotter"])(
    "is the one in which one walks and one flies with %s",
    async (address) => {
      window.history.replaceState(null, "", address)
      // Which can't draw here, and says so
      await open()
      await soon(() =>
        expect(document.querySelector(".spotter-start")).not.toBeNull(),
      )
      expect(playButton()).toBeNull()
    },
  )

  it("goes on in that one with a helper, by a link of its own", async () => {
    window.history.replaceState(null, "", "/?helper=1&e2e=1")
    await open()
    await soon(() => expect(window.__spotterTestApi).toBeDefined())
    expect(playButton()).toBeNull()
  })

  it.each(["/?new", "/?old", "/?event=town", "/#room=ABC234"])(
    "is the inn with %s",
    async (address) => {
      window.history.replaceState(null, "", address)
      await open()
      expect(document.querySelector(".spotter-start")).toBeNull()
    },
  )

  it("begins without a town if asked for the classic game", async () => {
    vi.stubEnv("MODE", "production")
    window.history.replaceState(null, "", "/?new&event=classic")
    await start()
    await soon(() =>
      expect(screen.getByText(/^Friday, Spring 13/)).toBeDefined(),
    )
    expect(screen.queryByText(/to skip/)).toBeNull()
  })

  it("begins without a town in a browser test that asks for nothing", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1")
    await start()
    expect(stateNow()!.town).toBeUndefined()
  })

  it("begins as the chef comes in, if asked to", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1&event=chef")
    await start()
    expect(stateNow()!.chef?.here).toBeDefined()
  })

  it("begins shortly before an event in a game with a town", async () => {
    const [address, id] = Object.entries(TOWN_TRIALS)[0]
    window.history.replaceState(null, "", `/?new&e2e=1&event=${address}`)
    await start()
    const { town, troubles } = stateNow()!
    expect(town).toBeDefined()
    expect(troubles.due).toMatchObject([{ id }])
  })

  it("begins beside the armorer, if asked to", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1&event=town-armorer")
    await start()
    expect(stateNow()!.town!.night!.captive).toMatchObject({ who: "armorer" })
  })

  it.each(["town-wing", "town-wing-open"])(
    "begins at the wing that is won back, if asked to (%s)",
    async (event) => {
      window.history.replaceState(null, "", `/?new&e2e=1&event=${event}`)
      await start()
      const { projects, wings } = stateNow()!
      expect(projects!["east-wing"] !== undefined).toBe(event === "town-wing")
      expect(wings !== undefined).toBe(event === "town-wing-open")
    },
  )

  it("begins beside the scrubber, with something to build there, if asked to", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1&event=town-scrubber")
    await start()
    const { town, projects } = stateNow()!
    expect(projects!.scrubber).toMatchObject({ stage: 0 })
    expect(town!.chest).not.toEqual([])
  })

  it("begins in bad air in a game with a town, if asked to", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1&event=town-bad-air")
    await start()
    expect(stateNow()!.town!.air).toBeDefined()
  })

  it("begins some hours before it is too late for who is ill, if asked to", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1&event=town-fever-late")
    await start()
    expect(stateNow()!.town!.events?.fever?.does).toBe("lies")
  })

  it("does so in what is built for players too", async () => {
    vi.stubEnv("MODE", "production")
    window.history.replaceState(null, "", "/?new&event=town-cold")
    await start()
    await soon(() =>
      expect(screen.getByText(TOWN_WORDS.en.heard)).toBeDefined(),
    )
  })
})
