import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Direction } from "@/src/shared/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { isStuckIn } from "@/src/sim/walking"
import { roomAt, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"

/*
 * The ways round the seats of the lobby. Who chases a mouse runs through there without
 * lining up first.
 */

const { unitsPerTile: TILE, playerHalfSize: HALF } = CONFIG
const { furniture, floors } = world.rooms[roomAt(world, world.desk)]
const [floor] = floors
const front = floor.y + floor.height
const piecesOf = (...kinds: string[]) =>
  furniture.filter(({ kind }) => kinds.includes(kind))

/** What stands along the front of the lobby, from its left end to its right one. */
const group = piecesOf("armchair", "table")
const left = Math.min(...group.map(({ x }) => x))
const right = Math.max(...group.map(({ x, width }) => x + width))

/** As close to the front wall as anybody gets. */
const AT_WALL = front - HALF - 1
/** How far from it somebody may come in: some players keep nearly half their width off it. */
const OFF_WALL = [0, 0.1, 0.2, 0.3, 0.4]

const WAYS = [
  ["to the right", 1],
  ["to the left", -1],
] as const

type Run = Readonly<{ from: Place; moveX: Direction }>
const comesIn = (moveX: Direction, tiles: number): Place => ({
  x: moveX > 0 ? left - tiles * TILE : right + tiles * TILE,
  y: AT_WALL,
})

const game = createGame(world, { seed: 1, players: ["ann", "bob"] })
const withRunners = (runs: readonly Run[]): GameState => ({
  ...game,
  guests: [],
  players: runs.map(({ from }, i) => ({ id: game.players[i].id, place: from })),
})

/**
 * Where each is after every step, all running at once until they are past the other end, or
 * have had twice the time for it. `slant` is where they push to besides, given where they are.
 */
const running = (
  runs: readonly Run[],
  slant: (place: Place, run: Run) => Direction = () => 0,
): readonly (readonly Place[])[] => {
  let state = withRunners(runs)
  const states = [state]
  const far = right - left + 4 * TILE
  for (let i = 0; i < (2 * far) / CONFIG.playerSpeed; i += 1) {
    const inputs = state.players.map(({ id, place }, i) => {
      const run = runs[i]
      const moveY = slant(place, run)
      return [id, { ...NO_INPUT, runs: true, moveX: run.moveX, moveY }] as const
    })
    state = frozenTick(world, state, Object.fromEntries(inputs))
    states.push(state)
  }
  return runs.map((_, i) => states.map(({ players }) => players[i].place))
}

const isThrough = ({ x }: Place, { moveX }: Run) =>
  moveX > 0 ? x > right + HALF : x < left - HALF

/** They get out at the other end, and are further on after each step until then. */
const expectThrough = (places: readonly Place[], run: Run) => {
  const end = places.findIndex((place) => isThrough(place, run))
  expect(end, "never comes out").toBeGreaterThan(0)
  const stops = places
    .slice(1, end + 1)
    .filter(({ x }, i) => (x - places[i].x) * run.moveX <= 0)
  expect(stops).toEqual([])
}

describe("the way along the front wall, below the seats of the lobby", () => {
  describe.each(WAYS)("%s", (_, moveX) => {
    it.each(OFF_WALL)(
      "lets who comes in %s tiles off the wall through",
      (by) => {
        const { x, y } = comesIn(moveX, 1)
        const run = { from: { x, y: y - by * TILE }, moveX }
        const [places] = running([run])
        expectThrough(places, run)
      },
    )

    it.each([1, 1.5, 2])(
      "lets who runs slantwise from %s tiles up through",
      (up) => {
        const { x, y } = comesIn(moveX, up + 0.4)
        const run = { from: { x, y: y - up * TILE }, moveX }
        // They push down until they feel the wall, and all along it.
        const [places] = running([run], () => 1)
        expectThrough(places, run)
      },
    )

    it("lets who pushes up against each of them through", () => {
      const run = { from: comesIn(moveX, 0), moveX }
      const isBelow = ({ x }: Place) =>
        group.some((each) => x > each.x && x < each.x + each.width)
      const [places] = running([run], (place) => (isBelow(place) ? -1 : 0))
      expectThrough(places, run)
    })

    it("lets two through who come one above the other", () => {
      const from = comesIn(moveX, 1)
      const runs = [0, 0.4].map((by) => ({
        from: { ...from, y: from.y - by * TILE },
        moveX,
      }))
      running(runs).forEach((places, i) => expectThrough(places, runs[i]))
    })
  })

  it("lets two through who meet halfway", () => {
    const runs = WAYS.map(([, moveX]) => ({ from: comesIn(moveX, 1), moveX }))
    running(runs).forEach((places, i) => expectThrough(places, runs[i]))
  })

  it.each(WAYS)(
    "leads out into the open at its end %s, and nothing catches who turns up there",
    (_, moveX) => {
      const run = { from: comesIn(moveX, 1), moveX }
      const [places] = running([run], (place) =>
        isThrough(place, run) ? -1 : 0,
      )
      expectThrough(places, run)
      const out = places.findIndex((place) => isThrough(place, run))
      const after = places.slice(out)
      const higher = after.findIndex(({ y }) => AT_WALL - y > 1.5 * TILE)
      expect(higher).toBeGreaterThan(0)
      const isRising = after
        .slice(1, higher + 1)
        .every(({ y }, i) => y < after[i].y)
      expect(isRising).toBe(true)
    },
  )
})

it("lets who goes along the desk, above the seats, through as easily", () => {
  const [desk] = piecesOf("desk")
  const seats = piecesOf("armchair", "settee")
  const top = desk.y + desk.height + HALF + 1
  const from = Math.min(...seats.map(({ x }) => x))
  const to = Math.max(...seats.map(({ x, width }) => x + width))
  // With twice the room that there is along the front wall
  for (const off of OFF_WALL.map((by) => 2 * by))
    for (let x = from - TILE; x <= to + TILE; x += TILE / 4) {
      const place = { x, y: top + off * TILE }
      expect(isStuckIn(world, {}, place, CONFIG), `${off} at ${x}`).toBe(false)
    }
})

it("lets who comes along level with the hallway door go straight to it, above the armchairs", () => {
  const to = world.rooms.lobby.markers["hallway-door"]
  const chairs = piecesOf("armchair")
  // They needn't be right in front of it.
  const spare = 0.05 * TILE
  const from = Math.max(...chairs.map(({ x, width }) => x + width)) + HALF
  for (let x = to.x; x <= from; x += TILE / 8) {
    const place = { x, y: to.y + spare }
    expect(isStuckIn(world, {}, place, CONFIG), `at ${x}`).toBe(false)
  }
})
