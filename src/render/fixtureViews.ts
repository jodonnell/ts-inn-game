import { Mesh, type BufferGeometry, type Material } from "three"
import { wayToDesk } from "@/src/sim/beds"
import { jobsIn, toiletOf } from "@/src/sim/jobs"
import { binHoldsOf } from "@/src/sim/litter"
import { cupsHeld } from "@/src/sim/pot"
import type { GameState, Laundry, Whereabouts } from "@/src/sim/state"
import type { Fixture } from "@/src/sim/world"
import { areaOf } from "./areas"
import { blockedToilet, towelsOnRail, usedTowelsOnRail } from "./bathroom"
import { bagsIn, bagsInBigBin, rubbishIn } from "./bins"
import { coffeeMachine, cupsBoard } from "./coffee"
import type { conditionOf } from "./condition"
import type { Crowd } from "./crowd"
import { TOPS } from "./furniture"
import { join } from "./shapes"
import { atDeskAt } from "./sitting"
import type { Stage } from "./stage"
import { stockOf } from "./supplies"
import { aged, seedOf } from "./wear"

/*
 * What stands in rooms and looks different by how it is used: coffee machines, laptops on
 * desks, bins, cans, the big bin, towel rails and the shelves of the supply closet.
 */

/** How far the middle of a laptop is ahead of the hips of who works at it. */
const LAPTOP_AHEAD = 0.4

/** How many ways the coffee machine looks that isn't empty. */
const LEVELS = 4

/** Builds all of it, and shows it as it is now. */
export const createFixtureViews = (
  { world, config, roomOf, materialOf, meshOf }: Stage,
  makeLaptop: (name: string, own?: Material) => Mesh,
  isWorking: Crowd["isWorking"],
  conditionIn: typeof conditionOf,
) => {
  const shown: ((state: GameState) => void)[] = []
  const addCoffeeMachine = (map: string, fixture: Fixture) => {
    const { id } = fixture
    const area = areaOf(fixture, config)
    const own = materialOf(map)
    const isOld = conditionIn(map).furniture === "worn"
    const shapeOf = (share: number) => {
      const shapes = coffeeMachine(area, share)
      return join(isOld ? aged(shapes, seedOf(area), { isOdd: false }) : shapes)
    }
    /** One for each quarter of its coffee that is left, from none on. */
    const looks = Array.from({ length: LEVELS + 1 }, (_, i) => {
      const left =
        i === 0 ? "empty" : i === LEVELS ? "full" : `${i} of ${LEVELS}`
      return meshOf(shapeOf(i / LEVELS), `${id}: ${left}`, own)
    })
    /** The board on it, for each number of cups that are left in either size of machine. */
    const boards = [config.coffee.holds, config.innShop.bigCoffeeMachine.holds]
      .flatMap((holds) =>
        Array.from({ length: holds }, (_, i) => ({ holds, left: i + 1 })),
      )
      .map(({ holds, left }) => ({
        ...{ holds, left },
        mesh: meshOf(
          join(cupsBoard(area, left, holds)),
          ...([`cups left: ${left} of ${holds}`, own] as const),
        ),
      }))
    roomOf(map).group.add(...looks, ...boards.map(({ mesh }) => mesh))
    shown.push((state) => {
      const { cups = 0 } = state.fixtures[id]
      const most = cupsHeld(state, config)
      boards.forEach(({ holds, left, mesh }) => {
        mesh.visible = holds === most && left === cups
      })
      const level = Math.ceil((LEVELS * cups) / most)
      looks.forEach((look, i) => {
        look.visible = i === level
      })
    })
  }
  for (const [map, { fixtures }] of Object.entries(world.rooms)) {
    fixtures
      .filter(({ type }) => type === "coffee")
      .forEach((machine) => addCoffeeMachine(map, machine))
  }

  /** The laptop on the desk of each guest room, while somebody works at it. */
  for (const map of Object.keys(world.guestRooms)) {
    const way = wayToDesk(world, map)
    if (!way) continue
    const laptop = makeLaptop(`${map}: laptop`, materialOf(map))
    const { hip } = atDeskAt(way.down, { seconds: 0, isCalm: true }, config)
    laptop.position.set(
      ...([hip.x - LAPTOP_AHEAD, TOPS["writing-desk"], hip.z] as const),
    )
    roomOf(map).group.add(laptop)
    shown.push(({ guests }) => {
      laptop.visible = guests.some(
        ({ id, room }) => room === map && isWorking(id),
      )
    })
  }

  /** What a bin holds, a mesh for each number of things in it. */
  const addLevels = (
    map: string,
    most: number,
    shapeOf: (count: number) => BufferGeometry,
    kind: "bin" | "bigger bin" | "can" | "dumpster",
    countIn: (state: GameState) => number,
  ) => {
    const levels = Array.from({ length: most }, (_, index) =>
      meshOf(
        shapeOf(index + 1),
        `${map}: ${index + 1} in the ${kind}`,
        materialOf(map),
      ),
    )
    roomOf(map).group.add(...levels)
    shown.push((state) => {
      const count = countIn(state)
      levels.forEach((level, index) => {
        level.visible = count === index + 1
      })
    })
  }
  for (const [map, { bin, can, dumpster }] of Object.entries(world.rooms)) {
    const { binHolds, canHolds, innShop } = config
    if (bin) {
      // As much fills a bigger one less.
      const sizes = {
        bin: binHolds,
        "bigger bin": innShop.biggerBins.holds,
      }
      for (const kind of ["bin", "bigger bin"] as const) {
        const holds = sizes[kind]
        const shapeOf = (count: number) =>
          rubbishIn(areaOf(bin, config), count, holds)
        addLevels(map, holds, shapeOf, kind, (state) =>
          binHoldsOf(state, config) === holds ? state.bins[map] : 0,
        )
      }
    }
    if (can) {
      const shapeOf = (count: number) =>
        bagsIn(areaOf(can, config), count, canHolds)
      addLevels(map, canHolds, shapeOf, "can", ({ cans }) => cans[map])
    }
    if (dumpster) {
      const { binHolds: most } = config.garbage
      const shapeOf = (count: number) =>
        bagsInBigBin(areaOf(dumpster, config), count, most)
      addLevels(
        ...([map, most, shapeOf, "dumpster"] as const),
        ({ dumpsters }) => dumpsters[map],
      )
    }
  }

  /**
   * The towels on each guest room's rail, while they are nowhere else: clean, or used
   * and left by who has checked out.
   */
  for (const [map, { bathroom }] of Object.entries(world.guestRooms)) {
    const rail = bathroom === undefined ? undefined : world.rooms[bathroom].rail
    if (bathroom === undefined || !rail) continue
    const place = areaOf(rail, config)
    const name = `${bathroom}: towels on the rail`
    const clean = meshOf(towelsOnRail(place), name, materialOf(bathroom))
    const used = meshOf(
      ...([usedTowelsOnRail(place), `${name}, used`] as const),
      materialOf(bathroom),
    )
    roomOf(bathroom).group.add(clean, used)
    const towels = world.rooms[map].litter.filter(
      ({ kind }) => kind === "towels",
    )
    const areAll = (
      { litter }: Pick<GameState, "litter">,
      wanted: Whereabouts["kind"],
    ) => towels.every(({ id }) => litter[id].kind === wanted)
    shown.push((state) => {
      clean.visible = areAll(state, "putAway")
      used.visible = areAll(state, "used")
    })
  }

  /** What shows that the toilet of a guest room is blocked, for who comes to look. */
  for (const [room, { bathroom }] of Object.entries(world.guestRooms)) {
    const place = toiletOf(world, room)
    if (bathroom === undefined || !place) continue
    const mesh = meshOf(
      join(blockedToilet(areaOf(place, config))),
      ...([`blocked toilet of ${room}`, materialOf(bathroom)] as const),
    )
    roomOf(bathroom).group.add(mesh)
    shown.push((state) => {
      mesh.visible = jobsIn(world, state, bathroom, config).some(
        ({ type }) => type === "toilet",
      )
    })
  }

  /** The sheets and the towels on their shelves in the supply closet, one by one. */
  for (const [map, { furniture }] of Object.entries(world.rooms))
    for (const [kind, name, countIn] of [
      ["linens", "sheets", ({ sheets }: Laundry) => sheets],
      ["towels", "towels", ({ towels }: Laundry) => towels],
    ] as const) {
      const shelves = furniture.find((piece) => piece.kind === kind)
      if (!shelves) continue
      const stock = stockOf(kind, areaOf(shelves, config)).map((shape, i) =>
        meshOf(shape, `${name} on the shelf, ${i + 1}`, materialOf(map)),
      )
      roomOf(map).group.add(...stock)
      shown.push(({ laundry }) => {
        stock.forEach((mesh, i) => {
          mesh.visible = i < countIn(laundry)
        })
      })
    }

  return (state: GameState) => shown.forEach((showEach) => showEach(state))
}
