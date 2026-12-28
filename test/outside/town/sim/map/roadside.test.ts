import { describe, expect, it } from "vitest"
import { NIGHTS, townOn, wallsOf } from "@/src/outside/town/sim/map/town"
import type { Opening, Piece } from "@/src/outside/town/sim/map/kinds"
import {
  DRIVE,
  FOREST,
  MILL_ROAD,
  PATHS,
} from "@/src/outside/town/sim/map/forest"
import { EXTENT, HIGHWAY } from "@/src/outside/town/sim/map/lakeside"
import { ROADSIDE } from "@/src/outside/town/sim/map/roadside"
import { OLD_TOWN } from "@/src/outside/town/sim/map/oldTown"
import { isInPiece, placeAt } from "@/src/outside/town/sim/map/places"
import { mapOf, playedTownOf, TOWN } from "@/src/outside/town/sim/theMap"
import { hummingIn } from "@/src/outside/town/ui/humming"
import { RESCUED } from "@/src/outside/town/sim/place"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { arenasOf } from "@/src/outside/town/sim/arenas"
import { spotBeside } from "@/src/outside/town/sim/searching"
import { along, meets } from "@/src/outside/combat/sim/yard/geometry"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { wayRound } from "@/src/outside/combat/sim/yard/paths"
import { spotsWithin } from "@/src/outside/town/sim/nearHome"
import { WARES } from "@/src/outside/town/sim/gives"
import { street } from "../field"
import { TILE, walkedFrom, walks } from "./walking"

/* What the map of the diner and the gas station has to be. What any map has to is in theMap.test.ts. */

const { radius, speed } = YARD.fighter
const units = ({ x, y }: Readonly<{ x: number; y: number }>) => ({
  x: Math.round(x * TILE),
  y: Math.round(y * TILE),
})
const town = playedTownOf()
const { arena } = town
const [start] = arena.starts
const reach = walkedFrom(arena, start, radius)
const houseOf = (id: string) => ROADSIDE.houses.find((each) => each.id === id)!
const overlap = (one: Piece, other: Piece) =>
  one.x < other.x + other.width - 0.001 &&
  other.x < one.x + one.width - 0.001 &&
  one.y < other.y + other.depth - 0.001 &&
  other.y < one.y + one.depth - 0.001
const before = (house: Piece, { side, at, wide }: Opening, out: number) => {
  const by = at + wide / 2
  return units(
    {
      north: { x: house.x + by, y: house.y - out },
      south: { x: house.x + by, y: house.y + house.depth + out },
      west: { x: house.x - out, y: house.y + by },
      east: { x: house.x + house.width + out, y: house.y + by },
    }[side],
  )
}
const doorsOf = (id: string) =>
  houseOf(id).openings.filter(({ is }) => is === "door")
const tilesPerSecond = (speed * RAID.paces.walks * 20) / 100 / TILE

describe("the roadside town", () => {
  it("has pumps that one gets to, and hears from where one stands", () => {
    const { pumps = [] } = TOWN
    expect(pumps.length).toBeGreaterThan(1)
    for (const { noise } of pumps) expect(reach.isReached(noise)).toBe(true)
    expect(mapOf("old").pumps).toBeUndefined()
  })

  it("is the one that is played, unless the old one is asked for", () => {
    expect(TOWN).toBe(mapOf())
    expect(TOWN.size.width).toBe(ROADSIDE.size.width * TILE)
    expect(mapOf("old").size.width).toBe(OLD_TOWN.size.width * TILE)
    for (const [map, plan] of [
      [undefined, ROADSIDE],
      ["old", OLD_TOWN],
    ] as const)
      expect(townOn(NIGHTS + 1, map).plan).toBe(plan)
  })

  it("is much smaller than the old one", () => {
    expect(ROADSIDE.houses.length).toBeLessThan(OLD_TOWN.houses.length / 3)
  })

  const middleOf = ({ x, y, width, depth }: Piece) => ({
    ...{ x: (x + width / 2) * TILE, y: (y + depth / 2) * TILE },
  })
  const firsBetween = (one: Piece, other: Piece) =>
    town.things.filter(
      (thing) =>
        thing.kind === "pine" &&
        meets(
          middleOf(one),
          middleOf(other),
          [
            {
              ...{ x: thing.x * TILE, y: thing.y * TILE },
              ...{ width: thing.width * TILE, height: thing.depth * TILE },
            },
          ],
          TILE,
        ) !== null,
    )

  it("has each building by itself, with forest between it and the next", () => {
    const [diner, station] = ["diner", "gasStation"].map(houseOf)
    // The inn, at its front door
    const inn = ROADSIDE.door
    const { far: sight } = RAID.sight
    for (const [one, other] of [
      [diner, station],
      [diner, inn],
      [station, inn],
    ]) {
      const [a, b] = [middleOf(one), middleOf(other)]
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(sight)
    }
    expect(firsBetween(diner, station).length).toBeGreaterThan(3)
  })

  it("has a way through the trees from behind the diner to behind the station", () => {
    const ways = (["dinerAlley", "camp", "scrapyard"] as const).map(
      (id) => ROADSIDE.places.find((place) => place.id === id)!.at,
    )
    // Without the highway, and the lots at it
    const road = ROADSIDE.places.find(({ id }) => id === "highway")!.area
    const shut = {
      ...{ x: 0, y: (road.y - 14) * TILE },
      ...{ width: ROADSIDE.size.width * TILE, height: 14 * TILE },
    }
    const [from, ...others] = ways.map(({ x, y }) => ({
      ...{ x: x * TILE, y: y * TILE },
    }))
    const through = walkedFrom(
      { ...arena, things: [...arena.things, shut] },
      from,
      radius,
    )
    for (const at of others) expect.soft(through.isReached(at)).toBe(true)
  })

  it("has an ambulance some way beyond the diner, where nobody waits", () => {
    const { at } = ROADSIDE.places.find(({ id }) => id === "ambulance")!
    const it = { x: at.x * TILE, y: at.y * TILE }
    const [far, ...doors] = [
      it,
      ...doorsOf("diner").map((door) => before(houseOf("diner"), door, 0.7)),
    ].map((each) => reach.farTo(each))
    for (const door of doors) expect(far).toBeGreaterThan(door)
    for (const { x, y } of TOWN.dens)
      expect(Math.hypot(x - it.x, y - it.y)).toBeGreaterThan(10 * TILE)
    const [diner] = ["diner"].map(houseOf)
    expect(
      firsBetween(diner, { ...at, width: 0, depth: 0 }).length,
    ).toBeGreaterThan(0)
  })

  it("has loggers' houses further on, for who has a filter, and nobody else", () => {
    const [ambulance, yard] = (["ambulance", "loggers"] as const).map((id) => {
      const { at } = ROADSIDE.places.find((place) => place.id === id)!
      return reach.farTo(units(at))
    })
    const [door] = doorsOf("bunkhouse")
    const inside = reach.farTo(before(houseOf("bunkhouse"), door, -1))
    expect(yard).toBeGreaterThan(ambulance)
    expect(inside).toBeGreaterThan(yard)
    // To and fro, by who takes care not to be heard
    const takes = ((2 * inside) / tilesPerSecond) * 20
    expect(takes).toBeGreaterThan(NIGHT.clock.most)
    expect(takes).toBeLessThan(0.9 * WARES.filter.outdoors)
    // Some of them are still about.
    const { x, y, width, depth } = houseOf("bunkhouse")
    const near = TOWN.dens.filter((den) =>
      isInPiece(
        { x: x - 9, y: y - 3, width: width + 9, depth: depth + 16 },
        { x: den.x / TILE, y: den.y / TILE },
      ),
    )
    expect(near.length).toBeGreaterThan(1)
  })

  it("has medicine there for who comes with a first filter, or runs", () => {
    const isIn = (steps: number, pace: "walks" | "runs") =>
      spotsWithin(TOWN, (steps * RAID.paces[pace]) / 100).some(
        ({ whenNeeded }) => whenNeeded,
      )
    const { most } = NIGHT.clock
    expect(isIn(most, "walks")).toBe(false)
    // With some seconds left to look for it
    expect(isIn(most - 6 * 20, "runs")).toBe(true)
    expect(isIn(0.8 * WARES.filter.outdoors, "walks")).toBe(true)
  })

  it("has the inn by the lake right where its forest ends", () => {
    const { lakeside, size } = ROADSIDE
    expect(lakeside).toEqual({ x: 0, y: FOREST.depth })
    expect(size.depth).toBe(FOREST.depth + EXTENT.depth)
    // One and the same ground goes on under both.
    const under = (y: number) =>
      ROADSIDE.ground.find(
        (each) => each.width === size.width && isInPiece(each, { x: 5, y }),
      )?.is
    expect(under(lakeside.y + 20)).toBe(under(lakeside.y - 20))
  })

  it("has nothing in the way where the roads and paths come down to the highway", () => {
    const { y } = ROADSIDE.lakeside
    for (const way of [MILL_ROAD, DRIVE, PATHS.down]) {
      const mouth = { ...way, y: y - 1.6, depth: HIGHWAY.y + 2 }
      const inIt = ROADSIDE.things.filter((thing) => overlap(thing, mouth))
      expect(inIt.map(({ kind }) => kind)).toEqual([])
    }
  })

  it("has nothing that stands in something else", () => {
    const all = [
      ...town.things,
      ...ROADSIDE.houses.flatMap((house) =>
        house.isShut
          ? [{ ...house, kind: house.id }]
          : wallsOf(house).map((wall) => ({
              ...wall,
              kind: `${house.id} wall`,
            })),
      ),
    ]
    all.forEach((one, i) => {
      for (const other of all.slice(i + 1)) {
        if (one.kind.endsWith("wall") && other.kind.endsWith("wall")) continue
        expect
          .soft(
            overlap(one, other),
            `${one.kind} ${one.x} ${one.y} in ${other.kind} ${other.x} ${other.y}`,
          )
          .toBe(false)
      }
    })
  })

  it("lets one straight through every door", () => {
    for (const id of ["diner", "gasStation", "workshop", "bunkhouse"])
      for (const door of doorsOf(id)) {
        const [out, into] = [0.7, -1].map((by) => before(houseOf(id), door, by))
        const name = `${id} ${door.side}`
        expect.soft(reach.isReached(out), name).toBe(true)
        expect.soft(reach.isReached(into), name).toBe(true)
        expect.soft(meets(out, into, arena.things, radius), name).toBeNull()
      }
  })

  it("is closed on all sides", () => {
    const { width, depth } = ROADSIDE.size
    for (const { x, y } of reach.all()) {
      const [atX, atY] = [x / TILE, y / TILE]
      expect(Math.min(atX, atY, width - atX, depth - atY)).toBeGreaterThan(1)
    }
  })

  it("has two ways at least into the diner and the station, by doors on two sides", () => {
    for (const id of ["diner", "gasStation"]) {
      const doors = doorsOf(id)
      expect(new Set(doors.map(({ side }) => side)).size).toBeGreaterThan(1)
      // Whichever is shut, one still gets in.
      for (const shut of doors) {
        const { x, y } = before(houseOf(id), shut, 0)
        const wall = {
          ...{ x: x - 1.6 * TILE, y: y - 0.3 * TILE },
          ...{ width: 3.2 * TILE, height: 0.6 * TILE },
        }
        const things = [...arena.things, wall]
        const other = walkedFrom({ ...arena, things }, start, radius)
        for (const door of doors)
          expect
            .soft(other.isReached(before(houseOf(id), door, -1.2)), id)
            .toBe(true)
      }
    }
  })

  it("takes less than a minute from the inn's door to either, but isn't next to it", () => {
    for (const id of ["diner", "gasStation"])
      for (const door of doorsOf(id)) {
        const far = reach.farTo(before(houseOf(id), door, 0.7))
        expect(far / tilesPerSecond).toBeLessThan(60)
        expect(far).toBeGreaterThan(15)
      }
  })

  it("has a workshop on the way to the diner, soon reached, but not seen from the inn", () => {
    const [toWorkshop, toDiner] = ["workshop", "diner"].map((id) => {
      const house = houseOf(id)
      const all = doorsOf(id).map((door) =>
        reach.farTo(before(house, door, -1)),
      )
      return Math.min(...all)
    })
    expect(toWorkshop / tilesPerSecond).toBeLessThan(40)
    expect(toWorkshop).toBeLessThan(toDiner / 1.5)
    const { x, y } = middleOf(houseOf("workshop"))
    expect(Math.hypot(x - start.x, y - start.y)).toBeGreaterThan(RAID.sight.far)
  })

  it("is full of who sits in the diner, whom one can see through its windows", () => {
    const { x, y, width, depth } = houseOf("diner")
    const sitting = TOWN.dens.filter(({ sits }) => sits && sits.does !== "busy")
    expect(sitting.length).toBeGreaterThanOrEqual(8)
    for (const den of sitting)
      expect(
        isInPiece({ x, y, width, depth }, { x: den.x / TILE, y: den.y / TILE }),
      ).toBe(true)
    const outside = reach.all().filter((at) => at.y > (y + depth) * TILE)
    const seen = sitting.filter((den) =>
      outside.some(
        (at) =>
          Math.hypot(at.x - den.x, at.y - den.y) < RAID.sight.far &&
          meets(at, den, arena.sight!) === null,
      ),
    )
    expect(seen.length).toBeGreaterThanOrEqual(sitting.length / 2)
  })

  it("lets who sits get up, and get to anywhere", () => {
    const { ways } = arenasOf(TOWN)
    const body = YARD.foes.runner.radius
    for (const den of TOWN.dens) {
      const steps = walks(
        ...([ways, den, start] as const),
        (now) => along(wayRound(ways, now, start, body), 1000),
        ...([body, 600] as const),
      )
      expect.soft(steps, `${den.x / TILE} ${den.y / TILE}`).not.toBeNull()
    }
  })

  it("has the armorer shut in the workshop", () => {
    const { armorer } = ROADSIDE.people
    expect(isInPiece(houseOf("workshop"), armorer)).toBe(true)
  })

  it("has whoever comes after the baker further from the inn, each more than the last", () => {
    const [, ...others] = RESCUED
    const far = others.map((who) => reach.farTo(units(ROADSIDE.people[who])))
    expect(far).toEqual(far.toSorted((one, other) => one - other))
    // To and fro, by who takes care not to be heard
    const { outdoors } = WARES.filter
    for (const [i, each] of far.entries())
      expect(((2 * each) / tilesPerSecond) * 20, others[i]).toBeLessThan(
        0.95 * outdoors,
      )
  })

  it("keeps the baker, flour and the most food in the diner, at the back", () => {
    const diner = houseOf("diner")
    const { baker } = ROADSIDE.people
    expect(isInPiece(diner, baker)).toBe(true)
    const inDiner = (what: string) =>
      TOWN.spots.filter(
        (spot) =>
          spot.always === what &&
          isInPiece(diner, { x: spot.x / TILE, y: spot.y / TILE }),
      )
    expect(inDiner("flour").length).toBe(1)
    expect(inDiner("food").length).toBeGreaterThan(1)
    expect(TOWN.spots.filter(({ always }) => always === "food")).toEqual(
      inDiner("food"),
    )
  })

  it("keeps water in the shop of the gas station, in more than one place", () => {
    const station = houseOf("gasStation")
    const water = TOWN.spots.filter(({ always }) => always === "water")
    expect(water.length).toBeGreaterThan(1)
    for (const { x, y } of water)
      expect(isInPiece(station, { x: x / TILE, y: y / TILE })).toBe(true)
  })

  it("lets each be searched from where one stands to look", () => {
    const { ann } = street(["ann"], TOWN).yard.fighters
    const night = { lies: {}, uncovered: {} }
    for (const [i, { id, from }] of town.finds.entries()) {
      const map = { ...TOWN, spots: [TOWN.spots[i]] }
      expect.soft(spotBeside(map, night, { ...ann, ...from })?.id, id).toBe(id)
    }
  })

  it("has a name for wherever one can walk", () => {
    for (const { x, y } of reach.all())
      expect(
        placeAt(ROADSIDE.places, { x: x / TILE, y: y / TILE }),
        `${x / TILE} ${y / TILE}`,
      ).toBeDefined()
  })
})

describe("what is heard of the places", () => {
  it("comes from where they are, and from the pump only while it runs", () => {
    const { night } = street(["ann"], TOWN)
    const whats = (all: ReturnType<typeof hummingIn>) =>
      all.map(({ what }) => what)
    const still = hummingIn(undefined, night)
    expect(whats(still)).toEqual(
      expect.arrayContaining(["neon", "jukebox", "tubes"]),
    )
    for (const { x, z } of still) {
      const near = ["diner", "canopy"].map(houseOf).some((house) =>
        isInPiece(
          {
            ...{ x: house.x - 1, y: house.y - 1 },
            ...{ width: house.width + 2, depth: house.depth + 2 },
          },
          { x, y: z },
        ),
      )
      expect(near).toBe(true)
    }
    const pump = { at: TOWN.pumps![0].id, ran: 1 }
    expect(whats(hummingIn(undefined, { ...night, pump }))).toContain("pump")
    const full = { ...pump, ran: NIGHT.pump.takes }
    expect(whats(hummingIn(undefined, { ...night, pump: full }))).toEqual(
      whats(still),
    )
    expect(hummingIn("old", night)).toEqual([])
  })
})

it("has no fir before a sign that is to be read", () => {
  const signs = ROADSIDE.things.filter(({ kind }) =>
    ["carvedSign", "arrowSign"].includes(kind),
  )
  expect(signs.length).toBe(2)
  for (const sign of signs)
    for (const { kind, x, y } of ROADSIDE.things)
      if (kind === "pine")
        expect(
          y > sign.y && y < sign.y + 4 && x > sign.x && x < sign.x + 6,
        ).toBe(false)
})

it("has no fir before the truck on the highway, whose light one goes by", () => {
  const highway = ROADSIDE.places.find(({ id }) => id === "highway")!.area
  const truck = ROADSIDE.things.find(
    (each) => each.kind === "truckCab" && isInPiece(highway, each),
  )!
  const nose = { x: truck.x + truck.width, y: truck.y + truck.depth }
  for (const { kind, x, y } of ROADSIDE.things)
    if (kind === "pine")
      expect(
        x > nose.x - 2 && x < nose.x + 5 && y > truck.y && y < nose.y + 4,
      ).toBe(false)
})
