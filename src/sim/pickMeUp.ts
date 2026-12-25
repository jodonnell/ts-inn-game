import type { Config } from "./config"
import { hasExtraOn } from "./extras"
import { NOBODY_MADE_ANY } from "./grumbling"
import { withCupTaken } from "./pot"
import { isInReach } from "./reach"
import { isSaidBy } from "./speech"
import type { GameState, Maid } from "./state"
import { lengthOfWay } from "./strolling"
import { isStuck } from "./walking"
import { distance, roomAt, type Place, type World } from "./world"

/*
 * The coffee that Sally helps herself to in the lobby, on days for which players have
 * agreed to it: see extras.ts. While a cup lasts she walks and works faster.
 *
 * She goes to the machine as she comes in, and again once that has worn off: with her
 * hands free, between two tasks, and only once it isn't far to walk, or the way there
 * would cost her more than she wins by it. There she takes one of its cups by the rules
 * of pot.ts, after players and guests in the same step, and drinks it at once.
 *
 * She never makes any. With none left she says so and goes on without. After a while she
 * looks again, but only as she comes through the lobby, and makes no way for it unless
 * she sees some there: so to look costs her next to nothing. If somebody is just making
 * some, or a guest is at the machine, she waits, but not for long.
 */

type Here = NonNullable<Maid["here"]>

/** Whether her last cup still works. */
export const isPerkedUp = ({ coffee }: Here, now: number): boolean =>
  coffee !== undefined && coffee.had && now < coffee.until

const percentOf = (here: Here, now: number, { maid }: Config): number =>
  100 + (isPerkedUp(here, now) ? maid.extras.coffeeBreaks.percentFaster : 0)

/** How far she walks in a step. */
export const speedOfHers = (here: Here, now: number, config: Config): number =>
  Math.round((config.maid.speed * percentOf(here, now, config)) / 100)

/**
 * How many steps of a task she gets done in the step after this one. If that isn't a whole
 * number it is by turns a bit less and a bit more, so that it comes out right over a few.
 */
export const stepsDoneIn = (
  step: number,
  here: Here,
  now: number,
  config: Config,
): number => {
  const percent = percentOf(here, now, config)
  const doneBy = (steps: number) => Math.floor((steps * percent) / 100)
  return doneBy(step + 1) - doneBy(step)
}

/**
 * Where she stands at the machine, in which room, and whether there is any coffee in it:
 * beside the spot of guests, if there is room.
 */
const spotAtMachine = (
  world: World,
  state: GameState,
  config: Config,
): (Place & Readonly<{ room: string; isFull: boolean }>) | undefined => {
  if (!world.coffee) return undefined
  const { machine, beside } = world.coffee
  const room = roomAt(world, beside)
  const { fixtures } = world.rooms[room]
  const at = fixtures.find(({ id }) => id === machine)!
  const aside = (3 * config.unitsPerTile) / 4
  const spots = [aside, -aside].map((by) => ({ ...beside, y: beside.y + by }))
  const free = spots.find(
    (spot) =>
      isInReach(spot, at, config) && !isStuck(spot, world.rooms[room], config),
  )
  const isFull = state.fixtures[machine].done
  return { ...(free ?? beside), room, isFull }
}

/** Where to go for a coffee, if it is time for one and she is near. */
export const wayToCoffee = (
  world: World,
  state: GameState,
  here: Here,
  { now, until }: Readonly<{ now: number; until: number }>,
  config: Config,
): Place | undefined => {
  const { place, busy, smokes, coffee } = here
  const { windsDown, extras } = config.maid
  const isTime =
    hasExtraOn(state, "coffeeBreaks", state.maid.day) &&
    now < until - windsDown &&
    (!coffee || now >= coffee.until)
  if (!isTime || busy || typeof smokes === "number") return undefined
  const spot = spotAtMachine(world, state, config)
  if (!spot) return undefined
  const { x, y } = spot
  const most = extras.coffeeBreaks.withinTiles * config.unitsPerTile
  // By the way she walks, which only gets shorter from here on. Straight through walls it
  // could get longer again, and she would turn back to her work, and then round once more.
  const isNear = () =>
    distance(place, spot) <= most &&
    lengthOfWay(world, here, spot, config) <= most
  // Once she has found none, she sees from the lobby whether there is any again.
  const goes =
    coffee?.had === false
      ? spot.isFull && roomAt(world, place) === spot.room
      : isNear()
  return goes ? { x, y } : undefined
}

/** The state after a step of hers at the machine. */
export const helpHerself = (
  world: World,
  state: GameState,
  before: Here,
  now: number,
  config: Config,
): GameState => {
  const { drinkSteps, waitSteps, lasts, looksAgain } =
    config.maid.extras.coffeeBreaks
  const { machine: id } = world.coffee!
  const { busy, ...here } = before
  const steps = (busy?.steps ?? 0) + 1
  const withHer = (next: Here): GameState => ({
    ...state,
    maid: { ...state.maid, here: next },
  })
  const waits = () => withHer({ ...here, busy: { id, steps } })
  if (isPerkedUp(here, now)) return steps < drinkSteps ? waits() : withHer(here)

  const machine = state.fixtures[id]
  const isTaken = state.guests.some(({ plan }) => plan === "atMachine")
  const isBeingMade = !machine.done && machine.work > 0
  if ((isTaken || isBeingMade) && steps < waitSteps) return waits()
  const at = Math.floor(now)
  const begins = { ...here, busy: { id, steps: 1 } }
  if (machine.done) {
    const fixtures = { ...state.fixtures, [id]: withCupTaken(machine) }
    const coffee = { had: true, until: at + lasts }
    return { ...withHer({ ...begins, coffee }), fixtures }
  }
  const hasLooked = here.coffee !== undefined && now < here.coffee.until
  if (!hasLooked) {
    // As good as by chance, as she doesn't get there at a set step
    const line = NOBODY_MADE_ANY[state.step % NOBODY_MADE_ANY.length]
    return withHer({
      ...{ ...begins, says: { line, since: state.step } },
      coffee: { had: false, until: at + looksAgain },
    })
  }
  const { says } = here
  const isSpeaking =
    says !== undefined &&
    NOBODY_MADE_ANY.some((line) => line === says.line) &&
    !isSaidBy(says, state.step, config)
  return isSpeaking ? waits() : withHer(here)
}
