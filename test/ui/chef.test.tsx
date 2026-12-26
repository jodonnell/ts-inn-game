// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { createControls } from "@/src/session/controls"
import { CONFIG } from "@/src/sim/config"
import { CHEF, letGoIdOf } from "@/src/sim/hiring"
import { askedOf } from "@/src/sim/report"
import { innWorld } from "@/src/sim/rooms"
import type { GameState, Player } from "@/src/sim/state"
import { GameHud } from "@/src/ui/GameHud"
import { createPictures } from "@/src/ui/pictures"
import { createWords } from "@/src/ui/words"
import type { Locale } from "@/src/shared/ui/locale"
import { EVENING, OPEN } from "../sim/breakfastTime"
import { emptyInn } from "../sim/sallysDay"
import { HOUR } from "../sim/saturday"
import { pictureOf } from "./inn"

/* The chef, as he is hired, paid and heard: see sim/hiring.ts and sim/chef.ts. */

const { perDay } = CONFIG.chef

const evening = (
  hired: readonly number[],
  change: Partial<Player> = {},
): GameState => ({
  ...{ ...emptyInn(EVENING, 12 * HOUR), ...OPEN },
  players: [
    {
      ...{ id: "ann", place: innWorld.rooms["manager-room"].markers["by-bed"] },
      ...{ inBed: EVENING, page: "shop", reads: 0, ...change },
    },
  ],
  ...(hired.length > 0 && { chef: { hired } }),
})

const mount = async (state: GameState, locale: Locale = "en") => {
  const controls = createControls([])
  const pictures = createPictures()
  const playing = { world: innWorld, playerId: "ann", pictures, controls }
  render(<GameHud words={createWords(locale)} playing={playing} />)
  const show = async (state: GameState) =>
    act(async () => {
      pictures.show(pictureOf(state))
      return controls.takeInput(askedOf(innWorld, state, "ann")).choice
    })
  await show(state)
  return show
}

describe("the chef in the shop", () => {
  it.each<[Locale, string, string, string]>([
    ["en", "Makes breakfast", `$${perDay} a day`, "Let go"],
    ["es", "Prepara el desayuno", `$${perDay} al día`, "Despedir"],
  ])("is hired and let go in %s", async (locale, about, price, letGo) => {
    const show = await mount(evening([]), locale)
    const find = () => screen.queryByRole("button", { name: /Auguste/ })
    for (let i = 0; i < 30 && !find(); i += 1)
      fireEvent.click(document.querySelector(".turns.next")!)
    expect(find()!.textContent).toBe(price)
    expect(screen.getByRole("dialog").textContent).toContain(about)
    fireEvent.click(find()!)
    expect(await show(evening([]))).toBe(CHEF)
    await show(evening([EVENING + 1]))
    expect(find()!.textContent).toBe(letGo)
    fireEvent.click(find()!)
    expect(await show(evening([EVENING + 1]))).toBe(letGoIdOf(CHEF))
  })
})

it("has what he costs on a line of its own on the evening's bill", async () => {
  await mount(evening([EVENING], { page: "mortgage" }))
  const sums = [...document.querySelectorAll(".sum")].map(
    (each) => each.textContent,
  )
  expect(sums).toContain(`Staff: Auguste-$${perDay}`)
  expect(sums).toContain(`Staff: Sally-$${CONFIG.maid.wage}`)
})
