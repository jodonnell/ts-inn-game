import { isBarOpen } from "./bar"
import { barStationsIn, jobIdOf, workOnBar } from "./barStations"
import { cleanGlasses, glassesOf, glassToWash, type BarTap } from "./barWork"
import type { Config } from "./config"
import { drinkersIn } from "./drinkers"
import { isSpill } from "./mud"
import { isInReach, isNear, nearest } from "./reach"
import { seatWith } from "./seats"
import type { Job } from "./jobs"
import type { GameState, Player } from "./state"
import { roomAt, type Place, type World } from "./world"

/*
 * What interact does for a player in the bar who has nothing in hand but maybe glasses. A tap
 * is for guests and for glasses that stand about, and holding on is for what is behind the
 * counter, so that one can do both from the same place. What has been spilled there is mopped
 * up first.
 */

/** What a tap and a hold do there, or null if there is nothing of the bar to do. */
export type BarUse = Readonly<{ tap: BarTap | null; hold: Job | null }>

/** A point, as something to be near. */
const pointAt = ({ x, y }: Place) => ({ x, y, width: 0, height: 0 })

const holdOf = (
  world: World,
  state: GameState,
  { id: playerId, place }: Player,
  config: Config,
): Job | null => {
  const bar = state.bar!
  const { drinks, washSteps, hands } = config.bar
  const spilled = nearest(
    place,
    state.mud.filter(
      (patch) => isSpill(patch) && isInReach(place, patch, config),
    ),
  )
  if (spilled) {
    const { mudWorkSteps: workSteps } = config
    return { ...spilled, type: "puddle", workSteps }
  }
  const canPour =
    cleanGlasses(bar, config) > 0 && glassesOf(bar, playerId).length < hands
  const stations = barStationsIn(world).filter((station) => {
    if (!isInReach(place, station, config)) return false
    if (station.id === "glasses")
      return glassToWash(bar, playerId) !== undefined
    const pour = bar.pours?.[station.id]
    // Still held on once it is done, it goes on being that, and nothing else.
    return pour?.over ? pour.by === playerId : canPour
  })
  const station = nearest(place, stations)
  if (!station) return null
  const { id, ...area } = station
  const workSteps = id === "glasses" ? washSteps : drinks[id].workSteps
  const job = jobIdOf(id)
  const work = workOnBar(state, job) ?? 0
  return { ...area, id: job, type: id, workSteps, work }
}

const tapOf = (
  world: World,
  state: GameState,
  { id: playerId, place }: Player,
  config: Config,
): BarTap | null => {
  const bar = state.bar!
  const { serveReach, hands } = config.bar
  const held = glassesOf(bar, playerId)
  const sitting = drinkersIn(state)
  const waiting = sitting.flatMap((guest) => {
    const glass = held.find(({ drink }) => drink && drink === guest.bar?.wants)
    const seat = seatWith(world, guest.seat)
    if (!glass || !seat) return []
    const at = pointAt(seat.down)
    const tap = {
      kind: "serveDrink",
      guest: guest.id,
      glass: glass.id,
    } as const
    return isNear(place, at, serveReach) ? [{ ...at, tap }] : []
  })
  const guest = nearest(place, waiting)
  if (guest) return guest.tap
  const asleep = sitting.flatMap(({ id, bar: visit, seat: seatId }) => {
    const seat = visit?.asleep && seatWith(world, seatId)
    if (!seat || !isNear(place, pointAt(seat.down), serveReach)) return []
    const tap = { kind: "sendHome", guest: id } as const
    return [{ ...pointAt(seat.down), tap }]
  })
  const sleeper = held.length === 0 ? nearest(place, asleep) : undefined
  if (sleeper) return sleeper.tap
  const sink = barStationsIn(world).find(({ id }) => id === "glasses")
  if (held.length > 0 && sink && isInReach(place, sink, config))
    return { kind: "toBarSink" }
  const more = sitting.flatMap((guest) => {
    const { had = 0, most = 0 } = guest.bar ?? {}
    const seat = seatWith(world, guest.seat)
    if (had === 0 || had >= most || !seat) return []
    const at = pointAt(seat.down)
    const tap = { kind: "lastOne", guest: guest.id } as const
    return isNear(place, at, serveReach) ? [{ ...at, tap }] : []
  })
  const last = held.length === 0 ? nearest(place, more) : undefined
  if (held.length >= hands) return null
  const left = Object.entries(bar.glasses ?? {}).flatMap(([id, glass]) => {
    if (glass.at.kind !== "seat" || glass.drink) return []
    const seat = seatWith(world, glass.at.seat)
    if (!seat) return []
    const at = pointAt(seat.down)
    const tap = { kind: "clearGlass", glass: id } as const
    return isNear(place, at, serveReach) ? [{ ...at, tap }] : []
  })
  return (nearest(place, left) ?? last)?.tap ?? null
}

/** What a player does with what is in the bar, from where they stand in there. */
export const barUseOf = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
): BarUse | null => {
  if (!state.bar || roomAt(world, player.place) !== world.bar) return null
  if (player.talk || !isBarOpen(state, config)) return null
  const tap = tapOf(world, state, player, config)
  const hold = holdOf(world, state, player, config)
  return tap || hold ? { tap, hold } : null
}
