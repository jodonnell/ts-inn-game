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
import type { Call } from "@/src/outside/town/ui/townHud"
import { TOWN_WORDS, townWordsOf } from "@/src/outside/town/ui/townWords"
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
  throwing: () => 0,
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
    ...{ seed: 5, step: 0, places: 8, captive: "baker", owns },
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
const mount = (
  state: StreetState,
  pictures = createPictures<StreetPicture>(),
  calledFor?: () => Call | null,
  trip?: StreetPlaying["trip"],
) => {
  if (!pictures.latest()) pictures.show(pictureOf(state))
  render(
    <StreetYardHud
      {...{ locale: "en", words: TOY_WORDS }}
      playing={{
        ...{ playerId: "ann", pictures, controls: createToyControls(), pocket },
        ...{ calledFor, trip },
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

it("says what the thing under the mark is good for", () => {
  mark = { side: "there", i: 0 }
  mount(out(searching))
  expect(screen.getByText(text.uses.silver)).toBeDefined()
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

describe("on a trip that isn't for the inn", () => {
  const trip: NonNullable<StreetPlaying["trip"]> = {
    uses: { ...text.uses, silver: "shiny, and that is all" },
    toCome: (many) => `${many} to come`,
    tips: {
      walk: [{ keys: "WASD", does: "to walk" }],
      shoot: [{ keys: "Left button", does: "to shoot" }],
    },
  }
  const outOn = (state: StreetState) => mount(state, undefined, undefined, trip)

  it("has no price on anything, nor on all that one carries", () => {
    mount(out(searching))
    expect(document.body.textContent).toContain("$")
    cleanup()
    outOn(out(searching))
    expect(thing(text.loot.silver)).not.toBeNull()
    expect(document.body.innerHTML).not.toContain("$")
  })

  it("says how many are still to come, for as long as there are any", () => {
    const [first] = searching.lies![spot]
    const shows = (shown: number) =>
      out({ ...searching, uncovered: { [spot]: { shown, took: 0 } } })
    const told = () => screen.queryByText(/to come/)?.textContent
    const show = outOn(shows(1))
    expect(told()).toBe("2 to come")
    show(shows(2))
    expect(told()).toBe("1 to come")
    show(shows(3))
    expect(told()).toBeUndefined()
    cleanup()
    mount(shows(1))
    expect(thing(text.loot[first!])).not.toBeNull()
    expect(told()).toBeUndefined()
  })

  it("tells only of the keys that are of use now, and not of all", () => {
    const keys = () => document.querySelector(".yard-keys")
    const begun = () => {
      const pictures = createPictures<StreetPicture>()
      pictures.show({ ...pictureOf(out()), now: 0 })
      return pictures
    }
    mount(out(), begun())
    expect(keys()).not.toBeNull()
    expect(screen.queryByText(text.goHome)).not.toBeNull()
    cleanup()
    mount(out(), begun(), undefined, trip)
    expect(keys()).toBeNull()
    expect(screen.queryByText(text.goHome)).toBeNull()
    expect(screen.getByText(/to walk/)).toBeDefined()
    expect(screen.queryByText(/to shoot/)).toBeNull()
  })

  it("has one clock, and not the time of day as well", () => {
    const times = () => [...document.querySelectorAll("time")]
    mount(out())
    expect(times()).toHaveLength(1)
    cleanup()
    outOn(out())
    expect(times()).toEqual([])
    expect(screen.getByRole("timer")).toBeDefined()
  })

  it("says what a thing is good for there", () => {
    mark = { side: "there", i: 0 }
    outOn(out(searching))
    expect(screen.getByText(trip.uses.silver)).toBeDefined()
    expect(screen.queryByText(text.uses.silver)).toBeNull()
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

it("says in words what can be left where one stands, and that it has been", () => {
  const { spots } = TOWN
  const { id, x, y, width, height } = spots.find(({ always }) => always)!
  const errand = { what: "jamPan", spot: id } as const
  const there = (more: Partial<Night>) => {
    const state = out({ errands: [errand], ...more })
    const { yard } = state
    const ann = {
      ...yard!.fighters.ann,
      ...{ x: x + width / 2, y: y + height + TILE / 2 },
    }
    return { ...state, yard: { ...yard!, fighters: { ann } } }
  }
  const { leave, after } = text.errands.jamPan
  const show = mount(there({ packs: { ann: packOf(["jamPan"]) } }))
  expect(screen.getByText(leave)).toBeDefined()
  show(there({ errands: [{ ...errand, leftAt: 500 }] }))
  expect(screen.queryByText(leave)).toBeNull()
  expect(screen.getByText(after)).toBeDefined()
  // In the town that there was before it isn't the same place.
  const old = there({ packs: { ann: packOf(["jamPan"]) } })
  show({ ...old, town: { ...old.town!, map: "old" } })
  const { errands } = townWordsOf("en", "old")
  expect(errands.jamPan.leave).not.toBe(leave)
  expect(screen.getByText(errands.jamPan.leave)).toBeDefined()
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

it("has no mark for home where one has to find it", () => {
  const pictures = createPictures<StreetPicture>()
  pictures.show(pictureOf(out()))
  const playing = { playerId: "ann", pictures, controls: createToyControls() }
  render(
    <StreetYardHud
      {...{ locale: "en", words: TOY_WORDS }}
      playing={{ ...playing, pocket, isHomeUnmarked: true }}
    />,
  )
  expect(document.querySelector(".town-edge.home")).toBeNull()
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

it("tells which keys take what in hand, and what opens the backpack", () => {
  for (const { keys, does } of Object.values(TOWN_WORDS)) {
    const named = keys.map(([key]) => key)
    expect(named).toContain("1 2 3")
    expect(named).toContain("Tab")
    // Those that do nothing any more
    for (const key of ["B", "X"]) expect(named).not.toContain(key)
    expect(does.bagIsFull).toContain("Tab")
    expect(does.canIsTooBig).toContain("Tab")
  }
})

it("says what is to be seen to at the inn, for as long as it is", () => {
  let call: Call | null = null
  const show = mount(out(), undefined, () => call)
  const said = () =>
    Object.values(text.calls).filter((each) => screen.queryByText(each))
  expect(said()).toEqual([])
  for (const each of ["waits", "rings"] as const) {
    call = each
    show(out())
    expect(said()).toEqual([text.calls[each]])
  }
  call = null
  show(out())
  expect(said()).toEqual([])
})
