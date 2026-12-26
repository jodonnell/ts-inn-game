import { farApart, seenFrom } from "./stairs"
import type { Config } from "./config"
import { doorTapOf, shutDoorsBetween, type DoorTap } from "./doors"
import type { PlayerInput } from "@/src/shared/sim/input"
import { stepsIn } from "./clock"
import { isInReach, nearestInReach } from "./reach"
import type { BrokenBed, GameState, Guest, Player } from "./state"
import { walk } from "./walking"
import { distance, roomAt, type Place, type Rect, type World } from "./world"

/*
 * The spare bed that is brought to who has a broken one: see brokenBed.ts. Players take
 * hold of it with E, two at most, and it comes along with them through every open door.
 * Two carry it as fast as they walk, as long as they stay together. One drags it, which is slow, and
 * so loud that it can wake those whom it is dragged past.
 */

/** What a tap does about it. */
export type SpareTap = Readonly<{ kind: "holdBed" | "letGoOfBed" }>

/** How many can hold it. */
const HANDS = 2

type WithBed = Pick<GameState, "brokenBed">

/** Whether a guest is up for a broken bed, whatever else they would do now. */
export const hasBrokenBed = (
  { brokenBed }: WithBed,
  { id }: Pick<Guest, "id">,
): boolean => brokenBed?.guest === id

/** Whether another bed has just come for them, so that nobody wakes them on the way out. */
export const isJustGivenBed = (
  { newBed }: Guest,
  now: number,
  config: Config,
): boolean =>
  newBed !== undefined &&
  now < newBed.at + stepsIn(config.panic.thankfulMinutes, config)

/** What it takes up on the floor, for who reaches for it. */
export const spareAreaOf = (
  { spare }: Pick<BrokenBed, "spare">,
  { brokenBed: { size } }: Config,
): Rect => ({
  ...{ x: spare.x - size / 2, y: spare.y - size / 2 },
  ...{ width: size, height: size },
})

const isHolding = ({ brokenBed }: WithBed, id: string): boolean =>
  brokenBed?.heldBy.includes(id) === true

/** The tap that takes hold of it, for somebody beside it with nothing in hand. */
export const holdTapOf = (
  world: World,
  { brokenBed, doors }: Pick<GameState, "brokenBed" | "doors">,
  { place, talk }: Player,
  config: Config,
): SpareTap | null => {
  if (!brokenBed || brokenBed.takes || talk) return null
  if (brokenBed.heldBy.length >= HANDS) return null
  if (!isInReach(place, spareAreaOf(brokenBed, config), config)) return null
  const [here, there] = [place, brokenBed.spare].map((at) => roomAt(world, at))
  return shutDoorsBetween(world, doors, here, there) === 0
    ? { kind: "holdBed" }
    : null
}

/** What a tap does for who has hold of it: open a shut door, or let go. */
export const holdingTapOf = (
  world: World,
  state: GameState,
  { id, place }: Player,
  config: Config,
): SpareTap | DoorTap | null => {
  if (!isHolding(state, id)) return null
  const shut = world.rooms[roomAt(world, place)].doors.flatMap((door) => {
    const tap = doorTapOf(world, door, state, config)
    return tap?.opens ? [{ ...door, tap }] : []
  })
  return nearestInReach(place, shut, config)?.tap ?? { kind: "letGoOfBed" }
}

/** The bed once a player has taken hold of it or let go. A third comes too late. */
export const takeHold = (
  brokenBed: BrokenBed | null,
  { kind }: SpareTap,
  id: string,
): BrokenBed | null => {
  if (!brokenBed) return null
  const others = brokenBed.heldBy.filter((each) => each !== id)
  if (kind === "letGoOfBed") return { ...brokenBed, heldBy: others }
  return others.length < HANDS
    ? { ...brokenBed, heldBy: [...others, id] }
    : brokenBed
}

/** How somebody walks who may have hold of it: nobody runs with it. */
export const pace = (
  state: WithBed,
  { id }: Player,
  input: PlayerInput,
  config: Config,
  percent = 100,
): readonly [PlayerInput, Config, number] => {
  if (!isHolding(state, id)) return [input, config, percent]
  const { runs: _, ...walks } = input
  void _
  const isAlone = state.brokenBed!.heldBy.length === 1
  const { dragSpeed } = config.brokenBed
  const own = isAlone ? { ...config, playerSpeed: dragSpeed } : config
  return [walks, own, percent]
}

/** The bed after it was pulled towards a place, along whatever is in its way. */
const pulled = (
  world: World,
  { doors, junk }: Pick<GameState, "doors" | "junk">,
  spare: Place,
  goal: Place,
  slack: number,
  config: Config,
): Place => {
  const to = seenFrom(world, spare, goal)
  const far = distance(spare, to)
  if (far <= slack) return spare
  const share = Math.min(far - slack, config.brokenBed.follows) / far
  const along = (from: Place, axis: "x" | "y"): Place => {
    const by = Math.round((to[axis] - spare[axis]) * share)
    const way = Math.sign(by) as -1 | 0 | 1
    const move = { moveX: 0, moveY: 0 } as const
    return walk(
      ...([world, doors, { id: "spare", place: from }] as const),
      {
        ...(axis === "x" ? { ...move, moveX: way } : { ...move, moveY: way }),
        ...{ interactPressed: false, interactHeld: false },
      } as PlayerInput,
      ...([{ ...config, playerSpeed: Math.abs(by) }, junk] as const),
    ).place
  }
  return along(along(spare, "x"), "y")
}

/**
 * The bed and the players after a step in which these walked, given where they were
 * before. It comes along, and holds back who would get too far from it.
 */
export const haul = (
  world: World,
  before: GameState["players"],
  {
    brokenBed,
    players,
    ...inWay
  }: Pick<GameState, "brokenBed" | "players" | "doors" | "junk">,
  config: Config,
): Pick<GameState, "brokenBed" | "players"> => {
  if (!brokenBed || brokenBed.heldBy.length === 0) return { brokenBed, players }
  const { grip, slack } = config.brokenBed
  const holders = players.filter(
    ({ id, away, inBed, bitten, place }) =>
      brokenBed.heldBy.includes(id) &&
      !away &&
      inBed === undefined &&
      !bitten &&
      // Or something has moved them elsewhere.
      farApart(world, place, brokenBed.spare) <= 2 * grip,
  )
  const heldBy = brokenBed.heldBy.filter((id) =>
    holders.some((holder) => holder.id === id),
  )
  const [one, other] = holders.map(({ place }) =>
    seenFrom(world, brokenBed.spare, place),
  )
  const to = other
    ? {
        x: Math.round((one.x + other.x) / 2),
        y: Math.round((one.y + other.y) / 2),
      }
    : one
  const spare = to
    ? pulled(
        ...([world, inWay, brokenBed.spare, to] as const),
        ...([other ? 0 : slack, config] as const),
      )
    : brokenBed.spare
  const heldBack = players.map((player) => {
    const was = before.find(({ id }) => id === player.id)
    if (!was || !heldBy.includes(player.id)) return player
    const far = farApart(world, player.place, spare)
    return far > grip && far > farApart(world, was.place, spare)
      ? { ...player, place: was.place }
      : player
  })
  return { brokenBed: { ...brokenBed, spare, heldBy }, players: heldBack }
}

/** How likely one who sleeps in a room wakes from a bed that somebody drags past, in percent. */
export const draggingIn = (
  world: World,
  { brokenBed: before }: WithBed,
  { brokenBed: after }: WithBed,
  room: string,
  { brokenBed: { heardFrom, wakes }, unitsPerTile }: Config,
): number => {
  if (!before || after?.heldBy.length !== 1) return 0
  if (distance(before.spare, after.spare) === 0) return 0
  const outside = world.guestRooms[room]?.hallwayEntrance
  const isPast =
    outside && distance(outside, after.spare) <= heardFrom * unitsPerTile
  return isPast ? wakes : 0
}
