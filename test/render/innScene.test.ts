import { describe, expect, it, vi } from "vitest"
import {
  Box3,
  BufferGeometry,
  Color,
  Layers,
  Light,
  Material,
  Mesh,
  PointLight,
  Vector3,
  type DirectionalLight,
  type Scene,
} from "three"
import { createInnScene } from "@/src/render/innScene"
import type { Frame } from "@/src/render/frame"
import { PLAINEST, QUALITY_STEPS } from "@/src/render/quality"
import { toSpace } from "@/src/render/space"
import { BUCKET_WATER } from "@/src/render/things"
import { lampSpots } from "@/src/render/wallThings"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState, type Mud } from "@/src/sim/state"
import { isStuck } from "@/src/sim/walking"
import type { Place } from "@/src/sim/world"
import { createSight, isInSight, seenAt, shownIn } from "./looking"

const at = (map: string, x: number, y: number): Place => ({
  map,
  x: x * CONFIG.unitsPerTile,
  y: y * CONFIG.unitsPerTile,
})

type Places = Readonly<Record<string, Place>>

/** A new game with these players and no guest, changed as a test needs. */
const game = (places: Places, changes: Partial<GameState> = {}): GameState => {
  const state = createGame(innWorld, { seed: 1, players: Object.keys(places) })
  return {
    ...state,
    players: Object.entries(places).map(([id, place]) => ({ id, place })),
    guests: [],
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
const room1 = at("room-1", 9, 10)
const room2 = at("room-2", 9, 10)

const sceneOf = (state: GameState, playerId = "ann") => {
  const inn = createInnScene(innWorld)
  inn.show(still(state), playerId)
  return inn
}

const find = (scene: Scene, name: string) => {
  const found = scene.getObjectByName(name)
  if (!found) throw new Error(`There is no ${name}`)
  return found
}

const spotOf = (scene: Scene, name: string) => {
  scene.updateMatrixWorld()
  return find(scene, name).getWorldPosition(new Vector3())
}

const ROOM_PARTS = [
  ...["doors", "floor", "furniture", "walls"],
  ...["hangings", "ornaments", "rugs"],
  ...["beams", "halos", "lamps", "panes", "shades", "windows"],
]

describe("the inn's scene", () => {
  it("shows a player the room they are in, with everyone in it", () => {
    const state = game(
      { ann: hall, bob: room1, cat: room1 },
      { guests: [guestAt(hall)] },
    )
    const inn = createInnScene(innWorld)

    inn.show(still(state), "ann")
    expect(shownIn(inn.scene)).toEqual([
      ...["ann", "beams", "doors", "floor", "furniture"],
      ...["gus", "gus: drops", "halos", "hangings"],
      ...["key of room-1", "key of room-2", "key rack", "lamps"],
      ...["ornaments", "panes", "rugs", "shades", "walls", "windows"],
    ])
    for (const id of ["bob", "cat"]) {
      inn.show(still(state), id)
      expect(shownIn(inn.scene)).toEqual(
        ["bed-1: made", "bob", "cat", ...ROOM_PARTS].sort(),
      )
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
    const { scene, show } = createInnScene(innWorld)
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

  it.each([
    ["east", 600, 0, [1, 0]],
    ["north", 0, -600, [0, -1]],
    ["north-west", -424, -424, [-half, -half]],
  ])("face %s when they last moved that way", (_, x, y, way) => {
    const { scene, show } = sceneOf(game({ ann: hall }))
    const next = game({ ann: moved(x, y) })
    show({ previous: game({ ann: hall }), current: next, alpha: 0 }, "ann")
    expect(facing(scene, "ann")).toEqual(way)
    show(still(next), "ann")
    expect(facing(scene, "ann")).toEqual(way)
  })

  it("turn again when they go another way", () => {
    const { scene, show } = sceneOf(game({ ann: hall }))
    show(still(game({ ann: moved(600, 0) })), "ann")
    show(still(game({ ann: moved(600, 600) })), "ann")
    expect(facing(scene, "ann")).toEqual([0, 1])
  })

  it("turn even if the step they moved in was never drawn", () => {
    const { scene, show } = sceneOf(game({ ann: hall }))
    show(still(game({ ann: moved(-600, 0) })), "ann")
    expect(facing(scene, "ann")).toEqual([-1, 0])
  })

  it("turn while they are in another room, too", () => {
    const places = { ann: room1, bob: hall }
    const { scene, show } = sceneOf(game(places))
    show(still(game({ ...places, bob: moved(600, 0) })), "ann")
    show(still(game({ ann: hall, bob: moved(600, 0) })), "ann")
    expect(facing(scene, "bob")).toEqual([1, 0])
  })

  it("face into the room at first, and when they come through a door", () => {
    const { scene, show } = sceneOf(game({ ann: hall }))
    expect(facing(scene, "ann")).toEqual([0, 1])
    show(still(game({ ann: moved(0, -600) })), "ann")
    show(still(game({ ann: room1 })), "ann")
    expect(facing(scene, "ann")).toEqual([0, 1])
  })

  it("bob as they walk, and stand still when they are still", () => {
    const { scene, show } = sceneOf(game({ ann: hall }))
    const heights = [0.2, 0.4, 0.6, 0.8].map((alpha) => {
      show(
        { previous: game({ ann: hall }), current: game({ ann: room1 }), alpha },
        "ann",
      )
      const through = spotOf(scene, "ann").y
      show(
        {
          previous: game({ ann: hall }),
          current: game({ ann: moved(600, 0) }),
          alpha,
        },
        "ann",
      )
      const walking = spotOf(scene, "ann").y
      show(still(game({ ann: moved(600, 0) }, { step: 7 })), "ann")
      const standing = spotOf(scene, "ann").y
      expect([through, standing]).toEqual([0, 0])
      return walking
    })
    expect(new Set(heights).size).toBe(4)
    for (const height of heights) {
      expect(height).toBeGreaterThanOrEqual(0)
      expect(height).toBeLessThan(0.15)
    }
  })

  it("don't bob with reduced motion", () => {
    const { scene, show } = sceneOf(game({ ann: hall }))
    const walking: Frame = {
      previous: game({ ann: hall }),
      current: game({ ann: moved(600, 0) }),
      alpha: 0.5,
    }
    show(walking, "ann", true)
    expect(spotOf(scene, "ann").y).toBe(0)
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

  it("drip only while they are wet", () => {
    const wet = guestAt(hall)
    const { scene, show } = sceneOf(game({ ann: hall }, { guests: [wet] }))
    expect(shownIn(scene)).toContain("gus: drops")
    show(
      still(game({ ann: hall }, { guests: [{ ...wet, wet: false }] })),
      "ann",
    )
    expect(shownIn(scene)).toContain("gus")
    expect(shownIn(scene)).not.toContain("gus: drops")
  })

  it("are always in sight from the chest up, beside a bed or a leak too", () => {
    for (const map of ["room-1", "room-2"]) {
      const { scene } = sceneOf(game({ ann: at(map, 9, 10) }))
      find(scene, "ann").visible = false
      // It is small, and gone in a moment.
      if (map === "room-2") find(scene, "leak-1: drop").visible = false
      const isSeen = createSight(scene)
      for (let x = 6.6; x < 17; x += 0.2) {
        for (let y = 7.6; y < 15; y += 0.2) {
          const spot = at(map, x, y)
          if (isStuck(spot, innWorld.maps[map], CONFIG)) continue
          expect(isSeen(toSpace(spot, 0.8)), `${x}, ${y}`).toBe(true)
        }
      }
    }
  })
})

describe("what players judge a room by", () => {
  const withFixture = (id: string, done: boolean) => {
    const state = game({ ann: room2 })
    return {
      ...state,
      fixtures: { ...state.fixtures, [id]: { done, work: 0 } },
    }
  }

  it("is whether the bed is made", () => {
    const { scene, show } = sceneOf(withFixture("bed-2", true))
    expect(shownIn(scene)).toContain("bed-2: made")
    expect(shownIn(scene)).not.toContain("bed-2: unmade")
    show(still(withFixture("bed-2", false)), "ann")
    expect(shownIn(scene)).not.toContain("bed-2: made")
    expect(shownIn(scene)).toContain("bed-2: unmade")
  })

  it("is whether the leak drips on the floor or in a bucket", () => {
    const { scene, show } = sceneOf(withFixture("leak-1", false))
    expect(shownIn(scene)).toEqual(
      expect.arrayContaining(["leak-1: drop", "leak-1: puddle"]),
    )
    expect(shownIn(scene)).not.toContain("leak-1: bucket")
    show(still(withFixture("leak-1", true)), "ann")
    expect(shownIn(scene)).toContain("leak-1: bucket")
    expect(shownIn(scene)).not.toContain("leak-1: puddle")
  })

  it("has the puddle, the bucket and the drop where the leak is", () => {
    const leak = innWorld.maps["room-2"].fixtures.find(
      ({ id }) => id === "leak-1",
    )!
    const start = toSpace(leak)
    const end = toSpace({ x: leak.x + leak.width, y: leak.y + leak.height })
    const { scene } = sceneOf(withFixture("leak-1", false))
    scene.updateMatrixWorld()
    const boxOf = (name: string) => new Box3().setFromObject(find(scene, name))

    const puddle = boxOf("leak-1: puddle")
    expect(puddle.min.x).toBeCloseTo(start.x)
    expect(puddle.max.x).toBeCloseTo(end.x)
    expect(puddle.min.z).toBeCloseTo(start.z)
    expect(puddle.max.z).toBeCloseTo(end.z)
    for (const name of ["leak-1: bucket", "leak-1: drop"]) {
      const middle = boxOf(name).getCenter(new Vector3())
      expect(middle.x).toBeCloseTo((start.x + end.x) / 2)
      expect(middle.z).toBeCloseTo((start.z + end.z) / 2)
    }
  })

  it("has the drop fall over and over, but not with reduced motion", () => {
    const heights = (reducedMotion: boolean) => {
      const inn = createInnScene(innWorld)
      const state = withFixture("leak-1", false)
      return Array.from({ length: 100 }, (_, step) => {
        const frame = { ...still({ ...state, step }), alpha: 0.9 }
        inn.show(frame, "ann", reducedMotion)
        return spotOf(inn.scene, "leak-1: drop").y
      })
    }
    const falling = heights(false)
    expect(Math.max(...falling)).toBeGreaterThan(1.5)
    expect(Math.min(...falling)).toBeLessThan(0.3)
    const changes = falling.slice(1).map((each, i) => each - falling[i])
    expect(changes.filter((change) => change > 0).length).toBeGreaterThan(1)
    expect(new Set(heights(true)).size).toBe(1)
  })

  it.each([
    ["the puddle", false, 0],
    ["the water in the bucket, and not through it", true, BUCKET_WATER],
  ])("has the drop fall to %s", (_, isContained, surface) => {
    const inn = createInnScene(innWorld)
    const state = withFixture("leak-1", isContained)
    const { dripSteps } = CONFIG
    const bottoms = Array.from({ length: dripSteps * 100 }, (_, i) => {
      const step = Math.floor(i / 100)
      inn.show({ ...still({ ...state, step }), alpha: (i % 100) / 100 }, "ann")
      inn.scene.updateMatrixWorld()
      const falling = find(inn.scene, "leak-1: drop")
      return new Box3().setFromObject(falling).min.y
    })
    expect(Math.min(...bottoms)).toBeGreaterThanOrEqual(surface)
    expect(bottoms.at(-1)).toBeLessThan(surface + 0.03)
  })

  it("has the drop land in the step whose drip is heard", () => {
    const inn = createInnScene(innWorld, { ...CONFIG, dripSteps: 10 })
    const state = withFixture("leak-1", false)
    const heightAt = (step: number, alpha: number) => {
      inn.show({ ...still({ ...state, step }), alpha }, "ann")
      return spotOf(inn.scene, "leak-1: drop").y
    }
    for (const step of [10, 20]) {
      expect(heightAt(step - 1, 0.99)).toBeLessThan(0.2)
      expect(heightAt(step, 0)).toBeGreaterThan(2)
    }
  })

  it("is the mud in their own room, until it is cleaned", () => {
    const mud = [
      mudAt("a", at("hallway", 4, 8)),
      mudAt("b", at("hallway", 6, 9)),
      mudAt("c", at("room-1", 8, 10)),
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
    expect(mudShown()).toEqual(["4.375, 8.1875", "6.375, 9.1875"])
    show(still(game({ ann: hall }, { mud: mud.slice(1) })), "ann")
    expect(mudShown()).toEqual(["6.375, 9.1875"])
    show(still(game({ ann: room1 }, { mud })), "ann")
    expect(mudShown()).toEqual(["8.375, 10.1875"])
  })
})

describe("keys", () => {
  const key = "key of room-1"
  const slot = innWorld.guestRooms["room-1"].keySlot

  it("hang on their own hooks, which stay when a key is gone", () => {
    const state = game({ ann: hall })
    const { scene, show } = sceneOf(state)
    const onHook = spotOf(scene, key)
    expect(onHook.x).toBeCloseTo((slot.x + slot.width / 2) / 3200)
    expect(onHook.z).toBeGreaterThan(6)
    expect(onHook.z).toBeLessThan(6.3)
    expect(isInSight(scene, onHook)).toBe(true)
    expect(spotOf(scene, "key of room-2").x).toBeGreaterThan(onHook.x + 1)

    const keys = {
      ...state.keys,
      "room-1": { kind: "player", id: "bob" },
    } as const
    show(still(game({ ann: hall, bob: room1 }, { keys })), "ann")
    expect(shownIn(scene)).not.toContain(key)
    expect(shownIn(scene)).toEqual(
      expect.arrayContaining(["key of room-2", "key rack"]),
    )
  })

  it.each(["player", "guest"] as const)(
    "go along with the %s who carries them, in sight",
    (kind) => {
      const id = kind === "player" ? "bob" : "gus"
      const places = { ann: room1, bob: room1 }
      const keys = {
        "room-1": { kind, id },
        "room-2": "rack",
      } as const
      const state = game(places, { keys, guests: [guestAt(room1)] })
      const { scene, show } = sceneOf(state)
      expect(shownIn(scene)).toContain(key)
      expect(shownIn(scene)).not.toContain("key of room-2")
      expect(spotOf(scene, key).distanceTo(spotOf(scene, id))).toBeLessThan(1.5)

      // Whichever way they face.
      for (const [x, y] of [
        [600, 0],
        [-600, 0],
        [0, 600],
        [0, -600],
      ]) {
        const there = { ...room1, x: room1.x + x, y: room1.y + y }
        const walked =
          kind === "player"
            ? game({ ...places, bob: there }, { keys })
            : game(places, { keys, guests: [guestAt(there)] })
        show(still(state), "ann")
        show(still(walked), "ann")
        find(scene, "ann").visible = false
        expect(isInSight(scene, spotOf(scene, key))).toBe(true)
      }
    },
  )

  it.each(Object.keys(innWorld.maps))(
    "are in sight wherever in %s someone stands with one",
    (map) => {
      const room = innWorld.maps[map]
      const keys = {
        "room-1": { kind: "player", id: "ann" },
        "room-2": "rack",
      } as const
      const { scene, show } = createInnScene(innWorld)
      // On its ring, its shaft and its tag
      const parts = [
        [0.1, 0],
        [0, -0.2],
        [-0.12, -0.2],
      ]
      // Only they move: what is around them can be looked through once.
      show(still(game({ ann: at(map, 9, 8.6) }, { keys })), "ann")
      const moving = ["ann", key]
      if (map === "room-2") moving.push("leak-1: drop")
      for (const name of moving) find(scene, name).visible = false
      const isPastRoom = createSight(scene)
      let spots = 0
      for (const floor of room.floors) {
        // From as near to the walls as anyone gets, two fifths of a tile at a time
        const edge = CONFIG.playerHalfSize + 1
        for (let right = edge; right <= floor.width - edge; right += 1280) {
          for (let down = edge; down <= floor.height - edge; down += 1280) {
            const spot = { map, x: floor.x + right, y: floor.y + down }
            if (isStuck(spot, room, CONFIG)) continue
            spots += 1
            show(still(game({ ann: spot }, { keys })), "ann")
            scene.updateMatrixWorld()
            const carried = find(scene, key)
            for (const [x, y] of parts) {
              const part = carried.localToWorld(new Vector3(x, y, 0))
              const where = `${x}, ${y} of it at ${spot.x / 3200}, ${spot.y / 3200}`
              expect(seenAt(carried, part), where).toBe(key)
              expect(isInSight(find(scene, "ann"), part), where).toBe(true)
              expect(isPastRoom(part), where).toBe(true)
            }
          }
        }
      }
      expect(spots).toBeGreaterThan(100)
    },
  )

  it("hang nowhere else when the one who has them is in another room", () => {
    const keys = {
      "room-1": { kind: "guest", id: "gus" },
      "room-2": "rack",
    } as const
    const { scene } = sceneOf(
      game({ ann: room2 }, { keys, guests: [guestAt(room1)] }),
    )
    expect(shownIn(scene)).not.toContain(key)
  })
})

describe("the light", () => {
  /** The step so many hours after 5:32 AM. */
  const hoursIn = (hours: number) =>
    Math.round((CONFIG.stepsPerDay * hours) / 24)
  const [START, NOON, NIGHT] = [0, 7, 18].map(hoursIn)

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
    for (const place of [hall, room1, room2]) {
      const { scene } = sceneOf(game({ ann: place }))
      const lit = lampsIn(scene).filter(({ intensity }) => intensity > 0)
      const bulbs = lampSpots(innWorld.maps[place.map])
      expect(lit).toHaveLength(bulbs.length)
      lit.forEach(({ position }, index) => {
        // Not at the bulb itself, or the wall beside it would burn out.
        const away = position.distanceTo(bulbs[index] as Vector3)
        expect(away).toBeGreaterThan(0.1)
        expect(away).toBeLessThan(0.5)
      })
    }
  })

  it("has as many lights in every room and at every hour", () => {
    const { scene, show } = sceneOf(game({ ann: hall }))
    const before = lightsIn(scene)
    for (const place of [room1, room2, hall]) {
      for (const step of [START, NOON, NIGHT]) {
        show(still(game({ ann: place }, { step })), "ann")
        // With one more or less, every shader would be made again.
        expect(lightsIn(scene)).toEqual(before)
        expect(
          lightsIn(scene).filter(({ castShadow }) => castShadow),
        ).toHaveLength(2)
      }
    }
  })

  it("is simple in the plainest picture, with no light through windows", () => {
    const { scene, setQuality } = sceneOf(game({ ann: hall }))
    const before = lightsIn(scene)
    setQuality(QUALITY_STEPS[PLAINEST])
    const plain = lightsIn(scene)
    expect(plain.filter(({ castShadow }) => castShadow)).toEqual([])
    expect(plain.length).toBeLessThan(before.length)
    expect(shownIn(scene)).not.toContain("beams")
    expect(shownIn(scene)).not.toContain("halos")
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
    const step = hoursIn(2)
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

  it("darkens what is around the rooms at night", () => {
    const outsideAt = (step: number) => {
      const { scene } = sceneOf(game({ ann: hall }, { step }))
      return (scene.background as Color).getHSL({} as never).l
    }
    expect(outsideAt(NIGHT)).toBeLessThan(outsideAt(NOON))
    expect(outsideAt(NOON)).toBeLessThan(0.3)
  })
})

describe("the things the scene is made of", () => {
  const partsOf = (scene: Scene) => {
    const parts = new Set<BufferGeometry | Material>()
    let lights = 0
    scene.traverse((object) => {
      if (object instanceof Light) lights += 1
      if (!(object instanceof Mesh)) return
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
    inn.show(
      still(
        game({ ann: hall, bob: hall, cat: hall }, { mud, guests, step: 9000 }),
      ),
      "ann",
    )
    const after = partsOf(inn.scene)
    expect(after.lights).toBe(before.lights)
    expect([...after.parts].filter((part) => !before.parts.has(part))).toEqual(
      [],
    )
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
    inn.show(still(game({ ann: room1 })), "ann")
    expect(shownIn(inn.scene)).toEqual(
      ["ann", "bed-1: made", ...ROOM_PARTS].sort(),
    )
  })

  it("are all freed at the end, once", () => {
    const inn = sceneOf(game({ ann: hall }, { guests: [guestAt(hall)] }))
    const { parts } = partsOf(inn.scene)
    const freed = [...parts].map((part) => vi.spyOn(part, "dispose"))
    inn.dispose()
    for (const spy of freed) expect(spy).toHaveBeenCalledOnce()
  })
})
