import { bedOf, isAsleep, isInBed } from "./beds"
import { isSingerId } from "./choir"
import { minuteOfDayAt, playStepAt } from "./clock"
import type { Config } from "./config"
import type { KindWordId } from "./dialogue"
import type { ChatTap } from "./grumbling"
import type { StallTap } from "./stalling"
import { isOut } from "./outings"
import { isBothered } from "./mice"
import { isInReach, isWithin, nearest } from "./reach"
import { OWNER } from "./shoe"
import type { GameState, Player } from "./state"
import { canTalk } from "./talking"
import { roomAt, type Place, type World } from "./world"
import { bodyOf, isBehindCounter, isInTalk } from "./standing"

/*
 * Something kind that a player says to a guest beside them, with nothing else to
 * do there. It makes no difference to the guest: it isn't talking to them, nor
 * does it stop or disturb them. Players don't say it to each other, as a press
 * that comes too late beside a friend would do it again and again.
 */

/** What a tap next to a guest does when there is nothing else for it to do. */
export type GreetTap = Readonly<{ kind: "greet"; guest: string }>

/**
 * The guest whom a player would say something kind to from here: the nearest in
 * reach, by their bed, or in front of the counter that the player stands behind.
 * Nobody does to one who sleeps, is upset, has more to talk about,
 * or talks to a player, also on the phone.
 */
export const greetTapOf = (
  world: World,
  { guests, players, feud }: GameState,
  from: Place,
  config: Config,
): GreetTap | null => {
  const room = roomAt(world, from)
  const bed = bedOf(world, room)
  const isByBed = bed !== undefined && isInReach(from, bed, config)
  const front = isBehindCounter(world, from) ? world.counter?.front : undefined
  const near = guests.flatMap((guest) => {
    const { id, place, doing } = guest
    // The choir is only drawn as guests: see `withChoir`.
    if (isSingerId(id, config)) return []
    // Who comes by for a shoe is no guest: see shoe.ts.
    if (canTalk(guest, feud) || isInTalk(players, id) || id === OWNER) return []
    // Nobody is seen behind their curtain.
    if (guest.plan === "showers") return []
    if (isOut(guest) || isAsleep(guest) || isBothered(doing)) return []
    if (roomAt(world, place) !== room) return []
    const body = bodyOf(guest, config)
    const isNear =
      isInReach(from, body, config) ||
      (isByBed && isInBed(guest)) ||
      (front !== undefined && isWithin(place, front))
    return isNear ? [{ ...body, id }] : []
  })
  const guest = nearest(from, near)
  return guest ? { kind: "greet", guest: guest.id } : null
}

/** What there is to say now: how it fits the time of day, and then a wish. */
const wordsOfDay = (
  state: GameState,
  config: Config,
): readonly [KindWordId, KindWordId] => {
  const minute = minuteOfDayAt(playStepAt(state), config)
  const { morningFrom, afternoonFrom, eveningFrom } = config.kindWords
  if (minute < morningFrom) return ["goodEvening", "sleepWell"]
  if (minute >= eveningFrom) return ["goodEvening", "haveANiceEvening"]
  const hello = minute < afternoonFrom ? "goodMorning" : "goodAfternoon"
  return [hello, "haveANiceDay"]
}

/** What fits who it is said to: whether they stay, or leave for good. */
const wordsFor = (
  state: GameState,
  tap: GreetTap | ChatTap | StallTap,
  config: Config,
): readonly KindWordId[] => {
  const [hello, wish] = wordsOfDay(state, config)
  // Sally is no guest, nor is the inspector.
  if (tap.kind !== "greet") return [hello, wish]
  const plan = state.guests.find(({ id }) => id === tap.guest)?.plan
  // They have no room here yet.
  if (plan === "comeIn") return [hello, wish]
  const isLeaving = plan === "bringKey" || plan === "leave"
  if (!isLeaving) return [hello, wish, "enjoyYourStay"]
  // They have no bed here any more.
  return wish === "sleepWell"
    ? [hello, "safeTravels"]
    : [hello, wish, "safeTravels"]
}

/**
 * A player who says something kind from the step after this state on, but not
 * what they said the last time. While they are still saying something, they go
 * on with that.
 */
export const greet = (
  state: GameState,
  player: Player,
  tap: GreetTap | ChatTap | StallTap,
  config: Config,
): Player => {
  if (player.said) return player
  const words = wordsFor(state, tap, config).filter(
    (word) => word !== player.lastKindWord,
  )
  // As good as by chance, as nobody presses at a set step
  const choice = words[state.step % words.length]
  return {
    ...player,
    said: { choice, since: state.step + 1 },
    lastKindWord: choice,
  }
}
