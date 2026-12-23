import { bedtimeTapOf, freeBedIn, type BedtimeTap } from "./bedtime"
import type { Config } from "./config"
import { hasCup, machineIn, serveTapOf, type CupTap } from "./cups"
import { doorTapOf, farCloseTapOf, type DoorTap } from "./doors"
import { isChore, jobsIn, type Job } from "./jobs"
import { keyTapAt, type KeyTap } from "./keys"
import { greetTapOf, type GreetTap } from "./kindWords"
import {
  canToEmptyIn,
  carriedBy,
  litterIn,
  placesFor,
  putDownTapOf,
  takeOutTapOf,
  type LitterTap,
} from "./litter"
import { isOnPhone, phoneTapOf, type PhoneTap } from "./phone"
import { nearest, nearestInReach } from "./reach"
import type { GameState, Player } from "./state"
import { hushTapOf, type HushTap } from "./singing"
import {
  isBehindCounter,
  isInTalkingReach,
  keyToGive,
  talkTapsFrom,
  turnsAway,
  type TalkTap,
} from "./talking"
import {
  hasSheets,
  isToMake,
  strippedIn,
  toStripIn,
  type NeedsTap,
  type StripTap,
  type SwapTap,
} from "./linen"
import { bringTapOf, hasTowel, shelvesIn, type TowelTap } from "./towels"
import { roomAt, type World } from "./world"

/** What a tap would act on. */
export type TapTarget =
  | KeyTap
  | TalkTap
  | LitterTap
  | TowelTap
  | CupTap
  | StripTap
  | SwapTap
  | NeedsTap
  | DoorTap
  | PhoneTap
  | HushTap
  | GreetTap
  | BedtimeTap

/**
 * What interact would do for one player. A tap and a hold are answered apart,
 * so something to clean never hides something to tap.
 */
export type Interactions = Readonly<{
  tap: TapTarget | null
  /** The job that holding would work on. */
  hold: Job | null
}>

/** The hooks in a player's room where their tap would do something, and what. */
const hooksFor = (world: World, state: GameState, { id, place }: Player) =>
  Object.entries(world.guestRooms).flatMap(([room, { keySlot }]) => {
    const isHere = keySlot.room === roomAt(world, place)
    const tap = isHere ? keyTapAt(state.keys, room, id) : null
    return tap ? [{ ...keySlot, tap }] : []
  })

/**
 * The guests that a tap would talk to. Who talks already can only give their
 * guest a key, unless they have just turned them away.
 */
const guestsFor = (
  world: World,
  state: GameState,
  { id, place, talk }: Player,
  config: Config,
) => {
  const players = state.players.filter((player) => player.id !== id)
  const taps = talkTapsFrom(world, { ...state, players }, place, config)
  if (!talk) return taps
  return taps.filter(
    ({ tap: { guest } }) =>
      guest === talk.guest &&
      !turnsAway(talk) &&
      keyToGive(state, id, guest) !== null,
  )
}

/**
 * Whether a player who talks is beside their guest, across the counter from
 * them, or on the phone with them.
 */
const isByTheirGuest = (
  world: World,
  { guests }: GameState,
  player: Player,
  config: Config,
) => {
  if (isOnPhone(player)) return true
  const guest = guests.find(({ id }) => id === player.talk?.guest)
  return (
    guest !== undefined && isInTalkingReach(world, player.place, guest, config)
  )
}

/**
 * The phone goes ahead of all else while it rings, as that is soon over, and
 * also behind the counter. There a tap is otherwise only for guests, whether or
 * not there is one to talk to, so a press that comes too late never does
 * something else.
 *
 * Then things on the floor go ahead, also with a key in hand: they are in hand
 * after one press, so they never hide anything for long. With something in hand,
 * nothing on the floor is for a tap, and where it goes goes ahead instead: a bed
 * for the pillow, a rail for the towels, a wardrobe or desk for what a
 * guest forgot, a bin for rubbish, the big bin in the
 * street or the big can in the closet for a bag, the shelves of the closet for used
 * linen, and whoever wants it for a towel from the closet or a coffee. A full bin does
 * too, and a stripped bed with used linen in hand, though they take nothing, so that
 * nothing is put down beside them by
 * mistake.
 *
 * Then come the rack, guests, and one who sings, who has soon walked on, and so
 * hides no door for long. Then doors with the shelves of the closet, its big can and the coffee
 * machine, and in the evening the bed that players sleep in. What is in hand is put
 * down when there is nothing else to tap.
 */
const tapTarget = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
): TapTarget | null => {
  const { place } = player
  const phone = phoneTapOf(world, state, place, config)
  if (phone) return phone
  const room = roomAt(world, place)
  const guest = nearest(place, guestsFor(world, state, player, config))
  const hush = hushTapOf(world, state, place, config)
  if (isBehindCounter(world, place)) return guest?.tap ?? hush
  const held = carriedBy(state, player.id)
  const isTowel = hasTowel(state, player.id)
  const isCup = hasCup(state, player.id)
  if (isCup) {
    const serve = serveTapOf(world, state, place, config)
    if (serve) return serve
  } else if (isTowel) {
    const bring = bringTapOf(world, state, place, config)
    if (bring) return bring
  } else if (held === undefined) {
    const lying = litterIn(world, state, room, config)
    const thing = nearestInReach(place, lying, config)
    if (thing) return { kind: "pickUp", id: thing.id }
    const { bin } = world.rooms[room]
    const bag = takeOutTapOf(world, state, place, config)
    const toEmpty = [
      ...(bin && bag ? [{ ...bin, tap: bag }] : []),
      ...toStripIn(world, state, room),
    ]
    const full = nearestInReach(place, toEmpty, config)
    if (full) return full.tap
  } else {
    const places = placesFor(world, state, held, room, config)
    const back = nearestInReach(place, places, config)
    if (back) return back.tap
  }
  const hook = nearestInReach(place, hooksFor(world, state, player), config)
  if (hook) return hook.tap
  if (guest) return guest.tap
  if (hush) return hush
  const doors = world.rooms[room].doors.flatMap((door) => {
    const tap = doorTapOf(door, state, config)
    return tap ? [{ ...door, tap }] : []
  })
  const shelves =
    held === undefined || isTowel
      ? shelvesIn(world, state, room, player, config)
      : []
  const can = held === undefined ? canToEmptyIn(world, state, room) : []
  const isAnyCup = held !== undefined && Object.hasOwn(state.cups, held)
  const machine =
    held === undefined || isAnyCup
      ? machineIn(world, state, room, player.id, config)
      : []
  const bed = freeBedIn(world, state, room)
  const goToBed = bedtimeTapOf(world, state, place, config)
  const beds = bed && goToBed ? [{ ...bed, tap: goToBed }] : []
  const near = [...doors, ...shelves, ...can, ...machine, ...beds]
  const there = nearestInReach(place, near, config)
  if (there) return there.tap
  // Beside the guest who talks to them, a press is to answer.
  if (held === undefined || isByTheirGuest(world, state, player, config))
    return null
  // Nor is linen dropped by who is about to make a bed with it.
  if (isToMake(world, state, player, room, config)) return null
  return putDownTapOf(world, state, held)
}

/** Whether a player is up, and has a hand free of reading and of the scene. */
export const canAct = (
  { playFrom }: Pick<GameState, "playFrom">,
  { reads, inBed }: Player,
) => reads === undefined && inBed === undefined && playFrom !== null

/**
 * The one answer to what interact does for a player, from where they stand.
 * The rules act on it and the hint tells it, so they agree for the same
 * state and place. A press is answered after that step's walk, which can give
 * a different answer from the hint the player last got. While they talk,
 * it does all of this too, and answers only where it has nothing else to do:
 * see `answersWithInteract`. With the report
 * open it only closes that: see report.ts. With nothing at all to tap or hold,
 * they say something kind to a guest beside them: see kindWords.ts. After that, but
 * before what is in hand is put down, comes an open door a bit further off, to close
 * it, though not from behind the counter. During the opening scene interact only asks
 * to skip that: see scene.ts.
 *
 * There is a cobweb nearly everywhere, so sweeping comes last: only with no other job in
 * reach, and nothing to tap but a door a bit further off, or to put down what is in hand.
 */
export const interactionsOf = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
): Interactions => {
  if (!canAct(state, player)) return { tap: null, hold: null }
  const tap = tapTarget(world, state, player, config)
  // The stove stands beside the rack, where a key is to be had at once.
  const isAtHook = tap?.kind === "takeKey" || tap?.kind === "returnKey"
  const room = roomAt(world, player.place)
  const lacksSheets = hasSheets(state, player.id)
    ? []
    : strippedIn(world, state, room).map(({ id }) => id)
  const jobs = jobsIn(world, state, room, config).filter(
    ({ id, type }) =>
      !(isAtHook && type === "fire") && !lacksSheets.includes(id),
  )
  const [chore, needed] = [true, false].map((isOne) =>
    nearestInReach(
      player.place,
      jobs.filter((job) => isChore(job) === isOne),
      config,
    ),
  )
  if (needed) return { tap, hold: needed }
  if (tap && tap.kind !== "putDown") return { tap, hold: null }
  // Beside the guest who talks to them, a press is to answer.
  if (isByTheirGuest(world, state, player, config)) return { tap, hold: null }
  const hold = chore ?? null
  const greet =
    tap || player.talk ? null : greetTapOf(world, state, player.place, config)
  const close = isBehindCounter(world, player.place)
    ? null
    : farCloseTapOf(world, state, player.place, config)
  return { tap: greet ?? close ?? tap, hold }
}

/**
 * Whether interact picks an answer for a player who talks: beside their guest,
 * with nothing else there to use. So it never answers instead of opening a door.
 */
export const answersWithInteract = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
): boolean => {
  if (!isByTheirGuest(world, state, player, config)) return false
  const { tap, hold } = interactionsOf(world, state, player, config)
  return !tap && !hold
}
