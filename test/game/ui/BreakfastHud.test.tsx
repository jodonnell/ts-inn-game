// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import type { Picture } from "@/src/render/gameView"
import { HELP_THEMSELVES } from "@/src/game/sim/breakfast"
import { forBreakfast, headsOf, portionsOf } from "@/src/game/sim/portions"
import type { WholeState } from "@/src/game/sim/state"
import { TownHud } from "@/src/game/ui/TownHud"
import { HOME_WORDS } from "@/src/game/ui/homeWords"
import { innWorld } from "@/src/sim/rooms"
import { createPictures } from "@/src/ui/pictures"
import {
  after,
  atTime,
  begun,
  beside,
  pressing,
  withAt,
  withTown,
} from "../sim/days"

/* What one is told of the breakfast. */

const text = HOME_WORDS.en.breakfast
afterEach(cleanup)

const mount = (state: WholeState) => {
  const pictures = createPictures()
  const pictureOf = (of: WholeState) =>
    ({
      frame: { previous: of, current: of, alpha: 0 },
      view: {
        ...{ width: 1000, height: 800, pixelsPerTile: 50 },
        centre: { x: 0, y: 0 },
      },
    }) as unknown as Picture
  pictures.show(pictureOf(state))
  render(
    <TownHud
      {...{ locale: "en", world: innWorld, playerId: "ann", pictures }}
    />,
  )
  return (next: WholeState) => act(() => pictures.show(pictureOf(next)))
}
const morning = (minute = 7 * 60, food = 2) => {
  const { stock } = begun().town!
  const evening = withTown(begun(), { stock: { ...stock, food, water: 5 } })
  return after(atTime(evening, 24 * 60 + minute), 1)
}
const { thin, proper } = forBreakfast(headsOf(morning()).length, true)
const press = (state: WholeState) => after(state, 1, { ann: pressing })

describe("the breakfast on the screen", () => {
  it("is on the slip until it is set out, and says what E does", () => {
    const show = mount(withAt(morning(), beside("larder")))
    expect(screen.getByText(text.isDue)).toBeDefined()
    expect(screen.getByText(text.does.fetch)).toBeDefined()
    let state = press(withAt(morning(), beside("larder")))
    show(state)
    expect(screen.getByText(text.carries.box)).toBeDefined()
    state = withAt(state, beside("table"))
    show(state)
    expect(screen.getByText(text.does.setOut(thin, false))).toBeDefined()
    state = press(state)
    show(state)
    expect(screen.queryByText(text.isDue)).toBeNull()
    expect(screen.getByText(text.carries.rest)).toBeDefined()
    expect(screen.getByText(text.does.addRest(proper - thin))).toBeDefined()
    state = press(state)
    show(state)
    expect(screen.queryByText(text.carries.rest)).toBeNull()
  })

  it("says so if what is in the open box is all that there is", () => {
    const state = withTown(morning(7 * 60, 0), { opened: 1 })
    const show = mount(withAt(state, beside("larder")))
    expect(screen.getByText(text.does.fetchLast)).toBeDefined()
    show(withAt(press(withAt(state, beside("larder"))), beside("table")))
    expect(screen.getByText(text.does.setOut(1, false))).toBeDefined()
  })

  it("isn't due with nothing to set out", () => {
    mount(morning(7 * 60, 0))
    expect(screen.queryByText(text.isDue)).toBeNull()
  })

  it("says how much is left for how many, and that dishes stand there", () => {
    const state = withTown(morning(), { opened: 1, dishes: true })
    mount(state)
    const left = {
      food: portionsOf(state.town!),
      water: portionsOf(state.town!, "water"),
      heads: headsOf(state).length,
    }
    expect(screen.getByText(text.left(left))).toBeDefined()
    expect(screen.getByText(text.isToClear)).toBeDefined()
  })

  it("has somebody grumble who had to help themselves", () => {
    const state = after(morning(HELP_THEMSELVES - 1), 60)
    const said = () => document.querySelector(".town-wants")?.textContent
    // Only by who is in the same room
    const { place } = state.guests.find(({ plan }) => plan === "sit")!
    const show = mount(withAt(state, place))
    expect(text.says.alone).toContain(said())
    show(withAt(state, beside("larder")))
    expect(said()).toBeUndefined()
  })
})

it("has as much to say in both languages", () => {
  const shapeOf = (words: unknown): unknown =>
    typeof words === "object" && words !== null
      ? Object.entries(words).map(([key, each]) => [key, shapeOf(each)])
      : typeof words
  expect(shapeOf(HOME_WORDS.es)).toEqual(shapeOf(HOME_WORDS.en))
})
