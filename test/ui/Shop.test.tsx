// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest"
import { act, fireEvent, render, screen } from "@testing-library/react"
import {
  createControls,
  type Action,
  type Controls,
} from "@/src/session/controls"
import { CONFIG } from "@/src/sim/config"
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
    down.push("answerUp")
    await show(game(price))
    expect(document.activeElement).toBe(shoes())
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
    down.push("answerUp")
    await show(game(2 * price))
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
})
