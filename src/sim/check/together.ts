import { newGuestId } from "../arrivals"
import { hasGivenUpOn } from "../breakfast"
import { dayOf, stepsIn, timeOf } from "../clock"
import type { Config } from "../config"
import { hasKey, trayIdsOf, traysLeft } from "../cooking"
import { cupIdsOf, usedCupIdOf } from "../cups"
import { MASTER_BEDROOM } from "../dialogue"
import { doorOf, kitchenDoorOf } from "../doors"
import { hasExtraOn } from "../extras"
import { stepsToUnblock } from "../flood"
import { isHangoverTime } from "../hangovers"
import { SALLY } from "../housework"
import { isInSuite } from "../intruding"
import { isKitchenOpen } from "../kitchen"
import { linenIdsOf, strippedIn } from "../linen"
import { bagIdOf, bigBagIdOf } from "../litter"
import { isKeptByMouse } from "../mice"
import { isTaken } from "../freeRooms"
import { isReserved } from "../reserved"
import { amountFor, moneyOf } from "../money"
import { canBeOnPhone, isOnPhone } from "../phone"
import { cupsHeld } from "../pot"
import { seatWith } from "../seats"
import type { GameState, Power, Whereabouts } from "../state"
import { isDownstairs, isFetchingCoffee } from "../stays"
import { OFFERS } from "../talking"
import { towelIdsOf } from "../towels"
import { isWaiting } from "../visit"
import { VISITOR } from "../ending"
import { isLate } from "../wishes"
import { roomAt, type World } from "../world"
import { idsOf } from "./is"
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

const isWindInTime: Rule = (_, { wind, step }, config) => {
  if (!wind) return true
  const { blows, again = blows, over = step } = wind
  const latest = step + config.firstDay.gustSteps
  return blows <= latest && again <= latest && over <= step
}

/** Nothing has happened later than now. */
const areEventsInTime: Rule = (_, state, config) => {
  const { step, playFrom, power, pileUp, visit, stormHit } = state
  const now = timeOf(state, config)
  const today = dayOf(now, config)
  return (
    (playFrom === null || playFrom <= step) &&
    state.fire.fed <= now &&
    (power === null || sinceOf(power) <= step) &&
    (pileUp === undefined || pileUp <= step) &&
    (visit === null || ("told" in visit ? visit.told : visit.served) <= step) &&
    Object.values(stormHit).every((hit) => hit <= step) &&
    state.phone.day <= today &&
    state.maid.day <= today &&
    state.paidUp <= today &&
    // Sally answers a little after a player has begun to speak.
    (state.maid.here?.says?.since ?? 0) <= step + config.replySteps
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

/** Nobody is out for a mouse that hasn't come, or goes to sit while one is to. */
const areOnesWithMouseRight: Rule = (_, { mice, guests }) =>
  !guests.some(
    (guest) =>
      isOutForMouse(guest.doing) &&
      guest.room !== null &&
      mice[guest.room] === "notYet",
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
      (!guest.cameLater ||
        (newIds.has(guest.id) && cameOn >= 0 && cameOn <= today)) &&
      (!guest.hungover || isHangoverTime(now, config)) &&
      // Who begins again has by then.
      hushed <= step &&
      step < hushed + again &&
      (says === undefined || says.since <= step) &&
      (wants === undefined || wants.since <= step) &&
      calledAt <= now &&
      // It has cost them by the step on which it is late.
      (!wants || guest.lateWish === true || !isLate(wants, step, config)) &&
      // A toilet works once it has had all of its work: more, if it has run over.
      (wants?.work ?? 0) < stepsToUnblock(state, guest, config)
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

/** Only an open door is left so. */
const areDoorsLeftOpen: Rule = (world, { step, guests, doors }) =>
  guests.every(
    ({ room, doorLeft }) =>
      doorLeft === undefined ||
      (room !== null &&
        doors[doorOf(world, room)?.id ?? ""] &&
        (doorLeft === "noticed" || doorLeft <= step)),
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
      (callers.includes(rings.by) &&
        rings.since <= step &&
        step < rings.since + stepsIn(config.phone.ringMinutes, config))) &&
    onPhone.length <= (world.phone ? 1 : 0) &&
    guests.every((guest) => !onPhone.includes(guest.id) || canBeOnPhone(guest))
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
      (id) => guestIds.has(id) || (id === VISITOR && isWaiting(state, config)),
    ) &&
    areAllDifferent(talkedTo) &&
    players.every(
      ({ talk, said }) =>
        // A line is said from a step that has come, or is a reply to an answer.
        (talk === undefined ||
          talk.since <= step ||
          talk.since === (said && said.since + config.replySteps)) &&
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

/** Who is in bed does nothing else, and only they read the report. */
const areInBedRight: Rule = (_, state, config) => {
  const today = dayOf(timeOf(state, config), config)
  return state.players.every(
    ({ inBed, talk, workIn, page, reads }) =>
      (reads === undefined || inBed !== undefined) &&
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

/** What comes and goes has an id that such a thing can have. */
const areThingsOfInn: Rule = (world, state, config) => {
  const { step, bags, towels, cups, trays, linen } = state
  /** The ids of bags out of a bin, and of big ones out of a can, at the first step. */
  const bagIds = Object.entries(world.rooms).flatMap(([room, { bin, can }]) => [
    ...(bin ? [bagIdOf(room, 0)] : []),
    ...(can ? [bigBagIdOf(room, 0)] : []),
  ])
  const cupIds = [
    ...cupIdsOf(config),
    ...world.seats.map(({ id }) => usedCupIdOf(id)),
  ]
  const linenIds = linenIdsOf(world, config)
  const towelIds = towelIdsOf(config)
  const trayIds = isKitchenOpen(state, config) ? trayIdsOf(config) : []
  return (
    Object.keys(bags).every((id) => isIdOf(id, bagIds, step)) &&
    Object.keys(linen).every((id) => linenIds.includes(id)) &&
    Object.keys(towels).every((id) => towelIds.includes(id)) &&
    Object.keys(cups).every((id) => cupIds.includes(id)) &&
    Object.keys(trays).every((id) => trayIds.includes(id))
  )
}

/** There are enough sheets and towels for all that are without. */
const isLaundryRight: Rule = (world, state, config) => {
  const { towels, linen, laundry } = state
  const { washer, dryer } = laundry
  const now = timeOf(state, config)
  /** All that are on no bed. */
  const sheets =
    laundry.sheets +
    Object.keys(linen).length +
    (washer?.sheets ?? 0) +
    (dryer?.sheets ?? 0)
  /** All that are neither on a rail nor on the floor of their room. */
  const allTowels = [
    ...Object.values(towels).map(({ count }) => count),
    ...Object.values(laundry.lent),
    ...[washer?.towels ?? 0, dryer?.towels ?? 0],
  ].reduce((sum, count) => sum + count, laundry.towels)
  return (
    // A machine is done after as long as it runs.
    (washer?.until ?? 0) <= now + config.linen.washes &&
    (dryer?.until ?? 0) <= now + config.linen.dries &&
    // There is linen for every stripped bed, or it could never be made.
    Object.keys(world.rooms).flatMap((room) => strippedIn(world, state, room))
      .length <= sheets &&
    // Nor are there fewer towels than rails without any.
    Object.values(state.litter).filter(({ kind }) => kind === "inWash")
      .length <= allTowels
  )
}

/** Who is there carries one thing at a time, or sheets and towels. A tray takes both hands. */
const areHandsRight: Rule = (_, state) => {
  const { litter, bags, towels, cups, trays, linen } = state
  const carriersOf = (all: Readonly<Record<string, Whereabouts>>) =>
    Object.values(all).flatMap((at) => (at.kind === "carried" ? [at.by] : []))
  const carriers = [litter, bags, cups, trays].flatMap(carriersOf)
  const ofLinen = carriersOf(linen)
  const ofTowels = carriersOf(towels)
  const playerIds = idsOf(state.players)
  return (
    [...carriers, ...ofLinen, ...ofTowels].every(
      (id) =>
        playerIds.has(id) || (id === SALLY && state.maid.here !== undefined),
    ) &&
    !carriersOf(trays).some((id) => hasKey(state, id)) &&
    Object.values(trays).every(({ since = 0 }) => since <= state.step) &&
    areAllDifferent([...carriers, ...ofLinen]) &&
    areAllDifferent([...carriers, ...ofTowels])
  )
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
        paidAt <= step && amount === amountFor(fullPrice, stars, config),
    ) &&
    guests.every(({ id, plan }) => plan === "leave" || !payers.has(id))
  )
}

/** A key is on the rack, or with a player, or with who has its room. */
const areKeysRight: Rule = (_, { players, guests, keys, visit }) => {
  const playerIds = idsOf(players)
  const isServed = visit !== null && "served" in visit
  return Object.entries(keys).every(([map, holder]) => {
    if (holder === "rack") return true
    if (holder.kind === "player") return playerIds.has(holder.id)
    if (map === MASTER_BEDROOM && holder.id === VISITOR && isServed) return true
    return guests.some(
      ({ id, room, plan }) =>
        id === holder.id && room === map && plan !== "leave",
    )
  })
}

/** Nobody has or is to get a closed room, cleans it or is shut in, and its door is shut. */
const areClosedRoomsRight: Rule = (world, state, config) => {
  const { players, guests, maid } = state
  const everybody = [...players, ...guests, ...(maid.here ? [maid.here] : [])]
  return state.closedRooms.every(
    (room) =>
      !everybody.some(({ place }) => isInSuite(world, room, place)) &&
      !isTaken(state.guests, room) &&
      !isReserved(world, state, room, config) &&
      state.maid.here?.room !== room &&
      !state.doors[doorOf(world, room)?.id ?? ""],
  )
}

/** Each tray is in one place, and nobody eats for longer than they do. */
const areTraysRight: Rule = (_, state, config) => {
  const { kitchen, trays } = state
  if (!kitchen) return true
  const { eaten = {}, sink, work } = kitchen
  const latest = timeOf(state, config) + config.breakfast.eats
  return (
    traysLeft(state, config) >= 0 &&
    !Object.keys(eaten).some((id) => Object.hasOwn(trays, id)) &&
    Object.values(eaten).every(({ until }) => until <= latest) &&
    !(work && !sink)
  )
}

/**
 * Nobody is in the kitchen while it is shut, nor its door open. It is there once the inn
 * has bought it, and opens tomorrow at the latest. Nothing is made there before that, nor
 * since later than now.
 */
const isKitchenRight: Rule = (world, state, config) => {
  const { step, players, guests, maid, kitchen, doors } = state
  const everybody = [...players, ...guests, ...(maid.here ? [maid.here] : [])]
  const today = dayOf(timeOf(state, config), config)
  return (
    state.innOwns.includes("kitchen") === (kitchen !== null) &&
    (kitchen === null ||
      (world.kitchen !== undefined &&
        kitchen.opensOn <= today + 1 &&
        [kitchen.toast, kitchen.eggs].every(
          (since) =>
            since === undefined ||
            (since <= step && isKitchenOpen(state, config)),
        ))) &&
    (isKitchenOpen(state, config) ||
      (!everybody.some(({ place }) => roomAt(world, place) === world.kitchen) &&
        !doors[kitchenDoorOf(world)?.id ?? ""]))
  )
}

/**
 * What is repaired has been closed by the storm, and is closed until the day on which it
 * is open again: the next one at the latest.
 */
const areRepairsRight: Rule = (_, state, config) => {
  const { reopensOn, closedRooms, stormHit } = state
  const today = dayOf(timeOf(state, config), config)
  return Object.entries(reopensOn).every(
    ([room, day]) =>
      Object.hasOwn(stormHit, room) &&
      day <= today + 1 &&
      closedRooms.includes(room) === day > today,
  )
}

/**
 * What Sally is paid more for changes once a day at most, after her first and until the
 * next one. She only speaks of it once it has, and only helps herself to coffee on a day
 * for which it is agreed on.
 */
const areExtrasRight: Rule = (_, state, config) => {
  const { extras, maid } = state
  const now = timeOf(state, config)
  const today = dayOf(now, config)
  const { lasts, looksAgain } = config.maid.extras.coffeeBreaks
  const coffee = maid.here?.coffee
  return (
    Object.values(extras).every((days) =>
      days.every(
        (day, i) =>
          day > (days[i - 1] ?? config.maid.firstDay) && day <= today + 1,
      ),
    ) &&
    (maid.tells ?? []).every((id) =>
      extras[id].some((day) => day <= maid.day),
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

const RULES: readonly Rule[] = [
  ...[areEventsInTime, isWindInTime, areIdsTheirOwn],
  ...[areOnesWithMouseRight, areInLobbyRight, areGuestsInTime],
  ...[areDoorsLeftOpen, isPhoneRight, isTalkRight, areInBedRight],
  ...[areThingsOfInn, isLaundryRight, areHandsRight],
  ...[areTakingsRight, areKeysRight, areClosedRoomsRight],
  ...[areRepairsRight, areExtrasRight, isCoffeeRight, isKitchenRight],
  ...[areOrdersRight, areTraysRight],
]

/** Whether all in a state goes together, whose parts are each right by themselves. */
export const goesTogether: Rule = (world, state, config) =>
  RULES.every((isRight) => isRight(world, state, config))
