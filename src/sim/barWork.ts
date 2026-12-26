import { whoIsInBar } from "./bar"
import { barStationsIn, jobIdOf, type Station } from "./barStations"
import { MINUTES_PER_DAY, timeAfter, todayOf } from "./clock"
import type { Config } from "./config"
import { drinkersIn, withDrinker } from "./drinkers"
import { workAfter, type Work } from "./jobs"
import { withEarned } from "./money"
import { spillAt, withPatch } from "./mud"
import type { LineId } from "./dialogue"
import type { Bar, Drink, GameState, Glass, Guest, Player } from "./state"
import { wakeInBar } from "./townspeople"
import { middleOf, type World } from "./world"

/*
 * What is made in the bar, and the glasses for it. One holds interact at a bottle or at the
 * shaker until the drink is done, and at the tap until the glass is full, and no longer. Each
 * takes a clean glass, and that is in their hand then. They hand it to who has ordered it,
 * and are paid at once. Who has drunk up leaves the glass at their seat, to be brought to the
 * sink and washed.
 *
 * A glass that is clean isn't in the state: only those that are out of the rack are.
 */

type Glasses = NonNullable<Bar["glasses"]>
type Pour = NonNullable<NonNullable<Bar["pours"]>[Station]>

/** How many glasses stand clean in the rack. */
export const cleanGlasses = ({ glasses = {} }: Bar, { bar }: Config): number =>
  bar.glasses - Object.keys(glasses).length

/** The glasses that a player has in hand, each with its id. */
export const glassesOf = (
  bar: Bar | undefined,
  playerId: string,
): readonly (Glass & Readonly<{ id: string }>)[] =>
  Object.entries(bar?.glasses ?? {}).flatMap(([id, glass]) =>
    glass.at.kind === "carried" && glass.at.by === playerId
      ? [{ id, ...glass }]
      : [],
  )

/** The bar without what there is none of in it. */
const tidied = ({ glasses, pours, ...bar }: Bar): Bar => ({
  ...bar,
  ...(glasses && Object.keys(glasses).length > 0 && { glasses }),
  ...(pours && Object.keys(pours).length > 0 && { pours }),
})

const EMPTY = ({ at }: Glass): Glass => ({ at })

/** The bar with one more glass in the hand of somebody, if there is a clean one. */
const withDrink = (
  bar: Bar,
  drink: Omit<Glass, "at">,
  by: string,
  config: Config,
): Bar => {
  const { glasses = {} } = bar
  const id = Array.from(
    { length: config.bar.glasses },
    (_, i) => `glass-${i + 1}`,
  ).find((each) => !Object.hasOwn(glasses, each))
  if (id === undefined) return bar
  const glass: Glass = { ...drink, at: { kind: "carried", by } }
  return { ...bar, glasses: { ...glasses, [id]: glass } }
}

/** How a beer turns out that has run for so many steps, or null if there is hardly any. */
const beerAfter = (
  steps: number,
  { bar: { tap, drinks } }: Config,
): Omit<Glass, "at"> | null => {
  if (steps < tap.least) return null
  return steps < drinks.beer.workSteps
    ? { drink: "beer", half: true }
    : { drink: "beer" }
}

type State = Pick<GameState, "bar" | "mud" | "step" | "players" | "guests"> &
  Pick<GameState, "playFrom">

/** Somebody has let go of the tap, or it has run for as long as it can. */
const withBeer = (
  world: World,
  state: State,
  { by, steps }: Pour,
  config: Config,
): State => {
  const beer = beerAfter(steps, config)
  if (!beer) return state
  const bar = withDrink(state.bar!, beer, by, config)
  const tap = barStationsIn(world).find(({ id }) => id === "beer")
  const player = state.players.find(({ id }) => id === by)
  if (steps < config.bar.tap.over || !tap || !player) return { ...state, bar }
  // Down to the floor behind the counter, before their feet
  const at = { x: middleOf(tap).x, y: player.place.y }
  const mud = withPatch(state.mud, spillAt(at, state.step, config))
  return { ...state, bar, mud }
}

const withPour = (state: State, id: Station, pour: Pour | null): State => {
  const { [id]: _, ...pours } = state.bar!.pours ?? {}
  void _
  return {
    ...state,
    bar: { ...state.bar!, pours: { ...pours, ...(pour && { [id]: pour }) } },
  }
}

/** One drink after a step, on which somebody works or nobody any more. */
const stepDrink = (
  world: World,
  state: State,
  id: Drink,
  by: string | undefined,
  config: Config,
): State => {
  const { bar } = config
  const pour = state.bar!.pours?.[id]
  if (by === undefined) {
    if (!pour) return state
    if (id === "beer" && !pour.over)
      return withPour(withBeer(world, state, pour, config), id, null)
    const steps = pour.over ? 0 : pour.steps - 1
    return withPour(state, id, steps > 0 ? { ...pour, steps } : null)
  }
  // Another who takes hold of it begins anew.
  const steps = pour?.by === by ? pour.steps + 1 : 1
  if (pour?.over && pour.by === by) return state
  const next = { by, steps }
  const until = id === "beer" ? bar.tap.stops : bar.drinks[id].workSteps
  if (steps < until) return withPour(state, id, next)
  const made =
    id === "beer"
      ? withBeer(world, state, next, config)
      : { ...state, bar: withDrink(state.bar!, { drink: id }, by, config) }
  return withPour(made, id, { ...next, over: true })
}

/** The glass that somebody would wash next: out of the sink first, or out of their hand. */
export const glassToWash = (
  bar: Bar | undefined,
  playerId: string,
): string | undefined => {
  const all = Object.entries(bar?.glasses ?? {})
  const sunk = all.find(([, { at }]) => at.kind === "sink")
  return sunk?.[0] ?? glassesOf(bar, playerId).find(({ drink }) => !drink)?.id
}

const stepWashing = (
  state: State,
  worked: readonly Work[],
  by: string | undefined,
  config: Config,
): State => {
  const pour = state.bar!.pours?.glasses
  if (by === undefined && !pour) return state
  const steps = workAfter(worked, jobIdOf("glasses"), pour?.steps ?? 0)
  const holder = by ?? pour!.by
  if (steps < config.bar.washSteps)
    return withPour(state, "glasses", steps > 0 ? { by: holder, steps } : null)
  const id = glassToWash(state.bar, holder)
  const { [id ?? ""]: _, ...glasses } = state.bar!.glasses ?? {}
  void _
  return withPour(
    { ...state, bar: { ...state.bar!, glasses } },
    ...(["glasses", null] as const),
  )
}

/** Whether somebody drinks at a seat, by its id. */
const isDrunkFrom = (state: State, seat: string) =>
  drinkersIn(state).some(
    (each) => each.seat === seat && each.bar?.until !== undefined,
  )

/** The glasses once who had them has gone, or has drunk up. */
const leftBehind = (world: World, state: State): State => {
  const { glasses = {} } = state.bar!
  const there = whoIsInBar(world, state)
  let isSame = true
  const next: Glasses = Object.fromEntries(
    Object.entries(glasses).map(([id, glass]) => {
      const { at, drink } = glass
      const isGone =
        at.kind === "carried" && !there.some((player) => player.id === at.by)
      const isEmpty =
        at.kind === "seat" &&
        drink !== undefined &&
        !isDrunkFrom(state, at.seat)
      if (!isGone && !isEmpty) return [id, glass]
      isSame = false
      return [id, isGone ? { at: { kind: "sink" as const } } : EMPTY(glass)]
    }),
  )
  return isSame ? state : { ...state, bar: { ...state.bar!, glasses: next } }
}

/** The bar and the floor at the end of a step, given what each player worked on. */
export const stepBarWork = (
  world: World,
  state: State,
  worked: readonly (Work & Readonly<{ by: string }>)[],
  config: Config,
): Partial<Pick<GameState, "bar" | "mud">> => {
  const { bar } = state
  if (!bar) return {}
  const isIdle = !worked.some(({ job }) => job.startsWith("bar-"))
  if (isIdle && !bar.pours && !bar.glasses) return {}
  const byOf = (station: Station) =>
    worked.find(({ job }) => job === jobIdOf(station))?.by
  const left = leftBehind(world, state)
  const made = (["whiskey", "beer", "cocktail"] as const).reduce(
    (now, id) => stepDrink(world, now, id, byOf(id), config),
    left,
  )
  const washed = stepWashing(made, worked, byOf("glasses"), config)
  return washed === state ? {} : { bar: tidied(washed.bar!), mud: washed.mud }
}

/** What a tap does in the bar. */
export type BarTap =
  | Readonly<{ kind: "serveDrink"; guest: string; glass: string }>
  | Readonly<{ kind: "clearGlass"; glass: string }>
  /** Whoever is told that has no more after what they have. */
  | Readonly<{ kind: "lastOne"; guest: string }>
  /** Somebody from the town who has fallen asleep is woken. */
  | Readonly<{ kind: "sendHome"; guest: string }>
  | Readonly<{ kind: "toBarSink" }>

/** A player who tells somebody that it was their last one, or to go home, from the step after this one on. */
export const saysInBar = (
  player: Player,
  { kind }: Readonly<{ kind: "lastOne" | "sendHome" }>,
  step: number,
): Player => ({
  ...player,
  said: {
    choice: kind === "lastOne" ? "lastOne" : "timeToGoHome",
    since: step + 1,
  },
})

/** What a guest says as they get a glass, who has had so many with it. */
const saidOver = ({ half }: Glass, had: number, { bar }: Config): LineId => {
  if (half) return "barHalf"
  if (had >= bar.drunkFrom) return "barDrunk"
  return had >= bar.loud.from ? "barLoud" : "barCheers"
}

/** Somebody who has been told that, and grumbles. */
const cutOff = <T extends Pick<GameState, "guests" | "bar">>(
  state: T,
  id: string,
  step: number,
): T =>
  withDrinker(state, id, ({ wants: _, since: __, ...visit }) => {
    void [_, __]
    if (!visit.had) return null
    return {
      bar: { ...visit, most: visit.had },
      says: { line: "barCutOff", since: step + 1 },
    }
  })

/** What somebody pays for a glass who has waited so many minutes for it, with the tip. */
export const paidFor = (
  { drink, half }: Pick<Glass, "drink" | "half">,
  waited: number,
  /** How many they will have had with this one */
  had: number,
  { bar }: Config,
): number => {
  if (!drink) return 0
  const { price } = bar.drinks[drink]
  if (half) return Math.round(price / 2)
  const tip = bar.tips.find(({ within }) => waited <= within)?.percent ?? 0
  const more = had >= bar.loud.from ? bar.loud.percent : 100
  return price + Math.round((price * tip * more) / 10_000)
}

/** For how many minutes somebody has waited for their drink. */
export const waitedFor = (
  { bar }: Pick<Guest, "bar">,
  step: number,
  { stepsPerDay }: Config,
): number =>
  bar?.since === undefined
    ? 0
    : ((step - bar.since) * MINUTES_PER_DAY) / stepsPerDay

type Tapped = Pick<GameState, "bar" | "guests" | "earned">

/** Hands a drink over, unless somebody settled before them has. */
const serve = <T extends Tapped>(
  state: T,
  { guest: id, glass: glassId }: Extract<BarTap, { kind: "serveDrink" }>,
  before: Pick<GameState, "step" | "playFrom">,
  config: Config,
): T => {
  const who = drinkersIn(state).find((each) => each.id === id)
  const glass = state.bar?.glasses?.[glassId]
  if (!glass?.drink || who?.bar?.wants !== glass.drink) return state
  if (who.seat === undefined) return state
  const had = (who.bar.had ?? 0) + 1
  const now = Math.floor(timeAfter(before, config))
  const until = now + config.bar.drinks[glass.drink].lasts
  const waited = waitedFor(who, before.step, config)
  const pays = paidFor(glass, waited, had, config)
  const at = { kind: "seat", seat: who.seat } as const
  const served = withDrinker(state, id, ({ wants: _, since: __, ...visit }) => {
    void [_, __]
    return {
      bar: { ...visit, had, until },
      says: { line: saidOver(glass, had, config), since: before.step + 1 },
    }
  })
  const bar = served.bar!
  return {
    ...served,
    earned: withEarned(state, pays, todayOf(before, config)),
    bar: { ...bar, glasses: { ...bar.glasses, [glassId]: { ...glass, at } } },
  }
}

/** The state after a tap of a player in the bar, in the step after `before`. */
export const tapBar = <T extends Tapped>(
  state: T,
  tap: BarTap,
  playerId: string,
  before: Pick<GameState, "step" | "playFrom">,
  config: Config,
): T => {
  const { bar } = state
  if (tap.kind === "lastOne") return cutOff(state, tap.guest, before.step)
  if (tap.kind === "sendHome")
    return { ...state, bar: wakeInBar(bar, tap.guest, before.step + 1, config) }
  if (!bar?.glasses) return state
  if (tap.kind === "serveDrink") return serve(state, tap, before, config)
  if (tap.kind === "clearGlass") {
    const glass = bar.glasses[tap.glass]
    if (glass?.at.kind !== "seat") return state
    const taken = { at: { kind: "carried", by: playerId } } as const
    return {
      ...state,
      bar: { ...bar, glasses: { ...bar.glasses, [tap.glass]: taken } },
    }
  }
  const sunk = glassesOf(bar, playerId).map(
    ({ id }) => [id, { at: { kind: "sink" } }] as const,
  )
  return {
    ...state,
    bar: { ...bar, glasses: { ...bar.glasses, ...Object.fromEntries(sunk) } },
  }
}
