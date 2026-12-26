// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { createControls } from "@/src/session/controls"
import { CLEANER_LINES } from "@/src/sim/cleaners"
import { CONFIG } from "@/src/sim/config"
import { cleanersIn, letGoIdOf } from "@/src/sim/hiring"
import { askedOf } from "@/src/sim/report"
import { innWorld } from "@/src/sim/rooms"
import type { GameState, Player } from "@/src/sim/state"
import { GameHud } from "@/src/ui/GameHud"
import { hudOf } from "@/src/ui/hud"
import { createPictures } from "@/src/ui/pictures"
import { createWords } from "@/src/ui/words"
import type { Locale } from "@/src/shared/ui/locale"
import { DAY_OPENED, grownState, innWithWing } from "../sim/grownInn"
import { pictureOf } from "./inn"

/* Who cleans a wing, as they are hired, paid and heard: see sim/cleaners.ts. */

const [HER] = cleanersIn(CONFIG)
const { perDay } = CONFIG.cleaners[HER]

const evening = (
  hired: readonly number[],
  change: Partial<Player> = {},
): GameState => ({
  ...innWithWing(DAY_OPENED, DAY_OPENED),
  players: [
    {
      ...{ id: "ann", place: innWorld.rooms["manager-room"].markers["by-bed"] },
      ...{ inBed: DAY_OPENED, page: "shop", reads: 0, ...change },
    },
  ],
  ...(hired.length > 0 && { cleaners: { [HER]: { hired } } }),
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

describe("Ramona in the shop", () => {
  it.each<[Locale, string, string, string]>([
    ["en", "Cleans the new wing", `$${perDay} a day`, "Let go"],
    ["es", "Limpia el ala nueva", `$${perDay} al día`, "Despedir"],
  ])("is hired and let go in %s", async (locale, about, price, letGo) => {
    const show = await mount(evening([]), locale)
    const find = () => screen.queryByRole("button", { name: /Ramona/ })
    for (let i = 0; i < 30 && !find(); i += 1)
      fireEvent.click(document.querySelector(".turns.next")!)
    expect(find()!.textContent).toBe(price)
    expect(screen.getByRole("dialog").textContent).toContain(about)
    fireEvent.click(find()!)
    expect(await show(evening([]))).toBe(HER)
    await show(evening([DAY_OPENED + 1]))
    expect(find()!.textContent).toBe(letGo)
    fireEvent.click(find()!)
    expect(await show(evening([DAY_OPENED + 1]))).toBe(letGoIdOf(HER))
  })
})

it("has what she costs on a line of its own on the evening's bill", async () => {
  await mount(evening([DAY_OPENED], { page: "mortgage" }))
  const sums = [...document.querySelectorAll(".sum")].map(
    (each) => each.textContent,
  )
  expect(sums).toContain(`Staff: Ramona-$${perDay}`)
  expect(sums).toContain(`Staff: Sally-$${CONFIG.maid.wage}`)
})

it("has what she says over her head, for who sees her", () => {
  const says = { line: CLEANER_LINES[HER].comes, since: 1 }
  const place = innWorld.desk
  const state: GameState = {
    ...{ ...grownState, step: 2, guests: [] },
    players: [{ id: "ann", place }],
    cleaners: { [HER]: { hired: [DAY_OPENED], here: { place, says } } },
  }
  const { saying } = hudOf(innWorld, pictureOf(state).frame, "ann", CONFIG)!
  expect(saying).toMatchObject([{ by: { kind: "cleaner", id: HER }, ...says }])
})
