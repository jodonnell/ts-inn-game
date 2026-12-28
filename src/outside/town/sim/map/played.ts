import { RESCUED, type Danger, type TownMap, type TownThing } from "../place"
import { middleOf } from "@/src/shared/sim/places"
import type { Piece } from "./kinds"
import { placeAt } from "./places"
import type { Plan } from "./plan"
import { isLow, openTown, pointOf, rectOf, wallsOf, type Town } from "./town"

/*
 * A town as the loop of the nights wants it: see place.ts. Every door is open, as what
 * people at the inn speak of has to be found on any night.
 */

const TILE = 3200

/** So far to the east of a pump one stands to use it. */
const BESIDE = 0.5

const dangerOf = (danger: number) => Math.min(4, Math.max(1, danger)) as Danger

const wallsIn = ({ houses }: Plan): readonly TownThing[] =>
  houses.flatMap((house) =>
    (house.isShut ? [house] : wallsOf(house)).map(
      (piece: Piece & Readonly<{ glass?: true }>) => ({
        ...{ ...rectOf(piece), kind: "wall" },
        ...(piece.glass && { glass: true as const }),
      }),
    ),
  )

const buildingsIn = ({ houses }: Plan): TownMap["buildings"] =>
  houses
    .filter(({ isShut, isRoof }) => !isShut && !isRoof)
    .map((house) => ({
      ...{ id: house.id, area: rectOf(house) },
      doorways: house.openings
        .filter(({ is }) => is === "door")
        .map(({ side, at, wide }) => {
          const { x, y, width, depth } = house
          return rectOf(
            side === "north" || side === "south"
              ? {
                  ...{ x: x + at, y: side === "north" ? y : y + depth - 1 },
                  ...{ width: wide, depth: 1 },
                }
              : {
                  ...{ x: side === "west" ? x : x + width - 1, y: y + at },
                  ...{ width: 1, depth: wide },
                },
          )
        }),
    }))

/** The town of a plan as it is played, and as it is drawn. */
export const playedOn = (
  plan: Plan,
): Readonly<{ map: TownMap; town: Town }> => {
  const town = openTown(plan)
  const { id, places, always, whenNeeded } = plan
  const byId = new Map(
    town.things.map((thing) => [`${thing.kind} ${thing.x} ${thing.y}`, thing]),
  )
  const pumps = town.things
    .filter(({ kind }) => kind === "fuelPump")
    .map((pump) => {
      const { kind, x, y, width, depth } = pump
      return {
        ...{ ...rectOf(pump), id: `${kind} ${x} ${y}` },
        noise: pointOf({ x: x + width + BESIDE, y: y + depth / 2 }),
      }
    })
  const cars = town.fillers.map(({ id, cap }) => ({
    ...{ ...rectOf(byId.get(id)!), id, cap },
  }))
  const map: TownMap = {
    ...(id && { id }),
    size: town.arena.size,
    // Its own scene draws it, by the plan that this is made of.
    grounds: [],
    things: [
      ...wallsIn(plan),
      ...plan.solids.map((piece) => ({ ...rectOf(piece), kind: "wall" })),
      ...plan.water.map((piece) => ({
        ...{ ...rectOf(piece), kind: "water", low: true as const },
      })),
      ...town.things.map((thing) => ({
        ...rectOf(thing),
        kind: thing.kind,
        ...(isLow(thing) && { low: true as const }),
      })),
    ],
    buildings: buildingsIn(plan),
    spots: town.finds.map(({ id, good }) => {
      const thing = byId.get(id)!
      return {
        ...rectOf(thing),
        ...{ id, kind: thing.kind, worth: dangerOf(good) },
        ...(Object.hasOwn(always, id) && { always: always[id] }),
        ...(Object.hasOwn(whenNeeded, id) && { whenNeeded: whenNeeded[id] }),
      }
    }),
    ...(pumps.length > 0 && { pumps }),
    ...(cars.length > 0 && { cars }),
    dens: town.posts.map(({ x, y, sits }) => ({
      // Who sits stays there until something stirs them.
      ...{ x, y, wanders: sits ? 0 : 2.5 * TILE },
      ...(sits && { sits }),
      danger: dangerOf(
        placeAt(places, { x: x / TILE, y: y / TILE })?.danger ?? 1,
      ),
    })),
    parts: places.map(({ id, area, danger }) => ({
      ...{ id, area: rectOf(area), danger: dangerOf(danger) },
    })),
    people: Object.fromEntries(
      RESCUED.map((who) => [who, pointOf(plan.people[who])]),
    ) as TownMap["people"],
    home: { door: rectOf(plan.door), starts: town.arena.starts },
    lamps: town.things
      .filter(({ kind }) => kind === "lamp" || kind === "lotLamp")
      .map((lamp) => ({ ...middleOf(rectOf(lamp)), up: 2.6 })),
  }
  return { map, town }
}
