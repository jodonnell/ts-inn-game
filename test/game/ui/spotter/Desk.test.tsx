// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react"
import { DRONE } from "@/src/game/sim/spotter/drone"
import { GADGETS, NAMES } from "@/src/game/sim/spotter/places"
import { BLOCKS } from "@/src/outside/town/sim/map/twisted"
import { afterEach, expect, it } from "vitest"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { walkerOf } from "@/src/game/sim/spotter/seats"
import { Desk, type DeskProps } from "@/src/game/ui/spotter/Desk"
import type { StreetPicture } from "@/src/outside/town/render/yardView"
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

it("marks the places with a clue on the map, for as long as the door is locked", () => {
  const lock = state.hunt.lock!
  const marked = (now: SpotterState, more: Partial<DeskProps> = {}) =>
    [...show(now, walker, more).querySelectorAll(".place[data-clue]")].map(
      (each) => each.firstChild!.textContent,
    )
  const names = lock.boards.map(({ block }) => NAMES[BLOCKS[block].id])
  expect(marked(state).toSorted()).toEqual(names.toSorted())
  cleanup()
  const open = { ...lock, isOpen: true }
  expect(marked({ ...state, hunt: { ...state.hunt, lock: open } })).toEqual([])
  cleanup()
  // A friend has to say that they have read one, but a helper can't.
  const boards = lock.boards.map((each, i) => ({ ...each, isRead: i === 0 }))
  const read = { ...state, hunt: { ...state.hunt, lock: { ...lock, boards } } }
  expect(marked(read)).toHaveLength(2)
  cleanup()
  expect(marked(read, { send() {} })).toEqual([names[1]])
})
