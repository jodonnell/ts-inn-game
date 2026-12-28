import type { CleanerId } from "@/src/sim/config"
import type { BufferGeometry } from "three"
import {
  ARM,
  badge,
  bodice,
  cuff,
  hand,
  limbs,
  lump,
  neckline,
  piece,
  shade,
  shoes,
  sleeve,
  SUIT,
  trouserLegs,
  withBody,
  withCoat,
  withHead,
} from "@/src/shared/render/bodies"
import {
  bowTie,
  buttons,
  GLOVE,
  GOLD,
  LEGS,
  MANAGER_SUIT,
  pyjamas,
  scratchyBrow,
  SHOE,
  softBrow,
} from "@/src/shared/render/clothes"
import { lerp } from "@/src/shared/render/easing"
import { brows, makeHead, wisps, type Head } from "@/src/shared/render/heads"
import { LODGERS, type Lodger } from "./lodgers"
import { AUGUSTE, LYLE, MORTIMER, RAMONA, SALLY } from "./staff"
import { ball, join, polished, spindle } from "@/src/shared/render/shapes"
import { SIDES, signOf } from "@/src/shared/render/stance"

/*
 * What people look like: great lumpy heads of clay, each its own colour, on thin
 * little bodies whose clothes tell who is who from afar. They stand with their
 * feet at the middle of the floor, facing south, with their arms straight down.
 */

/** A little round hat that sits aslant on a head. */
const pageHat = ({ on }: Head) => {
  const [x, y, z] = on([-0.22, 1, 0.12])
  const felt = 0xbd423b
  return [
    spindle(
      { x: 0, z: 0 },
      [
        [0, 0],
        [0.112, 0],
        [0.114, 0.014],
        [0.104, 0.08],
        [0.098, 0.115],
        [0.084, 0.126],
        [0, 0.128],
      ],
      ...([felt, 20] as const),
    ),
    polished(
      spindle(
        { x: 0, z: 0 },
        [
          [0.113, 0.024],
          [0.117, 0.028],
          [0.115, 0.05],
          [0.109, 0.054],
        ],
        ...([GOLD, 20] as const),
      ),
    ),
    polished(ball({ x: 0, z: 0 }, 0.13, 0.016, GOLD)),
  ].map((shape) =>
    shape
      .rotateX(0.12)
      .rotateZ(0.2)
      .translate(x, y - 0.035, z),
  )
}

/** The manager: a bellhop who worries, in a red jacket under a little hat. */
const firstManager = () => {
  const { cloth, lapel } = MANAGER_SUIT
  const head = makeHead({
    ...{ skin: 0x7ba6d6, size: [0.375, 0.33, 0.33], pear: 0.03 },
    lumps: [
      [1, -0.4, 0.3, 0.05, 0.06],
      [-1, -0.3, 0.2, 0.05, 0.08],
      [0.8, 0.7, 0, 0.035, 0.05],
      [-0.8, 0.6, -0.3, 0.03, 0.06],
      [0.4, -0.3, -1, 0.05, 0.08],
    ],
    ...{ eye: 0.172, pupil: 0.185 },
    mouth: { wide: 0.15, open: 0.142, hang: 0.045 },
    teeth: [
      [-0.034, 0.062, 0.076, 0.04],
      [0.032, 0.06, 0.08, -0.05],
    ],
  })
  return join([
    ...withBody([
      bodice(SUIT, cloth),
      // The edge it is done up along
      piece(
        SUIT,
        [1, 5],
        (u, v) => [lerp(-0.12, 0.3, u), lerp(0.335, 0.74, v)],
        ...([0.005, lapel] as const),
      ),
      ...buttons(SUIT, [0.68, 0.59, 0.5, 0.41], 0.09),
      // On its shoulders
      ...SIDES.map((side) =>
        polished(
          lump([signOf(side) * 0.086, 0.744, 0], [0.042, 0.03, 0.044], GOLD, {
            ...{ sides: 10, rings: 7 },
          }),
        ),
      ),
      // Two buttons over the vent at the back
      ...[-0.3, 0.3].flatMap((by) => buttons(SUIT, [0.45], Math.PI + by)),
      piece(
        SUIT,
        [1, 2],
        (u, v) => [Math.PI + (u - 0.5) * 0.16, lerp(0.335, 0.44, v)],
        ...([0.004, shade(cloth, 0.6)] as const),
      ),
    ]),
    ...limbs(ARM, (x, sign) => [
      sleeve(x, 0.036, cloth),
      polished(cuff(x, 0.041, GOLD, 0.018)),
      ...hand(x, sign, GLOVE),
    ]),
    ...trouserLegs(LEGS),
    ...shoes(SHOE, 0.8),
    ...withHead([
      ...head.shapes,
      ...brows(head, softBrow(0.206, 0.03), 0.0125),
      ...wisps(head, [
        [[-0.66, 0.85, 0], -0.15, 0.1],
        [[-0.5, 0.95, -0.1], -0.09, 0.12],
        [[0.3, 0.98, 0], 0.05, 0.1],
        [[0.5, 0.9, -0.05], 0.13, 0.1],
      ]),
      ...pageHat(head),
    ]),
  ])
}

/** The colleague: a cross maître d' in tails, who lets nothing pass. */
const secondManager = () => {
  const [coat, lapel, shirt] = [0x77734a, 0x5f5c38, 0xf4ead8]
  const head = makeHead({
    ...{ skin: 0xe8924c, size: [0.375, 0.335, 0.33], pear: -0.02 },
    lumps: [
      [1, -0.15, 0.2, 0.05, 0.05],
      [0.8, 0.75, 0, 0.035, 0.05],
      [-1, 0.35, 0.1, 0.035, 0.07],
      [-0.6, -0.9, 0.2, 0.04, 0.08],
      [-0.3, 0.3, -1, 0.05, 0.08],
    ],
    ...{ eye: 0.168, pupil: 0.185 },
    mouth: { wide: 0.148, open: 0.13, hang: 0.045 },
    teeth: [[0.036, 0.074, 0.052, -0.08]],
  })
  return join([
    ...withBody([
      bodice(SUIT, coat),
      neckline(SUIT, 0.5, 0.75, 0.62, 0.004, shirt),
      ...SIDES.map((side) => {
        const sign = signOf(side)
        return piece(
          SUIT,
          [2, 5],
          (u, v) => {
            const inner = 0.02 + 0.58 * v
            const outer =
              inner + 0.08 + 0.4 * Math.sin(Math.PI * Math.min(1, v * 0.62))
            return [
              sign > 0 ? lerp(inner, outer, u) : -lerp(outer, inner, u),
              lerp(0.48, 0.745, v),
            ]
          },
          ...([0.009, lapel] as const),
        )
      }),
      ...[-0.2, 0.2].flatMap((by) => buttons(SUIT, [0.455], by)),
      ...bowTie(0x3a3033),
      badge(SUIT),
      ...[-0.36, 0.36].flatMap((by) => buttons(SUIT, [0.46], Math.PI + by)),
    ]),
    ...withCoat(
      // Its tails, to a point behind each leg
      SIDES.map((side) => {
        const sign = signOf(side)
        return piece(
          [
            [0.15, 0.14],
            [0.125, 0.3],
            [0.108, 0.46],
          ],
          [4, 6],
          (u, v) => {
            const wide = lerp(0.16, 1.25, Math.min(1, v * 1.5) ** 0.8)
            const from = Math.PI - sign * 0.04
            const to = from - sign * wide
            return [
              sign > 0 ? lerp(to, from, u) : lerp(from, to, u),
              lerp(0.15, 0.46, v),
            ]
          },
          ...([0, coat] as const),
        )
      }),
    ),
    ...limbs(ARM, (x, sign) => [
      sleeve(x, 0.038, coat),
      cuff(x, 0.04, shirt, 0.016),
      ...hand(x, sign, GLOVE),
    ]),
    ...trouserLegs(0x3f3c42),
    ...shoes(SHOE, 0.8),
    ...withHead([
      ...head.shapes,
      ...brows(head, scratchyBrow, 0.0085),
      ...wisps(head, [
        [[-0.5, 0.9, 0], -0.17, 0.08],
        [[-0.25, 1, 0], -0.09, 0.11],
        [[0.02, 1, 0], 0.04, 0.11],
        [[0.25, 1, 0], 0.12, 0.1],
        [[0.5, 0.92, 0], 0.16, 0.08],
      ]),
    ]),
  ])
}

const headOf = ({ head: look, top }: Pick<Lodger, "head" | "top">) => {
  const head = makeHead(look)
  return withHead([...head.shapes, ...top(head)])
}

/** Somebody as they are by day. */
const dressedIn = (each: Lodger) =>
  join([...each.day(each.head.skin), ...headOf(each)])

export type PeopleShapes = Readonly<{
  /** One for each player in turn. With more players, they start again. */
  managers: readonly BufferGeometry[]
  /** Guests in their pyjamas, each unlike the next. */
  sleepers: readonly BufferGeometry[]
  /** The same, dressed. */
  dressed: readonly BufferGeometry[]
  /** Sally, who cleans. */
  maid: BufferGeometry
  /** Lyle, who sweeps cobwebs and repairs floorboards. */
  handyman: BufferGeometry
  /** Each who cleans a wing. */
  cleaners: Readonly<Record<CleanerId, BufferGeometry>>
  /** Auguste, who cooks. */
  chef: BufferGeometry
}>

/** Of the players alone. */
export const makeManagers = () => [firstManager(), secondManager()]

export const makePeopleShapes = (): PeopleShapes => ({
  managers: makeManagers(),
  maid: dressedIn(SALLY),
  handyman: dressedIn(LYLE),
  cleaners: { ramona: dressedIn(RAMONA), mortimer: dressedIn(MORTIMER) },
  chef: dressedIn(AUGUSTE),
  sleepers: LODGERS.map((each) =>
    join([...pyjamas(each.night, each.head.skin), ...headOf(each)]),
  ),
  dressed: LODGERS.map(dressedIn),
})
