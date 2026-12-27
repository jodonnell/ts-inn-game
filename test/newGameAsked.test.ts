// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest"
import {
  expectMouseOn,
  soon,
  inCleanPage,
  start,
  stop,
  stateNow,
  skipScene,
} from "./game/page"
import { fireEvent, screen } from "@testing-library/react"
import { clockAt, playStepAt, todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { pageOf } from "@/src/sim/report"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { firstDayOf, needsRainOn } from "@/src/sim/pickEvents"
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

  it("begins on the evening before the second day, if asked for that day", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1&day=1")
    await start()
    expect(todayOf(stateNow()!, CONFIG)).toBe(0)
    expect(stateNow()!.players.map(pageOf)).toEqual(["report"])
  })

  it("says so if a game can't begin on the day asked for", async () => {
    const warn = vi.spyOn(console, "warn").mockReturnValue()
    window.history.replaceState(null, "", "/?new&e2e=1&day=4")
    await start()
    expect(stateNow()!.payments).toEqual([])
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("day 4"))
    warn.mockRestore()
  })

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

  it("begins as ever in what is built for players, whatever is asked", async () => {
    vi.stubEnv("MODE", "production")
    window.history.replaceState(null, "", "/?new&event=mouse")
    await start()
    await soon(() => expect(document.querySelector("canvas")).not.toBeNull())
    await skipScene()
    expect(screen.getByText(/^Friday, Spring 13/)).toBeDefined()
  })

  it.each([
    ["fake-plumber", false],
    ["real-plumber", true],
  ])(
    "begins as a plumber comes in, if asked for a %s",
    async (event, isReal) => {
      window.history.replaceState(null, "", `/?new&e2e=1&event=${event}`)
      await start()
      const him = stateNow()!.guests.find(({ plumber }) => plumber)
      expect(him?.plumber?.isReal).toBe(isReal)
      await stop()
    },
  )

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
    expect(clockAt(playStepAt(stateNow()!)).hour).toBe(10)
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

  it("begins as the chef comes in, if asked to", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1&event=chef")
    await start()
    expect(stateNow()!.chef?.here).toBeDefined()
  })

  it.each(["tour-bus", "nap-convention", "surprise-party", "wedding"])(
    "begins shortly before %s too",
    async (event) => {
      const address = `/?new&e2e=1&event=${event}`
      window.history.replaceState(null, "", address)
      await start()
      expect(stateNow()!.troubles.due).toMatchObject([{ id: event }])
    },
  )

  it("begins shortly before a beat of a story, by what was done before", async () => {
    const address = "/?new&e2e=1&event=affair-3-lied"
    window.history.replaceState(null, "", address)
    await start()
    const { stories, troubles } = stateNow()!
    expect(troubles.due).toMatchObject([{ id: "affair-3" }])
    const [, phoned] = stories!.beats
    expect(phoned).toMatchObject({ beat: "affair-2", did: ["lied"] })
  })
})
