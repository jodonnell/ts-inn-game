import { Vector3, type BufferAttribute, type BufferGeometry } from "three"
import { guestQuilt, ownQuilt, quiltOn, smoothOn } from "./beds"
import type { Condition } from "./condition"
import { smooth } from "@/src/shared/render/easing"
import type { Frame } from "./frame"
import { bedsIn, inBedAt, type Bed } from "./inBed"
import type { Cover } from "./lying"
import { daybedBlanket, overArm } from "./seats"
import type { Area, Corner3 } from "@/src/shared/render/shapes"
import type { Stage } from "./stage"

/*
 * What covers someone in bed in the opening scene. The corners of the cloth are
 * moved to lie over them, and only then: in play it costs nothing, and is the
 * very cloth that the bed is made with.
 */

/** A spot of the cloth: across it, how far off it, and along it. */
type Spot = Corner3
/** Where a spot of a cloth is, or is in play. It needn't care how far off it is. */
type Drape = (spot: Spot, cover: Cover | null) => Corner3

export type Bedding = Readonly<{
  shape: BufferGeometry
  /** Has it lie like this, or as in play. */
  lay: (cover: Cover | null) => void
}>

/** How far from a spot its neighbours are that its slope is taken from. */
const NEAR = 0.004

/** The spots of a cloth, and which of them each corner of its shape is. */
type Weave = Readonly<{ unlike: readonly Spot[]; spotOf: readonly number[] }>

/** From a shape that has each corner where on the cloth it is. Uses it up. */
const weaveOf = (spots: BufferGeometry): Weave => {
  const list = spots.getAttribute("position")
  // Each spot is worked out once, for all the triangles that meet there.
  const numbers = new Map<string, number>()
  const unlike: Spot[] = []
  const spotOf = Array.from({ length: list.count }, (_, i) => {
    const spot = [list.getX(i), list.getY(i), list.getZ(i)] as const
    const name = spot.map((each) => each.toFixed(5)).join()
    const number = numbers.get(name) ?? unlike.push(spot) - 1
    numbers.set(name, number)
    return number
  })
  spots.dispose()
  return { unlike, spotOf }
}

/**
 * A cloth that can lie in other ways than it was made in. The last two are small
 * steps on it to the right and up, as seen from the side that shows.
 */
const createCloth = (
  shape: BufferGeometry,
  { unlike, spotOf }: Weave,
  drape: Drape,
  [right, up]: readonly [Spot, Spot],
): Bedding => {
  const places = shape.getAttribute("position") as BufferAttribute
  const normals = shape.getAttribute("normal") as BufferAttribute
  const at = unlike.map(() => new Vector3())
  const facing = unlike.map(() => new Vector3())
  const [toRight, toUp] = [new Vector3(), new Vector3()]
  const beside = (spot: Spot, step: Spot): Spot => [
    ...([spot[0] + step[0], spot[1] + step[1]] as const),
    spot[2] + step[2],
  ]
  const spread = (cover: Cover | null) => {
    unlike.forEach((spot, i) => {
      at[i].set(...drape(spot, cover))
      toRight.set(...drape(beside(spot, right), cover)).sub(at[i])
      toUp.set(...drape(beside(spot, up), cover)).sub(at[i])
      facing[i].crossVectors(toRight, toUp).normalize()
    })
    unlike.forEach(([, off], i) => at[i].addScaledVector(facing[i], off))
    spotOf.forEach((number, i) => {
      places.setXYZ(i, at[number].x, at[number].y, at[number].z)
      normals.setXYZ(i, facing[number].x, facing[number].y, facing[number].z)
    })
    places.needsUpdate = normals.needsUpdate = true
  }
  let isMade = true
  spread(null)

  return {
    shape,
    lay(cover) {
      if (!cover && isMade) return
      isMade = !cover
      spread(cover)
    },
  }
}

/** From where the shoes end to where the cloth is flat again. */
const FOOT = { from: 0.47, to: 0.6 }
/** How far the front of someone is from the line through their middle. */
const DEPTH = { chest: 0.225, legs: 0.16 }

/** The larger of two, with no sharp edge where they cross. */
const softMax = (one: number, other: number, soft = 0.12) =>
  (one + other + Math.sqrt((one - other) ** 2 + soft ** 2)) / 2

/**
 * How much higher than `flat` a cloth lies over whoever is under it, so far south.
 * `out` is how far it is from over their middle, and 1 at the edge of the bed:
 * from there on it hangs down as ever.
 */
const overBody = (
  { hip, lean, under }: Cover,
  z: number,
  flat: number,
  out: number,
) => {
  if (under === 0 || out >= 1) return 0
  const beyond = z - hip.z
  const { chest: round } = DEPTH
  // The chest goes up from the hips towards the head, and round to the legs.
  const chest =
    beyond < round * Math.sin(lean)
      ? hip.y - beyond * Math.tan(lean) + round / Math.cos(lean)
      : hip.y + Math.sqrt(Math.max(0, round ** 2 - beyond ** 2))
  const legs = hip.y + DEPTH.legs
  const end = 1 - smooth((beyond - FOOT.from) / (FOOT.to - FOOT.from))
  const high = (softMax(chest, legs) - flat) * end
  return under * Math.max(0, high) * (1 - out ** 2.6) ** 0.6
}

/** How much of the bed the part of a cloth takes up that is pushed together. */
const GATHERED = 0.17

/**
 * Where a spot of a cloth goes that is so far from its foot, if it is `long` and
 * is pushed down until only so much of it is left: what is too much is gathered
 * at its end. With how high it is heaped there.
 */
const gather = (from: number, long: number, left: number, across: number) => {
  const smoothly = Math.max(0.03, left - GATHERED)
  if (left >= long || from <= smoothly) return { from, high: 0 }
  const share = (from - smoothly) / (long - smoothly)
  const pushed = (long - left) / long
  const folds = 0.78 + 0.22 * Math.sin(share * 15 + across * 3)
  const round = Math.max(0, 1 - (2 * share - 1) ** 4)
  return {
    from: smoothly + share * (left - smoothly),
    high: 0.17 * Math.min(1, 2.2 * pushed) * round * folds,
  }
}

const createQuilt = (area: Area): Bedding => {
  const lie = smoothOn(area)
  const { flat, hang, top, head, foot } = quiltOn(area)
  return createCloth(
    ownQuilt(area, lie),
    weaveOf(ownQuilt(area, (aside, down, lift) => [aside, lift, down])),
    ([aside, , down], cover) => {
      const [x, y] = lie(aside, down, 0)
      if (!cover) return [x, y, down]
      const { from, high } = gather(
        ...([foot - down, foot - head, foot - cover.hem, aside] as const),
      )
      const south = foot - from
      // It hangs down from the edges as ever.
      const out = Math.min(1, Math.abs(aside) * (1 + hang / flat))
      const isOn = 1 - out ** 4
      return [x, y + overBody(cover, south, top, out) + isOn * high, south]
    },
    [
      [NEAR, 0, 0],
      [0, 0, -NEAR],
    ],
  )
}

/** How far to each side of someone in a guest's bed the quilt is lifted by them. */
const BESIDE = 0.385

/** And how far it is pushed down by them if they sit up, all the way and at all. */
const PUSHED = { from: BESIDE, to: 0.62 }

/** The quilt of a guest's bed, to lay over whoever is in it: see `quiltOver`. */
export type GuestQuilt = Readonly<{ shape: BufferGeometry; weave: Weave }>

/** For all the ways it lies on a bed of this area, as it takes long to make. */
export const makeGuestQuilt = (
  area: Area,
  condition?: Condition,
): GuestQuilt => ({
  shape: guestQuilt(area, smoothOn(area), condition),
  weave: weaveOf(guestQuilt(area, (aside, down, lift) => [aside, lift, down])),
})

/**
 * The quilt of a guest's bed over everybody who is in it, as it stays. Those who
 * sit up have pushed it down to where their cover ends.
 */
export const quiltOver = (
  area: Area,
  asleep: readonly Cover[],
  sittingUp: readonly Cover[] = [],
  { shape, weave } = makeGuestQuilt(area),
): BufferGeometry => {
  const lie = smoothOn(area)
  const { top, head, foot } = quiltOn(area)
  const covers = [...asleep, ...sittingUp]
  /** Where its end at the head is, so far across the bed. */
  const hemAt = (x: number) =>
    sittingUp.reduce((hem, cover) => {
      const { from, to } = PUSHED
      const share = smooth((to - Math.abs(x - cover.hip.x)) / (to - from))
      return Math.max(hem, head + (cover.hem - head) * share)
    }, head)
  return createCloth(
    shape.clone(),
    weave,
    ([aside, , down]) => {
      const [x, y] = lie(aside, down, 0)
      const { from, high } = gather(
        ...([foot - down, foot - head, foot - hemAt(x), aside] as const),
      )
      const south = foot - from
      const lifted = covers.map((cover) =>
        overBody(cover, south, top, Math.abs(x - cover.hip.x) / BESIDE),
      )
      const isOn = 1 - aside ** 4
      return [x, y + Math.max(0, ...lifted) + isOn * high, south]
    },
    [
      [NEAR, 0, 0],
      [0, 0, -NEAR],
    ],
  ).shape
}

/** How wide the blanket is when it is spread, and where it lies on the seat. */
const SPREAD = {
  ...{ wide: 0.8, from: 0.23, front: 0.945 },
  ...{ long: 1.01, foot: 1.79, top: 0.465 },
}

const createBlanket = (area: Area): Bedding => {
  const put = overArm(area)
  return createCloth(
    daybedBlanket(put),
    weaveOf(daybedBlanket((u, v) => [u, 0, v])),
    ([u, , v], cover) => {
      const stowed = put(u, v)
      if (!cover || cover.away === 1) return stowed
      const out = SPREAD.from + u * SPREAD.wide
      const over = Math.max(0, out - SPREAD.front)
      const x = area.x + Math.min(out, SPREAD.front)
      const middle = cover.hip.x
      const aside = Math.abs(x - middle) / (area.x + SPREAD.front - middle)
      const foot = area.z + SPREAD.foot
      const { from, high } = gather(
        ...([v * SPREAD.long, SPREAD.long, foot - cover.hem, u] as const),
      )
      const z = foot - from
      const y =
        SPREAD.top -
        over +
        overBody(cover, z, SPREAD.top, aside) +
        (over > 0 ? 0 : high)
      const { away } = cover
      const lerp = (from: number, to: number) => from + (to - from) * away
      return [
        lerp(x, stowed[0]),
        // Lifted over the arm
        lerp(y, stowed[1]) + 0.16 * Math.sin(Math.PI * away),
        lerp(z, stowed[2]),
      ]
    },
    [
      [NEAR, 0, 0],
      [0, 0, NEAR],
    ],
  )
}

export const createBedding = ({ kind, area }: Bed): Bedding =>
  (kind === "bed" ? createQuilt : createBlanket)(area)

/** What people sleep under in the opening scene. */
export const createBeddingViews = (
  { world, config, roomOf, materialOf, meshOf }: Stage,
  map: string,
) => {
  const bedding = bedsIn(world, config)
    .filter(({ room }) => room === map)
    .map((bed) => {
      const { shape, lay } = createBedding(bed)
      const name = bed.kind === "bed" ? "quilt" : "blanket"
      roomOf(map).group.add(meshOf(shape, name, materialOf(map)))
      return { bed, lay }
    })
  return ({ current, alpha }: Frame, isCalm: boolean) => {
    for (const { bed, lay } of bedding) {
      lay(inBedAt(bed, current, alpha, isCalm, config)?.cover ?? null)
    }
  }
}
