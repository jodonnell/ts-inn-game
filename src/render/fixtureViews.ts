import { Mesh, type BufferGeometry, type Material } from "three"
import { wayToDesk } from "@/src/sim/beds"
import { jobsIn, toiletOf } from "@/src/sim/jobs"
import { binHoldsOf } from "@/src/sim/litter"
import { cupsHeld } from "@/src/sim/pot"
import type { GameState, Laundry, Whereabouts } from "@/src/sim/state"
import { suiteOf, type Fixture } from "@/src/sim/world"
import { areaOf } from "./areas"
import { blockedToilet, towelsOnRail, usedTowelsOnRail } from "./bathroom"
import { bagsIn, bagsInBigBin, rubbishIn } from "./bins"
import { coffeeMachine, cupsBoard } from "./coffee"
import type { conditionOf } from "./condition"
import type { Crowd } from "./crowd"
import { TOPS } from "./furniture"
import { join } from "@/src/shared/render/shapes"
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
  stage: Stage,
  map: string,
  makeLaptop: (name: string, own?: Material) => Mesh,
  isWorking: Crowd["isWorking"],
  conditionIn: typeof conditionOf,
) => {
  const { config, roomOf, materialOf, meshOf } = stage
  const { fixtures, bin, can, dumpster, furniture, rail } =
    stage.world.rooms[map]
  /** The guest room that this is, or that this is the bathroom of. */
  const suite = suiteOf(stage.world, map)
  const isBathroom = suite !== undefined && suite !== map
  const shown: ((state: GameState) => void)[] = []
  const addCoffeeMachine = (fixture: Fixture) => {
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
  fixtures.filter(({ type }) => type === "coffee").forEach(addCoffeeMachine)

  /** The laptop on the desk of a guest room, while somebody works at it. */
  const way = suite === map ? wayToDesk(stage.world, map) : undefined
  if (way) {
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
      addLevels(holds, shapeOf, kind, (state) =>
        binHoldsOf(state, config) === holds ? state.bins[map] : 0,
      )
    }
  }
  if (can) {
    const shapeOf = (count: number) =>
      bagsIn(areaOf(can, config), count, canHolds)
    addLevels(canHolds, shapeOf, "can", ({ cans }) => cans[map])
  }
  if (dumpster) {
    const { binHolds: most } = config.garbage
    const shapeOf = (count: number) =>
      bagsInBigBin(areaOf(dumpster, config), count, most)
    addLevels(
      ...([most, shapeOf, "dumpster"] as const),
      ({ dumpsters }) => dumpsters[map],
    )
  }

  /**
   * The towels on the rail of a guest room's bathroom, while they are nowhere else: clean, or used
   * and left by who has checked out.
   */
  if (isBathroom && rail) {
    const place = areaOf(rail, config)
    const name = `${map}: towels on the rail`
    const clean = meshOf(towelsOnRail(place), name, materialOf(map))
    const used = meshOf(
      ...([usedTowelsOnRail(place), `${name}, used`] as const),
      materialOf(map),
    )
    roomOf(map).group.add(clean, used)
    const towels = stage.world.rooms[suite].litter.filter(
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

  /** What shows that the toilet there is blocked, for who comes to look. */
  const toilet = isBathroom ? toiletOf(stage.world, suite) : undefined
  if (toilet) {
    const mesh = meshOf(
      join(blockedToilet(areaOf(toilet, config))),
      ...([`blocked toilet of ${suite}`, materialOf(map)] as const),
    )
    roomOf(map).group.add(mesh)
    shown.push((state) => {
      mesh.visible = jobsIn(stage.world, state, map, config).some(
        ({ type }) => type === "toilet",
      )
    })
  }

  /** The sheets and the towels on their shelves in the supply closet, one by one. */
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
