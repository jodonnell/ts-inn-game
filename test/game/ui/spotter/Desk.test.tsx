// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react"
import { DRONE } from "@/src/game/sim/spotter/drone"
import { CREW_IDS, gotOut } from "@/src/game/sim/spotter/crew"
import { GADGETS, NAMES } from "@/src/game/sim/spotter/places"
import { afterEach, expect, it, vi } from "vitest"
import type { Car, SpotterState } from "@/src/game/sim/spotter/state"
import { walkerOf } from "@/src/game/sim/spotter/seats"
import { Desk, type DeskProps } from "@/src/game/ui/spotter/Desk"
import type { StreetPicture } from "@/src/outside/town/render/yardView"
import { TURN } from "@/src/outside/combat/sim/yard/geometry"
import { mapOf } from "@/src/outside/town/sim/theMap"
import type { Point } from "@/src/shared/sim/places"
import { beginOut } from "../../sim/spotter/out"

/* What who flies has over their picture. Here a tile is ten pixels, with the walker's in the middle. */

afterEach(cleanup)
const TILE = 3200
const size = { width: 1000, height: 600 }
const state = beginOut()
const walker = state.yard.fighters[walkerOf(state)]

const placeOf = (id: string) =>
  id === walkerOf(state)
    ? { x: walker.x / TILE, y: 0, z: walker.y / TILE }
    : undefined

const show = (
  now: SpotterState,
  middle: Point = walker,
  more: Partial<DeskProps> = {},
) => {
  const picture = {
    ...{ size, yard: now.yard, placeOf },
    toScreen: ({ x, z }: Readonly<{ x: number; z: number }>) => ({
      x: size.width / 2 + (x - middle.x / TILE) * 10,
      y: size.height / 2 + (z - middle.y / TILE) * 10,
    }),
  } as unknown as StreetPicture
  const props: DeskProps = {
    walks: "Jacob",
    ...{ now: () => now, high: 30, air: 200, light: "green" },
    ...{ wait: 0, lies: 0, setOff() {} },
    pictures: { latest: () => picture, watch: () => () => {} },
    ...more,
  }
  return render(<Desk {...props} />).container
}
const friendIn = (all: Element) =>
  all.querySelector<HTMLElement>(".friend")!.dataset

it("says which way the walker is, once they are out of the picture", () => {
  expect(friendIn(show(state)).isAway).toBe("no")
  cleanup()
  const far = { x: walker.x - 200 * TILE, y: walker.y }
  expect(friendIn(show(state, far)).isAway).toBe("yes")
})

it("says once how many of a thing are in there", () => {
  const spot = mapOf(state.yard.map).spots.find(
    ({ id }) => state.town!.night!.lies[id],
  )!
  const night = { ...state.town!.night!, lies: { [spot.id]: ["tins", "tins"] } }
  const known = { [spot.id]: { shown: 2, took: 0 } }
  const all = show({
    ...state,
    town: { ...state.town!, night } as SpotterState["town"],
    hunt: { ...state.hunt, known },
  })
  const text = all.querySelector(".thing[data-known]")!.textContent
  expect(text).toContain("×2")
  expect(text.match(/peaches/gi)).toHaveLength(1)
})

it("says that one has to fly lower, where nothing can be searched or set off", () => {
  const at = (up: number) => {
    const drone = { ...state.hunt.drone, up }
    const all = show({ ...state, hunt: { ...state.hunt, drone } })
    return all.querySelector(".keys")!.textContent
  }
  expect(at(DRONE.reachesFrom)).not.toMatch(/lower/)
  expect(at(DRONE.reachesFrom + 1)).toMatch(/lower/)
})

it("tells setting something off from a search, and can't be pressed while that is on hold", () => {
  const button = (more: Partial<DeskProps>) => {
    cleanup()
    return show(state, walker, more).querySelector<HTMLButtonElement>(".ring")!
  }
  const { id: gadget } = GADGETS[0]
  const [{ id: spot }] = mapOf(state.yard.map).spots
  expect(button({ spot }).matches(".sets-off")).toBe(false)
  expect(button({ gadget }).matches(".sets-off")).toBe(true)
  expect(button({ gadget }).disabled).toBe(false)
  expect(button({ gadget, isHeld: true }).disabled).toBe(true)
  expect(button({ spot, isHeld: true }).disabled).toBe(false)
})

it("doesn't mark the places with a clue: the lock names them", () => {
  const names = [...show(state).querySelectorAll(".place")].map(
    (each) => each.firstChild!.textContent,
  )
  expect(names.toSorted()).toEqual(Object.values(NAMES).toSorted())
})

const carAt = (x: number, more: Partial<Car> = {}): Car => {
  const at = { x: walker.x + x * TILE, y: walker.y }
  return { ...at, way: 0, from: at, to: at, came: 1, ...more }
}
const withCar = (car: Car | null, up = state.hunt.drone.up): SpotterState => ({
  ...state,
  hunt: { ...state.hunt, car, drone: { ...state.hunt.drone, up } },
})
const carIn = (all: Element) => all.querySelector<HTMLElement>(".car")!

it("marks the car from any height, and which way it drives", () => {
  expect(carIn(show(withCar(null))).hidden).toBe(true)
  cleanup()
  for (const up of [0, DRONE.top]) {
    const ways = [0, TURN / 4].map((way) => {
      const sign = carIn(show(withCar(carAt(8, { way }), up)))
      expect(sign.hidden).toBe(false)
      expect(sign.dataset.isAway).toBe("no")
      cleanup()
      return parseFloat(sign.style.getPropertyValue("--drives"))
    })
    // On the picture here x goes to the right and y goes down.
    expect(ways[0]).toBeCloseTo(0)
    expect(ways[1]).toBeCloseTo(Math.PI / 2, 1)
  }
})

it("points to the car from the edge while it is out of the picture", () => {
  const sign = carIn(show(withCar(carAt(-120))))
  expect(sign.dataset.isAway).toBe("yes")
  const turn = parseFloat(sign.style.getPropertyValue("--to"))
  expect(Math.abs(turn)).toBeCloseTo(Math.PI, 1)
})

it("shows that the car has seen the walker, and who gets out of it", () => {
  expect(carIn(show(withCar(carAt(8)))).dataset.sees).toBe("no")
  cleanup()
  const now = state.step
  const at = { x: walker.x, y: walker.y }
  const stops = { since: now, at, aim: 0, out: now, saw: now }
  const car = carAt(8, { stops })
  const yard = gotOut(state.yard, car, walker, now)
  const all = show({ ...withCar(car), yard })
  expect(carIn(all).dataset.sees).toBe("yes")
  const marked = [
    ...all.querySelectorAll<HTMLElement>(".hunter:not([hidden])"),
  ].filter((each) => each.dataset.after === "yes")
  expect(marked).toHaveLength(CREW_IDS.length)
})

it("keeps the name of each place, and out from behind the panels where it can", () => {
  const [width, height] = [60, 16]
  const { prototype } = HTMLElement
  vi.spyOn(prototype, "offsetWidth", "get").mockReturnValue(width)
  vi.spyOn(prototype, "offsetHeight", "get").mockReturnValue(height)
  const home = mapOf(state.yard.map).home.starts[0]
  const nameAt = () => {
    const sign = [
      ...show(state, home).querySelectorAll<HTMLElement>(".place"),
    ].find((each) => each.firstChild!.textContent === NAMES.diner)!
    const [x, y] = [...sign.style.transform.matchAll(/(-?[\d.]+)px/g)].map(
      ([, by]) => Number(by),
    )
    return { x, y, isFolded: sign.dataset.isFolded }
  }
  const free = nameAt()
  cleanup()
  // The keys lie over the lower half of it.
  const panel = (by: Readonly<{ y: number; height: number }>) =>
    vi
      .spyOn(Element.prototype, "getBoundingClientRect")
      .mockReturnValue({ x: free.x - 50, width: 100, ...by } as DOMRect)
  panel({ y: free.y, height: 30 })
  const moved = nameAt()
  expect(moved.y + height / 2).toBeLessThanOrEqual(free.y)
  expect(moved.isFolded).toBe("no")
  cleanup()
  // and here over all about it.
  panel({ y: free.y - 200, height: 400 })
  expect(nameAt()).toEqual({ ...free, isFolded: "no" })
  vi.restoreAllMocks()
})

it("says at the diner that it is locked, until it isn't", () => {
  const { hunt } = state
  const nameIn = (lock: typeof hunt.lock) => {
    cleanup()
    const all = show({ ...state, hunt: { ...hunt, lock } })
    return [...all.querySelectorAll(".place")].find((each) =>
      each.textContent!.toLowerCase().includes("diner"),
    )!.textContent
  }
  expect(nameIn({ ...hunt.lock!, isOpen: false })).toMatch(/locked/i)
  expect(nameIn({ ...hunt.lock!, isOpen: true })).not.toMatch(/locked/i)
})
