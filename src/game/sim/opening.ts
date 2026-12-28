import { inputOf, NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { stepsIn } from "@/src/sim/clock"
import type { GameOptions } from "@/src/sim/createGame"
import { isBedOfPlayers } from "@/src/sim/onTheFloor"
import { interactionsOf } from "@/src/sim/interaction"
import { generatorIn, runDry } from "@/src/sim/power"
import { frontDoorOf } from "@/src/sim/ways"
import { isInStreet, middleOf, roomAt, type World } from "@/src/sim/world"
import { DAY } from "@/src/outside/town/sim/hours"
import { OPENING, TOWN_CONFIG } from "./config"
import { OPENS_ON, firstMorning } from "./firstMorning"
import { refuel } from "./generator"
import { putDown } from "./storeroom"
import { goOut, telling } from "./leaving"
import { doorstepOf } from "./places"
import { nearestOf, openingActOf, THINGS } from "./openingActs"
import { isInOpening, nightMinute } from "./stepTown"
import { doorsTo } from "./theWay"
import type { Opening, Town, WholeState } from "./state"

/*
 * What a new game with a town opens with, in the night before the first morning: the
 * generator runs dry while they sleep. Nothing that comes of it lasts. Once it is over, or as soon as
 * all want to skip it, the first morning begins, always the same: see firstMorning.ts. So
 * the rules of the inn go on in it only as far as somebody walks through a dark house, and
 * all other rules needn't know of it.
 *
 * Nor does any time go by at the inn: `step` counts what takes its time in the opening, but
 * the rules of the inn see the first step of the morning all the while (see `atRest`). It is
 * set back to 0 as they go out, and as that morning begins, which is so step 0 of play.
 */

/** What somebody chooses who wants to skip it, whatever goes on. */
export const SKIP_OPENING = "skip-opening"

/** The doors on the way to the generator, open for what there is behind them to be seen. */
const openFor = (world: World, { players: [{ place }] }: WholeState) => {
  const generator = generatorIn(world)
  const way = generator && doorsTo(world, roomAt(world, place), generator.room)
  return (way ?? []).map(({ id }) => [id, true] as const)
}

export const openingInTown = (
  world: World,
  options: GameOptions,
): WholeState => {
  // This comes before it, with steps that haven't begun anew yet.
  const { begunAnew: _, ...morning } = firstMorning(world, options)
  void _
  return {
    ...{ ...morning, power: runDry({ step: morning.step, power: null }).power },
    doors: { ...morning.doors, ...Object.fromEntries(openFor(world, morning)) },
    noVacancy: true,
    town: {
      ...morning.town!,
      tank: 0,
      opening: { at: "wakes", since: morning.step, took: [], skips: [] },
    },
  }
}

/** The step at which it is that evening, for the power to have been out for long, */
const EVENING = Math.round(
  stepsIn(OPENING.evening - TOWN_CONFIG.startMinute, TOWN_CONFIG),
)
/** and after how many it is as early again, for it never to get light. */
const NIGHT = Math.round(stepsIn(OPENING.goesOn, TOWN_CONFIG))

/** What time it looks like out in the street, where it stands still: see `nightMinute`. */
export const minuteOutside = (
  state: Parameters<typeof nightMinute>[0],
): number =>
  isInOpening(state.town) ? OPENING.evening : nightMinute(state, TOWN_CONFIG)

/** The state as the inn's own rules see it, at which it stands still: at its first step. */
const atRest = <State extends Readonly<{ step: number }>>(
  state: State,
): State => ({ ...state, step: 0 })

/** The same for what is heard, and for the weather out there: that of the morning all the while. */
export const asOfMorning = <State extends Parameters<typeof nightMinute>[0]>(
  state: State,
): State => (isInOpening(state.town) ? atRest(state) : state)

/** The opening as it is so many steps later, with all that began in it. */
const shifted = (opening: Opening, by: number): Opening => ({
  ...{ ...opening, since: opening.since + by },
  ...(opening.lit && {
    lit: Object.fromEntries(
      Object.entries(opening.lit).map(([room, since]) => [room, since + by]),
    ),
  }),
})

/** Players as they lie in the beds of their room, each in their own as long as there is one. */
const inTheirBeds = ({ rooms }: World, { players }: WholeState) => {
  const beds = Object.values(rooms).flatMap(({ furniture }) =>
    furniture.filter(isBedOfPlayers),
  )
  return players.map((player, i) =>
    beds[i] ? { ...player, inBed: OPENS_ON, place: middleOf(beds[i]) } : player,
  )
}

/** The sign drops out again as it lights up, in steps since then: twice within a second. */
const FLICKERS = [
  { from: 3, until: 6 },
  { from: 10, until: 14 },
] as const

/** What is drawn for the title: open doors all the way out, and the sign that lights up there. */
const forTitle = (
  { rooms, desk }: World,
  { doors }: WholeState,
  steps: number,
  isCalm: boolean,
): Partial<WholeState> => {
  const on = steps - OPENING.title.lights
  const isOut = FLICKERS.some(({ from, until }) => on >= from && on < until)
  const all = rooms[roomAt({ rooms }, desk)].doors
  return {
    doors: { ...doors, ...Object.fromEntries(all.map(({ id }) => [id, true])) },
    ...((on < 0 || (isOut && !isCalm)) && { noVacancy: true }),
  }
}

/**
 * The same as it is to be drawn: in the night, though the clock hasn't begun to go, and in
 * bed until the power goes out.
 */
export const atNight = (
  world: World,
  state: WholeState,
  isCalm = false,
): WholeState => {
  const opening = state.town?.opening
  if (!opening) return state
  const { at, since } = opening
  const now = state.step
  const step = EVENING + (now % NIGHT)
  /** Since when they sleep, or nothing once they are up. */
  const slept = at === "wakes" ? now - since : null
  const isLying = slept !== null && slept < OPENING.black
  return {
    ...{ ...state, step, doors: withDoorOpen(world, state) },
    // It is still the same moment of it.
    town: { ...state.town!, opening: shifted(opening, step - now) },
    ...(isLying && { players: inTheirBeds(world, state) }),
    // Until then only a night light was on, so no lamps go out: it is just black.
    ...(slept !== null &&
      slept >= OPENING.black && {
        power: { ...state.power!, out: step - slept + OPENING.fails },
      }),
    ...(at === "title" && forTitle(world, state, now - since, isCalm)),
  }
}

/** The first morning, always the same, whenever it comes. */
const over = (world: World, state: WholeState, town: Town): WholeState => {
  const players = state.players.map(({ id }) => id)
  return firstMorning(world, { seed: town.seed, players })
}

/** Who has asked to skip it by now. Of the title any press does. */
const skipping = (
  { at, since, skips }: Opening,
  inputs: Inputs,
  now: number,
): Opening["skips"] => {
  const isTitle = at === "title" && now - since > OPENING.title.holds
  const asks = Object.keys(inputs).filter((id) => {
    const { choice, interactPressed } = inputOf(inputs, id)
    const isAsking = choice === SKIP_OPENING || (isTitle && interactPressed)
    return isAsking && !skips.includes(id)
  })
  return asks.length > 0 ? [...skips, ...asks] : skips
}

/** Nobody gets further out by the front door than onto the step before it. */
const onDoorstep = (world: World, was: WholeState, { players }: WholeState) => {
  const step = doorstepOf(world)
  if (!step) return players
  const half = TOWN_CONFIG.playerHalfSize
  return players.map((player, i) => {
    const { place } = player
    if (!isInStreet(world, place)) return player
    const from = was.players[i]?.place.y ?? place.y
    const y = Math.max(place.y, Math.min(from, step.y + half))
    return y === place.y ? player : { ...player, place: { ...place, y } }
  })
}

/** What goes on in the inn: people walk, and doors open. Nobody comes, calls or wakes up. */
const inTheDark = (
  world: World,
  was: WholeState,
  next: WholeState,
): WholeState => ({
  ...was,
  ...{ players: onDoorstep(world, was, next), doors: next.doors },
  step: was.step + 1,
})

/** Who stands out there is seen by the open door, as there is nothing else of the outside. */
const withDoorOpen = (world: World, { players, doors }: WholeState) => {
  const door = frontDoorOf(world)
  return door && players.some(({ place }) => isInStreet(world, place))
    ? { ...doors, [door.id]: true }
    : doors
}

/** Where they are in it a step later. */
const goesOn = (opening: Opening, now: number): Opening =>
  opening.at === "wakes" && now - opening.since >= OPENING.wakes
    ? { ...opening, at: "seeks", since: now }
    : opening

/** What comes of what each does who presses E: things are taken, fuel poured in, the sign lit. */
const acting = (
  world: World,
  was: WholeState,
  opening: Opening,
  inputs: Inputs,
): WholeState => {
  const now = was.step + 1
  let state = was
  const goOn = (more: Partial<Opening>) => {
    const { opening: before, ...town } = state.town!
    state = { ...state, town: { ...town, opening: { ...before!, ...more } } }
  }
  goOn(opening)
  for (const player of was.players) {
    const { interactPressed, away } = inputOf(inputs, player.id)
    if (!interactPressed || away) continue
    const act = openingActOf(world, state, player)
    if (act?.kind === "take")
      goOn({ took: [...state.town!.opening!.took, act.what] })
    if (act?.kind === "pour") {
      state = refuel(state, player.id, TOWN_CONFIG)
      goOn({ at: "lights", since: now, lit: {} })
    }
    if (act?.kind === "sign") {
      const { noVacancy: _, ...lit } = state
      void _
      state = lit
      goOn({ at: "title", since: now })
    }
  }
  return state
}

/** The rooms with light, once they have come into any others. */
const litBy = (
  world: World,
  { players }: WholeState,
  { at, lit = {} }: Opening,
  now: number,
): Opening["lit"] => {
  if (at !== "lights" && at !== "title") return undefined
  const rooms = players.map(({ place }) => roomAt(world, place))
  const isNew = rooms.some((room) => !Object.hasOwn(lit, room))
  if (!isNew) return lit
  return { ...Object.fromEntries(rooms.map((room) => [room, now])), ...lit }
}

/** It drops once as it comes on, in steps. */
const DROPS = { from: 3, until: 6 }

/**
 * Whether the lights of a room are off, though there is power. Once the sign is on, those come
 * on that nobody has been in, the nearest to it first.
 */
export const isDarkIn = (
  world: World,
  { town, players, ...state }: WholeState,
  room: string,
  isCalm: boolean,
): boolean => {
  const { at, lit, since } = town?.opening ?? {}
  if (!lit || since === undefined) return false
  const now = state.step
  const spreads = () =>
    (doorsTo(world, roomAt(world, players[0].place), room)?.length ?? 0) *
    OPENING.spreads
  const from = lit[room] ?? (at === "title" ? since + spreads() : Infinity)
  const gone = now - from
  return gone < 0 || (!isCalm && gone >= DROPS.from && gone < DROPS.until)
}

/** What players do of all that they could, given where they are in it: they walk, and open doors. */
const inputsIn = (
  world: World,
  state: WholeState,
  { at }: Opening,
  inputs: Inputs,
): Inputs =>
  Object.fromEntries(
    state.players.map((player) => {
      const { id } = player
      const { away, interactPressed, ...input } = inputOf(inputs, id)
      const isAtDoor = () =>
        openingActOf(world, state, player) === null &&
        interactionsOf(world, state, player, TOWN_CONFIG).tap?.kind === "door"
      const walks = {
        ...{ ...input, choice: null, interactHeld: false },
        interactPressed: interactPressed && isAtDoor(),
      }
      const does = at === "wakes" || at === "title" ? NO_INPUT : walks
      return [id, { ...does, ...(away && { away }) }]
    }),
  )

/** Who is still in the game. For who is only out of touch for a moment, the others wait. */
const thereIn = ({ players }: WholeState, inputs: Inputs) =>
  players.filter(({ id }) => inputOf(inputs, id).away !== "forGood")

/** Since when somebody waits in the street with all that they need, and whether all go out. */
const stepDoor = (
  world: World,
  state: WholeState,
  { at, took, waits }: Opening,
  inputs: Inputs,
  now: number,
): Readonly<{ waits?: number; goes: boolean }> => {
  if (at !== "seeks" || took.length < THINGS.length) return { goes: false }
  const there = thereIn(state, inputs)
  const ready = there.filter(({ place }) => isInStreet(world, place))
  if (ready.length === 0) return { goes: false }
  const since = waits ?? now
  const goes = ready.length === there.length || now - since >= DAY.waits
  return { waits: since, goes }
}

/** A step out in the street, or the one in which they come home from there. */
const stepTrip = (next: WholeState, opening: Opening): WholeState => {
  const town = { ...next.town!, opening }
  if (next.yard) return { ...next, town }
  // What they bring is no news: they pour it in themselves.
  const { news: _, unpacks: __, ...rest } = town
  void [_, __]
  // Whoever carries a can, any of them can pour it.
  const home = next.players.reduce(
    (now: Town, { id }) => putDown(now, id, ["fuel", "littleFuel"]),
    rest,
  )
  const { took, skips } = opening
  const since = next.step
  return {
    ...next,
    town: {
      ...telling(
        home,
        next.players.map(({ id }) => id),
      ),
      opening: { at: "pours", since, took, skips },
    },
  }
}

export const stepOpening = (
  world: World,
  was: WholeState,
  town: Town,
  opening: Opening,
  inputs: Inputs,
  /** A step by the usual rules, out in the street and at the inn. */
  usual: Readonly<
    Record<"out" | "home", (state: WholeState, inputs: Inputs) => WholeState>
  >,
): WholeState => {
  const skips = skipping(opening, inputs, was.step)
  const there = thereIn(was, inputs)
  const isSkipped =
    there.length > 0 && there.every(({ id }) => skips.includes(id))
  const isSeen =
    opening.at === "title" &&
    was.step + 1 - opening.since >= OPENING.title.lasts
  if (isSkipped || isSeen) return over(world, was, town)
  if (was.yard) return stepTrip(usual.out(was, inputs), { ...opening, skips })
  const acted = acting(world, was, { ...opening, skips }, inputs)
  const next = inTheDark(
    world,
    acted,
    usual.home(atRest(was), inputsIn(world, was, opening, inputs)),
  )
  const now = next.step
  const {
    nearest: _,
    waits: __,
    lit: ___,
    ...then
  } = goesOn(acted.town!.opening!, now)
  void [_, __, ___]
  const nearest = nearestOf(world, next, opening, then, now)
  const lit = litBy(world, next, acted.town!.opening!, now)
  const { goes, waits } = stepDoor(world, next, opening, inputs, now)
  if (goes) {
    const { at, took, skips } = then
    const leaves: Opening = { at, since: 0, took, skips }
    return goOut(atRest(next), { ...next.town!, opening: leaves }, true)
  }
  const about = {
    ...next.town!,
    opening: {
      ...{ ...then, ...(nearest && { nearest }), ...(lit && { lit }) },
      ...(waits !== undefined && { waits }),
    },
  }
  return { ...next, town: about }
}
