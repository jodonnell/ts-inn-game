import { isBarOpen, isBarTime } from "@/src/sim/bar"
import { barStationsIn } from "@/src/sim/barStations"
import { cleanGlasses, glassesOf } from "@/src/sim/barWork"
import { timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { drinkersIn } from "@/src/sim/drinkers"
import type { Interactions } from "@/src/sim/interaction"
import { isSpill } from "@/src/sim/mud"
import { innWorld as inn } from "@/src/sim/rooms"
import { seatWith } from "@/src/sim/seats"
import type { Drink, GameState, Player } from "@/src/sim/state"
import { roomAt, type Place, type Rect } from "@/src/sim/world"
import type { Spot } from "./ways"

/*
 * What there is to do behind the counter of the bar for the player of the count, what matters
 * most first: hand over what is made, make what is asked for, and see to the glasses.
 */

type Task = Readonly<{
  spots: readonly Spot[]
  can: (does: Interactions, place: Place) => boolean
  holds?: true
  waits?: true
}>

const BAR = inn.bar!
const around = ({ x, y }: Place, by: number): Rect => ({
  ...{ x: x - by, y: y - by },
  ...{ width: 2 * by, height: 2 * by },
})
const stationOf = (id: string): Spot => ({
  room: BAR,
  at: barStationsIn(inn).find((each) => each.id === id)!,
})

/** They let go of the tap a moment after the glass is full. */
export const isFull = (state: GameState, me: Player, config: Config) => {
  const beer = state.bar?.pours?.beer
  return (
    beer?.by === me.id && beer.steps >= config.bar.drinks.beer.workSteps + 3
  )
}

export function* tending(
  state: GameState,
  me: Player,
  config: Config,
): Generator<Task> {
  const { bar } = state
  if (!bar || !isBarOpen(state, config)) return
  if (!isBarTime(timeOf(state, config), config)) return
  const off = config.bar.serveReach - config.reach
  const held = glassesOf(bar, me.id)
  const sitting = drinkersIn(state)
  const asks = sitting
    .filter(({ bar: visit }) => visit?.wants)
    .toSorted((one, other) => one.bar!.since! - other.bar!.since!)
  const bySeat = (id: string | undefined): Spot[] => {
    const seat = seatWith(inn, id)
    return seat ? [{ room: BAR, at: around(seat.down, off) }] : []
  }
  if (state.mud.some((patch) => isSpill(patch) && roomAt(inn, patch) === BAR))
    yield {
      spots: state.mud.filter(isSpill).map((at) => ({ room: BAR, at })),
      ...{ holds: true, can: ({ hold }) => hold?.type === "puddle" },
    }
  const drinks = held.flatMap(({ drink }) => drink ?? [])
  const left: Drink[] = [...drinks]
  const unmade = asks.filter(({ bar: visit }) => {
    const i = left.indexOf(visit!.wants!)
    if (i >= 0) left.splice(i, 1)
    return i < 0
  })
  const hasClean = cleanGlasses(bar, config) > 0
  const hasHand = held.length < config.bar.hands
  if (hasClean && hasHand)
    for (const guest of unmade.slice(0, 1)) {
      const wants = guest.bar!.wants!
      yield {
        ...{ spots: [stationOf(wants)], holds: true },
        can: ({ hold }) => hold?.type === wants,
      }
    }
  for (const guest of asks)
    if (drinks.includes(guest.bar!.wants!))
      yield {
        spots: bySeat(guest.seat),
        can: ({ tap }) => tap?.kind === "serveDrink",
      }
  const isWashable =
    held.some(({ drink }) => !drink) ||
    Object.values(bar.glasses ?? {}).some(({ at }) => at.kind === "sink")
  const empties = Object.values(bar.glasses ?? {}).flatMap(({ at, drink }) =>
    at.kind === "seat" && !drink ? bySeat(at.seat) : [],
  )
  if (hasHand && empties.length > 0)
    yield { spots: empties, can: ({ tap }) => tap?.kind === "clearGlass" }
  const asleep = sitting.filter(({ bar: visit }) => visit?.asleep)
  if (held.length === 0 && asleep.length > 0)
    yield {
      spots: asleep.flatMap(({ seat }) => bySeat(seat)),
      can: ({ tap }) => tap?.kind === "sendHome",
    }
  if (drinks.length > 0)
    yield {
      spots: [stationOf("glasses")],
      can: ({ tap }) => tap?.kind === "toBarSink",
    }
  if (isWashable)
    yield {
      ...{ spots: [stationOf("glasses")], holds: true },
      can: ({ hold }) => hold?.type === "glasses",
    }
  // They wait there for the next one.
  const { behind } = inn.rooms[BAR].markers
  yield {
    spots: [{ room: BAR, at: around(behind, 0) }],
    ...{ can: (_, at) => roomAt(inn, at) === BAR, waits: true },
  }
}
