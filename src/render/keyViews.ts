import { Group, type BufferGeometry, type Mesh, type Object3D } from "three"
import { isReadyToGive } from "@/src/sim/freeRooms"
import { isClosed } from "@/src/sim/openRooms"
import { isReserved } from "@/src/sim/reserved"
import type { GameState, KeyHolder } from "@/src/sim/state"
import { hasUpgrade } from "@/src/sim/upgrades"
import { hookWith } from "@/src/sim/wrongHook"
import type { Crowd } from "./crowd"
import { secondsOf, type Frame } from "./frame"
import { createFlight, hookOf } from "./handing"
import {
  KEY_COLORS,
  keyRack,
  keyShape,
  planksAtKey,
  readyLamp,
  reservedSign,
} from "./keys"
import type { Stage } from "./stage"

/*
 * The keys of the guest rooms: on their hooks, in somebody's hand, or on the way from one to
 * the other. And the racks that they hang on, with the signs of rooms that are reserved.
 */

/**
 * What guest rooms are called in the player's language, by their maps. Those that
 * only have a number aren't in it.
 */
export type RoomNames = Readonly<Record<string, string>>

/** Where the key of each room hangs, with what is on its tag and over its hook. */
export const hooksIn = (
  { world, config }: Pick<Stage, "world" | "config">,
  roomNames: RoomNames,
) =>
  Object.entries(world.guestRooms).map(([room, { keySlot }], i) => ({
    room,
    ...{ inRoom: keySlot.room, label: keySlot.label },
    facing: keySlot.facing ?? ("south" as const),
    name: roomNames[room],
    color: KEY_COLORS[i % KEY_COLORS.length],
    ...hookOf(keySlot, config),
  }))
export type Hooks = ReturnType<typeof hooksIn>

/** How far what faces the south is turned to face as a wall does. */
const TURNS = { south: 0, east: Math.PI / 2 } as const

/** Where a hook is to a rack that is turned as its wall is. */
const onRack = <T extends Hooks[number]>(hook: T): T =>
  hook.facing === "east" ? { ...hook, x: -hook.z, z: hook.x } : hook

/** Further apart than this, in tiles, there is something between two keys, such as a door. */
const FAR_APART = 1.5

/** Those that hang on one rack: next to each other on the same wall. */
const byRack = (hooks: Hooks): readonly Hooks[] => {
  const racks: Hooks[] = []
  for (const hook of hooks) {
    const last = racks.at(-1)
    const before = last?.at(-1)
    const isNext =
      before?.inRoom === hook.inRoom &&
      before.facing === hook.facing &&
      Math.hypot(before.x - hook.x, before.z - hook.z) < FAR_APART
    if (last && isNext) racks[racks.length - 1] = [...last, hook]
    else racks.push([hook])
  }
  return racks
}

/** Whether it is drawn, with everything it is in. */
const isDrawn = (object: Object3D) => {
  for (let at: Object3D | null = object; at; at = at.parent) {
    if (!at.visible) return false
  }
  return true
}

/** The racks on the walls of a room. */
export function* createKeyRacks(
  stage: Stage,
  map: string,
  /** Of all rooms whose keys there are. */
  all: Hooks,
  /** What the sign at the key of a room says that is kept for somebody. */
  reserved: string,
) {
  const { config, roomOf, materialOf, meshOf } = stage
  const hooks = all.filter(({ inRoom }) => inRoom === map)
  /** The group that the rack of each key is in, by its room. */
  const racks = new Map<string, Object3D>()
  for (const onWall of byRack(hooks)) {
    const [{ facing, room }] = onWall
    const { x, y, width, height } = stage.world.guestRooms[room].keySlot
    const wall = roomOf(map).groupFor(
      facing === "east"
        ? { x: x + width, y: y + height / 2, facing }
        : { x: x + width / 2, y: y + height, facing },
    )
    const rack = new Group()
    rack.rotation.y = TURNS[facing]
    wall.add(rack)
    const shape = keyRack(onWall.map(onRack))
    rack.add(meshOf(shape, "key rack", materialOf(map)))
    for (const hook of onWall) racks.set(hook.room, rack)
    yield
  }
  /** Hangs something at each key, each to be seen for as long as something is so. */
  function* hangAll(
    shapeAt: (hook: Hooks[number]) => BufferGeometry,
    name: string,
  ) {
    const hung: Readonly<{ room: string; mesh: Mesh }>[] = []
    for (const hook of hooks) {
      const mesh = meshOf(shapeAt(onRack(hook)), name, materialOf(map))
      mesh.visible = false
      racks.get(hook.room)!.add(mesh)
      hung.push({ room: hook.room, mesh })
      yield
    }
    return hung
  }
  const reservedSigns = yield* hangAll(
    (hook) => reservedSign(hook, reserved),
    "reserved sign",
  )
  const planks = yield* hangAll(planksAtKey, "planks at a key")
  const lit = yield* hangAll(
    (hook) => readyLamp(hook, true),
    "lit lamp at a key",
  )
  const dark = yield* hangAll(
    (hook) => readyLamp(hook, false),
    "dark lamp at a key",
  )
  return {
    /** Whether the rack is drawn that the key of a room hangs on. */
    isSeen: (room: string) => racks.has(room) && isDrawn(racks.get(room)!),
    /** Shows which rooms are kept for somebody, which are closed, and which are ready. */
    showSigns(state: GameState) {
      for (const { room, mesh } of reservedSigns)
        mesh.visible = isReserved(stage.world, state, room, config)
      for (const { room, mesh } of planks)
        mesh.visible = isClosed(stage.world, state, room, config)
      const hasLamps = hasUpgrade(state, "readyLights")
      lit.forEach(({ room, mesh }, i) => {
        const isReady = hasLamps && isReadyToGive(stage.world, state, room)
        mesh.visible = isReady
        dark[i].mesh.visible = hasLamps && !isReady
      })
    },
  }
}

/** How far each more key in one hand is from the one before, and turned from it. */
const FAN = { x: 0.045, y: -0.02, turn: 0.3 }

/** How many keys come before this one in the hand of who has both. */
const placeOnRing = ({ keys }: Pick<GameState, "keys">, room: string) => {
  const holder = keys[room]
  if (holder === "rack") return 0
  const all = Object.keys(keys).filter((each) => {
    const other = keys[each]
    return (
      other !== "rack" && other.kind === holder.kind && other.id === holder.id
    )
  })
  return all.indexOf(room)
}

/** The key of a guest room. */
export const createKeyView = (
  { config, inn, meshOf }: Stage,
  hook: Hooks[number],
  /** Of all rooms whose keys there are now. */
  hooksNow: () => Hooks,
  isRackSeen: (room: string) => boolean,
  crowd: Pick<Crowd, "keyOf" | "passingOf">,
) => {
  const mesh = meshOf(keyShape(hook.color, hook.label), `key of ${hook.room}`)
  // Beside whoever carries it, its shadow would look like mud.
  mesh.castShadow = false
  inn.add(mesh)
  const flight = createFlight()
  return (frame: Frame, map: string) => {
    const { current } = frame
    const seconds = secondsOf(frame, config)
    /** Where it hangs if it does, which may be on the hook of another room. */
    const hungOn = hookWith(current, hook.room)
    const { x, y, z, facing } = hooksNow().find(({ room }) => room === hungOn)!
    /** Where it is with them, if that can be seen, and which way it faces. */
    const heldBy = (holder: KeyHolder) => {
      if (holder === "rack") {
        const isEast = facing === "east"
        const at = { x: x + (isEast ? 0.1 : 0), y, z: z + (isEast ? 0 : 0.1) }
        return isRackSeen(hook.room) ? { at, turn: TURNS[facing] } : null
      }
      const at = crowd.keyOf(holder)
      const place = placeOnRing(current, hook.room)
      // Towards the camera
      return (
        at && {
          at: {
            ...{ x: at.x + place * FAN.x, y: at.y + place * FAN.y },
            z: at.z - place * FAN.x,
          },
          turn: Math.PI / 4 - place * FAN.turn,
        }
      )
    }
    const held = heldBy(current.keys[hook.room])
    mesh.visible = held !== null
    if (!held) {
      flight.stop()
      return
    }
    const passing = crowd.passingOf(hook.room)
    const from = passing && heldBy(passing.from)
    const { at, turn } = flight.at(
      held,
      passing && {
        id: [passing.since, from !== null, ...passing.walking].join(),
        ...{ since: passing.since, from },
      },
      ...([seconds, map] as const),
    )
    mesh.position.copy(at)
    mesh.rotation.y = turn
  }
}
