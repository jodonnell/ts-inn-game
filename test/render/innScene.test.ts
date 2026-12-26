import { describe, expect, it, vi } from "vitest"
import {
  Box3,
  BufferGeometry,
  Color,
  Light,
  Material,
  Mesh,
  Skeleton,
  SkinnedMesh,
  Vector3,
  type Object3D,
  type Scene,
} from "three"
import {
  createInnScene,
  type InnScene,
  type RoomNames,
} from "@/src/render/innScene"
import type { Frame } from "@/src/render/frame"
import { toSpace } from "@/src/shared/render/space"
import { DOOR } from "@/src/render/walls"
import { usedCupIdOf } from "@/src/sim/cups"
import { bigBagIdOf } from "@/src/sim/litter"
import { CONFIG } from "@/src/sim/config"
import { quietInn as innWorld } from "../quietInn"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { isSeeThrough, seenAt, shownIn } from "../shared/render/looking"
import {
  at,
  cornerOf,
  ON_RACK,
  game,
  guestAt,
  mudAt,
  hall,
  lobby,
  room3,
  room1,
  ownRoom,
  later,
  builtOnce,
  builtInn,
  sceneOf,
  ownSceneOf,
  find,
  spotOf,
  GET_UP,
} from "./shownInn"
import { still } from "./still"
import { lampSpots } from "@/src/render/windowsAndLamps"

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

/** The leaves of a door, as each room it is in has one. */
const leavesOf = (scene: Scene, id: string) => {
  const leaves: Object3D[] = []
  scene.traverse((object) => {
    if (object.name === `door ${id}`) leaves.push(object)
  })
  return leaves
}

/** The leaf of a door that cards hang on. */
const signedLeafOf = (scene: Scene, id: string) => {
  const leaf = leavesOf(scene, id).find((each) =>
    each.getObjectByName("do not disturb"),
  )
  if (!leaf) throw new Error(`No leaf of ${id} has cards`)
  return leaf
}

/** The number of a guest room over its low door, on the frame of that, if it has one. */
const numberOverLow = (
  scene: Scene,
  { x, width }: Readonly<{ x: number; width: number }>,
) => {
  const middle = (x + width / 2) / CONFIG.unitsPerTile
  const found: Object3D[] = []
  scene.updateMatrixWorld()
  scene.traverse((each) => {
    if (each.name !== "door signs" || each.parent?.name !== "frame") return
    const box = new Box3().setFromObject(each)
    if (Math.abs(box.getCenter(new Vector3()).x - middle) < 0.1)
      found.push(each)
  })
  return found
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
  ...["beams", "dust", "halos", "lamps", "panes", "shades", "windows"],
  // The lamp on the wall it shares with its bathroom
  ...["halos", "lamps", "shades"],
  // Always drawn, though seen only while the street is in view
  "rain on the street",
]

describe("the inn's scene", () => {
  it("shows a player the room they are in, with everyone in it", () => {
    const state = game(
      { ann: lobby, bob: room3, cat: room3 },
      // Dry, as drops come and go: see dripping.test.ts.
      { guests: [{ ...guestAt(lobby), wet: false }] },
    )
    const inn = builtInn()

    inn.show(still(state), "ann")
    // With the walls it shares with the hallway, the manager's room and the
    // street apart, and what is on each. The passage's door is boarded up.
    const shared = [
      ...["hallway/lobby", "lobby/passage"],
      ...["lobby/manager-room", "lobby/street"],
    ]
    expect(shownIn(inn.scene)).toEqual(
      [
        ...[
          "ann",
          "beams",
          "cart",
          "dust",
          "door hallway/lobby",
          "door lobby/manager-room",
        ],
        "coffee-machine: empty",
        // On its own walls, and on two that it shares
        ...["cobwebs", "cobwebs", "cobwebs", "boards"],
        ...["door lobby/passage", "frame", "leaf", "planks lobby/passage"],
        ...["door lobby/street", "fire", "floor", "furniture"],
        ...["gus", "halos", "hangings", "hour hand"],
        ...Object.keys(ON_RACK).map((room) => `key of ${room}`),
        ...["key rack", "lamps", "desk bell", "desk phone", "handset"],
        ...["leaf", "leaf", "leaf", "minute hand"],
        // The glass of the front door, in its leaf
        ...["ornaments", "panes", "panes", "rugs", "shades"],
        ...["walls", "walls", "warmth", "windows"],
        ...shared.flatMap((id) => [`side ${id}`, `wall ${id}`]),
        ...["doors", "doors", "doors", "hangings", "hangings"],
        ...["walls", "walls", "walls", "walls", "walls", "walls"],
        ...["halos", "halos", "lamps", "lamps", "shades", "shades"],
        // On the wall by the front door: a window, and the lanterns
        ...["beams", "dust", "panes", "shades", "windows"],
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
    const middle = (x + width / 2) / CONFIG.unitsPerTile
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
    const middle = (x + width / 2) / CONFIG.unitsPerTile
    const { scene, show } = namedInn()
    const seenOn = (step: number) => {
      show(still(game({ ann: lobby }, { step })), "ann")
      const y = 0.55
      return seenAt(scene, { x: middle, y, z: cornerOf("lobby").z + 4.1 })
    }
    expect(seenOn(0)).toBe("reserved sign")
    expect(seenOn(CONFIG.stepsPerDay)).toBe("walls")
  })

  it("has one at the key of any other room that somebody has booked", () => {
    const { scene, show } = namedInn()
    const others = Object.entries(innWorld.guestRooms).filter(
      ([room]) => room !== RESERVED,
    )
    for (const [room, { keySlot }] of others) {
      const middle = (keySlot.x + keySlot.width / 2) / CONFIG.unitsPerTile
      // Once no room is reserved for the ending any more
      const start = game({ ann: lobby }, { step: CONFIG.stepsPerDay })
      const kept = { who: "planner", room, at: 0 } as const
      const seenWith = (bookings: GameState["bookings"]) => {
        show(still({ ...start, bookings }), "ann")
        const z = cornerOf("lobby").z + 4.1
        return [0.4, 0.5, 0.55, 0.6].map((y) =>
          seenAt(scene, { x: middle, y, z }),
        )
      }
      expect(seenWith({ ...start.bookings, kept })).toContain("reserved sign")
      expect(seenWith(start.bookings)).not.toContain("reserved sign")
    }
  })

  it("is boarded up at the key of a closed room, until that is repaired", () => {
    const { scene, show } = namedInn()
    const z = cornerOf("lobby").z + 4.1
    const seenWith = (closedRooms: readonly string[], room: string) => {
      const { x, width } = innWorld.guestRooms[room].keySlot
      const middle = (x + width / 2) / CONFIG.unitsPerTile
      show(still(game({ ann: lobby }, { closedRooms })), "ann")
      return [0.9, 1, 1.1, 1.2, 1.3, 1.4].map((y) =>
        seenAt(scene, { x: middle, y, z }),
      )
    }
    const both = ["room-4", "room-5"]
    for (const room of both) {
      expect(seenWith(both, room)).toContain("planks at a key")
      expect(seenWith([], room)).not.toContain("planks at a key")
    }
    expect(seenWith(both, "room-3")).not.toContain("planks at a key")
  })

  it("lights a lamp over the key of each room that is ready to be given, once the inn has them", () => {
    const { scene, show } = builtInn()
    const from = game({ ann: lobby })
    const done = Object.fromEntries(
      Object.keys(from.fixtures).map((id) => [id, { done: true, work: 0 }]),
    )
    const litter = Object.fromEntries(
      Object.keys(from.litter).map((id) => [id, { kind: "putAway" as const }]),
    )
    const lampsWith = (change: Partial<GameState>) => {
      show(
        still({
          ...{ ...from, guests: [], fixtures: done, litter, closedRooms: [] },
          ...change,
        }),
        "ann",
      )
      const names = shownIn(scene)
      const countOf = (name: string) =>
        names.filter((each) => each === name).length
      return [countOf("lit lamp at a key"), countOf("dark lamp at a key")]
    }
    const all = Object.keys(innWorld.guestRooms).length
    expect(lampsWith({})).toEqual([0, 0])
    const innOwns = ["readyLights"] as const
    expect(lampsWith({ innOwns })).toEqual([all, 0])
    // Not one that is closed, that somebody has, or that has to be cleaned
    const closedRooms = ["room-4"]
    expect(lampsWith({ innOwns, closedRooms })).toEqual([all - 1, 1])
    const guests = [{ ...guestAt(room3), room: "room-3" }]
    expect(lampsWith({ innOwns, guests })).toEqual([all - 1, 1])
    expect(lampsWith({ innOwns, fixtures: from.fixtures })[0]).toBeLessThan(all)
  })

  it("has a sign for any room that is reserved on a later day", () => {
    const { x, width } = innWorld.guestRooms["room-3"].keySlot
    const middle = (x + width / 2) / CONFIG.unitsPerTile
    const { scene, show } = namedInn()
    const seenWith = (troubles: GameState["troubles"]) => {
      const step = 2 * CONFIG.stepsPerDay
      show(still(game({ ann: lobby }, { step, troubles })), "ann")
      const z = cornerOf("lobby").z + 4.1
      return seenAt(scene, { x: middle, y: 0.55, z })
    }
    const none = { random: 1, day: 2, due: [], seen: [] }
    const reservation = { room: "room-3" }
    expect(seenWith({ ...none, reservation })).toBe("reserved sign")
    expect(seenWith(none)).toBe("walls")
  })

  it("has the number of each guest room over its door, and its name on it", () => {
    const { hallway } = innWorld.rooms
    const { scene, show } = namedInn()
    show(still(game({ ann: hall })), "ann")
    const seenOn = (room: string, y: number) => {
      const door = hallway.doors.find(({ to }) => to.room === room)!
      const x = (door.x + door.width / 2) / CONFIG.unitsPerTile
      return seenAt(scene, { x, y, z: door.y / CONFIG.unitsPerTile + 0.1 })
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
        (x + width / 2) / CONFIG.unitsPerTile
      const onDoor = () => {
        if (door.facing !== "north") {
          return cornersNear("door signs", [
            ...[middleOf(door), 1.72, door.y / CONFIG.unitsPerTile + 0.14],
          ])
        }
        // A door in the front wall is low: its number is on its frame.
        const [number] = numberOverLow(scene, door)
        const { min, max } = new Box3().setFromObject(number)
        const back = [(min.x + max.x) / 2, (min.y + max.y) / 2, min.z]
        return cornersNear("door signs", back, number)
      }
      const atKey = cornersNear("key rack", [
        ...[
          middleOf(keySlot),
          1.63,
          (keySlot.y + keySlot.height) / CONFIG.unitsPerTile + 0.02,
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

  it("has the number of each guest room on its low door in the hallway's front wall, seen from the hallway while that is open too", () => {
    const { scene, show } = builtInn()
    const { hallway } = innWorld.rooms
    const low = hallway.doors.filter(({ facing }) => facing === "north")
    expect(low.some(({ to }) => to.room in innWorld.guestRooms)).toBe(true)
    expect(low.some(({ to }) => !(to.room in innWorld.guestRooms))).toBe(true)
    for (const door of low) {
      // Not right behind the door, which one would see through
      const state = game({ ann: hall, bob: room3 })
      const signs = numberOverLow(scene, door)
      if (!(door.to.room in innWorld.guestRooms)) {
        expect(signs, door.to.room).toEqual([])
        continue
      }
      expect(signs, door.to.room).toHaveLength(1)
      const middle = new Box3().setFromObject(signs[0]).getCenter(new Vector3())
      for (const isOpen of [false, true]) {
        const doors = { ...state.doors, [door.id]: isOpen }
        show(still({ ...state, doors }), "ann")
        expect(seenAt(scene, middle), door.to.room).toBe("door signs")
      }
    }
  })

  it("shows each door of the room in view open or shut, as it is", () => {
    const { scene, show } = builtInn()
    const door = innWorld.rooms.hallway.doors.find(
      ({ to }) => to.room === "room-3",
    )!
    const face = {
      ...{ x: (door.x + door.width / 2) / CONFIG.unitsPerTile, y: 1.2 },
      z: door.y / CONFIG.unitsPerTile + 0.1,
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
    expect(leaves[0].z).toBeCloseTo(door.y / CONFIG.unitsPerTile + 0.03)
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
        const walker = {
          ...{ place: behind, random: 1, began: 0 },
          ...{ does: "bangs" as const, since: 0 },
        }
        const states = {
          nobody: [game({ ann: far }), false],
          player: [game({ ann: behind }), true],
          other: [game({ ann: far, bob: behind }), true],
          guest: [game({ ann: far }, { guests: [guestAt(behind)] }), true],
          mud: [game({ ann: far }, { mud: [mudAt("m", patch)] }), true],
          washer: [game({ ann: far }, { walker }), true],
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
    const inside = {
      x: x / CONFIG.unitsPerTile + 0.4,
      y: 0.02,
      z: y / CONFIG.unitsPerTile - 0.1,
    }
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
      const x = (floor.x + share * floor.width) / CONFIG.unitsPerTile
      const spot = { x, y: 0, z: y / CONFIG.unitsPerTile - 0.8 }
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
    const x = (door.x + door.width / 2) / CONFIG.unitsPerTile
    const state = game({ ann: hall })
    show(still({ ...state, doors: { ...state.doors, [door.id]: true } }), "ann")
    const onSign = { x, y: 1.2, z: door.y / CONFIG.unitsPerTile + 0.1 }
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
    const x = (door.x + door.width / 2) / CONFIG.unitsPerTile
    const [side, height] = [DOOR.width / 2 - 0.15, 0.7]
    const knob = {
      x: x + side,
      y: height,
      z: door.y / CONFIG.unitsPerTile + 0.19,
    }
    expect(seenAt(scene, knob)).toBe("leaf")
  })

  it("asks on the door of a guest who has settled in not to disturb them", () => {
    const { scene, show } = builtInn()
    const room = "room-3"
    const door = innWorld.rooms.hallway.doors.find(
      ({ to }) => to.room === room,
    )!
    const x = (door.x + door.width / 2) / CONFIG.unitsPerTile
    const onCard = { x, y: 0.6, z: door.y / CONFIG.unitsPerTile + 0.1 }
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
      // Their luggage, up here or down again
      for (const waits of [{ awaitsLuggage: 0 }, { asksDown: 0 }]) {
        show(still(withGuest(waits)), "ann")
        expect(seenAt(scene, onSign), room).toBe("waits for luggage")
      }
      show(still(withGuest({ wants: { what: "bin", since: 0 } })), "ann")
      expect(seenAt(scene, onSign), room).toBe("bin is full")
      show(still(withGuest({ wants: { what: "cobweb", since: 0 } })), "ann")
      expect(seenAt(scene, onSign), room).toBe("cobweb over the bed")
      show(still(withGuest({ wants: { what: "sheets", since: 0 } })), "ann")
      expect(seenAt(scene, onSign), room).toBe("wants clean sheets")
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

  it("are there from the start for bags and used cups, and freed once none is left", () => {
    const inn = createInnScene(innWorld)
    const before = partsOf(inn.scene).parts
    const carried = { kind: "carried", by: "ann" } as const
    const [bag, bigBag] = ["bag-a", bigBagIdOf("supply-closet", 0)]
    const cup = usedCupIdOf("a")
    const shapes = [
      { bags: { [bag]: carried } },
      { bags: { [bigBag]: carried } },
      { cups: { [cup]: carried } },
    ].map((held, i) => {
      inn.show(still(game({ ann: hall }, held)), "ann")
      return (find(inn.scene, [bag, bigBag, cup][i]) as Mesh).geometry
    })
    expect(new Set(shapes).size).toBe(shapes.length)
    for (const shape of shapes) expect(before).toContain(shape)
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
