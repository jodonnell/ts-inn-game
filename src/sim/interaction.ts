import { bedtimeTapOf, freeBedIn, type BedtimeTap } from "./bedtime"
import { bucketsIn } from "./buckets"
import { bucketTapOf, type BucketTap } from "./bucketTaps"
import { luggageToTakeIn } from "./bringing"
import {
  cartForHeld,
  cartToTakeIn,
  hasCart,
  pushingTapOf,
  type CartTap,
} from "./cart"
import { catsIn, type ShooTap } from "./cat"
import { tellTimeTapOf, type TellTimeTap } from "./clocksBack"
import type { Config } from "./config"
import { askTapOf } from "./confronting"
import { hasKey, kitchenTapsIn, trayOf, type KitchenTap } from "./cooking"
import { hasCup, machineIn, serveTapOf, type CupTap } from "./cups"
import { doorTapOf, farCloseTapOf, type DoorTap } from "./doors"
import { isInFoam } from "./foam"
import { maidIn, type ChatTap } from "./grumbling"
import { isChore, jobsIn, type Job } from "./jobs"
import { giveKeepsakeTapOf, type GiveKeepsakeTap } from "./keepsakes"
import { keyTapAt, type KeyTap } from "./keys"
import { greetTapOf, type GreetTap } from "./kindWords"
import { hasSuitcase } from "./luggage"
import { catchToddlerTapOf, type CatchToddlerTap } from "./toddler"
import { calmTapOf, type CalmTap } from "./mice"
import {
  allCarriedBy,
  canPickUp,
  canToEmptyIn,
  isSmall,
  litterIn,
  placesFor,
  putDownTapOf,
  takeOutTapOf,
  toPickUpIn,
  type LitterTap,
  type EmptyCanTap,
  type PickUpTap,
  type TakeOutTap,
} from "./litter"
import { isOnPhone, phoneTapOf, type PhoneTap } from "./phone"
import { hasBasket, hasRoomFor, isBasketFull, isOpenHanded } from "./loose"
import { isInReach, nearest, nearestInReach } from "./reach"
import { canBeGiven } from "./openRooms"
import { isBooked, isBookedGuestHere } from "./booked"
import { isReservedByWorld } from "./reserved"
import { catchTapOf, isAtBasin, type CatchTap } from "./ring"
import { serveBreakfastTapOf, type ServeTap } from "./serving"
import { ownerTapOf, wardrobeToOpenIn, type ShoeTap } from "./shoe"
import { sorryTapOf, type SorryTap } from "./shoeSorry"
import type { GameState, Player } from "./state"
import { showTeethTapOf, takeTeethTapOf, type TeethTap } from "./teeth"
import { sootheTapOf, type SootheTap } from "./fedUp"
import { hushTapOf, type HushTap } from "./singing"
import { hushFightTapOf, throwTapOf, type SnowTap } from "./snowTaps"
import { holdingTapOf, holdTapOf, type SpareTap } from "./spareBed"
import { keyToGive, talkTapsFrom, turnsAway, type TalkTap } from "./talking"
import {
  hasSheets,
  swapSheetsTapOf,
  isToMake,
  strippedIn,
  toStripIn,
  type NeedsTap,
  type StripTap,
  type SwapSheetsTap,
} from "./linen"
import {
  placesForLaundry,
  stockIn,
  stockLeftIn,
  type LaundryTap,
} from "./laundry"
import {
  bringTapOf,
  hasTowel,
  usedOnRailIn,
  type NeedsTowelsTap,
  type ShelfTap,
  type TakeUsedTap,
  type TowelTap,
} from "./towels"
import { VISITOR } from "./ending"
import { canReachThem, isKeyWanted, visitorTapsFor } from "./visit"
import { middleOf, roomAt, type World } from "./world"
import { keptRoomsOf } from "./freeRooms"
import { isBehindCounter, isInTalkingReach } from "./standing"

/**
 * What a tap does beside something that would go in a basket if it weren't full: nothing, so
 * that all in there isn't put down by mistake.
 */
export type BasketFullTap = Readonly<{
  kind: "basketFull"
  /** What it would do with room for it */
  of: PickUpTap | StripTap | TakeUsedTap | LaundryTap | ShelfTap
}>

/**
 * What a tap does with only other things in a basket at a bin or a big can with a bag to
 * take out, at luggage or at its cart, which all take empty hands: nothing either.
 */
export type NeedsHandsTap = Readonly<{
  kind: "needsHands"
  of: TakeOutTap | EmptyCanTap | PickUpTap | CartTap
}>

/** What a tap would act on. */
export type TapTarget =
  | KeyTap
  | TalkTap
  | LitterTap
  | TowelTap
  | CupTap
  | KitchenTap
  | ServeTap
  | StripTap
  | SwapSheetsTap
  | LaundryTap
  | GiveKeepsakeTap
  | NeedsTap
  | NeedsTowelsTap
  | DoorTap
  | PhoneTap
  | HushTap
  | TellTimeTap
  | SnowTap
  | SootheTap
  | GreetTap
  | CalmTap
  | CatchToddlerTap
  | ChatTap
  | BedtimeTap
  | CartTap
  | BasketFullTap
  | NeedsHandsTap
  | ShooTap
  | CatchTap
  | BucketTap
  | TeethTap
  | SpareTap
  | ShoeTap
  | SorryTap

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
const hooksFor = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
) =>
  Object.entries(world.guestRooms).flatMap(([room, { keySlot }]) => {
    const isHere = keySlot.room === roomAt(world, player.place)
    const tap = isHere ? keyTapAt(state.keys, room, player) : null
    const isKept =
      (isReservedByWorld(world, state, room) && !isKeyWanted(state, config)) ||
      (isBooked(state, room) && !isBookedGuestHere(state))
    const staysThere =
      tap?.kind === "takeKey" &&
      (isKept ||
        hasSuitcase(state, player.id) ||
        trayOf(state, player.id) !== undefined ||
        !canBeGiven(world, state, room, config))
    return tap && !staysThere ? [{ ...keySlot, tap }] : []
  })

/**
 * The guests that a tap would talk to. Who talks already can only give their
 * guest a key, unless they have just turned them away.
 */
const guestsFor = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
) => {
  const { id, place, talk } = player
  const visitor = visitorTapsFor(world, state, player, config)
  const players = state.players.filter((player) => player.id !== id)
  const taps = talkTapsFrom(world, { ...state, players }, place, config)
  if (!talk) return [...taps, ...visitor]
  const kept = keptRoomsOf(world, state)
  const guests = taps.filter(
    ({ tap: { guest } }) =>
      guest === talk.guest &&
      !turnsAway(talk) &&
      keyToGive(state, id, guest, kept) !== null,
  )
  return [...guests, ...visitor]
}

/**
 * Whether a player who talks is beside their guest, across the counter from
 * them, or on the phone with them.
 */
const isByTheirGuest = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
) => {
  if (isOnPhone(player)) return true
  if (player.talk?.guest === VISITOR)
    return canReachThem(world, state, player.place, config)
  const guest = state.guests.find(({ id }) => id === player.talk?.guest)
  return (
    guest !== undefined && isInTalkingReach(world, player.place, guest, config)
  )
}

/**
 * What is in reach of a player with a basket that they can't have with what is in there, if
 * anything: there is no room for it, or it takes empty hands.
 */
const keptBackTapOf = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
): BasketFullTap | NeedsHandsTap | null => {
  if (!hasBasket(player) || !isOpenHanded(state, player)) return null
  const { place } = player
  const room = roomAt(world, place)
  const { bin } = world.rooms[room]
  const bag = takeOutTapOf(world, state, place, config)
  const bags = [
    ...(bin && bag ? [{ ...bin, tap: bag }] : []),
    ...canToEmptyIn(world, state, room),
    ...[
      ...luggageToTakeIn(world, state, room, player.id, config),
      ...bucketsIn(world, state, room, config),
    ].map(({ id, ...at }) => ({
      ...at,
      tap: { kind: "pickUp", id } as const,
    })),
    ...cartToTakeIn(world, state, room, config),
  ].map(({ tap, ...at }) => ({
    ...at,
    tap: { kind: "needsHands", of: tap } as const,
  }))
  if (!isBasketFull(state, player, config))
    return nearestInReach(place, bags, config)?.tap ?? null
  const left = [
    ...litterIn(world, state, room, config)
      .filter(({ id }) => isSmall(state, id))
      .map((lying) => ({
        ...lying,
        tap: { kind: "pickUp", id: lying.id } as const,
      })),
    ...toStripIn(world, state, room),
    ...usedOnRailIn(world, state, room),
    ...stockLeftIn(world, state, room, config),
  ].map(({ tap, ...at }) => ({
    ...at,
    tap: { kind: "basketFull", of: tap } as const,
  }))
  return nearestInReach(place, [...left, ...bags], config)?.tap ?? null
}

/**
 * The phone goes ahead of all else while it rings, as that is soon over, and
 * also behind the counter. There a tap is otherwise only for guests, whether or
 * not there is one to talk to, so a press that comes too late never does
 * something else. Only snowballs fly over it.
 *
 * Next is a toddler on the run, who is out of reach again in no time, whatever is in hand.
 *
 * Then things on the floor go ahead, also with a key in hand: they are in hand
 * after one press, so they never hide anything for long. With something in hand,
 * nothing on the floor is for a tap, but for towels beside sheets or the other way
 * round, and where it goes goes ahead instead: a bed
 * for the pillow, a rail for the towels, a wardrobe or desk for what a
 * guest forgot, a bin for rubbish, the big bin in the
 * street or the big can in the closet for a bag, the washer or the dryer
 * there for sheets and towels, a rail without any for clean ones, and whoever wants it for a towel from the closet, a coffee, a breakfast, clean sheets or what they gave away. A full bin does
 * too, and a stripped bed, such a rail or the shelves with what isn't clean in hand, though they take nothing, so that
 * nothing is put down beside them by
 * mistake. So does a leak in the roof or the street with a bucket in hand.
 *
 * Then come the rack, guests, and one who sings, doesn't know the time, or is to be asked about
 * what is missing, who has soon walked on, and so hides no door for long. Then doors with the shelves of the closet, its machines, its big can and the coffee
 * machine, all of the kitchen, in the evening the bed that players sleep in, one with the cat on it, and Sally with
 * empty hands: the nearest of them. Last with empty hands comes a snowball to throw back. What is in hand is put down when there is nothing else to tap, all of it
 * at once, but not beside something that a full basket has no room for, nor beside a bag
 * that takes empty hands, if it is in a basket.
 *
 * Who has a basket takes one thing after another until it is full, and has each of them go
 * where it goes: the nearest place that is for any of them, for all that goes there at once.
 */
const tapTarget = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
): TapTarget | null => {
  const { place } = player
  const hasTray = trayOf(state, player.id) !== undefined
  const phone = hasTray ? null : phoneTapOf(world, state, place, config)
  if (phone) return phone
  const room = roomAt(world, place)
  const guest = nearest(place, guestsFor(world, state, player, config))
  const isPushing = hasCart(state, player.id)
  const tell = player.talk ? null : tellTimeTapOf(world, state, place, config)
  const hush =
    sootheTapOf(world, state, place, config) ??
    hushTapOf(world, state, place, config)
  const all = allCarriedBy(state, player.id)
  const isEmpty = all.length === 0 && !isPushing
  const hasTeeth = state.seance?.teeth.by === player.id
  const thrown =
    isEmpty && !hasTeeth ? throwTapOf(world, state, player, config) : null
  if (isBehindCounter(world, place)) return guest?.tap ?? hush ?? tell ?? thrown
  // Both hands are needed for them, as they bite.
  if (hasTeeth) {
    const show = showTeethTapOf(world, state, place, config)
    if (show) return show
    const doors = world.rooms[room].doors.flatMap((door) => {
      const tap = doorTapOf(world, door, state, config)
      return tap ? [{ ...door, tap }] : []
    })
    return nearestInReach(place, doors, config)?.tap ?? null
  }
  const caught = catchToddlerTapOf(world, state, place, config)
  if (caught) return caught
  const isOpen = isOpenHanded(state, player) && !isPushing
  if (isPushing) {
    const push = pushingTapOf(world, state, player, config)
    if (push) return push
  }
  const teeth = isEmpty ? takeTeethTapOf(world, state, place, config) : null
  if (teeth) return teeth
  const spare = isEmpty && holdTapOf(world, state, player, config)
  if (spare) return spare
  const owner = ownerTapOf(world, state, player, config)
  if (owner?.kind === "giveShoe") return owner
  const sorry = sorryTapOf(world, state, player, config)
  if (sorry) return sorry
  const givesBack = giveKeepsakeTapOf(world, state, player, config)
  if (givesBack) return givesBack
  if (hasTray) {
    const serve = serveBreakfastTapOf(world, state, place, player.id, config)
    if (serve) return serve
  }
  if (hasCup(state, player.id)) {
    const serve = serveTapOf(world, state, place, config)
    if (serve) return serve
  }
  if (hasTowel(state, player.id)) {
    const bring = bringTapOf(world, state, place, config)
    if (bring) return bring
  }
  if (hasSheets(state, player.id)) {
    const swap = swapSheetsTapOf(world, state, place, config)
    if (swap) return swap
  }
  const lying = [
    ...toPickUpIn(world, state, room, config),
    ...luggageToTakeIn(world, state, room, player.id, config),
  ].filter(
    (each) =>
      !isPushing &&
      canPickUp(state, each.id, player, config) &&
      !(Object.hasOwn(state.trays, each.id) && hasKey(state, player.id)) &&
      !isInFoam(world, state, middleOf(each)),
  )
  const thing = nearestInReach(place, lying, config)
  if (thing) return { kind: "pickUp", id: thing.id }
  const { bin } = world.rooms[room]
  const bag = isEmpty ? takeOutTapOf(world, state, place, config) : null
  const hasRoom = (kind: "linen" | "towels") =>
    !isPushing && hasRoomFor(state, kind, player, config)
  // Of two at the same place, what is in hand goes first.
  const places = [
    ...all.flatMap((id) => [
      ...placesFor(world, state, id, room, config),
      ...cartForHeld(world, state, id, room, config),
    ]),
    ...(bin && bag ? [{ ...bin, tap: bag }] : []),
    ...(isEmpty ? wardrobeToOpenIn(world, state, room) : []),
    ...(hasRoom("linen") ? toStripIn(world, state, room) : []),
    ...(hasRoom("towels") ? usedOnRailIn(world, state, room) : []),
    ...(isOpen && !isEmpty
      ? placesForLaundry(world, state, player, room, config)
      : []),
  ]
  const back = nearestInReach(place, places, config)
  if (back) return back.tap
  const bucket = bucketTapOf(world, state, player, config)
  if (bucket) return bucket
  const hook = nearestInReach(
    place,
    hooksFor(world, state, player, config),
    config,
  )
  if (hook) return hook.tap
  if (guest) return guest.tap
  if (hush) return hush
  if (tell) return tell
  const quieten = hushFightTapOf(world, state, place, config)
  if (quieten) return quieten
  if (owner) return owner
  const ask = askTapOf(world, state, player, config)
  if (ask) return ask
  const doors = world.rooms[room].doors.flatMap((door) => {
    const tap = doorTapOf(world, door, state, config)
    return tap ? [{ ...door, tap }] : []
  })
  const stock = isOpen ? stockIn(world, state, player, room, config) : []
  const can = isEmpty ? canToEmptyIn(world, state, room) : []
  const isAnyCup = all.some((id) => Object.hasOwn(state.cups, id))
  const machine =
    isEmpty || isAnyCup ? machineIn(world, state, room, player.id, config) : []
  const inKitchen =
    isEmpty || hasTray
      ? kitchenTapsIn(world, state, room, player.id, config)
      : []
  const bed = freeBedIn(world, state, room)
  const goToBed = bedtimeTapOf(world, state, place, config)
  const beds = bed && goToBed ? [{ ...bed, tap: goToBed }] : []
  const sally =
    isEmpty && !player.talk ? maidIn(world, state, room, config) : []
  const cart = isEmpty ? cartToTakeIn(world, state, room, config) : []
  const cats = catsIn(world, state, room)
  const near = [
    ...[...doors, ...stock, ...can, ...machine, ...inKitchen],
    ...[...beds, ...sally, ...cart, ...cats],
  ]
  const there = nearestInReach(place, near, config)
  if (there) return there.tap
  if (thrown) return thrown
  // Beside the guest who talks to them, a press is to answer.
  if (isEmpty || isByTheirGuest(world, state, player, config)) return null
  // Nor is linen dropped by who is about to make a bed with it.
  if (isToMake(world, state, player, room, config)) return null
  if (isPushing) return { kind: "leaveCart" }
  return (
    keptBackTapOf(world, state, player, config) ??
    putDownTapOf(world, state, all)
  )
}

/** Whether a player is up, and has a hand free of reading, of the scene and of their bum. */
export const canAct = (
  { playFrom }: Pick<GameState, "playFrom">,
  { reads, inBed, bitten }: Player,
) => reads === undefined && inBed === undefined && !bitten && playFrom !== null

/** What interact does for who has a tray in hand: they work on nothing. */
const withBothHandsFull = (tap: TapTarget | null): Interactions => ({
  ...{ tap, hold: null },
})

/**
 * The one answer to what interact does for a player, from where they stand.
 * The rules act on it and the hint tells it, so they agree for the same
 * state and place. A press is answered after that step's walk, which can give
 * a different answer from the hint the player last got. While they talk,
 * it does all of this too, and answers only where it has nothing else to do:
 * see `answersWithInteract`. Who has hold of the spare bed only opens doors, or lets go of it.
 * With the report
 * open it only closes that: see report.ts. With nothing at all to tap or hold,
 * they say something kind to a guest beside them, see kindWords.ts, or calm one down
 * who is in a panic, see mice.ts. After that, but
 * before what is in hand is put down, comes an open door a bit further off, to close
 * it, though not from behind the counter. During the opening scene interact only asks
 * to skip that: see scene.ts.
 *
 * A ring that has come up is caught ahead of all else, and its basin is plunged from further
 * away than other jobs are done: see ring.ts.
 *
 * A bathroom under water is drained from anywhere in it, ahead of other jobs there: see
 * flood.ts.
 *
 * A washer that foams is stopped ahead of mopping up around it: see foam.ts.
 *
 * A tray takes both hands, so that its bearer takes no key or call, and works on nothing.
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
  // It is only up for a moment, so nothing else gets in the way of that press.
  const caught = catchTapOf(world, state, player.place, config)
  if (caught) return { tap: caught, hold: null }
  const letsGo = holdingTapOf(world, state, player, config)
  if (letsGo) return { tap: letsGo, hold: null }
  const tap = tapTarget(world, state, player, config)
  if (trayOf(state, player.id)) return withBothHandsFull(tap)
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
  const flood = jobs.find(({ floods }) => floods)
  const [chore, near] = [true, false].map((isOne) =>
    nearest(
      player.place,
      jobs.filter(
        (job) =>
          isChore(job) === isOne &&
          (job.type === "ring" ? isAtBasin : isInReach)(
            ...([player.place, job, config] as const),
          ),
      ),
    ),
  )
  // Mopping around it is for nothing while it runs.
  const washer = nearestInReach(
    player.place,
    jobs.filter(({ type }) => type === "washer"),
    config,
  )
  const needed = flood ?? washer ?? near
  if (needed) return { tap, hold: needed }
  const isLast =
    tap !== null &&
    ["putDown", "leaveCart", "basketFull", "needsHands"].includes(tap.kind)
  if (tap && !isLast) return { tap, hold: null }
  // Beside the guest who talks to them, a press is to answer.
  if (isByTheirGuest(world, state, player, config)) return { tap, hold: null }
  const hold = chore ?? null
  const greet =
    tap || player.talk
      ? null
      : (calmTapOf(world, state, player.place, config) ??
        greetTapOf(world, state, player.place, config))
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
