import { Box3, Color, InstancedMesh, Matrix4 } from "three"
import { describe, expect, it } from "vitest"
import {
  createMarks,
  createFlying,
} from "@/src/outside/combat/render/yard/flying"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { RAID_YARD } from "@/src/outside/combat/sim/raid/step"
import type { Rect } from "@/src/shared/sim/places"
import type { Foe, Yard } from "@/src/outside/combat/sim/yard/state"
import { EMPTY, quietYard, runner, TILE } from "../../sim/yard/play"

/** Where all of each kind is that flies or lies there, by its name, in tiles. */
const shown = (yard: Yard, now: number, ground = EMPTY) => {
  const flying = createFlying(
    () => ground,
    () => {},
  )
  flying.showSpits(yard, now, 0.05, (_, foe) => foe)
  flying.showLanes(yard, now, (_, foe) => foe)
  const all: Record<string, Box3> = {}
  const matrix = new Matrix4()
  flying.group.traverse((mesh) => {
    if (!(mesh instanceof InstancedMesh) || mesh.count === 0) return
    mesh.geometry.computeBoundingBox()
    const box = new Box3()
    for (let i = 0; i < mesh.count; i += 1) {
      mesh.getMatrixAt(i, matrix)
      box.union(mesh.geometry.boundingBox!.clone().applyMatrix4(matrix))
    }
    all[mesh.name] = box
  })
  return all
}
const wide = ({ min, max }: Box3) => max.z - min.z
const long = ({ min, max }: Box3) => max.x - min.x

const AT = { x: 5 * TILE, y: 5 * TILE }
const spit = { ...AT, way: 0, since: 0, by: "foe" }
const warning = (kind: Foe["kind"], since = 0): Yard => ({
  ...quietYard(),
  foes: { foe: { ...runner(AT.x, AT.y), kind, does: "warns", since, way: 0 } },
})

describe("what flies at one", () => {
  it("is a bullet or acid, and nobody takes one for the other", () => {
    const yard = { ...quietYard(), spits: { one: spit } as Yard["spits"] }
    expect(Object.keys(shown(yard, 2))).toContain("acid")
    const shot = { ...yard, spits: { one: { ...spit, is: "bullet" as const } } }
    const all = shown(shot, 2)
    expect(Object.keys(all)).not.toContain("acid")
    const { min, max } = all.bullet
    const at = AT.x / TILE + (2 * RAID.hunters.bullet.speed) / TILE
    expect(min.x).toBeLessThan(at)
    expect(max.x).toBeGreaterThan(at - 0.1)
  })
})

describe("the sign that somebody is about to", () => {
  const { warns } = RAID.hunters.glazed

  it("is where they will lunge, or a thin line of where they shoot", () => {
    const [clay, glazed] = (["clay", "glazed"] as const).map(
      (kind) => shown(warning(kind), RAID.hunters[kind].warns).lane,
    )
    expect(wide(glazed)).toBeLessThan(wide(clay) / 3)
    expect(long(glazed)).toBeGreaterThan(long(clay))
    expect(shown(warning("glazed"), warns).acid).toBeUndefined()
  })

  it("jumps up only once they don't turn any more, by the numbers that they go by", () => {
    const { clay } = RAID_YARD.foes
    const slow = { ...clay, warns: 3 * clay.warns } as unknown as typeof clay
    const slowly = { ...RAID_YARD, foes: { ...RAID_YARD.foes, clay: slow } }
    const bright = (now: number, numbers?: typeof slowly) => {
      const flying = createFlying(
        () => EMPTY,
        () => {},
      )
      flying.showLanes(warning("clay"), now, (_, foe) => foe, numbers)
      const color = new Color()
      flying.group.traverse((mesh) => {
        if (mesh instanceof InstancedMesh && mesh.name === "lane")
          mesh.getColorAt(0, color)
      })
      return color.r
    }
    const soon = bright(clay.warns)
    expect(bright(clay.warns, slowly)).toBeLessThan(soon / 1.5)
    expect(bright(slow.warns, slowly)).toBeCloseTo(soon)
  })

  it("ends at a wall, as the bullet will", () => {
    const wall: Rect = {
      ...{ x: 8 * TILE, y: 3 * TILE },
      ...{ width: TILE / 2, height: 4 * TILE },
    }
    const ground = { ...EMPTY, things: [wall as never] }
    const { max } = shown(warning("glazed"), warns, ground).lane
    expect(max.x).toBeGreaterThan(7.5)
    expect(max.x).toBeLessThan(8.3)
  })
})

it("marks where each player stands, and nothing where they aim", () => {
  const players = ["ann", "bob"]
  const marks = createMarks(players, "ann")
  expect(marks.group.children).toHaveLength(players.length)
  marks.dispose()
})
