import {
  BufferAttribute,
  Color,
  DynamicDrawUsage,
  MathUtils,
  type BufferGeometry,
  type Vector3Like,
} from "three"
import { stageOf } from "@/src/sim/cooking"
import { randomFrom } from "@/src/shared/sim/random"
import { drawSome, type Several } from "./dishes"
import { secondsOf, type Frame } from "./frame"
import { cooksAfter, puffsOver, secondsOn, wobbleAt, type Cooks } from "./cooks"
import { createPuffs } from "./puffs"
import { ball, join, spindle } from "@/src/shared/render/shapes"
import type { Stage } from "./stage"

/*
 * A pancake in its skillet. Bubbles stand on its wet side, one after another, and all of them
 * under a puff of steam once it is to be turned. It is thrown over then, and is golden. That
 * side rises until it is done. On either it browns from the edge, and burns under smoke.
 */

const { smoothstep, lerp, clamp } = MathUtils

const CAKE = { radius: 0.25, thick: 0.034, sides: 36 }
/** For how long it is in the air as it is turned, and how high it gets, in tiles. */
const FLIP = { seconds: 0.5, height: 0.42 }

const COLORS = {
  wet: new Color(0xfbeec4),
  set: new Color(0xf3d591),
  golden: new Color(0xd68a2f),
  rim: new Color(0xf2cf88),
  brown: new Color(0x63340f),
  black: new Color(0x15100d),
}

const cakeShape = (): BufferGeometry => {
  const { radius, thick, sides } = CAKE
  const rings = [0.95, 0.9, 0.78, 0.62, 0.42, 0.2]
  return spindle(
    { x: 0, z: 0 },
    [
      [0.9 * radius, 0],
      [radius, 0.35 * thick],
      ...rings.map(
        (out) => [out * radius, thick * (1.12 - 0.35 * out ** 6)] as const,
      ),
      [0, 1.12 * thick],
    ],
    ...([0xffffff, sides] as const),
  )
}

/** Paints it as it is: from the middle, 0, to its edge, 1. */
const paintCake = (shape: BufferGeometry, isTurned: boolean, burns: number) => {
  const [places, colors] = [
    shape.getAttribute("position"),
    shape.getAttribute("color") as BufferAttribute,
  ]
  const color = new Color()
  const browned = 1.6 * smoothstep(burns, 0.15, 1)
  const charred = 1.6 * smoothstep(burns, 0.55, 1)
  for (let i = 0; i < places.count; i += 1) {
    const out = Math.hypot(places.getX(i), places.getZ(i)) / CAKE.radius
    if (isTurned)
      color.lerpColors(COLORS.golden, COLORS.rim, smoothstep(out, 0.84, 0.97))
    else color.lerpColors(COLORS.wet, COLORS.set, smoothstep(out, 0.7, 0.95))
    color
      .lerp(COLORS.brown, smoothstep(out, 1 - browned, 1.6 - browned))
      .lerp(COLORS.black, smoothstep(out, 1 - charred, 1.6 - charred))
    colors.setXYZ(i, color.r, color.g, color.b)
  }
  colors.needsUpdate = true
}

/** Little domes, each with a dark hole beside it, to be seen on the pale side. */
const bubblesOn = (): Several => {
  const random = randomFrom(5)
  const most = 16
  const parts = Array.from({ length: most }, (_, i) => {
    // Spread like seeds, for none to be on another
    const out = 0.8 * CAKE.radius * Math.sqrt((i + 0.5) / most)
    const turn = i * 2.4 + 0.3 * random()
    const spot = { x: out * Math.cos(turn), z: out * Math.sin(turn) }
    const size = 0.024 + 0.014 * random()
    const up = 1.02 * CAKE.thick
    return join([
      ball(spot, up, size, 0xc98d3e, 0.35),
      ball({ x: spot.x, z: spot.z + 0.004 }, up + 0.003, 0.62 * size, 0xfffbe8),
    ])
  })
  // The first to come are here and there.
  const mixed = parts
    .map((part, i) => ({ part, at: (i * 7) % most }))
    .toSorted((one, other) => one.at - other.at)
    .map(({ part }) => part)
  return { most, shape: join(mixed) }
}

/** A burnt one, as it lies in a skillet that is carried. */
export const burntPancake = (): BufferGeometry => {
  const shape = cakeShape()
  paintCake(shape, true, 1)
  return shape
}

/** Shows it on the floor of the skillet, which is here. */
export const createGriddleView = (
  { config, roomOf, materialOf, meshOf }: Stage,
  room: string,
  at: Vector3Like,
) => {
  const { group } = roomOf(room)
  const own = materialOf(room)
  const cake = meshOf(cakeShape(), "pancake in the skillet", own)
  const colors = cake.geometry.getAttribute("color") as BufferAttribute
  colors.setUsage(DynamicDrawUsage)
  const all = bubblesOn()
  const bubbles = meshOf(all.shape, "bubbles on the pancake", own)
  const puffs = createPuffs("over the skillet", {
    ...{ count: 9, size: 0.46, rises: 1.05 },
    ...{ apart: 0.24, seconds: 1.9 },
  })
  for (const mesh of [cake, bubbles, puffs.mesh]) {
    mesh.position.copy(at)
    mesh.visible = false
    group.add(mesh)
  }
  puffs.mesh.position.y += 0.12

  const color = new Color()

  const showSide = (
    seconds: number,
    isTurned: boolean,
    cooks: Cooks,
    isCalm: boolean,
  ) => {
    const { done, burns } = cooks
    paintCake(cake.geometry, isTurned, burns)
    const flips = isTurned && !isCalm ? clamp(seconds / FLIP.seconds, 0, 1) : 1
    const wobble = isCalm ? 0 : wobbleAt(cooks)
    const rises = isTurned ? lerp(1, 2.6, smoothstep(done, 0.1, 1)) : 1
    cake.scale.set(1 + wobble, rises * (1 - 2 * wobble), 1 - wobble)
    cake.position.y = at.y + FLIP.height * 4 * flips * (1 - flips)
    cake.rotation.x = -Math.PI * (1 - flips)
    bubbles.visible = !isTurned
    bubbles.scale.copy(cake.scale)
    drawSome(all, Math.floor(all.most * smoothstep(done, 0.3, 1.02) + 0.02))
  }

  return {
    show(frame: Frame, isCalm: boolean) {
      const { kitchen } = frame.current
      const seconds = secondsOn(frame, "pancakes", config)
      cake.visible = seconds !== null
      if (seconds === null || !kitchen) {
        bubbles.visible = false
        return puffs.show(null)
      }
      const stage = stageOf(kitchen, "pancakes")
      const cooks = cooksAfter(seconds, "pancakes", stage, config)
      showSide(seconds, stage > 0, cooks, isCalm)
      const now = isCalm ? 0 : secondsOf(frame, config)
      puffs.show({ ...puffsOver(cooks, color), seconds: now })
    },
    dispose: puffs.dispose,
  }
}
