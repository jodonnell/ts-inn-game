import { barUseOf } from "./barUse"
import { glassesOf, type BarTap } from "./barWork"
import { silenceTapOf, type SilenceTap } from "./alarmClocks"
import { lampTapOf, type LampTap } from "./bats"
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
import { areHandsFull, hasKey, kitchenTapsIn, type KitchenTap } from "./cooking"
import { askTapOf } from "./confronting"
import { hasCup, machineIn, serveTapOf, type CupTap } from "./cups"
import { coaxTapOf, type CoaxTap } from "./choir"
import { dogIn, letGoTapOf, type DogTap } from "./dog"
import { doorTapOf, farCloseTapOf, type DoorTap } from "./doors"
import { deskForEggs, deskOf, eggsIn, eggTapOf, type EggTap } from "./eggs"
import { isInFoam } from "./foam"
import { maidIn, type ChatTap } from "./grumbling"
import { scareTapOf, type ScareTap } from "./hiccups"
import { isChore, jobsIn, type Job } from "./jobs"
import {
  giveThingTapOf,
  placesForThing,
  wardrobeWithThing,
  type ThingTap,
} from "./stories/things"
import { boardTapOf, type BoardTap } from "./stories/board"
import { cardTapOf, type CardTap } from "./stories/card"
import { withCast } from "./stories/cast"
import { withStaff } from "./stories/staff"
import { giveKeepsakeTapOf, type GiveKeepsakeTap } from "./keepsakes"
import { keyCarriedBy, type KeyTap } from "./keys"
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
  oldKeysIn,
  placesFor,
  putDownTapOf,
  takeOutTapOf,
  toPickUpIn,
  type LitterTap,
  type EmptyCanTap,
  type PickUpTap,
  type TakeOutTap,
} from "./litter"
import { lockTapOf, type LockTap } from "./lockedIn"
import { isOnPhone, phoneTapOf, type PhoneTap } from "./phone"
import { hasBasket, hasRoomFor, isBasketFull, isOpenHanded } from "./loose"
import { isInReach, isNear, nearest, nearestInReach } from "./reach"
import { canBeGiven } from "./openRooms"
import { isBooked, isBookedGuestHere } from "./booked"
import { isReservedByWorld } from "./reserved"
import { serveBreakfastTapOf, type ServeTap } from "./serving"
import { isAwaited } from "./reservation"
import { catchTapOf, isAtBasin, type CatchTap } from "./ring"
import { childTapOf, type ChildTap } from "./mothersBox"
import { catchEaterTapOf } from "./cheese"
import { bobTapOf, knockTapOf, type BobTap } from "./bob"
import { waiterTapOf, type WaiterTap } from "./otherLobby"
import { ownerTapOf, wardrobeToOpenIn, type ShoeTap } from "./shoe"
import { sorryTapOf, type SorryTap } from "./shoeSorry"
import type { GameState, Player } from "./state"
import { showTeethTapOf, takeTeethTapOf, type TeethTap } from "./teeth"
import { sootheTapOf, type SootheTap } from "./fedUp"
import { hushTapOf, type HushTap } from "./singing"
import { withTown } from "./townSeen"
import { partyTapOf, type PartyTap } from "./surpriseParty"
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
import { stallTapOf, type StallTap } from "./stalling"
import { stuckDoorIn, type StuckDoorTap } from "./stuckDoor"
import { VISITOR } from "./ending"
import { flipSignTapOf, type FlipSignTap } from "./vacancy"
import { toSearchIn, type SearchTap } from "./vanished"
import { valuerIn, type ShowRoundTap } from "./valuer"
import {
  canReachThem,
  hasTheirKey,
  isKeyWanted,
  visitorTapsFor,
  waitsAt,
} from "./visit"
import { weddingTapOf, type WeddingTap } from "./wedding"
import { isOn, middleOf, roomAt, type World, type Place } from "./world"
import { keptRoomsOf } from "./freeRooms"
import { hasKeyFor, isRightBefore, whoGetsKey } from "./whoseKey"
import { apologyTapOf, hookTapAt, type ApologyTap } from "./wrongHook"
import {
  bodyOf,
  isAcrossCounter,
  isAtCounter,
  isBehindCounter,
  isInTalkingReach,
} from "./standing"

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
  | StuckDoorTap
  | BoardTap
  | CardTap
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
  | ThingTap
  | NeedsTap
  | NeedsTowelsTap
  | DoorTap
  | EggTap
  | LockTap
  | PhoneTap
  | HushTap
  | ScareTap
  | SilenceTap
  | CoaxTap
  | ApologyTap
  | TellTimeTap
  | SnowTap
  | SootheTap
  | GreetTap
  | CalmTap
  | SearchTap
  | PartyTap
  | CatchToddlerTap
  | ChatTap
  | ShowRoundTap
  | StallTap
  | DogTap
  | BedtimeTap
  | CartTap
  | BasketFullTap
  | NeedsHandsTap
  | ShooTap
  | LampTap
  | FlipSignTap
  | WeddingTap
  | CatchTap
  | BucketTap
  | TeethTap
  | SpareTap
  | ShoeTap
  | ChildTap
  | WaiterTap
  | BobTap
  | SorryTap
  | BarTap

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
) => {
  const here = roomAt(world, player.place)
  return Object.entries(world.guestRooms).flatMap(([room, { keySlot }]) => {
    if (keySlot.room !== here) return []
    const tap = hookTapAt(state, room, player)
    const isKept =
      ((isReservedByWorld(world, state, room) && !isKeyWanted(state, config)) ||
        (isBooked(state, room) && !isBookedGuestHere(state))) &&
      !isAwaited(state, room)
    const staysThere =
      tap?.kind === "takeKey" &&
      (isKept ||
        hasSuitcase(state, player.id) ||
        areHandsFull(state, player.id) ||
        !canBeGiven(world, state, room, config))
    return tap && !staysThere ? [{ ...keySlot, tap }] : []
  })
}

/**
 * The guest that a tap would talk to: who gets the key in hand, see whoseKey.ts, or the nearest.
 * Who talks already can only give a key, to their guest unless they have just turned them away,
 * or to who was promised it. Nobody talks to who reeks.
 */
const guestFor = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
) => {
  const { id, place, talk } = player
  const visitor = visitorTapsFor(world, state, player, config)
  if (!talk && player.reeks) return nearest(place, visitor)
  const players = state.players.filter((player) => player.id !== id)
  const there = withStaff(withCast({ ...state, players }))
  const taps = talkTapsFrom(world, there, place, config).filter(
    ({ tap: { guest } }) => !talk || guest !== talk.guest || !turnsAway(talk),
  )
  const kept = keptRoomsOf(world, state)
  // Who has a key in hand for nobody by them goes on with their talk.
  const isOnlyTheirs =
    talk && (isOnPhone(player) || !hasKeyFor(state, id, talk.guest, kept))
  const reached = isOnlyTheirs ? [] : taps
  const gets = whoGetsKey(state, player, reached, kept, config, talk?.guest)
  if (gets) return gets
  // Theirs is for nobody else, so whoever has it in hand means them.
  if (visitor.length > 0 && hasTheirKey(state.keys, id)) return visitor[0]
  if (!talk) return nearest(place, [...taps, ...visitor])
  const theirs = taps.filter(
    ({ tap: { guest } }) =>
      guest === talk.guest && keyToGive(state, id, guest, kept) !== null,
  )
  return nearest(place, [...theirs, ...visitor])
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
  const guest = withStaff(withCast(state)).guests.find(
    ({ id }) => id === player.talk?.guest,
  )
  return (
    guest !== undefined && isInTalkingReach(world, player.place, guest, config)
  )
}

/** What lies in a room that a player has a hand free for. */
const lyingFor = (
  world: World,
  state: GameState,
  player: Player,
  room: string,
  config: Config,
) =>
  hasCart(state, player.id)
    ? []
    : [
        ...toPickUpIn(world, state, room, config),
        ...oldKeysIn(world, state, room, config),
        ...luggageToTakeIn(world, state, room, player.id, config),
      ].filter(
        (each) =>
          canPickUp(state, each.id, player, config) &&
          !(Object.hasOwn(state.trays, each.id) && hasKey(state, player.id)) &&
          !isInFoam(world, state, middleOf(each)),
      )

/**
 * What a player behind the desk would pick up from the floor there. While anybody waits at the
 * desk, that is only what they stand right at, and not also right before one who waits, without
 * the key of a room in hand. In a talk it is nothing.
 */
const pickUpBehindDesk = (
  world: World,
  state: GameState,
  player: Player,
  room: string,
  config: Config,
): Readonly<{ tap: TapTarget; isRightAt: boolean }> | null => {
  const { id, place, talk } = player
  if (talk) return null
  const near = [
    ...lyingFor(world, state, player, room, config).map((each) => ({
      ...each,
      tap: { kind: "pickUp", id: each.id } as const,
    })),
    ...eggsIn(world, state, room, config),
  ].filter((each) => isInReach(place, each, config))
  if (near.length === 0) return null
  const desk = deskOf(world)
  const lying = near.filter((each) => {
    const middle = middleOf(each)
    return !isAcrossCounter(world, middle) && !(desk && isOn(middle, desk))
  })
  const thing = nearest(place, lying)
  if (!thing) return null
  const { tap } = thing
  const visitor = waitsAt(world, state, config)
  const waiting = [
    ...withCast(state).guests.filter((guest) => isAtCounter(world, guest)),
    ...(visitor ? [{ place: visitor }] : []),
  ]
  if (waiting.length === 0) return { tap, isRightAt: false }
  const isRightAt =
    isNear(place, thing, config.unitsPerTile / 4) &&
    keyCarriedBy(state.keys, id) === undefined &&
    !waiting.some((each) => isRightBefore(place, each, config))
  return isRightAt ? { tap, isRightAt } : null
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
      ...oldKeysIn(world, state, room, config),
      ...litterIn(world, state, room, config).filter(
        ({ kind }) => kind === "number",
      ),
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
 * also behind the counter. There a tap is otherwise for guests, and for what lies on the
 * floor while none waits, or else by who stands right at it, so a press that comes too late
 * for a guest never does something else. An alarm clock that rings is as urgent, also with hands full.
 *
 * An egg goes ahead too, whatever is in hand, as it goes in a pocket. Behind the counter
 * eggs can be left on it, which does no harm to who came too late for a guest.
 *
 * Next is a wedding: its lost ring, and who waits to be shown to a seat, with anything in hand. Only snowballs fly over it.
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
 * Then come the rack, guests, and one who sings or has the hiccups, doesn't know the time, or is to be asked about
 * what is missing, who has soon walked on, and so hides no door for long, one to say sorry to, and what there is to do for a surprise party. Then doors with the shelves of the closet, its machines, its big can and the coffee
 * machine, all of the kitchen, in the evening the bed that players sleep in, one with the cat on it, the switch of the sign out front, and with empty
 * hands Sally, the bank's valuer and where a missing guest may be, and the health inspector, or the dog: the nearest of them. While a bat is about, a lamp that isn't as near comes next.
 * Who leads the dog lets him go with empty hands and nothing else to tap. Last with empty hands comes a snowball to throw back. What is in hand is put down when there is nothing else to tap, all of it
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
  const hasTray = areHandsFull(state, player.id)
  const phone = hasTray ? null : phoneTapOf(world, state, place, config)
  if (phone) return phone
  const clock = silenceTapOf(world, state, place, config)
  if (clock) return clock
  // They are soon seated, and the ring is soon back, so that hides nothing for long.
  const forWedding = weddingTapOf(world, state, player, config)
  if (forWedding) return forWedding
  const room = roomAt(world, place)
  const guest = guestFor(world, state, player, config)
  const isPushing = hasCart(state, player.id)
  const tell = player.talk ? null : tellTimeTapOf(world, state, place, config)
  const hush =
    sootheTapOf(world, state, place, config) ??
    hushTapOf(world, withTown(state), place, config) ??
    scareTapOf(world, state, place, config) ??
    coaxTapOf(world, state, player, config)
  const all = allCarriedBy(state, player.id)
  const isEmpty = all.length === 0 && !isPushing
  const hasTeeth = state.seance?.teeth.by === player.id
  const thrown =
    isEmpty && !hasTeeth ? throwTapOf(world, state, player, config) : null
  const forEggs = deskForEggs(world, player, room)
  if (isBehindCounter(world, place)) {
    const eggs = nearestInReach(place, forEggs, config)?.tap
    const [kept] = placesForThing(world, state, player, room)
    const read = boardTapOf(world, state, place, config)
    const card = cardTapOf(world, state, place, config)
    const lies = pickUpBehindDesk(world, state, player, room, config)
    if (lies?.isRightAt) return lies.tap
    const first = guest?.tap ?? hush ?? tell ?? lies?.tap ?? eggs
    return first ?? kept?.tap ?? card ?? read ?? thrown
  }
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
  const egg = eggTapOf(world, state, place, config)
  if (egg) return egg
  const isOpen = isOpenHanded(state, player) && !isPushing
  if (isPushing) {
    const push = pushingTapOf(world, state, player, config)
    if (push) return push
  }
  if (hasTray) {
    const serve = serveBreakfastTapOf(world, state, place, player.id, config)
    if (serve) return serve
  }
  const teeth = isEmpty ? takeTeethTapOf(world, state, place, config) : null
  if (teeth) return teeth
  const spare = isEmpty && holdTapOf(world, state, player, config)
  if (spare) return spare
  const owner = ownerTapOf(world, state, player, config)
  if (owner?.kind === "giveShoe") return owner
  const child = childTapOf(world, state, player, config)
  if (child?.kind === "giveBox") return child
  const sorry = sorryTapOf(world, state, player, config)
  if (sorry) return sorry
  const givesBack = giveKeepsakeTapOf(world, state, player, config)
  if (givesBack) return givesBack
  const handsOver = giveThingTapOf(world, state, player, config)
  if (handsOver) return handsOver
  if (hasCup(state, player.id)) {
    const serve = serveTapOf(world, state, place, config)
    if (serve) return serve
    const treat = stallTapOf(world, state, player, config)
    if (treat) return treat
  }
  if (hasTowel(state, player.id)) {
    const bring = bringTapOf(world, state, place, config)
    if (bring) return bring
  }
  if (hasSheets(state, player.id)) {
    const swap = swapSheetsTapOf(world, state, place, config)
    if (swap) return swap
  }
  const lying = lyingFor(world, state, player, room, config)
  const thing = nearestInReach(place, lying, config)
  if (thing) return { kind: "pickUp", id: thing.id }
  const { bin } = world.rooms[room]
  const bag = isEmpty ? takeOutTapOf(world, state, place, config) : null
  /** Those of these spots that they have a hand free for. Most rooms have none. */
  const ifRoom = <T>(kind: "linen" | "towels", spots: readonly T[]) =>
    spots.length > 0 && !isPushing && hasRoomFor(state, kind, player, config)
      ? spots
      : []
  // Of two at the same place, what is in hand goes first.
  const places = [
    ...all.flatMap((id) => [
      ...placesFor(world, state, id, room, config),
      ...cartForHeld(world, state, id, room, config),
    ]),
    ...placesForThing(world, state, player, room),
    ...(bin && bag ? [{ ...bin, tap: bag }] : []),
    ...(isEmpty ? wardrobeToOpenIn(world, state, room) : []),
    ...(isEmpty ? wardrobeWithThing(world, state, room) : []),
    ...ifRoom("linen", toStripIn(world, state, room)),
    ...ifRoom("towels", usedOnRailIn(world, state, room)),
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
  const apology = apologyTapOf(world, state, place, config)
  if (apology) return apology
  const party = partyTapOf(world, state, place, config)
  if (party) return party
  if (tell) return tell
  const quieten = hushFightTapOf(world, state, place, config)
  if (quieten) return quieten
  if (owner) return owner
  if (child) return child
  const waiter = waiterTapOf(world, state, player, config)
  if (waiter) return waiter
  const eater = catchEaterTapOf(world, state, player, config)
  if (eater) return eater
  const knock = knockTapOf(world, state, player, config)
  if (knock) return knock
  const ask = askTapOf(world, state, player, config)
  if (ask) return ask
  const doors = world.rooms[room].doors.flatMap((door) => {
    const tap =
      lockTapOf(state, door.id, player.id, config) ??
      doorTapOf(world, door, state, config)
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
  const bed = freeBedIn(world, state, room, config)
  const goToBed = bedtimeTapOf(world, state, place, config)
  const beds = bed && goToBed ? [{ ...bed, tap: goToBed }] : []
  const sally =
    isEmpty && !player.talk ? maidIn(world, state, room, config) : []
  const hideouts = isEmpty && !player.talk ? toSearchIn(world, state, room) : []
  // Nobody pushes the cart away before it is known who sleeps in it.
  const isCartToSearch = hideouts.some(({ kind }) => kind === "cart")
  const cart =
    isEmpty && !isCartToSearch ? cartToTakeIn(world, state, room, config) : []
  const valuer =
    isEmpty && !player.talk ? valuerIn(world, state, room, config) : []
  const cats = catsIn(world, state, room)
  const stall = stallTapOf(world, state, player, config)
  const inspector =
    stall && state.inspector
      ? [{ ...bodyOf(state.inspector, config), tap: stall }]
      : []
  const dog = player.talk ? [] : dogIn(world, state, player.id, room, config)
  const flip = player.talk ? null : flipSignTapOf(world, state, place, config)
  const area = world.vacancy?.switch
  const signSwitch = flip && area ? [{ ...area, tap: flip }] : []
  const bob = player.talk ? null : bobTapOf(world, state, player, config)
  const near = [
    ...(bob ? [bob] : []),
    ...[...doors, ...stock, ...can, ...machine, ...inKitchen],
    ...[...beds, ...sally, ...cart, ...cats, ...forEggs, ...dog],
    ...[...hideouts, ...valuer, ...inspector, ...signSwitch],
    ...stuckDoorIn(world, state, place, config),
  ]
  const there = nearestInReach(place, near, config)
  if (there) return there.tap
  const lamp = player.talk ? null : lampTapOf(world, state, place, config)
  if (lamp) return lamp
  const letGo = isEmpty && !player.talk ? letGoTapOf(state, player.id) : null
  if (letGo) return letGo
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

/**
 * What a player does with what is in the bar, or null if that is nothing: see barUse.ts. Who has
 * anything but its glasses in hand can't. With one of those in hand they only open doors besides.
 */
const usedInBar = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
): Interactions | null => {
  const { id, place } = player
  if (!state.bar || roomAt(world, place) !== world.bar) return null
  const isEmptyHanded =
    allCarriedBy(state, id).length === 0 &&
    !hasCart(state, id) &&
    state.seance?.teeth.by !== id
  const use = isEmptyHanded ? barUseOf(world, state, player, config) : null
  if (use) return use
  if (glassesOf(state.bar, id).length === 0) return null
  const doors = world.rooms[world.bar].doors.flatMap((door) => {
    const tap = doorTapOf(world, door, state, config)
    return tap ? [{ ...door, tap }] : []
  })
  const tap = nearestInReach(place, doors, config)?.tap ?? null
  return { tap, hold: null }
}

/** What interact does for who has a tray or the pan in hand: they work on nothing. */
const withBothHandsFull = (tap: TapTarget | null): Interactions => ({
  ...{ tap, hold: null },
})

/**
 * Whether a job can be worked on from here: a cobweb from further away than others, and a
 * board only from right beside it, if anybody gets there.
 */
const isWorkable = (place: Place, job: Job, config: Config): boolean =>
  job.type === "web"
    ? isNear(place, job, config.cobweb.reach)
    : job.type === "board" && !job.isTucked
      ? isNear(place, job, config.board.reach)
      : isInReach(place, job, config)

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
 * A tray takes both hands, as the pan does, so that its bearer takes no key or call, and works on nothing.
 *
 * Nobody holds the bell still that sticks while they talk: see stuckBell.ts.
 *
 * A washer that foams is stopped ahead of mopping up around it: see foam.ts.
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
  const inBar = usedInBar(world, state, player, config)
  if (inBar) return inBar
  const tap = tapTarget(world, state, player, config)
  if (areHandsFull(state, player.id)) return withBothHandsFull(tap)
  // The stove stands beside the rack, where a key is to be had at once.
  const isAtHook = tap?.kind === "takeKey" || tap?.kind === "returnKey"
  const room = roomAt(world, player.place)
  const lacksSheets = hasSheets(state, player.id)
    ? []
    : strippedIn(world, state, room).map(({ id }) => id)
  const jobs = jobsIn(world, state, room, config).filter(
    ({ id, type }) =>
      !(isAtHook && type === "fire") &&
      // Their guest wants all of their attention.
      !(player.talk && type === "bell") &&
      !lacksSheets.includes(id),
  )
  const flood = jobs.find(({ floods }) => floods)
  const [chore, near] = [true, false].map((isOne) =>
    nearest(
      player.place,
      jobs.filter(
        (job) =>
          isChore(job) === isOne &&
          (job.type === "ring" ? isAtBasin : isWorkable)(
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
