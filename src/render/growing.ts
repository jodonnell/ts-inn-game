import {
  BufferGeometry,
  Group,
  InstancedMesh,
  Mesh,
  SkinnedMesh,
  type Object3D,
} from "three"
import { layingFloor } from "@/src/sim/scurrying"
import type { World } from "@/src/sim/world"
import type { createRoomBuilder, InnRoom } from "./innRooms"
import { hooksIn } from "./keyViews"
import { roomViewsOf, type RoomViews, type Whole } from "./roomViews"
import type { Stage } from "./stage"
import { restUnseen } from "./unseen"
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

/** How much the graphics card takes in for one picture at most, but for one that has more. */
const LOT = { shapes: 40, corners: 40_000 }

/**
 * What has been done of an inn that is to come: some of it built, some of it given to the graphics
 * card, which takes it in with the next picture, or nothing, as all is ready.
 */
export type Preparing = "building" | "takingIn" | "ready"

/** What the inn doesn't have of another one. */
type Addition = Readonly<{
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

const inLots = (all: readonly Mesh[]) => {
  const lots: Mesh[][] = []
  let corners = Infinity
  for (const mesh of all) {
    const { count } = (mesh.geometry as BufferGeometry).attributes.position
    const lot = lots.at(-1)
    if (lot && lot.length < LOT.shapes && corners + count <= LOT.corners) {
      lot.push(mesh)
      corners += count
    } else {
      lots.push([mesh])
      corners = count
    }
  }
  return lots
}

export const createGrowth = ({
  stage,
  units,
  whole,
  buildRoom,
  shared,
  setWorld,
  stillHere,
}: Readonly<{
  stage: Stage
  /** The rooms that there are, which are none at the start. */
  units: Map<string, Unit>
  whole: Whole
  buildRoom: ReturnType<typeof createRoomBuilder>
  /** What `stage.shared` has made */
  shared: ReadonlyMap<string, unknown>
  setWorld: (world: World) => void
  /** Called over and over while there is something to build. */
  stillHere: () => void
}>) => {
  const { inn } = stage
  let plans: ReadonlyMap<string, string> = new Map()

  /** Builds what the inn doesn't have of another one, bit by bit, and shows none of it. */
  function* build(world: World): Generator<undefined, Addition> {
    const next = plansOf(world, stage, whole)
    const maps = [...next.keys()].filter(
      (map) => next.get(map) !== plans.get(map),
    )
    yield
    // Which takes long the first time, and what animals go by needs it too
    yield* layingFloor(world, stage.config)
    let isNow = false
    const rooms = new Map<string, InnRoom>()
    const roomOf = (map: string) =>
      (isNow ? undefined : rooms.get(map)) ?? stage.roomOf(map)
    for (const map of maps) {
      rooms.set(map, yield* buildRoom(world, map))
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
      units: built,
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

  /** An inn that is on its way */
  let coming:
    | {
        world: World
        building: Generator<undefined, Addition>
        addition?: Addition
        /** What the graphics card hasn't had yet */
        lots: Mesh[][]
      }
    | undefined
  /** What it takes in with the next picture. Without any size, none of that is seen. */
  const takingIn = new Group()
  takingIn.scale.setScalar(0)

  /** One thing for each shape and material that the inn doesn't have yet. */
  const newIn = ({ units: added }: Addition) => {
    const known = new Set<unknown>()
    const found: Mesh[] = []
    const look = (object: Object3D, isNew: boolean) => {
      // The few that there are of these have shapes that are there already.
      if (object instanceof SkinnedMesh || object instanceof InstancedMesh)
        return
      if (!(object instanceof Mesh)) return
      const parts: unknown[] = [object.geometry, object.material]
      if (isNew && parts.some((part) => !known.has(part))) found.push(object)
      for (const part of parts) known.add(part)
    }
    inn.traverse((object) => look(object, false))
    for (const { roots } of added.values())
      for (const root of Object.values(roots))
        root.traverse((object) => look(object, true))
    return found
  }
  const copyOf = (mesh: Mesh) => {
    const copy = mesh.clone(false)
    copy.visible = true
    return copy
  }
  /** Frees what is ready for an inn that won't be. */
  const forget = () => {
    takingIn.clear()
    // Nothing of it has been drawn before all of it is there.
    if (coming?.addition) remove([...coming.addition.units.values()])
    coming = undefined
  }
  const prepare = (world: World): Preparing => {
    stillHere()
    if (coming?.world !== world) {
      forget()
      coming = { world, building: build(world), lots: [] }
    }
    takingIn.clear()
    if (!coming.addition) {
      const step = coming.building.next()
      if (!step.done) return "building"
      coming.addition = step.value
      coming.lots = inLots(newIn(step.value))
      return "building"
    }
    const lot = coming.lots.shift()
    if (!lot) return "ready"
    takingIn.add(...lot.map(copyOf))
    return "takingIn"
  }

  return {
    ...{ takingIn, prepare, dispose: forget },
    /** Has all that is ready be taken in with the next picture. */
    takeInAll() {
      if (!coming?.addition) return
      takingIn.clear()
      coming.lots = []
      takingIn.add(...newIn(coming.addition).map(copyOf))
    },
    /** Has the inn be this one from now on. */
    growTo(world: World) {
      let addition: Addition | undefined
      while (!addition) {
        prepare(world)
        addition = coming?.addition
      }
      takingIn.clear()
      coming = undefined
      const before = new Map(units)
      units.clear()
      for (const map of Object.keys(world.rooms))
        units.set(map, addition.units.get(map) ?? before.get(map)!)
      setWorld(world)
      addition.begin()
      for (const { roots } of addition.units.values()) {
        inn.add(roots.room, roots.around)
        // Most rooms are out of view, with most of what the inn has.
        for (const each of [roots.room, ...roots.around.children])
          restUnseen(each)
        whole.crowd.spares.add(roots.spares)
      }
      const now = new Set(units.values())
      remove([...before.values()].filter((unit) => !now.has(unit)))
    },
  }
}
