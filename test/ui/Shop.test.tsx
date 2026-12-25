// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest"
import { act, fireEvent, render, screen } from "@testing-library/react"
import {
  createControls,
  type Action,
  type Controls,
} from "@/src/session/controls"
import { CONFIG } from "@/src/sim/config"
import { NO_EXTRAS } from "@/src/sim/extras"
import { askedOf } from "@/src/sim/report"
import { innWorld } from "@/src/sim/rooms"
import type { GameState, Player } from "@/src/sim/state"
import { GameHud } from "@/src/ui/GameHud"
import { createPictures } from "@/src/ui/pictures"
import { createWords, type Locale } from "@/src/ui/words"
import { gameWith, IN_HALLWAY, pictureOf } from "./inn"

const { price } = CONFIG.shop.runningShoes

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

/** Ann is in the shop, with so much money. */
const game = (money: number, change: Partial<Player> = {}): GameState => ({
  ...gameWith({
    ann: { place: IN_HALLWAY, inBed: 0, page: "shop", reads: 0, ...change },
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
  const show = async (state: GameState) =>
    act(async () => {
      pictures.show(pictureOf(state))
      return controls.takeInput(askedOf(innWorld, state, "ann")).choice
    })
  await show(state)
  return { show }
}
const dialog = () => screen.getByRole("dialog")
const shoes = () => screen.getByRole("button", { name: /^Running shoes/ })
const leave = () => screen.getByRole("button", { name: "Goodnight" })
/** Goes there with the arrows, past all that is between it and the way out. */
const goUpTo = async (button: HTMLElement, show: () => Promise<unknown>) => {
  const all = screen.getAllByRole("button").length
  for (let i = 0; i < all && document.activeElement !== button; i += 1) {
    down.push("answerUp")
    await show()
  }
  expect(document.activeElement).toBe(button)
}
const key = (name: string) => () => fireEvent.keyDown(window, { key: name })

describe("the shop over the game", () => {
  it("shows what there is, what it does and costs, and the money", async () => {
    await mount(game(price + 50))
    expect(dialog().querySelector("h2")!.textContent).toBe("The shop")
    expect(dialog().textContent).toContain("You have$250")
    expect(dialog().textContent).toContain("Running shoes")
    expect(dialog().textContent).toContain("You move 15% faster.")
    expect(shoes().textContent).toBe("$200")
    expect(shoes().getAttribute("aria-disabled")).toBe("false")
  })

  it("sells with a click", async () => {
    const { show } = await mount(game(price))
    fireEvent.click(shoes())
    expect(await show(game(price))).toBe("runningShoes")
  })

  it.each<[string, () => unknown]>([
    ["E", () => down.push("interact")],
    ["Enter", key("Enter")],
  ])("sells with the arrows and %s, and not without them", async (_, press) => {
    const { show } = await mount(game(price))
    expect(document.activeElement).toBe(leave())
    press()
    expect(await show(game(price))).toBe("goodNight")
    await goUpTo(shoes(), () => show(game(price)))
    press()
    expect(await show(game(price))).toBe("runningShoes")
  })

  it("sells to who goes there with Tab", async () => {
    const { show } = await mount(game(price))
    await act(async () => shoes().focus())
    key("Enter")()
    expect(await show(game(price))).toBe("runningShoes")
  })

  it.each<[string, () => unknown]>([
    ["Escape", key("Escape")],
    ["the gamepad's B", () => down.push("back")],
    ["a click", () => fireEvent.click(leave())],
  ])("is left with %s, whatever is marked", async (_, press) => {
    const { show } = await mount(game(price))
    down.push("answerUp")
    await show(game(price))
    press()
    expect(await show(game(price))).toBe("goodNight")
  })

  it("says what is theirs, and marks the way out again", async () => {
    const { show } = await mount(game(2 * price))
    await goUpTo(shoes(), () => show(game(2 * price)))
    const owns = ["runningShoes"] as const
    await show({
      ...game(2 * price, { owns }),
      spent: { mortgage: 0, shop: price, wages: 0 },
    })
    expect(shoes().textContent).toBe("Yours")
    expect(shoes().getAttribute("aria-disabled")).toBe("true")
    expect(dialog().textContent).toContain("You have$200")
    expect(document.activeElement).toBe(leave())
  })

  it("says how much is missing for what they can't buy", async () => {
    const { show } = await mount(game(price - 30))
    expect(dialog().textContent).toContain("You need $30 more.")
    expect(shoes().getAttribute("aria-disabled")).toBe("true")
    fireEvent.click(shoes())
    expect(await show(game(price - 30))).toBeNull()
  })

  it("is in Spanish too", async () => {
    await mount(game(price), "es")
    expect(dialog().querySelector("h2")!.textContent).toBe("La tienda")
    expect(dialog().textContent).toContain("Zapatillas de correr")
    expect(screen.getByRole("button", { name: "Buenas noches" })).not.toBeNull()
  })

  describe("with a bigger coffee machine for the inn", () => {
    const { price } = CONFIG.innShop.bigCoffeeMachine
    const machine = () =>
      screen.getByRole("button", { name: /^Bigger coffee machine/ })

    it("says what it does and costs, and sells it", async () => {
      const { show } = await mount(game(price))
      expect(dialog().textContent).toContain("Holds 8 cups instead of 4.")
      expect(machine().textContent).toBe(`$${price}`)
      fireEvent.click(machine())
      expect(await show(game(price))).toBe("bigCoffeeMachine")
    })

    it("is theirs once it is bought, whoever has bought it", async () => {
      const state = game(2 * price)
      await mount({ ...state, innOwns: ["bigCoffeeMachine"] })
      expect(machine().textContent).toBe("Yours")
      expect(machine().getAttribute("aria-disabled")).toBe("true")
      expect(shoes().textContent).not.toBe("Yours")
    })

    it("says how much is missing for it", async () => {
      await mount(game(price - 10))
      expect(dialog().textContent).toContain("You need $10 more.")
      expect(machine().getAttribute("aria-disabled")).toBe("true")
    })

    it("is in Spanish too", async () => {
      await mount(game(price), "es")
      expect(dialog().textContent).toContain("Cafetera más grande")
      expect(dialog().textContent).toContain("Hace 8 tazas en vez de 4.")
    })
  })

  it.each<[Locale, string, string]>([
    ["en", "A kitchen", "Guests order breakfast. It opens tomorrow."],
    ["es", "Una cocina", "Los huéspedes piden desayuno. Abre mañana."],
  ])("has the kitchen in %s", async (locale, name, about) => {
    const { price } = CONFIG.innShop.kitchen
    const { show } = await mount(game(price), locale)
    expect(dialog().textContent).toContain(about)
    fireEvent.click(screen.getByRole("button", { name: `${name}, $${price}` }))
    expect(await show(game(price))).toBe("kitchen")
  })

  describe("with Sally, whom they have met", () => {
    const { firstDay } = CONFIG.maid
    /** That evening, with full days agreed on or not. */
    const met = (
      fullDays: readonly number[] = [],
      change: Partial<Player> = {},
    ): GameState => ({
      ...game(0, { inBed: firstDay, ...change }),
      extras: { ...NO_EXTRAS, fullDays },
    })
    const sally = () => screen.getByRole("button", { name: /^Sally/ })

    it("offers her full days by what they cost a day, also without any money", async () => {
      const { show } = await mount(met())
      expect(dialog().textContent).toContain("Sally works full days")
      expect(dialog().textContent).toContain("From tomorrow, 7 AM to 7 PM.")
      expect(sally().textContent).toBe("$50 a day")
      expect(sally().getAttribute("aria-disabled")).toBe("false")
      fireEvent.click(sally())
      expect(await show(met())).toBe("fullDays")
    })

    it("has them taken back there, but not by a press meant for the other", async () => {
      const { show } = await mount(met())
      const agreed = [firstDay + 1]
      await show(met(agreed, { reads: CONFIG.closeSteps }))
      expect(sally().textContent).toBe("Take back")
      expect(sally().getAttribute("aria-disabled")).toBe("true")
      expect(dialog().textContent).toContain(
        "$50 a day, until you take it back.",
      )
      fireEvent.click(sally())
      expect(await show(met(agreed))).toBeNull()
      expect(document.activeElement).toBe(leave())
      fireEvent.click(sally())
      expect(await show(met(agreed))).toBe("end:fullDays")
    })

    it("isn't there before", async () => {
      await mount(game(price))
      expect(screen.queryByRole("button", { name: /^Sally/ })).toBeNull()
    })

    it("is in Spanish too", async () => {
      const { show } = await mount(met(), "es")
      expect(dialog().textContent).toContain("Sally, jornada completa")
      expect(dialog().textContent).toContain("Desde mañana, de 7 a 19 h.")
      expect(sally().textContent).toBe("$50 al día")
      await show(met([firstDay + 1]))
      expect(sally().textContent).toBe("Anular")
      expect(dialog().textContent).toContain("$50 al día, hasta que lo anules.")
    })
  })

  describe("with coffee for Sally", () => {
    const { firstDay } = CONFIG.maid
    const met = (coffeeBreaks: readonly number[] = []): GameState => ({
      ...game(0, { inBed: firstDay }),
      extras: { ...NO_EXTRAS, coffeeBreaks },
    })
    const coffee = () => screen.getByRole("button", { name: /Sally, / })

    it("offers it by what it costs a day, and has it taken back", async () => {
      const { show } = await mount(met())
      expect(dialog().textContent).toContain("Coffee for Sally")
      expect(dialog().textContent).toContain("With a cup she is 50% faster.")
      expect(coffee().textContent).toBe("$20 a day")
      fireEvent.click(coffee())
      expect(await show(met([firstDay + 1]))).toBe("coffeeBreaks")
      expect(coffee().textContent).toBe("Take back")
      expect(dialog().textContent).toContain(
        "$20 a day, until you take it back.",
      )
      fireEvent.click(coffee())
      expect(await show(met())).toBe("end:coffeeBreaks")
    })

    it("has a picture of its own", async () => {
      await mount(met())
      const pictures = [...dialog().querySelectorAll(".item")]
        // Which has that of the coffee machine, until the shop has one for it
        .filter(({ textContent }) => !textContent.includes("A kitchen"))
        .map((item) => item.querySelector("svg")!.innerHTML)
      expect(pictures.length).toBeGreaterThan(3)
      expect(new Set(pictures).size).toBe(pictures.length)
    })

    it("is in Spanish too", async () => {
      await mount(met(), "es")
      expect(dialog().textContent).toContain("Café para Sally")
      expect(dialog().textContent).toContain(
        "Con una taza va un 50 % más rápido.",
      )
    })
  })

  describe("with closed rooms", () => {
    const [first, second] = ["room-4", "room-5"]
    const [cheap, dear] = CONFIG.repair.prices
    const closed = (
      money: number,
      reopensOn: GameState["reopensOn"] = {},
      change: Partial<Player> = {},
    ): GameState => ({
      ...{ ...game(money, change), closedRooms: [first, second], reopensOn },
      spent: {
        ...{ mortgage: 0, wages: 0 },
        shop: Object.hasOwn(reopensOn, first) ? cheap : 0,
      },
    })
    const repair = () => screen.getByRole("button", { name: /^Repair/ })

    it("sells the repair of the first of them, and says what comes of it", async () => {
      const { show } = await mount(closed(cheap))
      expect(dialog().textContent).toContain("Repair Room 4")
      expect(dialog().textContent).toContain(
        "It opens tomorrow morning, filthy.",
      )
      expect(repair().textContent).toBe("$150")
      expect(dialog().textContent).toContain("Running shoes")
      fireEvent.click(repair())
      expect(await show(closed(cheap))).toBe("repair:room-4")
    })

    it("then offers the next, but not to a press meant for the first", async () => {
      const money = cheap + dear
      const { show } = await mount(closed(money))
      fireEvent.click(repair())
      expect(await show(closed(money))).toBe("repair:room-4")
      const paid = { [first]: 1 }
      await show(closed(money, paid, { reads: CONFIG.closeSteps }))
      expect(repair().getAttribute("aria-label")).toBe("Repair Room 5, $250")
      expect(repair().getAttribute("aria-disabled")).toBe("true")
      fireEvent.click(repair())
      expect(await show(closed(money, paid, { reads: 1 }))).toBeNull()
      expect(await show(closed(money, paid))).toBeNull()
      expect(document.activeElement).toBe(leave())
      fireEvent.click(repair())
      expect(await show(closed(money, paid))).toBe("repair:room-5")
    })

    it("says how much is missing for it", async () => {
      await mount(closed(cheap - 40))
      expect(dialog().textContent).toContain("You need $40 more.")
      expect(repair().getAttribute("aria-disabled")).toBe("true")
    })

    it("sells no repair once all are paid for, or none is closed", async () => {
      const { show } = await mount(game(1000))
      expect(screen.queryByRole("button", { name: /^Repair/ })).toBeNull()
      await show(closed(1000, { [first]: 1, [second]: 1 }))
      expect(screen.queryByRole("button", { name: /^Repair/ })).toBeNull()
    })

    it("is in Spanish too", async () => {
      await mount(closed(cheap), "es")
      expect(dialog().textContent).toContain("Reparar la habitación 4")
      expect(dialog().textContent).toContain(
        "Abre mañana por la mañana, sucia.",
      )
    })
  })
})
