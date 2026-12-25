import { saidAside } from "./aside"
import { timeOf, stepsIn } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { nearestInReach } from "./reach"
import { shared, replaced, withChanged } from "./shared"
import type { GameState, Guest, Player } from "./state"
import { lineSteps, withoutSaid } from "./speech"
import {
  bodyOf,
  isAcrossCounter,
  isBehindCounter,
  isTalkedTo,
} from "./standing"
import { seatWith } from "./seats"
import { isStormedIn } from "./storm"
import { roomAt, type Place, type World } from "./world"

/*
 * How those who are kept indoors by a storm, see stormIn.ts, get fed up in the lobby:
 * sooner if they have to stand. A coffee cheers them up, whoever they are, for as long
 * as they drink it and a while after. If it gets to be too much for one of them, all
 * who have about had enough go to the desk to complain together. A player can talk them
 * down one at a time, but they are soon back without a coffee. If nobody does, they give
 * up after a while: who stays here minds, and the others go out in the rain.
 */

/** What they say as they are getting there, and once more. */
const MUTTERS = [
  "readFireNotice",
  "coffeeWouldHelp",
] as const satisfies readonly LineId[]
/** What they shout at the desk, in this order, but never what another shouts then. */
export const PROTESTS = [
  ...(["countedTheBoards", "wantsAnotherSky", "heardOfHisBoat"] as const),
  ...(["socksAreLouder", "saidJustAShower"] as const),
] as const satisfies readonly LineId[]
const REPLIES = [
  "beFirmWithIt",
  "wouldRatherBeWet",
  "angryInRoom",
] as const satisfies readonly LineId[]
/** All that they say of it. */
export const OF_STORM: readonly LineId[] = [...MUTTERS, ...PROTESTS, ...REPLIES]

/** Whether somebody complains of it at the desk, or is on their way there. */
export const isInProtest = ({ plan }: Pick<Guest, "plan">): boolean =>
  plan === "toProtest" || plan === "protest"

const isAround = ({ plan }: Guest) => plan === "sit" || plan === "stand"

/** How fed up somebody can be: they go to the desk then. */
export const mostFedUp = (config: Config): number =>
  stepsIn(config.stormIn.fedUp.after, config)

/** And from when on they come along with somebody who does. */
const joinsFrom = (config: Config) => Math.floor(mostFedUp(config) / 2)

const cheeredUp = ({ fedUp: _, ...guest }: Guest): Guest => {
  void _
  return guest
}

/** Somebody in the lobby after another step of it. */
const growFedUp = (guest: Guest, step: number, config: Config): Guest => {
  if (!isAround(guest) || guest.shift) return guest
  if (guest.cup !== undefined)
    return guest.fedUp === undefined ? guest : cheeredUp(guest)
  const before = guest.fedUp ?? 0
  const more = guest.plan === "stand" ? config.stormIn.fedUp.standing : 1
  const most = mostFedUp(config)
  const fedUp = Math.min(most, before + more)
  const passes = (level: number) => before < level && fedUp >= level
  const at = MUTTERS.findIndex((_, i) =>
    passes(Math.floor((most * (2 + i)) / (3 + i))),
  )
  return {
    ...{ ...guest, fedUp },
    ...(at >= 0 && { says: { line: MUTTERS[at], since: step } }),
  }
}

/** Somebody who goes to the desk to complain. Their seat stays theirs. */
const setOff = (
  world: World,
  { doing: _, busyUntil: __, fedUp: ___, ...guest }: Guest,
  now: number,
  config: Config,
): Guest => {
  // They have had enough, and say so.
  void [_, __, ___]
  return {
    ...{ ...guest, plan: "toProtest" },
    place: seatWith(world, guest.seat)?.beside ?? guest.place,
    busyUntil: Math.floor(now) + config.stormIn.fedUp.lasts,
  }
}

/** Somebody who has complained in vain. */
const giveUp = (guest: Guest, step: number): Guest => {
  const { seat: _, busyUntil: __, ...others } = cheeredUp(guest)
  void [_, __]
  if (guest.shelters) {
    const says = { line: "wouldRatherBeWet", since: step } as const
    return { ...others, plan: "leave", says }
  }
  const says = { line: "angryInRoom", since: step } as const
  return { ...others, plan: "goUp", doing: "toBed", coopedUp: true, says }
}

/** What somebody at the desk shouts next, once they have said the last and got their breath. */
const shoutOn = (
  guests: readonly Guest[],
  guest: Guest,
  step: number,
  config: Config,
): Guest => {
  const { says } = guest
  const at = PROTESTS.findIndex((line) => line === says?.line)
  const breath = at >= 0 ? config.quarrel.breathSteps : 0
  if (says && step < says.since + lineSteps(says.line, config) + breath)
    return guest
  const inTurn = PROTESTS.map(
    (_, turn) => PROTESTS[(at + 1 + turn) % PROTESTS.length],
  )
  const isFree = (line: LineId) =>
    !guests.some((each) => each !== guest && each.says?.line === line)
  const line = inTurn.find(isFree) ?? inTurn[0]
  return { ...guest, says: { line, since: step } }
}

type Around = Pick<
  GameState,
  "step" | "playFrom" | "players" | "guests" | "stormIn"
>

/** The guests by this step, all of whom may be more fed up, or do something about it. */
export const stepFedUp = (
  world: World,
  state: Around,
  config: Config,
): GameState["guests"] => {
  const { step, guests, players, stormIn } = state
  // On nearly all days there is nothing to go through them for.
  if (
    !stormIn &&
    !guests.some(
      ({ fedUp, says }) => fedUp || (says && OF_STORM.includes(says.line)),
    )
  )
    return guests
  const now = timeOf(state, config)
  const quiet = guests.map((guest) =>
    guest.plan === "protest"
      ? guest
      : withoutSaid(guest, OF_STORM, step, config),
  )
  if (!isStormedIn(state, now))
    return shared(
      guests,
      quiet.map((guest) => {
        if (!isInProtest(guest) || guest.through || guest.shelters)
          return guest.fedUp === undefined || isInProtest(guest)
            ? guest
            : cheeredUp(guest)
        const { seat: _, busyUntil: __, ...others } = cheeredUp(guest)
        void [_, __]
        return { ...others, plan: "goUp", doing: "toBed" }
      }),
    )
  const grown = quiet.map((guest) => growFedUp(guest, step, config))
  const isOn = grown.some(
    (guest) =>
      isInProtest(guest) ||
      (isAround(guest) && guest.fedUp === mostFedUp(config)),
  )
  const next = grown.map((guest): Guest => {
    const { busyUntil = Infinity, fedUp = 0 } = guest
    if (isInProtest(guest) && now >= busyUntil) return giveUp(guest, step)
    const joins = isOn && isAround(guest) && fedUp >= joinsFrom(config)
    return joins && !guest.bitten ? setOff(world, guest, now, config) : guest
  })
  return shared(
    guests,
    next.reduce<GameState["guests"]>(
      (all, guest) =>
        guest.plan === "protest" && !isTalkedTo(players, guest.id)
          ? replaced(all, guest, shoutOn(all, guest, step, config))
          : all,
      next,
    ),
  )
}

/** What a tap by somebody who complains does: it talks them down. */
export type SootheTap = Readonly<{ kind: "soothe"; guest: string }>

/** The one of those at the desk whom a player would talk down from here. */
export const sootheTapOf = (
  world: World,
  { guests }: Pick<GameState, "guests">,
  from: Place,
  config: Config,
): SootheTap | null => {
  const there = guests
    .filter(({ plan }) => plan === "protest")
    .filter(({ place }) => roomAt(world, place) === roomAt(world, from))
    .map((guest) => ({ ...bodyOf(guest, config), guest }))
  const near =
    nearestInReach(from, there, config)?.guest ??
    (isBehindCounter(world, from)
      ? there.find(({ guest }) => isAcrossCounter(world, guest.place))?.guest
      : undefined)
  return near ? { kind: "soothe", guest: near.id } : null
}

/** A player who does so, from the step after this one on. */
export const saysSoothing = (player: Player, step: number): Player =>
  saidAside(player, "willTellTheWeather", step + 1)

/** Somebody who goes back from the desk to the seat they had. */
const goBack = (guest: Guest): Guest => {
  if (!isInProtest(guest)) return guest
  const { busyUntil: _, ...others } = guest
  void _
  return { ...others, plan: "goSit" }
}

/** The guests once a player has talked one of them down, from this step on. */
export const soothe = (
  guests: GameState["guests"],
  { guest: id }: SootheTap,
  since: number,
  config: Config,
): GameState["guests"] =>
  shared(
    guests,
    withChanged(guests, id, (guest) =>
      isInProtest(guest)
        ? {
            ...goBack(guest),
            fedUp: Math.floor(mostFedUp(config) / 3),
            says: { line: "beFirmWithIt", since },
          }
        : guest,
    ),
  )

type Now = Pick<GameState, "step" | "playFrom" | "stormIn">

/**
 * Whether somebody would take a coffee from whoever brings one, though they haven't asked:
 * on a day like this everybody who is down in the lobby does.
 */
export const isGladOfCoffee = (
  guest: Guest,
  state: Now,
  config: Config,
): boolean =>
  (isAround(guest) || isInProtest(guest)) &&
  guest.cup === undefined &&
  !guest.shift &&
  !guest.through &&
  isStormedIn(state, timeOf(state, config))

/** Somebody who has got one so. Who never drinks any does today. */
export const cheerUp = (
  guest: Guest,
  { step }: Now,
  now: number,
  config: Config,
): Guest => {
  const at = Math.floor(now)
  const { rises } = guest.craving ?? { rises: config.coffee.rises.from }
  return {
    ...goBack(cheeredUp(guest)),
    craving: { level: 0, at, rises },
    cup: at + config.stormIn.fedUp.coffeeLasts,
    says: { line: "getsCoffee", since: step + 1 },
  }
}
