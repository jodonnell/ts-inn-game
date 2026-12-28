import { newGuestId } from "../arrivals"
import { CALLER } from "../booked"
import { isAfterIt, isOnLine } from "../bookings"
import { hasGivenUpOn } from "../breakfast"
import { cartOnFloor, onCart } from "../cart"
import { dayOf, stepsIn, timeOf } from "../clock"
import type { Config } from "../config"
import { areHandsFull, hasKey, trayIdsOf, traysLeft, VESSELS } from "../cooking"
import { hasOnMenu, MENU } from "../menu"
import { COURSES } from "../recipes"
import { bucketIdsOf } from "../buckets"
import { cupIdsOf, usedCupIdOf } from "../cups"
import { DIALOGUE } from "../dialogue"
import { isBarOpen } from "../bar"
import { barDoorOf, doorOf, kitchenDoorOf, passageDoorOf } from "../doors"
import { hasExtraOn } from "../extras"
import { CHEF, daysOfTell } from "../hiring"
import { longestAnswer, QUARREL_LINES } from "../feud"
import { isHangoverTime } from "../hangovers"
import { SALLY } from "../housework"
import { staffIn } from "../staff"
import { isInSuite } from "../intruding"
import { canEnterKitchen, isKitchenOpen } from "../kitchen"
import { isPassageOpen } from "../passage"
import { LATER_EVENTS } from "../laterEvents"
import { linenIdsOf, strippedIn } from "../linen"
import { bagIdOf, bigBagIdOf, binHoldsOf, luggageIn } from "../litter"
import { canHold, kindsHeldBy, type Carrier, type LooseKind } from "../loose"
import { pieceOf } from "../luggage"
import { lootOf } from "../loot"
import { isKeptByMouse, isToCome, isUpForMouse } from "../mice"
import { isTaken } from "../freeRooms"
import { isBooked } from "../booked"
import { amountFor, moneyOf, tipFor } from "../money"
import { canBeOnPhone, isOnPhone } from "../phone"
import { cupsHeld } from "../pot"
import { seatWith } from "../seats"
import type {
  Course,
  GameState,
  Guest,
  Kitchen,
  Load,
  Power,
  Whereabouts,
} from "../state"
import { isDownstairs, isFetchingCoffee } from "../stays"
import { OFFERS } from "../talking"
import { towelIdsOf } from "../towels"
import { isProject, projectsOf, stageOf } from "../projects"
import { rainOn } from "../weather"
import { isLate } from "../wishes"
import { middleOf, roomAt, type World } from "../world"
import { idsOf } from "@/src/shared/sim/is"
import { isOutForMouse } from "./likely"

/*
 * Whether all that a state holds goes together: each part of it is right by itself by
 * now, and what one says must fit what the others do.
 */

type Rule = (world: World, state: GameState, config: Config) => boolean

const areAllDifferent = (ids: readonly string[]) =>
  new Set(ids).size === ids.length

/** The step since whose state it is out, or back. */
const sinceOf = (power: Power) => ("out" in power ? power.out : power.back)

/** Nothing has happened later than now. */
const areEventsInTime: Rule = (_, state, config) => {
  const { step, power } = state
  const { stormIn } = state
  const now = timeOf(state, config)
  const today = dayOf(now, config)
  return (
    state.fire.fed <= now &&
    (power === null || sinceOf(power) <= step) &&
    (stormIn === null || stormIn.from <= now) &&
    state.phone.day <= today &&
    state.maid.day <= today &&
    // To try out what comes on a day, a game may begin the evening before: see laterDay.ts.
    state.troubles.day <= today + 1 &&
    (state.handyman?.day ?? 0) <= today &&
    (state.rewards ?? []).every(({ paidAt }) => paidAt <= step) &&
    (state.earned?.day ?? 0) <= today &&
    // Sally answers a little after a player has begun to speak, or Lyle, and he her.
    staffIn(state).every(
      ({ says }) =>
        !says ||
        says.since <=
          step +
            (QUARREL_LINES.includes(says.line)
              ? longestAnswer(config)
              : config.replySteps),
    )
  )
}

/** Everybody, and all that is worked on, has an id of their own. */
const areIdsTheirOwn: Rule = (world, { players, guests, mud }) => {
  const fixtures = Object.values(world.rooms).flatMap((room) => room.fixtures)
  return (
    players.length > 0 &&
    idsOf(players).size === players.length &&
    idsOf(guests).size === guests.length &&
    idsOf([...fixtures, ...mud]).size === fixtures.length + mud.length
  )
}

/** Nobody is up for a mouse that never was, out for one still to come, or sits while one is. */
const areOnesWithMouseRight: Rule = (_, { mice, guests }) =>
  !guests.some(
    ({ doing, room }) =>
      room !== null &&
      ((isUpForMouse(doing) && !Object.hasOwn(mice, room)) ||
        (isOutForMouse(doing) && isToCome(mice[room]))),
  ) &&
  !guests.some(
    (guest) =>
      (guest.seat !== undefined || isDownstairs(guest)) &&
      isKeptByMouse(mice, guest),
  )

/** Each has a seat of their own, and they go to the coffee machine one at a time. */
const areInLobbyRight: Rule = (world, { guests }) => {
  const seats = guests.flatMap(({ seat }) => seat ?? [])
  return (
    seats.every((id) => seatWith(world, id)) &&
    areAllDifferent(seats) &&
    guests.filter(isFetchingCoffee).length <= 1
  )
}

/** What guests did, wanted or decided was before now, or is for today. */
const areGuestsInTime: Rule = (_, state, config) => {
  const { step, guests, arrivals } = state
  const now = timeOf(state, config)
  const today = dayOf(now, config)
  /** Who came in during play is one of as many as have, by their number. */
  const newIds = new Set(
    Array.from({ length: arrivals.came }, (_, i) => newGuestId(i + 1)),
  )
  return guests.every((guest) => {
    const { decided, cameOn, outing, shift, says, wants, calledAt = 0 } = guest
    const { hushed = step, again = Infinity } = guest.tipsy ?? {}
    return (
      [guest.tired, guest.craving, guest.restless].every(
        (meter) => (meter?.at ?? 0) <= now,
      ) &&
      (decided === undefined || (decided >= cameOn && decided <= today)) &&
      [outing?.at, shift?.from].every(
        (goes) => goes === undefined || dayOf(goes, config) === decided,
      ) &&
      (guest.wasHere ||
        guest.shelters ||
        (newIds.has(guest.id) && cameOn >= 0 && cameOn <= today)) &&
      (!guest.hungover || isHangoverTime(now, config)) &&
      // Who begins again has by then.
      hushed <= step &&
      step < hushed + again &&
      (says === undefined || says.since <= step) &&
      (wants === undefined || wants.since <= step) &&
      (guest.awaitsLuggage ?? 0) <= step &&
      (guest.asksDown ?? 0) <= step &&
      (typeof guest.expects !== "number" || guest.expects <= step) &&
      calledAt <= now &&
      // It has cost them by the step on which it is late.
      (guest.lateWish === true || !isLate(guest, step, config)) &&
      // A toilet works once it has had all of its work: more, if it has run over.
      (wants?.work ?? 0) < config.toilet.workSteps
    )
  })
}

/** Breakfast comes out of an open kitchen, tomorrow at the latest, and isn't long overdue. */
const areOrdersRight: Rule = (_, state, config) => {
  const now = timeOf(state, config)
  return state.guests.every(
    ({ breakfast }) =>
      !breakfast ||
      (isKitchenOpen(state, config) &&
        dayOf(breakfast.by, config) <= dayOf(now, config) + 1 &&
        !hasGivenUpOn(breakfast, now, config)),
  )
}

/** The dog is led by somebody who is there, and barks since a step that has come. */
const isDogRight: Rule = (_, { step, players, dog }) =>
  dog === undefined ||
  ((dog.leader === undefined || idsOf(players).has(dog.leader)) &&
    (dog.barks === undefined || dog.barks.since <= step))

/** Only an open door is left so. */
const areDoorsLeftOpen: Rule = (world, { step, guests, doors }) =>
  guests.every(
    ({ room, doorLeft }) =>
      doorLeft === undefined ||
      (room !== null &&
        doors[doorOf(world, room)?.id ?? ""] &&
        (doorLeft === "noticed" || doorLeft <= step)),
  )

/** Only an open door is about to shut itself. */
const areDoorsAjar: Rule = (_, { step, doors, ajar = {} }) =>
  Object.entries(ajar).every(([id, since]) => doors[id] && since <= step)

/** The cat only lies on a bed that is made. */
const isCatRight: Rule = (_, { cat, fixtures }) =>
  cat?.on === undefined || fixtures[cat.on].done
/** Or for one who wants their luggage brought down: see awaiting.ts. */
const isLuggageCall = ({ phone, guests }: GameState) =>
  guests.some(
    ({ id, checkOutAt, asksDown }) =>
      id === phone.rings?.by &&
      checkOutAt !== undefined &&
      asksDown === undefined,
  )

/** One phone, which rings for one guest or has one on it, if there is any. */
const isPhoneRight: Rule = (world, state, config) => {
  const { step, players, guests } = state
  const { calls, rings } = state.phone
  const guestIds = idsOf(guests)
  const callers = calls.flatMap(({ by }) => by ?? [])
  const onPhone = [
    ...(rings ? [rings.by] : []),
    ...players.filter(isOnPhone).flatMap(({ talk }) => talk?.guest ?? []),
  ]
  return (
    callers.every((id) => guestIds.has(id)) &&
    areAllDifferent(callers) &&
    (rings === undefined ||
      ((callers.includes(rings.by) ||
        rings.by === CALLER ||
        isLuggageCall(state)) &&
        rings.since <= step &&
        step < rings.since + stepsIn(config.phone.ringMinutes, config))) &&
    onPhone.length <= (world.phone ? 1 : 0) &&
    guests.every((guest) => !onPhone.includes(guest.id) || canBeOnPhone(guest))
  )
}

/**
 * Who phones from outside does so on the day for which it was drawn, for a room that they
 * could get, and says nothing but that. A room is kept from one day to the next.
 */
const areBookingsRight: Rule = (_, state, config) => {
  const { bookings, players, guests, closedRooms } = state
  const { call, kept, day } = bookings
  const today = dayOf(timeOf(state, config), config)
  const isTheirs = (guest: Guest) =>
    guest.id === kept?.guest && guest.booked === kept.who && isAfterIt(guest)
  const lines = players.flatMap(({ talk }) =>
    talk?.guest === CALLER ? [talk.line] : [],
  )
  return (
    isOnLine(state) === (call?.room !== undefined) &&
    lines.every((line) => DIALOGUE[line].isByPhone) &&
    (!call || dayOf(call.at, config) === day) &&
    (!kept ||
      (!closedRooms.includes(kept.room) &&
        [today, today + 1].includes(dayOf(kept.at, config)) &&
        (kept.guest === undefined || guests.some(isTheirs)))) &&
    guests.every(({ booked, wasHere }) => !booked || !wasHere)
  )
}

/** Each talks to somebody who is there, whom nobody else talks to. */
const isTalkRight: Rule = (_, state, config) => {
  const { step, players, guests } = state
  const guestIds = idsOf(guests)
  const content = idsOf(guests.filter(({ wrong }) => wrong === null))
  const talkedTo = players.flatMap(({ talk }) => talk?.guest ?? [])
  return (
    talkedTo.every(
      (id) =>
        guestIds.has(id) ||
        // That they are is held against who phones: see `areBookingsRight`.
        id === CALLER,
    ) &&
    areAllDifferent(talkedTo) &&
    players.every(
      ({ talk, said }) =>
        // A line is said from a step that has come, or soon, as a reply to an answer. That may
        // no longer be over their head, as they yelped since.
        (talk === undefined ||
          talk.since <= step ||
          (said !== undefined && talk.since <= step + config.replySteps)) &&
        // An answer is over a head from its step, for so long.
        (said === undefined ||
          (said.since <= step &&
            step < said.since + config.answerSteps &&
            said.choice in OFFERS === (said.room !== undefined))) &&
        // They say what was wrong, so something must have been.
        ((talk?.line !== "complaint" && talk?.line !== "complaintAgain") ||
          !content.has(talk.guest)),
    )
  )
}

/** Who is in bed does nothing else, and only they read the report. Others can be in the shop. */
const areInBedRight: Rule = (_, state, config) => {
  const today = dayOf(timeOf(state, config), config)
  return state.players.every(
    ({ inBed, sleepsUntil, talk, workIn, page, reads }) =>
      (reads === undefined || inBed !== undefined || page === "shop") &&
      (page === undefined || (talk === undefined && workIn === undefined)) &&
      (sleepsUntil === undefined || inBed !== undefined) &&
      // What comes after the report is closed as it is.
      (page === undefined || (reads ?? Infinity) <= config.closeSteps) &&
      // They went there on a day that has come.
      (inBed === undefined ||
        (inBed <= today && talk === undefined && workIn === undefined)),
  )
}

/** Whether an id is one of these, but from a step before this one: see `bagIdOf`. */
const isIdOf = (id: string, firsts: readonly string[], step: number) =>
  firsts.some((first) => {
    const before = first.slice(0, -1)
    const at = id.slice(before.length)
    return (
      id.startsWith(before) && /^(0|[1-9]\d*)$/.test(at) && Number(at) < step
    )
  })

/** What comes and goes has an id that such a thing can have, and no bin or shelf is overfull. */
const areThingsOfInn: Rule = (world, state, config) => {
  const { step, bags, bins, towels, cups, trays, linen, laundry } = state
  const { buckets } = state
  /** The ids of bags out of a bin, and of big ones out of a can, at the first step. */
  const bagIds = Object.entries(world.rooms).flatMap(([room, { bin, can }]) => [
    ...(bin ? [bagIdOf(room, 0)] : []),
    ...(can ? [bigBagIdOf(room, 0)] : []),
  ])
  const cupIds = [
    ...cupIdsOf(config),
    ...world.seats.map(({ id }) => usedCupIdOf(id)),
  ]
  const linenIds = linenIdsOf(world, state, config)
  const towelIds = towelIdsOf(world, config)
  const trayIds = isKitchenOpen(state, config)
    ? [...VESSELS, ...trayIdsOf(config, state.kitchen)]
    : []
  const bucketIds = bucketIdsOf(config)
  return (
    Object.keys(buckets).every((id) => bucketIds.includes(id)) &&
    Object.keys(bags).every((id) => isIdOf(id, bagIds, step)) &&
    Object.keys(linen).every((id) => linenIds.includes(id)) &&
    laundry.sheets <= linenIds.length &&
    Object.keys(towels).every((id) => towelIds.includes(id)) &&
    Object.keys(cups).every((id) => cupIds.includes(id)) &&
    Object.values(bins).every((count) => count <= binHoldsOf(state, config)) &&
    Object.keys(trays).every((id) => trayIds.includes(id))
  )
}

/**
 * Luggage is that of a guest who is there and came with some, as many pieces as one can
 * have and each of them once. Only on their way in or out do they have it in hand.
 */
const isLuggageRight: Rule = (world, { luggage, guests }, config) => {
  const pieces = Object.entries(luggage).map(([id, at]) => {
    const piece = pieceOf(id)
    return { at, piece, guest: guests.find((each) => each.id === piece?.owner) }
  })
  return (
    (pieces.length === 0 || world.luggage !== undefined) &&
    areAllDifferent(
      pieces.map(({ piece }) => `${piece?.number} ${piece?.owner}`),
    ) &&
    pieces.every(
      ({ at, piece, guest }) =>
        piece !== null &&
        guest !== undefined &&
        piece.number < config.luggage.pieces.to &&
        (at.kind !== "carried" ||
          at.by !== guest.id ||
          guest.plan === "comeIn" ||
          guest.plan === "bringKey" ||
          guest.plan === "checkOut" ||
          guest.plan === "leave"),
    )
  )
}

/** There is a cart in an inn that has one, with no more on it than it holds. */
const isCartRight: Rule = (world, state, config) =>
  (state.cart !== null) === (world.cart !== undefined) &&
  onCart(state).length <= (state.cart ? config.luggage.cart.holds : 0)

/** There are enough sheets and towels for all that are without. */
const isLaundryRight: Rule = (world, state, config) => {
  const { towels, linen, laundry, guests } = state
  // A thief may have some of them: see thief.ts.
  const taken = (loot: "towel" | "sheets") =>
    guests.reduce((sum, guest) => sum + lootOf(guest)[loot], 0)
  const { washer, dryer } = laundry
  const now = timeOf(state, config)
  // What is in a machine was brought there by somebody all at once.
  const isBrought = (load: Load | null) => {
    const kinds: LooseKind[] = [
      ...Array<LooseKind>(load?.sheets ?? 0).fill("linen"),
      ...(load?.towels ? (["towels"] as const) : []),
    ]
    return state.players.some((player) => canHold(kinds, player, config))
  }
  /** All that are on no bed. */
  const sheets =
    laundry.sheets +
    taken("sheets") +
    Object.keys(linen).length +
    (washer?.sheets ?? 0) +
    (dryer?.sheets ?? 0)
  /** All that are neither on a rail nor on the floor of their room. */
  const allTowels = [
    ...Object.values(towels).map(({ count }) => count),
    ...Object.values(laundry.lent),
    ...[washer?.towels ?? 0, dryer?.towels ?? 0, taken("towel")],
  ].reduce((sum, count) => sum + count, laundry.towels)
  return (
    // A machine is done after as long as it runs.
    (washer?.until ?? 0) <= now + config.linen.washes &&
    (dryer?.until ?? 0) <= now + config.linen.dries &&
    [washer, dryer].every(isBrought) &&
    // There is linen for every stripped bed, or it could never be made.
    Object.keys(world.rooms).flatMap((room) => strippedIn(world, state, room))
      .length <= sheets &&
    // Nor are there fewer towels than rails without any.
    Object.values(state.litter).filter(({ kind }) => kind === "inWash")
      .length <= allTowels
  )
}

/**
 * Only who is there carries anything, and no more than they can. The cart takes both hands,
 * and so does a tray, also the one for a key.
 */
const areHandsRight: Rule = (_, state, config) => {
  const { litter, bags, towels, cups, trays, linen, luggage, cart } = state
  const { buckets } = state
  const { players, guests, maid, step } = state
  if (Object.values(trays).some(({ since = 0 }) => since > step)) return false
  if (players.some(({ id }) => areHandsFull(state, id) && hasKey(state, id)))
    return false
  // What guests have of their own can be several pieces: see `isLuggageRight`.
  const ofOthers = Object.fromEntries(
    Object.entries(luggage).filter(
      ([id, at]) => at.kind !== "carried" || at.by !== pieceOf(id)?.owner,
    ),
  )
  const pusher = cart?.kind === "carried" ? cart.by : null
  const carriers = new Set([
    ...[...[litter, bags, towels, cups, trays, linen, ofOthers, buckets]]
      .flatMap((all) => Object.values<Whereabouts>(all))
      .flatMap((at) => (at.kind === "carried" ? [at.by] : [])),
    ...(pusher === null ? [] : [pusher]),
  ])
  const people: readonly Carrier[] = [
    ...players,
    ...(maid.here ? [{ id: SALLY }] : []),
    ...Object.entries(state.cleaners ?? {}).flatMap(([id, { here }]) =>
      here ? [{ id }] : [],
    ),
    ...(state.chef?.here ? [{ id: CHEF }] : []),
    // Who makes up rooms
    ...guests.flatMap(({ id, works }) => (works ? [{ id }] : [])),
  ]
  return [...carriers].every((id) => {
    const person = people.find((each) => each.id === id)
    const held = kindsHeldBy(state, id)
    return (
      person !== undefined &&
      canHold(held, person, config) &&
      (id !== pusher || held.length === 0)
    )
  })
}

/** Each guest pays once, as much as goes with their stars, and is on their way out then, or gone. */
const areTakingsRight: Rule = (_, state, config) => {
  const { step, guests, payments } = state
  const payers = new Set(payments.map(({ guest }) => guest))
  return (
    // Nobody lends players any money.
    moneyOf(state) >= 0 &&
    payers.size === payments.length &&
    payments.every(
      ({ paidAt, amount, fullPrice, stars }) =>
        paidAt <= step &&
        // They may have paid before there was a jar for a tip.
        [0, tipFor(state, stars, config)].includes(
          amount - amountFor(fullPrice, stars, config),
        ),
    ) &&
    guests.every(({ id, plan }) => plan === "leave" || !payers.has(id))
  )
}

/** A key is on the rack, or with a player, or with who has its room. */
const areKeysRight: Rule = (_, { players, guests, keys, livedIn = {} }) => {
  const playerIds = idsOf(players)
  return Object.entries(keys).every(([map, holder]) => {
    if (holder === "rack") return true
    if (holder.kind === "player") return playerIds.has(holder.id)
    if (Object.hasOwn(livedIn, map)) return livedIn[map] === holder.id
    return guests.some(
      ({ id, room, plan }) =>
        id === holder.id && room === map && plan !== "leave",
    )
  })
}

/** Who lives in a room for good has no other, and its key, and it is no guest's, nor kept for one or closed. */
const areTheyAtHome: Rule = (_, state) =>
  Object.entries(state.livedIn ?? {}).every(([room, who], i, all) => {
    const holder = state.keys[room]
    return (
      holder !== "rack" &&
      holder.kind === "guest" &&
      holder.id === who &&
      all.findIndex(([, other]) => other === who) === i &&
      !isTaken(state.guests, room) &&
      !isBooked(state, room) &&
      !state.closedRooms.includes(room)
    )
  })

/** A guest room, and its bathroom if it has one. */
const suiteOf = ({ guestRooms }: World, room: string): string[] => [
  room,
  ...[guestRooms[room].bathroom].flatMap((each) => each ?? []),
]

/**
 * Nobody has or is to get a closed room, cleans it or is shut in, nor is luggage or its cart, and
 * its door is shut.
 */
const areClosedRoomsRight: Rule = (world, state, config) => {
  const { players, guests, cleaners = {} } = state
  const everybody = [...[...players, ...guests], ...staffIn(state)]
  const cart = cartOnFloor(state, config)
  return state.closedRooms.every(
    (room) =>
      !(cart && isInSuite(world, room, middleOf(cart))) &&
      !everybody.some(({ place }) => isInSuite(world, room, place)) &&
      suiteOf(world, room).every(
        (each) => luggageIn(world, state, each, config).length === 0,
      ) &&
      !isTaken(state.guests, room) &&
      !isBooked(state, room) &&
      ![state.maid, ...Object.values(cleaners)].some(
        ({ here }) => here?.room === room,
      ) &&
      !state.doors[doorOf(world, room)?.id ?? ""],
  )
}

/** Each tray is in one place, and so is each pan. Nobody eats for longer than they do. */
const areTraysRight: Rule = (_, state, config) => {
  const { kitchen, trays, step } = state
  if (!kitchen) return true
  const { eaten = {}, sink, work } = kitchen
  const latest = timeOf(state, config) + config.breakfast.eats
  return (
    traysLeft(state, config) >= 0 &&
    Object.values(trays).every(
      ({ warm, since, used }) =>
        warm === undefined ||
        (hasOnMenu(kitchen, "warmer") &&
          !used &&
          since !== undefined &&
          since <= warm &&
          warm <= step),
    ) &&
    !Object.keys(eaten).some((id) => Object.hasOwn(trays, id)) &&
    Object.values(eaten).every(({ until }) => until <= latest) &&
    !(work && !sink) &&
    !COURSES.some((course) => {
      const { vessel } = config.recipes[course]
      return (
        kitchen[course] !== undefined &&
        vessel !== null &&
        Object.hasOwn(trays, vessel)
      )
    })
  )
}

/**
 * All on the menu is bought after what it comes after, and for tomorrow at the latest. Only
 * what is on it is made.
 */
const isMenuRight = (
  kitchen: Kitchen,
  today: number,
  { menu, recipes }: Config,
): boolean =>
  MENU.every(
    (id) =>
      !hasOnMenu(kitchen, id) ||
      (kitchen.menu![id]! <= today + 1 && hasOnMenu(kitchen, menu[id].after)),
  ) &&
  COURSES.every(
    (course) =>
      kitchen[course] === undefined ||
      hasOnMenu(kitchen, recipes[course].onMenu),
  ) &&
  // Only what is being made is in one of its steps, and there are so many.
  Object.entries(kitchen.stage ?? {}).every(
    ([course, stage]) =>
      kitchen[course as Course] !== undefined &&
      stage < recipes[course as Course].steps.length,
  )

/**
 * Nobody is in the kitchen while it is shut, nor its door open. It is there once the inn
 * has bought it, and opens tomorrow at the latest. Nothing is made there before that, nor
 * since later than now.
 */
const isKitchenRight: Rule = (world, state, config) => {
  const { step, players, guests, kitchen, doors } = state
  const everybody = [...players, ...guests, ...staffIn(state)]
  const today = dayOf(timeOf(state, config), config)
  return (
    state.innOwns.includes("kitchen") === (kitchen !== null) &&
    (kitchen === null ||
      (world.kitchen !== undefined &&
        kitchen.opensOn <= today + 1 &&
        isMenuRight(kitchen, today, config) &&
        [
          kitchen.pressed && step,
          ...COURSES.map((each) => kitchen[each]),
        ].every(
          (since) =>
            since === undefined ||
            (since <= step && isKitchenOpen(state, config)),
        ))) &&
    (canEnterKitchen(state, config) ||
      (!everybody.some((each) => roomAt(world, each.place) === world.kitchen) &&
        !doors[kitchenDoorOf(world)?.id ?? ""]))
  )
}

/** The same for the bar. */
const isBarRight: Rule = (world, state, config) => {
  const { players, guests, bar, doors } = state
  const today = dayOf(timeOf(state, config), config)
  if (state.innOwns.includes("bar") !== (bar !== undefined)) return false
  if (bar && (world.bar === undefined || bar.opensOn > today + 1)) return false
  if (world.bar === undefined || isBarOpen(state, config)) return true
  const everybody = [...players, ...guests, ...staffIn(state)]
  return (
    !everybody.some((each) => roomAt(world, each.place) === world.bar) &&
    !doors[barDoorOf(world)?.id ?? ""]
  )
}

/** Nobody is in the passage while that is shut, nor is its door open. */
const isPassageRight: Rule = (world, state, config) => {
  if (world.passage === undefined || isPassageOpen(state, config)) return true
  const { players, guests } = state
  const everybody = [...players, ...guests, ...staffIn(state)]
  return (
    !everybody.some((each) => roomAt(world, each.place) === world.passage) &&
    !state.doors[passageDoorOf(world)?.id ?? ""]
  )
}

/**
 * A wing is open from the day on for which it is bought, and none takes longer to build. A
 * floor is only built onto what there is.
 */
const areWingsRight: Rule = ({ rooms, wings = {} }, state, config) => {
  const today = dayOf(timeOf(state, config), config)
  return Object.entries(state.wings ?? {}).every(
    ([name, { opensOn, isOpen = false }]) =>
      (wings[name].site || Object.hasOwn(rooms, wings[name].hallway)) &&
      isOpen === opensOn <= today &&
      opensOn <= today + 1 + config.wing.buildDays,
  )
}

/**
 * What is repaired was boarded up at first or came so with a wing, and is closed until the day on
 * which it is open again: the next one at the latest.
 */
const areRepairsRight: Rule = ({ guestRooms, wings = {} }, state, config) => {
  const { reopensOn, closedRooms } = state
  // All rooms of one are that was built by hand.
  const ofWings = Object.values(wings).flatMap(({ guestRooms, boardedUp }) =>
    state.projects ? guestRooms : boardedUp,
  )
  const today = dayOf(timeOf(state, config), config)
  return Object.entries(reopensOn).every(
    ([room, day]) =>
      (guestRooms[room].isBoardedUp || ofWings.includes(room)) &&
      day <= today + 1 &&
      closedRooms.includes(room) === day > today,
  )
}

/**
 * What is built is at one of its stages, and has had no work before that was paid. It isn't
 * there yet, nor is it repaired as well. A wing is there from its second stage on, and its rooms
 * are built once that is done.
 */
const areProjectsRight: Rule = ({ wings = {} }, state, config) =>
  projectsOf(state).every(([id, { stage, work, ready, paid }]) => {
    const plan = stageOf(id, stage, config)
    const isWing = Object.hasOwn(wings, id)
    const isInDark = Object.entries(wings).some(
      ([wing, { guestRooms }]) =>
        guestRooms.includes(id) && isProject(state, wing),
    )
    return (
      !isInDark &&
      plan !== undefined &&
      work < plan.workSteps &&
      (paid ? !ready : work === 0) &&
      (id === "scrubber" ||
        (id === "kitchen"
          ? state.kitchen === null
          : isWing
            ? Object.hasOwn(state.wings ?? {}, id) === stage > 0 &&
              (stage === 0 ||
                wings[id].guestRooms.every((room) =>
                  state.closedRooms.includes(room),
                ))
            : state.closedRooms.includes(id) &&
              !Object.hasOwn(state.reopensOn, id)))
    )
  })

/**
 * What Sally is paid more for, and whether the handyman is hired, changes once a day at
 * most, after her first and until the next one. She only speaks of it once it has, and only helps herself to coffee on a day
 * for which it is agreed on.
 */
const areExtrasRight: Rule = (_, state, config) => {
  const { extras, maid, handyman } = state
  const now = timeOf(state, config)
  const today = dayOf(now, config)
  const { lasts, looksAgain } = config.maid.extras.coffeeBreaks
  const coffee = maid.here?.coffee
  return (
    [
      ...[...Object.values(extras), handyman?.hired ?? []],
      ...Object.values(state.cleaners ?? {}).map(({ hired }) => hired),
      state.chef?.hired ?? [],
    ].every((days) =>
      days.every(
        (day, i) =>
          day > (days[i - 1] ?? config.maid.firstDay) && day <= today + 1,
      ),
    ) &&
    (maid.tells ?? []).every((id) =>
      daysOfTell(state, id).some((day) => day <= maid.day),
    ) &&
    (!coffee ||
      (hasExtraOn(state, "coffeeBreaks", maid.day) &&
        coffee.until <= now + (coffee.had ? lasts : looksAgain)))
  )
}

/** The coffee machine has no more in it than it holds. */
const isCoffeeRight: Rule = ({ coffee }, state, config) =>
  coffee === undefined ||
  (state.fixtures[coffee.machine].cups ?? 0) <= cupsHeld(state, config)

/** What comes only in rain is drawn for when it rains. */
const areEventsInRain: Rule = (_, { troubles, weather }, config) =>
  troubles.due.every(({ id, at }) => {
    const comes = LATER_EVENTS.find((each) => each.id === id)?.comes
    if (!comes || !("inRain" in comes)) return true
    const rain = rainOn(troubles.day, config, weather)
    return rain !== undefined && at >= rain.from && at < rain.over
  })

/** The roof leaks, and there are buckets, only on a day on which it does. */
const areLeaksRight: Rule = (_, { troubles, leaks, buckets }) =>
  troubles.due.some(({ id }) => id === "roof-leaks") ||
  Object.keys(leaks).length + Object.keys(buckets).length === 0

const RULES: readonly Rule[] = [
  ...[areEventsInTime, areIdsTheirOwn],
  ...[areOnesWithMouseRight, areInLobbyRight, areGuestsInTime],
  ...[areDoorsLeftOpen, isPhoneRight, areBookingsRight],
  ...[isTalkRight, areInBedRight],
  ...[
    areThingsOfInn,
    isLuggageRight,
    isCartRight,
    isLaundryRight,
    areHandsRight,
  ],
  ...[areTakingsRight, areKeysRight, areTheyAtHome, areClosedRoomsRight],
  ...[
    areWingsRight,
    ...[areRepairsRight, areProjectsRight],
    areExtrasRight,
    isCoffeeRight,
    areDoorsAjar,
  ],
  ...[
    isCatRight,
    isKitchenRight,
    isBarRight,
    isPassageRight,
    areOrdersRight,
    areTraysRight,
  ],
  ...[isDogRight],
  ...[areEventsInRain, areLeaksRight],
]

/** Whether all in a state goes together, whose parts are each right by themselves. */
export const goesTogether: Rule = (world, state, config) =>
  RULES.every((isRight) => isRight(world, state, config))
