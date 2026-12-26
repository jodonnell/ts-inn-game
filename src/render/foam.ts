import { SphereGeometry, type BufferGeometry, type Mesh } from "three"
import { foamSpotsOf, patchesOf } from "@/src/sim/foam"
import { randomFrom } from "@/src/shared/sim/random"
import { middleOf } from "@/src/sim/world"
import { smooth } from "@/src/shared/render/easing"
import { secondsOf, type Frame } from "./frame"
import { facingCamera, glazed, join, paint } from "@/src/shared/render/shapes"
import { toSpace } from "@/src/shared/render/space"
import type { Stage } from "./stage"

/*
 * The foam out of the washer: a heap of bubbles on each spot where the rules say there is
 * some, high enough to hide what lies on the floor and people's feet.
 */

/** How far from its middle a patch goes, in tiles. */
const HALF = 1
/** So many bubbles along each side of it, and how wide they are. */
const ALONG = 4
const RADIUS = { from: 0.24, to: 0.42 }
/** How flat they are. */
const SQUASH = 0.85
const COLORS = [0xffffff, 0xf1f8ff, 0xe4f1fb, 0xfaf3fb]
/** So many patches look different, so that nobody sees them repeat. */
const KINDS = 4

/** How long a new one takes to swell up, in seconds. */
const SWELLS = 0.9
/** How low it is once it is nearly mopped up, of 1. */
const MOPPED = 0.25
/** How much it heaves, and how fast. */
const HEAVES = { by: 0.05, perSecond: 1.7 }

/** A patch around the middle of everything. */
const patchOf = (seed: number): BufferGeometry => {
  const random = randomFrom(seed)
  const step = (2 * HALF) / ALONG
  const bubbles = Array.from({ length: ALONG ** 2 }, (_, i) => {
    const radius = RADIUS.from + (RADIUS.to - RADIUS.from) * random()
    const spot = (at: number) => {
      const middle = -HALF + (at + 0.5 + 0.5 * (random() - 0.5)) * step
      const most = HALF + 0.06 - radius
      return Math.min(most, Math.max(-most, middle))
    }
    const [x, z] = [spot(i % ALONG), spot(Math.floor(i / ALONG))]
    const bubble = new SphereGeometry(radius, 12, 8)
      .scale(1, SQUASH, 1)
      .translate(x, radius * SQUASH * 0.45, z)
    return paint(bubble, COLORS[Math.floor(random() * COLORS.length)])
  })
  return facingCamera(glazed(join(bubbles)))
}

/** All the foam in the inn, as far as it is in view. */
export const createFoamView = (stage: Stage) => {
  const { config, inn, meshOf } = stage
  const spots = foamSpotsOf(stage.world)
  const shapes =
    spots.length === 0
      ? []
      : Array.from({ length: KINDS }, (_, i) => patchOf(i + 1))
  /** One for each spot, made as it is first needed. */
  const meshes = new Map<string, Mesh>()
  /** Since when each has been there, for as long as somebody has watched it come. */
  const since = new Map<string, number>()
  let wasThere: ReadonlySet<string> | null = null

  const meshAt = (id: string) => {
    const known = meshes.get(id)
    if (known) return known
    const index = spots.findIndex((spot) => spot.id === id)
    const spot = spots[index]
    const mesh = meshOf(shapes[index % KINDS], "foam")
    mesh.castShadow = false
    const { x, z } = toSpace(middleOf(spot), 0, config)
    mesh.position.set(x, 0, z)
    mesh.scale.x = spot.width / config.unitsPerTile / (2 * HALF)
    mesh.scale.z = spot.height / config.unitsPerTile / (2 * HALF)
    meshes.set(id, mesh)
    inn.add(mesh)
    return mesh
  }

  const show = (frame: Frame, maps: readonly string[], isCalm: boolean) => {
    const { current } = frame
    const seconds = secondsOf(frame, config)
    const there = patchesOf(stage.world, current)
    const ids = new Set(there.map(({ id }) => id))
    for (const id of ids)
      if (wasThere && !wasThere.has(id)) since.set(id, seconds)
    for (const id of since.keys()) if (!ids.has(id)) since.delete(id)
    wasThere = ids
    for (const mesh of meshes.values()) mesh.visible = false
    for (const { id, room } of there) {
      if (!maps.includes(room)) continue
      const mesh = meshAt(id)
      const age = seconds - (since.get(id) ?? -Infinity)
      const grown = isCalm ? 1 : smooth(age / SWELLS)
      const done = (current.foam?.spots[id] ?? 0) / config.foam.mopSteps
      const heaves = isCalm
        ? 0
        : HEAVES.by *
          Math.sin(
            seconds * HEAVES.perSecond + mesh.position.x + mesh.position.z,
          )
      mesh.visible = true
      mesh.scale.y =
        Math.max(0.02, grown) * (1 - (1 - MOPPED) * done) * (1 + heaves)
    }
  }
  return { shapes, show }
}
