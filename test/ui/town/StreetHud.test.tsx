// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, expect, it, vi } from "vitest"
import type { StreetPicture } from "@/src/render/yard/yardView"
import { createControls } from "@/src/session/controls"
import type { Mark } from "@/src/session/yard/pocket"
import { arenaOf } from "@/src/sim/town/arenaOf"
import { TOWN } from "@/src/sim/town/theMap"
import type { Night } from "@/src/sim/town/state"
import { goOut } from "@/src/game/sim/leaving"
import type { WholeState } from "@/src/game/sim/state"
import { createPictures } from "@/src/shared/ui/pictures"
import { createWords } from "@/src/ui/words"
import { StreetYardHud } from "@/src/ui/town/StreetYardHud"
import { TOWN_WORDS } from "@/src/ui/town/townWords"
import { begun, withTown } from "../../sim/town/days"

const text = TOWN_WORDS.en
const spot = TOWN.spots[0].id
const choose = vi.fn()
let mark: Mark | null = null
const pocket = {
  ...{ mark: () => mark, watch: () => () => {}, choose },
  pointAt: () => {},
}
beforeEach(() => {
  vi.clearAllMocks()
  mark = null
})

const out = (
  more: Partial<Night> = {},
  town: WholeState["town"] = undefined,
) => {
  const first = begun()
  const state = goOut(first, town ?? first.town!)
  return withTown(state, { night: { ...state.town!.night!, ...more } })
}
const pictureOf = (state: WholeState, minute = 1300): StreetPicture => ({
  arena: arenaOf("street"),
  ...{ yard: state.yard!, town: state.town, minute, now: state.step + 500 },
  ...{ pixelsPerTile: 50, size: { width: 800, height: 600 } },
  toScreen: ({ x, z }) => ({ x: x * 50, y: z * 50 }),
  placeOf: () => ({ x: 1, y: 0, z: 1 }),
})
const mount = (
  state: WholeState,
  pictures = createPictures<StreetPicture>(),
) => {
  if (!pictures.latest()) pictures.show(pictureOf(state))
  render(
    <StreetYardHud
      {...{ locale: "en", words: createWords("en") }}
      playing={{
        ...{ playerId: "ann", pictures, controls: createControls([]), pocket },
      }}
    />,
  )
  return (next: WholeState) => act(() => pictures.show(pictureOf(next)))
}
const searching: Partial<Night> = {
  searches: { ann: { spot, since: 0 } },
  lies: { [spot]: ["silver", "tins", "wood"] },
  uncovered: { [spot]: { shown: 2, took: 3 } },
  packs: { ann: ["medicine"] },
}
const thing = (name: string) =>
  screen.queryByRole("button", { name: new RegExp(name) })

it("shows what is uncovered, and takes it or puts it back by a click", () => {
  mount(out(searching))
  expect(screen.getByRole("dialog")).toBeDefined()
  expect(thing(text.loot.wood)).toBeNull()
  fireEvent.click(thing(text.loot.tins)!)
  expect(choose).toHaveBeenLastCalledWith("take 1")
  fireEvent.click(thing(text.loot.medicine)!)
  expect(choose).toHaveBeenLastCalledWith("drop 0")
})

it("says what the thing under the mark is good for", () => {
  mark = { side: "there", i: 0 }
  mount(out(searching))
  expect(screen.getByText(text.uses.silver)).toBeDefined()
})

it("closes with the search", () => {
  const show = mount(out(searching))
  show(out({ ...searching, searches: {} }))
  expect(screen.queryByRole("dialog")).toBeNull()
})

it("points to a bag that is out of the window", () => {
  const bag = { x: 3200 * 40, y: 3200 * 12, owner: "ann" }
  const show = mount(out({ bags: [{ ...bag, what: ["wood"], foes: [] }] }))
  const edge = () => document.querySelector<HTMLElement>(".town-edge.bag")
  expect(edge()!.hidden).toBe(false)
  expect(edge()!.textContent).toBe(text.yourSuitcase)
  show(
    out({ bags: [{ ...bag, x: 3200 * 6, y: 3200 * 5, what: [], foes: [] }] }),
  )
  expect(edge()!.hidden).toBe(true)
})

it("keeps the mark for home clear of what is written, wherever that is", () => {
  const written = { left: 0, top: 0, right: 300, bottom: 200 }
  const measured = vi
    .spyOn(Element.prototype, "getBoundingClientRect")
    .mockImplementation(function (this: Element) {
      const isIt = this.classList.contains("yard-own")
      return isIt ? (written as DOMRect) : new DOMRect()
    })
  const pictures = createPictures<StreetPicture>()
  // Home is far off, up and to the left.
  const toScreen = () => ({ x: -4000, y: -3000 })
  pictures.show({ ...pictureOf(out()), toScreen })
  mount(out(), pictures)
  const home = document.querySelector<HTMLElement>(".town-edge.home")!
  const [x, y] = home.style.transform.match(/-?[\d.]+/g)!.map(Number)
  measured.mockRestore()
  expect(home.hidden).toBe(false)
  expect(x > written.right || y > written.bottom).toBe(true)
})

it("shows as many rounds as fit into the pistol of who has a larger magazine", () => {
  const { town } = begun()
  mount(out({}, { ...town!, owns: ["magazine"] }))
  const rounds = document.querySelectorAll(".yard-rounds i").length
  const [own] = Object.values(
    out({}, { ...town!, owns: ["magazine"] }).yard!.fighters,
  )
  expect(rounds).toBe(own.gear!.rounds)
})
