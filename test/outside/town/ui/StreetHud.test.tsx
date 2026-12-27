// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, expect, it, vi } from "vitest"
import type { StreetPicture } from "@/src/outside/town/render/yardView"
import type { Mark } from "@/src/outside/town/session/places"
import { arenaOf } from "@/src/outside/town/sim/arenaOf"
import { TOWN } from "@/src/outside/town/sim/theMap"
import type { Night, StreetState } from "@/src/outside/town/sim/state"
import { beginStreet } from "@/src/outside/town/sim/stepStreet"
import { createPictures } from "@/src/shared/ui/pictures"
import { StreetYardHud } from "@/src/outside/town/ui/StreetYardHud"
import { TOWN_WORDS } from "@/src/outside/town/ui/townWords"
import { createToyControls } from "../../combat/session/toyControls"
import { TOY_WORDS } from "../../../shared/ui/toyWords"

type StreetFrom = Parameters<typeof beginStreet>[1]

const text = TOWN_WORDS.en
const spot = TOWN.spots[0].id
const choose = vi.fn()
let mark: Mark | null = null
const pocket = {
  ...{ mark: () => mark, watch: () => () => {}, choose },
  pointAt: () => {},
  places: () => null,
}
beforeEach(() => {
  vi.clearAllMocks()
  mark = null
})

/** Out in the street of the town, with this of what the inn may have. */
const out = (
  more: Partial<Night> = {},
  owns: StreetFrom["owns"] = [],
): StreetState => {
  const { yard, night } = beginStreet(TOWN, {
    ...{ seed: 5, step: 0, places: 8, isBakerHome: false, owns },
    players: [{ id: "ann", meals: [] }],
  })
  return {
    ...{ step: 0, playFrom: 0, players: [{ id: "ann" }], yard },
    town: { nights: 0, night: { ...night, ...more } },
  }
}
const pictureOf = (state: StreetState, minute = 1300): StreetPicture => ({
  arena: arenaOf("street"),
  ...{ yard: state.yard!, town: state.town, minute, now: state.step + 500 },
  ...{ pixelsPerTile: 50, size: { width: 800, height: 600 } },
  toScreen: ({ x, z }) => ({ x: x * 50, y: z * 50 }),
  placeOf: () => ({ x: 1, y: 0, z: 1 }),
})
const mount = (
  state: StreetState,
  pictures = createPictures<StreetPicture>(),
) => {
  if (!pictures.latest()) pictures.show(pictureOf(state))
  render(
    <StreetYardHud
      {...{ locale: "en", words: TOY_WORDS }}
      playing={{
        ...{ playerId: "ann", pictures, controls: createToyControls(), pocket },
      }}
    />,
  )
  return (next: StreetState) => act(() => pictures.show(pictureOf(next)))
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
  const state = out({}, ["magazine"])
  mount(state)
  const rounds = document.querySelectorAll(".yard-rounds i").length
  expect(rounds).toBe(state.yard!.fighters.ann.gear!.rounds)
})
