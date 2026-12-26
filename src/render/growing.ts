import { BufferGeometry, Group, Mesh, SkinnedMesh, type Object3D } from "three"
import type { World } from "@/src/sim/world"
import type { createRoomBuilder, InnRoom } from "./innRooms"
import { hooksIn } from "./keyViews"
import { roomViewsOf, type RoomViews, type Whole } from "./roomViews"
import type { Stage } from "./stage"
import { sharedWalls } from "./walls"

/*
 * How the inn gets its rooms: all of them at the start, and in the middle of a game those of a
 * wing that opens, and those that it changes. Whatever stays as it is isn't touched, as making
 * the whole inn again would hold up the game for seconds.
 */

/** A room with all that is seen in it, or belongs to it. */
export type Unit = Readonly<{
  room: InnRoom
  views: RoomViews
  /** All that is in the scene for it. */
  roots: Readonly<{
    room: Group
    /** What belongs to it and can be elsewhere, such as its key. */
    around: Group
    /** What nothing may be using yet. */
    spares: Group
  }>
}>

/** An inn that is on its way, with the rooms that the one before it doesn't have so. */
type Coming = Readonly<{
  world: World
  units: ReadonlyMap<string, Unit>
  /** It is the inn from now on. */
  begin: () => void
}>

/** All that rooms are built from, each in one text, to tell which have to be built anew. */
const plansOf = (world: World, { config }: Stage, { roomNames }: Whole) => {
  const hooks = hooksIn({ world, config }, roomNames)
  const guestRooms = Object.keys(world.guestRooms)
  return new Map(
    Object.entries(world.rooms).map(([map, room]) => [
      map,
      JSON.stringify([
        ...[room, sharedWalls(world, map, config), guestRooms.indexOf(map)],
        hooks.filter((hook) => hook.room === map || hook.inRoom === map),
      ]),
    ]),
  )
}

/** The shapes in some things. Those of people and animals belong to who made these. */
export const shapesIn = (things: readonly Object3D[]) => {
  const shapes = new Set<BufferGeometry>()
  for (const thing of things)
    thing.traverse((object) => {
      if (object instanceof Mesh && !(object instanceof SkinnedMesh))
        shapes.add(object.geometry as BufferGeometry)
    })
  return shapes
}

export const createGrowth = ({
  stage,
  units,
  whole,
  buildRoom,
  shared,
  setWorld,
}: Readonly<{
  stage: Stage
  /** The rooms that there are, which are none at the start. */
  units: Map<string, Unit>
  whole: Whole
  buildRoom: ReturnType<typeof createRoomBuilder>
  /** What `stage.shared` has made */
  shared: ReadonlyMap<string, unknown>
  setWorld: (world: World) => void
}>) => {
  const { inn } = stage
  let plans: ReadonlyMap<string, string> = new Map()

  /** Builds what the inn doesn't have of another one, bit by bit, and shows none of it. */
  function* build(world: World): Generator<undefined, Coming> {
    const next = plansOf(world, stage, whole)
    const maps = [...next.keys()].filter(
      (map) => next.get(map) !== plans.get(map),
    )
    yield
    let isNow = false
    const rooms = new Map<string, InnRoom>()
    const roomOf = (map: string) =>
      (isNow ? undefined : rooms.get(map)) ?? stage.roomOf(map)
    for (const map of maps) {
      rooms.set(map, buildRoom(world, map))
      yield
    }
    const built = new Map<string, Unit>()
    for (const map of maps) {
      const room = roomOf(map)
      const roots = {
        ...{ room: room.group, around: new Group(), spares: new Group() },
      }
      const own: Stage = {
        ...stage,
        // As it goes by the inn that it is for, which may grow further later on
        get world() {
          return isNow ? stage.world : world
        },
        ...{ inn: roots.around, roomOf },
        materialOf: (each) => roomOf(each).material,
      }
      const views = yield* roomViewsOf(own, map, whole, roots.spares)
      built.set(map, { room, views, roots })
      yield
    }
    return {
      ...{ world, units: built },
      begin() {
        isNow = true
        plans = next
      },
    }
  }

  const remove = (gone: readonly Unit[]) => {
    const roots = gone.flatMap((unit) => Object.values(unit.roots))
    for (const root of roots) root.removeFromParent()
    const kept = shapesIn([inn])
    for (const each of shared.values())
      if (each instanceof BufferGeometry) kept.add(each)
    for (const shape of shapesIn(roots)) if (!kept.has(shape)) shape.dispose()
    for (const { room, views } of gone) {
      views.dispose()
      room.dispose()
    }
  }

  return {
    /** Has the inn be this one from now on. */
    growTo(world: World) {
      const building = build(world)
      let step = building.next()
      while (!step.done) step = building.next()
      const coming = step.value
      const before = new Map(units)
      units.clear()
      for (const map of Object.keys(world.rooms))
        units.set(map, coming.units.get(map) ?? before.get(map)!)
      setWorld(world)
      coming.begin()
      for (const { roots } of coming.units.values()) {
        inn.add(roots.room, roots.around)
        whole.crowd.spares.add(roots.spares)
      }
      const now = new Set(units.values())
      remove([...before.values()].filter((unit) => !now.has(unit)))
    },
  }
}
