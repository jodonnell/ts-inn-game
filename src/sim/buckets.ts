import type { Config } from "./config"
import type { Bucket, GameState } from "./state"
import {
  isOn,
  middleOf,
  roomAt,
  type Point,
  type Rect,
  type World,
} from "./world"

/*
 * The few buckets there are while the roof leaks, see leaks.ts: each in a player's hands,
 * or somewhere in the inn, on a floor or a bed, with so much water in it. They are carried
 * by the rules of litter.ts, but are no litter: nobody minds one that stands about.
 */

/** The id of each bucket. */
export const bucketIdsOf = ({ leaks }: Config): readonly string[] =>
  Array.from({ length: leaks.buckets }, (_, i) => `bucket-${i + 1}`)

type Standing = Extract<Bucket, { kind: "floor" }>

const standing = (buckets: GameState["buckets"]) =>
  Object.entries(buckets).filter(
    (each): each is [string, Standing] => each[1].kind === "floor",
  )

const areaOf = ({ x, y }: Point, { leaks }: Config): Rect => ({
  ...{ x, y },
  ...leaks.bucketSize,
})

/** The buckets that stand in a room now. */
export const bucketsIn = (
  world: World,
  { buckets }: Pick<GameState, "buckets">,
  room: string,
  config: Config,
): (Rect & Readonly<{ id: string }>)[] =>
  standing(buckets)
    .map(([id, at]) => ({ id, ...areaOf(at, config) }))
    .filter((each) => roomAt(world, middleOf(each)) === room)

/** The id of the bucket that stands under a spot, if any: one that isn't full, if it can be. */
export const bucketUnder = (
  { buckets }: Pick<GameState, "buckets">,
  spot: Point,
  config: Config,
): string | undefined => {
  const under = standing(buckets).filter(([, at]) =>
    isOn(spot, areaOf(at, config)),
  )
  const hasRoom = under.find(([, { water }]) => water < config.leaks.holds)
  return (hasRoom ?? under.at(0))?.[0]
}

/** A bucket with so much water that stands with its middle here. */
export const standingAt = (
  { x, y }: Point,
  water: number,
  { leaks: { bucketSize } }: Config,
): Bucket => ({
  kind: "floor",
  x: Math.round(x - bucketSize.width / 2),
  y: Math.round(y - bucketSize.height / 2),
  water,
})
