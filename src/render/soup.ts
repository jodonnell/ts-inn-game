import {
  BufferAttribute,
  Color,
  DynamicDrawUsage,
  MathUtils,
  type BufferGeometry,
  type Vector3Like,
} from "three"
import { hasOnMenu } from "@/src/sim/menu"
import { stageOf } from "@/src/sim/cooking"
import { randomFrom } from "@/src/shared/sim/random"
import type { Cooked } from "@/src/sim/state"
import { cooksAfter, puffsOver, secondsOn, wobbleAt, type Cooks } from "./cooks"
import { drawSome, type Several } from "./dishes"
import { secondsOf, type Frame } from "./frame"
import { createPuffs } from "./puffs"
import {
  ball,
  block,
  glazed,
  IRON,
  join,
  polished,
  spindle,
  type Spot,
} from "@/src/shared/render/shapes"
import type { Stage } from "./stage"

/*
 * A pot of soup. It bubbles and rises to its rim as it wants to be stirred, and lies flat again
 * once that is done, a little redder each time. If nobody comes it catches, and is black under
 * smoke. With each bowl that is taken from it there is less in there.
 */

const { smoothstep, lerp } = MathUtils

const POT = { radius: 0.3, high: 0.3, floor: 0.02 }
/** How high the soup is in the pot: for the last bowl, when full, and as it rises. */
const LEVEL = { low: 0.09, full: 0.215, rises: 0.045 }
/** For how long the ladle goes round, in seconds, and how often. */
const STIRS = { seconds: 1.4, times: 2 }

const COLORS = {
  raw: new Color(0xe9b36a),
  done: new Color(0xe2561c),
  black: new Color(0x17100d),
}
const COPPER = 0xc46a3a
const CHINA = 0x2f8f86

/** The pot around the middle of its underside, with an ear on both sides. */
export const potShape = (): BufferGeometry => {
  const { radius, high, floor } = POT
  return join([
    polished(
      spindle(
        { x: 0, z: 0 },
        [
          [0, 0],
          [0.92 * radius, 0],
          [radius, 0.04],
          [radius, high],
          [radius + 0.02, high],
          [radius + 0.02, high + 0.02],
          [radius - 0.02, high + 0.02],
          [radius - 0.025, floor],
          [0, floor],
        ],
        ...([COPPER, 28] as const),
      ),
    ),
    ...[-1, 1].map((side) =>
      block(
        { x: side * (radius + 0.05) - 0.05, z: -0.09, width: 0.1, depth: 0.18 },
        ...([0.2, 0.035, IRON, 0.015] as const),
      ),
    ),
  ])
}

const surface = (radius: number, color: number): BufferGeometry =>
  spindle(
    { x: 0, z: 0 },
    [
      [radius, 0],
      [0, 0.006],
    ],
    ...([color, 28] as const),
  )

/** What is left of it in the pot once it has burnt. */
export const burntSoup = (): BufferGeometry =>
  surface(POT.radius - 0.03, COLORS.black.getHex()).translate(0, 0.16, 0)

/** What there is besides on the counter: a ring under the pot, and a board with a carrot. */
export const soupPlace = (): BufferGeometry[] => [
  glazed(
    block(
      { x: -0.4, z: -0.34, width: 0.8, depth: 0.7 },
      ...([0, 0.06, 0xe9dcc0, 0.03] as const),
    ),
  ),
  spindle(
    { x: 0, z: 0 },
    [
      [0.27, 0.06],
      [0.27, 0.08],
      [0, 0.08],
    ],
    ...([0x3a3f44, 22] as const),
  ),
  ball({ x: 0.31, z: 0.36 }, 0.03, 0.035, 0xb5443a),
]
/** How high the pot stands on that. */
export const ON_RING = 0.08

/** A bowl of it, standing on its foot at this height. */
export const bowlOfSoup = (
  spot: Spot,
  up: number,
  how: Cooked,
): BufferGeometry[] => {
  const top = up + 0.088
  const at = (x: number, z: number) => ({ x: spot.x + x, z: spot.z + z })
  return [
    glazed(
      spindle(
        spot,
        [
          [0.075, up],
          [0.15, up + 0.07],
          [0.17, up + 0.1],
          [0.158, up + 0.1],
          [0.145, up + 0.085],
        ],
        ...([CHINA, 24] as const),
      ),
    ),
    spindle(
      spot,
      [
        [0.15, top],
        [0, top + 0.004],
      ],
      ...([
        (how === "burnt" ? COLORS.black : COLORS.done).getHex(),
        24,
      ] as const),
    ),
    ...(how === "burnt"
      ? []
      : [
          // A swirl of cream, and something green on it
          ball(at(0.0, 0.01), top, 0.055, 0xfff3dc, 0.2),
          ...[
            [0.035, -0.04],
            [-0.04, 0.03],
            [0.03, 0.05],
          ].map(([x, z]) => ball(at(x, z), top + 0.006, 0.02, 0x3f8a2e, 0.5)),
        ]),
  ]
}

const bubblesOn = (): Several => {
  const random = randomFrom(9)
  const most = 13
  const parts = Array.from({ length: most }, (_, i) => {
    const out = 0.84 * POT.radius * Math.sqrt(((i * 5) % most) / most + 0.02)
    const turn = i * 2.4 + 0.4 * random()
    const spot = { x: out * Math.cos(turn), z: out * Math.sin(turn) }
    return ball(spot, 0.004, 0.034 + 0.022 * random(), 0xffd9a0, 0.75)
  })
  return { most, shape: join(parts) }
}

/** A ladle that leans on the rim, and turns around the middle of the pot. */
const ladle = (): BufferGeometry =>
  join([
    polished(
      block(
        { x: -0.018, z: -0.018, width: 0.036, depth: 0.036 },
        ...([0, 0.5, 0xc9cdd0, 0.01] as const),
      ),
    ),
    ball({ x: 0, z: 0 }, 0.5, 0.032, 0x23211f),
  ])
    .rotateZ(-0.62)
    .translate(0.02, 0.1, -0.04)

/** Shows it on its counter, whose top is here. */
export const createSoupView = (
  { config, roomOf, materialOf, meshOf }: Stage,
  room: string,
  { x, y, z }: Vector3Like,
) => {
  const { group } = roomOf(room)
  const own = materialOf(room)
  const at = { x, y: y + ON_RING, z }
  const add = (shape: BufferGeometry, name: string) => meshOf(shape, name, own)
  const pot = add(potShape(), "pot of soup")
  const spoon = add(ladle(), "ladle in the soup")
  const soup = add(surface(POT.radius - 0.026, 0xffffff), "soup in the pot")
  const colors = soup.geometry.getAttribute("color") as BufferAttribute
  colors.setUsage(DynamicDrawUsage)
  const all = bubblesOn()
  const bubbles = add(all.shape, "bubbles on the soup")
  const puffs = createPuffs("over the pot", {
    ...{ count: 9, size: 0.5, rises: 1.1 },
    ...{ apart: 0.26, seconds: 1.9 },
  })
  for (const mesh of [pot, spoon, soup, bubbles, puffs.mesh]) {
    mesh.position.copy(at)
    mesh.visible = false
    group.add(mesh)
  }
  puffs.mesh.position.y += POT.high + 0.08

  const color = new Color()
  const { steps, portions = 1 } = config.recipes.soup
  const last = steps.length - 1

  const showSoup = (
    { done, burns }: Cooks,
    stage: number,
    bowls: number,
    now: number,
  ) => {
    color
      .lerpColors(COLORS.raw, COLORS.done, (stage + done) / steps.length)
      .lerp(COLORS.black, smoothstep(burns, 0.45, 1))
    for (let i = 0; i < colors.count; i += 1)
      colors.setXYZ(i, color.r, color.g, color.b)
    colors.needsUpdate = true
    // It boils up to the next stir, and only simmers once it is done.
    const boils = stage < last ? smoothstep(done, 0.45, 1) : 0
    const level = lerp(LEVEL.low, LEVEL.full, (bowls - 1) / (portions - 1))
    soup.position.y = at.y + level + LEVEL.rises * boils
    bubbles.position.y = soup.position.y
    bubbles.scale.y = 1 + 0.25 * Math.sin(9 * now)
    bubbles.visible = boils > 0 && burns < 0.95
    drawSome(all, Math.floor(all.most * boils + 0.02))
  }

  return {
    show(frame: Frame, isCalm: boolean) {
      const { kitchen, trays } = frame.current
      if (!kitchen) return
      pot.visible = hasOnMenu(kitchen, "soup") && !Object.hasOwn(trays, "pot")
      const seconds = secondsOn(frame, "soup", config)
      soup.visible = spoon.visible = seconds !== null
      pot.scale.set(1, 1, 1)
      if (seconds === null) {
        bubbles.visible = false
        return puffs.show(null)
      }
      const stage = stageOf(kitchen, "soup")
      const cooks = cooksAfter(seconds, "soup", stage, config)
      const bowls = portions - (kitchen.served?.soup ?? 0)
      const now = isCalm ? 0 : secondsOf(frame, config)
      showSoup(cooks, stage, bowls, now)
      const stirred = Math.min(1, seconds / STIRS.seconds)
      const turns = stage === 0 || isCalm ? 1 : smoothstep(stirred, 0, 1)
      spoon.rotation.y = 2 * Math.PI * STIRS.times * turns
      const wobble = isCalm ? 0 : 0.35 * wobbleAt(cooks)
      pot.scale.set(1 + wobble, 1 - wobble, 1 + wobble)
      puffs.show({ ...puffsOver(cooks, color), seconds: now })
    },
    dispose: puffs.dispose,
  }
}
