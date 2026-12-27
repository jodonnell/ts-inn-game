import {
  AdditiveBlending,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  type Material,
} from "three"
import { TURN } from "@/src/outside/combat/sim/yard/geometry"
import type { Foe } from "@/src/outside/combat/sim/yard/state"
import type { Night } from "@/src/outside/town/sim/state"
import type { Looks } from "@/src/outside/combat/render/yard/looks"
import { readyMesh, SHADED } from "@/src/shared/render/readyMesh"
import {
  block,
  BRASS,
  join,
  polished,
  spindle,
} from "@/src/shared/render/shapes"

/*
 * What was left out there the last time: a suitcase for each of two who can have lost one, in
 * a light that is seen from afar, and their hat, which somebody has on now.
 */

const UNITS = 3200
/** One for each player. */
const MOST = 2

/** Where the hat of who fell is, on one who looks that way and is drawn there. */
export const hatOn = (
  { kind, way }: Pick<Foe, "kind" | "way">,
  { x, z }: Readonly<{ x: number; z: number }>,
) => {
  if (kind !== "clay") return { x, z, y: kind === "glazed" ? 1.27 : 1.4 }
  // Its head is as low as its back, and far ahead of that.
  const angle = (way / TURN) * 2 * Math.PI
  const ahead = 0.68
  return {
    ...{ x: x + Math.cos(angle) * ahead, z: z + Math.sin(angle) * ahead },
    y: 0.55,
  }
}

/** A page's cap, red and round, with a band of gold. */
const hatShape = () =>
  join([
    spindle(
      { x: 0, z: 0 },
      [
        [0.21, 0],
        [0.225, 0.04],
        [0.215, 0.17],
        [0, 0.18],
      ],
      ...([0xb2322c, 18] as const),
    ),
    polished(
      spindle(
        { x: 0, z: 0 },
        [
          [0.222, 0.015],
          [0.232, 0.03],
          [0.228, 0.06],
        ],
        ...([BRASS, 18] as const),
      ),
    ),
    block(
      { x: -0.03, z: -0.03, width: 0.06, depth: 0.06 },
      ...([0.17, 0.05, BRASS] as const),
    ),
  ])

export const createLeftThings = (
  material: Material,
  { luggage }: Pick<Looks, "luggage">,
) => {
  const group = new Group()
  const bag = luggage(
    ...(["suitcase", { x: -0.4, z: -0.18, width: 0.8, depth: 0.36 }] as const),
  )
  const hat = hatShape()
  const beam = new CylinderGeometry(0.16, 0.42, 5, 20, 1, true).translate(
    ...([0, 2.5, 0] as const),
  )
  const ring = new RingGeometry(0.62, 0.8, 36).rotateX(-Math.PI / 2)
  const glow = new MeshBasicMaterial({
    ...{ transparent: true, depthWrite: false, blending: AdditiveBlending },
  })
  glow.color.setRGB(0.42, 0.3, 0.1)
  const bags = Array.from({ length: MOST }, () => {
    const all = new Group()
    all.add(readyMesh(bag, material, "bag", SHADED))
    const light = new Mesh(beam, glow)
    const mark = new Mesh(ring, glow)
    mark.position.y = 0.05
    all.add(light, mark)
    all.visible = false
    group.add(all)
    return { all, mark }
  })
  const hats = Array.from({ length: MOST }, () => {
    const mesh = readyMesh(hat, material, "hat", SHADED)
    mesh.visible = false
    group.add(mesh)
    return mesh
  })
  return {
    group,
    show(
      night: Pick<Night, "bags" | "hats"> | undefined,
      placeOf: (
        id: string,
      ) => Readonly<{ x: number; y: number; z: number }> | undefined,
      now: number,
    ) {
      bags.forEach(({ all, mark }, i) => {
        const here = night?.bags[i]
        all.visible = here !== undefined
        if (!here) return
        all.position.set(here.x / UNITS, 0, here.y / UNITS)
        mark.scale.setScalar(1 + 0.12 * Math.sin(now * 0.16))
      })
      const worn = Object.keys(night?.hats ?? {}).filter(placeOf)
      hats.forEach((mesh, i) => {
        const at = worn[i] && placeOf(worn[i])
        mesh.visible = Boolean(at)
        if (at) mesh.position.set(at.x, at.y, at.z)
      })
    },
    showEverything() {
      for (const { all } of bags) all.visible = true
      for (const mesh of hats) mesh.visible = true
    },
    dispose() {
      for (const each of [bag, hat, beam, ring, glow]) each.dispose()
    },
  }
}
