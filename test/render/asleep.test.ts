import { afterAll, describe, expect, it } from "vitest"
import {
  Box3,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PointLight,
  Raycaster,
  ShaderLib,
  type Material,
  type Object3D,
  type ShaderMaterial,
  type SkinnedMesh,
  Vector3,
  type Vector4,
} from "three"
import { JOINTS } from "@/src/render/figures"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/render/space"
import { lampSpots } from "@/src/render/wallThings"
import { innPlan } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { buildWorld, type Place } from "@/src/sim/world"
import { shownIn } from "./looking"

const [ONE, TWO, EMPTY] = ["room-1", "room-3", "room-5"]
const SLEEPERS: Readonly<Record<string, number>> = { [ONE]: 1, [TWO]: 2 }
const world = buildWorld({
  ...innPlan,
  guestRooms: Object.fromEntries(
    Object.entries(innPlan.guestRooms).map(([name, room]) => [
      name,
      { ...room, sleepers: SLEEPERS[name] ?? 0 },
    ]),
  ),
})
const game = createGame(world, { seed: 1, players: ["ann"] })
const sleepersIn = (room: string) =>
  game.guests.filter((guest) => guest.plan === "sleep" && guest.room === room)

const inn = createInnScene(world)
afterAll(() => inn.dispose())
/** Ann somewhere, with every door open, and what she sees. */
const showFrom = (place: Place, change: Partial<GameState> = {}) => {
  const doors = Object.fromEntries(
    Object.keys(game.doors).map((id) => [id, true]),
  )
  const state = { ...game, doors, players: [{ id: "ann", place }], ...change }
  inn.show({ previous: state, current: state, alpha: 0 }, "ann")
  inn.scene.updateMatrixWorld(true)
  return inn.scene
}
const inside = (room: string) => world.guestRooms[room].guestDestination
const { hallwayEntrance: IN_HALLWAY } = world.guestRooms[TWO]
const find = (scene: Object3D, name: string) => scene.getObjectByName(name)!
const middleOf = (map: string) => {
  const [{ x, y, width, height }] = world.rooms[map].floors
  return toSpace({ x: x + width / 2, y: y + height / 2 })
}

/** Every corner of someone, with the joint it goes along with. */
const cornersOf = (figure: SkinnedMesh) => {
  const joints = figure.geometry.getAttribute("skinIndex")
  return Array.from({ length: joints.count }, (_, corner) => ({
    joint: JOINTS[joints.getX(corner)],
    at: figure
      .getVertexPosition(corner, new Vector3())
      .applyMatrix4(figure.matrixWorld),
  }))
}

describe.each([ONE, TWO])("people asleep in %s", (room) => {
  const sleepers = sleepersIn(room)
  const bed = world.rooms[room].fixtures.find(({ type }) => type === "bed")!

  it("lie in its bed with their eyes closed", () => {
    const scene = showFrom(inside(room))
    const low = toSpace(bed)
    const high = toSpace({ x: bed.x + bed.width, y: bed.y + bed.height })
    expect(sleepers).toHaveLength(SLEEPERS[room])
    for (const { id } of sleepers) {
      expect(shownIn(scene)).toContain(id)
      const { bones } = (find(scene, id) as SkinnedMesh).skeleton
      const [hips, head, eyes] = (["body", "head", "eyes"] as const).map(
        (joint) => bones[JOINTS.indexOf(joint)],
      )
      const spots = [hips, head].map((bone) =>
        bone.getWorldPosition(new Vector3()),
      )
      expect(Math.abs(spots[1].y - spots[0].y)).toBeLessThan(0.15)
      expect(spots[1].z).toBeLessThan(spots[0].z)
      for (const { x, z } of spots) {
        expect(x).toBeGreaterThan(low.x)
        expect(x).toBeLessThan(high.x)
        expect(z).toBeGreaterThan(low.z)
        expect(z).toBeLessThan(high.z)
      }
      expect(eyes.scale.y).toBeLessThan(0.1)
    }
  })

  it("are under its quilt up to the chin, with nothing through it", () => {
    const scene = showFrom(inside(room))
    const quilt = find(scene, `${bed.id}: slept in`) as Mesh
    const cloth = new Mesh(
      quilt.geometry,
      new MeshBasicMaterial({ side: DoubleSide }),
    )
    const { z } = toSpace(bed)
    for (const { id } of sleepers) {
      const corners = cornersOf(find(scene, id) as SkinnedMesh)
      const topAt = ({ x, z }: Vector3) =>
        new Raycaster(
          new Vector3(x, 3, z),
          new Vector3(0, -1, 0),
        ).intersectObject(cloth)[0]?.point.y ?? -1
      const under = corners.filter(
        ({ joint, at }) => /body|Thigh|Shin|Foot/.test(joint) && at.z > z + 0.8,
      )
      expect(under.length).toBeGreaterThan(100)
      const through = under.filter(({ at }) => topAt(at) < at.y - 0.004)
      expect(through.map(({ joint, at }) => [joint, ...at.toArray()])).toEqual(
        [],
      )
      const face = corners.filter(({ joint }) => joint === "eyes")
      expect(face.length).toBeGreaterThan(0)
      expect(face.filter(({ at }) => topAt(at) > at.y + 0.05)).toEqual([])
    }
  })

  it("have a sign on their door, and no key in sight", () => {
    expect(shownIn(showFrom(IN_HALLWAY))).toContain("do not disturb")
    const names = shownIn(showFrom(inside(room)))
    expect(names).not.toContain(`key of ${room}`)
  })

  it("have the bed look as ever once nobody sleeps in it", () => {
    const awake = game.guests.filter(({ plan }) => plan !== "sleep")
    const names = shownIn(showFrom(inside(room), { guests: awake }))
    expect(names).not.toContain(`${bed.id}: slept in`)
    expect(
      names.some((name) =>
        [`${bed.id}: made`, `${bed.id}: unmade`].includes(name),
      ),
    ).toBe(true)
    const asleep = shownIn(showFrom(inside(room)))
    expect(asleep).not.toContain(`${bed.id}: made`)
    expect(asleep).not.toContain(`${bed.id}: unmade`)
  })
})

it("has two who share a bed look different", () => {
  const scene = showFrom(inside(TWO))
  const [one, other] = sleepersIn(TWO).map(
    ({ id }) => (find(scene, id) as SkinnedMesh).geometry,
  )
  expect(one).not.toBe(other)
})

describe("a room that people are asleep in", () => {
  /** Whether what is at a spot is drawn dark. */
  const isDark = ({ x, z }: { x: number; z: number }) => {
    const { material } = find(inn.scene, "ann") as SkinnedMesh
    const { vertexShader, fragmentShader } = ShaderLib.lambert
    const shader = {
      uniforms: {} as Record<string, { value: readonly Vector4[] }>,
      ...{ vertexShader, fragmentShader },
    }
    ;(material as Material).onBeforeCompile(shader as never, undefined as never)
    expect(shader.fragmentShader).toContain("isInDarkRoom()")
    return shader.uniforms.uDarkRooms.value.some(
      (room) => x >= room.x && x <= room.z && z >= room.y && z <= room.w,
    )
  }
  /** The bulbs that shine, and the light in the air, by where they are. */
  const shiningIn = (map: string) => {
    const middle = middleOf(map)
    const found: string[] = []
    inn.scene.traverseVisible((object) => {
      if (!(object instanceof Mesh)) return
      if (!["shades", "halos", "beams"].includes(object.name)) return
      const box = new Box3().setFromObject(object)
      if (middle.x < box.min.x || middle.x > box.max.x) return
      if (Math.abs(box.min.z - middle.z) > 4.5) return
      const { uLight } = (object.material as ShaderMaterial).uniforms
      const { r } = uLight.value as { r: number }
      if (r > 0) found.push(object.name)
    })
    return found
  }

  it("is dark, with its bathroom, and the hallway isn't", () => {
    for (const place of [IN_HALLWAY, inside(TWO)]) {
      showFrom(place)
      expect(isDark(middleOf(TWO))).toBe(true)
      expect(isDark(middleOf("hallway"))).toBe(false)
      expect(isDark(toSpace(IN_HALLWAY))).toBe(false)
      expect(isDark(middleOf(EMPTY))).toBe(false)
    }
    // From the room, its bathroom is in view too.
    expect(isDark(middleOf(world.guestRooms[TWO].bathroom!))).toBe(true)
  })

  it("has its lamps off", () => {
    showFrom(inside(EMPTY))
    expect(shiningIn(EMPTY)).toContain("shades")
    expect(shiningIn(EMPTY)).toContain("halos")
    showFrom(inside(TWO))
    expect(shiningIn(TWO)).toEqual([])
  })

  it("is lit by none of its lamps, unlike the hallway", () => {
    /** How strong the lamps are that light a room. */
    const lampsOf = (map: string) => {
      const spots = lampSpots(world.rooms[map])
      const found: number[] = []
      inn.scene.traverse((object) => {
        if (!(object instanceof PointLight)) return
        const { x, z } = object.position
        const isHere = spots.some(
          (spot) => Math.hypot(spot.x - x, spot.z - z) < 0.5,
        )
        if (isHere) found.push(object.intensity)
      })
      return found
    }
    for (const place of [inside(TWO), IN_HALLWAY]) {
      showFrom(place)
      // Lamps that no room in view needs are left where they were, and off.
      const lit = (map: string) => lampsOf(map).filter((strength) => strength)
      expect(lampsOf(TWO).length).toBeGreaterThan(0)
      expect(lit(TWO)).toEqual([])
      expect(lit("hallway")).toHaveLength(world.rooms.hallway.lamps.length)
    }
  })

  it("is light again once nobody sleeps there", () => {
    showFrom(inside(TWO), { guests: [] })
    expect(isDark(middleOf(TWO))).toBe(false)
    expect(shiningIn(TWO)).toContain("shades")
  })
})
