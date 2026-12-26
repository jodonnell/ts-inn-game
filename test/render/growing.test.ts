import {
  Box3,
  BufferGeometry,
  Mesh,
  MeshBasicMaterial,
  PointLight,
  ShaderMaterial,
  SkinnedMesh,
  type Material,
  Vector3,
  type Object3D,
} from "three"
import { beforeAll, describe, expect, it } from "vitest"
import { areaOf, inset } from "@/src/render/areas"
import { createInnScene, type InnScene } from "@/src/render/innScene"
import { buildingRoom } from "@/src/render/room"
import { sharedWalls } from "@/src/render/walls"
import { MINUTES_PER_DAY } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { trayIdsOf } from "@/src/sim/cooking"
import { CHEF } from "@/src/sim/hiring"
import { spotOnPass } from "@/src/sim/pass"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { roomAt, type Rect, type RoomMap, type World } from "@/src/sim/world"
import {
  DAY_OPENED,
  grownInn,
  grownState,
  innWithWing,
  wing,
} from "../sim/grownInn"
import { ordered, play } from "../sim/chefsMorning"
import { tallInn, tallState } from "../sim/tallInn"
import { partsIn, seenIn } from "./partsOfInn"
import { shadersOf } from "./shadersOf"
import { find, guestAt } from "./shownInn"
import { still } from "./still"

/*
 * The inn as it is drawn when it grows in the middle of a game: see wings.ts in src/sim.
 */

/** Shaders are made for so many. */
const lampsIn = (scene: Object3D) => {
  let count = 0
  scene.traverse((object) => {
    if (object instanceof PointLight) count += 1
  })
  return count
}

describe("the lamps of the inn", () => {
  it("are from the start as many as it needs with all its wings", () => {
    const [before, after] = [innWorld, tallInn].map((world) =>
      lampsIn(createInnScene(world).scene),
    )
    expect(before).toBeGreaterThanOrEqual(after)
  })
})

/** Somebody in the middle of a room. */
const inRoom = (world: World, state: GameState, room: string): GameState => {
  const [{ x, y, width, height }] = world.rooms[room].floors
  const place = { x: x + Math.round(width / 2), y: y + Math.round(height / 2) }
  return { ...state, players: [{ id: "ann", place }] }
}
const texts = (world: World) =>
  new Set(Object.values(world.rooms).map((room) => JSON.stringify(room)))
/** Whether a thing is in a room or in its walls. The light in the air is where its shader has it. */
const isAbout = ({ floors }: RoomMap, thing: Mesh) => {
  if (thing.material instanceof ShaderMaterial) return true
  const { x, z } = new Box3().setFromObject(thing).getCenter(new Vector3())
  return floors.some((floor) => {
    const area = inset(areaOf(floor, CONFIG), -1)
    const [right, down] = [x - area.x, z - area.z]
    return right >= 0 && right <= area.width && down >= 0 && down <= area.depth
  })
}
const before = innWithWing(DAY_OPENED, DAY_OPENED)

describe.each([
  {
    what: "a wing",
    from: innWorld,
    state: before,
    to: grownInn,
    then: grownState,
  },
  {
    what: "a floor",
    from: grownInn,
    state: grownState,
    to: tallInn,
    then: tallState,
  },
])("the inn as it grows by $what", ({ from, state, to, then }) => {
  const lobby = roomAt(from, from.desk)
  let inn: InnScene
  /** All that is ever seen of it like this */
  let meshes: readonly Mesh[]
  let shaders: ReadonlySet<string>
  let parts: ReturnType<typeof partsIn>
  beforeAll(() => {
    inn = createInnScene(from)
    const found = new Set<Mesh>()
    for (const room of Object.keys(from.rooms)) {
      inn.show(still(inRoom(from, state, room)), "ann")
      inn.scene.updateMatrixWorld()
      inn.scene.traverseVisible((each) => {
        if (each instanceof Mesh) found.add(each)
      })
    }
    meshes = [...found]
    parts = partsIn(inn.scene)
    shaders = shadersOf(inn.scene)
    inn.growTo(to)
    inn.show(still(inRoom(to, then, lobby)), "ann")
  })

  it("makes nothing again in the rooms that stay as they are", () => {
    const now = new Set<Object3D>()
    inn.scene.traverse((each) => now.add(each))
    const gone = meshes.filter((mesh) => !now.has(mesh))
    expect(gone.length).toBeGreaterThan(0)
    // Another door in a room makes it another one.
    const changed = Object.values(from.rooms).filter(
      (room) => !texts(to).has(JSON.stringify(room)),
    )
    expect(changed.length).toBeLessThan(4)
    for (const mesh of gone) {
      const isInOne = changed.some((room) => isAbout(room, mesh))
      expect(isInOne, mesh.name).toBe(true)
    }
    // So most of its shapes and materials are those that it had.
    const left = partsIn(inn.scene)
    const lost = [...parts].filter((part) => !left.has(part))
    expect(lost.length / parts.size).toBeLessThan(0.2)
  })

  it("needs no shader that it didn't have", () => {
    const anew = [...shadersOf(inn.scene)].filter((each) => !shaders.has(each))
    expect(anew.length).toBe(0)
  })

  it("is the same in each room as if it had been built so", () => {
    const built = createInnScene(to)
    for (const room of Object.keys(to.rooms)) {
      const [grown, other] = [inn, built].map((each) => {
        each.show(still(inRoom(to, then, room)), "ann")
        return seenIn(each.scene)
      })
      expect(other.length).toBeGreaterThan(5)
      expect(grown).toEqual(other)
    }
  })
})

describe("an inn that has grown twice", () => {
  const states = [before, grownState, tallState]
  const worlds = [innWorld, grownInn, tallInn]
  /** Shows every room, and notes all that is there and has been freed since it was. */
  const watch = (inn: InnScene) => {
    const freed = new Map<object, number>()
    const known = new Set<object>()
    return {
      freed,
      known,
      look(stage: number) {
        const [world, state] = [worlds[stage], states[stage]]
        for (const room of Object.keys(world.rooms))
          inn.show(still(inRoom(world, state, room)), "ann")
        for (const part of partsIn(inn.scene)) {
          if (known.has(part)) continue
          known.add(part)
          part.addEventListener("dispose", () =>
            freed.set(part, (freed.get(part) ?? 0) + 1),
          )
        }
      },
    }
  }

  it("has nothing left over of what it was, and frees all in the end, once", () => {
    const inn = createInnScene(innWorld)
    const { freed, known, look } = watch(inn)
    look(0)
    for (const stage of [1, 2]) {
      inn.growTo(worlds[stage])
      look(stage)
      const now = partsIn(inn.scene)
      const gone = [...known].filter((part) => !now.has(part as Material))
      expect(gone.length).toBeGreaterThan(0)
      for (const part of known)
        expect(freed.has(part)).toBe(!now.has(part as Material))
    }
    inn.dispose()
    for (const part of known) expect(freed.get(part)).toBe(1)
  })
})

describe("the kitchen and the cellar of an inn that has grown twice", () => {
  const { kitchen, cellar, guestRooms } = tallInn
  const [first, last] = [0, -1].map((i) => Object.keys(guestRooms).at(i)!)
  const { descent, doors } = tallInn.rooms[cellar!]
  const [{ id: down, to: outside }] = doors
  const middleOfArea = ({ x, y, width, height }: Rect) => ({
    x: x + Math.round(width / 2),
    y: y + Math.round(height / 2),
  })
  const [tray, other] = trayIdsOf(CONFIG)
  const chops = play(ordered([["both", 7]]), 7).states.find(({ chef }) =>
    chef?.here?.busy?.id.startsWith("chop"),
  )!
  /** The chef at work, two breakfasts ready, one for a room that has just been built. */
  const state: GameState = {
    ...inRoom(tallInn, tallState, kitchen!),
    ...{ chef: chops.chef, kitchen: { opensOn: 0 } },
    guests: [first, last].map((room) => ({
      ...guestAt(tallInn.desk),
      ...{ id: `eater in ${room}`, room },
    })),
    trays: Object.fromEntries(
      [tray, other].map((id, i) => [
        id,
        {
          ...spotOnPass(tallInn, id, CONFIG)!,
          ...{ toast: "good", for: `eater in ${[first, last][i]}` },
        } as const,
      ]),
    ),
    doors: { ...tallState.doors, [down]: true },
  }
  let grown: InnScene
  let built: InnScene
  let shaders: ReadonlySet<string>
  beforeAll(() => {
    grown = createInnScene(innWorld)
    shaders = shadersOf(grown.scene)
    grown.growTo(grownInn)
    grown.growTo(tallInn)
    built = createInnScene(tallInn)
  })

  it("has the chef, and a card with its number on the tray for each room", () => {
    const [one, two] = [grown, built].map(({ scene, show }) => {
      show(still(state), "ann")
      return { seen: seenIn(scene), scene }
    })
    expect(one.scene.getObjectByName(CHEF)?.visible).toBe(true)
    for (const id of [tray, other])
      expect(find(one.scene, `card of ${id}`).visible).toBe(true)
    expect(one.seen).toEqual(two.seen)
  })

  it.each([
    { where: "on the landing", place: middleOfArea(descent!.landing) },
    { where: "on the steps", place: middleOfArea(descent!.steps) },
    { where: "below", place: middleOfArea(tallInn.rooms[cellar!].floors[0]) },
    {
      where: "at its open door",
      place: tallInn.rooms[outside.room].markers[outside.marker],
    },
  ])("goes down to the cellar as if it had been built so: $where", (at) => {
    const there = { ...state, players: [{ id: "ann", place: at.place }] }
    const [one, two] = [grown, built].map(({ scene, show }) => {
      show(still(there), "ann")
      return seenIn(scene)
    })
    expect(one).toEqual(two)
  })

  it("needs no shader for any of it that it didn't have", () => {
    const anew = [...shadersOf(grown.scene)].filter(
      (each) => !shaders.has(each),
    )
    expect(anew).toEqual([])
  })
})

it("hangs a slip in the kitchen for each breakfast of the inn as it is now", () => {
  const inn = createInnScene(innWorld)
  inn.growTo(grownInn)
  inn.growTo(tallInn)
  const { kitchen, guestRooms } = tallInn
  const guests = Object.keys(guestRooms).flatMap((room, i) =>
    [0, 1].map((which) => ({
      ...guestAt(tallInn.desk),
      ...{ id: `eater ${i} ${which}`, room },
      breakfast: { what: "both" as const, by: MINUTES_PER_DAY * 30 },
    })),
  )
  const state = {
    ...inRoom(tallInn, tallState, kitchen!),
    ...{ guests, kitchen: { opensOn: 0 } },
  }
  const [grown, built] = [inn, createInnScene(tallInn)].map(
    ({ scene, show }) => {
      show(still(state), "ann")
      const { geometry } = find(scene, "order slips") as Mesh
      const { array } = geometry.getAttribute("position")
      return [geometry.drawRange.count, ...array]
    },
  )
  expect(built[0]).toBeGreaterThan(0)
  expect(grown).toEqual(built)
})

/** How many shapes have been made by now, also those that were only for a moment. */
const shapesMade = () => {
  const shape = new BufferGeometry()
  shape.dispose()
  return shape.id
}
const shapesShownIn = (scene: Object3D) => {
  const shown = new Set<BufferGeometry>()
  scene.traverseVisible((each) => {
    if (each instanceof Mesh) shown.add(each.geometry as BufferGeometry)
  })
  return shown
}

it("builds a room that lies lower than its door bit by bit too", () => {
  const cellar = tallInn.cellar!
  const building = buildingRoom(
    ...([tallInn.rooms[cellar], new MeshBasicMaterial(), CONFIG] as const),
    sharedWalls(tallInn, cellar, CONFIG),
  )
  const made: number[] = []
  let isDone = false
  while (!isDone) {
    const from = shapesMade()
    isDone = building.next().done === true
    made.push(shapesMade() - from)
  }
  const total = made.reduce((sum, one) => sum + one, 0)
  expect(total).toBeGreaterThan(100)
  expect(Math.max(...made) / total).toBeLessThan(0.5)
})

describe("an inn that knows that it will grow", () => {
  const old = still(inRoom(innWorld, before, "lobby"))
  /** What each go made, and what of it the graphics card had to take in. */
  let goes: readonly Readonly<{ made: number; taken: number }>[]
  let inn: InnScene
  let seen: ReadonlySet<unknown>
  let isSame = true
  beforeAll(() => {
    inn = createInnScene(innWorld)
    inn.show(old, "ann")
    const first = seenIn(inn.scene).join()
    // As the graphics card has taken in all of it while loading
    const known = new Set<unknown>(partsIn(inn.scene))
    const all: { made: number; taken: number }[] = []
    let isReady = false
    while (!isReady) {
      const from = shapesMade()
      isReady = inn.prepare(grownInn) === "ready"
      const made = shapesMade() - from
      inn.show(old, "ann")
      const taken = [...shapesShownIn(inn.scene)].filter(
        (shape) => !known.has(shape),
      )
      for (const shape of taken) known.add(shape)
      all.push({ made, taken: taken.length })
      isSame &&= seenIn(inn.scene).join() === first
    }
    goes = all
    seen = known
  })

  it("builds what will be new bit by bit, no picture having much of it", () => {
    for (const which of ["made", "taken"] as const) {
      const each = goes.map((go) => go[which])
      const total = each.reduce((sum, one) => sum + one, 0)
      expect(total).toBeGreaterThan(200)
      expect(Math.max(...each) / total).toBeLessThan(0.08)
    }
  })

  it("shows none of it, as what the card takes in has no size", () => {
    expect(isSame).toBe(true)
  })

  it("then only has to show it", () => {
    const from = shapesMade()
    inn.growTo(grownInn)
    expect(shapesMade() - from).toBeLessThan(20)
    for (const room of [wing.hallway, ...wing.guestRooms]) {
      inn.show(still(inRoom(grownInn, grownState, room)), "ann")
      inn.scene.traverseVisible((each) => {
        if (each instanceof Mesh && !(each instanceof SkinnedMesh))
          expect(seen).toContain(each.geometry)
      })
    }
  })

  it("frees what is ready but isn't used", () => {
    const other = createInnScene(innWorld)
    const freed = new Set<BufferGeometry>()
    const known = new Set<BufferGeometry>()
    while (other.prepare(grownInn) !== "ready")
      for (const shape of shapesShownIn(other.scene)) {
        if (known.has(shape)) continue
        known.add(shape)
        shape.addEventListener("dispose", () => freed.add(shape))
      }
    other.dispose()
    expect(known.size).toBeGreaterThan(200)
    expect([...known].filter((shape) => !freed.has(shape))).toHaveLength(0)
  })
})
