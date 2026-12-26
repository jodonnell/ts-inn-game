// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { createControls, type Controls } from "@/src/session/controls"
import type { Action } from "@/src/shared/session/devices"
import { CONFIG, type InnItemId, type ItemId } from "@/src/sim/config"
import { payEvening } from "@/src/sim/money"
import { extrasIn, NO_EXTRAS } from "@/src/sim/extras"
import { askedOf } from "@/src/sim/report"
import { stockOf, type Stock } from "@/src/sim/junk"
import { innWorld } from "@/src/sim/rooms"
import { leavesFor } from "@/src/sim/shop"
import type { GameState, Player } from "@/src/sim/state"
import { GameHud } from "@/src/ui/GameHud"
import { shopFor } from "@/src/ui/hud/evening"
import { createPictures } from "@/src/ui/pictures"
import { Shop } from "@/src/ui/Shop"
import { WARE_PICTURES } from "@/src/ui/shopPictures"
import { createWords } from "@/src/ui/words"
import type { Locale } from "@/src/shared/ui/locale"
import { DUG } from "../sim/dug"
import { grownInn as GROWN, WING } from "../sim/grownInn"
import { at, DAY, HOUR } from "../sim/saturday"
import { gameWith, IN_HALLWAY, pictureOf } from "./inn"

const { price } = CONFIG.shop.runningShoes
const { fullDays: FULL_DAYS, coffeeBreaks: COFFEE } = CONFIG.maid.extras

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

const { perDay, leaves } = CONFIG.mortgage
/** Ann is in the shop, with so much money, and all still to pay. */
const unpaid = (money: number, change: Partial<Player> = {}): GameState => ({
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
/** Ann is in the shop, with so much money, and has paid the bill of that evening. */
const game = (money: number, change: Partial<Player> = {}): GameState => ({
  ...unpaid(money, change),
  takenBefore: perDay,
  spent: { mortgage: perDay, shop: 0, wages: 0 },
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
/** The button of a thing, once the pages are turned to where it is. */
const buttonOf = (name: string) => {
  const pages = 10
  for (let i = 0; i < pages; i += 1) {
    const [button] = screen.queryAllByRole("button", {
      name: new RegExp(`^${name}`),
    })
    if (button) return button
    fireEvent.click(document.querySelector(".turns.next")!)
  }
  throw new Error(`There is no "${name}" in the shop`)
}
const shoes = () => buttonOf("Running shoes")
const shelf = (name: string) =>
  screen.getByRole("tab", { name: new RegExp(`^${name}`) })
/** Has a shelf in view with a click on it. */
const open = (name: string) => fireEvent.click(shelf(name))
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

describe("the shop in debt", () => {
  const inDebt = payEvening(unpaid(leaves + 5), 0, CONFIG)

  it.each([
    ["en" as const, `You owe $${perDay - 5}. Yours to spend`],
    ["es" as const, `Debes $${perDay - 5}. Puedes gastar`],
  ])("says so, and that the money can be spent: %s", async (locale, says) => {
    const { show } = await mount(inDebt, locale)
    expect(dialog().textContent).toContain(says)
    expect(dialog().textContent).toContain(`$${leaves}`)
    await show(payEvening(unpaid(perDay + 20), 0, CONFIG))
    expect(dialog().textContent).not.toContain(says.split(".")[1])
  })

  it("sells the repair of a room", async () => {
    await mount({ ...inDebt, junk: DUG, closedRooms: ["room-4"] })
    open("Repairs")
    expect(buttonOf("Repair").getAttribute("aria-disabled")).toBe("false")
  })
})

describe("the shop over the game", () => {
  it("shows what there is, what it does and costs, and the money", async () => {
    await mount(game(price + 50))
    expect(dialog().querySelector("h2")!.textContent).toBe("The shop")
    expect(dialog().textContent).toContain(`You have$${price + 50}`)
    expect(shoes().textContent).toBe(`$${price}`)
    expect(dialog().textContent).toContain("Running shoes")
    expect(dialog().textContent).toContain("You move 15% faster.")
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
    const button = shoes()
    await show(game(price))
    await act(async () => button.focus())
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
      spent: { mortgage: perDay, shop: price, wages: 0 },
    })
    expect(shoes().textContent).toBe("Yours")
    expect(shoes().getAttribute("aria-disabled")).toBe("true")
    expect(dialog().textContent).toContain(`You have$${price}`)
    expect(document.activeElement).toBe(leave())
  })

  it("says how much is missing for what they can't buy", async () => {
    const { show } = await mount(game(price - 30))
    expect(shoes().getAttribute("aria-disabled")).toBe("true")
    expect(dialog().textContent).toContain("You need $30 more.")
    fireEvent.click(shoes())
    expect(await show(game(price - 30))).toBeNull()
  })

  it("does nothing with Enter on what they can't buy, which Tab goes past", async () => {
    const { show } = await mount(game(price - 30))
    expect(shoes().tabIndex).toBe(-1)
    await act(async () => shoes().focus())
    fireEvent.keyDown(shoes(), { key: "Enter" })
    expect(await show(game(price - 30))).toBeNull()
  })

  it("takes Enter on a button once, and not as a click as well", async () => {
    await mount(game(price))
    // A browser would click it next, or what has come in its place.
    expect(fireEvent.keyDown(leave(), { key: "Enter" })).toBe(false)
  })

  it("is in Spanish too", async () => {
    await mount(game(price), "es")
    expect(dialog().querySelector("h2")!.textContent).toBe("La tienda")
    expect(buttonOf("Zapatillas de correr")).not.toBeNull()
    expect(screen.getByRole("button", { name: "Buenas noches" })).not.toBeNull()
  })

  describe("with its shelves", () => {
    const { firstDay } = CONFIG.maid
    const [room] = Object.keys(innWorld.guestRooms)
    /** With something on each shelf. */
    const all = (money: number): GameState => ({
      ...{ ...game(money, { inBed: firstDay }), closedRooms: [room] },
      junk: DUG,
    })
    const tabs = () => screen.getAllByRole("tab")
    const opened = () =>
      tabs().findIndex(({ ariaSelected }) => ariaSelected === "true")
    const items = () => dialog().querySelectorAll(".item")
    /** For each page, the number of its shelf. */
    const shelvesOf = (state: GameState) => {
      const leaves = leavesFor(innWorld, state, state.players[0], CONFIG)
      const names = [...new Set(leaves.map(({ shelf }) => shelf))]
      return leaves.map(({ shelf }) => names.indexOf(shelf))
    }

    it("has one in view at a time, and each with a picture and a name", async () => {
      await mount(all(0))
      expect(tabs().map(({ ariaLabel }) => ariaLabel)).toEqual([
        ...["For you", "For the inn"],
        ...[expect.stringMatching(/^Staff/), "Repairs"],
      ])
      const pictures = tabs().map((tab) => tab.querySelector("svg")!.innerHTML)
      expect(new Set(pictures).size).toBe(pictures.length)
      expect(opened()).toBe(0)
      expect(dialog().textContent).toContain("Good broom")
      open("For the inn")
      expect(opened()).toBe(1)
      expect(dialog().textContent).toContain("Proper plunger")
      expect(dialog().textContent).not.toContain("Good broom")
    })

    it("goes round them with left and right, page by page, with the way out still marked", async () => {
      const { show } = await mount(all(1000))
      const seen: number[] = []
      const shelves = shelvesOf(all(1000))
      const round = [...shelves.slice(1), shelves[0]]
      for (const way of [
        ...round.map(() => "right" as const),
        "left",
      ] as const) {
        down.push(way)
        expect(await show(all(1000))).toBeNull()
        expect(document.activeElement).toBe(leave())
        seen.push(opened())
      }
      expect(seen).toEqual([...round, shelves.at(-1)])
      expect(new Set(seen).size).toBe(tabs().length)
    })

    it("goes from a thing on one to the first on the next", async () => {
      const { show } = await mount(all(1000))
      await goUpTo(shoes(), () => show(all(1000)))
      down.push("right")
      await show(all(1000))
      const [first] = items()
      expect(document.activeElement).toBe(first.querySelector("button"))
    })

    it("tells on which there is something new that they can pay for", async () => {
      const { price } = CONFIG.shop.goodBroom
      const { show } = await mount(all(price))
      const lit = () =>
        tabs()
          .filter((tab) => tab.querySelector(".news-mark"))
          .map(({ ariaLabel }) => ariaLabel)
      expect(lit()).toContain("For you: something new you can pay for")
      expect(lit()).toContain("Staff: something new you can pay for")
      expect(lit()).not.toContain("Repairs: something new you can pay for")
      await show({ ...all(0), players: game(0, { inBed: 2 }).players })
      expect(lit()).toEqual([])
    })

    it("leaves the shop alone if Enter is pressed on one", async () => {
      const { show } = await mount(all(1000))
      const tab = shelf("Repairs")
      await act(async () => tab.focus())
      fireEvent.keyDown(tab, { key: "Enter" })
      fireEvent.click(tab)
      expect(await show(all(1000))).toBeNull()
      expect(opened()).toBe(3)
    })

    it("tells screen readers which one is open", async () => {
      const { show } = await mount(all(0))
      const told = () =>
        dialog().querySelector('[aria-live="polite"]')?.textContent
      expect(told()).toMatch(/^For you/)
      open("Repairs")
      expect(told()).toBe("Repairs")
      down.push("right")
      await show(all(0))
      expect(told()).toMatch(/^For you/)
    })

    it("has arrows to turn its pages with, also in quick clicks", async () => {
      await mount(all(0))
      const shelves = shelvesOf(all(0))
      const next = screen.getByRole("button", { name: "Next page" })
      fireEvent.click(next, { detail: 1 })
      fireEvent.click(next, { detail: 2 })
      expect(opened()).toBe(shelves[2])
      const before = screen.getByRole("button", { name: "Previous page" })
      fireEvent.click(before)
      expect(opened()).toBe(shelves[1])
      fireEvent.click(before)
      fireEvent.click(before)
      expect(opened()).toBe(shelves.at(-1))
    })

    it("is in Spanish too", async () => {
      await mount(all(1000), "es")
      expect(tabs().map(({ ariaLabel }) => ariaLabel)).toEqual([
        "Para ti: hay algo nuevo que puedes pagar",
        "Para la posada: hay algo nuevo que puedes pagar",
        "Personal: hay algo nuevo que puedes pagar",
        "Reparaciones: hay algo nuevo que puedes pagar",
      ])
    })

    it("goes on on another page of the same shelf where one is full", () => {
      const config = { ...CONFIG, shelf: { perPage: 1 } }
      const state = all(0)
      const [ann] = state.players
      const shop = shopFor(innWorld, state, ann, config)!
      controls.takeInput(askedOf(innWorld, state, "ann", config))
      render(<Shop {...{ shop, controls }} words={createWords("en")} />)
      open("Staff")
      // Besides what Sally is paid more for, Lyle is there.
      const pages = extrasIn(CONFIG).length + 1
      expect(pages).toBeGreaterThan(1)
      expect(items().length).toBe(1)
      expect(shelf("Staff").textContent).toContain(`1/${pages}`)
      const first = items()[0].textContent
      fireEvent.click(screen.getByRole("button", { name: "Next page" }))
      expect(shelf("Staff").textContent).toContain(`2/${pages}`)
      expect(screen.getByText(`Staff, page 2 of ${pages}`)).not.toBeNull()
      expect(items()[0].textContent).not.toBe(first)
      expect(shelf("For you").textContent).not.toContain("/")
    })
  })

  const OWN: readonly [Locale, ItemId, string, string][] = [
    ["en", "basket", "Basket", "Carries 3 small things at once."],
    ["es", "basket", "Cesta", "Lleva 3 cosas pequeñas a la vez."],
    ["en", "goodBroom", "Good broom", "Cobwebs take half as long."],
    [
      ...(["es", "goodBroom", "Una buena escoba"] as const),
      "Telarañas en la mitad de tiempo.",
    ],
    ["en", "betterMop", "Better mop", "Mud takes half as long."],
    [
      ...(["es", "betterMop", "Una fregona mejor"] as const),
      "Barro en la mitad de tiempo.",
    ],
  ]
  const OF_INN: readonly [Locale, InnItemId, string, string][] = [
    [
      ...(["en", "longCord", "Long phone cord"] as const),
      "The phone reaches 8 tiles instead of 3.",
    ],
    [
      ...(["es", "longCord", "Cable largo de teléfono"] as const),
      "El teléfono llega a 8 baldosas, no a 3.",
    ],
    [
      ...(["en", "biggerBins", "Bigger trash cans"] as const),
      "Each holds 5 things instead of 3.",
    ],
    [
      ...(["es", "biggerBins", "Papeleras más grandes"] as const),
      "En cada una caben 5 cosas y no 3.",
    ],
    [
      ...(["en", "doormat", "Doormat"] as const),
      "Guests leave 2 patches of mud, not 4.",
    ],
    [
      ...(["es", "doormat", "Felpudo"] as const),
      "Dejan 2 manchas de barro en vez de 4.",
    ],
    [
      ...(["en", "spareLinen", "Spare linen"] as const),
      "4 spare sheets and towels instead of 2.",
    ],
    [
      ...(["es", "spareLinen", "Ropa blanca de sobra"] as const),
      "4 sábanas y toallas de más, no 2.",
    ],
    [
      ...(["en", "properPlunger", "Proper plunger"] as const),
      "Toilets and floods take half as long.",
    ],
    [
      ...(["es", "properPlunger", "Un buen desatascador"] as const),
      "Desatasca en la mitad de tiempo.",
    ],
    [
      ...(["en", "fuseLabels", "Labels for the fuse box"] as const),
      "The power is back in half the time.",
    ],
    [
      ...(["es", "fuseLabels", "Etiquetas de fusibles"] as const),
      "La luz vuelve en la mitad de tiempo.",
    ],
  ]
  it.each([...OWN, ...OF_INN])(
    "sells, in %s, %s",
    async (locale, id, name, about) => {
      const { price } = { ...CONFIG.shop, ...CONFIG.innShop }[id]
      const { show } = await mount(game(price), locale)
      const button = buttonOf(name)
      const item = button.closest(".item")!
      expect(item.querySelector("dt")!.textContent).toBe(name)
      expect(item.querySelector(".about")!.textContent).toBe(about)
      expect(button.textContent).toBe(`$${price}`)
      fireEvent.click(button)
      expect(await show(game(price))).toBe(id)
    },
  )

  it("says that things take half as long only while they do", () => {
    const { goodBroom, betterMop } = CONFIG.shop
    const { properPlunger, fuseLabels } = CONFIG.innShop
    for (const { work } of [goodBroom, betterMop, properPlunger, fuseLabels])
      expect(work).toBe(2)
  })

  it("has a picture of its own for each thing", () => {
    const drawn = Object.values(WARE_PICTURES).map((Picture) => {
      const { container } = render(<Picture />)
      return container.innerHTML
    })
    expect(new Set(drawn).size).toBe(drawn.length)
  })

  describe("with a bigger coffee machine for the inn", () => {
    const { price } = CONFIG.innShop.bigCoffeeMachine
    const machine = () => buttonOf("Bigger coffee machine")

    it("says what it does and costs, and sells it", async () => {
      const { show } = await mount(game(price))
      open("For the inn")
      expect(machine()).not.toBeNull()
      expect(dialog().textContent).toContain("Holds 8 cups instead of 4.")
      expect(machine().textContent).toBe(`$${price}`)
      fireEvent.click(machine())
      expect(await show(game(price))).toBe("bigCoffeeMachine")
    })

    it("is theirs once it is bought, whoever has bought it", async () => {
      const state = game(2 * price)
      await mount({ ...state, innOwns: ["bigCoffeeMachine"] })
      open("For the inn")
      expect(machine().textContent).toBe("Yours")
      expect(machine().getAttribute("aria-disabled")).toBe("true")
      open("For you")
      expect(shoes().textContent).not.toBe("Yours")
    })

    it("says how much is missing for it", async () => {
      await mount(game(price - 10))
      open("For the inn")
      expect(machine()).not.toBeNull()
      expect(dialog().textContent).toContain("You need $10 more.")
      expect(machine().getAttribute("aria-disabled")).toBe("true")
    })

    it("is in Spanish too", async () => {
      await mount(game(price), "es")
      open("Para la posada")
      expect(buttonOf("Cafetera más grande")).not.toBeNull()
      expect(dialog().textContent).toContain("Hace 8 tazas en vez de 4.")
    })
  })

  it.each<[Locale, string, string]>([
    ["en", "A kitchen", "Serves breakfast. It opens tomorrow."],
    ["es", "Una cocina", "Sirve desayunos. Abre mañana."],
  ])("has the kitchen in %s", async (locale, name, about) => {
    const { price } = CONFIG.innShop.kitchen
    const { show } = await mount(game(price), locale)
    const button = buttonOf(name)
    expect(dialog().textContent).toContain(about)
    expect(button.ariaLabel).toBe(`${name}, $${price}`)
    fireEvent.click(button)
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
      open("Staff")
      expect(dialog().textContent).toContain("Sally works full days")
      expect(dialog().textContent).toContain("From tomorrow, 7 AM to 7 PM.")
      expect(sally().textContent).toBe(`$${FULL_DAYS.perDay} a day`)
      expect(sally().getAttribute("aria-disabled")).toBe("false")
      fireEvent.click(sally())
      expect(await show(met())).toBe("fullDays")
    })

    it("has them taken back there, but not by a press meant for the other", async () => {
      const { show } = await mount(met())
      open("Staff")
      const agreed = [firstDay + 1]
      await show(met(agreed, { reads: CONFIG.closeSteps }))
      expect(sally().textContent).toBe("Take back")
      expect(sally().getAttribute("aria-disabled")).toBe("true")
      expect(dialog().textContent).toContain(
        `$${FULL_DAYS.perDay} a day, until you take it back.`,
      )
      fireEvent.click(sally())
      expect(await show(met(agreed))).toBeNull()
      expect(document.activeElement).toBe(leave())
      fireEvent.click(sally())
      expect(await show(met(agreed))).toBe("end:fullDays")
    })

    it("isn't there before", async () => {
      await mount(game(price))
      expect(screen.queryByRole("tab", { name: /^Staff/ })).toBeNull()
    })

    it("is in Spanish too", async () => {
      const { show } = await mount(met(), "es")
      open("Personal")
      expect(dialog().textContent).toContain("Sally, jornada completa")
      expect(dialog().textContent).toContain("Desde mañana, de 7 a 19 h.")
      expect(sally().textContent).toBe(`$${FULL_DAYS.perDay} al día`)
      await show(met([firstDay + 1]))
      expect(sally().textContent).toBe("Anular")
      expect(dialog().textContent).toContain(
        `$${FULL_DAYS.perDay} al día, hasta que lo anules.`,
      )
    })
  })

  describe("with coffee for Sally", () => {
    const { firstDay } = CONFIG.maid
    const met = (coffeeBreaks: readonly number[] = []): GameState => ({
      ...game(0, { inBed: firstDay }),
      extras: { ...NO_EXTRAS, coffeeBreaks },
    })
    const coffee = () =>
      screen.getByRole("button", { name: /^Coffee for Sally, / })

    it("offers it by what it costs a day, and has it taken back", async () => {
      const { show } = await mount(met())
      open("Staff")
      expect(dialog().textContent).toContain("Coffee for Sally")
      expect(dialog().textContent).toContain("With a cup she is 50% faster.")
      expect(coffee().textContent).toBe(`$${COFFEE.perDay} a day`)
      fireEvent.click(coffee())
      expect(await show(met([firstDay + 1]))).toBe("coffeeBreaks")
      expect(coffee().textContent).toBe("Take back")
      expect(dialog().textContent).toContain(
        `$${COFFEE.perDay} a day, until you take it back.`,
      )
      fireEvent.click(coffee())
      expect(await show(met())).toBe("end:coffeeBreaks")
    })

    it("has a picture of its own", async () => {
      await mount(met())
      const pictures = ["For you", "For the inn", "Staff"].flatMap((name) => {
        open(name)
        return [...dialog().querySelectorAll(".item svg")].map(
          ({ innerHTML }) => innerHTML,
        )
      })
      expect(pictures.length).toBeGreaterThan(3)
      const its = coffee().closest(".item")!.querySelector("svg")!.innerHTML
      expect(pictures.filter((each) => each === its)).toHaveLength(1)
    })

    it("is in Spanish too", async () => {
      await mount(met(), "es")
      open("Personal")
      expect(dialog().textContent).toContain("Café para Sally")
      expect(dialog().textContent).toContain(
        "Con una taza va un 50\u00a0% más rápido.",
      )
    })
  })

  describe("with wood and metal that no repair needs", () => {
    const { opensOn } = CONFIG.cellar
    const on = (day: number, state: GameState) =>
      at(state, day * DAY + 22 * HOUR)
    const dug = (left: Stock): GameState => {
      const start = { ...game(0), junk: DUG }
      const all = stockOf(innWorld, start, CONFIG)
      const [wood, metal] = [all.wood - left.wood, all.metal - left.metal]
      return on(opensOn, { ...start, junkSpent: { wood, metal, paid: 0 } })
    }
    const needed = CONFIG.cellar.repairs.reduce((sum, { wood, metal }) => ({
      ...{ wood: sum.wood + wood, metal: sum.metal + metal },
    }))
    const { woodFor1, metalPays } = CONFIG.cellar.sells
    const some = {
      wood: needed.wood + 3 * woodFor1,
      metal: needed.metal + 4,
    }
    const pays = 3 + 4 * metalPays
    const sale = () => screen.queryByRole("button", { name: /^Sell/ })

    it("takes all of it for so much, first on the shelf of the inn", async () => {
      const { show } = await mount(dug(some))
      open("For the inn")
      expect(document.querySelector(".item")!.contains(sale())).toBe(true)
      expect(sale()!.textContent).toBe(`+$${pays}`)
      expect(sale()!.closest(".item")!.textContent).toContain(
        `${3 * woodFor1} wood and 4 metal to spare.`,
      )
      fireEvent.click(sale()!)
      expect(await show(dug(some))).toBe("sellJunk")
    })

    it.each([
      ["en", `From the cellar${some.wood} wood and ${some.metal} metal`],
      ["es", `Del sótano${some.wood} de madera y ${some.metal} de metal`],
    ] as const)("is counted under the money: %s", async (locale, text) => {
      await mount(dug(some), locale)
      const takings = document.querySelector(".takings")!
      expect(takings.textContent).toContain(text)
      // On screen in pictures and numbers
      const drawn = takings.querySelector(".in-all [aria-hidden]")!
      expect(drawn.textContent).toBe(`${some.wood}${some.metal}`)
      expect(drawn.querySelectorAll("svg")).toHaveLength(2)
    })

    it("isn't counted while the cellar is shut, nor once there is no more", () => {
      const seen = (state: GameState) =>
        shopFor(innWorld, state, state.players[0], CONFIG)!.stock
      expect(seen(on(opensOn - 1, game(0)))).toBeNull()
      expect(seen(on(opensOn, game(0)))).toEqual({ wood: 0, metal: 0 })
      expect(seen(dug({ wood: 0, metal: 0 }))).toBeNull()
    })

    it("isn't there with nothing to sell, and is no news of something to buy", async () => {
      const { show } = await mount(dug(some))
      expect(shelf("For the inn").ariaLabel).toBe("For the inn")
      open("For the inn")
      await show(dug(needed))
      expect(sale()).toBeNull()
    })

    it("is in Spanish too", async () => {
      await mount(dug(some), "es")
      open("Para la posada")
      expect(dialog().textContent).toContain("Vender madera y metal")
      expect(dialog().textContent).toContain(
        `Sobran ${3 * woodFor1} de madera y 4 de metal.`,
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
      junk: DUG,
      spent: {
        ...{ mortgage: perDay, wages: 0 },
        shop: Object.hasOwn(reopensOn, first) ? cheap : 0,
      },
    })
    const repair = () => screen.getByRole("button", { name: /^Repair/ })
    const [needs] = CONFIG.cellar.repairs
    /** The same, with this much less wood and metal than the first repair takes. */
    const lacking = (money: number, wood: number, metal: number): GameState => {
      const start = closed(money)
      const all = stockOf(innWorld, start, CONFIG)
      return {
        ...start,
        junkSpent: {
          wood: all.wood - needs.wood + wood,
          metal: all.metal - needs.metal + metal,
          paid: 0,
        },
      }
    }

    it("sells the repair of the first of them, and says what comes of it", async () => {
      const { show } = await mount(closed(cheap))
      open("Repairs")
      expect(dialog().textContent).toContain("Repair Room 4")
      expect(dialog().textContent).toContain(
        "It opens tomorrow morning, filthy.",
      )
      expect(repair().textContent).toBe(`$${cheap}`)
      fireEvent.click(repair())
      expect(await show(closed(cheap))).toBe("repair:room-4")
    })

    it.each([
      ["en", "Repairs", `${needs.wood} wood and ${needs.metal} metal`],
      [
        "es",
        "Reparaciones",
        `${needs.wood} de madera y ${needs.metal} de metal`,
      ],
    ] as const)(
      "has the wood and metal it takes under its price, in pictures: %s",
      async (locale, shelf, text) => {
        await mount(closed(cheap), locale)
        open(shelf)
        const price = document.querySelector(".item .price")!
        const drawn = price.querySelector("[aria-hidden]")!
        expect(drawn.textContent).toBe(`${needs.wood}${needs.metal}`)
        expect(drawn.querySelectorAll("svg")).toHaveLength(2)
        expect(price.textContent).toBe(`$${cheap}${text}${drawn.textContent}`)
      },
    )

    it("then offers the next, but not to a press meant for the first", async () => {
      const money = cheap + dear
      const { show } = await mount(closed(money))
      open("Repairs")
      fireEvent.click(repair())
      expect(await show(closed(money))).toBe("repair:room-4")
      const paid = { [first]: 1 }
      await show(closed(money, paid, { reads: CONFIG.closeSteps }))
      expect(repair().getAttribute("aria-label")).toBe(
        `Repair Room 5, $${dear}`,
      )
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
      open("Repairs")
      expect(dialog().textContent).toContain("You need $40 more.")
      expect(repair().getAttribute("aria-disabled")).toBe("true")
    })

    it.each([
      [5, 3, 1, "You need $5, 3 wood and 1 metal more."],
      [5, 0, 1, "You need $5 and 1 metal more."],
      [0, 3, 0, "You need 3 wood more."],
    ])(
      "says which of money, wood and metal is missing: %i, %i, %i",
      async (money, wood, metal, text) => {
        await mount(lacking(cheap - money, wood, metal))
        open("Repairs")
        expect(dialog().textContent).toContain(text)
        expect(repair().getAttribute("aria-disabled")).toBe("true")
      },
    )

    it("says so in place of what comes of it, as its whole price stays", async () => {
      const { show } = await mount(lacking(cheap, 3, 1))
      open("Repairs")
      const [about, price] = [".about", ".price"].map(
        (part) => () => document.querySelector(`.item ${part}`)!.textContent,
      )
      const whole = price()
      expect(about()).toBe("You need 3 wood and 1 metal more.")
      expect(whole).toContain(`$${cheap}${needs.wood} wood`)
      await show(lacking(cheap - 5, 0, 0))
      expect(about()).toBe("You need $5 more.")
      expect(price()).toBe(whole)
    })

    it("says nothing of wood and metal for a room that takes none", () => {
      const [boarded] = GROWN.wings![WING].boardedUp
      const state = { ...game(1000), closedRooms: [boarded] }
      const shop = shopFor(GROWN, state, state.players[0], CONFIG)!
      controls.takeInput(askedOf(GROWN, state, "ann", CONFIG))
      render(<Shop {...{ shop, controls }} words={createWords("en")} />)
      open("Repairs")
      expect(dialog().textContent).toContain(
        "It opens tomorrow morning, filthy.",
      )
      expect(dialog().textContent).not.toMatch(/wood|metal/)
    })

    it("sells no repair once all are paid for, or none is closed", async () => {
      const { show } = await mount(game(1000))
      expect(screen.queryByRole("tab", { name: /^Repairs/ })).toBeNull()
      await show(closed(cheap + dear))
      open("Repairs")
      expect(repair()).not.toBeNull()
      await show(closed(1000, { [first]: 1, [second]: 1 }))
      expect(screen.queryByRole("tab", { name: /^Repairs/ })).toBeNull()
      expect(screen.queryByRole("button", { name: /^Repair/ })).toBeNull()
      expect(shelf("For the inn").ariaSelected).toBe("true")
    })

    it("is in Spanish too", async () => {
      await mount(closed(cheap), "es")
      open("Reparaciones")
      expect(dialog().textContent).toContain("Reparar la habitación 4")
      expect(dialog().textContent).toContain(
        "Abre mañana por la mañana, sucia.",
      )
      cleanup()
      await mount(lacking(cheap - 5, 3, 1), "es")
      open("Reparaciones")
      expect(dialog().textContent).toContain(
        "Te faltan $5, 3 de madera y 1 de metal.",
      )
    })
  })
})
