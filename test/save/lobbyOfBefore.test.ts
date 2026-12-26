import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { bagSizeOf } from "@/src/sim/litter"
import { buildWorld } from "@/src/sim/buildWorld"
import { CONFIG } from "@/src/sim/config"
import { isWithin } from "@/src/sim/reach"
import { innPlan, innWorld } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { isStuckIn } from "@/src/sim/walking"
import {
  box,
  distance,
  middleOf,
  roomAt,
  type Place,
  type World,
} from "@/src/sim/world"
import { guestIn, morning, untilSo } from "../sim/downstairs"

/*
 * The seats of the lobby were moved up after people had begun their games. Saves of then
 * open and go on, wherever anybody was among them.
 */

const TILE = CONFIG.unitsPerTile
const { lobby } = innPlan.rooms

/** The lobby as it was in saves of then. */
const WAS = {
  settee: [box(7, 10, 2, 1)],
  armchair: [box(4, 11, 1, 1), box(4, 13, 1, 1)],
  table: [box(7, 12, 2, 1)],
}
const before: World = buildWorld({
  ...innPlan,
  rooms: {
    ...innPlan.rooms,
    lobby: {
      ...lobby,
      furniture: [
        ...lobby.furniture.filter(({ kind }) => !(kind && kind in WAS)),
        ...Object.entries(WAS).flatMap(([kind, all]) =>
          all.map((each) => ({ ...each, kind: kind as keyof typeof WAS })),
        ),
      ],
    },
  },
})

const read = (state: GameState) => {
  const saved = readSave(writeSave(state), { world: innWorld })
  if (!saved.ok) throw new Error(`It doesn't open: ${saved.problem}`)
  return saved.state
}
const isFree = (world: World, place: Place) =>
  roomAt(world, place) === "lobby" && !isStuckIn(world, {}, place, CONFIG)

/** Whether a piece of furniture stands on this spot. */
const isUnder = (world: World, spot: Place) =>
  world.rooms.lobby.furniture.some((each) => isWithin(spot, each))

/** Every quarter of a tile from the wall on their left to beyond the table. */
const around = (): readonly Place[] => {
  const { x, y } = before.rooms.lobby
  return Array.from({ length: 19 * 41 }, (_, i) => ({
    x: x + (1.5 + (i % 41) / 4) * TILE,
    y: y + (9 + Math.floor(i / 41) / 4) * TILE,
  }))
}

describe("a save from before the seats of the lobby were moved up", () => {
  const seats = before.seats.map((seat) => [seat.id, seat] as const)

  it("has the same seats", () => {
    const idsOf = (world: World) => world.seats.map(({ id }) => id).toSorted()
    expect(idsOf(innWorld)).toEqual(idsOf(before))
  })

  it.each(seats)(
    "has who sat in %s sit there, and get up again",
    (id, seat) => {
      const sits: Partial<Guest> = {
        ...{ plan: "sit", doing: "sitting", seat: id, place: seat.down },
      }
      const state = read(morning({ change: sits }))
      const now = innWorld.seats.find((each) => each.id === id)!
      expect(guestIn(state)).toMatchObject({ doing: "sitting", seat: id })
      expect(guestIn(state).place).toEqual(now.down)
      const end = untilSo(state, (state) => {
        const { doing, place } = guestIn(state)
        return doing === undefined && isFree(innWorld, place)
      }).at(-1)!
      expect(guestIn(end).doing).toBeUndefined()
    },
  )

  it("has who stood anywhere around them stand free, near by", () => {
    const stood = around().filter((place) => isFree(before, place))
    const game = morning()
    const moved = stood.filter((place) => {
      const [ann] = read({ ...game, players: [{ id: "ann", place }] }).players
      expect(isFree(innWorld, ann.place)).toBe(true)
      expect(distance(ann.place, place)).toBeLessThan(1.5 * TILE)
      return distance(ann.place, place) > 0
    })
    // Some stood where a seat is now, and all others stay where they were.
    expect(moved.length).toBeGreaterThan(0)
    for (const place of moved) expect(isFree(innWorld, place)).toBe(false)
  })

  it("has what lay anywhere around them lie where one sees it", () => {
    const id = "bag-room-1-3"
    const size = bagSizeOf(id, CONFIG)
    const game = morning()
    const lay = around().filter((spot) => !isUnder(before, spot))
    const moved = lay.filter((spot) => {
      const [x, y] = [spot.x - size.width / 2, spot.y - size.height / 2]
      const { bags } = read({
        ...game,
        bags: { [id]: { kind: "floor", x, y } },
      })
      const middle = middleOf({ ...(bags[id] as Place), ...size })
      expect(isUnder(innWorld, middle)).toBe(false)
      expect(distance(middle, spot)).toBeLessThan(1.5 * TILE)
      return distance(middle, spot) > 0
    })
    expect(moved.length).toBeGreaterThan(0)
    for (const spot of moved) expect(isUnder(innWorld, spot)).toBe(true)
  })
})
