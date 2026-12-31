// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { StreetPicture } from "@/src/outside/town/render/yardView"
import { TILE } from "@/src/outside/town/sim/place"
import { packOf, placeOf } from "@/src/outside/town/sim/packing"
import { OWN_PACK } from "@/src/outside/town/sim/searching"
import {
  laidOut,
  type Mark,
  type Places,
} from "@/src/outside/town/session/places"
import { arenaOf } from "@/src/outside/town/sim/arenaOf"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { TOWN } from "@/src/outside/town/sim/theMap"
import type { Night, StreetState } from "@/src/outside/town/sim/state"
import { beginStreet } from "@/src/outside/town/sim/stepStreet"
import { createPictures } from "@/src/shared/ui/pictures"
import {
  StreetYardHud,
  type StreetPlaying,
} from "@/src/outside/town/ui/StreetYardHud"
import { YARD_WORDS } from "@/src/outside/combat/ui/yard/yardWords"
import { TOWN_WORDS } from "@/src/outside/town/ui/townWords"
import { createToyControls } from "../../combat/session/toyControls"
import { TOY_WORDS } from "../../../shared/ui/toyWords"

type StreetFrom = Parameters<typeof beginStreet>[1]

const text = TOWN_WORDS.en
const spot = TOWN.spots[0].id
const choose = vi.fn()
let mark: Mark | null = null
const places: Places = {
  there: laidOut(["silver", "tins", "covered"]),
  pack: packOf(["medicine"]).map(placeOf),
}
/** What R does while the mouse holds something. */
let turn: (() => void) | null = null
const pocket = {
  ...{ mark: () => mark, watch: () => () => {}, choose },
  pointAt: () => {},
  places: () => places,
  hold(onTurn: () => void) {
    turn = onTurn
    return () => void (turn = null)
  },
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
    ...{ seed: 5, step: 0, places: 8, owns },
    players: [{ id: "ann", meals: [] }],
  })
  return {
    ...{ step: 0, players: [{ id: "ann" }], yard },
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
const trip: StreetPlaying["trip"] = {
  uses: { ...text.uses, silver: "shiny, and that is all" },
  toCome: (many) => `${many} to come`,
  tips: {
    walk: [{ keys: "WASD", does: "to walk" }],
    shoot: [{ keys: "Left button", does: "to shoot" }],
  },
}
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
        trip,
      }}
    />,
  )
  return (next: StreetState) => act(() => pictures.show(pictureOf(next)))
}
const searching: Partial<Night> = {
  searches: { ann: { spot, since: 0 } },
  lies: { [spot]: ["silver", "tins", "wood"] },
  uncovered: { [spot]: { shown: 2, took: 3 } },
  packs: { ann: packOf(["medicine"]) },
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

it("says of metal in the backpack that it draws those who hunt, and of nothing else", () => {
  const packs = { ann: packOf(["metal", "wood"]) }
  mark = { side: "pack", i: 0 }
  mount(out({ ...searching, packs }))
  expect(screen.getByText(new RegExp(text.draws))).toBeDefined()
  cleanup()
  mark = { side: "pack", i: 1 }
  mount(out({ ...searching, packs }))
  expect(screen.queryByText(new RegExp(text.draws))).toBeNull()
})

it("shows each as large as the places it takes, in the cells where it lies", () => {
  mount(out(searching))
  const silver = thing(text.loot.silver)!.style
  const tins = thing(text.loot.tins)!.style
  expect([silver.gridColumn, tins.gridColumn]).toEqual([
    "1 / span 2",
    "3 / span 1",
  ])
})

it("tells the bar of a bandage from that of loading", () => {
  const state = out()
  const doing = (more: object) => ({
    ...state,
    yard: {
      ...state.yard!,
      fighters: { ann: { ...state.yard!.fighters.ann, ...more } },
    },
  })
  const bars = () =>
    [...document.querySelectorAll<HTMLElement>(".yard-bar.loads")]
      .filter(({ hidden }) => !hidden)
      .map(({ classList }) => classList.contains("binds"))
  const show = mount(doing({ binds: 490 }))
  expect(bars()).toEqual([true])
  show(doing({ loads: 490 }))
  expect(bars()).toEqual([false])
  show(state)
  expect(bars()).toEqual([])
})

describe("on a trip", () => {
  it("has no price on anything, nor on all that one carries", () => {
    mount(out(searching))
    expect(thing(text.loot.silver)).not.toBeNull()
    expect(document.body.innerHTML).not.toContain("$")
  })

  it("says how many are still to come, for as long as there are any", () => {
    const shows = (shown: number) =>
      out({ ...searching, uncovered: { [spot]: { shown, took: 0 } } })
    const told = () => screen.queryByText(/to come/)?.textContent
    const show = mount(shows(1))
    expect(told()).toBe("2 to come")
    show(shows(2))
    expect(told()).toBe("1 to come")
    show(shows(3))
    expect(told()).toBeUndefined()
  })

  it("tells only of the keys that are of use now", () => {
    const begun = () => {
      const pictures = createPictures<StreetPicture>()
      pictures.show({ ...pictureOf(out()), now: 0 })
      return pictures
    }
    mount(out(), begun())
    expect(screen.getByText(/to walk/)).toBeDefined()
    expect(screen.queryByText(/to shoot/)).toBeNull()
  })

  it("says what a thing is good for there", () => {
    mark = { side: "there", i: 0 }
    mount(out(searching))
    expect(screen.getByText(trip.uses.silver)).toBeDefined()
  })
})

describe("dragging", () => {
  const CELL = 50
  /** The two grids stand beside each other, so far from the left. */
  const LEFT = { there: 0, pack: 400 }
  /** The middle of a cell on that side. */
  const cell = (side: keyof typeof LEFT, x: number, y: number) => ({
    clientX: LEFT[side] + (x + 0.5) * CELL,
    clientY: (y + 0.5) * CELL,
  })
  beforeEach(() => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
      function (this: Element) {
        const side = this.getAttribute("data-side") as keyof typeof LEFT | null
        if (!side) return new DOMRect()
        const width = (side === "pack" ? 4 : 5) * CELL
        return new DOMRect(LEFT[side], 0, width, 2 * CELL)
      },
    )
  })
  afterEach(() => vi.restoreAllMocks())

  type Spot = ReturnType<typeof cell>
  const drag = (name: string, from: Spot, to: Spot, onTheWay?: () => void) => {
    const what = thing(name)!
    fireEvent.pointerDown(what, { button: 0, ...from })
    fireEvent.pointerMove(window, to)
    act(() => onTheWay?.())
    fireEvent.pointerUp(window, to)
    // Browsers may tell of a click after that.
    fireEvent.click(what)
  }
  const { silver, tins, medicine } = text.loot
  const said = () => choose.mock.calls.flat()

  it("puts a thing into the cell that it is let go over", () => {
    mount(out(searching))
    drag(tins, cell("there", 2, 0), cell("pack", 3, 1))
    // Held by its left half
    drag(silver, cell("there", 0, 0), cell("pack", 1, 1))
    // Over the edge it goes as far as it can.
    drag(silver, cell("there", 0, 0), cell("pack", 3, 0))
    drag(medicine, cell("pack", 0, 0), cell("pack", 2, 0))
    expect(said()).toEqual([
      ...["take 1 3 1", "take 0 1 1", "take 0 2 0", "move 0 2 0"],
    ])
  })

  it("has R turn it on the way", () => {
    mount(out(searching))
    drag(silver, cell("there", 0, 0), cell("pack", 3, 1), () => turn!())
    expect(said()).toEqual(["take 0 3 0 turned"])
    expect(turn).toBeNull()
  })

  it("shows whether it fits there, and does nothing if it doesn't", () => {
    mount(out(searching))
    const shown = () =>
      document.querySelector<HTMLElement>(".town-target")?.dataset.fits
    let fits: string | undefined
    drag(tins, cell("there", 2, 0), cell("pack", 0, 0), () => (fits = shown()))
    expect(fits).toBe("false")
    drag(tins, cell("there", 2, 0), { clientX: 900, clientY: 900 })
    drag(tins, cell("there", 2, 0), cell("there", 4, 1))
    expect(said()).toEqual([])
    expect(shown()).toBeUndefined()
  })

  it("puts back what is let go on the other side", () => {
    mount(out(searching))
    drag(medicine, cell("pack", 0, 0), cell("there", 4, 1))
    expect(said()).toEqual(["drop 0"])
  })
})

it("shows one's own backpack alone", () => {
  mount(out({ ...searching, searches: { ann: { spot: OWN_PACK, since: 0 } } }))
  expect(thing(text.loot.medicine)).not.toBeNull()
  expect(screen.queryByText(text.found)).toBeNull()
  expect(document.querySelectorAll("[data-side]")).toHaveLength(1)
})

it("tells how full the backpack is beside the hearts", () => {
  mount(out({ packs: { ann: packOf(["medicine", "wood"]) } }))
  const own = document.querySelector(".yard-own")!
  const name = `${text.pack} ${text.places_(3, 8)}`
  expect(own.contains(screen.getByRole("img", { name }))).toBe(true)
})

it("shows how loud one is with that, beside the hearts and beside the backpack", () => {
  const full = { ann: packOf(["wood", "wood", "wood", "wood"]) }
  const signs = (level: string) =>
    screen.queryAllByRole("img", { name: `${text.loud.name}: ${level}` })
  const show = mount(out({ packs: { ann: [] } }))
  expect(signs(text.loud.levels[0])).toHaveLength(1)
  show(out({ ...searching, packs: full }))
  const loud = signs(text.loud.levels.at(-1)!)
  expect(loud).toHaveLength(2)
  const [own, search] = [".yard-own", ".town-search"].map((each) =>
    document.querySelector(each)!,
  )
  expect(own.contains(loud[0])).toBe(true)
  expect(search.contains(loud[1])).toBe(true)
  for (const sign of loud)
    expect(sign.querySelectorAll("[data-is-on=false]")).toHaveLength(0)
})

it("names the key or the gamepad's button that does what one stands at", () => {
  const state = out()
  const { ann, ...others } = state.yard!.fighters
  const { x, y, width, height } = TOWN.spots.find(
    ({ always }) => always === "water",
  )!
  const beside = { ...ann, x: x + width / 2, y: y + height + TILE / 2 }
  const fighters = { ...others, ann: beside }
  mount({ ...state, yard: { ...state.yard!, fighters } })
  const prompt = document.querySelector(".town-prompt")!
  expect(prompt.textContent).toContain(text.does.search)
  expect(prompt.querySelector(".by-keys")!.textContent).toBe("E")
  expect(prompt.querySelector(".by-pad")!.textContent).toBe("A")
})

it("closes with the search", () => {
  const show = mount(out(searching))
  show(out({ ...searching, searches: {} }))
  expect(screen.queryByRole("dialog")).toBeNull()
})

it("shows as many rounds as fit into the pistol of who has a larger magazine", () => {
  const state = out({}, ["magazine"])
  mount(state)
  const rounds = document.querySelectorAll(".yard-rounds i").length
  expect(rounds).toBe(state.yard!.fighters.ann.gear!.rounds)
})

describe("the minute outdoors", () => {
  const { most, warns } = NIGHT.clock
  const clock = () => screen.getByRole("timer")

  it("is counted down in minutes and seconds", () => {
    const show = mount(out())
    expect(clock().textContent).toBe("1:00")
    expect(clock().dataset.state).toBe("runs")
    show(out({ spent: { ann: most - 9 * 20 } }))
    expect(clock().textContent).toBe("0:09")
    expect(clock().dataset.state).toBe("short")
    show(out({ spent: { ann: most - warns - 1 } }))
    expect(clock().dataset.state).toBe("runs")
  })

  it("is seen to stand still indoors", () => {
    const state = out()
    const [{ area }] = TOWN.buildings
    const { ann } = state.yard!.fighters
    const x = area.x + area.width / 2
    const inside = { ...ann, x, y: area.y + area.height / 2 }
    mount({ ...state, yard: { ...state.yard!, fighters: { ann: inside } } })
    expect(clock().dataset.state).toBe("still")
  })

  it("tells who has none left that nobody can help them", () => {
    const state = out({ spent: { ann: most } })
    const { ann } = state.yard!.fighters
    const down = { since: 0, helped: 0, isForGood: true } as const
    const fighters = { ann: { ...ann, hearts: 0, down }, bob: ann }
    mount({ ...state, yard: { ...state.yard!, fighters } })
    expect(screen.getByText(text.outOfTime)).toBeDefined()
    expect(screen.queryByText(YARD_WORDS.en.wait)).toBeNull()
  })
})

it("says that the backpack is opened to make room", () => {
  expect(text.does.canIsTooBig).toContain("Tab")
})
