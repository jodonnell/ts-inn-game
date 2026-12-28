// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Picture } from "@/src/render/gameView"
import { nowOf } from "@/src/game/sim/weather"
import { bringsSurge } from "@/src/shared/sim/surge"
import { innWorld } from "@/src/sim/rooms"
import { goOut } from "@/src/game/sim/leaving"
import { middleOf } from "@/src/sim/world"
import type { WholeState } from "@/src/game/sim/state"
import { placeOfTalker, waresAt } from "@/src/game/sim/acts"
import { CONFIG } from "@/src/sim/config"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import type { Pocket } from "@/src/outside/town/session/pocket"
import type { LootId } from "@/src/outside/town/sim/place"
import { roomOfChest } from "@/src/outside/town/sim/chest"
import { CHEST, SHELVES } from "@/src/outside/town/sim/numbers"
import { packOf } from "@/src/outside/town/sim/packing"
import { FOUND, WARES } from "@/src/outside/town/sim/gives"
import { HEARTS } from "@/src/game/sim/people"
import { BARREL } from "@/src/game/sim/barrel"
import { STORE_TRIALS } from "@/src/game/sim/tryStores"
import { WING_TRIALS } from "@/src/game/sim/tryWing"
import { worldOf } from "@/src/sim/wings"
import { lobbySeats } from "@/src/game/sim/places"
import { YARD_WORDS } from "@/src/outside/combat/ui/yard/yardWords"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { createPictures } from "@/src/ui/pictures"
import { grown } from "../sim/grown"
import { withSteps } from "../sim/scrubbers"
import { numberOf } from "@/src/ui/hud/places"
import { TownHud } from "@/src/game/ui/TownHud"
import { placeNameOf } from "@/src/outside/town/ui/townHud"
import { TOWN_WORDS } from "@/src/outside/town/ui/townWords"
import {
  after,
  atTime,
  begun,
  beside,
  emptied,
  livingHere,
  pressing,
  withAt,
  withTown,
} from "../sim/days"

const text = TOWN_WORDS.en
beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

const view = {
  ...{ width: 1000, height: 800, pixelsPerTile: 50 },
  centre: { x: 0, y: 0 },
}
const pictureOf = (state: WholeState) =>
  ({
    ...{ frame: { previous: state, current: state, alpha: 0 }, view },
  }) as unknown as Picture
const mount = (state: WholeState, pocket?: Pocket) => {
  const pictures = createPictures()
  pictures.show(pictureOf(state))
  render(
    <TownHud
      {...{ locale: "en", world: innWorld, playerId: "ann", pictures }}
      pocket={pocket}
    />,
  )
  return (next: WholeState) => act(() => pictures.show(pictureOf(next)))
}

it("shows nothing of a town in the classic game", () => {
  const { town: _, ...usual } = begun()
  void _
  mount(usual)
  expect(screen.queryByText(text.heard)).toBeNull()
})

it("shows a talk part by part, and keeps what was heard", () => {
  const first = begun()
  const { teller } = first.town!
  const beside = withAt(first, placeOfTalker(first, teller!)!)
  const show = mount(beside)
  expect(screen.getByText(text.does.talk)).toBeDefined()
  let state = after(beside, 1, { ann: pressing })
  show(state)
  expect(screen.getByText(text.lines.tellerTells[0])).toBeDefined()
  state = after(state, 1, { ann: pressing })
  show(state)
  expect(screen.getByText(text.lines.tellerTells[1])).toBeDefined()
  expect(screen.getByText(text.tasks.armorer)).toBeDefined()
})

it("says for whom the key of a room in the wing is, by its number", () => {
  const state = WING_TRIALS["town-wing-open"](innWorld, {
    ...{ seed: 5, players: ["ann"] },
  })
  const [room] = innWorld.wings!["east-wing"].guestRooms
  const keys = { ...state.keys, [room]: { kind: "player", id: "ann" } as const }
  const { place } = state.town!.residents.armorer!
  mount(withAt({ ...state, keys }, place))
  const number = numberOf(worldOf(innWorld, state), room)
  const { name } = text.people.armorer
  expect(screen.getByText(text.does.giveRoom(name, number))).toBeDefined()
})

it("says at the tap of the rain barrel how much can be taken, or that it has to rain", () => {
  const full = STORE_TRIALS["town-barrel-full"](innWorld, {
    ...{ seed: 5, players: ["ann"] },
  })
  mount(full)
  expect(screen.getByText(text.does.takeWater(BARREL.holds))).toBeDefined()
  cleanup()
  const barrel = { since: full.step, left: 0 }
  // With no cobweb left near it, which would be swept instead
  const { webs = [] } = innWorld.rooms["manager-room"]
  const gone = webs.map(({ id }) => [id, { backAt: Infinity }] as const)
  const swept = { ...full, webs: Object.fromEntries(gone) }
  mount(withTown(swept, { barrel }))
  expect(screen.getByText(text.does.takeWater(0))).toBeDefined()
})

it("counts up what was brought home piece by piece, and is gone after a while", () => {
  const news = { kind: "home", at: 1, brought: ["silver", "tins"] } as const
  mount(withTown(begun(), { news: { ann: news } }))
  const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms))
  expect(screen.queryByText(text.loot.tins)).toBeNull()
  pass(450)
  expect(screen.getByText(text.loot.tins)).toBeDefined()
  expect(screen.queryByText(text.loot.silver)).toBeNull()
  pass(450)
  pass(450)
  expect(screen.getByText(text.loot.silver)).toBeDefined()
  expect(screen.getByText(/in all/)).toBeDefined()
  pass(10_000)
  expect(screen.queryByText(text.loot.silver)).toBeNull()
})

it("says in the morning what lies out there, and that there is one chance", () => {
  const at = TOWN.people.baker
  const place = text.places[placeNameOf(TOWN, at)!]
  const bag = { ...at, owner: "ann", what: ["wood"], foes: [] } as const
  const news = { kind: "down", at: 1, brought: [] } as const
  mount(withTown(begun(), { bags: [{ ...bag }], news: { ann: news } }))
  expect(screen.getByText(text.news.left(place))).toBeDefined()
  expect(screen.getByText(new RegExp(text.oneChance))).toBeDefined()
})

it("says in one line at the door what went on meanwhile", () => {
  const says = (more: object) => {
    const [quiet, at] = [{ waits: 0, left: [], gaveUp: 0, out: [] }, 1]
    const meanwhile = { ...quiet, ...more }
    const news = { kind: "home", brought: [], at, meanwhile } as const
    mount(withTown(begun(), { news: { ann: news } }))
    const line = document.querySelector(".town-news .meanwhile")!.textContent
    cleanup()
    return line
  }
  const [one, two] = Object.keys(innWorld.guestRooms)
  const [first, second] = [one, two].map((room) => numberOf(innWorld, room))
  expect(says({})).toBe(text.meanwhile.nothing)
  expect(says({ waits: 2, left: [one, two], out: ["power"] })).toBe(
    `2 wait at the desk. Rooms ${first} and ${second} have left. The lights went out.`,
  )
  expect(
    says({ waits: 1, rings: true, left: [two], gaveUp: 1, out: ["fire"] }),
  ).toBe(
    `Somebody waits at the desk. The phone rings. Room ${second} has left. Somebody gave up waiting for a room. The fire burned down.`,
  )
  expect(says({ out: ["power"], battery: 3 })).toBe(
    "The lights went out. The scrubber runs on its battery, for 3 more hours.",
  )
  expect(says({ battery: 1 })).toBe(
    "The scrubber runs on its battery, for one more hour.",
  )
})

it("tells of a surge as of something to see to, until the scrubber is sealed", () => {
  const surging = (many: number) => {
    const state = withSteps(begun(), many)
    const at = Math.round(nowOf(state)) - 10
    return { ...state, weather: bringsSurge(state.weather!, at) }
  }
  const show = mount(surging(2))
  expect(screen.getByText(text.surge.on).className).toBe("lacks")
  show(surging(3))
  expect(screen.getByText(text.surge.sealed).className).toBe("")
})

it("says nothing of it before anybody is up", () => {
  const news = { kind: "down", brought: [], at: 1 } as const
  mount(withTown(begun(), { news: { ann: news } }))
  expect(document.querySelector(".town-news")).not.toBeNull()
  expect(document.querySelector(".town-news .meanwhile")).toBeNull()
})

it("says what is missing for who wakes up after there was no air left", () => {
  const shows = (lost: readonly ("food" | "water")[]) => {
    const news = { kind: "noAir", brought: [], at: 1, lost } as const
    mount(withTown(begun(), { news: { ann: news } }))
    const shown = document.querySelector(".town-news")!.textContent
    cleanup()
    return shown
  }
  const { food, water } = text.loot
  const some = shows(["food", "food", "water"])
  expect(some).toContain(text.news.noAir)
  expect(some).toContain(text.news.lost([`2 × ${food}`, water]))
  // They haven't been anywhere.
  expect(some).not.toContain(text.news.nothing)
  expect(shows([])).toContain(text.news.unpaid)
})

it("says that there was no air left to who comes home after it", () => {
  const news = { kind: "home", brought: [], at: 1, lost: ["water"] } as const
  mount(withTown(begun(), { news: { ann: news } }))
  const shown = document.querySelector(".town-news")!.textContent
  expect(shown).toContain(text.news.noAirLeft)
  expect(shown).toContain(text.news.lost([text.loot.water]))
})

it.each([
  ["water", text.isDry],
  ["food", text.hasNoFood],
])("says so when there is no %s", (what, line) => {
  const { stock } = begun().town!
  mount(begun())
  expect(screen.queryByText(line)).toBeNull()
  cleanup()
  mount(withTown(begun(), { stock: { ...stock, [what]: 0 } }))
  expect(screen.getByText(line)).toBeDefined()
})

it("says so once the air is bad, and nothing of it before", () => {
  mount(begun())
  expect(screen.queryByText(text.air.clears)).toBeNull()
  cleanup()
  mount(withTown(begun(), { air: 1 }))
  expect(screen.getByText(text.air.clears)).toBeDefined()
})

it("says how long the generator lasts, and what to do once it is dry", () => {
  mount(begun())
  expect(screen.getByText(text.fuelFor(2))).toBeDefined()
  cleanup()
  mount(withTown(begun(), { tank: 0 }))
  expect(screen.getByText(text.noFuel)).toBeDefined()
})

describe("the chest", () => {
  const pocket: Pocket = {
    ...{ mark: () => null, watch: () => () => {}, pointAt() {} },
    ...{ places: () => null, choose: vi.fn(), hold: () => () => {} },
    throwing: vi.fn(() => 0),
  }
  const chest = [
    { what: "blanket", x: 7, y: 1, isTurned: true },
    { what: "soap", x: 2, y: 3 },
  ] as const
  const at = withTown(begun(), {
    ...{ chest, packs: { ann: packOf(["wine"]) } },
    looks: { ann: { since: 0 } },
  })
  const thing = (what: LootId) =>
    screen.getByRole("button", { name: new RegExp(text.loot[what]) })

  it("shows all in it where it lies, beside the backpack", () => {
    mount(at, pocket)
    expect(screen.getByRole("dialog", { name: text.chest })).toBeDefined()
    const { gridColumn, gridRow } = thing("blanket").style
    expect([gridColumn, gridRow]).toEqual(["8 / span 1", "2 / span 2"])
    expect(thing("blanket").dataset.isTurned).toBe("true")
    // Nothing is sold here, so nothing has a price.
    expect(thing("wine").textContent).toBe("")
    fireEvent.click(thing("soap"))
    expect(pocket.choose).toHaveBeenLastCalledWith("take 26")
    fireEvent.click(thing("wine"))
    expect(pocket.choose).toHaveBeenLastCalledWith("drop 0")
  })

  it("has the cells of its shelves too, each beginning on a board", () => {
    const boards = () => document.querySelectorAll(".town-board").length
    mount(at, pocket)
    expect(boards()).toBe(0)
    cleanup()
    for (let shelves = 1; shelves <= SHELVES.most; shelves += 1) {
      const { columns, rows } = roomOfChest(shelves)
      const last = { what: "comb", x: columns - 1, y: rows - 1 } as const
      mount(withTown(at, { shelves, chest: [last] }), pocket)
      expect(
        screen.getByText(new RegExp(` / ${columns * rows}$`)),
      ).toBeDefined()
      expect(thing("comb").style.gridRow).toBe(`${rows} / span 1`)
      expect(boards()).toBe(shelves)
      cleanup()
    }
  })

  it("is shown to nobody who hasn't opened it", () => {
    mount(withTown(at, { looks: { bob: { since: 0 } } }), pocket)
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("says that what is thrown away is gone for good, and how far that is", () => {
    const wine = { side: "pack", i: 0 } as const
    const marked = { ...pocket, mark: () => wine }
    vi.mocked(pocket.throwing).mockReturnValue(0.5)
    mount(at, marked)
    expect(screen.getByText(text.trash)).toBeDefined()
    expect(text.trash).toContain("for good")
    expect(thing("wine").style.getPropertyValue("--gone")).toBe("0.5")
    expect(thing("soap").style.getPropertyValue("--gone")).toBe("")
    vi.mocked(pocket.throwing).mockReturnValue(0)
  })

  it("has a price on each thing beside who buys it, which a click sells", () => {
    const [{ id: buyer }] = at.guests
    const pack = packOf(["wine"])
    mount(
      withTown(at, {
        packs: { ann: pack },
        looks: { ann: { since: 0, buyer } },
      }),
      pocket,
    )
    expect(screen.getByRole("dialog", { name: text.sells })).toBeDefined()
    for (const what of ["wine", "soap"] as const)
      expect(thing(what).textContent).toBe(text.worth(FOUND[what].worth))
    fireEvent.click(thing("wine"))
    expect(pocket.choose).toHaveBeenLastCalledWith("sell 0 wine")
    fireEvent.click(thing("soap"))
    expect(pocket.choose).toHaveBeenLastCalledWith("sell 26 soap there")
    expect(screen.getByText(text.sell)).toBeDefined()
    expect(screen.queryByText(text.putAway)).toBeNull()
  })

  it("has no price on what a story asks for, which can't be sold", () => {
    const [{ id: buyer }] = at.guests
    mount(
      withTown(at, {
        packs: { ann: packOf(["kettle"]) },
        chest: packOf(["butter", "soap"], CHEST),
        looks: { ann: { since: 0, buyer } },
      }),
      pocket,
    )
    for (const what of ["kettle", "butter"] as const)
      expect(thing(what).textContent).toBe("")
    expect(thing("kettle").dataset.fits).toBe("false")
    expect(thing("butter").dataset.fits).toBe("false")
    expect(thing("soap").dataset.fits).toBe("true")
  })

  it("has things dragged to a cell of either side", () => {
    const CELL = 50
    const LEFT = { there: 0, pack: 500 }
    let high: number = CHEST.rows
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
      function (this: Element) {
        const side = this.getAttribute("data-side") as keyof typeof LEFT | null
        if (!side) return new DOMRect()
        const [columns, rows] = side === "pack" ? [4, 2] : [8, high]
        return new DOMRect(LEFT[side], 0, columns * CELL, rows * CELL)
      },
    )
    const cell = (side: keyof typeof LEFT, x: number, y: number) => ({
      clientX: LEFT[side] + (x + 0.5) * CELL,
      clientY: (y + 0.5) * CELL,
    })
    mount(at, pocket)
    const choose = vi.mocked(pocket.choose).mockClear()
    const drag = (
      what: Parameters<typeof thing>[0],
      from: ReturnType<typeof cell>,
      to: ReturnType<typeof cell>,
    ) => {
      fireEvent.pointerDown(thing(what), { button: 0, ...from })
      fireEvent.pointerMove(window, to)
      fireEvent.pointerUp(window, to)
    }
    drag("wine", cell("pack", 0, 0), cell("there", 5, 4))
    drag("wine", cell("pack", 0, 0), cell("pack", 2, 1))
    drag("soap", cell("there", 2, 3), cell("pack", 3, 0))
    drag("soap", cell("there", 2, 3), cell("there", 0, 0))
    // Over the blanket
    drag("soap", cell("there", 2, 3), cell("there", 7, 2))
    expect(choose.mock.calls.flat()).toEqual([
      ...["drop 0 5 4", "move 0 2 1", "take 26 3 0", "move 26 0 0 there"],
    ])
    cleanup()
    choose.mockClear()
    // Food goes to the larder, so no cell of the chest is its own, not even a full one.
    mount(withTown(at, { packs: { ann: packOf(["food"]) } }), pocket)
    fireEvent.pointerDown(thing("food"), { button: 0, ...cell("pack", 0, 0) })
    fireEvent.pointerMove(window, cell("there", 7, 2))
    expect(document.querySelector(".town-target")).toBeNull()
    fireEvent.pointerUp(window, cell("there", 7, 2))
    expect(choose.mock.calls.flat()).toEqual(["drop 0"])
    cleanup()
    choose.mockClear()
    // Nothing goes from one side to the other where somebody buys it.
    const [{ id: buyer }] = at.guests
    mount(withTown(at, { looks: { ann: { since: 0, buyer } } }), pocket)
    drag("wine", cell("pack", 0, 0), cell("there", 5, 4))
    drag("soap", cell("there", 2, 3), cell("pack", 3, 0))
    drag("wine", cell("pack", 0, 0), cell("pack", 2, 1))
    expect(choose.mock.calls.flat()).toEqual(["move 0 2 1"])
    cleanup()
    choose.mockClear()
    // A shelf is over it, on whose last row there is room as well.
    high = roomOfChest(1).rows
    mount(withTown(at, { shelves: 1 }), pocket)
    drag("wine", cell("pack", 0, 0), cell("there", 5, high - 1))
    expect(choose.mock.calls.flat()).toEqual([`drop 0 5 ${high - 1}`])
    vi.restoreAllMocks()
  })
})

it("says on the slip that what one carries goes out again, until it is put away", () => {
  const home = withTown(begun(), {
    ...{ packs: { ann: packOf(["wine"]) }, unpacks: { ann: "now" as const } },
  })
  const show = mount(home)
  expect(screen.getByText(text.isToUnpack)).toBeDefined()
  show(withTown(home, { packs: { ann: [] } }))
  expect(screen.queryByText(text.isToUnpack)).toBeNull()
})

it("asks for scrap metal alone for the filter, and says how much of it", () => {
  const first = begun()
  const { place } = waresAt(innWorld, CONFIG).find(
    ({ ware }) => ware === "filter",
  )!
  const { metal } = WARES.filter.needs
  const withMetal = (many: number) =>
    withTown(withAt(first, place), {
      stock: { ...first.town!.stock, metal: many },
    })
  const show = mount(withMetal(0))
  const prompt = () => document.querySelector(".town-prompt")!.textContent
  expect(prompt()).toContain(text.wares.filter)
  expect(prompt()).toContain(text.does.cannotBuy)
  expect(prompt()).toContain(`${metal} × ${text.loot.metal.toLowerCase()}`)
  expect(prompt()).not.toContain("$")
  show(withMetal(metal))
  expect(prompt()).not.toContain(text.does.cannotBuy)
  expect(prompt()).toContain(text.does.make(""))
})

it("says that the friend is out, for how long still, and that they are down", () => {
  const noon = atTime(begun(["ann", "bob"]), (24 + 12) * 60)
  const show = mount(noon)
  const says = () => screen.queryByText(/^Your friend is/)?.textContent
  expect(says()).toBeUndefined()
  const state = goOut(noon, noon.town!, false, ["bob"])
  const night = state.town!.night!
  const outdoors = { bob: 65 * CONFIG.stepsPerSecond }
  show(withTown(state, { night: { ...night, outdoors } }))
  expect(says()).toBe(text.friendOut("1:05"))
  const { bob } = state.yard!.fighters
  const down = { since: state.step, helped: 0 }
  const fighters = { bob: { ...bob, hearts: 0, down } }
  show({ ...state, yard: { ...state.yard!, fighters } })
  expect(says()).toBe(text.friendDown)
})

it("shows at the thing itself what is missing to build it, by its picture and how many", () => {
  const stage = { stage: 1, work: 0 }
  const first = begun(["ann"], 5, false)
  const { pass, cooker } = Object.fromEntries(
    innWorld.rooms[innWorld.kitchen!].furniture.map((each) => [
      each.kind,
      middleOf(each),
    ]),
  )
  const state = withAt(
    withTown(first, { stock: { ...first.town!.stock, metal: 1 } }),
    pass,
  )
  const show = mount(state)
  const item = (what: "wood" | "metal" | "burner") =>
    screen.queryByRole("img", { name: text.loot[what] })?.parentElement
      ?.textContent
  expect(item("wood")).toBe("0/2")
  expect(screen.queryByText(text.lookFor.burner!)).toBeNull()
  show(
    withAt(
      { ...state, projects: { ...state.projects, kitchen: stage } },
      cooker,
    ),
  )
  expect(item("wood")).toBeUndefined()
  expect(item("metal")).toBe("1/2")
  expect(item("burner")).toBe("0/1")
  // There is only one, so it says where one would look.
  expect(screen.getByText(text.lookFor.burner!)).toBeDefined()
})

it("says at the scrubber what its next step is good for, and at nothing else that is built", () => {
  const show = mount(withAt(begun(["ann"], 5, false), beside("scrubber")))
  const shown = () => document.querySelector(".project-needs")!.textContent
  for (const [stage, line] of text.betterScrubber.entries()) {
    const state = withSteps(begun(["ann"], 5, false), stage)
    show(withAt(state, beside("scrubber")))
    expect(shown()).toContain(line)
  }
  expect(text.betterScrubber).toHaveLength(
    TOWN_CONFIG.projects.scrubber.stages.length,
  )
  const { furniture } = innWorld.rooms[innWorld.kitchen!]
  const pass = furniture.find(({ kind }) => kind === "pass")!
  show(withAt(begun(["ann"], 5, false), middleOf(pass)))
  for (const line of text.betterScrubber) expect(shown()).not.toContain(line)
})

it("says whose room it will be, for good, or that it isn't ready", () => {
  const seat = lobbySeats(innWorld)[0].beside
  const waits = withTown(
    livingHere(
      emptied(begun(), "room-3"),
      { armorer: { thanked: ["ann"], place: seat } },
      false,
    ),
    { heard: ["armorer", "baker"] },
  )
  const holding = (room: string) =>
    withAt(
      {
        ...waits,
        keys: { ...waits.keys, [room]: { kind: "player", id: "ann" } },
      },
      seat,
    )
  const { name } = text.people.armorer
  const show = mount(holding("room-3"))
  const saysIn = (room: string, what: "giveRoom" | "roomNotReady") => {
    const number = numberOf(innWorld, room)
    return what === "giveRoom"
      ? text.does.giveRoom(name, number)
      : text.does.roomNotReady(number)
  }
  expect(screen.getByText(saysIn("room-3", "giveRoom"))).toBeDefined()
  // Somebody else has this one.
  show(holding("room-1"))
  expect(screen.getByText(saysIn("room-1", "roomNotReady"))).toBeDefined()
})

it("says the number of a room in a wing, which somebody is to get", () => {
  const evening = grown(20 * 60)
  const seat = lobbySeats(innWorld)[0].beside
  const [room] = Object.keys(evening.livedIn!)
  const { livedIn: _, ...none } = evening
  void _
  const keys = {
    ...evening.keys,
    [room]: { kind: "player", id: "ann" } as const,
  }
  const waits = livingHere(
    { ...none, keys },
    { armorer: { thanked: ["ann"], place: seat } },
    false,
  )
  mount(withAt(withTown(waits, { heard: ["armorer", "baker"] }), seat))
  const number = numberOf(worldOf(innWorld, evening), room)
  expect(screen.getByText(new RegExp(`${number}`))).toBeDefined()
})

it("shows a broken blue heart at home, who sees it, and that he can do something", () => {
  const seat = lobbySeats(innWorld)[0].beside
  const lives = livingHere(atTime(begun(), 14 * 60), {
    armorer: { thanked: ["ann"], place: seat },
  })
  const { people } = lives.town!
  const withBlue = (blue: number) =>
    withAt(
      withTown(lives, {
        heard: ["armorer", "baker"],
        people: { ann: { ...people.ann, blue } },
      }),
      seat,
    )
  const heartsWith = (left: number) =>
    YARD_WORDS.en.hearts(HEARTS, HEARTS, { left, most: 1 })
  const show = mount(withBlue(0))
  expect(screen.getByRole("img", { name: heartsWith(0) })).toBeDefined()
  const makes = text.does.bench(text.people.armorer.name)
  expect(screen.getByText(makes)).toBeDefined()
  expect(screen.getByText(text.broken)).toBeDefined()
  show(withBlue(1))
  expect(screen.getByRole("img", { name: heartsWith(1) })).toBeDefined()
  expect(screen.queryByText(text.broken)).toBeNull()
})
