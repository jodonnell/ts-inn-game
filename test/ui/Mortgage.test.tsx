// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { createControls, type Controls } from "@/src/session/controls"
import type { Action } from "@/src/shared/session/devices"
import { MINUTES_PER_DAY, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { mortgageOn, payEvening } from "@/src/sim/money"
import { askedOf } from "@/src/sim/report"
import { saleOf } from "@/src/sim/repairs"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { GameHud } from "@/src/ui/GameHud"
import { createPictures } from "@/src/ui/pictures"
import { createWords } from "@/src/ui/words"
import type { Locale } from "@/src/shared/ui/locale"
import { DUG } from "../sim/dug"
import { gameWith, IN_HALLWAY, pictureOf } from "./inn"

const { perDay, leaves } = CONFIG.mortgage
const { wage, extras: EXTRAS } = CONFIG.maid
/** More than one mortgage, and less than all that is due on Saturday if Friday's isn't paid. */
const SOME = perDay + 20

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

/** Ann has the mortgage open on this evening, with so much money. */
const game = (money: number, { reads = 0, day = 0 } = {}): GameState => ({
  ...gameWith({
    ann: { place: IN_HALLWAY, inBed: day, page: "mortgage", reads },
  }),
  payments: [
    {
      ...{ guest: "pat", room: "room-1", stars: 4 },
      ...{ amount: money, fullPrice: money },
      ...{ reasons: [], paidAt: 0 },
    },
  ],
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
const dialog = () => screen.getByRole("dialog")

describe("the mortgage over the game", () => {
  it("tells what is due, and what there is to pay it with", async () => {
    await mount(game(3 * perDay))
    expect(dialog().querySelector("h2")!.textContent).toBe("Expenses")
    expect(dialog().textContent).toContain(`To pay$${perDay}`)
    expect(dialog().textContent).toContain(`You have$${3 * perDay}`)
    expect(dialog().textContent).toContain(`Mortgage-$${perDay}`)
    expect(dialog().textContent).not.toContain("days before")
    expect(dialog().textContent).not.toContain("Sally")
    expect(
      screen.getByRole("button", { name: `Pay $${perDay}` }),
    ).not.toBeNull()
  })

  it("tells what is left from the days before, and what will be", async () => {
    await mount(game(SOME, { day: 1 }))
    const due = 2 * perDay + wage
    expect(dialog().textContent).toContain(`To pay$${due}`)
    expect(dialog().textContent).toContain(`Mortgage-$${perDay}`)
    expect(dialog().textContent).toContain(`From the days before-$${perDay}`)
    const pays = SOME - leaves
    expect(dialog().textContent).toContain(
      `The other $${due - pays} will be added to tomorrow's.`,
    )
    expect(dialog().textContent).toContain(
      `The bank leaves you $${leaves} to run the inn.`,
    )
    expect(screen.getByRole("button", { name: `Pay $${pays}` })).not.toBeNull()
  })

  it("tells in Spanish what the bank leaves, as much as there is", async () => {
    const { show } = await mount(game(leaves - 30), "es")
    expect(dialog().textContent).toContain(
      `El banco te deja $${leaves - 30} para llevar la posada.`,
    )
    // There is nothing to say of who has nothing, or can pay
    for (const money of [0, 2 * perDay]) {
      await show(game(money))
      expect(dialog().textContent).not.toContain("El banco te deja")
    }
  })

  it("tells what Sally costs from the day on which she comes", async () => {
    const paid = { mortgage: perDay, shop: 0, wages: 0 }
    await mount({ ...game(4 * perDay, { day: 1 }), spent: paid })
    expect(dialog().textContent).toContain(`Staff: Sally-$${wage}`)
    expect(dialog().textContent).toContain(`To pay$${perDay + wage}`)
    expect(
      screen.getByRole("button", { name: `Pay $${perDay + wage}` }),
    ).not.toBeNull()
  })

  it("tells what the bank's valuer has added to it, on that evening alone", async () => {
    const valued = { 2: ["good-vase", "good-bust"] }
    const { perGood } = CONFIG.valuer
    const { show } = await mount({ ...game(0, { day: 2 }), valued })
    const row = `For what the valuer saw-$${2 * perGood}`
    expect(dialog().textContent).toContain(row)
    expect(dialog().textContent).toContain(`Mortgage-$${mortgageOn(2, CONFIG)}`)
    await show({ ...game(0, { day: 3 }), valued })
    expect(dialog().textContent).not.toContain("valuer")
  })

  it("tells what a full day of hers costs, on the evening of each", async () => {
    const extras = { fullDays: [2, 3], coffeeBreaks: [] }
    const { show } = await mount({ ...game(0, { day: 2 }), extras })
    expect(dialog().textContent).toContain(
      `Staff: Sally-$${wage + EXTRAS.fullDays.perDay}`,
    )
    await show({ ...game(0, { day: 3 }), extras })
    expect(dialog().textContent).toContain(`Staff: Sally-$${wage}`)
  })

  describe("with a letter from the bank", () => {
    /** Its text on the evening after so many on which all was paid, or null. */
    const letterAfter = (paidUp: number, day: number, money = 0) => ({
      ...game(money, { day }),
      paidUp,
    })
    const letter = () =>
      dialog().querySelector(".bank-letter")?.textContent ?? null

    it("which gets ruder each evening until all is paid, and no ruder after the third", async () => {
      const { show } = await mount(letterAfter(-1, 0))
      const letters = [letter()]
      for (const day of [1, 2, 3, 10]) {
        await show(letterAfter(-1, day))
        letters.push(letter())
      }
      const [first, second, third, ...later] = letters
      expect(first).toContain("the bank")
      expect(new Set([first, second, third]).size).toBe(3)
      expect(later).toEqual([third, third])
      await show(letterAfter(10, 11))
      expect(letter()).toBe(first)
    })

    it("which stays the same once the other has paid what there is", async () => {
      const before = letterAfter(0, 2, perDay / 2)
      const { show } = await mount(before)
      const theirs = letter()
      expect(theirs).not.toBeNull()
      await show(payEvening(before, 2, CONFIG))
      expect(letter()).toBe(theirs)
      expect(dialog().textContent).toContain("will be added to tomorrow's")
    })

    it("but with none if there is enough, or once it is paid", async () => {
      const rich = letterAfter(0, 2, 20 * perDay)
      const { show } = await mount(rich)
      expect(letter()).toBeNull()
      await show(payEvening(rich, 2, CONFIG))
      expect(letter()).toBeNull()
    })
  })

  const { climbsFrom } = CONFIG.mortgage
  it.each([
    ["on the first day", 0, 3 * perDay],
    ["on the day before it climbs", climbsFrom - 1, 0],
    ["once it climbs", climbsFrom, 20 * perDay],
  ])("tells what tomorrow's mortgage will be %s", async (_, day, money) => {
    await mount(game(money, { day }))
    const tomorrow = mortgageOn(day + 1, CONFIG)
    expect(dialog().textContent).toContain(`Tomorrow's mortgage: $${tomorrow}`)
  })

  describe("with a word about tomorrow's weather", () => {
    const [rain, storm] = CONFIG.weather.map(({ from }) =>
      Math.floor(from / MINUTES_PER_DAY),
    )
    const said = () => dialog().querySelector(".forecast")?.textContent ?? null

    it("on the evening before it rains, and on no other", async () => {
      const { show } = await mount(game(0))
      for (let day = 0; day <= storm + 7; day += 1) {
        await show(game(0, { day }))
        const expected =
          day === rain - 1
            ? "Rain tomorrow."
            : day === storm - 1
              ? "A thunderstorm tomorrow."
              : null
        expect(said(), `${day}`).toBe(expected)
      }
    })

    it("of the day after that evening, also once the new day has begun", async () => {
      const { newDay, startMinute } = CONFIG
      const minute = rain * MINUTES_PER_DAY + newDay + 30 - startMinute
      const late = { step: stepsIn(minute, CONFIG) }
      await mount({ ...game(0, { day: rain - 1 }), ...late })
      expect(said()).toBe("Rain tomorrow.")
    })

    it("in Spanish too", async () => {
      const { show } = await mount(game(0, { day: rain - 1 }), "es")
      expect(said()).toBe("Mañana lloverá.")
      await show(game(0, { day: storm - 1 }))
      expect(said()).toBe("Mañana habrá tormenta.")
    })
  })

  it("tells what the health inspector has fined the inn", async () => {
    const day = CONFIG.troubles.fromDay
    const state = game(5000, { day })
    const inspected = { day, at: 1, found: { mud: 4 }, fine: 40 }
    await mount({ ...state, inspections: [inspected] })
    expect(dialog().textContent).toContain("Health inspector-$40")
  })

  it("has who has nothing, or nothing to pay, just go on", async () => {
    const { show } = await mount(game(0))
    expect(dialog().querySelector("button")!.textContent).toBe("Continue")
    const spent = { mortgage: perDay, shop: 0, wages: 0 }
    await show({ ...game(3 * perDay), spent })
    expect(dialog().querySelector("button")!.textContent).toBe("Continue")
    expect(dialog().textContent).toContain("It's all paid.")
  })

  const button = () => screen.getByRole("button", { name: `Pay $${perDay}` })
  const ways: [string, () => unknown][] = [
    ["E or the gamepad's button", () => down.push("interact")],
    ["the gamepad's B", () => down.push("back")],
    ["Escape", () => fireEvent.keyDown(window, { key: "Escape" })],
    ["Enter", () => fireEvent.keyDown(window, { key: "Enter" })],
    ["a click or tap", () => fireEvent.click(button())],
  ]
  it.each(ways)("is paid with %s, but not at once", async (_, press) => {
    const { show } = await mount(game(3 * perDay, { reads: 2 }))
    press()
    expect(await show(game(3 * perDay, { reads: 1 }))).toBeNull()
    expect(await show(game(3 * perDay))).toBeNull()
    press()
    expect(await show(game(3 * perDay))).toBe("payMortgage")
  })

  it("takes the focus from the report, and gives it back in the end", async () => {
    const [ann] = game(3 * perDay).players
    const { inBed: _, page: __, reads: ___, ...up } = ann
    void [_, __, ___]
    const { show } = await mount({ ...game(3 * perDay), players: [up] })
    const before = screen.getByRole("button", { name: "Menu" })
    before.focus()
    const { page: ____, ...reading } = ann
    void ____
    await show({ ...game(3 * perDay), players: [reading] })
    await show(game(3 * perDay))
    expect(document.activeElement).toBe(button())
    await show({ ...game(3 * perDay), players: [up] })
    expect(document.activeElement).toBe(before)
  })

  describe("with wood and metal to sell", () => {
    const poor: GameState = { ...game(10), junk: DUG }
    const { pays } = saleOf(innWorld, poor, CONFIG)
    const sale = () =>
      screen.queryByRole("button", { name: /^(Sell wood|Vender madera)/ })

    it.each([
      ["en" as const, "Sell wood and metal"],
      ["es" as const, "Vender madera y metal"],
    ])("offers that towards the bill: %s", async (locale, name) => {
      const { show } = await mount(poor, locale)
      expect(sale()!.getAttribute("aria-label")).toBe(`${name}, +$${pays}`)
      expect(dialog().textContent).toContain(name)
      fireEvent.click(sale()!)
      expect(await show(poor)).toBe("sellJunk")
      await show({ ...poor, junk: {} })
      expect(sale()).toBeNull()
      await show({ ...game(perDay), junk: DUG })
      expect(sale()).toBeNull()
    })

    it("pays at first, and sells once that is marked", async () => {
      const { show } = await mount(poor)
      const close = dialog().querySelector<HTMLElement>(".close")!
      expect(document.activeElement).toBe(close)
      down.push("interact")
      expect(await show(poor)).toBe("payMortgage")
      down.push("up")
      await show(poor)
      expect(document.activeElement).toBe(sale())
      down.push("interact")
      expect(await show(poor)).toBe("sellJunk")
      // Its own button and Escape still pay
      fireEvent.click(close)
      expect(await show(poor)).toBe("payMortgage")
    })

    it("can't be sold before the page can be closed", async () => {
      const early = { ...game(10, { reads: 5 }), junk: DUG }
      const { show } = await mount(early)
      expect(sale()!.getAttribute("aria-disabled")).toBe("true")
      fireEvent.click(sale()!)
      expect(await show(early)).toBeNull()
    })
  })

  it("is in Spanish too", async () => {
    await mount(game(SOME, { day: 1 }), "es")
    expect(dialog().querySelector("h2")!.textContent).toBe("Gastos")
    expect(dialog().textContent).toContain(`Personal: Sally-$${wage}`)
    expect(dialog().textContent).toContain(`De los días anteriores-$${perDay}`)
    expect(dialog().textContent).toContain(
      `Hipoteca de mañana: $${mortgageOn(2, CONFIG)}`,
    )
    expect(
      screen.getByRole("button", { name: `Pagar $${SOME - leaves}` }),
    ).not.toBeNull()
  })
})
