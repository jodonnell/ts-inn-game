import { Vector3 } from "three"
import { hasBasket, isOpenHanded } from "@/src/sim/loose"
import { allCarriedBy } from "@/src/sim/litter"
import type { GameState, Player } from "@/src/sim/state"
import { ORIGIN } from "./litter"
import { join, rod, spindle, type Corner3 } from "@/src/shared/render/shapes"

/*
 * The basket on the arm of a player who has bought one, and how things lie in it. It is seen
 * only with something in it.
 */

const WICKER = { light: 0xf0c47c, dark: 0xc08a48 }
/** Half as wide, half as deep and as high as its rim. */
const RIM = { x: 0.36, z: 0.24, y: 0.2 }
/** How much smaller around its bottom is. */
const FOOT = 0.8
/** The top of its handle, which is in the hand. */
const HANDLE = 0.46

/** Where it is from the hand that holds it: its underside. */
export const BASKET_FROM_HAND = new Vector3(0, -HANDLE, 0)

/**
 * Things in it are no wider than this. They lie side by side and look out over its rim, and
 * the last one, which is any sheets or towels, behind the others: they are in a heap.
 */
const WIDEST = 0.32
const PLACES = [
  new Vector3(0.2, 0.16, 0.05),
  new Vector3(-0.02, 0.16, 0.09),
  new Vector3(-0.17, 0.13, -0.06),
] as const

/** Where something in it is from the hand, by which one it is of all in there. */
export const placeInBasket = (index: number, to: Vector3) =>
  to.copy(BASKET_FROM_HAND).add(PLACES[index % PLACES.length])

/** How much smaller something this wide is in there than on a floor. */
export const scaleInBasket = (width: number) => Math.min(1, WIDEST / width)

/** All that is in the basket of a player, by its ids: nothing if they have none, or a bag. */
export const inBasketOf = (state: GameState, player: Player) =>
  hasBasket(player) && isOpenHanded(state, player)
    ? allCarriedBy(state, player.id)
    : []

/** One of wicker, empty, with a handle from side to side. */
export const basketShape = () => {
  const around = (out: number, height: number, color: number) =>
    rod(
      Array.from({ length: 17 }, (_, i): Corner3 => {
        const angle = (i / 16) * 2 * Math.PI
        return [
          RIM.x * out * Math.cos(angle),
          height,
          RIM.z * out * Math.sin(angle),
        ]
      }),
      ...([0.018, color, 32] as const),
    )
  const outAt = (height: number) => FOOT + ((1 - FOOT) * height) / RIM.y
  const side = spindle(
    ORIGIN,
    [
      ...([
        [0, 0],
        [FOOT, 0],
        [1, RIM.y],
      ] as const),
      // Inside, down to its floor
      ...([
        [0.95, RIM.y],
        [FOOT - 0.05, 0.02],
        [0, 0.02],
      ] as const),
    ],
    ...([WICKER.light, 24] as const),
  ).scale(RIM.x, 1, RIM.z)
  const handle = rod(
    [
      [-RIM.x, RIM.y, 0],
      [-0.27, 0.37, 0],
      [0, HANDLE, 0],
      [0.27, 0.37, 0],
      [RIM.x, RIM.y, 0],
    ],
    ...([0.02, WICKER.dark, 20] as const),
  )
  return join([
    side,
    ...[0.05, 0.1, 0.15].map((height) =>
      around(outAt(height), height, WICKER.dark),
    ),
    around(1, RIM.y, WICKER.light),
    handle,
  ])
}
