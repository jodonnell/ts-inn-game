import { afterAll, beforeEach, describe, expect, it, vi } from "vitest"
import {
  Box3,
  BufferGeometry,
  Color,
  Layers,
  Light,
  Material,
  Mesh,
  PointLight,
  ShaderLib,
  Skeleton,
  type ShaderMaterial,
  SkinnedMesh,
  Vector3,
  type DirectionalLight,
  type Object3D,
  type Scene,
  Line3,
  type Vector4,
} from "three"
import { TURN_SECONDS } from "@/src/render/poses"
import { JOINTS, LID } from "@/src/render/figures"
import { BODY } from "@/src/render/stance"
import {
  createInnScene,
  type InnScene,
  type RoomNames,
} from "@/src/render/innScene"
import type { Frame } from "@/src/render/frame"
import { PLAINEST, QUALITY_STEPS } from "@/src/render/quality"
import { toSpace, type SpacePoint } from "@/src/render/space"
import { lampSpots, openingOf } from "@/src/render/wallThings"
import { DOOR, LOW_WALL_HEIGHT } from "@/src/render/walls"
import { bigBagIdOf } from "@/src/sim/litter"
import { CONFIG } from "@/src/sim/config"
import { roomsInView } from "@/src/sim/doors"
import { quietInn as innWorld } from "../quietInn"
import {
  createGame,
  type GameState,
  type Guest,
  type Mud,
} from "@/src/sim/state"
import { sceneStrikes, sceneTexts } from "@/src/sim/scene"
import { strikesOf } from "@/src/sim/storm"
import { isStuck } from "@/src/sim/walking"
import { roomAt, type Place } from "@/src/sim/world"
import { inRoom } from "../places"
import {
  createSight,
  isInSight,
  isSeeThrough,
  nearlyInSight,
  seenAt,
  shownIn,
  standingPartsOf,
} from "./looking"
import { towelsOf } from "../sim/towelsOf"

const at = (room: string, x: number, y: number): Place =>
  inRoom(room, { x: x * CONFIG.unitsPerTile, y: y * CONFIG.unitsPerTile })

/** The top left corner of a room, in space. */
const cornerOf = (room: string) => toSpace(innWorld.rooms[room])

type Places = Readonly<Record<string, Place>>

/** A new game with these players and no guest, changed as a test needs. */
/** Every key on the rack, as in a new game */
const ON_RACK = createGame(innWorld, { seed: 1, players: [] }).keys
const game = (places: Places, changes: Partial<GameState> = {}): GameState => {
  const state = createGame(innWorld, { seed: 1, players: Object.keys(places) })
  return {
    ...state,
    players: Object.entries(places).map(([id, place]) => ({ id, place })),
    guests: [],
    mud: [],
    ...changes,
  }
}

const guestAt = (place: Place) => ({
  ...createGame(innWorld, { seed: 1, players: [] }).guests[0],
  id: "gus",
  place,
})

const mudAt = (id: string, place: Place): Mud => ({
  id,
  ...CONFIG.mudPatch,
  ...place,
  work: 0,
})

const still = (state: GameState): Frame => ({
  previous: state,
  current: state,
  alpha: 0,
})

const hall = at("hallway", 10, 8)
const lobby = at("lobby", 10, 8)
const room3 = at("room-3", 9, 10)
const room1 = at("room-1", 9, 10)
const ownRoom = at("manager-room", 4, 7)

/** The same a second later, when everyone has turned and settled. */
const later = ({ previous, current, alpha }: Frame): Frame => {
  const step = current.step + CONFIG.stepsPerSecond
  return {
    previous: { ...previous, step },
    current: { ...current, step },
    alpha,
  }
}

/** Long after any step that a test shows */
const LONG_AFTER = 100 * CONFIG.stepsPerDay

/**
 * The inn built once, for the tests that only look, as if it were new each time
 * it is asked for: it is shown with only someone else in it, long after
 * anything a test shows, so that nobody it had is left and nothing that moved
 * goes on from where it was.
 */
const builtOnce = (roomNames?: RoomNames, world = innWorld) => {
  let inn: InnScene | undefined
  afterAll(() => inn?.dispose())
  return () => {
    inn ??= createInnScene(world, CONFIG, roomNames)
    const nobody = "nobody of the tests"
    const elsewhere = game({ [nobody]: hall }, { step: LONG_AFTER })
    inn.show(still(elsewhere), nobody)
    return inn
  }
}
const builtInn = builtOnce()
/** What a guest room is called in these tests that have one with a name */
const NAMES: RoomNames = { "room-1": "Master bedroom" }
/** And one that is reserved on the first day */
const RESERVED = "room-5"
const namedInn = builtOnce(NAMES, {
  ...innWorld,
  guestRooms: {
    ...innWorld.guestRooms,
    [RESERVED]: { ...innWorld.guestRooms[RESERVED], reservedOn: 0 },
  },
})

const sceneOf = (state: GameState, playerId = "ann") => {
  const inn = builtInn()
  inn.show(still(state), playerId)
  return inn
}

/** The same in an inn of its own, for a test that changes it. */
const ownSceneOf = (state: GameState, playerId = "ann") => {
  const inn = createInnScene(innWorld)
  inn.show(still(state), playerId)
  return inn
}

const find = (scene: Scene, name: string) => {
  const found = scene.getObjectByName(name)
  if (!found) throw new Error(`There is no ${name}`)
  return found
}

/** The leaves of a door, as each room it is in has one. */
const leavesOf = (scene: Scene, id: string) => {
  const leaves: Object3D[] = []
  scene.traverse((object) => {
    if (object.name === `door ${id}`) leaves.push(object)
  })
  return leaves
}

/** The leaf of a door that has its number on it. */
const signedLeafOf = (scene: Scene, id: string) => {
  const leaf = leavesOf(scene, id).find((each) =>
    each.getObjectByName("door signs"),
  )
  if (!leaf) throw new Error(`No leaf of ${id} has a number`)
  return leaf
}

const spotOf = (scene: Scene, name: string) => {
  scene.updateMatrixWorld()
  return find(scene, name).getWorldPosition(new Vector3())
}

const ROOM_PARTS = [
  ...["door hallway/room-3", "leaf"],
  ...["floor", "furniture", "walls"],
  ...["cobwebs", "boards"],
  // The wall it shares with the hallway, and what is on it
  ...["side hallway/room-3", "wall hallway/room-3", "walls"],
  // The frame of the door in it, which stands taller than that wall
  "frame",
  // And the one it shares with its bathroom, with the door in it
  ...["door room-3/room-3-bathroom", "leaf", "doors"],
  ...["side room-3/room-3-bathroom", "wall room-3/room-3-bathroom"],
  ...["walls", "walls"],
  ...["hangings", "ornaments", "rugs"],
  ...["beams", "halos", "lamps", "panes", "shades", "windows"],
  // The lamp on the wall it shares with its bathroom
  ...["halos", "lamps", "shades"],
  // Always drawn, though seen only while the street is in view
  "rain on the street",
]

describe("the inn's scene", () => {
  it("shows a player the room they are in, with everyone in it", () => {
    const state = game(
      { ann: lobby, bob: room3, cat: room3 },
      { guests: [guestAt(lobby)] },
    )
    const inn = builtInn()

    inn.show(still(state), "ann")
    // With the walls it shares with the hallway, the manager's room and the
    // street apart, and what is on each.
    const shared = ["hallway/lobby", "lobby/manager-room", "lobby/street"]
    expect(shownIn(inn.scene)).toEqual(
      [
        ...["ann", "beams", "door hallway/lobby", "door lobby/manager-room"],
        "coffee-machine: empty",
        // On its own walls, and on two that it shares
        ...["cobwebs", "cobwebs", "cobwebs", "boards"],
        ...["door lobby/street", "fire", "floor", "furniture"],
        ...["gus", "halos", "hangings", "hour hand"],
        ...Object.keys(ON_RACK).map((room) => `key of ${room}`),
        ...["key rack", "lamps", "desk phone", "handset"],
        ...["leaf", "leaf", "leaf", "minute hand"],
        // The glass of the front door, in its leaf
        ...["ornaments", "panes", "panes", "rugs", "shades"],
        ...["walls", "warmth", "windows"],
        ...shared.flatMap((id) => [`side ${id}`, `wall ${id}`]),
        ...["doors", "doors", "doors", "hangings", "hangings"],
        ...["walls", "walls", "walls", "walls", "walls", "walls"],
        ...["halos", "halos", "lamps", "lamps", "shades", "shades"],
        // On the wall by the front door: a window, and the lanterns
        ...["beams", "panes", "shades", "windows"],
        "rain on the street",
      ].sort(),
    )
    for (const id of ["bob", "cat"]) {
      inn.show(still(state), id)
      expect(shownIn(inn.scene)).toEqual(
        [
          "bed-3: made",
          "bed-3: pillow, made",
          "bob",
          "cat",
          ...ROOM_PARTS,
        ].sort(),
      )
    }
  })

  it("shows the rooms that open doors join to one's own, with all in them", () => {
    const state = game(
      { ann: hall, bob: room3, cat: lobby, dan: room1 },
      { mud: [mudAt("m1", at("room-3", 7, 6)), mudAt("m2", room1)] },
    )
    const open = (...ids: string[]) =>
      still({
        ...state,
        doors: {
          ...state.doors,
          ...Object.fromEntries(ids.map((id) => [id, true])),
        },
      })
    const inn = builtInn()
    inn.show(open("hallway/room-3", "hallway/lobby"), "ann")
    const shown = shownIn(inn.scene)
    expect(shown).toEqual(expect.arrayContaining(["bob", "cat", "bed-3: made"]))
    expect(shown.filter((name) => name === "mud")).toHaveLength(1)
    expect(shown).not.toContain("dan")
    expect(shown).not.toContain("bed-1: made")
    // Through the door, from the other side, but not on into the lobby
    inn.show(open("hallway/room-3", "hallway/lobby"), "bob")
    expect(shownIn(inn.scene)).toEqual(expect.arrayContaining(["ann", "bob"]))
    expect(shownIn(inn.scene)).not.toContain("cat")
    // As it shuts, the room beyond goes.
    inn.show(open(), "ann")
    expect(shownIn(inn.scene)).not.toContain("bob")
  })

  it("has a sign for a room with a name, below its key and clear of the wall", () => {
    const { x, width } = innWorld.guestRooms["room-1"].keySlot
    const middle = (x + width / 2) / 3200
    const state = game({ ann: lobby })
    const seenBelow = (built: () => InnScene) => {
      const { scene, show } = built()
      show(still(state), "ann")
      // Its middle, and over the rail and the skirting of the panels
      return [0.4, 0.61, 0.16].flatMap((y) =>
        [-0.6, 0, 0.6].map((aside) =>
          seenAt(scene, { x: middle + aside, y, z: cornerOf("lobby").z + 4.1 }),
        ),
      )
    }
    expect(new Set(seenBelow(builtInn))).toEqual(new Set(["walls"]))
    const named = seenBelow(namedInn)
    expect(named).toEqual(Array(9).fill("key rack"))
  })

  it("has a sign at the key of a reserved room, for as long as it is", () => {
    const { x, width } = innWorld.guestRooms[RESERVED].keySlot
    const middle = (x + width / 2) / 3200
    const { scene, show } = namedInn()
    const seenOn = (step: number) => {
      show(still(game({ ann: lobby }, { step })), "ann")
      const y = 0.55
      return seenAt(scene, { x: middle, y, z: cornerOf("lobby").z + 4.1 })
    }
    expect(seenOn(0)).toBe("reserved sign")
    expect(seenOn(CONFIG.stepsPerDay)).toBe("walls")
  })

  it("has the number of each guest room over its door, and its name on it", () => {
    const { hallway } = innWorld.rooms
    const { scene, show } = namedInn()
    show(still(game({ ann: hall })), "ann")
    const seenOn = (room: string, y: number) => {
      const door = hallway.doors.find(({ to }) => to.room === room)!
      const x = (door.x + door.width / 2) / 3200
      return seenAt(scene, { x, y, z: door.y / 3200 + 0.1 })
    }
    expect(seenOn("room-3", 1.7)).toBe("door signs")
    expect(seenOn("room-1", 1.7)).toBe("door signs")
    expect(seenOn("room-3", 1.2)).toBe("leaf")
    // On its leaf, as it turns with it
    expect(seenOn("room-1", 1.2)).toBe("name sign")
  })

  it("has the same number at the door of each guest room in the hallway as at its key", () => {
    const { scene } = builtInn()
    scene.updateMatrixWorld()
    /** Corners of a mesh near a spot, each once, and from there. */
    const cornersNear = (
      name: string,
      [x, y, z]: readonly number[],
      within: Object3D = scene,
    ) => {
      const near = new Map<string, Vector3>()
      // Those of each wall are apart.
      within.traverse((object) => {
        if (object.name !== name) return
        const places = (object as Mesh).geometry.getAttribute("position")
        for (let i = 0; i < places.count; i += 1) {
          const at = new Vector3().fromBufferAttribute(places, i)
          at.applyMatrix4(object.matrixWorld).sub(new Vector3(x, y, z))
          if (Math.hypot(at.x, at.y) < 0.2) near.set(at.toArray().join(), at)
        }
      })
      return [...near.values()]
    }
    for (const [room, { keySlot }] of Object.entries(innWorld.guestRooms)) {
      const door = innWorld.rooms.hallway.doors.find(
        ({ to }) => to.room === room,
      )!
      const middleOf = ({ x, width }: typeof door | typeof keySlot) =>
        (x + width / 2) / 3200
      const onDoor = () => {
        if (door.facing !== "north") {
          return cornersNear("door signs", [
            ...[middleOf(door), 1.72, door.y / 3200 + 0.14],
          ])
        }
        // A door in the front wall is low: its number is on its leaf.
        const leaf = signedLeafOf(scene, door.id)
        const { min, max } = new Box3().setFromObject(
          leaf.getObjectByName("door signs")!,
        )
        const back = [(min.x + max.x) / 2, (min.y + max.y) / 2, min.z]
        return cornersNear("door signs", back, leaf)
      }
      const atKey = cornersNear("key rack", [
        ...[
          middleOf(keySlot),
          1.63,
          (keySlot.y + keySlot.height) / 3200 + 0.02,
        ],
      ])
      const signed = onDoor()
      expect(signed.length, room).toBeGreaterThan(100)
      const unlike = signed.filter((corner) =>
        atKey.every((other) => corner.distanceTo(other) > 0.002),
      )
      expect(unlike, room).toEqual([])
    }
  })

  it("has the number of each guest room on its low door in the hallway's front wall, seen from the hallway", () => {
    const { scene, show } = builtInn()
    const { hallway } = innWorld.rooms
    const low = hallway.doors.filter(({ facing }) => facing === "north")
    expect(low.some(({ to }) => to.room in innWorld.guestRooms)).toBe(true)
    expect(low.some(({ to }) => !(to.room in innWorld.guestRooms))).toBe(true)
    for (const door of low) {
      // Not right behind the door, which one would see through
      show(still(game({ ann: hall, bob: room3 })), "ann")
      scene.updateMatrixWorld()
      const signs = leavesOf(scene, door.id).flatMap(
        (leaf) => leaf.getObjectByName("door signs") ?? [],
      )
      if (!(door.to.room in innWorld.guestRooms)) {
        expect(signs, door.to.room).toEqual([])
        continue
      }
      expect(signs, door.to.room).toHaveLength(1)
      const middle = new Box3().setFromObject(signs[0]).getCenter(new Vector3())
      expect(seenAt(scene, middle), door.to.room).toBe("door signs")
    }
  })

  it("shows each door of the room in view open or shut, as it is", () => {
    const { scene, show } = builtInn()
    const door = innWorld.rooms.hallway.doors.find(
      ({ to }) => to.room === "room-3",
    )!
    const face = {
      ...{ x: (door.x + door.width / 2) / 3200, y: 1.2 },
      z: door.y / 3200 + 0.1,
    }
    const state = game({ ann: hall })
    const withDoor = (open: boolean) =>
      still({ ...state, doors: { ...state.doors, [door.id]: open } })
    show(withDoor(true), "ann")
    // Out of the way, with Room 3 beyond
    expect(seenAt(scene, face)).not.toBe("leaf")
    // Once it has swung shut
    show(later(withDoor(false)), "ann")
    expect(seenAt(scene, face)).toBe("leaf")
  })

  it("draws an open door between two rooms in view once, as one's own room has it", () => {
    const state = game({ ann: hall, bob: lobby })
    const id = "hallway/room-3"
    const { scene, show } = builtInn()
    show(still({ ...state, doors: { ...state.doors, [id]: true } }), "ann")
    const leaves: Vector3[] = []
    scene.updateMatrixWorld()
    scene.traverseVisible((object) => {
      if (object.name === `door ${id}`) {
        leaves.push(object.getWorldPosition(new Vector3()))
      }
    })
    const door = innWorld.rooms.hallway.doors.find((each) => each.id === id)!
    expect(leaves).toHaveLength(1)
    expect(leaves[0].z).toBeCloseTo(door.y / 3200 + 0.03)
    // The room beyond is drawn, so nothing dark hides it.
    expect(shownIn(scene)).not.toContain("opening")
    // Where it isn't, it is dark.
    const doors = { ...state.doors, [id]: true, "hallway/lobby": true }
    show(still({ ...state, doors }), "bob")
    expect(shownIn(scene)).toContain("opening")
  })

  describe("a door in a wall at the front or on the right", () => {
    const { hallway } = innWorld.rooms
    const doors = hallway.doors.filter(({ facing }) =>
      ["north", "west"].includes(facing ?? "south"),
    )
    const { mudPatch } = CONFIG

    /** The leaf of a door and its frame, as the hallway has them. */
    const partsOf = (scene: Scene, id: string) => {
      const parts: Object3D[] = []
      scene.traverse((side) => {
        const frame = side.getObjectByName("frame")
        if (side.name !== `side ${id}` || !frame) return
        const leaf = side.parent!.getObjectByName(`door ${id}`)!
        parts.push(leaf.getObjectByName("leaf")!, frame)
      })
      expect(parts).toHaveLength(2)
      return parts
    }
    const middleOfZone = ({ x, y, width, height }: (typeof doors)[number]) => ({
      x: x + width / 2,
      y: y + height / 2,
    })
    /** Halfway between two of them along the front, so that neither is near */
    const far = (() => {
      const [one, other] = doors.map(middleOfZone)
      return { x: (one.x + other.x) / 2, y: one.y }
    })()

    it("is seen through while it is shut and hides someone, or what lies on the floor", () => {
      const { scene, show } = builtInn()
      expect(doors.length).toBeGreaterThan(1)
      for (const door of doors) {
        const behind = middleOfZone(door)
        const patch = {
          x: behind.x - mudPatch.width / 2,
          y: behind.y - mudPatch.height / 2,
        }
        const states = {
          nobody: [game({ ann: far }), false],
          player: [game({ ann: behind }), true],
          other: [game({ ann: far, bob: behind }), true],
          guest: [game({ ann: far }, { guests: [guestAt(behind)] }), true],
          mud: [game({ ann: far }, { mud: [mudAt("m", patch)] }), true],
        } as const
        for (const [who, [state, isThrough]] of Object.entries(states)) {
          show(still(state), "ann", true)
          expect(partsOf(scene, door.id).map(isSeeThrough), who).toEqual([
            isThrough,
            isThrough,
          ])
        }
      }
    })

    it("is whole once it is open, and only its frame is seen through before someone", () => {
      const { scene, show } = builtInn()
      for (const door of doors) {
        const state = game({ ann: middleOfZone(door) })
        const open = { ...state.doors, [door.id]: true }
        show(still({ ...state, doors: open }), "ann", true)
        expect(partsOf(scene, door.id).map(isSeeThrough)).toEqual([false, true])
      }
    })

    it("fades little by little, but at once with reduced motion", () => {
      const { scene, show } = builtInn()
      const [door] = doors
      const opacityAfter = (steps: number, isCalm: boolean) => {
        const before = game({ ann: far })
        const step = before.step + 100
        show(still({ ...before, step }), "ann", isCalm)
        const now = game({ ann: middleOfZone(door) })
        for (let i = 1; i <= steps; i += 1) {
          show(still({ ...now, step: step + i }), "ann", isCalm)
        }
        const [leaf] = partsOf(scene, door.id) as Mesh[]
        return (leaf.material as Material).opacity
      }
      const end = opacityAfter(1, true)
      expect(end).toBeLessThan(0.5)
      const soon = opacityAfter(3, false)
      expect(soon).toBeGreaterThan(end)
      expect(soon).toBeLessThan(1)
      expect(opacityAfter(CONFIG.stepsPerSecond, false)).toBeCloseTo(end)
    })
  })

  describe("a door that opens or shuts", () => {
    const id = "hallway/room-3"
    const state = game({ ann: hall })
    const withDoor = (step: number, open: boolean): GameState => ({
      ...state,
      step,
      doors: { ...state.doors, [id]: open },
    })
    /** How far it has turned, from 0 shut to 1 open, at each of these steps. */
    const swingOf = (
      steps: readonly (readonly [number, boolean])[],
      reducedMotion = false,
    ) => {
      const open = find(
        sceneOf(withDoor(steps[0][0], true)).scene,
        `door ${id}`,
      ).rotation.y
      const { scene, show } = builtInn()
      let previous = withDoor(...steps[0])
      return steps.map(([step, isOpen]) => {
        const current = withDoor(step, isOpen)
        show({ previous, current, alpha: 0 }, "ann", reducedMotion)
        previous = current
        // Not -0 when shut
        return find(scene, `door ${id}`).rotation.y / open + 0
      })
    }

    it("swings open in about half a second", () => {
      const [shut, begun, half, done] = swingOf([
        ...[
          [100, false],
          [101, true],
        ],
        ...[
          [106, true],
          [112, true],
        ],
      ] as const)
      expect(shut).toBe(0)
      expect(begun).toBeLessThan(0.1)
      expect(half).toBeGreaterThan(0.2)
      expect(half).toBeLessThan(0.8)
      expect(done).toBe(1)
    })

    it("swings shut in about half a second", () => {
      const [open, , half, done] = swingOf([
        ...[
          [100, true],
          [101, false],
        ],
        ...[
          [106, false],
          [112, false],
        ],
      ] as const)
      expect(open).toBe(1)
      expect(half).toBeGreaterThan(0.2)
      expect(half).toBeLessThan(0.8)
      expect(done).toBe(0)
    })

    it("is dark behind while it swings shut, as the room beyond is gone", () => {
      const { scene, show } = builtInn()
      const isDarkAt = (step: number, isOpen: boolean) => {
        show(still(withDoor(step, isOpen)), "ann")
        return shownIn(scene).includes("opening")
      }
      expect(isDarkAt(100, true)).toBe(false)
      expect(isDarkAt(101, false)).toBe(true)
      expect(isDarkAt(106, false)).toBe(true)
      expect(isDarkAt(112, false)).toBe(false)
    })

    it("is at its end at once with reduced motion", () => {
      const swing = swingOf(
        [
          [100, false],
          [101, true],
        ] as const,
        true,
      )
      expect(swing).toEqual([0, 1])
    })

    it("is drawn as it is when it first comes into sight", () => {
      expect(swingOf([[100, true]] as const)).toEqual([1])
    })
  })

  it("shows a room behind a tall wall through its doorway", () => {
    const state = game({ ann: hall })
    const id = "hallway/room-3"
    const { scene, show } = builtInn()
    const door = innWorld.rooms.hallway.doors.find((each) => each.id === id)!
    const { x, y } = door.doorway!
    // Just inside Room 3, seen through the doorway and under the lintel
    const inside = { x: x / 3200 + 0.4, y: 0.02, z: y / 3200 - 0.1 }
    show(still({ ...state, doors: { ...state.doors, [id]: true } }), "ann")
    expect(seenAt(scene, inside)).toBe("floor")
    // Once it has swung shut
    show(later(still(state)), "ann")
    expect(seenAt(scene, inside)).toBe("leaf")
  })

  it("shows a room in front over the wall, as low as one's own", () => {
    const state = game({ ann: room3 })
    const id = "hallway/room-3"
    const { scene, show } = builtInn()
    const { doors, floors } = innWorld.rooms["room-3"]
    const { y } = doors[0].doorway!
    const [floor] = floors
    // In Room 3, by its front wall, where the hallway's tall wall would be
    // in front of it, with its lamps and pictures.
    for (const share of [0.52, 0.6, 0.68, 0.75]) {
      const x = (floor.x + share * floor.width) / 3200
      const spot = { x, y: 0, z: y / 3200 - 0.8 }
      show(still({ ...state, doors: { ...state.doors, [id]: true } }), "ann")
      // Or a loose board of it
      expect(["floor", "boards"], `${x}`).toContain(seenAt(scene, spot))
    }
  })

  it("has nothing hang on a wall in front where it is low", () => {
    const hallState = game({ ann: room3 })
    const id = "hallway/room-3"
    const { scene, show } = builtInn()
    const hallDoors = { ...hallState.doors, [id]: true }
    // The lamps on the hallway's side of Room 3's front wall
    const left = cornerOf("room-3").x
    const spots = lampSpots(innWorld.rooms.hallway).filter(
      ({ x }) => x > left + 6 && x < left + 17,
    )
    expect(spots.length).toBeGreaterThan(0)
    show(still({ ...hallState, doors: hallDoors }), "ann")
    for (const spot of spots) {
      expect(["lamps", "shades"]).not.toContain(seenAt(scene, spot))
    }
    // From the hallway they are there.
    show(still({ ...game({ ann: hall }), doors: hallDoors }), "ann")
    for (const spot of spots) expect(seenAt(scene, spot)).toBe("shades")

    // The keys on the lobby's wall, in front of the manager's room
    const own = game({ ann: ownRoom })
    const doors = { ...own.doors, "lobby/manager-room": true }
    show(still({ ...own, doors }), "ann")
    const names = shownIn(scene)
    for (const name of ["key rack", "key of room-3", "hour hand"]) {
      expect(names).not.toContain(name)
    }
  })

  it("has the name on a door turn with it", () => {
    const { scene, show } = namedInn()
    const door = innWorld.rooms.hallway.doors.find(
      ({ to }) => to.room === "room-1",
    )!
    const x = (door.x + door.width / 2) / 3200
    const state = game({ ann: hall })
    show(still({ ...state, doors: { ...state.doors, [door.id]: true } }), "ann")
    const onSign = { x, y: 1.2, z: door.y / 3200 + 0.1 }
    expect(seenAt(scene, onSign)).not.toBe("name sign")
    scene.updateMatrixWorld()
    const leaf = new Box3().setFromObject(find(scene, `door ${door.id}`))
    const sign = new Box3().setFromObject(find(scene, "name sign"))
    expect(leaf.containsBox(sign)).toBe(true)
  })

  it("has the name on a door leave its knob free", () => {
    const { scene, show } = namedInn()
    show(still(game({ ann: hall })), "ann")
    const door = innWorld.rooms.hallway.doors.find(
      ({ to }) => to.room === "room-1",
    )!
    const x = (door.x + door.width / 2) / 3200
    const [side, height] = [DOOR.width / 2 - 0.15, 0.7]
    const knob = { x: x + side, y: height, z: door.y / 3200 + 0.19 }
    expect(seenAt(scene, knob)).toBe("leaf")
  })

  it("asks on the door of a guest who has settled in not to disturb them", () => {
    const { scene, show } = builtInn()
    const room = "room-3"
    const door = innWorld.rooms.hallway.doors.find(
      ({ to }) => to.room === room,
    )!
    const x = (door.x + door.width / 2) / 3200
    const onCard = { x, y: 0.6, z: door.y / 3200 + 0.1 }
    const { guestDestination } = innWorld.guestRooms[room]
    const guest = { ...guestAt(guestDestination), room }
    const withGuest = (plan: "inspect" | "stay" | "out") =>
      game({ ann: hall }, { guests: [{ ...guest, plan }] })
    show(still(withGuest("inspect")), "ann")
    expect(seenAt(scene, onCard)).toBe("leaf")
    show(still(withGuest("stay")), "ann")
    expect(seenAt(scene, onCard)).toBe("do not disturb")
    // On its leaf, as it turns with it
    scene.updateMatrixWorld()
    const leaf = find(scene, `door ${door.id}`)
    const card = leaf.getObjectByName("do not disturb")!
    const bounds = new Box3().setFromObject(leaf)
    expect(bounds.containsBox(new Box3().setFromObject(card))).toBe(true)
    // Nobody is in there to disturb.
    show(still(withGuest("out")), "ann")
    expect(seenAt(scene, onCard)).toBe("leaf")
    show(still(game({ ann: hall })), "ann")
    expect(seenAt(scene, onCard)).toBe("leaf")
  })

  it("asks on the low door in the hallway's front wall of a guest who has settled in not to disturb them, seen from the hallway", () => {
    const { scene, show } = builtInn()
    const { hallway } = innWorld.rooms
    const low = hallway.doors.filter(
      ({ facing, to }) => facing === "north" && to.room in innWorld.guestRooms,
    )
    expect(low.length).toBeGreaterThan(0)
    for (const door of low) {
      const { room } = door.to
      const inside = innWorld.guestRooms[room].guestDestination
      const guest = { ...guestAt(inside), room }
      const withGuest = (plan: "inspect" | "stay") =>
        game({ ann: hall, bob: inside }, { guests: [{ ...guest, plan }] })
      const card = signedLeafOf(scene, door.id).getObjectByName(
        "do not disturb",
      )!
      expect(card, room).toBeDefined()
      scene.updateMatrixWorld()
      const onCard = new Box3().setFromObject(card).getCenter(new Vector3())
      show(still(withGuest("inspect")), "ann")
      expect(seenAt(scene, onCard), room).toBe("leaf")
      show(still(withGuest("stay")), "ann")
      expect(seenAt(scene, onCard), room).toBe("do not disturb")
      // Not from inside, where the hallway isn't drawn
      show(still(withGuest("stay")), "bob")
      expect(shownIn(scene), room).not.toContain("do not disturb")
      show(still(game({ ann: hall })), "ann")
      expect(seenAt(scene, onCard), room).toBe("leaf")
    }
  })

  it("shows on the door of a guest who wants a towel that they do, and not to come in", () => {
    const { scene, show } = builtInn()
    for (const room of Object.keys(innWorld.guestRooms)) {
      const door = innWorld.rooms.hallway.doors.find(
        ({ to }) => to.room === room,
      )!
      const leaf =
        door.facing === "north"
          ? signedLeafOf(scene, door.id)
          : find(scene, `door ${door.id}`)
      const sign = leaf.getObjectByName("wants a towel")!
      expect(sign, room).toBeDefined()
      scene.updateMatrixWorld()
      const onSign = new Box3().setFromObject(sign).getCenter(new Vector3())
      const guest: Guest = {
        ...guestAt(innWorld.guestRooms[room].guestDestination),
        ...{ room, plan: "stay" },
      }
      const wants = { what: "towel", since: 0 } as const
      const withGuest = (change: Partial<Guest>) =>
        game({ ann: hall }, { guests: [{ ...guest, ...change }] })
      show(still(withGuest({ wants })), "ann")
      expect(seenAt(scene, onSign), room).toBe("wants a towel")
      show(still(withGuest({ wants: { what: "toilet", since: 0 } })), "ann")
      expect(seenAt(scene, onSign), room).toBe("toilet is blocked")
      show(still(withGuest({ wants: { what: "coffee", since: 0 } })), "ann")
      expect(seenAt(scene, onSign), room).toBe("wants a coffee")
      // Also while they are out for a while
      show(still(withGuest({ wants, plan: "out" })), "ann")
      expect(seenAt(scene, onSign), room).toBe("wants a towel")
      show(still(withGuest({})), "ann")
      expect(seenAt(scene, onSign), room).toBe("do not disturb")
    }
  })

  it("asks on the door of a guest who is out to make up their room, until that is done", () => {
    const { scene, show } = builtInn()
    const CARDS = ["do not disturb", "wants a towel", "make up room"]
    for (const room of Object.keys(innWorld.guestRooms)) {
      const door = innWorld.rooms.hallway.doors.find(
        ({ to }) => to.room === room,
      )!
      const leaf =
        door.facing === "north"
          ? signedLeafOf(scene, door.id)
          : find(scene, `door ${door.id}`)
      const sign = leaf.getObjectByName("make up room")!
      expect(sign, room).toBeDefined()
      scene.updateMatrixWorld()
      const onSign = new Box3().setFromObject(sign).getCenter(new Vector3())
      const guest: Guest = {
        ...{ ...guestAt(innWorld.wayOut!), room, plan: "out" },
      }
      const bed = innWorld.rooms[room].fixtures[0].id
      const [thing] = innWorld.rooms[room].litter
      const cardsWith = (
        change: Partial<Guest>,
        { done = false, isThingBack = true } = {},
      ) => {
        const state = game({ ann: hall })
        const at = isThingBack
          ? ({ kind: "putAway" } as const)
          : ({ kind: "floor", x: thing.x, y: thing.y } as const)
        const others = Object.keys(state.litter).map(
          (id) => [id, { kind: "putAway" }] as const,
        )
        // The other rooms are ready.
        const made = Object.keys(state.fixtures).map(
          (id) => [id, { done: true, work: 0 }] as const,
        )
        const empty = Object.keys(state.bins).map((bin) => [bin, 0] as const)
        show(
          still({
            ...{ ...state, guests: [{ ...guest, ...change }] },
            fixtures: { ...Object.fromEntries(made), [bed]: { done, work: 0 } },
            litter: { ...Object.fromEntries(others), [thing.id]: at },
            bins: Object.fromEntries(empty),
          }),
          "ann",
        )
        const shown = CARDS.filter((name) => shownIn(scene).includes(name))
        expect(shown.length).toBeLessThanOrEqual(1)
        if (shown[0] === "make up room")
          expect(seenAt(scene, onSign), room).toBe("make up room")
        return shown
      }
      const wants = { what: "towel", since: 0 } as const
      const done = { done: true }
      expect(cardsWith({}), room).toEqual(["make up room"])
      expect(cardsWith({ plan: "comeBack" })).toEqual(["make up room"])
      expect(cardsWith({}, { done: true, isThingBack: false })).toEqual([
        "make up room",
      ])
      expect(cardsWith({}, done)).toEqual([])
      expect(cardsWith({ wants })).toEqual(["wants a towel"])
      expect(cardsWith({ plan: "stay" })).toEqual(["do not disturb"])
      // They will see to it when they get there.
      expect(cardsWith({ plan: "walk" })).toEqual([])
      // Nobody has it any more.
      expect(cardsWith({ plan: "leave" })).toEqual(["make up room"])
      expect(cardsWith({ plan: "leave" }, done)).toEqual([])
    }
  })

  it("takes away whoever has left the inn", () => {
    const state = game({ ann: hall }, { guests: [guestAt(hall)] })
    const { scene, show } = sceneOf(state)
    show(still({ ...state, guests: [] }), "ann")
    // Not only hidden: they would pile up.
    expect(scene.getObjectByName("gus")).toBeUndefined()
    show(still(state), "ann")
    expect(shownIn(scene)).toContain("gus")
  })

  it("shows only the background to someone who isn't in the game", () => {
    const { scene, show, showEverything } = createInnScene(innWorld)
    const state = game({ ann: hall })
    show(still(state), "ann")
    const background = (scene.background as Color).getHex()
    for (const before of [showEverything, () => show(still(state), "ann")]) {
      before()
      expect(show(still(state), "zoe")).toBeUndefined()
      expect(shownIn(scene)).toEqual([])
    }
    show(still(state), "ann")
    expect(shownIn(scene)).toContain("ann")

    const other = createInnScene(innWorld)
    other.show(still(state), "zoe")
    expect((other.scene.background as Color).getHex()).toBe(background)
  })

  it("has people some of the way between two states", () => {
    const next = { ...hall, x: hall.x + 600 }
    const { scene, show } = sceneOf(game({ ann: hall }))
    const place = show(
      {
        previous: game({ ann: hall }),
        current: game({ ann: next }),
        alpha: 0.5,
      },
      "ann",
    )
    expect(place).toEqual({ ...hall, x: hall.x + 300 })
    const { x, z } = toSpace(place!)
    expect(spotOf(scene, "ann")).toMatchObject({ x, z })
  })

  it("has the player it is drawn for further on their way, if that is said", () => {
    const next = { ...hall, x: hall.x + 600 }
    const inn = sceneOf(game({ ann: hall, bob: hall }))
    const frame: Frame = {
      previous: game({ ann: hall, bob: hall }),
      current: game({ ann: next, bob: next }),
      alpha: 0.25,
      ownAlpha: 0.75,
    }
    const place = { ...hall, x: hall.x + 450 }
    expect(inn.show(frame, "ann")).toEqual(place)
    const spots = ["ann", "bob"].map((id) => spotOf(inn.scene, id))
    const ann = toSpace(place)
    const bob = toSpace({ ...hall, x: hall.x + 150 })
    expect(spots[0]).toMatchObject({ x: ann.x, z: ann.z })
    expect(spots[1]).toMatchObject({ x: bob.x, z: bob.z })
  })

  it("has guests some of the way between two states, too", () => {
    const next = { ...hall, y: hall.y + 400 }
    const { scene, show } = sceneOf(game({ ann: hall }))
    show(
      {
        previous: game({ ann: hall }, { guests: [guestAt(hall)] }),
        current: game({ ann: hall }, { guests: [guestAt(next)] }),
        alpha: 0.25,
      },
      "ann",
    )
    const { x, z } = toSpace({ ...hall, y: hall.y + 100 })
    expect(spotOf(scene, "gus")).toMatchObject({ x, z })
  })

  it("goes by who people are, not by their place in the list", () => {
    const elsewhere = at("hallway", 5, 8)
    const frame: Frame = {
      previous: game(
        { zoe: elsewhere, ann: hall },
        { guests: [{ ...guestAt(elsewhere), id: "gil" }, guestAt(hall)] },
      ),
      current: game({ ann: hall }, { guests: [guestAt(hall)] }),
      alpha: 0.5,
    }
    const { scene, show } = builtInn()
    expect(show(frame, "ann")).toEqual(hall)
    const { x, z } = toSpace(hall)
    for (const name of ["ann", "gus"]) {
      expect(spotOf(scene, name)).toMatchObject({ x, y: 0, z })
    }
  })
})

describe("people", () => {
  /** The way someone's face points, as east and south. */
  const facing = (scene: Scene, name: string) => {
    const ahead = new Vector3(0, 0, 1).applyQuaternion(
      find(scene, name).quaternion,
    )
    return [Math.round(ahead.x * 100) / 100, Math.round(ahead.z * 100) / 100]
  }
  const moved = (x: number, y: number) => ({
    ...hall,
    x: hall.x + x,
    y: hall.y + y,
  })
  const half = 0.71

  /** Where every corner of someone is in the inn, as they hold themselves. */
  const cornersOf = (scene: Scene, name: string) => {
    scene.updateMatrixWorld()
    const mesh = find(scene, name) as SkinnedMesh
    const { count } = mesh.geometry.getAttribute("position")
    return Array.from({ length: count }, (_, i) =>
      mesh.localToWorld(mesh.getVertexPosition(i, new Vector3())),
    )
  }
  const topOf = (scene: Scene, name: string) =>
    Math.max(...cornersOf(scene, name).map(({ y }) => y))

  it.each([
    ["east", 600, 0, [1, 0]],
    ["north", 0, -600, [0, -1]],
    ["north-west", -424, -424, [-half, -half]],
  ])("face %s when they last moved that way", (_, x, y, way) => {
    const { scene, show } = sceneOf(game({ ann: hall }))
    const next = game({ ann: moved(x, y) })
    show({ previous: game({ ann: hall }), current: next, alpha: 0 }, "ann")
    show(later(still(next)), "ann")
    expect(facing(scene, "ann")).toEqual(way)
  })

  it("stand as they did while they are only put right a little", () => {
    const step = 2 * CONFIG.stepsPerSecond
    const spot = moved(550, 0)
    const drawn = (frame: Frame) => {
      const { scene, show } = sceneOf(game({ ann: hall }))
      show(later(still(game({ ann: moved(600, 0) }))), "ann")
      show(frame, "ann")
      return { way: facing(scene, "ann"), corners: cornersOf(scene, "ann") }
    }
    const eased = drawn({
      previous: game({ ann: moved(600, 0) }, { step: step - 1 }),
      current: game({ ann: moved(500, 0) }, { step }),
      alpha: 0.5,
      ownWay: { previous: moved(600, 0), current: moved(600, 0) },
    })
    expect(eased.way).toEqual([1, 0])
    const standing = drawn({
      ...still(game({ ann: spot }, { step })),
      alpha: 0.5,
      ownWay: { previous: moved(600, 0), current: moved(600, 0) },
    })
    eased.corners.forEach((corner, i) => {
      expect(corner.distanceTo(standing.corners[i])).toBeLessThan(0.001)
    })
  })

  it("turn there smoothly, and soon", () => {
    const { scene, show } = sceneOf(game({ ann: hall }))
    const turnedAfter = (steps: number) => {
      show(still(game({ ann: moved(0, -600) }, { step: steps })), "ann")
      const [, south] = facing(scene, "ann")
      return south
    }
    const turns = [0, 1, 2, 3, 4, 8].map(turnedAfter)
    expect(turns[0]).toBe(1)
    expect(turns).toEqual(turns.toSorted((a, b) => b - a))
    expect(turns[2]).toBeGreaterThan(-1)
    expect(turns[5]).toBe(-1)
  })

  it("turn again when they go another way", () => {
    const { scene, show } = sceneOf(game({ ann: hall }))
    show(still(game({ ann: moved(600, 0) })), "ann")
    show(later(still(game({ ann: moved(600, 600) }))), "ann")
    expect(facing(scene, "ann")).toEqual([0, 1])
  })

  it("turn even if the step they moved in was never drawn", () => {
    const { scene, show } = sceneOf(game({ ann: hall }))
    show(later(still(game({ ann: moved(-600, 0) }))), "ann")
    expect(facing(scene, "ann")).toEqual([-1, 0])
  })

  it("turn while they are in another room, too", () => {
    const places = { ann: room3, bob: hall }
    const { scene, show } = sceneOf(game(places))
    show(still(game({ ...places, bob: moved(600, 0) })), "ann")
    show(later(still(game({ ann: hall, bob: moved(600, 0) }))), "ann")
    expect(facing(scene, "bob")).toEqual([1, 0])
  })

  it("face into the room at first, and when they come through a door", () => {
    const { scene, show } = sceneOf(game({ ann: room3 }))
    expect(facing(scene, "ann")).toEqual([0, 1])
    const north = later(still(game({ ann: { ...room3, y: room3.y - 600 } })))
    show(north, "ann")
    // At once, as nobody saw them turn: into the hallway through a door at
    // its back.
    show(still(game({ ann: hall }, { step: north.current.step })), "ann")
    expect(facing(scene, "ann")).toEqual([0, 1])
    // And back through the door at the front of Room 3, away from it
    show(still(game({ ann: room3 }, { step: north.current.step + 1 })), "ann")
    expect(facing(scene, "ann")).toEqual([0, -1])
  })

  it("face away from a door in a side or front wall that they come through", () => {
    const { rooms } = innWorld
    // The one to Room 3, where they come from
    const first = rooms.hallway.doors.find(({ to }) => to.room === "room-3")!
    const others = rooms.hallway.doors.filter((door) => door !== first)
    for (const [side, way] of [
      ["east", [1, 0]],
      ["west", [-1, 0]],
      ["north", [0, -1]],
    ] as const) {
      const world = {
        ...innWorld,
        rooms: {
          ...rooms,
          hallway: {
            ...rooms.hallway,
            doors: [{ ...first, facing: side }, ...others],
          },
        },
      }
      const { scene, show } = createInnScene(world)
      show(still(game({ ann: room3 })), "ann")
      show(still(game({ ann: hall }, { step: 1 })), "ann")
      expect(facing(scene, "ann")).toEqual(way)
    }
  })

  it("face each other while they talk, and not whoever else is there", () => {
    const places = { ann: moved(-3200, 0), bob: moved(0, 4800) }
    const { scene, show } = sceneOf(game(places, { guests: [guestAt(hall)] }))
    const state = game(places, { guests: [guestAt(hall)] })
    const talk = { guest: "gus", line: "needsRoom", since: 0 } as const
    const [ann, bob] = state.players
    const talking = { ...state, players: [{ ...ann, talk }, bob] }
    show(later(still(talking)), "ann")
    expect(facing(scene, "ann")).toEqual([1, 0])
    expect(facing(scene, "gus")).toEqual([-1, 0])
    expect(facing(scene, "bob")).toEqual([0, 1])
  })

  it("bend over what they work on, until they walk away from it", () => {
    const state = game({ ann: hall }, { mud: [mudAt("a", hall)] })
    const working = {
      ...state,
      players: [{ ...state.players[0], workIn: 0 }],
    }
    const { scene, show } = sceneOf(state)
    const upright = topOf(scene, "ann")
    show(later(still(working)), "ann")
    expect(topOf(scene, "ann")).toBeLessThan(upright - 0.08)

    const { current } = later(still(working))
    const [ann] = current.players
    const leaving = {
      ...current,
      players: [{ ...ann, place: moved(-600, 0) }],
      step: current.step + 1,
    }
    show({ previous: current, current: leaving, alpha: 0.1 }, "ann")
    expect(topOf(scene, "ann")).toBeGreaterThan(upright - 0.03)
  })

  it("have nothing left of what they did in the room before", () => {
    const state = game({ ann: hall }, { mud: [mudAt("a", hall)] })
    const working = {
      ...state,
      players: [{ ...state.players[0], workIn: 0 }],
    }
    const { scene, show } = sceneOf(working)
    const bent = topOf(scene, "ann")
    const arrived = game({ ann: room3 }, { step: 1 })
    show(still(arrived), "ann")
    const after = topOf(scene, "ann")
    const upright = topOf(sceneOf(arrived).scene, "ann")
    expect(upright).toBeGreaterThan(bent + 0.08)
    expect(after).toBeCloseTo(upright, 5)
  })

  it("take turns to speak, with a hand up", () => {
    const guests = [guestAt(hall)]
    const state = game({ ann: moved(-3200, 0) }, { guests })
    const talk = { guest: "gus", line: "needsRoom", since: 0 } as const
    const players = [{ ...state.players[0], talk }]
    const { scene, show } = builtInn()
    const handOf = (name: string) => {
      const { skeleton } = find(scene, name) as SkinnedMesh
      const forearm = skeleton.bones[JOINTS.indexOf("rightForearm")]
      return forearm.localToWorld(new Vector3(0, -BODY.arm.lower, 0)).y
    }
    const spoke = { ann: 0, gus: 0, both: 0 }
    const round = TURN_SECONDS * CONFIG.stepsPerSecond
    for (let step = 0; step < round; step += 1) {
      show(still({ ...state, players, step }), "ann")
      scene.updateMatrixWorld()
      const [ann, gus] = ["ann", "gus"].map((name) => handOf(name) > 0.58)
      if (ann) spoke.ann += 1
      if (gus) spoke.gus += 1
      if (ann && gus) spoke.both += 1
    }
    expect(spoke.ann).toBeGreaterThan(round / 5)
    expect(spoke.gus).toBeGreaterThan(round / 5)
    expect(spoke.both).toBe(0)
  })

  /** Walks 20 steps to the east, drawn four times in each. */
  const walkEast = (reducedMotion = false) => {
    const inn = sceneOf(game({ ann: hall }))
    const at = (step: number) => game({ ann: moved(step * 600, 0) }, { step })
    const pictures = Array.from({ length: 80 }, (_, i) => {
      const step = Math.floor(i / 4)
      const [previous, current] = [at(step), at(step + 1)]
      inn.show({ previous, current, alpha: (i % 4) / 4 }, "ann", reducedMotion)
      return cornersOf(inn.scene, "ann")
    })
    return { ...inn, pictures, at }
  }

  it.each([false, true])(
    "walk without sliding (reduced motion: %s)",
    (reducedMotion) => {
      const { pictures } = walkEast(reducedMotion)
      // Once they have turned, the soles on the floor stay where they are.
      let planted = 0
      pictures.slice(24, -1).forEach((before, i) => {
        const after = pictures[25 + i]
        before.forEach((corner, at) => {
          if (corner.y > 1e-6 || after[at].y > 1e-6) return
          planted += 1
          expect(after[at].distanceTo(corner)).toBeLessThan(0.012)
        })
      })
      expect(planted).toBeGreaterThan(200)
    },
  )

  it("bob a little as they walk, and stand still when they are still", () => {
    const { scene, show, pictures, at } = walkEast()
    const tops = pictures.map((all) => Math.max(...all.map(({ y }) => y)))
    const spread = Math.max(...tops.slice(20)) - Math.min(...tops.slice(20))
    expect(spread).toBeGreaterThan(0.02)
    expect(spread).toBeLessThan(0.15)

    const stopped = [40, 47].map((step) => {
      show(still({ ...at(20), step }), "ann")
      return cornersOf(scene, "ann")
    })
    // All they do is breathe and look round, with their feet where they are.
    const [feet, heights] = [
      stopped.map((all) => all.filter(({ y }) => y < 0.1)),
      stopped.map((all) => Math.max(...all.map(({ y }) => y))),
    ]
    expect(feet[0]).toEqual(feet[1])
    expect(Math.abs(heights[0] - heights[1])).toBeLessThan(0.01)
  })

  it("don't bob with reduced motion", () => {
    const { pictures } = walkEast(true)
    const tops = pictures
      .slice(20)
      .map((all) => Math.max(...all.map(({ y }) => y)))
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(0.002)
  })

  it("are told apart: the first player, the second and a guest", () => {
    const { scene } = sceneOf(
      game({ ann: hall, bob: hall }, { guests: [guestAt(hall)] }),
    )
    const shapes = ["ann", "bob", "gus"].map(
      (name) => (find(scene, name) as Mesh).geometry,
    )
    expect(new Set(shapes).size).toBe(3)
  })

  it("keep their own coat while others come and go", () => {
    const { scene, show } = sceneOf(game({ ann: hall, bob: hall, cat: hall }))
    const coatOf = (name: string) => (find(scene, name) as Mesh).geometry
    const [ann, bob, cat] = ["ann", "bob", "cat"].map(coatOf)
    show(still(game({ cat: hall, bob: hall })), "bob")
    expect([coatOf("bob"), coatOf("cat")]).toEqual([bob, cat])

    // Two who play together never have the same one.
    show(still(game({ bob: hall })), "bob")
    show(still(game({ bob: hall, dan: hall })), "bob")
    expect(coatOf("bob")).toBe(bob)
    expect(coatOf("dan")).toBe(ann)
    show(still(game({ dan: hall, eve: hall })), "dan")
    expect(coatOf("dan")).toBe(ann)
    expect(coatOf("eve")).toBe(bob)
  })

  it("look wet only while they are", () => {
    const wet = guestAt(hall)
    const { scene, show } = sceneOf(game({ ann: hall }, { guests: [wet] }))
    const shapeNow = () => (find(scene, "gus") as Mesh).geometry
    const soaked = shapeNow()
    const dry = game({ ann: hall }, { guests: [{ ...wet, wet: false }] })
    show(still(dry), "ann")
    expect(shapeNow()).not.toBe(soaked)
    show(still(game({ ann: hall }, { guests: [wet] })), "ann")
    expect(shapeNow()).toBe(soaked)
  })

  it("are always in sight from the chest up, beside a bed too", () => {
    for (const map of ["room-3", "room-1"]) {
      const { scene } = sceneOf(game({ ann: at(map, 9, 10) }))
      find(scene, "ann").visible = false
      // Those are seen through: see "are in sight wherever ... someone stands".
      const standing = standingPartsOf(scene).filter(({ visible }) => visible)
      for (const part of standing) part.visible = false
      const isSeen = createSight(scene)
      for (const part of standing) part.visible = true
      for (let x = 6.6; x < 17; x += 0.2) {
        for (let y = 7.6; y < 15; y += 0.2) {
          const spot = at(map, x, y)
          if (isStuck(spot, innWorld.rooms[map], CONFIG)) continue
          expect(isSeen(toSpace(spot, 0.8)), `${x}, ${y}`).toBe(true)
        }
      }
    }
  })
})

describe("people at work", () => {
  const boxOf = (scene: Scene, name: string) => {
    scene.updateMatrixWorld()
    return new Box3().setFromObject(find(scene, name), true)
  }
  /** Ann at work, or not, beside mud in the hallway. */
  const beside = (x: number, y: number, isWorking = true, work = 5) => {
    const mud = { ...mudAt("a", hall), work }
    const place = {
      ...hall,
      x: hall.x + CONFIG.mudPatch.width / 2 + x,
      y: hall.y + CONFIG.mudPatch.height / 2 + y,
    }
    const state = game({ ann: place }, { mud: [mud] })
    const [ann] = state.players
    return {
      ...state,
      players: [isWorking ? { ...ann, workIn: 0 } : ann],
    }
  }
  const middle = toSpace({
    x: hall.x + CONFIG.mudPatch.width / 2,
    y: hall.y + CONFIG.mudPatch.height / 2,
  })

  it.each([
    ["west", -3600, 0],
    ["south", 0, 3600],
    ["north-east", 2400, -2400],
  ])("have a mop on the mud from the %s of it", (_, x, y) => {
    const { scene, show } = sceneOf(beside(x, y, false))
    expect(shownIn(scene)).not.toContain("ann: mop")
    show(later(still(beside(x, y))), "ann")
    const { min, max } = boxOf(scene, "ann: mop")
    expect(min.y).toBeGreaterThan(-0.05)
    expect(min.y).toBeLessThan(0.1)
    // The lowest part of it
    const mop = find(scene, "ann: mop") as Mesh
    const places = mop.geometry.getAttribute("position")
    const low = Array.from({ length: places.count }, (_, i) =>
      mop.localToWorld(new Vector3().fromBufferAttribute(places, i)),
    ).filter((point) => point.y < min.y + 0.06)
    const mean = low
      .reduce((sum, point) => sum.add(point), new Vector3())
      .divideScalar(low.length)
    expect(Math.hypot(mean.x - middle.x, mean.z - middle.z)).toBeLessThan(0.3)
    expect(max.y).toBeGreaterThan(0.5)
    // Its strings lie on the floor, however far down the handle is.
    const up = new Vector3(0, 1, 0).transformDirection(mop.matrixWorld)
    expect(up.y).toBeGreaterThan(0.9)
    // Gone again when they walk away
    const { current } = later(still(beside(x, y)))
    const left = { ...beside(x + 300, y), step: current.step + 1 }
    show({ previous: current, current: left, alpha: 0.5 }, "ann")
    expect(shownIn(scene)).not.toContain("ann: mop")
  })

  it("have their hands on the mop and their eyes on it, as it goes to and fro", () => {
    for (const isCalm of [false, true]) {
      const state = beside(0, 3600)
      const { scene, show } = builtInn()
      const feet: number[] = []
      for (let step = 0; step < 300; step += 1) {
        show(still({ ...state, step }), "ann", isCalm)
        if (step < CONFIG.stepsPerSecond) continue
        const { bones } = (find(scene, "ann") as SkinnedMesh).skeleton
        // They don't look round or shift their weight in the middle of it.
        expect(Math.abs(bones[JOINTS.indexOf("body")].rotation.z)).toBeLessThan(
          1e-6,
        )
        const foot = spotOf(scene, "ann: mop")
        feet.push(foot.x)
        const [handle] = find(scene, "ann: mop").children
        const line = new Line3(foot, handle.localToWorld(new Vector3(0, 1, 0)))
        for (const name of ["leftForearm", "rightForearm"] as const) {
          const hand = bones[JOINTS.indexOf(name)].localToWorld(
            new Vector3(0, -BODY.arm.lower, 0),
          )
          const near = line.closestPointToPoint(hand, true, new Vector3())
          expect(hand.distanceTo(near)).toBeLessThan(0.07)
        }
      }
      const range = Math.max(...feet) - Math.min(...feet)
      if (isCalm) expect(range).toBeLessThan(1e-6)
      else expect(range).toBeGreaterThan(0.25)
    }
  })

  it.each([
    ...[-1, 0, 1].flatMap((x) => [-1, 1].map((y) => [x, y])),
    ...[-1, 1].map((x) => [x, 0]),
  ])("hide little of the mud they mop from %i, %i", (x, y) => {
    const { scene, show } = builtInn()
    const state = beside(x * 3000, y * 3000)
    show(still(state), "ann")
    show(later(still(state)), "ann")
    const isSeen = createSight(scene)
    const { width, height } = CONFIG.mudPatch
    const parts = [-0.4, -0.2, 0, 0.2, 0.4].flatMap((right) =>
      [-0.35, 0, 0.35].map((down) => ({
        x: middle.x + (right * width) / CONFIG.unitsPerTile,
        y: 0.06,
        z: middle.z + (down * height) / CONFIG.unitsPerTile,
      })),
    )
    const seen = parts.filter((part) => isSeen(part)).length
    expect(seen / parts.length).toBeGreaterThan(0.4)
  })

  const [bed] = innWorld.rooms["room-1"].fixtures

  it("lean over the bed with their hands on it", () => {
    const place = {
      x: bed.x + bed.width / 2,
      y: bed.y + bed.height + CONFIG.playerHalfSize + 1,
    }
    const state = game({ ann: place })
    const making = {
      ...state,
      players: [{ ...state.players[0], workIn: 0 }],
      fixtures: { ...state.fixtures, [bed.id]: { done: false, work: 10 } },
    }
    const { scene, show } = sceneOf(making)
    show(later(still(making)), "ann")
    scene.updateMatrixWorld()
    const { skeleton } = find(scene, "ann") as SkinnedMesh
    for (const name of ["leftForearm", "rightForearm"] as const) {
      const hand = skeleton.bones[JOINTS.indexOf(name)].localToWorld(
        new Vector3(0, -BODY.arm.lower, 0),
      )
      expect(hand.z).toBeLessThan(toSpace(place).z - 0.45)
      expect(hand.y).toBeLessThan(0.75)
    }
  })
})

describe("someone with nothing to do", () => {
  const [lid, head] = ["leftLid", "head"].map((name) =>
    JOINTS.indexOf(name as (typeof JOINTS)[number]),
  )
  const watch = (reducedMotion = false) => {
    const { scene, show } = builtInn()
    const seen: Record<string, number[]> = { ann: [], bob: [], gus: [] }
    const guests = [{ ...guestAt(hall), wet: false }]
    for (let step = 0; step < 400; step += 1) {
      const state = game({ ann: hall, bob: hall }, { guests, step })
      show(still(state), "ann", reducedMotion)
      for (const [name, list] of Object.entries(seen)) {
        const { bones } = (find(scene, name) as SkinnedMesh).skeleton
        list.push(bones[lid].rotation.x + 10 * bones[head].rotation.y)
      }
    }
    return Object.values(seen)
  }

  it("blinks and looks round, each in their own time", () => {
    const seen = watch()
    for (const list of seen) expect(new Set(list).size).toBeGreaterThan(20)
    expect(seen[0]).not.toEqual(seen[1])
    expect(seen[1]).not.toEqual(seen[2])
  })

  it("is quite still with reduced motion", () => {
    for (const list of watch(true)) expect(new Set(list).size).toBe(1)
  })
})

/** The steps at which they get up in the opening scene, and at which it is over. */
const LENGTH = Object.values(CONFIG.scene.steps).reduce((a, b) => a + b)
const GET_UP = LENGTH - CONFIG.scene.steps.getUp

describe("people in bed in the opening scene", () => {
  const [DARK, TEXTS] = [130, 260]
  const opening = createGame(innWorld, {
    ...{ seed: 1, players: ["ann", "bob", "cat"], scene: true },
  })
  let inn: InnScene
  beforeEach(() => {
    inn = builtInn()
  })
  const showAt = (step: number, playFrom: number | null = null, alpha = 0) =>
    inn.show({ ...still({ ...opening, step, playFrom }), alpha }, "ann")
  const jointOf = (id: string, joint: (typeof JOINTS)[number]) => {
    inn.scene.updateMatrixWorld()
    const { bones } = (find(inn.scene, id) as SkinnedMesh).skeleton
    return bones[JOINTS.indexOf(joint)]
  }
  const jointsOf = (id: string) =>
    JOINTS.map((joint) => jointOf(id, joint).getWorldPosition(new Vector3()))
  const clothOf = (name: string) =>
    Float32Array.from(
      (find(inn.scene, name) as Mesh).geometry.getAttribute("position").array,
    )

  it("are asleep with their heads on their pillows, and the rest stand", () => {
    showAt(DARK)
    const corner = cornerOf("manager-room")
    for (const [id, east, south] of [
      ["ann", 1.5, 4.8],
      ["bob", 1.6, 6.8],
    ] as const) {
      const [x, z] = [corner.x + east, corner.z + south]
      const [hips, neck] = [jointOf(id, "body"), jointOf(id, "head")].map(
        (joint) => joint.getWorldPosition(new Vector3()),
      )
      expect(Math.abs(neck.x - x)).toBeLessThan(0.1)
      expect(Math.abs(neck.z - z)).toBeLessThan(0.1)
      expect(neck.y - hips.y).toBeLessThan(0.15)
      expect(jointOf(id, "leftLid").rotation.x).toBeCloseTo(-LID.shut)
    }
    expect(spotOf(inn.scene, "cat").y).toBe(0)
    expect(
      jointOf("cat", "head").getWorldPosition(new Vector3()).y,
    ).toBeCloseTo(BODY.neck, 1)
  })

  it("lie under a quilt and a blanket, which are as ever in play", () => {
    const made = ["quilt", "blanket"].map((name) => {
      showAt(LENGTH, LENGTH)
      const inPlay = clothOf(name)
      showAt(DARK)
      expect(clothOf(name)).not.toEqual(inPlay)
      return [name, inPlay] as const
    })
    showAt(TEXTS, TEXTS)
    showAt(TEXTS + 10, TEXTS)
    for (const [name, inPlay] of made) expect(clothOf(name)).toEqual(inPlay)
  })

  it("are where play has them as it begins, without a jump", () => {
    for (const id of ["ann", "bob"]) {
      showAt(LENGTH - 1, null, 0.9)
      const last = jointsOf(id)
      showAt(LENGTH, LENGTH)
      jointsOf(id).forEach((joint, i) => {
        expect(joint.distanceTo(last[i])).toBeLessThan(0.02)
      })
      expect(spotOf(inn.scene, id).y).toBe(0)
    }
  })

  it("are shown the same to whoever comes in halfway", () => {
    showAt(TEXTS + 20)
    const shown = jointsOf("ann")
    const late = createInnScene(innWorld)
    late.show(still({ ...opening, step: TEXTS + 20 }), "ann")
    late.scene.updateMatrixWorld()
    const { bones } = (find(late.scene, "ann") as SkinnedMesh).skeleton
    bones.forEach((bone, i) => {
      const at = bone.getWorldPosition(new Vector3())
      expect(at.distanceTo(shown[i])).toBeLessThan(0.02)
    })
    late.dispose()
  })
})

describe("the phone by the bed", () => {
  const [first] = sceneTexts()
  const screenAt = (step: number, playFrom: number | null = null) => {
    const { scene } = sceneOf(game({ ann: ownRoom }, { step, playFrom }))
    const screen = find(scene, "screen") as Mesh
    const { uLight } = (screen.material as ShaderMaterial).uniforms
    return { scene, screen, light: (uLight.value as Color).b }
  }

  it("has a screen that shines from the first text until they get up", () => {
    expect(screenAt(first - 1).screen.visible).toBe(false)
    const { scene, screen, light } = screenAt(first + 10)
    expect(screen.visible).toBe(true)
    const middle = new Box3().setFromObject(screen).getCenter(new Vector3())
    expect(seenAt(scene, middle)).toBe("screen")
    const fading = screenAt(GET_UP + 3)
    expect(fading.screen.visible).toBe(true)
    expect(fading.light).toBeLessThan(light)
    expect(screenAt(GET_UP + 15).screen.visible).toBe(false)
  })

  it("is dark in play, and soon after the scene is skipped", () => {
    expect(screenAt(0, 0).screen.visible).toBe(false)
    expect(screenAt(LENGTH, LENGTH).screen.visible).toBe(false)
    expect(screenAt(first + 20, first + 10).screen.visible).toBe(false)
  })
})

describe("the fire in the stove of the lobby", () => {
  const stove = innWorld.rooms.lobby.furniture.find(
    ({ kind }) => kind === "stove",
  )!
  const fireOf = (scene: Scene) => find(scene, "fire") as Mesh

  it("burns behind the bars of its door, at any hour", () => {
    for (const step of [0, 5000, 12000]) {
      const { scene } = sceneOf(game({ ann: lobby }, { step }))
      const box = new Box3().setFromObject(fireOf(scene))
      const middle = box.getCenter(new Vector3())
      expect(middle.x).toBeCloseTo((stove.x + stove.width / 2) / 3200)
      expect(seenAt(scene, middle)).toBe("fire")
    }
    const { scene } = sceneOf(game({ ann: hall }))
    expect(shownIn(scene)).not.toContain("fire")
  })

  it("moves with the time, but not with reduced motion", () => {
    const inn = builtInn()
    const { uniforms } = fireOf(inn.scene).material as ShaderMaterial
    const secondsAt = (step: number, isCalm: boolean) => {
      inn.show(still(game({ ann: lobby }, { step })), "ann", isCalm)
      return uniforms.uSeconds.value
    }
    expect(secondsAt(100, false)).toBe(5)
    expect(secondsAt(130, false)).toBe(6.5)
    expect(secondsAt(100, true)).toBe(secondsAt(130, true))
  })
})

describe("the clock in the lobby", () => {
  /** Which way a hand points at this step: to the right, and up. */
  const pointsTo = (
    name: string,
    step: number,
    {
      alpha = 0,
      playFrom = 0,
    }: { alpha?: number; playFrom?: number | null } = {},
  ) => {
    const { scene, show } = builtInn()
    const state = game({ ann: lobby }, { step, playFrom })
    show({ ...still(state), alpha }, "ann")
    scene.updateMatrixWorld()
    const hand = find(scene, name) as Mesh
    const middle = hand.getWorldPosition(new Vector3())
    const places = hand.geometry.getAttribute("position")
    const corners = Array.from({ length: places.count }, (_, i) =>
      new Vector3()
        .fromBufferAttribute(places as never, i)
        .applyMatrix4(hand.matrixWorld)
        .sub(middle),
    )
    const far = Math.max(...corners.map((corner) => corner.length()))
    // Its end has corners to both sides of where it points.
    const tip = corners
      .filter((corner) => corner.length() > far - 0.01)
      .reduce((sum, corner) => sum.add(corner), new Vector3())
    return Math.atan2(tip.x, tip.y) / (2 * Math.PI)
  }
  const stepAt = (hour: number, minute: number) =>
    ((hour * 60 + minute - CONFIG.startMinute) * CONFIG.stepsPerDay) / 1440

  it("shows the time of the game", () => {
    // In parts of the way round, clockwise from the top
    expect(pointsTo("minute hand", stepAt(9, 15))).toBeCloseTo(0.25, 1)
    expect(pointsTo("hour hand", stepAt(9, 15))).toBeCloseTo(9.25 / 12 - 1, 1)
    expect(pointsTo("minute hand", stepAt(12, 45))).toBeCloseTo(-0.25, 1)
    expect(pointsTo("hour hand", stepAt(15, 0))).toBeCloseTo(0.25, 1)
  })

  it("goes on smoothly from one step to the next", () => {
    const step = stepAt(9, 15)
    const [from, half, to] = [
      pointsTo("minute hand", step),
      pointsTo("minute hand", step, { alpha: 0.5 }),
      pointsTo("minute hand", step + 1),
    ]
    expect(to).toBeGreaterThan(from)
    expect(half).toBeCloseTo((from + to) / 2, 6)
  })

  it("stands still in the opening scene, and starts as play does", () => {
    const atStart = pointsTo("minute hand", 0)
    const scene = { playFrom: null, alpha: 0.5 }
    for (const step of [0, 100, 250]) {
      expect(pointsTo("minute hand", step, scene)).toBeCloseTo(atStart, 6)
    }
    const started = pointsTo("minute hand", 300, { playFrom: 300 })
    expect(started).toBeCloseTo(atStart, 6)
  })

  it("is there for all to see, with a shorter hand for the hours", () => {
    const { scene } = sceneOf(game({ ann: lobby }, { step: stepAt(9, 15) }))
    const longest = ["minute hand", "hour hand"].map((name) => {
      const box = new Box3().setFromObject(find(scene, name))
      const size = box.getSize(new Vector3())
      expect(seenAt(scene, box.getCenter(new Vector3()))).toMatch(/hand$/)
      return Math.hypot(size.x, size.y)
    })
    expect(longest[0]).toBeGreaterThan(1.3 * longest[1])
    expect(shownIn(sceneOf(game({ ann: hall })).scene)).not.toContain(
      "hour hand",
    )
  })
})

describe("what players judge a room by", () => {
  const withFixture = (id: string, done: boolean) => {
    const state = game({ ann: room1 })
    return {
      ...state,
      fixtures: { ...state.fixtures, [id]: { done, work: 0 } },
    }
  }

  it("is whether the bed is made", () => {
    const { scene, show } = sceneOf(withFixture("bed-1", true))
    expect(shownIn(scene)).toContain("bed-1: made")
    expect(shownIn(scene)).not.toContain("bed-1: unmade")
    show(still(withFixture("bed-1", false)), "ann")
    expect(shownIn(scene)).not.toContain("bed-1: made")
    expect(shownIn(scene)).toContain("bed-1: unmade")
  })

  it("is whether the bed of who has left is stripped, with its pillows straight", () => {
    const withLinen = (linen: "used" | "none") => {
      const state = game({ ann: room1 })
      const bed = { done: false, work: 0, linen }
      const litter = {
        ...state.litter,
        "pillow-1": { kind: "putAway" } as const,
      }
      return { ...state, litter, fixtures: { ...state.fixtures, "bed-1": bed } }
    }
    const { scene, show } = sceneOf(withLinen("used"))
    const bedParts = () =>
      shownIn(scene)
        .filter((name) => name.startsWith("bed-1: "))
        .sort()
    expect(bedParts()).toEqual([...["bed-1: pillow, unmade", "bed-1: unmade"]])
    show(still(withLinen("none")), "ann")
    expect(bedParts()).toEqual(["bed-1: pillow, made", "bed-1: stripped"])
  })

  it("is whether there is coffee in the lobby", () => {
    const { id } = innWorld.rooms.lobby.fixtures.find(
      ({ type }) => type === "coffee",
    )!
    const start = game({ ann: innWorld.rooms.lobby.markers["hallway-door"] })
    const { scene, show } = sceneOf(start)
    expect(shownIn(scene)).toContain(`${id}: empty`)
    expect(shownIn(scene)).not.toContain(`${id}: full`)
    const fixtures = { ...start.fixtures, [id]: { done: true, work: 0 } }
    show(still({ ...start, fixtures }), "ann")
    expect(shownIn(scene)).not.toContain(`${id}: empty`)
    expect(shownIn(scene)).toContain(`${id}: full`)
  })

  it("is what lies on its floor, until it is picked up", () => {
    const state = game({ ann: room1, bob: room3 })
    const litter = innWorld.rooms["room-1"].litter.filter(
      ({ id }) => state.litter[id].kind === "floor",
    )
    const { scene, show } = sceneOf(state)
    const ids = litter.map(({ id }) => id)
    const isLying = (id: string) => shownIn(scene).includes(id)
    expect(ids.filter(isLying)).toEqual(ids)
    for (const { id, x, y, width, height } of litter) {
      scene.updateMatrixWorld()
      const box = new Box3().setFromObject(find(scene, id))
      const middle = toSpace({ x: x + width / 2, y: y + height / 2 })
      const { x: east, z: south } = box.getCenter(new Vector3())
      expect(Math.hypot(east - middle.x, south - middle.z)).toBeLessThan(0.1)
    }
    const [first, ...others] = ids
    const without = {
      ...state,
      litter: { ...state.litter, [first]: { kind: "putAway" } },
    } as const
    show(still(without), "ann")
    expect(ids.filter(isLying)).toEqual(others)
    show(still(state), "bob")
    expect(ids.filter(isLying)).toEqual([])
  })

  /** The pillow on the floor of room 1, as it lay at first. */
  const pillow = innWorld.rooms["room-1"].litter.find(
    ({ kind }) => kind === "pillow",
  )!
  const withPillow = (
    places: Places,
    at: GameState["litter"][string],
    changes: Partial<GameState> = {},
  ) => {
    const state = game(places, changes)
    return { ...state, litter: { ...state.litter, [pillow.id]: at } }
  }

  it("is what lies on a floor where it lies now, in whichever room", () => {
    const { x, y } = at("hallway", 12, 9)
    const lying = { kind: "floor", x, y } as const
    const { scene, show } = sceneOf(withPillow({ ann: hall }, lying))
    expect(shownIn(scene)).toContain(pillow.id)
    scene.updateMatrixWorld()
    const box = new Box3().setFromObject(find(scene, pillow.id))
    const middle = toSpace({
      x: x + pillow.width / 2,
      y: y + pillow.height / 2,
    })
    const { x: east, z: south } = box.getCenter(new Vector3())
    expect(Math.hypot(east - middle.x, south - middle.z)).toBeLessThan(0.1)
    // From room 1, with its door closed, the hallway can't be seen.
    show(still(withPillow({ ann: room1 }, lying)), "ann")
    expect(shownIn(scene)).not.toContain(pillow.id)
  })

  it("is the pillow in the hand of who carries it, in sight", () => {
    const carried = { kind: "carried", by: "bob" } as const
    const places = { ann: room3, bob: room3 }
    const { scene, show } = sceneOf(withPillow(places, carried))
    show(later(still(withPillow(places, carried))), "ann")
    expect(shownIn(scene)).toContain(pillow.id)
    const held = spotOf(scene, pillow.id).sub(spotOf(scene, "bob"))
    // Up in a hand, beside them
    expect(held.y).toBeGreaterThan(0.5)
    expect(Math.hypot(held.x, held.z)).toBeLessThan(0.7)
    const box = new Box3().setFromObject(find(scene, pillow.id))
    expect(isInSight(find(scene, "bob"), box.getCenter(new Vector3()))).toBe(
      true,
    )
    // Nobody can see it in a room they aren't in.
    show(still(withPillow({ ...places, bob: room1 }, carried)), "ann")
    expect(shownIn(scene)).not.toContain(pillow.id)
  })

  it("is lit and shadowed as a key is while carried, and by its room on a floor", () => {
    const meshOf = (scene: Scene, name: string) => find(scene, name) as Mesh
    const lying = { kind: "floor", x: pillow.x, y: pillow.y } as const
    const carried = { kind: "carried", by: "bob" } as const
    const { scene, show } = sceneOf(withPillow({ ann: room1 }, lying))
    const onFloor = meshOf(scene, pillow.id).material
    expect(meshOf(scene, pillow.id).castShadow).toBe(true)
    show(still(withPillow({ ann: room3, bob: room3 }, carried)), "ann")
    const key = meshOf(scene, "key of room-3")
    expect(meshOf(scene, pillow.id).material).toBe(key.material)
    expect(meshOf(scene, pillow.id).material).not.toBe(onFloor)
    expect(meshOf(scene, pillow.id).castShadow).toBe(false)
    // Lying in a room in view that they aren't in, it casts none.
    const open = { ...game({}).doors, "hallway/room-1": true }
    show(still(withPillow({ ann: hall }, lying, { doors: open })), "ann")
    expect(shownIn(scene)).toContain(pillow.id)
    expect(meshOf(scene, pillow.id).castShadow).toBe(false)
  })

  it("is each bag where it is: on a floor in view, in a hand, or gone", () => {
    const { x, y } = at("room-1", 12, 11)
    const lying = { kind: "floor", x, y } as const
    const carried = { kind: "carried", by: "bob" } as const
    const places = { ann: room1, bob: room1 }
    const withBags = (bags: GameState["bags"]) => game(places, { bags })
    const { scene, show } = sceneOf(withBags({ "bag-a": lying }))
    expect(shownIn(scene)).toContain("bag-a")
    scene.updateMatrixWorld()
    const box = new Box3().setFromObject(find(scene, "bag-a"))
    const { width, height } = CONFIG.bagSize
    const middle = toSpace({ x: x + width / 2, y: y + height / 2 })
    const { x: east, z: south } = box.getCenter(new Vector3())
    expect(Math.hypot(east - middle.x, south - middle.z)).toBeLessThan(0.1)
    expect((find(scene, "bag-a") as Mesh).castShadow).toBe(true)

    const both = { "bag-a": lying, "bag-b": carried }
    show(later(still(withBags(both))), "ann")
    expect(shownIn(scene)).toEqual(expect.arrayContaining(["bag-a", "bag-b"]))
    const held = spotOf(scene, "bag-b").sub(spotOf(scene, "bob"))
    expect(held.y).toBeGreaterThan(0.5)
    expect(Math.hypot(held.x, held.z)).toBeLessThan(0.7)
    expect((find(scene, "bag-b") as Mesh).castShadow).toBe(false)

    show(still(withBags({ "bag-b": carried })), "ann")
    expect(shownIn(scene)).not.toContain("bag-a")
    // Nobody sees it in a room they aren't in.
    show(still(game({ ann: room3, bob: room1 }, { bags: both })), "ann")
    expect(shownIn(scene)).not.toContain("bag-a")
    expect(shownIn(scene)).not.toContain("bag-b")
  })

  it("is a towel from the closet in the hand of each who has one, or on a floor in view", () => {
    const places = { ann: room1, bob: room1 }
    const withTowels = (towels: GameState["towels"], where = places) =>
      game(where, { towels })
    const { scene, show } = sceneOf(withTowels({}))
    const shapes = new Set<BufferGeometry>()
    scene.traverse((object) => {
      if (object instanceof Mesh) shapes.add(object.geometry)
    })
    const [one, two] = Object.keys(towelsOf("ann", "bob"))
    const meshOf = (id: string) => find(scene, id) as Mesh
    show(later(still(withTowels(towelsOf("bob")))), "ann")
    expect(shownIn(scene)).toContain(one)
    const held = spotOf(scene, one).sub(spotOf(scene, "bob"))
    expect(held.y).toBeGreaterThan(0.5)
    expect(Math.hypot(held.x, held.z)).toBeLessThan(0.7)
    expect(meshOf(one).castShadow).toBe(false)
    // Its shape was made with the inn, for the graphics card to have.
    expect(shapes).toContain(meshOf(one).geometry)

    const { x, y } = at("room-1", 12, 11)
    const lying = { kind: "floor", x, y, is: "clean", count: 1 } as const
    const both = { ...towelsOf("ann", "bob"), [one]: lying }
    show(still(withTowels(both)), "ann")
    expect(shownIn(scene)).toEqual(expect.arrayContaining([one, two]))
    scene.updateMatrixWorld()
    const box = new Box3().setFromObject(meshOf(one))
    const { width, height } = CONFIG.towel.size
    const middle = toSpace({ x: x + width / 2, y: y + height / 2 })
    const { x: east, z: south } = box.getCenter(new Vector3())
    expect(Math.hypot(east - middle.x, south - middle.z)).toBeLessThan(0.1)
    expect(meshOf(one).castShadow).toBe(true)
    // On top of any rug, as all that lies there
    expect(box.min.y).toBeGreaterThan(0)
    // Unlike the used ones of a room
    expect(meshOf(one).geometry).not.toBe(meshOf("towels-1").geometry)

    // Out of sight in another room
    show(still(withTowels(both, { ann: room3, bob: room1 })), "ann")
    expect(shownIn(scene)).not.toContain(one)
    expect(shownIn(scene)).not.toContain(two)
    show(still(withTowels({})), "ann")
    expect(shownIn(scene)).not.toContain(one)
  })

  it("is the linen of a bed in a hand or on a floor in view, unlike each other", () => {
    const { x, y } = at("room-1", 12, 11)
    const linen = {
      "linen-1": { kind: "floor", x, y, is: "used" },
      "linen-2": { kind: "carried", by: "bob", is: "clean" },
    } as const
    const { scene, show } = sceneOf(game({ ann: room1, bob: room1 }))
    const [lies, held] = ["linen-1", "linen-2"] as const
    const shapeOf = (id: string) => (find(scene, id) as Mesh).geometry
    show(later(still(game({ ann: room1, bob: room1 }, { linen }))), "ann")
    expect(shownIn(scene)).toEqual(expect.arrayContaining([lies, held]))
    const cleanShape = shapeOf(held)
    expect(shapeOf(lies)).not.toBe(cleanShape)
    // Once it is swapped it looks like the other.
    const clean = { [lies]: { ...linen[lies], is: "clean" } } as const
    show(still(game({ ann: room1, bob: room1 }, { linen: clean })), "ann")
    expect(shapeOf(lies)).toBe(cleanShape)
    expect(shownIn(scene)).toContain(lies)
    expect(shownIn(scene)).not.toContain(held)
    show(still(game({ ann: room1, bob: room1 })), "ann")
    expect(shownIn(scene)).not.toContain(lies)
  })

  it("is sheets and towels in one hand, the towels on top, each as they are", () => {
    const { scene, show } = sceneOf(game({ ann: room1, bob: room1 }))
    const shapes = (["used", "wet", "clean"] as const).map((is) => {
      const by = { kind: "carried", by: "bob", is } as const
      const held = {
        linen: { "linen-1": by },
        towels: { "towel-1": { ...by, count: 1 } },
      }
      show(later(still(game({ ann: room1, bob: room1 }, held))), "ann")
      expect(spotOf(scene, "towel-1").y).toBeGreaterThan(
        spotOf(scene, "linen-1").y,
      )
      return ["linen-1", "towel-1"].map(
        (id) => (find(scene, id) as Mesh).geometry,
      )
    })
    expect(new Set(shapes.flat()).size).toBe(6)
  })

  describe("in the supply closet", () => {
    const closet = at("supply-closet", 5, 3)
    const withLaundry = (
      laundry: Partial<GameState["laundry"]>,
      place: Place = closet,
    ) => {
      const state = game({ ann: place })
      return { ...state, laundry: { ...state.laundry, ...laundry } }
    }
    const { scene, show } = sceneOf(withLaundry({}))
    const namesWith = (part: string) =>
      shownIn(scene).filter((name) => name.includes(part))

    it("is every sheet and towel on the shelves, one by one, in a place of its own", () => {
      const all = Object.keys(innWorld.guestRooms).length + CONFIG.linen.spares
      const counts = Array.from({ length: all + 1 }, (_, i) => i)
      for (const count of counts) {
        show(still(withLaundry({ sheets: count, towels: all - count })), "ann")
        expect(namesWith("sheets on the shelf")).toHaveLength(count)
        expect(namesWith("towels on the shelf")).toHaveLength(all - count)
      }
      show(still(withLaundry({ sheets: all, towels: all })), "ann")
      scene.updateMatrixWorld()
      const boxes = namesWith("on the shelf").map((name) =>
        new Box3().setFromObject(find(scene, name)).expandByScalar(-0.005),
      )
      for (const [i, box] of boxes.entries())
        for (const other of boxes.slice(i + 1))
          expect(box.intersectsBox(other)).toBe(false)
      // Each on its own piece of furniture
      for (const [kind, part] of [
        ["linens", "sheets on the shelf"],
        ["towels", "towels on the shelf"],
      ] as const) {
        const { x, width } = innWorld.rooms["supply-closet"].furniture.find(
          (piece) => piece.kind === kind,
        )!
        const [from, to] = [x, x + width].map(
          (edge) => toSpace({ x: edge, y: 0 }).x,
        )
        for (const name of namesWith(part)) {
          const box = new Box3().setFromObject(find(scene, name))
          expect(box.min.x).toBeGreaterThan(from)
          expect(box.max.x).toBeLessThan(to)
        }
      }
    })

    it("is what each machine does: nothing, running with a light on, or done with another", () => {
      const load = { sheets: 1, towels: 1 }
      for (const machine of ["washer", "dryer"] as const) {
        const shown = (until: number | null) => {
          const each = until === null ? null : { ...load, until }
          show(still(withLaundry({ [machine]: each })), "ann")
          return namesWith(`${machine}: `)
        }
        expect(shown(null)).toEqual([])
        expect(shown(10 ** 6)).toEqual([
          ...[`${machine}: laundry`, `${machine}: running`],
        ])
        expect(shown(0)).toEqual([`${machine}: done`, `${machine}: laundry`])
      }
    })

    it("is the laundry going round while a machine runs, but not with reduced motion", () => {
      const load = { sheets: 1, towels: 1 }
      const turnAt = (until: number, steps: number, isCalm = false) => {
        const state = withLaundry({ washer: { ...load, until } })
        show(still({ ...state, step: state.step + steps }), "ann", isCalm)
        return find(scene, "washer: laundry").rotation.z
      }
      expect(turnAt(10 ** 6, 5)).not.toBe(turnAt(10 ** 6, 0))
      expect(turnAt(10 ** 6, 5, true)).toBe(turnAt(10 ** 6, 0, true))
      expect(turnAt(0, 5)).toBe(turnAt(0, 0))
    })
  })

  it("is the pillow back on its bed, made or not, once it is put back", () => {
    const back = { kind: "putAway" } as const
    const onBed = (done: boolean, at: GameState["litter"][string]) => {
      const state = withPillow({ ann: room1 }, at)
      const fixtures = { ...state.fixtures, "bed-1": { done, work: 0 } }
      const { scene } = sceneOf({ ...state, fixtures })
      return ["bed-1: pillow, made", "bed-1: pillow, unmade", pillow.id].filter(
        (name) => shownIn(scene).includes(name),
      )
    }
    expect(onBed(true, back)).toEqual(["bed-1: pillow, made"])
    expect(onBed(false, back)).toEqual(["bed-1: pillow, unmade"])
    const lying = { kind: "floor", x: pillow.x, y: pillow.y } as const
    expect(onBed(true, lying)).toEqual([pillow.id])
  })

  it("is the pillow back on a bed that somebody lies in, as on a made one", () => {
    const { x, y, height } = innWorld.rooms["room-1"].fixtures[0]
    const sleeper: Guest = {
      ...guestAt({ x: x + 1600, y: y + height / 2 }),
      ...{ room: "room-1", plan: "stay", doing: "sleeping" },
    }
    const shownWith = (done: boolean, at: GameState["litter"][string]) => {
      const guests = [sleeper]
      const state = withPillow({ ann: room1 }, at, { guests })
      const fixtures = { ...state.fixtures, "bed-1": { done, work: 0 } }
      const { scene } = sceneOf({ ...state, fixtures })
      return shownIn(scene).filter((name) => /^bed-1: /.test(name))
    }
    const lying = { kind: "floor", x: pillow.x, y: pillow.y } as const
    const sleptIn = ["bed-1: slept in", "bed-1: with sleepers"]
    for (const done of [true, false]) {
      expect(shownWith(done, { kind: "putAway" })).toEqual(
        ["bed-1: pillow, made", ...sleptIn].sort(),
      )
      expect(shownWith(done, lying)).toEqual(sleptIn)
    }
  })

  it("is the towels on their rail once hung back, whatever lies in other rooms", () => {
    const towels = innWorld.rooms["room-1"].litter.find(
      ({ kind }) => kind === "towels",
    )!
    const onRails = (at: GameState["litter"][string], place: Place) => {
      const state = game({ ann: place })
      const litter = { ...state.litter, [towels.id]: at }
      const { scene } = sceneOf({ ...state, litter })
      return shownIn(scene).filter((name) =>
        name.includes(": towels on the rail"),
      )
    }
    const inRoom1 = at("room-1-bathroom", 3, 10)
    const back = { kind: "putAway" } as const
    expect(onRails(back, inRoom1)).toEqual([
      "room-1-bathroom: towels on the rail",
    ])
    const lying = { kind: "floor", x: towels.x, y: towels.y } as const
    expect(onRails(lying, inRoom1)).toEqual([])
    expect(onRails({ kind: "carried", by: "ann" }, inRoom1)).toEqual([])
    // Those of who has left can be told from clean ones, until they are taken.
    expect(onRails({ kind: "used" }, inRoom1)).toEqual([
      "room-1-bathroom: towels on the rail, used",
    ])
    expect(onRails({ kind: "inWash" }, inRoom1)).toEqual([])
    expect(onRails(lying, at("room-3-bathroom", 3, 10))).toEqual([
      "room-3-bathroom: towels on the rail",
    ])
  })

  it("is each bin as full as it is", () => {
    const inBin = (bins: GameState["bins"]) => {
      const { scene } = sceneOf(game({ ann: room1 }, { bins }))
      return shownIn(scene).filter((name) => name.includes("in the bin"))
    }
    const full = CONFIG.binHolds
    expect(inBin({ "room-3": 0, "room-1": 0 })).toEqual([])
    expect(inBin({ "room-3": 0, "room-1": 1 })).toEqual([
      "room-1: 1 in the bin",
    ])
    expect(inBin({ "room-3": full, "room-1": full })).toEqual([
      `room-1: ${full} in the bin`,
    ])
    // Room 3's is drawn too, where it can be seen.
    const { scene } = sceneOf(
      game({ ann: room3 }, { bins: { "room-3": full, "room-1": 0 } }),
    )
    expect(shownIn(scene)).toContain(`room-3: ${full} in the bin`)
  })

  it("is the big can as full as it is", () => {
    const [closet, { can, markers }] = Object.entries(innWorld.rooms).find(
      ([, room]) => room.can,
    )!
    const { scene, show } = builtInn()
    const { x, y, width, height } = can!
    const middle = toSpace({ x: x + width / 2, y: y + height / 2 })
    for (let count = 0; count <= CONFIG.canHolds; count += 1) {
      const cans = { [closet]: count }
      show(still(game({ ann: markers.entrance }, { cans })), "ann")
      const shown = shownIn(scene).filter((name) => name.includes("in the can"))
      expect(shown).toEqual(
        count === 0 ? [] : [`${closet}: ${count} in the can`],
      )
      // One sees them from where the camera is, from the first on.
      if (count === 0) continue
      const top = new Box3().setFromObject(find(scene, shown[0])).max.y
      const spot = { x: middle.x, y: top - 0.02, z: middle.z }
      expect(isInSight(scene, spot), `${count}`).toBe(true)
    }
  })

  it("is a big bag larger than a bag, on the floor and in hand, where it hides no eyes", () => {
    const { x, y } = at("room-1", 12, 11)
    const lying = { kind: "floor", x, y } as const
    const carried = { kind: "carried", by: "bob" } as const
    const { scene, show } = builtInn()
    const big = bigBagIdOf("supply-closet", 0)
    const boxOf = (id: string, bag: GameState["bags"][string]) => {
      const places = { ann: room1, bob: room1 }
      const state = game(places, { bags: { [id]: bag } })
      show(still(state), "ann")
      show(later(still(state)), "ann")
      scene.updateMatrixWorld()
      return new Box3().setFromObject(find(scene, id))
    }
    for (const each of [lying, carried]) {
      const [large, small] = [big, "bag-a"].map((id) =>
        boxOf(id, each).getSize(new Vector3()),
      )
      expect(large.x).toBeGreaterThan(1.25 * small.x)
      expect(large.y).toBeGreaterThan(1.25 * small.y)
    }
    const middle = boxOf(big, lying).getCenter(new Vector3())
    const { width, height } = CONFIG.bigBagSize
    const there = toSpace({ x: x + width / 2, y: y + height / 2 })
    expect(Math.hypot(middle.x - there.x, middle.z - there.z)).toBeLessThan(0.1)
    const held = boxOf(big, carried)
    // It hangs clear of the low walls in front, and hides neither eye.
    expect(held.min.y).toBeGreaterThanOrEqual(LOW_WALL_HEIGHT)
    const { bones } = (find(scene, "bob") as SkinnedMesh).skeleton
    for (const eye of ["leftEye", "rightEye"] as const) {
      const spot = bones[JOINTS.indexOf(eye)].getWorldPosition(new Vector3())
      expect(isInSight(find(scene, big), spot), eye).toBe(true)
    }
  })

  it.each(Object.keys(innWorld.guestRooms))(
    "has nothing in front of what lies on the floor of %s, wherever it lands",
    (map) => {
      const { litter } = innWorld.rooms[map]
      const ann = innWorld.guestRooms[map].guestDestination
      const state = game({ ann })
      const { scene, show } = builtInn()
      show(still(state), "ann")
      const corners = litter.flatMap(
        ({ id, width, height, landsAt = [], ...at }) => {
          const { geometry } = find(scene, id) as Mesh
          const places = geometry.getAttribute("position")
          return [{ x: at.x, y: at.y }, ...landsAt].flatMap(({ x, y }) => {
            const middle = toSpace({ x: x + width / 2, y: y + height / 2 })
            return Array.from({ length: places.count / 3 }, (_, i) => ({
              ...{ id, x: middle.x + places.getX(3 * i) },
              y: places.getY(3 * i),
              z: middle.z + places.getZ(3 * i),
            }))
          })
        },
      )
      const gone = Object.fromEntries(
        Object.keys(state.litter).map((id) => [
          id,
          { kind: "putAway" } as const,
        ]),
      )
      for (const done of [true, false]) {
        const fixtures = Object.fromEntries(
          Object.keys(state.fixtures).map((id) => [id, { done, work: 0 }]),
        )
        show(still({ ...state, fixtures, litter: gone }), "ann")
        const isSeen = createSight(scene)
        for (const { id, ...point } of corners) {
          expect(isSeen(point), `${id}: ${JSON.stringify(point)}`).toBe(true)
        }
      }
    },
  )

  it("is things of a kind all of one shape", () => {
    const { scene } = builtInn()
    for (const kind of ["towels", "pillow", "bottle", "sock", "book"]) {
      const shapes = Object.values(innWorld.rooms)
        .flatMap(({ litter }) => litter)
        .filter((thing) => thing.kind === kind)
        .map(({ id }) => (find(scene, id) as Mesh).geometry)
      expect(shapes.length).toBeGreaterThan(1)
      expect(new Set(shapes).size, kind).toBe(1)
    }
  })

  it("has rain fall through the opening scene too", () => {
    const { scene, show } = builtInn()
    const rainedAt = (step: number) => {
      const state = game({ ann: room1 }, { step, playFrom: null })
      show(still(state), "ann")
      const rained = new Set<unknown>()
      scene.traverse((object) => {
        if (!(object instanceof Mesh)) return
        const { uniforms } = object.material as Partial<ShaderMaterial>
        if (uniforms?.uSeconds) rained.add(uniforms.uSeconds.value)
      })
      return [...rained]
    }
    expect([100, 106].map(rainedAt)).toEqual([[5], [5.3]])
  })

  it("is water, and no mud, where a toilet has run over", () => {
    const water = mudAt("mud-1-water", at("hallway", 4, 8))
    const mud = mudAt("a", at("hallway", 6, 9))
    const { scene, show } = sceneOf(game({ ann: hall }, { mud: [water, mud] }))
    const lying = () =>
      shownIn(scene).filter((name) => ["mud", "water"].includes(name))
    expect(lying()).toEqual(["mud", "water"])
    // The first of them is mud from now on.
    show(still(game({ ann: hall }, { mud: [mud] })), "ann")
    expect(lying()).toEqual(["mud"])
  })

  it("is the mud in their own room, until it is cleaned", () => {
    const mud = [
      mudAt("a", at("hallway", 4, 8)),
      mudAt("b", at("hallway", 6, 9)),
      mudAt("c", at("room-3", 8, 10)),
    ]
    const { scene, show } = sceneOf(game({ ann: hall }, { mud }))
    const mudShown = () => {
      const spots: string[] = []
      scene.traverseVisible(({ name, position }) => {
        if (name === "mud") spots.push(`${position.x}, ${position.z}`)
      })
      return spots
    }
    // Mud's place is its corner, and it is drawn around its middle.
    const { width, height } = CONFIG.mudPatch
    expect([width, height]).toEqual([2400, 1200])
    /** Where it is drawn, from the corner of its room. */
    const inRoomAt = (room: string, x: number, z: number) => {
      const corner = cornerOf(room)
      return `${corner.x + x}, ${corner.z + z}`
    }
    expect(mudShown()).toEqual([
      inRoomAt("hallway", 4.375, 8.1875),
      inRoomAt("hallway", 6.375, 9.1875),
    ])
    show(still(game({ ann: hall }, { mud: mud.slice(1) })), "ann")
    expect(mudShown()).toEqual([inRoomAt("hallway", 6.375, 9.1875)])
    show(still(game({ ann: room3 }, { mud })), "ann")
    expect(mudShown()).toEqual([inRoomAt("room-3", 8.375, 10.1875)])
  })
})

describe("keys", () => {
  const key = "key of room-3"
  const slot = innWorld.guestRooms["room-3"].keySlot

  it("hang on their own hooks, which stay when a key is gone", () => {
    const state = game({ ann: lobby })
    const { scene, show } = sceneOf(state)
    const onHook = spotOf(scene, key)
    expect(onHook.x).toBeCloseTo((slot.x + slot.width / 2) / 3200)
    const wall = cornerOf("lobby").z + 4
    expect(onHook.z).toBeGreaterThan(wall)
    expect(onHook.z).toBeLessThan(wall + 0.3)
    expect(isInSight(scene, onHook)).toBe(true)
    // Clear of the next
    const next = spotOf(scene, "key of room-4").x
    expect(next).toBeGreaterThan(onHook.x + slot.width / 3200)

    const keys = {
      ...state.keys,
      "room-3": { kind: "player", id: "bob" },
    } as const
    show(still(game({ ann: lobby, bob: room3 }, { keys })), "ann")
    expect(shownIn(scene)).not.toContain(key)
    expect(shownIn(scene)).toEqual(
      expect.arrayContaining(["key of room-1", "key rack"]),
    )
  })

  /** The eight ways people walk, as steps on the map. */
  const WAYS = [-1, 0, 1].flatMap((x) =>
    [-1, 0, 1].flatMap((y) => (x === 0 && y === 0 ? [] : [{ x, y }])),
  )
  /** On the ring of a key, its shaft and its tag. */
  const PARTS = [
    [0.1, 0],
    [0, -0.2],
    [-0.12, -0.2],
  ]

  it("are in the hand of the player who carries them, in sight", () => {
    const places = { ann: room3, bob: room3 }
    const keys = {
      ...ON_RACK,
      "room-3": { kind: "player", id: "bob" },
    } as const
    const state = game(places, { keys, guests: [guestAt(room3)] })
    const { scene, show } = sceneOf(state)
    expect(shownIn(scene)).toContain(key)
    expect(shownIn(scene)).not.toContain("key of room-1")

    // Whichever way they face.
    for (const { x, y } of WAYS) {
      const there = {
        ...room3,
        x: room3.x + x * 600,
        y: room3.y + y * 600,
      }
      show(still(state), "ann")
      show(later(still(game({ ...places, bob: there }, { keys }))), "ann")
      for (const name of ["ann", "gus"]) {
        const other = scene.getObjectByName(name)
        if (other) other.visible = false
      }
      const carried = find(scene, key)
      for (const [right, up] of PARTS) {
        const part = carried.localToWorld(new Vector3(right, up, 0))
        const where = `${right}, ${up} of it facing ${x}, ${y}`
        expect(seenAt(carried, part), where).toBe(key)
        expect(isInSight(find(scene, "bob"), part), where).toBe(true)
      }
      // At the end of an arm, and over the hips
      const held = spotOf(scene, key).sub(spotOf(scene, "bob"))
      expect(held.y).toBeGreaterThan(0.7)
      expect(Math.hypot(held.x, held.z)).toBeLessThan(0.6)
      expect(Math.hypot(held.x, held.z)).toBeGreaterThan(0.3)
    }
  })

  it("aren't seen on the guest who has them, nor in how they hold their hands", () => {
    const handsWith = (holder: GameState["keys"][string]) => {
      const keys = { ...ON_RACK, "room-3": holder }
      const state = game({ ann: room3 }, { keys, guests: [guestAt(room3)] })
      const { scene, show } = sceneOf(state)
      show(later(still(state)), "ann")
      const names = shownIn(scene)
      expect(names).toContain("gus")
      expect(names).not.toContain(key)
      const { bones } = (find(scene, "gus") as SkinnedMesh).skeleton
      return (["leftForearm", "rightForearm"] as const).map((name) =>
        bones[JOINTS.indexOf(name)].getWorldPosition(new Vector3()).toArray(),
      )
    }
    expect(handsWith({ kind: "guest", id: "gus" })).toEqual(handsWith("rack"))
  })

  it("are out again in the hand of a guest who checks out at the desk", () => {
    const keys = {
      ...ON_RACK,
      "room-3": { kind: "guest", id: "gus" },
    } as const
    const seenWith = (plan: Guest["plan"]) => {
      const guests = [{ ...guestAt(lobby), plan, room: "room-3" }]
      const { scene, show } = sceneOf(game({ ann: lobby }, { keys, guests }))
      show(later(still(game({ ann: lobby }, { keys, guests }))), "ann")
      return shownIn(scene)
    }
    expect(seenWith("bringKey")).not.toContain(key)
    expect(seenWith("checkOut")).toContain(key)
  })

  it.each(Object.keys(innWorld.rooms))(
    "are in sight wherever in %s someone stands with one",
    (map) => {
      const room = innWorld.rooms[map]
      const keys = {
        ...ON_RACK,
        "room-3": { kind: "player", id: "ann" },
      } as const
      const { scene, show } = builtInn()
      // On the floor of the room
      const [start] = Object.values(room.markers)
      const facing = WAYS.map(({ x, y }) => {
        show(still(game({ ann: start }, { keys })), "ann")
        const there = { ...start, x: start.x + x * 600, y: start.y + y * 600 }
        show(later(still(game({ ann: there }, { keys }))), "ann")
        scene.updateMatrixWorld()
        const carried = find(scene, key)
        return [
          ...PARTS.map(([right, up]) =>
            carried
              .localToWorld(new Vector3(right, up, 0))
              .sub(find(scene, "ann").position),
          ),
          // Their chest and head
          ...[new Vector3(0, 0.8, 0), new Vector3(0, 1.2, 0)],
        ]
      })
      // Only they move: what is around them can be looked through once.
      for (const name of ["ann", key]) find(scene, name).visible = false
      // A hair beside counts too, so that where the room is can't decide it
      const standing = standingPartsOf(scene).filter(({ visible }) => visible)
      const sightPast = (parts: readonly Object3D[]) => {
        const sights = parts.map((part) => nearlyInSight(createSight(part)))
        return (point: SpacePoint) => sights.every((isSeen) => isSeen(point))
      }
      const isPastDoors = sightPast(standing)
      for (const part of standing) part.visible = false
      const isPastRoom = nearlyInSight(createSight(scene))
      for (const part of standing) part.visible = true
      let spots = 0
      for (const floor of room.floors) {
        // From as near to the walls as anyone gets, two fifths of a tile at a time
        const edge = CONFIG.playerHalfSize + 1
        for (let right = edge; right <= floor.width - edge; right += 1280) {
          for (let down = edge; down <= floor.height - edge; down += 1280) {
            const spot = { x: floor.x + right, y: floor.y + down }
            if (isStuck(spot, room, CONFIG)) continue
            spots += 1
            const { x, z } = toSpace(spot)
            const isHidden = facing
              .flat()
              .some((part) => !isPastDoors(part.clone().add({ x, y: 0, z })))
            // With them there, a door before them is seen through.
            if (isHidden)
              show(still(game({ ann: spot }, { keys })), "ann", true)
            const isPastThem = isHidden ? sightPast(standing) : () => true
            facing.forEach((parts, way) =>
              parts.forEach((part, i) => {
                const { x: east, y: south } = WAYS[way]
                const where = `part ${i} at ${x}, ${z}, facing ${east}, ${south}`
                const point = part.clone().add({ x, y: 0, z })
                expect(isPastRoom(point), where).toBe(true)
                expect(isPastThem(point), `${where}, past doors`).toBe(true)
              }),
            )
          }
        }
      }
      // At least one to each tile of floor
      const tiles = room.floors.reduce(
        (sum, { width, height }) =>
          sum + (width * height) / CONFIG.unitsPerTile ** 2,
        0,
      )
      expect(spots).toBeGreaterThan(tiles)
    },
  )

  describe("of someone who walks about", () => {
    const keys = {
      ...ON_RACK,
      "room-3": { kind: "player", id: "ann" },
    } as const
    /** Where the key is from whoever has it. */
    const held = (scene: Scene) => spotOf(scene, key).sub(spotOf(scene, "ann"))
    const north = { ...room3, y: room3.y - 600 }

    it("are in the raised hand at once when they come through a door", () => {
      // Into the hallway, through a door at its back, so they face into it
      // as someone drawn there at first does.
      const { scene, show } = sceneOf(game({ ann: room3 }, { keys }))
      const walked = later(still(game({ ann: north }, { keys })))
      show(walked, "ann")
      const step = walked.current.step + 1
      const arrived = game({ ann: hall }, { keys, step })
      show(still(arrived), "ann")
      const after = held(scene)
      const before = held(sceneOf(arrived).scene)
      expect(after.distanceTo(before)).toBeCloseTo(0, 5)
    })

    /** Draws states, each for so many steps, at three pictures a step. */
    const play = (parts: readonly (readonly [GameState, number])[]) => {
      const { scene, show } = builtInn()
      const [first] = parts[0]
      show(still(first), "ann")
      let previous = later(still(first)).current
      const spots: Vector3[] = []
      const shown: boolean[] = []
      for (const [state, steps] of parts) {
        for (let i = 0; i < steps; i += 1) {
          const moved = state.players.map((player) => {
            const { x = 0, y = 0 } = goes.get(state) ?? {}
            const was = previous.players.find(({ id }) => id === player.id)!
            const place =
              x || y
                ? { ...was.place, x: was.place.x + x, y: was.place.y + y }
                : player.place
            return { ...player, place }
          })
          const current = {
            ...{ ...state, players: moved },
            step: previous.step + 1,
          }
          for (const alpha of [1 / 3, 2 / 3, 1]) {
            show({ previous, current, alpha }, "ann")
            spots.push(spotOf(scene, key))
            shown.push(find(scene, key).visible)
          }
          previous = current
        }
      }
      const jumps = spots.slice(1).map((spot, i) => spot.distanceTo(spots[i]))
      return { scene, spots, shown, furthest: Math.max(...jumps) }
    }
    /** How far players walk in each step of a state, if they do. */
    const goes = new Map<GameState, { x: number; y: number }>()
    const going = (state: GameState, x: number, y: number) => {
      const copy = { ...state }
      goes.set(copy, { x, y })
      return copy
    }

    /** A key on its way from one to another, and the hands of people. */
    const watch = (from: GameState, to: GameState, isCalm = false) => {
      const { scene, show } = builtInn()
      show(still(from), "ann", isCalm)
      show(later(still(from)), "ann", isCalm)
      const { step } = later(still(from)).current
      for (const alpha of [1 / 3, 2 / 3]) {
        show({ ...later(still(from)), alpha }, "ann", isCalm)
      }
      const spots: Vector3[] = [spotOf(scene, key)]
      const turns = [find(scene, key).rotation.y]
      const hands: Record<string, Vector3>[] = []
      const shown: boolean[] = []
      for (let i = 0; i <= 60; i += 1) {
        const now = { ...to, step: step + 1 + Math.floor(i / 3) }
        show({ ...still(now), alpha: (i % 3) / 3 }, "ann", isCalm)
        spots.push(spotOf(scene, key))
        turns.push(find(scene, key).rotation.y)
        shown.push(find(scene, key).visible)
        hands.push(
          Object.fromEntries(
            now.players.concat(now.guests as never).map(({ id }) => {
              const { bones } = (find(scene, id) as SkinnedMesh).skeleton
              const ends = (["leftForearm", "rightForearm"] as const).map(
                (name) =>
                  bones[JOINTS.indexOf(name)].localToWorld(
                    new Vector3(0, -BODY.arm.lower, 0),
                  ),
              )
              // The one that is nearer to the key as it is now
              const [near] = ends.toSorted(
                (a, b) =>
                  a.distanceTo(spots.at(-1)!) - b.distanceTo(spots.at(-1)!),
              )
              return [id, near]
            }),
          ),
        )
      }
      const jumps = spots.slice(1).map((spot, i) => spot.distanceTo(spots[i]))
      const turned = turns.slice(1).map((turn, i) => Math.abs(turn - turns[i]))
      // It doesn't turn all at once either.
      if (!isCalm) expect(Math.max(...turned)).toBeLessThan(0.2)
      return { scene, spots, hands, shown, furthest: Math.max(...jumps) }
    }
    const onHook = () => spotOf(sceneOf(game({ ann: byRack })).scene, key)
    /** Half a tile to the right of the key's hook */
    const byRack = at(
      "lobby",
      (slot.x + slot.width / 2 - innWorld.rooms.lobby.x) / 3200 + 0.5,
      5,
    )

    it("are reached for on their hook, and come to the hand", () => {
      const [without, withKey] = [{}, { keys }].map((changes) =>
        game({ ann: byRack }, changes),
      )
      const taking = watch(without, withKey)
      const hook = onHook()
      expect(taking.spots[1].distanceTo(hook)).toBeLessThan(0.05)
      expect(taking.furthest).toBeLessThan(0.25)
      const after = taking.spots.at(-1)!
      expect(
        after.distanceTo(spotOf(sceneOf(withKey).scene, "ann")),
      ).toBeLessThan(1.3)
      // The hand goes up to the hook, and they look there.
      const reach = Math.min(
        ...taking.hands.map(({ ann }) => ann.distanceTo(hook)),
      )
      expect(reach).toBeLessThan(toSpace(byRack, 0.75).z - hook.z)

      const putBack = watch(withKey, without)
      expect(putBack.spots[1].distanceTo(putBack.spots[0])).toBeLessThan(0.25)
      expect(putBack.furthest).toBeLessThan(0.25)
      expect(putBack.spots.at(-1)!.distanceTo(hook)).toBeLessThan(0.001)
    })

    it("go from a player's hand to the guest's, as both reach out", () => {
      const place = { ...hall, x: hall.x + 4000 }
      const before = game({ ann: hall }, { keys, guests: [guestAt(place)] })
      const after = {
        ...before,
        keys: { ...keys, "room-3": { kind: "guest", id: "gus" } },
        players: [
          {
            ...before.players[0],
            talk: { guest: "gus", line: "assigned", since: 0 },
          },
        ],
      } as GameState
      const { spots, hands, furthest, scene, shown } = watch(before, after)
      expect(furthest).toBeLessThan(0.25)
      // They put it away once they have it.
      expect(shown[0]).toBe(true)
      expect(shown.at(-1)).toBe(false)
      expect(shown.lastIndexOf(true) + 1).toBe(shown.indexOf(false))
      const gap = Math.min(...hands.map(({ ann, gus }) => ann.distanceTo(gus)))
      expect(gap).toBeLessThan(0.5)
      const gus = spotOf(scene, "gus")
      expect(spots.at(-1)!.distanceTo(gus)).toBeLessThan(1.3)
      expect(Math.abs(spots.at(-1)!.x - gus.x)).toBeLessThan(0.6)
    })

    const handsOf = (scene: Scene, id: string) => {
      const { bones } = (find(scene, id) as SkinnedMesh).skeleton
      return (["leftForearm", "rightForearm"] as const).map((name) =>
        bones[JOINTS.indexOf(name)].localToWorld(
          new Vector3(0, -BODY.arm.lower, 0),
        ),
      )
    }

    it("don't jump when they are put back as soon as they are taken", () => {
      const [without, withKey] = [{}, { keys }].map((changes) =>
        game({ ann: byRack }, changes),
      )
      for (const steps of [1, 2, 4, 6, 8, 10]) {
        const { spots, furthest } = play([
          ...([
            [without, 4],
            [withKey, steps],
            [without, 30],
          ] as const),
        ])
        expect(furthest, `after ${steps} steps`).toBeLessThan(0.25)
        expect(spots.at(-1)!.distanceTo(onHook())).toBeLessThan(0.001)
      }
    })

    it("don't jump when either of the two walks off", () => {
      const place = { ...hall, x: hall.x + 4000 }
      const before = game({ ann: hall }, { keys, guests: [guestAt(place)] })
      const after: GameState = {
        ...before,
        keys: { ...keys, "room-3": { kind: "guest", id: "gus" } },
      }
      const [without, withKey] = [{}, { keys }].map((changes) =>
        game({ ann: byRack }, changes),
      )
      const { playerSpeed } = CONFIG
      for (const steps of [1, 2, 4, 6, 8, 10]) {
        const given = play([
          ...([
            [before, 4],
            [after, steps],
          ] as const),
          [going(after, -playerSpeed, 0), 25],
        ])
        expect(given.furthest, `given, ${steps} steps`).toBeLessThan(0.25)
        const gus = spotOf(given.scene, "gus")
        expect(given.spots.at(-1)!.distanceTo(gus)).toBeLessThan(1.3)

        const taken = play([
          ...([
            [without, 4],
            [withKey, steps],
          ] as const),
          [going(withKey, 0, playerSpeed), 8],
        ])
        expect(taken.furthest, `taken, ${steps} steps`).toBeLessThan(0.35)
      }
    })

    it("are let go of by those who go through a door", () => {
      const place = { ...hall, x: hall.x + 4000 }
      const guests = [guestAt(place)]
      const given = {
        ...keys,
        "room-3": { kind: "guest", id: "gus" },
      } as const
      const [free, taken] = [{}, { keys }].map((changes) =>
        game({ ann: byRack }, changes),
      )
      const cases = [
        // From the lobby, with no door between, they face into the room.
        ["the hook", free, taken, game({ ann: room3 }, { keys }), 0],
        // From the hallway, away from the door in Room 3's front wall
        [
          "the guest",
          game({ ann: hall }, { keys, guests }),
          game({ ann: hall }, { keys: given, guests }),
          game({ ann: room3 }, { keys: given, guests }),
          Math.PI,
        ],
      ] as const
      for (const [what, before, after, gone, heading] of cases) {
        const start = [
          ...([
            [before, 4],
            [after, 3],
          ] as const),
        ]
        const soon = play([...start, [gone, 6]]).scene
        // At once
        expect(Math.abs(find(soon, "ann").rotation.y), what).toBeCloseTo(
          heading,
        )
        const who = what === "the hook" ? ["ann"] : ["ann", "gus"]
        const nowOf = new Map(who.map((id) => [id, handsOf(soon, id)]))
        const { scene } = play([...start, [gone, 60]])
        for (const id of who) {
          const [now, then] = [nowOf.get(id)!, handsOf(scene, id)]
          now.forEach((hand, i) =>
            expect(hand.distanceTo(then[i]), `${id}, ${what}`).toBeLessThan(
              0.06,
            ),
          )
        }
      }
    })

    it("are there at once with reduced motion", () => {
      const [without, withKey] = [{}, { keys }].map((changes) =>
        game({ ann: byRack }, changes),
      )
      const { spots } = watch(withKey, without, true)
      expect(spots[1].distanceTo(onHook())).toBeLessThan(0.001)
    })

    it("go over into the other hand without a jump", () => {
      const { scene, show } = sceneOf(game({ ann: north }, { keys }))
      show(later(still(game({ ann: north }, { keys }))), "ann")
      const start = held(scene)
      let last = start
      let furthest = 0
      const { step } = later(still(game({ ann: north }))).current
      for (let i = 1; i <= 40; i += 1) {
        // Ten pictures in each step of the game
        const state = game(
          { ann: { ...north, y: north.y - 600 } },
          { keys, step: step + Math.floor(i / 10) },
        )
        show({ ...still(state), alpha: (i % 10) / 10 }, "ann")
        const now = held(scene)
        furthest = Math.max(furthest, now.distanceTo(last))
        last = now
      }
      expect(last.distanceTo(start)).toBeGreaterThan(0.05)
      expect(furthest).toBeLessThan(0.15)
    })
  })

  it("hang nowhere else when the one who has them is in another room", () => {
    const keys = {
      ...ON_RACK,
      "room-3": { kind: "guest", id: "gus" },
    } as const
    const { scene } = sceneOf(
      game({ ann: room1 }, { keys, guests: [guestAt(room3)] }),
    )
    expect(shownIn(scene)).not.toContain(key)
  })
})

describe("the light", () => {
  /** The step so many hours after 5:32 AM. */
  const hoursIn = (hours: number) =>
    Math.round((CONFIG.stepsPerDay * hours) / 24)
  const START = 0
  /** In the storm of the first day, and on the clear day after it. */
  const [STORMY_NOON, STORMY_NIGHT] = [7, 18].map(hoursIn)
  const [NOON, NIGHT] = [24 + 7, 24 + 18].map(hoursIn)

  const lightsIn = (scene: Scene) => {
    const found: Light[] = []
    scene.traverseVisible((object) => {
      if (object instanceof Light) found.push(object)
    })
    return found
  }
  const lampsIn = (scene: Scene) =>
    lightsIn(scene).filter((light) => light instanceof PointLight)

  it("comes from every lamp in the room", () => {
    for (const place of [hall, room3, room1, ownRoom]) {
      const { scene } = sceneOf(game({ ann: place }))
      const lit = lampsIn(scene).filter(({ intensity }) => intensity > 0)
      const bulbs = lampSpots(innWorld.rooms[roomAt(innWorld, place)])
      expect(lit).toHaveLength(bulbs.length)
      lit.forEach(({ position }, index) => {
        // Not at the bulb itself, or the wall beside it would burn out.
        const away = position.distanceTo(bulbs[index] as Vector3)
        expect(away).toBeGreaterThan(0.1)
        expect(away).toBeLessThan(0.5)
      })
    }
  })

  const everyDoor = (state: GameState) => ({
    ...state,
    doors: Object.fromEntries(Object.keys(state.doors).map((id) => [id, true])),
  })

  /** Every room beside the hallway, as one sees them with every door open. */
  const SEEN_FROM_HALLWAY = roomsInView(
    innWorld,
    everyDoor(game({ ann: hall })).doors,
    "hallway",
  )

  it("comes from every lamp of every room in view", () => {
    const { scene } = sceneOf(everyDoor(game({ ann: hall })))
    const lit = lampsIn(scene).filter(({ intensity }) => intensity > 0)
    const bulbs = SEEN_FROM_HALLWAY.flatMap((map) =>
      lampSpots(innWorld.rooms[map]),
    )
    expect(lit).toHaveLength(bulbs.length)
    lit.forEach(({ position }, index) => {
      expect(position.distanceTo(bulbs[index] as Vector3)).toBeLessThan(0.5)
    })
  })

  it("has each lamp and window light only its own room", () => {
    const { scene, setQuality, show } = ownSceneOf(
      everyDoor(game({ ann: hall })),
    )
    const { material } = find(scene, "floor") as Mesh
    type Rooms = {
      value: readonly { x: number; y: number; z: number; w: number }[]
    }
    const shaderOf = () => {
      const { vertexShader, fragmentShader } = ShaderLib.standard
      const shader = {
        uniforms: {} as Record<string, Rooms>,
        vertexShader,
        fragmentShader,
      }
      ;(material as Material).onBeforeCompile(
        shader as never,
        undefined as never,
      )
      return shader
    }
    const middles = SEEN_FROM_HALLWAY.map((map) => {
      const [floor] = innWorld.rooms[map].floors
      return toSpace({
        x: floor.x + floor.width / 2,
        y: floor.y + floor.height / 2,
      })
    })
    const isIn = (
      { x, y, z, w }: Rooms["value"][number],
      at: { x: number; z: number },
    ) => at.x >= x && at.x <= z && at.z >= y && at.z <= w
    for (const plain of [false, true]) {
      setQuality(QUALITY_STEPS[plain ? PLAINEST : 0])
      show(still(everyDoor(game({ ann: hall }))), "ann")
      const { uniforms } = shaderOf()
      const counts = SEEN_FROM_HALLWAY.map(
        (map) => innWorld.rooms[map].lamps.length,
      )
      let lamp = 0
      counts.forEach((count, room) => {
        for (let i = 0; i < count; i += 1, lamp += 1) {
          const own = uniforms.uLampRooms.value[lamp]
          middles.forEach((middle, other) => {
            expect(isIn(own, middle), `lamp ${lamp} in ${other}`).toBe(
              other === room,
            )
          })
        }
      })
    }
    setQuality(QUALITY_STEPS[0])
    // The things of each room go through only its own windows.
    const opened = (each: Material) => {
      const { vertexShader, fragmentShader } = ShaderLib.lambert
      const shader = {
        uniforms: {} as Record<string, { value: readonly Vector4[] }>,
        ...{ vertexShader, fragmentShader },
      }
      each.onBeforeCompile(shader as never, undefined as never)
      return shader.uniforms.uOpenings.value
        .filter(({ x, y }) => x < y)
        .map(({ x, y }) => [x, y].map((value) => value.toFixed(2)).join())
    }
    const floors: Mesh[] = []
    scene.traverseVisible((object) => {
      if (object.name === "floor" && object instanceof Mesh) floors.push(object)
    })
    for (const map of SEEN_FROM_HALLWAY) {
      const [middle] = innWorld.rooms[map].floors.map((floor) =>
        toSpace({
          x: floor.x + floor.width / 2,
          y: floor.y + floor.height / 2,
        }),
      )
      const floor = floors.find((each) => {
        const box = new Box3().setFromObject(each)
        return box.containsPoint(new Vector3(middle.x, 0, middle.z))
      })!
      const own = innWorld.rooms[map].windows
        .map(openingOf)
        .map(({ from, to }) =>
          [from, to].map((value) => value.toFixed(2)).join(),
        )
      expect(opened(floor.material as Material), map).toEqual(own)
    }
  })

  it("has shadows cast only in the room one is in", () => {
    const casters = (place: Place) => {
      const { scene } = sceneOf(everyDoor(game({ ann: place })))
      const found = new Set<string>()
      scene.traverseVisible((object) => {
        if (!(object instanceof Mesh) || !object.castShadow) return
        if (object instanceof SkinnedMesh) return
        const box = new Box3().setFromObject(object)
        const middle = box.getCenter(new Vector3())
        const room = Object.entries(innWorld.rooms).find(([, { floors }]) =>
          floors.some((floor) => {
            const { x, z } = toSpace(floor)
            const end = toSpace({
              x: floor.x + floor.width,
              y: floor.y + floor.height,
            })
            return (
              middle.x >= x &&
              middle.x <= end.x &&
              middle.z >= z &&
              middle.z <= end.z
            )
          }),
        )
        if (room) found.add(room[0])
      })
      return found
    }
    expect([...casters(room3)]).toEqual(["room-3"])
    expect([...casters(hall)]).not.toContain("room-3")
  })

  it("has glossy things show only the lamps of their own room", () => {
    const { scene } = sceneOf(game({ ann: hall }))
    const { material } = find(scene, "floor") as Mesh
    const { vertexShader, fragmentShader } = ShaderLib.lambert
    const shader = { uniforms: {}, vertexShader, fragmentShader }
    ;(material as Material).onBeforeCompile(shader as never, undefined as never)
    const all = shader.fragmentShader.match(/shine \+= pointLights/g) ?? []
    const own =
      shader.fragmentShader.match(
        /isInLampRoom\( uLampRooms\[ i \] \) \) shine \+= pointLights/g,
      ) ?? []
    expect(all.length).toBeGreaterThan(0)
    expect(own).toHaveLength(all.length)
  })

  it("has as many lights in every room and at every hour", () => {
    const { scene, show } = sceneOf(game({ ann: hall }))
    const before = lightsIn(scene)
    for (const place of [room3, room1, ownRoom, hall]) {
      for (const step of [START, STORMY_NIGHT, NOON, NIGHT]) {
        show(still(game({ ann: place }, { step })), "ann")
        // With one more or less, every shader would be made again.
        expect(lightsIn(scene)).toEqual(before)
        expect(
          lightsIn(scene).filter(({ castShadow }) => castShadow),
        ).toHaveLength(2)
      }
    }
  })

  it("comes through windows onto people too, but not in the plainest", () => {
    const { scene, setQuality } = ownSceneOf(game({ ann: hall }))
    const { material } = find(scene, "ann") as SkinnedMesh
    const shaderOf = (each: Material) => {
      const { vertexShader, fragmentShader } = ShaderLib.lambert
      const shader = { uniforms: {}, vertexShader, fragmentShader }
      each.onBeforeCompile(shader as never, undefined as never)
      return shader.fragmentShader
    }
    expect(shaderOf(material as Material)).toContain("#define WINDOW_LIGHT")
    setQuality(QUALITY_STEPS[PLAINEST])
    expect(shaderOf(material as Material)).not.toContain("#define WINDOW_LIGHT")
  })

  it("is simple in the plainest picture, with no light through windows", () => {
    const { scene, setQuality } = ownSceneOf(game({ ann: hall }))
    const before = lightsIn(scene)
    setQuality(QUALITY_STEPS[PLAINEST])
    const plain = lightsIn(scene)
    expect(plain.filter(({ castShadow }) => castShadow)).toEqual([])
    expect(plain.length).toBeLessThan(before.length)
    expect(shownIn(scene)).not.toContain("beams")
    setQuality(QUALITY_STEPS[0])
    expect(lightsIn(scene)).toEqual(before)
    expect(shownIn(scene)).toContain("beams")
  })

  it("is mostly lamps as the game starts, and not by day", () => {
    const { scene, show } = sceneOf(game({ ann: hall }, { step: START }))
    const brightest = () =>
      Math.max(...lampsIn(scene).map(({ intensity }) => intensity))
    const early = brightest()
    show(still(game({ ann: hall }, { step: NOON })), "ann")
    expect(brightest()).toBeLessThan(early / 2)
    show(still(game({ ann: hall }, { step: NIGHT })), "ann")
    expect(brightest()).toBeCloseTo(early)
  })

  it("goes on between the steps of the game", () => {
    const { scene, show } = sceneOf(game({ ann: hall }))
    const levelAt = (step: number, alpha: number) => {
      show({ ...still(game({ ann: hall }, { step })), alpha }, "ann")
      return lampsIn(scene)[0].intensity
    }
    const step = hoursIn(24 + 2)
    expect(levelAt(step, 0.5)).toBeLessThan(levelAt(step, 0))
    expect(levelAt(step, 0.5)).toBeGreaterThan(levelAt(step + 1, 0))
  })

  it("comes through windows, where walls cast no shadow but people do", () => {
    const { scene } = sceneOf(game({ ann: hall }))
    const casters = (light: Light) => {
      const { camera } = (light as DirectionalLight).shadow
      const names: string[] = []
      // As three.js goes by: only with another layer than the first one are
      // they the camera's own.
      const layers = camera.layers.mask > 1 ? camera.layers : new Layers()
      scene.traverseVisible((object) => {
        if (object.castShadow && object.layers.test(layers)) {
          names.push(object.name)
        }
      })
      return names
    }
    const [key, sun] = lightsIn(scene).filter(({ castShadow }) => castShadow)
    expect(casters(key)).toEqual(expect.arrayContaining(["walls", "ann"]))
    expect(casters(sun)).toEqual(expect.arrayContaining(["furniture", "ann"]))
    expect(casters(sun)).not.toContain("walls")
  })

  it("flashes through the windows when lightning strikes near", () => {
    const strike = strikesOf()[0].step
    const { scene, show } = sceneOf(game({ ann: hall }))
    const lights = lightsIn(scene)
    const [, sun] = lights.filter(({ castShadow }) => castShadow)
    const sunAt = (step: number, isCalm = false) => {
      show(still(game({ ann: hall }, { step })), "ann", isCalm)
      expect(lightsIn(scene)).toEqual(lights)
      return sun.intensity
    }
    expect(sunAt(strike - 1)).toBe(0)
    const flash = sunAt(strike + 3)
    expect(flash).toBeGreaterThan(10)
    // Before the storm clears and lets the sun through
    expect(sunAt(strike + 2.5 * CONFIG.stepsPerSecond)).toBe(0)

    const calm = sunAt(strike + 18, true)
    expect(calm).toBeGreaterThan(1)
    expect(calm).toBeLessThan(flash / 2)
  })

  it("has the lightning of the opening scene, and then the storm's own", () => {
    const { scene, show } = sceneOf(game({ ann: hall }))
    const [, sun] = lightsIn(scene).filter(({ castShadow }) => castShadow)
    const sunAt = (step: number, playFrom: number | null) => {
      show(still(game({ ann: hall }, { step, playFrom })), "ann")
      return sun.intensity
    }
    const inScene = sceneStrikes()[1].step + 3
    const inPlay = strikesOf()[0].step + 3
    expect(sunAt(inScene - 4, null)).toBe(0)
    expect(sunAt(inScene, null)).toBeGreaterThan(10)
    expect(sunAt(inPlay, null)).toBe(0)
    // Skipping it in a flash has that fade, quickly.
    const soon = (seconds: number) =>
      sunAt(inScene + seconds * CONFIG.stepsPerSecond, inScene)
    expect(soon(0)).toBeCloseTo(sunAt(inScene, null))
    expect(soon(0.15)).toBeLessThan(soon(0))
    expect(soon(0.15)).toBeGreaterThan(1)
    expect(soon(0.35)).toBe(0)
    // And skipping it just before brings none.
    const before = sceneStrikes()[1].step - 1
    expect(sunAt(before + 3, before)).toBe(0)
    expect(sunAt(LENGTH + inPlay, LENGTH)).toBeGreaterThan(10)
    expect(sunAt(LENGTH + inScene, LENGTH)).toBe(0)
  })

  /** The light of each lamp and all others, and the ground around the room. */
  const lookOf = (step: number, playFrom: number | null, place = ownRoom) => {
    const { scene } = sceneOf(game({ ann: place }, { step, playFrom }))
    const lamps = lampsIn(scene).map(({ intensity }) => intensity)
    const others = lightsIn(scene)
      .filter((light) => !(light instanceof PointLight))
      .map(({ intensity }) => intensity)
    return { lamps, others, outside: (scene.background as Color).clone() }
  }

  it("keeps the hour it was at the start through the opening scene", () => {
    const start = lookOf(0, 0)
    expect(lookOf(NOON, NOON)).toEqual(start)
    expect(lookOf(NOON, 0)).not.toEqual(start)
  })

  it("is dark in the opening scene, with the lamps off until they get up", () => {
    const play = lookOf(LENGTH, LENGTH)
    expect(play).toEqual(lookOf(0, 0))
    for (const step of [120, 200, GET_UP]) {
      const dark = lookOf(step, null)
      expect(Math.max(...dark.lamps)).toBe(0)
      const [key, , , sky] = dark.others
      expect(key).toBeLessThan(0.6 * play.others[0])
      expect(sky).toBeGreaterThan(0)
    }
    const halfway = lookOf(GET_UP + 10, null)
    expect(halfway.lamps[0]).toBeCloseTo(play.lamps[0] / 2)
    // All of it is as in play before that begins.
    const last = lookOf(LENGTH - 1, null)
    expect(last).toEqual(play)
  })

  it("has its lamps come on quickly when the scene is skipped", () => {
    const lampAt = (step: number) => lookOf(step, 200).lamps[0]
    const full = lookOf(LENGTH, LENGTH).lamps[0]
    expect(lampAt(200)).toBe(0)
    expect(lampAt(203)).toBeGreaterThan(0.1 * full)
    expect(lampAt(203)).toBeLessThan(0.9 * full)
    expect(lampAt(207)).toBe(full)
  })

  it("goes by the steps of play at dusk, when no storm hides the hour", () => {
    const [dusk, scene] = [hoursIn(24 + 14.75), LENGTH]
    const lightAt = (step: number, playFrom: number) => {
      const inn = sceneOf(game({ ann: hall }, { step, playFrom }))
      const outside = (inn.scene.background as Color).getHex()
      return [outside, ...lightsIn(inn.scene).map((each) => each.intensity)]
    }
    const now = lightAt(dusk + scene, scene)
    expect(now).toEqual(lightAt(dusk, 0))
    expect(now).not.toEqual(lightAt(dusk + scene, 0))
  })

  it("darkens what is around the rooms at night, in the storm too", () => {
    const outsideAt = (step: number) => {
      const { scene } = sceneOf(game({ ann: hall }, { step }))
      return (scene.background as Color).getHSL({} as never).l
    }
    expect(outsideAt(NIGHT)).toBeLessThan(outsideAt(NOON))
    expect(outsideAt(STORMY_NIGHT)).toBeLessThan(outsideAt(STORMY_NOON) / 1.5)
    expect(outsideAt(NOON)).toBeLessThan(0.3)
  })
})

describe("the things the scene is made of", () => {
  const partsOf = (scene: Scene) => {
    const parts = new Set<BufferGeometry | Material | Skeleton>()
    let lights = 0
    scene.traverse((object) => {
      if (object instanceof Light) lights += 1
      if (!(object instanceof Mesh)) return
      if (object instanceof SkinnedMesh) parts.add(object.skeleton)
      if (object.customDepthMaterial) parts.add(object.customDepthMaterial)
      parts.add(object.geometry)
      parts.add(object.material)
    })
    return { parts, lights }
  }

  it("are all made at the start, whatever happens later", () => {
    const inn = createInnScene(innWorld)
    const before = partsOf(inn.scene)
    const mud = Array.from({ length: 300 }, (_, i) => mudAt(`${i}`, hall))
    const guests = [guestAt(hall), { ...guestAt(hall), id: "gil" }]
    const busy = game({ ann: hall, bob: hall }, { mud, guests, step: 9000 })
    inn.show(still(busy), "ann")
    const players = busy.players.map((each) => ({ ...each, workIn: 0 }))
    inn.show(still({ ...busy, players }), "ann")
    // The opening scene, where someone is in bed
    const scene = createGame(innWorld, {
      ...{ seed: 1, players: ["ann", "bob"], scene: true },
    })
    for (const step of [130, 300, GET_UP + 15]) {
      inn.show(still({ ...scene, step }), "ann")
    }
    // Something is picked up.
    for (const lies of [true, false]) {
      const litter = lies
        ? busy.litter
        : Object.fromEntries(
            Object.keys(busy.litter).map((id) => [
              id,
              { kind: "putAway" } as const,
            ]),
          )
      inn.show(still(game({ ann: room1 }, { litter })), "ann")
    }
    // Someone leaves, and comes back.
    inn.show(still(game({ ann: hall })), "ann")
    inn.show(still(game({ ann: hall, bob: hall }, { guests })), "ann")
    const after = partsOf(inn.scene)
    expect(after.lights).toBe(before.lights)
    expect([...after.parts].filter((part) => !before.parts.has(part))).toEqual(
      [],
    )
  })

  it("bend with a material of their own, or three.js would redo its shader", () => {
    const { scene } = sceneOf(game({ ann: hall }))
    const [bending, stiff] = [new Set<unknown>(), new Set<unknown>()]
    scene.traverse((object) => {
      if (object instanceof SkinnedMesh) bending.add(object.material)
      else if (object instanceof Mesh) stiff.add(object.material)
    })
    expect(bending.size).toBeGreaterThan(0)
    for (const material of bending) expect(stiff).not.toContain(material)
  })

  it("are shared by more players than there are looks", () => {
    const { scene, show } = ownSceneOf(game({ ann: hall }))
    const { parts: before } = partsOf(scene)
    show(still(game({ ann: hall, bob: hall, cat: hall })), "ann")
    expect(shownIn(scene)).toContain("cat")
    const keys = [...before].map(
      (part) => part instanceof Material && part.customProgramCacheKey(),
    )
    for (const part of partsOf(scene).parts) {
      if (part instanceof BufferGeometry) expect(before).toContain(part)
      // Another material has no shader of its own.
      if (part instanceof Material) {
        expect(keys).toContain(part.customProgramCacheKey())
      }
    }
  })

  it("can all be shown at once, to get them ready before the game", () => {
    const inn = createInnScene(innWorld)
    inn.showEverything()
    const shown = new Set<unknown>()
    inn.scene.traverseVisible((object) => {
      if (object instanceof Mesh) shown.add(object.geometry)
      // It would be left out when out of view.
      if (object instanceof Mesh) expect(object.frustumCulled).toBe(false)
    })
    for (const part of partsOf(inn.scene).parts) {
      if (part instanceof BufferGeometry) expect(shown).toContain(part)
    }
    // And then only what should be seen is.
    inn.show(still(game({ ann: room3 })), "ann")
    expect(shownIn(inn.scene)).toEqual(
      ["ann", "bed-3: made", "bed-3: pillow, made", ...ROOM_PARTS].sort(),
    )
  })

  it("are all freed at the end, once", () => {
    const inn = ownSceneOf(game({ ann: hall }, { guests: [guestAt(hall)] }))
    const { parts } = partsOf(inn.scene)
    const freed = [...parts].map((part) => vi.spyOn(part, "dispose"))
    inn.dispose()
    for (const spy of freed) expect(spy).toHaveBeenCalledOnce()
  })

  it("free the shape of bags, also once no bag is left", () => {
    const inn = createInnScene(innWorld)
    const carried = { kind: "carried", by: "ann" } as const
    const shapes = ["bag-a", bigBagIdOf("supply-closet", 0)].map((id) => {
      inn.show(still(game({ ann: hall }, { bags: { [id]: carried } })), "ann")
      return (find(inn.scene, id) as Mesh).geometry
    })
    expect(new Set(shapes).size).toBe(2)
    inn.show(still(game({ ann: hall })), "ann")
    const freed = shapes.map((shape) => vi.spyOn(shape, "dispose"))
    inn.dispose()
    for (const spy of freed) expect(spy).toHaveBeenCalledOnce()
  })

  it("are freed even if nobody uses them any more", () => {
    const inn = createInnScene(innWorld)
    const { parts } = partsOf(inn.scene)
    const wet = [guestAt(hall), { ...guestAt(hall), id: "gil" }]
    inn.show(still(game({ ann: hall }, { guests: wet })), "ann")
    const freed = [...parts].map((part) => vi.spyOn(part, "dispose"))
    inn.dispose()
    for (const spy of freed) expect(spy).toHaveBeenCalledOnce()
  })
})

describe("the cobwebs of a room", () => {
  const buildInn = builtOnce()

  it("are drawn but for those that somebody swept", () => {
    const inn = buildInn()
    const { webs = [] } = innWorld.rooms.hallway
    const cornersOf = (state: GameState) => {
      inn.show(still(state), "ann")
      const spots = new Set<string>()
      inn.scene.traverse((each) => {
        if (!(each instanceof Mesh) || each.name !== "cobwebs") return
        const { array } = (each.geometry as BufferGeometry).attributes.position
        for (let i = 0; i < array.length; i += 3)
          spots.add([...array.slice(i, i + 3)].join())
      })
      return spots.size
    }
    const all = cornersOf(game({ ann: hall }))
    const swept = { [webs[0].id]: { backAt: 1e6 } }
    expect(cornersOf(game({ ann: hall }, { webs: swept }))).toBeLessThan(all)
    expect(cornersOf(game({ ann: hall }))).toBe(all)
  })
})
