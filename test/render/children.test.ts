import { afterAll, describe, expect, it } from "vitest"
import { Mesh, SkinnedMesh, Vector3, type Object3D } from "three"
import { JOINTS } from "@/src/render/figures"
import { MASTER_BEDROOM } from "@/src/sim/dialogue"
import { VISITOR } from "@/src/sim/visitor"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/render/space"
import { childrenLeftAt } from "@/src/sim/morningAfter"
import { childrenAt } from "@/src/sim/children"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import type { GameState, Guest } from "@/src/sim/state"
import { watchedAt } from "@/src/sim/lookingOut"
import { findRoom, roomAt } from "@/src/sim/world"
import { OVER, SERVED, startOf } from "../ending"
import { bookedInn } from "../bookedInn"
import { quietInn as inn } from "../quietInn"
import { BEHIND_DESK, gameWith } from "../ui/inn"

const scene = createInnScene(inn)
afterAll(() => scene.dispose())

const START = startOf("children")
const LAST = START + CONFIG.ending.steps.children - 1
const at = (step: number, place = BEHIND_DESK): GameState =>
  gameWith(
    { ann: { place } },
    { ...SERVED, step, guests: [], doors: { "hallway/lobby": true } },
  )
const show = (state: GameState) =>
  scene.show({ previous: state, current: state, alpha: 0 }, "ann")
const childrenSeen = () => {
  const seen: Object3D[] = []
  scene.scene.traverseVisible((object) => {
    if (/^child \d+$/.test(object.name)) seen.push(object)
  })
  return seen
}

describe("the children at the end of the first day, as they are drawn", () => {
  it("are followed into the hallway, whichever room the player is in", () => {
    const state = at(LAST)
    const middle = show(state)!
    expect(roomAt(inn, middle)).toBe("hallway")
    expect(middle).toEqual(watchedAt(inn, state, 0, false, CONFIG))
    const isSeen = (room: string) =>
      childrenSeen().some(
        ({ position: { x, z } }) =>
          findRoom(inn, {
            x: x * CONFIG.unitsPerTile,
            y: z * CONFIG.unitsPerTile,
          }) === room,
      )
    expect(isSeen("hallway")).toBe(true)
    // Until then one sees one's own room.
    expect(show(at(START + 10))).toEqual(BEHIND_DESK)
  })

  it("are seen where they run, and at no other time", () => {
    show(at(START - 1))
    expect(childrenSeen()).toEqual([])
    const state = at(LAST)
    show(state)
    const seen = childrenSeen()
    const there = childrenAt(inn, state, 0, CONFIG)
    expect(seen).toHaveLength(there.length)
    const { x, z } = toSpace(there[0].place)
    expect(seen[0].position.x).toBeCloseTo(x)
    expect(seen[0].position.z).toBeCloseTo(z)
    show(at(OVER))
    expect(childrenSeen()).toEqual([])
  })

  it("are smaller than a grown-up, and of several looks that share their shapes", () => {
    show(at(LAST))
    const children = childrenSeen() as SkinnedMesh[]
    const shapes = new Set(children.map(({ geometry }) => geometry))
    expect(shapes.size).toBeGreaterThan(4)
    expect(shapes.size).toBeLessThan(children.length / 2)
    const manager = scene.scene.getObjectByName("ann") as Mesh
    for (const child of children)
      expect(child.scale.y).toBeLessThan(0.8 * manager.scale.y)
  })

  it("are made before play, for the graphics card to have them", () => {
    const other = createInnScene(inn)
    const count = () => {
      let children = 0
      other.scene.traverse(({ name }) => {
        if (/^child \d+$/.test(name)) children += 1
      })
      return children
    }
    expect(count()).toBe(0)
    other.showEverything()
    expect(count()).toBe(CONFIG.children.count)
    other.dispose()
  })

  it("have a guest on a sofa pull up their legs", () => {
    const [seat] = inn.seats
    const [guest] = gameWith({}).guests
    const sits: Guest = {
      ...{ ...guest, plan: "sit", doing: "sitting" },
      ...{ seat: seat.id, place: seat.down, room: "room-3" },
    }
    /** How high their feet are after so many seconds, a picture at a time. */
    const feetAfter = (seconds: number) => {
      let feet = 0
      for (let i = -20; i <= seconds * CONFIG.stepsPerSecond; i += 1) {
        const state = at(START + i)
        show({ ...state, guests: [sits], doors: {} })
        const mesh = scene.scene.getObjectByName(sits.id) as SkinnedMesh
        mesh.updateWorldMatrix(true, true)
        const foot = mesh.skeleton.bones[JOINTS.indexOf("leftFoot")]
        feet = foot.getWorldPosition(new Vector3()).y
      }
      return feet
    }
    expect(feetAfter(1.5)).toBeGreaterThan(feetAfter(-0.1) + 0.05)
  })
})

describe("the children on the morning after, as they are drawn", () => {
  const morning = createInnScene(bookedInn)
  afterAll(() => morning.dispose())
  const { startMinute, stepsPerDay } = CONFIG
  const step = stepsPerDay + stepsIn(7 * 60 - startMinute, CONFIG)
  const state = at(step)
  const showAt = (seen: GameState, reducedMotion = false) => {
    const frame = { previous: seen, current: seen, alpha: 0 }
    morning.show(frame, "ann", reducedMotion)
    const meshes: Object3D[] = []
    morning.scene.traverseVisible((object) => {
      if (/^child \d+$/.test(object.name)) meshes.push(object)
    })
    return meshes
  }

  it("sleep in the room one is in, on the floor and on top of things", () => {
    const seen = showAt(state)
    const lobby = roomAt(bookedInn, BEHIND_DESK)
    const there = childrenLeftAt(bookedInn, state, 0, CONFIG).filter(
      ({ place }) => findRoom(bookedInn, place) === lobby,
    )
    expect(seen.length).toBeGreaterThanOrEqual(there.length)
    const lying = seen.filter(({ rotation }) => Math.abs(rotation.x) > 1)
    expect(lying.length).toBeGreaterThan(4)
    const heights = seen.map(({ position }) => position.y)
    expect(Math.max(...heights)).toBeGreaterThan(0.6)
    expect(Math.min(...heights)).toBeLessThan(0.2)
  })

  it("lie all round who brought them, who is in bed under the quilt", () => {
    const { interiorEntrance: place, hallwayEntrance } =
      bookedInn.guestRooms[MASTER_BEDROOM]
    const seen = showAt({ ...state, players: [{ id: "ann", place }] })
    expect(seen.length).toBeGreaterThan(12)
    const visitor = () => {
      let found: Object3D | undefined
      morning.scene.traverseVisible((object) => {
        if (object.name === VISITOR) found = object
      })
      return found
    }
    // On their back
    expect(Math.abs(visitor()!.rotation.x)).toBeGreaterThan(1)
    const quilts: string[] = []
    morning.scene.traverseVisible(({ name }) => {
      if (name.endsWith(": slept in")) quilts.push(name)
    })
    expect(quilts).toHaveLength(1)
    showAt({ ...state, players: [{ id: "ann", place: hallwayEntrance }] })
    expect(visitor()).toBeUndefined()
  })

  it("are gone again once they have left", () => {
    expect(showAt({ ...state, visit: null })).toEqual([])
  })
})
