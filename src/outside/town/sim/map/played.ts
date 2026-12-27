import type { Danger, LootId, TownMap, TownThing } from "../place"
import type { Point } from "@/src/shared/sim/places"
import { HOUSES } from "./houses"
import type { Piece } from "./kinds"
import { DOORSTEP, WATER, WINGS } from "./lakeside"
import { PLACES, placeAt } from "./places"
import { isLow, openTown, rectOf, wallsOf } from "./town"

/*
 * The town as the loop of the nights wants it: see place.ts. Every door is open, as what
 * people at the inn speak of has to be found on any night.
 */

const TILE = 3200
const at = (x: number, y: number): Point => ({
  ...{ x: Math.round(x * TILE), y: Math.round(y * TILE) },
})
const area = (x: number, y: number, width: number, depth: number) =>
  rectOf({ x, y, width, depth })

export const playedTown = openTown()

/** What is there until somebody has brought it home, by the id of what it is in. */
const ALWAYS: Readonly<Record<string, LootId>> = {
  // The chemist's stock, behind the shop
  "shelf 66.4 67.4": "medicine",
  // The bakehouse
  "sack 64.4 55.8": "flour",
  // Where the film is shown from
  "shelf 76.6 42": "trophy",
  // The Grand Hotel's larder
  "cupboard 20 5.4": "painting",
}

const dangerOf = (danger: number) => Math.min(4, Math.max(1, danger)) as Danger

const walls: readonly TownThing[] = HOUSES.flatMap((house) =>
  (house.isShut ? [house] : wallsOf(house)).map(
    (piece: Piece & Readonly<{ glass?: true }>) => ({
      ...{ ...rectOf(piece), kind: "wall" },
      ...(piece.glass && { glass: true as const }),
    }),
  ),
)
const things: readonly TownThing[] = playedTown.things.map((thing) => ({
  ...rectOf(thing),
  kind: thing.kind,
  ...(isLow(thing) && { low: true as const }),
}))

const byId = new Map(
  playedTown.things.map((thing) => [
    `${thing.kind} ${thing.x} ${thing.y}`,
    thing,
  ]),
)

export const PLAYED: TownMap = {
  size: playedTown.arena.size,
  // Its own scene draws it, by the map that this is made of.
  grounds: [],
  things: [
    ...walls,
    ...WINGS.map((wing) => ({ ...rectOf(wing), kind: "wall" })),
    ...WATER.map((water) => ({
      ...{ ...rectOf(water), kind: "water", low: true as const },
    })),
    ...things,
  ],
  buildings: HOUSES.filter(({ isShut }) => !isShut).map((house) => ({
    ...{ id: house.id, area: rectOf(house) },
    doorways: house.openings
      .filter(({ is }) => is === "door")
      .map(({ side, at: along, wide }) => {
        const { x, y, width, depth } = house
        if (side === "north" || side === "south")
          return area(x + along, side === "north" ? y : y + depth - 1, wide, 1)
        return area(side === "west" ? x : x + width - 1, y + along, 1, wide)
      }),
  })),
  spots: playedTown.finds.map(({ id, good }) => {
    const thing = byId.get(id)!
    return {
      ...rectOf(thing),
      ...{ id, kind: thing.kind, worth: dangerOf(good) },
      ...(Object.hasOwn(ALWAYS, id) && { always: ALWAYS[id] }),
    }
  }),
  dens: playedTown.posts.map(({ x, y }) => ({
    ...{ x, y, wanders: 2.5 * TILE },
    danger: dangerOf(placeAt({ x: x / TILE, y: y / TILE })?.danger ?? 1),
  })),
  parts: PLACES.map(({ id, area: piece, danger }) => ({
    ...{ id, area: rectOf(piece), danger: dangerOf(danger) },
  })),
  people: { baker: at(59, 56) },
  home: {
    door: rectOf(DOORSTEP),
    starts: playedTown.arena.starts,
  },
  lamps: playedTown.things
    .filter(({ kind }) => kind === "lamp" || kind === "lotLamp")
    .map(({ x, y, width, depth }) => ({
      ...at(x + width / 2, y + depth / 2),
      up: 2.6,
    })),
}
