import {
  Box3,
  Mesh,
  PointLight,
  ShaderMaterial,
  type Material,
  Vector3,
  type Object3D,
} from "three"
import { beforeAll, describe, expect, it } from "vitest"
import { areaOf, inset } from "@/src/render/areas"
import { createInnScene, type InnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { roomAt, type RoomMap, type World } from "@/src/sim/world"
import { DAY_OPENED, grownInn, grownState, innWithWing } from "../sim/grownInn"
import { tallInn, tallState } from "../sim/tallInn"
import { partsIn, seenIn } from "./partsOfInn"
import { shadersOf } from "./shadersOf"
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
