import {
  AdditiveBlending,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  type BufferGeometry,
  type Material,
} from "three"
import type { Lie, Raid } from "@/src/sim/raid/state"
import { readyMesh, SHADED } from "../readyMesh"
import { armShape, bandageBox, deskBell, roundsBox } from "./armShapes"

/* What lies about to be taken, turning slowly over a ring of light, for as long as it is seen. */

const UNITS = 3200

type Look =
  "shotgun" | "nailer" | "mop" | "bandages" | "shells" | "nails" | "bell"

/** What it looks like: a weapon goes before the rounds that lie there with it. */
export const lookOfLie = ({ kit }: Lie): Look => {
  if (!kit) return "bell"
  const [arm] = kit.arms
  if (arm) return arm.kind
  if (kit.bandages > 0) return "bandages"
  return kit.shells > 0 ? "shells" : "nails"
}

/** How far each is drawn from its middle, as weapons begin at the hand. */
const AHEAD: Partial<Record<Look, number>> = { shotgun: -0.16, mop: -0.42 }

export const createLies = (material: Material) => {
  const group = new Group()
  const shapes: Readonly<Record<Look, BufferGeometry>> = {
    ...{ shotgun: armShape("shotgun"), nailer: armShape("nailer") },
    ...{ mop: armShape("mop"), bandages: bandageBox(), bell: deskBell() },
    shells: roundsBox(0xb0392e, 0xd9a441),
    nails: roundsBox(0x6d7480, 0xc8ced8),
  }
  const ring = new RingGeometry(0.4, 0.52, 32).rotateX(-Math.PI / 2)
  const glow = new MeshBasicMaterial({
    ...{ transparent: true, depthWrite: false, blending: AdditiveBlending },
  })
  glow.color.setRGB(0.5, 0.36, 0.12)
  const ones = (Object.keys(shapes) as Look[]).map((look) => {
    const all = new Group()
    const turning = new Group()
    const mesh = readyMesh(shapes[look], material, `lies ${look}`, SHADED)
    mesh.position.z = AHEAD[look] ?? 0
    turning.add(mesh)
    const mark = new Mesh(ring, glow)
    mark.position.y = 0.04
    all.add(turning, mark)
    all.visible = false
    group.add(all)
    return { look, all, turning, mark, used: false }
  })

  return {
    group,
    /** Shows those of which something is to be seen: how much, from 0 to 1. */
    show(
      lies: Raid["lies"],
      now: number,
      shown: (id: string, lie: Lie) => number,
    ) {
      for (const one of ones) one.used = false
      for (const id in lies) {
        const lie = lies[id]
        const share = shown(id, lie)
        const look = lookOfLie(lie)
        const one = ones.find((each) => each.look === look && !each.used)
        if (share === 0 || !one) continue
        one.used = true
        one.all.position.set(lie.x / UNITS, 0, lie.y / UNITS)
        one.all.scale.setScalar(share)
        one.turning.position.y = 0.3 + 0.06 * Math.sin(now * 0.12)
        one.turning.rotation.y = now * 0.05
        one.mark.scale.setScalar(1 + 0.08 * Math.sin(now * 0.2))
      }
      for (const { all, used } of ones) all.visible = used
    },
    showEverything() {
      for (const { all } of ones) all.visible = true
    },
    dispose() {
      for (const each of [...Object.values(shapes), ring, glow]) each.dispose()
    },
  }
}
export type Lies = ReturnType<typeof createLies>
