import { Group, Vector3, type Object3D } from "three"
import type { GameState, Walker } from "@/src/sim/state"
import { closetOf, spotOfWasher } from "@/src/sim/washer"
import { middleOf, roomAt } from "@/src/sim/world"
import type { Frame } from "./frame"
import { block, join, polished, rod } from "@/src/shared/render/shapes"
import { placeBetween } from "./smoothing"
import { toSpace } from "@/src/shared/render/space"
import type { Stage } from "./stage"

/*
 * The washer where it is, in the closet or on its walk: it shakes from one foot to the
 * other as it hops along. Its cord lies along the hallway to the closet, until the plug is
 * out. Then it lies beside it, or is in the hand of who leads it back.
 */

/** How far it leans to either side as it does something, in radians. */
const LEANS: Readonly<Record<Walker["does"], number>> = {
  ...{ shakes: 0.05, walks: 0.09, bangs: 0.13, shies: 0.1 },
  ...{ held: 0.06, slips: 0.06, off: 0 },
}
/** How often it leans to the same side, in a second. */
const LEANS_PER_SECOND = 3.3
/** Half of how wide it stands, which it leans over. */
const FOOT = 0.4

const CORD = { color: 0x2b2b2e, radius: 0.022, floor: 0.035, hand: 0.55 }
/** How far from it the plug lies once that is out, in tiles. */
const LOOSE = 1

/** What moves is all that the washer is made of, as it stands in its place. */
export const createWalkingView = (stage: Stage, parts: readonly Object3D[]) => {
  const { config, meshOf } = stage
  const closet = closetOf(stage.world)!
  const home = toSpace(spotOfWasher(stage.world)!, 0, config)
  const door = stage.world.rooms[closet].doors[0]
  /** What leans, about the middle of its floor. */
  const washer = new Group()
  for (const part of parts) {
    part.position.x -= home.x
    part.position.z -= home.z
    washer.add(part)
  }
  // One tile long, to be drawn out
  const cord = meshOf(
    rod(
      ...([
        [
          [0, 0, 0],
          [1, 0, 0],
        ],
        CORD.radius,
        CORD.color,
      ] as const),
      1,
    ),
    "washer cord",
  )
  const plug = meshOf(
    join([
      block({ x: -0.06, z: -0.06, width: 0.14, depth: 0.12 }, 0, 0.1, 0x2b2b2e),
      ...[-0.035, 0.035].map((z) =>
        polished(
          block(
            { x: 0.08, z: z - 0.012, width: 0.08, depth: 0.024 },
            ...([0.04, 0.024, 0xd8c27a, 0] as const),
          ),
        ),
      ),
    ]),
    "washer plug",
  )
  const group = new Group()
  group.add(washer, cord, plug)

  const layCord = (from: Vector3, to: Vector3) => {
    const along = to.clone().sub(from)
    const length = along.length()
    cord.position.copy(from)
    cord.scale.set(Math.max(length, 0.01), 1, 1)
    if (length > 0)
      cord.quaternion.setFromUnitVectors(
        new Vector3(1, 0, 0),
        along.divideScalar(length),
      )
  }

  /** Where its cord goes to: the closet, the floor beside it, or a hand. */
  const endOfCord = (
    { players }: GameState,
    { does, by }: Walker,
    { x, z }: Vector3,
  ): Vector3 => {
    if (does !== "off") {
      const { x: east, z: south } = toSpace(
        middleOf(door.doorway!),
        ...([0, config] as const),
      )
      return new Vector3(east, CORD.floor, south)
    }
    const leader = players.find(({ id }) => id === by)
    if (!leader) return new Vector3(x + LOOSE, CORD.floor, z + 0.25)
    const hand = toSpace(leader.place, CORD.hand, config)
    return new Vector3(hand.x, hand.y, hand.z)
  }

  const show = (
    { previous, current, alpha }: Frame,
    shown: readonly string[],
    isCalm: boolean,
  ) => {
    const { walker } = current
    const at = walker?.place ?? spotOfWasher(stage.world)!
    const place = placeBetween(previous.walker?.place, at, alpha)
    const { x, z } = toSpace(place, 0, config)
    const room = roomAt(stage.world, at)
    group.visible = shown.includes(room)
    const most = walker && !isCalm ? LEANS[walker.does] : 0
    const seconds = (current.step + alpha) / config.stepsPerSecond
    const lean = most * Math.sin(2 * Math.PI * LEANS_PER_SECOND * seconds)
    washer.rotation.z = lean
    washer.position.set(x, FOOT * Math.abs(Math.sin(lean)), z)
    cord.visible = walker !== undefined && room !== closet
    plug.visible = cord.visible && walker!.does === "off" && !walker!.by
    if (!cord.visible) return
    const from = new Vector3(x, CORD.floor, z)
    const end = endOfCord(current, walker!, from)
    layCord(from, end)
    plug.position.set(end.x, 0, end.z)
  }
  return { group, show }
}
