// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { createControls, type Controls } from "@/src/session/controls"
import type { Action } from "@/src/shared/session/devices"
import { asked, firstWeather } from "@/src/shared/sim/weather"
import { ceremonyOf } from "@/src/sim/ceremony"
import { MINUTES_PER_DAY, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { askedOf } from "@/src/sim/report"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { GameHud } from "@/src/ui/GameHud"
import { createPictures } from "@/src/ui/pictures"
import { createWords } from "@/src/ui/words"
import type { Locale } from "@/src/shared/ui/locale"
import { gameWith, IN_HALLWAY, pictureOf } from "./inn"

let down: Action[]
let controls: Controls
beforeEach(() => {
  down = []
  controls = createControls([
    {
      held: () => new Set(),
      takePressed: () => down.splice(0),
      release() {},
      dispose() {},
    },
  ])
})

/** Ann is in bed with it open, or is up. */
const game = (reads?: number) =>
  gameWith({
    ann: { place: IN_HALLWAY, ...(reads !== undefined && { inBed: 0, reads }) },
  })

const mount = async (state: GameState, locale: Locale = "en") => {
  const pictures = createPictures()
  const playing = { world: innWorld, playerId: "ann", pictures, controls }
  const menu = { role: "host", onLeave: null, onOpen: vi.fn() } as const
  render(<GameHud words={createWords(locale)} playing={{ ...playing, menu }} />)
  /** The game's next step, and what it has for the player to do. */
  const show = async (state: GameState) => {
    await act(async () => pictures.show(pictureOf(state)))
    return controls.takeInput(askedOf(innWorld, state, "ann")).choice
  }
  await show(state)
  return { show }
}
const dialog = () => screen.queryByRole("dialog")
const button = () => screen.getByRole("button", { name: "Continue" })

describe("the report over the game", () => {
  const ways: [string, () => unknown][] = [
    ["E or the gamepad's button", () => down.push("interact")],
    ["Escape", () => fireEvent.keyDown(window, { key: "Escape" })],
    ["Enter", () => fireEvent.keyDown(window, { key: "Enter" })],
    ["a click or tap", () => fireEvent.click(button())],
  ]
  it.each(ways)("is closed with %s, but not at once", async (_, press) => {
    const { show } = await mount(game(2))
    press()
    expect(await show(game(1))).toBeNull()
    // Nor does that count once it can be closed.
    expect(await show(game(0))).toBeNull()
    expect(dialog()).not.toBeNull()
    press()
    expect(await show(game(0))).toBe("goOn")
    await show(game())
    expect(dialog()).toBeNull()
  })

  it("takes a key held down, or a double click, for nothing", async () => {
    const { show } = await mount(game(0))
    fireEvent.keyDown(window, { key: "Escape", repeat: true })
    fireEvent.keyDown(button(), { key: "Enter", repeat: true })
    // It ends what is being written, as in Japanese.
    fireEvent.keyDown(window, { key: "Enter", isComposing: true })
    fireEvent.click(button(), { detail: 2 })
    expect(await show(game(0))).toBeNull()
  })

  it("says when the garbage truck comes, on the evening before", async () => {
    const { show } = await mount(game(0))
    expect(dialog()!.textContent).not.toContain("garbage")
    // Sunday, in bed
    const { players, ...others } = game(0)
    const inBed = players.map((player) => ({ ...player, inBed: 2 }))
    await show({ ...others, players: inBed })
    expect(dialog()!.textContent).toContain(
      "The garbage truck comes tomorrow at 08:00.",
    )
  })

  it("has the focus, and is read out, with nothing behind it to be reached", async () => {
    const { show } = await mount(game())
    const before = screen.getByRole("button", { name: "Menu" })
    before.focus()
    await show(game(3))
    expect(document.activeElement).toBe(button())
    expect(dialog()!.getAttribute("aria-modal")).toBe("true")
    const told = dialog()!.getAttribute("aria-describedby")!
    expect(document.getElementById(told)!.textContent).toMatch(
      /Taken in today\s*\$0/,
    )
    expect(document.querySelector(".hud")!.hasAttribute("inert")).toBe(true)
    // A click beside the button leaves it the focus.
    expect(fireEvent.mouseDown(dialog()!)).toBe(false)

    await show(game())
    expect(document.activeElement).toBe(before)
    expect(document.querySelector(".hud")!.hasAttribute("inert")).toBe(false)
  })

  it("waits for who has the menu open, and then has the focus", async () => {
    const { show } = await mount(game())
    fireEvent.keyDown(window, { key: "Escape" })
    await show(game(0))
    expect(dialog()!.textContent).not.toContain("End of the day")
    fireEvent.keyDown(window, { key: "Escape" })
    expect(dialog()!.textContent).toContain("End of the day")
    expect(document.activeElement).toBe(button())
    expect(await show(game(0))).toBeNull()
  })
})

describe("the reveal of the report", () => {
  const paid = (
    guest: string,
    room: string,
    amount: number,
    stars: number,
    fullPrice = amount,
  ) => ({
    ...{ guest, room, amount, fullPrice, stars, paidAt: 0 },
    reasons: ["mouse"] as const,
  })
  const payments = [paid("pat", "room-1", 90, 4), paid("kim", "room-3", 100, 2)]
  const { steps, guests, countsFrom, shownAt } = ceremonyOf(payments, CONFIG)
  /** So many steps after it came. */
  const since = (step: number) => ({ ...game(steps - step), payments })

  /** What can be seen of it: each guest's stars, if they have paid, and the money. */
  const seen = () => {
    const isShown = (each: Element) =>
      each.closest('[data-is-shown="false"]') === null
    const all = (what: string) => [...dialog()!.querySelectorAll(what)]
    return {
      stars: all(".paid")
        .filter(isShown)
        .map((row) => row.querySelectorAll('[data-is-given="true"]').length),
      reasons: all(".reason").filter(isShown).length,
      undone: all(".undone").filter(isShown).length > 0,
      counted: all(".counted")[0].textContent,
      isReady: button().getAttribute("aria-disabled") !== "true",
    }
  }

  it("shows who pays, their stars, the money, and then the button", async () => {
    const { show } = await mount(since(0))
    const nothing = { stars: [], reasons: 0, undone: false, isReady: false }
    expect(seen()).toEqual({ ...nothing, counted: "$0" })
    await show(since(guests[0].paysAt))
    expect(seen()).toMatchObject({ stars: [0], reasons: 0 })
    await show(since(guests[0].starsAt[1]))
    expect(seen()).toMatchObject({ stars: [2], reasons: 0 })
    await show(since(guests[0].starsAt[3]))
    expect(seen()).toMatchObject({ stars: [4], reasons: 1, counted: "$0" })
    await show(since(Math.round((countsFrom + shownAt) / 2)))
    expect(seen()).toMatchObject({ stars: [4, 2], reasons: 2, undone: false })
    expect(seen().counted).not.toMatch(/^\$(0|190)$/)
    await show(since(shownAt))
    const all = { stars: [4, 2], reasons: 2, undone: true, counted: "$190" }
    expect(seen()).toEqual({ ...all, isReady: false })
    await show(since(steps))
    expect(seen()).toEqual({ ...all, isReady: true })
  })

  it.each<[Locale, number, number, string]>([
    ["en", 5, 108, "They paid $18 more."],
    ["en", 2, 45, "They paid $45 less."],
    ["es", 5, 108, "Pagó $18 más."],
    ["es", 2, 45, "Pagó $45 menos."],
  ])(
    "tells in %s of who gave %i stars and paid %i: %s It comes with the last star, below why",
    async (locale, stars, amount, told) => {
      const payments = [paid("pat", "room-1", amount, stars, 90)]
      const { steps, guests } = ceremonyOf(payments, CONFIG)
      const last = guests[0].starsAt.at(-1)!
      const at = (step: number) => ({ ...game(steps - step), payments })
      const { show } = await mount(at(last - 1), locale)
      const change = () => dialog()!.querySelector<HTMLElement>(".change")!
      expect(change().textContent).toBe(told)
      expect(change().dataset.isShown).toBe("false")
      expect(change().previousElementSibling!.className).toBe("reason")
      await show(at(last))
      expect(change().dataset.isShown).toBe("true")
    },
  )

  it("says no more than the money of who paid the plain price", async () => {
    const payments = [paid("pat", "room-1", 90, CONFIG.stars.ready)]
    await mount({ ...game(0), payments })
    expect(dialog()!.querySelector(".paid")).not.toBeNull()
    expect(dialog()!.querySelector(".change")).toBeNull()
  })

  it("tells screen readers all of it from the start", async () => {
    await mount(since(0))
    const told = dialog()!.querySelector("dl")!
    expect(told.querySelector(".taken .read-out")!.textContent).toBe("$190")
    expect(told.querySelector(".counted")!.getAttribute("aria-hidden")).toBe(
      "true",
    )
    expect(screen.getByLabelText("4 out of 5 stars")).not.toBeNull()
  })

  const skips: [string, () => unknown][] = [
    ["Escape", () => fireEvent.keyDown(window, { key: "Escape" })],
    ["Enter", () => fireEvent.keyDown(window, { key: "Enter" })],
    ["a tap on the button", () => fireEvent.click(button())],
    ["a tap anywhere", () => fireEvent.click(dialog()!)],
    ["E", () => down.push("interact")],
  ]
  it.each(skips)(
    "is skipped with %s, once for each press",
    async (_, press) => {
      await mount(since(20))
      controls.takeInput(askedOf(innWorld, since(20), "ann"))
      press()
      const asked = askedOf(innWorld, since(21), "ann")
      expect(controls.takeInput(asked)).toMatchObject({
        ...{ interactPressed: true, choice: null },
      })
      expect(controls.takeInput(asked).interactPressed).toBe(false)
    },
  )

  it("isn't closed by a tap beside the button", async () => {
    const { show } = await mount(since(steps))
    fireEvent.click(dialog()!)
    expect(await show(since(steps))).toBeNull()
  })
})

describe("what the staff costs, on the report", () => {
  const { wage, firstDay, extras: EXTRAS } = CONFIG.maid
  /** Ann reads it on the evening of a day, with so much money. */
  const evening = (money: number, day = firstDay): GameState => ({
    ...gameWith({ ann: { place: IN_HALLWAY, inBed: day, reads: 0 } }),
    takenBefore: money,
  })
  const told = () => dialog()!.textContent

  it("tells what Sally costs from the day on which she comes", async () => {
    const { show } = await mount(evening(4 * wage, firstDay - 1))
    expect(told()).not.toContain("Sally")
    await show(evening(4 * wage))
    expect(told()).toContain(`Staff: Sally-$${wage}`)
    expect(told()).not.toContain("days before")
    expect(told()).not.toContain("will be added")
  })

  it("tells what a full day of hers costs, on the evening of each", async () => {
    const extras = { fullDays: [2, 3], coffeeBreaks: [] }
    const { show } = await mount({ ...evening(500, 2), extras })
    expect(told()).toContain(`Staff: Sally-$${wage + EXTRAS.fullDays.perDay}`)
    await show({ ...evening(500, 3), extras })
    expect(told()).toContain(`Staff: Sally-$${wage}`)
  })

  it.each<[Locale, string, string]>([
    ["en", "From the days before", "will be added to tomorrow's."],
    ["es", "De los días anteriores", "se sumarán a lo de mañana."],
  ])(
    "tells what is left from before, and what can't be paid: %s",
    async (locale, before, left) => {
      await mount(evening(wage + 5, firstDay + 1), locale)
      expect(told()).toContain(`Sally-$${wage}`)
      expect(told()).toContain(`${before}-$${wage}`)
      expect(told()).toContain(`$${wage - 5} ${left}`)
    },
  )
})

describe("a word about tomorrow's weather, on the report", () => {
  const [rain, storm] = CONFIG.weather.map(({ from }) =>
    Math.floor(from / MINUTES_PER_DAY),
  )
  const evening = (day: number) =>
    gameWith({ ann: { place: IN_HALLWAY, inBed: day, reads: 0 } })
  const said = () => dialog()!.querySelector(".forecast")?.textContent ?? null

  it("is there on the evening before it rains, and on no other", async () => {
    const { show } = await mount(evening(0))
    for (let day = 0; day <= storm + 7; day += 1) {
      await show(evening(day))
      const expected =
        day === rain - 1
          ? "Rain tomorrow."
          : day === storm - 1
            ? "A thunderstorm tomorrow."
            : null
      expect(said(), `${day}`).toBe(expected)
    }
  })

  it("is of the day after that evening, also once the new day has begun", async () => {
    const { newDay, startMinute } = CONFIG
    const minute = rain * MINUTES_PER_DAY + newDay + 30 - startMinute
    await mount({ ...evening(rain - 1), step: stepsIn(minute, CONFIG) })
    expect(said()).toBe("Rain tomorrow.")
  })

  it("goes by the game's own weather, if it has any", async () => {
    // None on any day until then
    const weather = firstWeather(1, storm + 1, [])
    const { show } = await mount({ ...evening(rain - 1), weather })
    expect(said()).toBeNull()
    await show({ ...evening(rain - 1), weather: asked(1, "rain", 0) })
    expect(said()).toBe("Rain tomorrow.")
  })

  it("is in Spanish too", async () => {
    const { show } = await mount(evening(rain - 1), "es")
    expect(said()).toBe("Mañana lloverá.")
    await show(evening(storm - 1))
    expect(said()).toBe("Mañana habrá tormenta.")
  })
})
