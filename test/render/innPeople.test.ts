import { beforeEach, describe, expect, it } from "vitest"
import {
  Box3,
  Color,
  Mesh,
  type ShaderMaterial,
  SkinnedMesh,
  Vector3,
  type Scene,
  Line3,
} from "three"
import { JOINTS, LID } from "@/src/shared/render/figures"
import { BODY } from "@/src/shared/render/stance"
import { createInnScene, type InnScene } from "@/src/render/innScene"
import type { Frame } from "@/src/render/frame"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import { quietInn as innWorld } from "../quietInn"
import { createGame } from "@/src/sim/state"
import { sceneTexts } from "@/src/sim/scene"
import { isStuck } from "@/src/sim/walking"
import {
  createSight,
  seenAt,
  shownIn,
  standingPartsOf,
} from "../shared/render/looking"
import {
  at,
  cornerOf,
  game,
  guestAt,
  mudAt,
  hall,
  room3,
  ownRoom,
  later,
  builtInn,
  sceneOf,
  find,
  spotOf,
  LENGTH,
  GET_UP,
} from "./shownInn"
import { still } from "./still"
import { TURN_SECONDS } from "@/src/render/feelings"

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
    const places = { ann: moved(-CONFIG.unitsPerTile, 0), bob: moved(0, 4800) }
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
    const state = game({ ann: moved(-CONFIG.unitsPerTile, 0) }, { guests })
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
