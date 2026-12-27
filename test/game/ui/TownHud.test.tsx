// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import type { Picture } from "@/src/render/gameView"
import { innWorld } from "@/src/sim/rooms"
import type { WholeState } from "@/src/game/sim/state"
import { placeOfTalker, waresAt } from "@/src/game/sim/acts"
import { CONFIG } from "@/src/sim/config"
import { WARES } from "@/src/outside/town/sim/gives"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { createPictures } from "@/src/ui/pictures"
import { numberOf } from "@/src/ui/hud/places"
import { TownHud } from "@/src/game/ui/TownHud"
import { placeNameOf } from "@/src/outside/town/ui/townHud"
import { TOWN_WORDS } from "@/src/outside/town/ui/townWords"
import { after, begun, pressing, withAt, withTown } from "../sim/days"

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
const mount = (state: WholeState) => {
  const pictures = createPictures()
  pictures.show(pictureOf(state))
  render(
    <TownHud
      {...{ locale: "en", world: innWorld, playerId: "ann", pictures }}
    />,
  )
  return (next: WholeState) => act(() => pictures.show(pictureOf(next)))
}

it("shows nothing of a town in the usual game", () => {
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
  expect(screen.getByText(text.tasks.baker)).toBeDefined()
})

it("counts up what was brought home piece by piece, and is gone after a while", () => {
  const news = { kind: "home", at: 1, brought: ["silver", "tins"] } as const
  mount(withTown(begun(), { news }))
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
  mount(withTown(begun(), { bags: [{ ...bag }], news }))
  expect(screen.getByText(text.news.left(place))).toBeDefined()
  expect(screen.getByText(new RegExp(text.oneChance))).toBeDefined()
})

it("says in one line at the door what went on meanwhile", () => {
  const says = (more: object) => {
    const [quiet, at] = [{ waits: 0, left: [], gaveUp: 0, out: [] }, 1]
    const meanwhile = { ...quiet, ...more }
    const news = { kind: "home", brought: [], at, meanwhile } as const
    mount(withTown(begun(), { news }))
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
})

it("says nothing of it before anybody is up", () => {
  const news = { kind: "down", brought: [], at: 1 } as const
  mount(withTown(begun(), { news }))
  expect(document.querySelector(".town-news")).not.toBeNull()
  expect(document.querySelector(".town-news .meanwhile")).toBeNull()
})

it("says so when there is no water", () => {
  const { stock } = begun().town!
  mount(begun())
  expect(screen.queryByText(text.isDry)).toBeNull()
  cleanup()
  mount(withTown(begun(), { stock: { ...stock, water: 0 } }))
  expect(screen.getByText(text.isDry)).toBeDefined()
})

it("says how long the generator lasts, and what to do once it is dry", () => {
  mount(begun())
  expect(screen.getByText(text.fuelFor(2))).toBeDefined()
  cleanup()
  mount(withTown(begun(), { tank: 0 }))
  expect(screen.getByText(text.noFuel)).toBeDefined()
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
