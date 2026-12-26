// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { createControls, type Controls } from "@/src/session/controls"
import type { Action } from "@/src/shared/session/devices"
import { CONFIG } from "@/src/sim/config"
import { MENU } from "@/src/sim/menu"
import { askedOf } from "@/src/sim/report"
import { innWorld } from "@/src/sim/rooms"
import { menuWareOf } from "@/src/sim/shop"
import type { GameState, Kitchen, MenuId } from "@/src/sim/state"
import { GameHud } from "@/src/ui/GameHud"
import { MENU_PICTURES } from "@/src/ui/menuPictures"
import { createPictures } from "@/src/ui/pictures"
import { createWords } from "@/src/ui/words"
import type { Locale } from "@/src/shared/ui/locale"
import { gameWith, IN_HALLWAY, pictureOf } from "./inn"

/* The tree of the kitchen's menu, on a page of the shop: see src/ui/MenuTree.tsx. */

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

const [first] = MENU.filter((id) => CONFIG.menu[id].after === null)
const { price } = CONFIG.menu[first]
/** Ann is in the shop of an inn with a kitchen, with so much money. */
const game = (money: number, menu: Kitchen["menu"] = {}): GameState => ({
  ...gameWith({
    ann: { place: IN_HALLWAY, inBed: 0, page: "shop", reads: 0 },
  }),
  ...{ innOwns: ["kitchen"], kitchen: { opensOn: 0, menu } },
  payments: [
    {
      ...{ guest: "pat", room: "room-1", stars: 4 },
      ...{ amount: money, fullPrice: money },
      ...{ reasons: [], paidAt: 0 },
    },
  ],
})
/** Opens the page with the tree. */
const mount = async (state: GameState, locale: Locale = "en") => {
  const pictures = createPictures()
  const playing = { world: innWorld, playerId: "ann", pictures, controls }
  const menu = { role: "host", onLeave: null, onOpen: vi.fn() } as const
  const words = createWords(locale)
  render(<GameHud words={words} playing={{ ...playing, menu }} />)
  const show = async (state: GameState) =>
    act(async () => {
      pictures.show(pictureOf(state))
      return controls.takeInput(askedOf(innWorld, state, "ann")).choice
    })
  await show(state)
  const name = new RegExp(`^${words.shelf("menu")}`)
  fireEvent.click(screen.getByRole("tab", { name }))
  return { show, words }
}
const nodes = () => [
  ...document.querySelectorAll<HTMLElement>(".menu-tree button"),
]
const about = () => document.querySelector(".paper .item")!
const buyButton = () => about().querySelector("button")!

describe("the tree of the menu", () => {
  it("has all of it, each owned, to be had now, or for later", async () => {
    const { words } = await mount(game(10_000, { [first]: 0 }))
    const is = nodes().map((node) => node.dataset.is)
    expect(is).toEqual(
      MENU.map((id) => {
        const { after } = CONFIG.menu[id]
        if (id === first) return "owned"
        return after === null || after === first ? "open" : "later"
      }),
    )
    nodes().forEach((node, i) => {
      expect(node.textContent).toContain(words.kitchenMenu(MENU[i]).short)
      const cost = words.money(CONFIG.menu[MENU[i]].price)
      expect(node.textContent!.includes(cost)).toBe(is[i] !== "owned")
      expect(node.querySelector("svg")).not.toBeNull()
    })
  })

  it("tells of the first that they can buy, and sells it with a click", async () => {
    const { show, words } = await mount(game(price))
    expect(about().textContent).toContain(words.kitchenMenu(first).name)
    expect(about().textContent).toContain(words.kitchenMenu(first).about)
    fireEvent.click(buyButton())
    expect(await show(game(price))).toBe(menuWareOf(first))
  })

  it("sells with the arrows and E too", async () => {
    const { show } = await mount(game(price))
    down.push("answerUp")
    await show(game(price))
    expect(document.activeElement).toBe(buyButton())
    down.push("interact")
    expect(await show(game(price))).toBe(menuWareOf(first))
  })

  it("tells of any of it that is clicked, and only buys with the price", async () => {
    const start = game(10_000)
    const { show, words } = await mount(start)
    for (const [i, id] of MENU.entries()) {
      fireEvent.click(nodes()[i])
      expect(await show(start), id).toBeNull()
      const { name, about: told } = words.kitchenMenu(id)
      expect(about().textContent).toContain(name)
      expect(about().textContent).toContain(told)
      const { after } = CONFIG.menu[id]
      const can = after === null
      expect(buyButton().getAttribute("aria-disabled")).toBe(String(!can))
      if (after !== null)
        expect(about().textContent).toContain(words.kitchenMenu(after).name)
    }
  })

  it.each<Locale>(["en", "es"])(
    "has a picture and words for each: %s",
    (locale) => {
      const words = createWords(locale)
      const told = MENU.map((id: MenuId) => words.kitchenMenu(id))
      expect(new Set(told.map(({ name }) => name)).size).toBe(MENU.length)
      expect(new Set(told.map(({ about }) => about)).size).toBe(MENU.length)
      // So that the letters stay large enough in a small window: see e2e/report.spec.ts
      for (const { about, short } of told) {
        expect(about.length, about).toBeLessThanOrEqual(41)
        expect(short.length, short).toBeLessThanOrEqual(10)
      }
      expect(new Set(MENU.map((id) => MENU_PICTURES[id])).size).toBe(
        MENU.length,
      )
    },
  )
})
