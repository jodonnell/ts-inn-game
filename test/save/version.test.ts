import { createHash } from "node:crypto"
import { expect, it } from "vitest"
import { SAVE_VERSION, writeSave } from "@/src/save/format"
import { awaitBat, bringBat } from "@/src/sim/bat"
import { isRising, isUpset } from "@/src/sim/beds"
import { brokenIn } from "@/src/sim/boards"
import { isBroken } from "@/src/sim/disrepair"
import { sendChoir } from "@/src/sim/choir"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import { foamSpotsOf } from "@/src/sim/foam"
import { isLooseGoose, sendGoose } from "@/src/sim/goose"
import { bedNight as nightOf } from "../sim/bedNight"
import { NO_INPUT } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { leakSpots } from "@/src/sim/leaks"
import { bigBagIdOf } from "@/src/sim/litter"
import { sendSkunk } from "@/src/sim/skunk"
import { lockIn } from "@/src/sim/lockedIn"
import { dropNumbers } from "@/src/sim/numbers"
import { innWorld } from "@/src/sim/rooms"
import { setWasherOff } from "@/src/sim/walkingWasher"
import {
  createGame,
  type GameState,
  type Goose,
  type Guest,
} from "@/src/sim/state"
import { mostSleepwalkSteps } from "@/src/sim/sleepwalking"
import { tick } from "@/src/sim/tick"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { WRAPPERS } from "@/src/sim/wrappers"
import { innItemsIn, itemsIn } from "@/src/sim/shop"
import { bringSnow } from "@/src/sim/snowballs"
import { blownTo, WIND } from "@/src/sim/wind"
import {
  at,
  DAY,
  HOUR,
  fridayNight,
  stayingFriday,
  until,
} from "../sim/saturday"
import { MACHINE, wanting } from "../sim/coffeeTime"
import {
  EAGER,
  morning as quietMorning,
  NEVER,
  untilSo,
} from "../sim/downstairs"
import { beforeEarly, isSeated, playedUntil } from "../sim/earlyMorning"
import { partyNight, singerOf } from "../sim/party"
import { COMES, valuersDay } from "../sim/valuersDay"
import { nightOfTwo } from "../sim/twoSingers"
import { beforeWalk } from "../sim/sleepwalkNight"
import { priscillasEvening } from "../sim/stagedEvening"
import { aTowel, towelsOf } from "../sim/towelsOf"
import { ASKS_AT, beforeAsking, playedTo } from "../sim/weddingDay"
import { NINE, stormyMorning, untilStormy } from "../sim/stormyDay"
import { playTogether } from "./stories"

/** A wedding that is to be asked for, and one with a guest who was shown to a seat. */
const wedding = (): GameState[] => {
  const paid = playedTo(beforeAsking(), ASKS_AT + 60)
  const seats = paid.wedding!.seats.map((_, i) =>
    i === 0 ? { seat: innWorld.seats[0].id, since: paid.step } : null,
  )
  const over = { how: "notReady", since: paid.step } as const
  return [
    beforeAsking(),
    { ...paid, wedding: { ...paid.wedding!, seats, over } },
    { ...paid, wedding: { ...paid.wedding!, ringBy: "ann" } },
  ]
}

/** A scene that one of two has asked to skip. */
const askedToSkip = () => {
  const players = ["ann", "bob"]
  const scene = createGame(innWorld, { seed: 1, players, scene: true })
  return tick(innWorld, scene, { ann: { ...NO_INPUT, interactPressed: true } })
}

/** The bank's valuer as he comes, lists something, and is shown round. */
const valued = (() => {
  const start = valuersDay(COMES - 1)
  const states = [start]
  let state = start
  const { waitSteps, shownSteps } = CONFIG.valuer
  for (let i = 0; i < 2 * (waitSteps + shownSteps); i += 1) {
    const here = state.valuer?.here
    const players = state.players.map((each) => ({
      ...each,
      place: here?.place ?? each.place,
    }))
    const isAtIt = state.valued !== undefined
    const press = { ...NO_INPUT, interactPressed: true }
    state = tick(
      innWorld,
      isAtIt ? { ...state, players, bags: {} } : state,
      isAtIt && !here?.shown ? { ann: press } : {},
    )
    if (i % 20 === 0) states.push(state)
  }
  return states
})()

/**
 * Every field in some data, and what it holds: `players[].id: string`. In a row, a list
 * of a list, each has its place: `mud[][3]: string`.
 */
const fieldsIn = (data: unknown, path = ""): string[] => {
  if (Array.isArray(data))
    return data.flatMap((each, i) =>
      fieldsIn(each, path.endsWith("[]") ? `${path}[${i}]` : `${path}[]`),
    )
  if (typeof data !== "object" || data === null)
    return [`${path}: ${data === null ? "null" : typeof data}`]
  return Object.entries(data).flatMap(([key, value]) =>
    fieldsIn(value, path ? `${path}.${key}` : key),
  )
}

/** One who won't check out. */
const wontGo = (guest: Guest): Guest => ({ ...guest, wontLeave: "holdsOut" })

/**
 * Every field in the states as a save writes them. Cobwebs, floorboards and the numbers of
 * rooms are all alike.
 */
const shapeOf = (states: readonly GameState[]) =>
  [
    ...new Set(
      states.flatMap((state) => {
        const { state: saved } = JSON.parse(writeSave(state)) as {
          state: unknown
        }
        return fieldsIn(saved).map((field) =>
          field.replace(
            /^(webs|boards|junk|numbers|wrongNumbers)\.[\w-]+/,
            "$1[]",
          ),
        )
      }),
    ),
  ].sort()

const hashOf = (data: unknown) =>
  createHash("sha256").update(JSON.stringify(data)).digest("hex").slice(0, 12)

/** The words for what guests do, as far as the story has them. */
const plansIn = (states: readonly GameState[]) => [
  ...new Set(states.flatMap(({ guests }) => guests.map(({ plan }) => plan))),
]

/** The numbers that a saved one is counted in or held against. */
const numbers = () => {
  const { unitsPerTile, stepsPerSecond, tapSteps, inspectSteps } = CONFIG
  const { playerHalfSize, mudEvery, mudWorkSteps, mudPatch } = CONFIG
  const { longWaitSteps, closeSteps, answerSteps } = CONFIG
  const { replySteps, personalities, running, backToSleepMinutes } = CONFIG
  const {
    riseSteps,
    mouse,
    panic,
    phone,
    towel,
    toilet,
    mudPatches,
    hallMud,
    minds,
  } = CONFIG
  const { tiredness, traits, purposes, hangover, singing, coffee } = CONFIG
  const { restless, fire, power, arrivals, linen, cobweb, board } = CONFIG
  const { maid } = CONFIG
  const patience = Object.entries(personalities).map(([id, each]) => [
    id,
    each.patience,
  ])
  return {
    ...{ unitsPerTile, stepsPerSecond, tapSteps, inspectSteps, longWaitSteps },
    ...{ playerHalfSize, mudEvery, mudWorkSteps, mudPatch, mudPatches },
    hallMudAlong: hallMud.along,
    ...{ closeSteps, answerSteps, replySteps },
    keptWaitingMinutes: CONFIG.keptWaitingMinutes,
    ...{ backToSleepMinutes, riseSteps },
    ...{ full: tiredness.full, craves: [coffee.full, coffee.rises] },
    wantsOut: [restless.full, restless.rises],
    hangoverUntil: hangover.until,
    singsAgainAfter: singing.again.after,
    purposes: Object.keys(purposes),
    rates: Object.values(traits).map(({ rises, falls }) => [rises, falls]),
    patience: Object.fromEntries(patience) as unknown,
    ...{ mouseSits: [mouse.sits, mouse.breath], dashSteps: panic.dashSteps },
    batSits: [CONFIG.bat.wings.sits, CONFIG.bat.wings.breath],
    yelpSteps: CONFIG.goose.yelpSteps,
    fumesSteps: CONFIG.skunk.fumesSteps,
    ...{ reekSteps: CONFIG.skunk.reekSteps, washSteps: CONFIG.skunk.washSteps },
    mouseCostsMore: panic.costsMoreAfter,
    sleepwalkSteps: mostSleepwalkSteps(CONFIG),
    ...{ runningSteps: running.steps, puffSteps: running.puffSteps },
    ...{ phoneRings: phone.ringMinutes, phoneTries: phone.tries },
    ...{ wishLateAfter: phone.lateAfter, towelsOut: towel.mostOut },
    canHolds: CONFIG.canHolds,
    luggage: [CONFIG.luggage.pieces, CONFIG.luggage.sizes],
    cart: [CONFIG.luggage.cart.size, CONFIG.luggage.cart.holds],
    valuerSteps: [CONFIG.valuer.stopSteps, CONFIG.valuer.shownSteps],
    cupsOut: coffee.mostOut,
    toiletWorkSteps: toilet.workSteps,
    toiletFloodSteps: toilet.floodSteps,
    fireWorkSteps: fire.workSteps,
    powerWorkSteps: power.workSteps,
    smoke: [CONFIG.smoke.most, CONFIG.smoke.clears],
    looseFusesWorkSteps: CONFIG.troubles.seance.fuses.workSteps,
    cobwebWorkSteps: cobweb.workSteps,
    boardWorkSteps: board.workSteps,
    mindsSteps: minds.steps,
    shabbyLooks: CONFIG.shabby.looks,
    linenOf: linen,
    sallysCoffee: [
      maid.extras.coffeeBreaks.lasts,
      maid.extras.coffeeBreaks.looksAgain,
    ],
    newGuests: {
      ...{ onFirst: arrivals.onFirst, comes: arrivals.comes },
      ...{ apart: arrivals.apart, later: arrivals.later },
    },
    looks: arrivals.looks,
    boughtHolds: {
      bins: CONFIG.innShop.biggerBins.holds,
      coffee: CONFIG.innShop.bigCoffeeMachine.holds,
      spares: CONFIG.innShop.spareLinen.spares,
    },
    named: CONFIG.named,
    leaks: CONFIG.leaks,
  }
}

/**
 * The place of each room in the inn and its size, and a hash of all that people
 * can't walk through.
 */
const rooms = () =>
  Object.fromEntries(
    Object.entries(innWorld.rooms).map(([name, room]) => {
      const { x, y, width, height, walls, furniture, fixtures, junk } = room
      const solid = hashOf([walls, furniture, fixtures, ...(junk ?? [])])
      return [name, `${width} x ${height} at ${x}, ${y}, ${solid}`]
    }),
  )

/** All cobwebs and broken floorboards there are, as a save has a list of each, by their ids */
const runDown = () => {
  const webs = Object.values(innWorld.rooms).flatMap(({ webs = [] }) => webs)
  const ids = [webs.map(({ id }) => id), [...brokenIn(innWorld)]]
  return ids.map((each) => `${each.length}, ${hashOf(each.toSorted())}`)
}

/** Of version 14, as a save writes it */
const SHAPE = [
  "ajar.hallway/lobby: number",
  "arrivals.came: number",
  "arrivals.day: number",
  "arrivals.due[]: number",
  "arrivals.met[]: string",
  "arrivals.reviewer: boolean",
  "bags.big-bag-supply-closet-0.count: number",
  "bags.big-bag-supply-closet-0.room: string",
  "bags.big-bag-supply-closet-0.x: number",
  "bags.big-bag-supply-closet-0.y: number",
  "bags.good-bust.room: string",
  "bags.good-bust.x: number",
  "bags.good-bust.y: number",
  "bags.good-candlestick.room: string",
  "bags.good-candlestick.x: number",
  "bags.good-candlestick.y: number",
  "bags.good-goldClock.room: string",
  "bags.good-goldClock.x: number",
  "bags.good-goldClock.y: number",
  "bags.good-gramophone.room: string",
  "bags.good-gramophone.x: number",
  "bags.good-gramophone.y: number",
  "bags.good-vase.room: string",
  "bags.good-vase.x: number",
  "bags.good-vase.y: number",
  "bar.glasses.glass-1.at.kind: string",
  "bar.glasses.glass-1.drink: string",
  "bar.glasses.glass-1.half: boolean",
  "bar.glasses.glass-2.at.by: string",
  "bar.glasses.glass-2.at.kind: string",
  "bar.glasses.glass-3.at.kind: string",
  "bar.glasses.glass-3.at.seat: string",
  "bar.next: number",
  "bar.opensOn: number",
  "bar.pours.beer.by: string",
  "bar.pours.beer.over: boolean",
  "bar.pours.beer.steps: number",
  "bar.pours.cocktail.by: string",
  "bar.pours.cocktail.steps: number",
  "bar.pours.glasses.by: string",
  "bar.pours.glasses.steps: number",
  "bar.pours.whiskey.by: string",
  "bar.pours.whiskey.steps: number",
  "bat.dark[]: string",
  "bat.flies.place.room: string",
  "bat.flies.place.x: number",
  "bat.flies.place.y: number",
  "bat.flies.random: number",
  "bat.flies.sits: number",
  "bat.flies.way[].room: string",
  "bat.flies.way[].x: number",
  "bat.flies.way[].y: number",
  "bat.seenBy[]: string",
  "bat.until: number",
  "batComesBy: number",
  "bedWaits: number",
  "bees.leaves: boolean",
  "bees.place.room: string",
  "bees.place.x: number",
  "bees.place.y: number",
  "bees.random: number",
  "bees.rests: number",
  "bees.smells: boolean",
  "bees.way[].room: string",
  "bees.way[].x: number",
  "bees.way[].y: number",
  "bell.since: number",
  "bell.work: number",
  "bins.room-1: number",
  "bins.room-3: number",
  "bins.room-5: number",
  "boards[].work: number",
  "boards[]: number",
  "bobWrites: number",
  "bookings.call.at: number",
  "bookings.call.room: string",
  "bookings.call.who: string",
  "bookings.day: number",
  "bookings.kept.at: number",
  "bookings.kept.guest: string",
  "bookings.kept.room: string",
  "bookings.kept.who: string",
  "bookings.random: number",
  "brokenBed.goesHome: boolean",
  "brokenBed.guest: string",
  "brokenBed.heldBy[]: string",
  "brokenBed.room: string",
  "brokenBed.since: number",
  "brokenBed.spare.room: string",
  "brokenBed.spare.x: number",
  "brokenBed.spare.y: number",
  "brokenBed.takes: boolean",
  "buckets[][0]: number",
  "buckets[][1]: string",
  "buckets[][2]: number",
  "buckets[][3]: number",
  "buckets[][4]: number",
  "bus.blocked.room-1: number",
  "bus.came: number",
  "bus.random: number",
  "bus.riders[][0]: string",
  "bus.riders[][1]: number",
  "bus.riders[][2]: string",
  "bus.riders[][3]: number",
  "bus.riders[][4]: number",
  "bus.riders[][5]: string",
  "bus.riders[][6]: number",
  "bus.riders[][7].room: string",
  "bus.riders[][7].says.line: string",
  "bus.riders[][7].says.since: number",
  "bus.riders[][7].through.from: string",
  "bus.riders[][7].through.shut: boolean",
  "bus.riders[][7].through.to: string",
  "cans.supply-closet: number",
  "cart.ahead.x: number",
  "cart.ahead.y: number",
  "cart.by: string",
  "cart.kind: string",
  "cart.room: string",
  "cart.x: number",
  "cart.y: number",
  "cat.on: string",
  "cat.random: number",
  "cat.until: number",
  "choir[][0]: number",
  "choir[][0]: string",
  "choir[][1]: number",
  "choir[][2]: number",
  "choir[][2]: string",
  "choir[][3]: number",
  "choir[][4]: number",
  "choir[][4]: string",
  "choir[][5]: number",
  "choir[][5]: string",
  "choir[][6]: number",
  "choir[][7]: number",
  "choir[][8][]: number",
  "choir[][8][]: string",
  "clocks.all[]: number",
  "clocks.all[][0]: number",
  "clocks.all[][1]: number",
  "clocks.by: string",
  "clocks.day: number",
  "clocks.hasLeft: boolean",
  "clocks.room: string",
  "closedRooms[]: string",
  "cups.cup-1.by: string",
  "cups.cup-1.kind: string",
  "cups.cup-1.room: string",
  "cups.cup-1.x: number",
  "cups.cup-1.y: number",
  "dog.barks.door: string",
  "dog.barks.since: number",
  "dog.content: number",
  "dog.does: string",
  "dog.leader: string",
  "dog.out: number",
  "dog.owner: string",
  "dog.paws: number",
  "dog.place.room: string",
  "dog.place.x: number",
  "dog.place.y: number",
  "dog.random: number",
  "dog.room: string",
  "dog.sinceMud: number",
  "dog.until: number",
  "dog.way[].room: string",
  "dog.way[].x: number",
  "dog.way[].y: number",
  "dogComesOn: number",
  "doors.hallway/lobby: boolean",
  "doors.hallway/room-1: boolean",
  "doors.hallway/room-2: boolean",
  "doors.hallway/room-3: boolean",
  "doors.hallway/room-4: boolean",
  "doors.hallway/room-5: boolean",
  "doors.hallway/supply-closet: boolean",
  "doors.lobby/manager-room: boolean",
  "doors.lobby/street: boolean",
  "dumpsters.street: number",
  "earned.day: number",
  "earned.inAll: number",
  "earned.onDay: number",
  "eggMoney: number",
  "extras.coffeeBreaks[]: number",
  "extras.fullDays[]: number",
  "extras.gum[]: number",
  "feud.carried: boolean",
  "feud.message: number",
  "feud.pair[]: string",
  "feud.until: number",
  "feud.warmth: number",
  "feudWaits: number",
  "fire.fed: number",
  "fixtures.bed-1.done: boolean",
  "fixtures.bed-1.linen: string",
  "fixtures.bed-1.work: number",
  "fixtures.bed-2.done: boolean",
  "fixtures.bed-3.done: boolean",
  "fixtures.bed-3.linen: string",
  "fixtures.bed-4.done: boolean",
  "fixtures.bed-4.linen: string",
  "fixtures.bed-5.done: boolean",
  "fixtures.bed-5.linen: string",
  "fixtures.coffee-machine.cups: number",
  "fixtures.coffee-machine.done: boolean",
  "foam.since: number",
  "foam.spots[]: number",
  "foam.stopped: number",
  "foam.work: number",
  "fumes.left: number",
  "fumes.room: string",
  "geyser.next.at: number",
  "geyser.next.room: string",
  "geyser.next.work: number",
  "geyser.since: number",
  "geyser.spreadsFrom: number",
  "geyser.toilets.room-1.since: number",
  "geyser.toilets.room-1.work: number",
  "geyser.toilets.room-2: string",
  "goose.after.id: string",
  "goose.after.kind: string",
  "goose.does: string",
  "goose.door: string",
  "goose.last.id: string",
  "goose.last.kind: string",
  "goose.place.room: string",
  "goose.place.x: number",
  "goose.place.y: number",
  "goose.since: number",
  "goose.to.room: string",
  "goose.to.x: number",
  "goose.to.y: number",
  "goose.way[].room: string",
  "goose.way[].x: number",
  "goose.way[].y: number",
  "goose: string",
  "gooseReturns.inSince: number",
  "gooseReturns.openSince: number",
  "gooseReturns: string",
  "grudge.id: string",
  "grudge.kind: string",
  "guests[][0]: string",
  "guests[][10]: number",
  "guests[][11]: number",
  "guests[][12].alarm: number",
  "guests[][12].answer: string",
  "guests[][12].asks: string",
  "guests[][12].asksDown: number",
  "guests[][12].astray.looked: number",
  "guests[][12].astray.room: string",
  "guests[][12].ate.costs: number",
  "guests[][12].ate.were[]: string",
  "guests[][12].awaitsLuggage: number",
  "guests[][12].bar.day: number",
  "guests[][12].bar.had: number",
  "guests[][12].bar.most: number",
  "guests[][12].bar.since: number",
  "guests[][12].bar.until: number",
  "guests[][12].bar.wants: string",
  "guests[][12].bat.outAt: number",
  "guests[][12].bat.steps: number",
  "guests[][12].bellSteps: number",
  "guests[][12].bids: string",
  "guests[][12].bitten.back.room: string",
  "guests[][12].bitten.back.x: number",
  "guests[][12].bitten.back.y: number",
  "guests[][12].bitten.returns: boolean",
  "guests[][12].bitten.steps: number",
  "guests[][12].bitten.way[].room: string",
  "guests[][12].bitten.way[].x: number",
  "guests[][12].bitten.way[].y: number",
  "guests[][12].bob: string",
  "guests[][12].booked: string",
  "guests[][12].breakfast.by: number",
  "guests[][12].breakfast.what: string",
  "guests[][12].busyUntil: number",
  "guests[][12].calledAt: number",
  "guests[][12].checkOutAt: number",
  "guests[][12].cheese.does: string",
  "guests[][12].cheese.may: boolean",
  "guests[][12].cheese.since: number",
  "guests[][12].claims.proof: string",
  "guests[][12].claims.room: string",
  "guests[][12].claims.sitsIn: boolean",
  "guests[][12].cup: number",
  "guests[][12].decided: number",
  "guests[][12].doing.flees: number",
  "guests[][12].doing.from: string",
  "guests[][12].doing.rises: number",
  "guests[][12].doing.sleepwalks: string",
  "guests[][12].doing.steps: number",
  "guests[][12].doing.then.from: string",
  "guests[][12].doing.then.rises: number",
  "guests[][12].doing.then.then: string",
  "guests[][12].doing.then: string",
  "guests[][12].doing.to: string",
  "guests[][12].doing.upset: number",
  "guests[][12].doing: string",
  "guests[][12].doorLeft: number",
  "guests[][12].doorLeft: string",
  "guests[][12].drank: boolean",
  "guests[][12].duet.back: number",
  "guests[][12].duet.with: string",
  "guests[][12].early.told.boards: number",
  "guests[][12].early.told.coffee: number",
  "guests[][12].early.told.litter: number",
  "guests[][12].early.told.webs: number",
  "guests[][12].early.until: number",
  "guests[][12].fedUp: number",
  "guests[][12].foundAsleep[]: number",
  "guests[][12].freedAt: number",
  "guests[][12].gooseBit: string",
  "guests[][12].hallMud: number",
  "guests[][12].helpedAt: number",
  "guests[][12].hiccups.seen[].at: number",
  "guests[][12].hiccups.seen[].player: string",
  "guests[][12].hiccups.until: number",
  "guests[][12].hiccups.wary: number",
  "guests[][12].hiccups.water: number",
  "guests[][12].hides.at: string",
  "guests[][12].hides.searched[]: string",
  "guests[][12].hides.until: number",
  "guests[][12].hourOff.told: number",
  "guests[][12].hourOff: string",
  "guests[][12].is: string",
  "guests[][12].keepsakes: string",
  "guests[][12].kept: number",
  "guests[][12].lastOutburst: string",
  "guests[][12].looked: number",
  "guests[][12].luggageCame: string",
  "guests[][12].luggageDown: string",
  "guests[][12].mouseSteps: number",
  "guests[][12].mudLeft: number",
  "guests[][12].named: string",
  "guests[][12].nearBoards: number",
  "guests[][12].nearWebs: number",
  "guests[][12].newBed.at: number",
  "guests[][12].newBed.came: string",
  "guests[][12].onCall.by: string",
  "guests[][12].onCall.since: number",
  "guests[][12].onCall.what: string",
  "guests[][12].outing.at: number",
  "guests[][12].outing.lasts: number",
  "guests[][12].plumber.isReal: boolean",
  "guests[][12].plumber.jobs.rooms[]: string",
  "guests[][12].plumber.jobs.steps: number",
  "guests[][12].plumber.knows: string",
  "guests[][12].pottersTo.room: string",
  "guests[][12].pottersTo.x: number",
  "guests[][12].pottersTo.y: number",
  "guests[][12].promised: string",
  "guests[][12].reserves: string",
  "guests[][12].ring: string",
  "guests[][12].says.line: string",
  "guests[][12].says.room: string",
  "guests[][12].says.since: number",
  "guests[][12].seat: string",
  "guests[][12].seesLitter: number",
  "guests[][12].sentTo: string",
  "guests[][12].shift.from: number",
  "guests[][12].shift.until: number",
  "guests[][12].shower.inTowel: boolean",
  "guests[][12].shower.on: number",
  "guests[][12].shower.since: number",
  "guests[][12].sinceMud: number",
  "guests[][12].slipped: number",
  "guests[][12].smokedOut: string",
  "guests[][12].snack.day: number",
  "guests[][12].snack.dropsAt: number",
  "guests[][12].snack.left: string",
  "guests[][12].tells.also: string",
  "guests[][12].tells.by: string",
  "guests[][12].thief.carries: string",
  "guests[][12].thief.caught: boolean",
  "guests[][12].thief.goes: string",
  "guests[][12].thief.nextAt: number",
  "guests[][12].thief.took.mug: number",
  "guests[][12].thief.took.sheets: number",
  "guests[][12].thief.took.towel: number",
  "guests[][12].through.from: string",
  "guests[][12].through.shut: boolean",
  "guests[][12].through.to: string",
  "guests[][12].tipsy.again: number",
  "guests[][12].tipsy.hushed: number",
  "guests[][12].tipsy.voice: string",
  "guests[][12].toddler: string",
  "guests[][12].trainAt: number",
  "guests[][12].trevor: string",
  "guests[][12].unanswered: number",
  "guests[][12].waited: null",
  "guests[][12].waited: number",
  "guests[][12].wants.since: number",
  "guests[][12].wants.what: string",
  "guests[][12].woken: number",
  "guests[][12].wontLeave: string",
  "guests[][12].wrong: string",
  "guests[][13]: number",
  "guests[][14]: number",
  "guests[][15]: number",
  "guests[][16]: number",
  "guests[][17]: number",
  "guests[][18]: number",
  "guests[][19]: number",
  "guests[][1]: number",
  "guests[][20]: number",
  "guests[][21]: number",
  "guests[][22]: number",
  "guests[][2]: string",
  "guests[][3]: string",
  "guests[][4]: number",
  "guests[][4]: string",
  "guests[][5]: number",
  "guests[][6].doing: string",
  "guests[][6].fedUp: number",
  "guests[][6].is: string",
  "guests[][6].mudLeft: number",
  "guests[][6].seat: string",
  "guests[][6].sinceMud: number",
  "guests[][6]: number",
  "guests[][7]: string",
  "guests[][8]: null",
  "guests[][8]: string",
  "guests[][9]: string",
  "handyman.day: number",
  "handyman.here.busy.id: string",
  "handyman.here.busy.steps: number",
  "handyman.here.place.room: string",
  "handyman.here.place.x: number",
  "handyman.here.place.y: number",
  "handyman.here.says.line: string",
  "handyman.here.says.since: number",
  "handyman.here.through.from: string",
  "handyman.here.through.shut: boolean",
  "handyman.here.through.to: string",
  "handyman.hired[]: number",
  "handyman.random: number",
  "handyman.shift.from: number",
  "handyman.shift.until: number",
  "handyman.turnsUp: string",
  "hen.bird.flees: boolean",
  "hen.bird.goesHome: boolean",
  "hen.bird.lays: number",
  "hen.bird.place.room: string",
  "hen.bird.place.x: number",
  "hen.bird.place.y: number",
  "hen.bird.random: number",
  "hen.bird.sits: number",
  "hen.bird.way[].room: string",
  "hen.bird.way[].x: number",
  "hen.bird.way[].y: number",
  "hen.eggs[].id: string",
  "hen.eggs[].place.room: string",
  "hen.eggs[].place.x: number",
  "hen.eggs[].place.y: number",
  "hen.laid: number",
  "innOwns[]: string",
  "inspections[][0]: number",
  "inspections[][1]: number",
  "inspections[][2]: number",
  "inspections[][3].mud: number",
  "inspector.looks: number",
  "inspector.noted[]: number",
  "inspector.noted[]: string",
  "inspector.place.room: string",
  "inspector.place.x: number",
  "inspector.place.y: number",
  "inspector.says.line: string",
  "inspector.says.since: number",
  "inspector.seen[]: string",
  "inspector.stalled.by: string",
  "inspector.stalled.left: number",
  "inspector.stalls.chat: number",
  "inspector.stalls.coffee: number",
  "inspector.through.from: string",
  "inspector.through.shut: boolean",
  "inspector.through.to: string",
  "inspector.writes: number",
  "junkSpent.metal: number",
  "junkSpent.paid: number",
  "junkSpent.wood: number",
  "junk[].work: number",
  "junk[]: number",
  "keepsakes.keepsake-clock.by: string",
  "keepsakes.keepsake-clock.kind: string",
  "keepsakes.keepsake-clock.room: string",
  "keepsakes.keepsake-clock.x: number",
  "keepsakes.keepsake-clock.y: number",
  "keepsakes.keepsake-hatbox.by: string",
  "keepsakes.keepsake-hatbox.kind: string",
  "keepsakes.keepsake-hatbox.room: string",
  "keepsakes.keepsake-hatbox.x: number",
  "keepsakes.keepsake-hatbox.y: number",
  "keepsakes.keepsake-portrait.room: string",
  "keepsakes.keepsake-portrait.x: number",
  "keepsakes.keepsake-portrait.y: number",
  "keepsakes.keepsake-silverCandlestick.room: string",
  "keepsakes.keepsake-silverCandlestick.x: number",
  "keepsakes.keepsake-silverCandlestick.y: number",
  "keepsakes.keepsake-teapot.by: string",
  "keepsakes.keepsake-teapot.kind: string",
  "keepsakes.keepsake-teapot.room: string",
  "keepsakes.keepsake-teapot.x: number",
  "keepsakes.keepsake-teapot.y: number",
  "keepsakes.mothers-box.by: string",
  "keepsakes.mothers-box.kind: string",
  "keys.room-1.id: string",
  "keys.room-1.kind: string",
  "keys.room-3.id: string",
  "keys.room-3.kind: string",
  "kitchen.eaten.breakfast-tray-3.room: string",
  "kitchen.eaten.breakfast-tray-3.until: number",
  "kitchen.eggs: number",
  "kitchen.gone.eggs: number",
  "kitchen.gone.toast: number",
  "kitchen.left.eggs: number",
  "kitchen.left.toast: number",
  "kitchen.opensOn: number",
  "kitchen.sink: number",
  "kitchen.toast: number",
  "kitchen.work: number",
  "laundry.dryer.sheets: number",
  "laundry.dryer.towels: number",
  "laundry.dryer.until: number",
  "laundry.lent.room-1: number",
  "laundry.sheets: number",
  "laundry.towels: number",
  "laundry.washer.sheets: number",
  "laundry.washer.towels: number",
  "laundry.washer.until: number",
  "leaks[][0]: number",
  "leaks[][1]: number",
  "lightsBackAt: number",
  "linen.linen-1.by: string",
  "linen.linen-1.is: string",
  "linen.linen-1.kind: string",
  "linen.linen-1.room: string",
  "linen.linen-1.x: number",
  "linen.linen-1.y: number",
  "litter.bottle-1.room: string",
  "litter.bottle-1.x: number",
  "litter.bottle-1.y: number",
  "litter.newspaper-1.room: string",
  "litter.newspaper-1.x: number",
  "litter.newspaper-1.y: number",
  "litter.pillow-1.by: string",
  "litter.pillow-1.kind: string",
  "litter.pillow-1.room: string",
  "litter.pillow-1.x: number",
  "litter.pillow-1.y: number",
  "litter.room-1-bottle.room: string",
  "litter.room-1-bottle.x: number",
  "litter.room-1-bottle.y: number",
  "litter.room-1-towels.kind: string",
  "litter.room-1-towels.room: string",
  "litter.room-1-towels.x: number",
  "litter.room-1-towels.y: number",
  "litter.room-3-cards.room: string",
  "litter.room-3-cards.x: number",
  "litter.room-3-cards.y: number",
  "litter.room-3-shoe.room: string",
  "litter.room-3-shoe.x: number",
  "litter.room-3-shoe.y: number",
  "litter.room-3-towels.kind: string",
  "litter.room-3-towels.room: string",
  "litter.room-3-towels.x: number",
  "litter.room-3-towels.y: number",
  "litter.room-4-book.room: string",
  "litter.room-4-book.x: number",
  "litter.room-4-book.y: number",
  "litter.room-4-cards.room: string",
  "litter.room-4-cards.x: number",
  "litter.room-4-cards.y: number",
  "litter.room-4-towels.kind: string",
  "litter.room-4-towels.room: string",
  "litter.room-4-towels.x: number",
  "litter.room-4-towels.y: number",
  "litter.sock-1.room: string",
  "litter.sock-1.x: number",
  "litter.sock-1.y: number",
  "litter.takeaway-1.room: string",
  "litter.takeaway-1.x: number",
  "litter.takeaway-1.y: number",
  "litter.towels-1.kind: string",
  "litter.towels-1.room: string",
  "litter.towels-1.x: number",
  "litter.towels-1.y: number",
  "litter.tray-1.room: string",
  "litter.tray-1.x: number",
  "litter.tray-1.y: number",
  "lockedIn.door: string",
  "lockedIn.guest: string",
  "lockedIn.jams: number",
  "lockedIn.mark: string",
  "lockedIn.since: number",
  "luggage.guest-1[][0]: string",
  "luggage.guest-1[][1].by: string",
  "luggage.guest-1[][1].kind: string",
  "luggage.guest-1[][1]: string",
  "luggage.guest-1[][2]: number",
  "luggage.guest-1[][3]: number",
  "maid.day: number",
  "maid.here.busy.id: string",
  "maid.here.busy.steps: number",
  "maid.here.coffee.had: boolean",
  "maid.here.coffee.until: number",
  "maid.here.place.room: string",
  "maid.here.place.x: number",
  "maid.here.place.y: number",
  "maid.here.room: string",
  "maid.here.says.line: string",
  "maid.here.says.since: number",
  "maid.here.smokes: number",
  "maid.here.smokes: string",
  "maid.here.through.from: string",
  "maid.here.through.shut: boolean",
  "maid.here.through.to: string",
  "maid.random: number",
  "maid.shift.from: number",
  "maid.shift.until: number",
  "maid.tells[]: string",
  "mice.room-1.nested: boolean",
  "mice.room-1.place.room: string",
  "mice.room-1.place.x: number",
  "mice.room-1.place.y: number",
  "mice.room-1.random: number",
  "mice.room-1.sits: number",
  "mice.room-3.place.room: string",
  "mice.room-3.place.x: number",
  "mice.room-3.place.y: number",
  "mice.room-3.random: number",
  "mice.room-3.sits: number",
  "mice.room-3.way[].room: string",
  "mice.room-3.way[].x: number",
  "mice.room-3.way[].y: number",
  "mice.room-3: string",
  "mother.asked: boolean",
  "mother.cold: number",
  "mother.left: number",
  "mother.look: number",
  "mother.missed: number",
  "mother.ringsAt: number",
  "mother.says.line: string",
  "mother.says.since: number",
  "mother.told: number",
  "mother.waits: number",
  "mud[][0]: number",
  "mud[][1]: number",
  "mud[][1]: string",
  "mud[][2]: number",
  "mud[][3]: string",
  "mud[][4]: string",
  "mud[][5].work: number",
  "nap.awake[].by: string",
  "nap.awake[].since: number",
  "nap.awake[].who: number",
  "nap.leaves: number",
  "nap.random: number",
  "nap.since: number",
  "noVacancy: boolean",
  "numbers[]: number",
  "numbers[][0].by: string",
  "numbers[][0].kind: string",
  "numbers[][0]: string",
  "numbers[][1]: number",
  "numbers[][2]: number",
  "oldKeys[][0].by: string",
  "oldKeys[][0].kind: string",
  "oldKeys[][0]: string",
  "oldKeys[][1]: number",
  "oldKeys[][2]: number",
  "otherLobby.asked: boolean",
  "otherLobby.found: number",
  "otherLobby.inn: string",
  "otherLobby.left: number",
  "otherLobby.looks[]: number",
  "otherLobby.lost: number",
  "otherLobby.met: number",
  "otherLobby.missed: number",
  "otherLobby.ringsAt: number",
  "otherLobby.says.line: string",
  "otherLobby.says.since: number",
  "otherLobby.since: number",
  "paidUp: number",
  "parrot.heard: string",
  "parrot.says.line: string",
  "parrot.says.since: number",
  "party.comes: boolean",
  "party.ends.at: number",
  "party.ends.went: string",
  "party.friends[].hid: number",
  "party.friends[].id: string",
  "party.friends[].look: number",
  "party.friends[].place.room: string",
  "party.friends[].place.x: number",
  "party.friends[].place.y: number",
  "party.friends[].says.line: string",
  "party.friends[].says.since: number",
  "party.friends[].spot: string",
  "party.friends[].through.from: string",
  "party.friends[].through.shut: boolean",
  "party.friends[].through.to: string",
  "party.friends[].up: boolean",
  "party.guest: string",
  "party.held.since: number",
  "party.held.times: number",
  "party.since: number",
  "party.told: number",
  "partyWaits: number",
  "payments[][0]: string",
  "payments[][1]: string",
  "payments[][2]: number",
  "payments[][3]: number",
  "payments[][4]: number",
  "payments[][5][]: string",
  "payments[][6]: number",
  "payments[][7]: boolean",
  "phone.calls[]: number",
  "phone.calls[][0]: number",
  "phone.calls[][1]: string",
  "phone.calls[][2]: string",
  "phone.calls[][3]: number",
  "phone.calls[][4]: string",
  "phone.day: number",
  "phone.last: string",
  "phone.random: number",
  "phone.rings.by: string",
  "phone.rings.since: number",
  "pileUp: number",
  "playFrom: null",
  "playFrom: number",
  "players[].away: boolean",
  "players[].bitten.by: string",
  "players[].bitten.left: number",
  "players[].bitten.moveX: number",
  "players[].bitten.moveY: number",
  "players[].eggs: number",
  "players[].id: string",
  "players[].inBed: number",
  "players[].lastKindWord: string",
  "players[].owns[]: string",
  "players[].page: string",
  "players[].place.room: string",
  "players[].place.x: number",
  "players[].place.y: number",
  "players[].reads: number",
  "players[].reeks.left: number",
  "players[].reeks.work: number",
  "players[].said.choice: string",
  "players[].said.room: string",
  "players[].said.since: number",
  "players[].skips: boolean",
  "players[].talk.guest: string",
  "players[].talk.line: string",
  "players[].talk.since: number",
  "players[].workIn: number",
  "power.back: number",
  "power.byHand: boolean",
  "power.out: number",
  "power.work: number",
  "power: null",
  "priscilla.asked: boolean",
  "priscilla.guest: string",
  "priscilla.lays: number",
  "priscilla.since: number",
  "priscilla.took[]: string",
  "priscilla.wants: boolean",
  "priscillaWaits: number",
  "raccoon.does: string",
  "raccoon.flees: boolean",
  "raccoon.leaves: boolean",
  "raccoon.loot: number",
  "raccoon.place.room: string",
  "raccoon.place.x: number",
  "raccoon.place.y: number",
  "raccoon.random: number",
  "raccoon.sits: number",
  "raccoon.way[].room: string",
  "raccoon.way[].x: number",
  "raccoon.way[].y: number",
  "random: number",
  "reopensOn.room-5: number",
  "rewards[].amount: number",
  "rewards[].paidAt: number",
  "ring.by: string",
  "ring.since: number",
  "ring.up: number",
  "ring.work: number",
  "ring: string",
  "roused: number",
  "seance.circle[].guest: string",
  "seance.circle[].seat: string",
  "seance.loose.since: number",
  "seance.loose.work: number",
  "seance.next: number",
  "seance.random: number",
  "seance.since: number",
  "seance.teeth.at.room: string",
  "seance.teeth.at.x: number",
  "seance.teeth.at.y: number",
  "seance.teeth.by: string",
  "seance.until: number",
  "seanceBy: number",
  "shoe.asked: boolean",
  "shoe.id: string",
  "shoe.left: number",
  "shoe.look: number",
  "shoe.missed: number",
  "shoe.ringsAt: number",
  "shoe.says.line: string",
  "shoe.says.since: number",
  "shoe.told: number",
  "singersGo: number",
  "skunk.does: string",
  "skunk.place.room: string",
  "skunk.place.x: number",
  "skunk.place.y: number",
  "skunk.since: number",
  "skunk.sprayed: number",
  "skunk.way[].room: string",
  "skunk.way[].x: number",
  "skunk.way[].y: number",
  "smoke.since: number",
  "smoke.thick: number",
  "smoke.work: number",
  "snowFight.balls[][0]: string",
  "snowFight.balls[][1]: number",
  "snowFight.balls[][2]: number",
  "snowFight.balls[][3][]: number",
  "snowFight.balls[][3][]: string",
  "snowFight.balls[][4][]: number",
  "snowFight.balls[][4][]: string",
  "snowFight.balls[][5]: string",
  "snowFight.fighters[][0]: string",
  "snowFight.fighters[][1]: number",
  "snowFight.fighters[][2]: number",
  "snowFight.fighters[][3]: number",
  "snowFight.fighters[][4]: number",
  "snowFight.fighters[][5][]: number",
  "snowFight.fighters[][5][]: string",
  "snowFight.fighters[][6][][0]: string",
  "snowFight.fighters[][6][][1]: number",
  "snowFight.fighters[][6][][2]: number",
  "snowFight.fighters[][7].goesHome: boolean",
  "snowFight.fighters[][7].opened: boolean",
  "snowFight.random: number",
  "snowFight.since: number",
  "spent.fines: number",
  "spent.mortgage: number",
  "spent.shop: number",
  "spent.stolen: number",
  "spent.wages: number",
  "step: number",
  "stories.letters: number",
  "stormHit.room-4: number",
  "stormHit.room-5: number",
  "stormIn.due[]: number",
  "stormIn.from: number",
  "stormIn.random: number",
  "stormIn.until: number",
  "strayBob.by: string",
  "strayBob.does: string",
  "strayBob.look: number",
  "strayBob.missed: number",
  "strayBob.place.room: string",
  "strayBob.place.x: number",
  "strayBob.place.y: number",
  "strayBob.ringsAt: number",
  "strayBob.says.line: string",
  "strayBob.says.since: number",
  "strayBob.since: number",
  "strayBob.through.from: string",
  "strayBob.through.shut: boolean",
  "strayBob.through.to: string",
  "strayBob.to: string",
  "strayBob.tried[]: string",
  "strayBob.wife: string",
  "takenBefore: number",
  "thiefWaits: number",
  "tips: number",
  "toddler.brought: boolean",
  "toddler.by: string",
  "toddler.does: string",
  "toddler.far: number",
  "toddler.home: string",
  "toddler.place.room: string",
  "toddler.place.x: number",
  "toddler.place.y: number",
  "toddler.prints: number",
  "toddler.random: number",
  "toddler.rests: number",
  "toddler.since: number",
  "toddler.way[].room: string",
  "toddler.way[].x: number",
  "toddler.way[].y: number",
  "toddlerWaits: number",
  "towels.towel-1.by: string",
  "towels.towel-1.count: number",
  "towels.towel-1.is: string",
  "towels.towel-1.kind: string",
  "towels.towel-1.room: string",
  "towels.towel-1.x: number",
  "towels.towel-1.y: number",
  "trays.breakfast-tray-1.by: string",
  "trays.breakfast-tray-1.kind: string",
  "trays.breakfast-tray-1.since: number",
  "trays.breakfast-tray-1.toast: string",
  "trays.breakfast-tray-2.eggs: string",
  "trays.breakfast-tray-2.room: string",
  "trays.breakfast-tray-2.since: number",
  "trays.breakfast-tray-2.x: number",
  "trays.breakfast-tray-2.y: number",
  "trays.breakfast-tray-4.room: string",
  "trays.breakfast-tray-4.used: boolean",
  "trays.breakfast-tray-4.x: number",
  "trays.breakfast-tray-4.y: number",
  "trevor.flees: boolean",
  "trevor.place.room: string",
  "trevor.place.x: number",
  "trevor.place.y: number",
  "trevor.random: number",
  "trevor.sits: number",
  "trevor.way[].room: string",
  "trevor.way[].x: number",
  "trevor.way[].y: number",
  "trevor: string",
  "troubles.bookedAt: number",
  "troubles.clogged.room-1: number",
  "troubles.day: number",
  "troubles.due[][0]: number",
  "troubles.due[][0]: string",
  "troubles.due[][1]: number",
  "troubles.envy.room-1: null",
  "troubles.envy.room-2: string",
  "troubles.hiccupsAt: number",
  "troubles.hurry: boolean",
  "troubles.named[]: string",
  "troubles.random: number",
  "troubles.reservation.room: string",
  "troubles.reservation.sold: boolean",
  "troubles.seen[]: number",
  "troubles.soundUntil: number",
  "troubles.stuckAt: number",
  "troubles.taxiAt: number",
  "troubles.wontLeave: boolean",
  "valued.1[]: string",
  "valuer.day: number",
  "valuer.here.began: number",
  "valuer.here.looks: number",
  "valuer.here.place.room: string",
  "valuer.here.place.x: number",
  "valuer.here.place.y: number",
  "valuer.here.says.line: string",
  "valuer.here.says.since: number",
  "valuer.here.shown.by: string",
  "valuer.here.shown.left: number",
  "valuer.here.stop: number",
  "valuer.here.through.from: string",
  "valuer.here.through.shut: boolean",
  "valuer.here.through.to: string",
  "valuer.here.toured: boolean",
  "visit.alone: boolean",
  "visit.served: number",
  "visit.told: number",
  "visit: null",
  "walker.began: number",
  "walker.by: string",
  "walker.does: string",
  "walker.door: string",
  "walker.place.room: string",
  "walker.place.x: number",
  "walker.place.y: number",
  "walker.random: number",
  "walker.since: number",
  "walker.until: number",
  "walker.way[].room: string",
  "walker.way[].x: number",
  "walker.way[].y: number",
  "walker.work: number",
  "webs[].1.work: number",
  "webs[]: string",
  "wedding.booked: number",
  "wedding.hour: number",
  "wedding.over.how: string",
  "wedding.over.since: number",
  "wedding.ringBy: string",
  "wedding.seats[].seat: string",
  "wedding.seats[].since: number",
  "wedding.seats[]: null",
  "wind.again: number",
  "wind.blows: number",
  "wind.over: number",
  "wind: null",
  "wrongHook.hook: string",
  "wrongHook.key: string",
  "wrongHook.told: string",
  "wrongNumbers[]: string",
]

it("has a new version whenever older saves may not fit any more", () => {
  // Then the morning on which guests check out, and pass by somebody on
  // their way
  const night = fridayNight(innWorld)
  const { hallwayEntrance: place } = innWorld.guestRooms["room-1"]
  const passed = { ...night, players: [{ ...night.players[0], place }] }
  const morning = until(
    innWorld,
    at(passed, DAY + CONFIG.wakeToCheckOut.from),
    ({ payments }) => payments.length > 0,
  )
  // And the first, on which some go out, and come back in the rain: all
  // who could, with nobody who checks out
  const game = createGame(innWorld, { seed: 1, players: ["ann"] })
  const mouseless = Object.keys(game.mice).map(
    (room) => [room, "gone"] as const,
  )
  const outing = until(
    innWorld,
    {
      ...{ ...game, mice: Object.fromEntries(mouseless) },
      guests: game.guests.map(stayingFriday),
    },
    ({ guests }) => guests.some(({ mudLeft }) => mudLeft !== undefined),
  )
  // One goes out while a player is in their room.
  const setsOff = outing.find(({ guests }) =>
    guests.some(({ plan }) => plan === "goOut"),
  )!
  const goer = setsOff.guests.find(({ plan }) => plan === "goOut")!
  const inside = innWorld.guestRooms[goer.room!].guestDestination
  const leaving = until(
    innWorld,
    { ...setsOff, players: [{ id: "ann", place: inside }] },
    ({ guests }) => guests.some(({ leavesMess }) => leavesMess),
  ).at(-1)!
  // Their room is made up or not by then.
  const finds = [true, false].map((done) =>
    until(
      innWorld,
      {
        ...outing.at(-1)!,
        fixtures: Object.fromEntries(
          Object.keys(game.fixtures).map((id) => [id, { done, work: 0 }]),
        ),
        litter: Object.fromEntries(
          Object.keys(game.litter).map((id) => [id, { kind: "putAway" }]),
        ),
      },
      ({ guests }) =>
        guests.some(({ madeUp, notMadeUp }) => madeUp || notMadeUp),
    ).at(-1)!,
  )
  // And a call that somebody takes at the desk, until they know of the wish
  const { x, y } = innWorld.phone!
  const atPhone = { x, y: y - CONFIG.playerHalfSize - 1 }
  const ringing = until(
    innWorld,
    at(
      { ...night, players: [{ ...night.players[0], place: atPhone }] },
      DAY + CONFIG.phone.comes.from,
    ),
    ({ phone }) => phone.rings !== undefined,
    { latest: 2 * DAY },
  ).at(-1)!
  const called = until(
    innWorld,
    tick(innWorld, ringing, { ann: { ...NO_INPUT, interactPressed: true } }),
    ({ guests }) => guests.some(({ wants }) => wants !== undefined),
    { latest: 2 * DAY },
  )
  // Who took it has a towel in hand, but it is late by the time they bring it.
  const known = called.at(-1)!
  const late = until(
    innWorld,
    { ...known, towels: towelsOf(known.players[0].id) },
    ({ guests }) => guests.some(({ lateWish }) => lateWish),
    { latest: 2 * DAY },
  ).at(-1)!
  // Or a coffee
  const carried = { kind: "carried", by: known.players[0].id } as const
  const serving = { ...known, cups: { "cup-1": carried } }
  // Or they leave it on the floor by whoever asked for it.
  const asked = known.guests.find(({ wants }) => wants !== undefined)!
  const lying = { kind: "floor", x: asked.place.x, y: asked.place.y } as const
  const minded = until(
    innWorld,
    {
      ...known,
      towels: { "towel-1": aTowel(lying) },
      cups: { "cup-1": lying },
    },
    ({ guests }) => guests.some(({ sawLitter }) => sawLitter),
    { latest: 2 * DAY },
  )
  // Somebody says something kind to who passes by them.
  const beside = morning
    .flatMap((state) =>
      state.guests.map(({ place }) => ({
        ...state,
        players: [{ ...state.players[0], place }],
      })),
    )
    .find(
      (state) =>
        interactionsOf(innWorld, state, state.players[0], CONFIG).tap?.kind ===
        "greet",
    )!
  const kind = tick(innWorld, beside, {
    ann: { ...NO_INPUT, interactPressed: true },
  })
  // And somebody walks in on one who gets up.
  const { hallwayEntrance, interiorEntrance } = innWorld.guestRooms["room-1"]
  const [rising] = until(innWorld, night, ({ guests }) =>
    guests.some(({ room, doing }) => room === "room-1" && isRising(doing)),
  ).slice(-1)
  const moveY = Math.sign(interiorEntrance.y - hallwayEntrance.y) as -1 | 1
  const angry = until(
    innWorld,
    {
      ...rising,
      players: [{ ...rising.players[0], place: hallwayEntrance }],
      doors: { ...rising.doors, "hallway/room-1": true },
    },
    ({ guests }) => guests.some(({ doing }) => isUpset(doing)),
    { inputs: () => ({ ann: { ...NO_INPUT, moveY } }) },
  ).at(-1)!
  // They go out again and leave the door open, which its guest finds so.
  const back = -moveY as -1 | 1
  const left = until(
    innWorld,
    {
      ...angry,
      players: [{ ...angry.players[0], place: interiorEntrance }],
    },
    ({ guests }) => guests.some(({ doorLeftOpen }) => doorLeftOpen),
    {
      inputs: ({ guests }) => {
        const isOut = guests.some(({ doorLeft }) => doorLeft !== undefined)
        return { ann: { ...NO_INPUT, moveY: back, moveX: isOut ? 1 : 0 } }
      },
    },
  ).slice(-2)
  // Or on one with a hangover, who wanted quiet.
  const ill = game.guests.find(({ hungover }) => hungover)!
  const theirs = innWorld.guestRooms[ill.room!]
  const [from, to] = [theirs.hallwayEntrance, theirs.interiorEntrance]
  const bothered = until(
    innWorld,
    {
      ...{ ...game, players: [{ id: "ann", place: from }] },
      doors: { ...game.doors, [`hallway/${ill.room}`]: true },
    },
    ({ guests }) => guests.some(({ wantedQuiet }) => wantedQuiet),
    {
      inputs: () => ({
        ann: { ...NO_INPUT, moveY: Math.sign(to.y - from.y) as -1 | 1 },
      }),
    },
  ).at(-1)!
  // And one screams about a mouse, and runs home from it.
  const [mousy, { mouse }] = Object.entries(innWorld.guestRooms).find(
    ([, each]) => each.mouse,
  )!
  const door = innWorld.guestRooms[mousy].hallwayEntrance
  const isUp =
    (doing: Guest["doing"]) =>
    ({ guests }: GameState) =>
      guests.some((guest) => guest.doing === doing)
  const panics = until(
    innWorld,
    { ...game, players: [{ id: "ann", place: door }] },
    isUp("panics"),
  )
  const screamed = panics.at(-1)!
  const shrieks: GameState = {
    ...screamed,
    guests: screamed.guests.map((guest) =>
      guest.plan === "wait"
        ? {
            ...{
              ...guest,
              sawMouse: true,
              stung: true,
              inFoam: true,
              wetBed: true,
            },
            snowed: true,
          }
        : guest,
    ),
  }
  const { hallwayEntrance: elsewhere } = innWorld.guestRooms[mouse!.before]
  const flees = until(
    innWorld,
    {
      ...screamed,
      mice: { [mousy]: { place: elsewhere, random: 1, sits: 1 } },
    },
    isUp("calmsDown"),
  )
  // One of them has gone to bed.
  const [first] = playTogether().history
  const inBed = {
    ...first,
    players: first.players.map((each) => ({ ...each, inBed: 0, reads: 0 })),
  }
  // And has the shop open, after buying something.
  const [owing] = inBed.players
  const shops: GameState = {
    ...{
      ...first,
      players: [{ ...owing, page: "shop", owns: ["runningShoes"] }],
    },
  }
  // Another guest than the first is kept waiting for a key.
  const waits = { id: "gus", answer: "given", waited: 1, kept: 1 } as const
  const kept = { ...first, guests: [{ ...first.guests[0], ...waits }] }
  // The big can has bags in it, and a big one lies by it.
  const withBags: GameState = {
    ...first,
    cans: { "supply-closet": 3 },
    dumpsters: { street: 3 },
    bags: {
      [bigBagIdOf("supply-closet", 0)]: {
        ...{
          ...{ kind: "floor", count: 3 },
          ...innWorld.rooms["supply-closet"].markers.entrance,
        },
      },
    },
  }
  // Few walk-ins leave mud in the hallway.
  const muddy = Array.from({ length: 100 }, (_, seed) =>
    createGame(innWorld, { seed, players: ["ann"] }),
  ).find(({ guests }) => guests.some(({ hallMud }) => hallMud !== undefined))!
  // One comes home singing, and is asked to keep it down: another begins again.
  const party = partyNight(innWorld, { players: ["ann"] })
  const isSinging = ({ guests }: GameState) =>
    guests.some(({ says }) => says && DIALOGUE[says.line].sung)
  const singer = until(innWorld, party, isSinging, { latest: 2 * DAY }).at(-1)!
  const hush = (again?: number) => {
    const state = {
      ...singer,
      players: [{ id: "ann", place: singerOf(singer).place }],
      guests: singer.guests.map((guest) =>
        guest.tipsy
          ? { ...guest, tipsy: { voice: "loudly" as const, again } }
          : guest,
      ),
    }
    return tick(innWorld, state, {
      ann: { ...NO_INPUT, interactPressed: true },
    })
  }
  // Of a few nights, one on which they wake somebody
  const [woken] = [1, 2, 3, 4, 5, 6].flatMap((seed) => {
    const night = partyNight(innWorld, { seed, players: ["ann"] })
    const home = until(
      innWorld,
      night,
      (state) => singerOf(state).plan === "stay",
    )
    return home.filter(({ guests }) =>
      guests.some(({ heardSinging }) => heardSinging),
    )
  })
  // One works in the lobby.
  const shift = { from: 600, until: 1000 }
  const works = { purpose: "work", worksHere: true, shift } as const
  const atWork = quietMorning({ change: works })
  // One fetches a coffee, and another finds none.
  const coffees = [true, false].flatMap((isThere) =>
    untilSo(
      wanting(isThere),
      ({ guests: [{ plan }] }) => plan === "goSit",
      NEVER,
    ).filter((state, i, all) => {
      const plan = all[i - 1]?.guests[0].plan
      return state.guests[0].plan !== plan || i === all.length - 1
    }),
  )
  // One has sat in the lobby for a while, and goes back up.
  const rested = untilSo(
    quietMorning(),
    ({ guests: [{ plan }] }) => plan === "goUp",
    EAGER,
  ).slice(-2)
  const sung = [singer, hush(), hush(CONFIG.singing.again.after.from), woken]
  // Two come home together.
  const two = nightOfTwo(innWorld, { players: ["ann"] })
  // And somebody new comes in from the street.
  const start = createGame(innWorld, { seed: 1, players: ["ann"] })
  const comesIn = until(
    innWorld,
    at(start, CONFIG.arrivals.comes.from),
    ({ guests }) => guests.some(({ plan }) => plan === "comeIn"),
  ).at(-1)!
  // Linen lies about, and is in hand.
  const held = { kind: "carried", by: "ann", is: "clean" } as const
  const linens = [held, { ...lying, is: "used" } as const].map((each) => ({
    ...{ ...known, linen: { "linen-1": each } },
  }))
  // Sally comes in, goes through a door and is out front.
  const sally = until(
    innWorld,
    at(start, DAY + CONFIG.maid.comes.from),
    ({ maid }) => maid.here !== undefined,
  ).at(-1)!
  const [street] = innWorld.rooms.street.doors
  const through = { from: "street", to: street.to.room, shut: true }
  const maids = [
    sally,
    {
      ...sally,
      maid: { ...sally.maid, here: { ...sally.maid.here!, through } },
    },
    // Or she is at work, or smokes, and grumbles.
    ...(["onWay", 1] as const).map((smokes) => {
      const busy = { id: "bed-1", steps: 1 }
      const says = { line: "ohMyBack", since: 1 } as const
      const here = { ...sally.maid.here!, room: "room-1", busy, smokes, says }
      return { ...sally, maid: { ...sally.maid, here } }
    }),
  ]
  // One cobweb is gone, and another is being swept, and so it is with floorboards.
  const [gone, begun] = innWorld.rooms.hallway.webs!
  const [good, loose] = innWorld.rooms.hallway.boards!.filter(isBroken)
  const [broken, hit] = innWorld.rooms[innWorld.cellar!].junk!
  const dusted = {
    ...known,
    // Somebody has seen those.
    guests: known.guests.map((each) => ({
      ...each,
      sawCobwebs: true as const,
    })),
    webs: { [gone.id]: { backAt: 3 * DAY }, [begun.id]: { work: 1 } },
    boards: { [good.id]: "mended" as const, [loose.id]: { work: 1 } },
    junk: { [broken.id]: "gone" as const, [hit.id]: { work: 1 } },
    junkSpent: { wood: 1, metal: 0, paid: 1 },
  }
  // And is in the machines, and with a guest.
  const LOAD = { sheets: 1, towels: 1, until: 1 }
  const washing: GameState = {
    ...known,
    laundry: {
      ...{ sheets: 1, towels: 0, lent: { "room-1": 1 } },
      ...{ washer: LOAD, dryer: LOAD },
    },
  }
  // The goose is after them, bites the walk-in and a player, and bangs at a door.
  const goosed = until(
    innWorld,
    sendGoose(innWorld, start),
    ({ players }) => players[0].said?.choice === "itFollowsMe",
  )
  const chased = goosed.findLast(({ goose }) => isLooseGoose(goose))!
  const bangs: GameState = {
    ...chased,
    goose: { ...(chased.goose as Goose), does: "bangs", door: street.id },
  }
  // The power is out, and is back.
  const { step } = known
  const cuts = [{ out: step, work: 0 }, { back: step }].map((power) => ({
    ...known,
    power,
  }))
  const windy = {
    ...{ ...known, wind: { blows: step, again: step, over: step } },
    mud: blownTo(innWorld, CONFIG).map((place, i) => ({
      ...{ ...CONFIG.mudPatch, ...place, id: `mud-${i}-${WIND}`, work: 0 },
    })),
  }
  const visited = [{ told: step }, { served: step, alone: true as const }].map(
    (visit) => ({ ...known, visit }),
  )
  const nap = { since: step, random: 1, leaves: step }
  const awake = [{ who: 0, since: step, by: "door" as const }]
  const naps: GameState = { ...known, nap: { ...nap, awake }, tips: 8 }
  const flooded = { ...known, pileUp: step }
  const stormHit = { "room-5": step }
  const signOff: GameState = { ...known, noVacancy: true }
  const boardedUp = { ...known, closedRooms: ["room-5"], stormHit }
  const reopensOn = { "room-5": 1 }
  const paidFor = { ...boardedUp, reopensOn }
  // Luggage of somebody lies in the lobby, or is in hand.
  const { area } = innWorld.luggage!
  const withLuggage: GameState = {
    ...known,
    // And they wait for it, though it is late already.
    guests: known.guests.map((each) => ({
      ...{ ...each, awaitsLuggage: 1, luggageCame: "late" as const },
    })),
    luggage: {
      "suitcase-1-guest-1": { kind: "floor", x: area.x, y: area.y },
      "holdall-2-guest-1": { kind: "carried", by: "ann" },
      "holdall-3-guest-1": { kind: "onCart" },
    },
    cart: { kind: "carried", by: "bob", ahead: { x: 1, y: 0 } },
  }
  const cartLeft: GameState = {
    ...known,
    // And somebody has had theirs brought down.
    guests: known.guests.map((each) => ({
      ...{ ...each, asksDown: 1, luggageDown: "brought" as const },
    })),
    cart: { kind: "floor", x: area.x, y: area.y },
  }
  const equipped: GameState = {
    ...{ ...known, innOwns: ["bigCoffeeMachine"] },
    guests: known.guests.map((guest) => ({
      ...{ ...guest, cookies: true, bathrobes: true },
    })),
  }
  const ajar = { "hallway/lobby": step }
  const closing: GameState = { ...known, innOwns: ["doorClosers"], ajar }
  const snacked = {
    ...{ ...known, earned: { inAll: 8, day: 0, onDay: 8 } },
    guests: known.guests.map((each) => ({
      ...each,
      snack: { day: 0, left: WRAPPERS[0] },
    })),
  }
  // What wakes them, costs them or is with them since the shop sells it
  const bothering = {
    ...known,
    guests: known.guests.map((each) => ({
      ...each,
      heardWasher: true as const,
      heardKaraoke: true as const,
      fineBed: true as const,
      snack: { day: 0, dropsAt: step },
    })),
  }
  const cooking: GameState = {
    ...{
      ...known,
      kitchen: {
        ...{ opensOn: 1, toast: 1, eggs: 1, sink: 1, work: 1 },
        eaten: { "breakfast-tray-3": { room: "room-1", until: 1 } },
      },
      bar: { opensOn: 1 },
    },
    trays: {
      "breakfast-tray-1": {
        kind: "carried",
        by: "ann",
        toast: "good",
        since: 1,
      },
      "breakfast-tray-4": { ...lying, used: true },
      "breakfast-tray-2": { ...lying, eggs: "burnt", since: 1 },
    },
    guests: known.guests.map((each) => ({
      ...{ ...each, breakfast: { what: "both", by: DAY } },
      ate: { costs: 1, were: ["good"] },
    })),
  }
  const tending: GameState = {
    ...cooking,
    bar: {
      ...{ opensOn: 1, next: DAY },
      glasses: {
        "glass-1": { drink: "beer", half: true, at: { kind: "sink" } },
        "glass-2": { at: { kind: "carried", by: "ann" } },
        "glass-3": { at: { kind: "seat", seat: "stool-1" } },
      },
      pours: {
        beer: { by: "ann", steps: 1, over: true },
        ...{
          whiskey: { by: "ann", steps: 1 },
          cocktail: { by: "ann", steps: 1 },
        },
        glasses: { by: "ann", steps: 1 },
      },
    },
    guests: known.guests.map((each) => ({
      ...{ ...each, drank: true },
      bar: {
        ...{ day: 1, most: 1, had: 1 },
        wants: "beer",
        since: 1,
        until: 1,
      },
    })),
  }
  const longDays: GameState = {
    ...{ ...sally, extras: { fullDays: [1], coffeeBreaks: [] } },
    maid: { ...sally.maid, tells: ["fullDays"] },
  }
  const here = { ...sally.maid.here!, coffee: { had: true, until: DAY } }
  const coffeeDay = {
    ...{ ...sally, extras: { fullDays: [], coffeeBreaks: [1] } },
    maid: { ...sally.maid, here },
  }
  const repeats = { line: "machineIsEmpty", since: step } as const
  const parroting = {
    ...known,
    parrot: { heard: repeats.line, says: repeats },
  }
  const purring = { ...known, cat: { random: 1, on: "bed-1", until: DAY } }
  const gumDay = { ...sally, extras: { ...sally.extras, gum: [1] } }
  const mouseComes: GameState = {
    ...known,
    troubles: {
      ...known.troubles,
      due: [{ id: "mouse", at: DAY }],
      seen: ["mouse"],
    },
  }
  // Somebody phones for a room for tomorrow, and one is kept for somebody.
  const asks = { who: "planner", room: "room-1", at: DAY } as const
  const expected = { ...asks, guest: "guest-1" }
  const booked: GameState = {
    ...{
      ...known,
      bookings: { random: 1, day: 1, call: asks, kept: expected },
    },
    guests: known.guests.map((each) => ({ ...each, booked: "planner" })),
  }
  const hired: GameState = {
    ...sally,
    handyman: {
      ...{ hired: [2], random: 1, day: 1, shift: sally.maid.shift! },
      turnsUp: "late",
      here: {
        ...{ ...sally.maid.here!, through, busy: { id: "web", steps: 0 } },
        says: { line: "isAPleasure", since: 1 },
      },
    },
  }
  const gooseWaits: GameState = { ...known, gooseReturns: { openSince: 1 } }
  const gooseIsOut: GameState = { ...known, gooseReturns: "waits" }
  const gooseIsBack: GameState = { ...known, gooseReturns: { inSince: 1 } }
  const { guestRooms, desk, counter, wayOut, seats, coffee } = innWorld
  const henned: GameState = {
    ...known,
    players: known.players.map((player) => ({
      ...{ ...player, eggs: 1 },
      bitten: {
        left: 1,
        moveX: 0 as const,
        moveY: 0 as const,
        by: "egg" as const,
      },
    })),
    guests: known.guests.map((guest) => ({ ...guest, slipped: step })),
    eggMoney: 3,
    hen: {
      bird: {
        place: desk,
        random: 1,
        lays: DAY,
        way: [desk],
        flees: true,
        sits: 0,
      },
      ...{ laid: 1, eggs: [{ id: "egg-0", place: desk }] },
    },
  }
  const homeward: GameState = {
    ...henned,
    hen: {
      ...henned.hen!,
      bird: { ...henned.hen!.bird!, goesHome: true },
    },
  }
  const swarming = [
    {
      place: innWorld.desk,
      random: 1,
      rests: 1,
      way: [innWorld.desk],
      smells: true as const,
    },
    { place: innWorld.desk, random: 1, rests: 0, leaves: true as const },
  ].map((bees): GameState => ({ ...known, bees }))
  const [passer, ...allOthers] = known.guests
  const raccoonComes: GameState = {
    ...{ ...known, guests: [{ ...passer, sawRaccoon: true }, ...allOthers] },
    raccoon: {
      ...{ place, random: 1, sits: 1, way: [place], flees: true },
      ...{ loot: 1, does: "digs", leaves: true },
    },
  }
  // Another comes for the rubbish in a room without one of its own.
  const [other] = Object.keys(innWorld.guestRooms).filter(
    (room) => !Object.hasOwn(known.mice, room),
  )
  const rubbishMouse: GameState = {
    ...known,
    mice: {
      ...known.mice,
      [other]: { place: elsewhere, random: 1, sits: 1, nested: true },
    },
  }
  const percyComes: GameState = {
    ...known,
    guests: known.guests.map((guest) => ({ ...guest, named: "percy" })),
    troubles: { ...known.troubles, named: ["percy"] },
  }
  const trevor = {
    place,
    random: 1,
    sits: 0,
    flees: true,
    way: [place],
  } as const
  const trevorOut: GameState = {
    ...{ ...percyComes, trevor },
    guests: percyComes.guests.map((guest) => ({ ...guest, trevor: "home" })),
  }
  const envious: GameState = {
    ...known,
    guests: known.guests.map((guest) => ({ ...guest, leftOut: true })),
    phone: {
      ...known.phone,
      calls: [{ at: DAY, by: "g", what: "coffee", envies: "room-1" }],
    },
    troubles: {
      ...known.troubles,
      envy: { "room-1": null, "room-2": "room-1" },
    },
  }
  const edgarComes: GameState = {
    ...known,
    troubles: { ...known.troubles, named: ["edgar"] },
  }
  // The night porter is on the phone, and tells what he has promised.
  const onCall = { by: "gus", what: "towel", since: step } as const
  const promises: GameState = {
    ...known,
    guests: known.guests.map((each) => ({
      ...{ ...each, named: "edgar", onCall, promised: "coffee" },
      tells: { by: "gus", also: "coffee" },
      says: { line: "promisedCoffee", since: step, room: "room-1" },
    })),
  }
  const foundOut: GameState = {
    ...known,
    guests: known.guests.map((each) => ({ ...each, foundAsleep: [0] })),
  }
  const hiccupsCome: GameState = {
    ...known,
    troubles: { ...known.troubles, hiccupsAt: DAY },
  }
  // And one with the hiccups, another whom they woke, and one who was cured
  const hiccuping: GameState = {
    ...known,
    guests: known.guests.map((guest, i) => {
      if (i === 1) return { ...guest, heardHiccups: true }
      if (i > 1) return { ...guest, hiccupsCured: true }
      const seen = [{ player: "ann", at: DAY }]
      const hiccups = { until: DAY, water: DAY, wary: DAY, seen }
      return { ...guest, hiccups }
    }),
  }
  // Or somebody with eleven alarm clocks is to come, or has.
  const kevinComes: GameState = {
    ...known,
    troubles: { ...known.troubles, named: ["kevin"] },
    guests: known.guests.map((each) => ({
      ...{ ...each, named: "kevin" as const, heardAlarm: true as const },
    })),
    clocks: {
      ...{ by: known.guests[0].id, room: "room-1", day: 1, hasLeft: true },
      all: [{ at: DAY }, { at: DAY, rings: 1 }, { at: DAY, off: true }],
    },
  }
  const stuckBell: GameState = {
    ...{ ...known, bell: { since: step, work: 1 } },
    guests: known.guests.map((each) => ({ ...each, bellSteps: 1 })),
  }
  const asking = (["goAsk", "ask"] as const).map((plan): GameState => ({
    ...known,
    guests: known.guests.map((each) => ({ ...each, plan, asks: "bin" })),
  }))
  const { choir } = sendChoir(innWorld, known, CONFIG)
  const [one, ...choristers] = choir!.singers
  const rehearses: GameState = {
    ...known,
    guests: known.guests.map((each) => ({ ...each, heardChoir: true })),
    choir: {
      ...{ ...choir!, ends: step, says: { line: "choirBegins", since: step } },
      singers: [
        { ...one, out: true, after: "ann", quiet: step },
        ...choristers,
      ],
    },
  }
  const stubborn: GameState = {
    ...{ ...known, guests: known.guests.map(wontGo) },
    troubles: { ...known.troubles, wontLeave: true },
  }
  const paidBefore = { ...morning.at(-1)!.payments[0], review: true as const }
  const reviewed: GameState = {
    ...known,
    guests: known.guests.map((guest) => ({ ...guest, reviews: true as const })),
    arrivals: { ...known.arrivals, reviewer: true },
    payments: [paidBefore],
  }
  const vanished: GameState = {
    ...known,
    troubles: { ...known.troubles, taxiAt: DAY },
    guests: known.guests.map((guest, i) =>
      i === 0
        ? {
            ...{ ...guest, missedTaxi: true, noTaxi: true },
            hides: { at: "lobby/cart", until: DAY, searched: ["lobby/settee"] },
          }
        : guest,
    ),
  }
  const plumberComes: GameState = {
    ...known,
    troubles: {
      ...known.troubles,
      soundUntil: 9,
      clogged: { "room-1": 0 },
    },
    guests: known.guests.map((each) => ({
      ...each,
      plan: "plumb",
      plumber: {
        ...{ isReal: true, knows: "askForTools" },
        jobs: { rooms: ["room-1"], steps: 0 },
      },
    })),
  }
  // One patch that is still there, and one that isn't any more
  const patch = { ...CONFIG.mudPatch, id: "mud-1-gus", work: 0 }
  const inspected: GameState = {
    ...{ ...known, mud: [{ ...patch, ...innWorld.desk }] },
    inspector: {
      ...{
        place: innWorld.desk,
        seen: ["lobby"],
        noted: ["mud:mud-1", "mud:mud-1-gus"],
      },
      through: { from: "lobby", to: "hallway", shut: true },
      ...{ stalled: { by: "chat", left: 5 }, stalls: { chat: 1, coffee: 1 } },
      ...{ looks: 1, writes: 1, says: { line: "notesMud", since: 1 } },
    },
    inspections: [{ day: 1, at: 1, found: { mud: 1 }, fine: 0 }],
    spent: { ...known.spent, fines: 1 },
  }
  const singersGo: GameState = { ...known, singersGo: DAY }
  const seated = playedUntil(beforeEarly(), isSeated).at(-1)!
  const told = { litter: DAY, coffee: DAY, webs: DAY, boards: DAY }
  const early = {
    ...seated,
    guests: seated.guests.map((guest) =>
      guest.early
        ? {
            ...guest,
            early: { ...guest.early, told },
            likedLobby: true as const,
          }
        : guest,
    ),
  }
  const freezing: GameState = {
    ...known,
    guests: known.guests.map((guest) => ({ ...guest, wasCold: true })),
  }
  const batComes = awaitBat(innWorld, known, CONFIG)
  // It flies about the lamps of a room, and others are out.
  const withBat = bringBat(innWorld, known, CONFIG)
  const dark = { ...withBat, bat: { ...withBat.bat!, dark: ["hallway"] } }
  const bats = until(innWorld, dark, ({ bat }) => bat?.flies.way !== undefined)
  const ledOut: GameState = {
    ...{ ...known, bat: { ...withBat.bat!, seenBy: [known.guests[0].id] } },
    guests: known.guests.map((guest) => ({
      ...guest,
      bat: { steps: 1, outAt: step },
    })),
  }
  // Somebody has their dog there, or is to bring one.
  const dogComes: GameState = { ...known, dogComesOn: 1 }
  const barking: GameState = {
    ...known,
    dog: {
      ...{ place, owner: known.guests[0].id, random: 1, does: "rests" },
      ...{ until: DAY, way: [place], sinceMud: 0, paws: 1 },
      barks: { door: street.id, since: known.step },
    },
  }
  const [leader] = known.players
  const walksDog: GameState = {
    ...barking,
    guests: known.guests.map((each) => ({
      ...each,
      ...{ heardDog: true, dogWalked: true },
    })),
    dog: {
      ...{ ...barking.dog!, does: "led", room: "room-1" },
      ...{ leader: leader.id, out: 1, content: DAY },
    },
  }
  const skunk = sendSkunk(innWorld, known).skunk!
  const skunkComes: GameState = {
    ...known,
    skunk: { ...skunk, way: [skunk.place], sprayed: known.step },
    fumes: { room: "lobby", left: 1 },
    guests: known.guests.map((guest) => ({ ...guest, smelledSkunk: true })),
    players: known.players.map((player) => ({
      ...player,
      reeks: { left: 1, work: 0 },
    })),
  }
  const reserved: GameState = {
    ...known,
    guests: known.guests.map((guest) => ({
      ...guest,
      ...{ reserves: "room-1", bids: "room-1" },
    })),
    troubles: {
      ...known.troubles,
      reservation: { room: "room-1", sold: true },
    },
  }
  // Two are to come who have booked one room, and one sits in for it.
  const claims = { room: "room-5", proof: "napkin", sitsIn: true } as const
  const doubleBooked: GameState = {
    ...{ ...first, guests: [{ ...first.guests[0], claims, satIn: true }] },
    troubles: { ...first.troubles, bookedAt: DAY },
  }
  const [neil, carla, ...bystanders] = known.guests
  const divorced: GameState = {
    ...known,
    arrivals: { ...known.arrivals, met: ["neil", "carla"] },
    phone: {
      ...known.phone,
      calls: [{ at: DAY, by: "sleeper", what: "towel", envies: "room-1" }],
    },
    guests: [
      { ...neil, named: "neil", quarreled: true, heardQuarrel: true },
      { ...carla, named: "carla", keptApart: true },
      ...bystanders,
    ],
  }
  // A key hangs on a wrong hook, and somebody was sent to a wrong room.
  const [sent, ...rest] = known.guests
  const mixedUp: GameState = {
    ...{ ...known, wrongHook: { key: "room-1", hook: "room-3", told: "ann" } },
    troubles: { ...known.troubles, hurry: true },
    guests: [
      {
        ...{ ...sent, sentTo: "room-3" },
        ...{ wrongRoom: true, strangerCameIn: true },
      },
      ...rest,
    ],
  }
  const locked = lockIn(innWorld, quietMorning(), CONFIG)
  const stuck: GameState = {
    ...locked,
    troubles: { ...locked.troubles, stuckAt: DAY },
    lockedIn: { ...locked.lockedIn!, jams: locked.step },
    oldKeys: { ...locked.oldKeys, moonKey: { kind: "carried", by: "ann" } },
  }
  const freed: GameState = {
    ...locked,
    guests: locked.guests.map((guest) => ({
      ...guest,
      ...({ freedAt: locked.step, letOutSoon: true, stuckLong: true } as const),
    })),
  }
  const player = known.players[0].id
  const fallen: GameState = {
    ...dropNumbers(innWorld, known, CONFIG),
    wrongNumbers: { "room-1": "room-2" },
  }
  const { "number-room-2": _hung, ...off } = fallen.numbers
  void _hung
  const numbered: GameState = {
    ...fallen,
    numbers: { ...off, "number-room-3": { kind: "carried", by: player } },
  }
  // Somebody lost in the room of another
  const lost: GameState = {
    ...known,
    guests: known.guests.map((guest) => ({
      ...guest,
      ...{ strangerIn: true, lostWay: true },
      astray: { room: "room-1", looked: 1 },
    })),
  }
  // Two are to fall out, and two others have, of whom one has before.
  const fallingOut: GameState = {
    ...known,
    guests: known.guests.map((guest) => ({
      ...guest,
      ...{ madePeace: true, stillNotSpeaking: true },
    })),
    feudWaits: DAY,
    feud: {
      ...{ pair: ["one", "other"], until: DAY, warmth: 0, message: 0 },
      carried: true,
    },
  }
  const busStops: GameState = {
    ...known,
    bus: {
      ...{ random: 1, came: DAY, blocked: { "room-1": 0 } },
      riders: [
        {
          ...{ id: "rider-1", look: 1, place: innWorld.desk, does: "goes" },
          ...{ since: step, room: "room-1" },
          ...{ says: { line: "busFindsOne", since: step } },
          through: { from: "hallway", to: "room-1", shut: false },
        },
      ],
    },
  }
  const partied: GameState = {
    ...{ ...known, tips: 30, power: { out: step, work: 0, byHand: true } },
    guests: known.guests.map((guest, i) => ({
      ...guest,
      ...(i === 0 ? { goodParty: true } : { partySpoiled: true }),
    })),
    party: {
      ...{ guest: known.guests[0].id, since: step, told: step, comes: true },
      held: { since: step, times: 1 },
      ends: { at: step, went: "well" },
      friends: [
        {
          ...{ id: "friend-1", look: 1, place: innWorld.wayOut! },
          through: { from: "street", to: "lobby", shut: true },
          ...{ spot: "settee-1", hid: step },
          says: { line: "surprise", since: step },
        },
        {
          ...{ id: "friend-2", look: 2, place: innWorld.wayOut! },
          ...{ spot: "settee-2", up: true },
        },
      ],
    },
    partyWaits: DAY,
  }
  const wed = wedding()
  const erupts: GameState = {
    ...known,
    guests: known.guests.map((each) => ({ ...each, wetSlippers: true })),
    geyser: {
      ...{ since: step, spreadsFrom: step },
      toilets: { "room-1": { since: step, work: 1 }, "room-2": "clear" },
      next: { room: "room-3", at: step + 1, work: 1 },
    },
  }
  // A ring is to go down a drain, and is up there, and another is back.
  const ringComes: GameState = {
    ...known,
    ring: { by: known.guests[0].id, since: 1, work: 1, up: 2 },
    guests: known.guests.map((each) => ({ ...each, ring: "back" })),
  }
  // The hot water is short, and one asks for a shower, has it, and complains of it.
  const showers = (
    ["toAsk", "asks", "toShower", "showers", "toGripe", "gripes"] as const
  ).map((plan): GameState => {
    const [guest, ...others] = known.guests
    const shower = { on: 1, since: step, inTowel: true as const }
    return {
      ...known,
      guests: [{ ...guest, plan, shower, coldShower: true }, ...others],
    }
  })
  const [{ id: spot }] = foamSpotsOf(innWorld)
  const foamy = [{ work: 1 }, { stopped: step }].map((washer) => ({
    ...known,
    foam: { since: step, ...washer, spots: { [spot]: 1 } },
  }))
  const walks = until(
    innWorld,
    setWasherOff(innWorld, known),
    ({ walker }) => walker?.does === "bangs",
    { latest: Infinity },
  )
  const walker = walks.at(-1)!.walker!
  const washers: GameState[] = [
    { ...known, walker: { ...walker, does: "held", until: step, work: 1 } },
    { ...known, walker: { ...walker, does: "off", by: "ann" } },
    {
      ...known,
      guests: known.guests.map((guest) => ({ ...guest, washerBanged: true })),
    },
  ]
  const leaky: GameState = {
    ...known,
    troubles: {
      ...known.troubles,
      due: [{ id: "roof-leaks", at: DAY }],
      seen: ["roof-leaks"],
    },
    leaks: { [leakSpots(innWorld, CONFIG)[0].id]: 0 },
    buckets: {
      "bucket-1": { ...lying, water: 1 },
      "bucket-2": { kind: "carried", by: known.players[0].id, water: 0 },
    },
  }
  // One stands about in the lobby, and somebody comes in for shelter.
  const crowds = untilStormy(stormyMorning({ due: [NINE + 1] }), ({ guests }) =>
    guests.some(({ shelters, plan }) => shelters && plan === "sit"),
  ).at(-1)!
  const [stands] = innWorld.spots!
  const crowded: GameState = {
    ...crowds,
    guests: crowds.guests.map((guest) =>
      guest.shelters
        ? {
            ...guest,
            ...{ plan: "stand", doing: undefined },
            ...{ seat: stands.id, place: stands.down },
          }
        : guest,
    ),
  }
  // They complain at the desk, some of them in vain.
  const [stranger, ...others] = crowds.guests
  const complains: GameState = {
    ...{ ...crowds, stormIn: { ...crowds.stormIn!, due: [DAY] } },
    guests: [
      {
        ...{ ...stranger, plan: "protest", doing: undefined, fedUp: 1 },
        ...{ busyUntil: NINE + HOUR, seat: stands.id, coopedUp: true },
      },
      ...others,
    ],
  }
  const seances: readonly GameState[] = [
    {
      ...known,
      ...{ seanceBy: DAY, lightsBackAt: DAY },
      guests: known.guests.map((guest) => ({
        ...{ ...guest, sawGhost: true, goodSeance: true },
      })),
    },
    ...[{}, { by: "ann" }].map((held) => ({
      ...known,
      seance: {
        ...{ random: 1, since: step, until: DAY, next: step },
        circle: [{ guest: known.guests[0].id, seat: innWorld.seats[0].id }],
        loose: { since: step, work: 1 },
        teeth: { at: known.players[0].place, ...held },
      },
    })),
  ]
  const byTrain: GameState = {
    ...known,
    guests: known.guests.map((guest) => ({ ...guest, trainAt: DAY })),
  }
  // Neighbors fight with snowballs, and one of them has opened the door to go home.
  const snowy = bringSnow(innWorld, known, CONFIG)
  const { fighters } = snowy.snowFight!
  const { place: stood } = fighters[0]
  const ball = { by: "neighbor-1", from: stood, to: stood, since: 1, lands: 2 }
  const snowed: GameState = {
    ...snowy,
    snowFight: {
      ...snowy.snowFight!,
      fighters: fighters.map((each) => ({
        ...{ ...each, way: [stood], goesHome: true, opened: true },
      })),
      balls: [{ ...ball, at: "neighbor-2" }],
    },
  }
  const clocksBack: GameState = {
    ...known,
    guests: known.guests.map((each, i) => ({
      ...each,
      hourOff: i === 0 ? { told: 1 } : "about",
    })),
  }
  const smoky = [{}, { work: 1 }].map((work) => ({
    ...{ ...known, smoke: { since: step, thick: 0, ...work } },
  }))
  // And it drives somebody out, who comes back in.
  const drivenOut = (["getOut", "outside", "goIn"] as const).map((plan) => ({
    ...known,
    guests: known.guests.map((guest) =>
      guest.room === null
        ? guest
        : { ...guest, plan, smokedOut: "inPajamas" as const },
    ),
  }))
  const sleepwalks = until(
    innWorld,
    beforeWalk(innWorld.playerStarts[0]),
    ({ guests }) => guests.some(({ foundInBed }) => foundInBed),
  )
  const toddlerComes: GameState = { ...known, toddlerWaits: DAY }
  const { place: ranTo } = known.players[0]
  const ranOff = {
    ...{ place: ranTo, home: Object.keys(innWorld.guestRooms)[0], random: 1 },
    ...{ since: 1, rests: 0, prints: 1, far: 0, way: [ranTo] },
  }
  const toddlers = [
    { ...ranOff, does: "held", by: known.players[0].id } as const,
    { ...ranOff, does: "goesHome", brought: true } as const,
  ].map((toddler): GameState => ({
    ...{ ...known, toddler },
    guests: known.guests.map((guest) => ({ ...guest, toddler: "back" })),
  }))
  // A bed breaks, is carried off with, and its guest takes another.
  const bedNight = nightOf(innWorld, {
    ...{ seed: 1, players: ["ann"] },
  })
  const bedBreaks = until(
    innWorld,
    bedNight,
    ({ brokenBed }) => brokenBed !== null,
    { latest: 4 * DAY },
  ).at(-1)!
  const bedNightOn = until(
    innWorld,
    {
      ...bedBreaks,
      brokenBed: { ...bedBreaks.brokenBed!, heldBy: ["ann"] },
    },
    ({ brokenBed }) => brokenBed?.goesHome === true,
    { latest: 4 * DAY },
  )
  // One is on the way to take something, with some of it in their room.
  const took = { towel: 1, sheets: 0, mug: 1 }
  const steals: GameState = {
    ...known,
    guests: known.guests.map((each) => ({
      ...each,
      ...{ plan: "goSteal" as const, accused: true as const },
      thief: {
        ...{ took, nextAt: DAY, caught: true },
        ...({ goes: "towel", carries: "mug" } as const),
      },
    })),
  }
  const thiefComes: GameState = {
    ...{ ...known, spent: { ...known.spent, stolen: 6 } },
    thiefWaits: DAY,
  }
  const missesShoe: GameState = {
    ...known,
    shoe: { id: "room-3-shoe", look: 1, ringsAt: DAY, missed: 1 },
  }
  const toldOfShoe: GameState = {
    ...known,
    shoe: {
      ...{ id: "room-3-shoe", look: 1, told: step, asked: true, left: step },
      says: { line: "getsShoe", since: step },
    },
    rewards: [{ amount: 1, paidAt: step }],
  }
  const boxComes: GameState = { ...known, mother: { waits: DAY } }
  const boxIsLeft: GameState = {
    ...known,
    mother: { look: 1, ringsAt: DAY, missed: 1 },
    keepsakes: { "mothers-box": { kind: "carried", by: known.players[0].id } },
  }
  const toldOfBox: GameState = {
    ...known,
    mother: {
      ...({ look: 1, told: step, cold: 1, asked: true, left: step } as const),
      says: { line: "getsBox", since: step },
    },
  }
  const isLost: GameState = {
    ...known,
    otherLobby: {
      ...({ inn: "mill", looks: [1, 2], since: 0, asked: true } as const),
      ...{ lost: 1, missed: 1, ringsAt: DAY },
    },
  }
  const isFound: GameState = {
    ...known,
    otherLobby: {
      ...({ inn: "stag", looks: [1, 2], since: 0 } as const),
      ...{ found: step, met: step },
      says: { line: "isInAnother", since: step },
    },
  }
  const waitsNoMore: GameState = {
    ...known,
    otherLobby: { inn: "lighthouse", looks: [1, 2], since: 0, left: step },
  }
  const his = {
    ...{ look: 1, wife: known.guests[0].id, place: innWorld.desk, since: step },
    tried: ["room-1"],
    says: { line: "youAreNotJane", since: step },
  } as const
  const bobGoes: GameState = {
    ...known,
    strayBob: {
      ...{ ...his, does: "goes", to: "room-2", ringsAt: DAY, missed: 1 },
      through: { from: "lobby", to: "hallway", shut: true },
    },
  }
  const bobIsLed: GameState = {
    ...known,
    strayBob: { ...his, does: "follows", by: known.players[0].id },
  }
  const bobWrote: GameState = {
    ...known,
    guests: known.guests.map((guest, i) => ({
      ...guest,
      bob: i === 0 ? "back" : "lost",
    })),
    bobWrites: DAY,
  }
  // Somebody eats what is for breakfast, and is let, and then there is less of it.
  const hungry = known.guests[0].id
  const eatsUp: GameState = {
    ...known,
    guests: known.guests.map((guest) =>
      guest.id === hungry
        ? {
            ...{ ...guest, pottersTo: innWorld.desk },
            cheese: { does: "eats", since: step, may: true },
          }
        : guest,
    ),
    kitchen: {
      ...{ opensOn: 0, gone: { toast: 1, eggs: 1 } },
      left: { toast: 1, eggs: 0 },
    },
  }
  // Somebody gives her belongings away, somebody takes one, and she wants them back.
  const gives = untilSo(
    priscillasEvening(innWorld, { seed: 1, players: ["ann"] }),
    ({ priscilla }) => priscilla?.asked === true,
    CONFIG,
    DAY,
  )
  const givenUp = untilSo(
    gives.at(-1)!,
    ({ priscilla }) => !priscilla,
    CONFIG,
  ).at(-1)!
  const states = [
    ...[
      ...[mouseComes, booked, gooseIsOut, gooseWaits, gooseIsBack, henned],
      ...[homeward, ...swarming, raccoonComes, rubbishMouse, percyComes],
      ...[trevorOut, { ...known, trevor: "home" as const }],
      ...[envious, edgarComes, promises],
      ...[hiccupsCome, foundOut, hiccuping, kevinComes, stuckBell, ...asking],
      rehearses,
      ...[stubborn, reviewed, vanished, plumberComes, inspected],
      ...[singersGo, early, freezing, batComes, ...bats, ledOut],
      ...[dogComes, barking, walksDog, skunkComes],
      ...[reserved, doubleBooked, divorced, mixedUp],
      ...[stuck, freed, numbered, lost],
      ...[fallingOut, busStops, naps, partied, ...wed],
      erupts,
      leaky,
      ringComes,
      { ...known, ring: "toLose" as const },
    ],
    ...[...showers, ...foamy, ...washers],
    ...[...walks.filter((_, i) => i % 10 === 0), walks.at(-1)!],
    ...[byTrain, clocksBack, ...smoky, ...drivenOut],
    ...[...seances, snowed, crowds, crowded, complains],
    ...[...sleepwalks.filter((_, i) => i % 10 === 0), sleepwalks.at(-1)!],
    ...[toddlerComes, ...toddlers, thiefComes, steals],
    ...[missesShoe, toldOfShoe, boxComes, boxIsLeft, toldOfBox],
    ...[isLost, isFound, waitsNoMore],
    ...[bobGoes, bobIsLed, bobWrote, eatsUp],
    ...[{ ...givenUp, priscillaWaits: 4 * DAY }, gives.at(-1)!],
    ...gives.filter((_, i) => i % 50 === 0),
    ...[{ ...bedNight, bedWaits: 4 * DAY }, bedBreaks],
    ...bedNightOn.filter((_, i) => i % 100 === 1),
    ...[bedNightOn[0], bedNightOn.at(-1)!],
    ...[dusted, ...linens, washing, ...maids, ...cuts, windy, flooded],
    ...[
      boardedUp,
      paidFor,
      equipped,
      longDays,
      coffeeDay,
      withLuggage,
      cartLeft,
      cooking,
      tending,
    ],
    ...[closing, bothering, snacked, gumDay, parroting, purring, hired],
    signOff,
    ...[...goosed.filter((_, i) => i % 5 === 0), bangs],
    ...[...visited, { ...chased, goose: "gone" as const }],
    ...[comesIn, atWork, ...coffees, ...rested, ...sung, two],
    ...[muddy, kind, angry, ...left, bothered, leaving, ...finds],
    ...[ringing, called[0], known, late, serving, ...minded, shrieks, ...flees],
    ...[askedToSkip(), ...playTogether().history, inBed, shops, kept],
    ...[...morning, ...outing].filter((_, i) => i % 10 === 0),
    ...[morning.at(-1)!, outing.at(-1)!, withBags, ...valued],
  ]
  expect(
    {
      version: SAVE_VERSION,
      // A save has them by their places in this list, so more are added at its end.
      // A save has the place of each in the list, so new ones go to its end.
      events: LATER_EVENTS.map(({ id }) => id),
      shape: shapeOf(states),
      plans: plansIn(states).sort(),
      lines: Object.keys(DIALOGUE).sort(),
      numbers: numbers(),
      // A save code has a character for each: see pieces.ts.
      minded: hashOf(Object.keys(CONFIG.stars).sort()),
      sold: hashOf([itemsIn(CONFIG), innItemsIn(CONFIG)]),
      ...{ rooms: rooms(), runDown: runDown() },
      ...{ guestRooms: Object.keys(guestRooms), desk, counter, wayOut },
      seats: seats.map(({ id }) => id),
      coffee,
    },
    "Would an older save be refused now, or does a save say something in " +
      "another way? Or would somebody in it be stuck in a wall or furniture, or " +
      "wait at the wrong place? If so, raise SAVE_VERSION in src/save/format.ts: " +
      "older saves are refused, not upgraded. A room that has only moved needs " +
      "nothing, as saves keep places by room. And does anything new say " +
      "which player it is about, or list one thing for each in their order? " +
      "Then swap it in src/save/swap.ts. Then put what is new here",
  ).toEqual({
    version: 96,
    events: [
      ...["mouse", "goose-returns", "hen", "bees", "raccoon", "mouse-rubbish"],
      ...["trevor", "coffee-envy", "edgar", "hiccups", "alarms", "stuck-bell"],
      ...["choir", "wont-leave", "reviewer", "vanished", "fake-plumber"],
      ...["valuer", "inspector", "two-singers", "early-guest", "cold", "bat"],
      ...["dog", "skunk", "reservation", "double-booked", "ostranders"],
      ...["wrong-hook", "locked-in", "room-numbers", "not-speaking"],
      ...["tour-bus", "nap-convention", "surprise-party", "wedding"],
      ...["geyser", "ring", "hot-water", "foam", "walking-washer"],
      ...["roof-leaks", "train", "clocks", "smoke", "seance"],
      ...["snowball-fight", "storm-in", "sleepwalker", "toddler"],
      ...["broken-bed", "thief", "shoe", "priscilla", "box", "other-lobby"],
      ...["bob", "night-cheese"],
    ],
    minded: "b6022d080297",
    sold: "6b7543a55cc1",
    runDown: ["54, 59892cdbf83c", "61, 75e91f3ffd3c"],
    shape: SHAPE,
    counter: {
      behind: { height: 6400, width: 22400, x: 166400, y: 44800 },
      front: { height: 3200, width: 41600, x: 166400, y: 54400 },
      room: "lobby",
    },
    desk: { x: 179200, y: 56320 },
    wayOut: { x: 228160, y: 35200 },
    guestRooms: ["room-1", "room-2", "room-3", "room-4", "room-5"],
    seats: [
      ...["settee-1", "settee-2", "armchair-1", "armchair-2"],
      ...["games-1", "games-2"],
    ],
    coffee: { machine: MACHINE, beside: { x: 206399, y: 52800 } },
    lines: [
      "acceptsSorry",
      "angryInRoom",
      "answerThatBell",
      "anybodyCouldWalkIn",
      "areThoseMine",
      "areYouJane",
      "askWhereTheSpoonsAre",
      "askedForQuiet",
      "asksAboutGettingLost",
      "asksAboutLake",
      "asksAboutMap",
      "asksAboutSandwich",
      "asksAboutSeat",
      "asksAboutShouting",
      "asksElsewhere",
      "asksForCoffee",
      "asksForCoffeeAtDesk",
      "asksForHisCoffee",
      "asksForHisSheets",
      "asksForHisTowel",
      "asksForPromised",
      "asksForReserved",
      "asksForReservedAgain",
      "asksForSheets",
      "asksForSheetsAtDesk",
      "asksForTowel",
      "asksForTowelAtDesk",
      "asksIfReady",
      "asksLuggageDown",
      "asksLuggageDownAgain",
      "asksSpelling",
      "asksTheTime",
      "asksToPass",
      "asksToShower",
      "asksToShutDoor",
      "asleepInAMinute",
      "assigned",
      "assignedToday",
      "ateHalf",
      "backInLighthouseLobby",
      "backInMillLobby",
      "backInStagLobby",
      "bankWillBeGlad",
      "barCheers",
      "barCutOff",
      "barDrunk",
      "barHalf",
      "barLoud",
      "barNobody",
      "bat",
      "batComes",
      "batInMyHair",
      "batLovesMyLamp",
      "batOut",
      "batOutAtOnce",
      "beFirmWithIt",
      "bedBroke",
      "bedIsHere",
      "bedIsHereLate",
      "bedIsTaken",
      "beesInMyRoom",
      "beesStungMe",
      "begsForRoom",
      "biancaAgain",
      "biancaArrives",
      "biancaGoesHome",
      "biancaGoesUp",
      "biancaIsBack",
      "biancaIsCaught",
      "biancaIsGuest",
      "biancaIsOff",
      "biancaLeaves",
      "biancaNoShow",
      "biancaSlept",
      "biancaWaits",
      "bidsAgain",
      "bidsForRoom",
      "binIsFullAtDesk",
      "binRustles",
      "boardIsLoose",
      "bookedRoom",
      "breakfastIsBurnt",
      "breakfastIsCold",
      "breakfastIsLate",
      "bringAMop",
      "brownArrives",
      "brownArrivesSulking",
      "brownIsHurt",
      "brownIsPleased",
      "brownLeaves",
      "burnMyCoat",
      "busAsks",
      "busBlocked",
      "busComesIn",
      "busFindsOne",
      "busMissed",
      "busStrays",
      "busThanks",
      "buyerOneArrives",
      "buyerTwoArrives",
      "buysSnack",
      "callsOut",
      "callsOutAngry",
      "callsTrain",
      "cameForBox",
      "cameForShoe",
      "canFeelMyToes",
      "cannotSeeMyHand",
      "cannotSeeMyShoes",
      "cantStayDown",
      "cardFromBoth",
      "cardFromFurther",
      "cardFromGordonAlone",
      "cardFromGreen",
      "cardFromHelen",
      "cardFromHelenQuiet",
      "cardFromSea",
      "cardFromTownHall",
      "cardIsPaid",
      "cardIsUnpaid",
      "cardOfBed",
      "cardOfGlass",
      "cardOfLake",
      "cardOfLyle",
      "cardOfOtherCarla",
      "cardOfTwoTables",
      "carlaArrives",
      "carlaAsFriend",
      "carlaAsks",
      "carlaAsksHowHeSlept",
      "carlaBringsNeil",
      "carlaComesAgain",
      "carlaComplains",
      "carlaDoesAgain",
      "carlaGuesses",
      "carlaHears",
      "carlaIsAnnoyed",
      "carlaIsBack",
      "carlaIsPleased",
      "carlaKnewIt",
      "carlaLeaves",
      "carlaLeavesAlone",
      "carlaLeavesCross",
      "carlaLeavesFar",
      "carlaLeavesNear",
      "carlaLeavesNeil",
      "carlaMissesSnoring",
      "carlaOnWall",
      "carlaSaysYes",
      "carlaTakesUmbrella",
      "carlaTurnedAway",
      "carlaWantsWedding",
      "caseInside",
      "caseIsShut",
      "caseIsShutAgain",
      "caseStaysShut",
      "caseWithoutLetter",
      "caseWithoutMoney",
      "chantsFloor",
      "chantsKnees",
      "chantsRoom",
      "chantsWhen",
      "charmingPlace",
      "checksOut",
      "checksOutAgain",
      "chewsGum",
      "choirBegins",
      "choirEnds",
      "choirGoesOn",
      "choirSulks",
      "choirSwells",
      "choirThanks",
      "choosesMaster",
      "cloverOnLock",
      "cobwebAtDesk",
      "coffeeWouldHelp",
      "coldAndTired",
      "combOnBoard",
      "comeBackLater",
      "comesForMother",
      "comesForShoe",
      "comesFromBank",
      "comesToDie",
      "comesTomorrow",
      "complaint",
      "complaintAgain",
      "concedes",
      "couldDoWithCoffee",
      "couldHaveSlept",
      "countedTheBoards",
      "countsCobwebs",
      "creweAsks",
      "creweAsksOwed",
      "creweBelieves",
      "creweComes",
      "creweIsDisgusted",
      "crewePays",
      "creweSeesBooks",
      "creweSeesHole",
      "creweWaits",
      "didItBite",
      "doYouMind",
      "doesNobodyTidy",
      "doneForToday",
      "dontLetItGoOut",
      "dontMindMe",
      "dontWaitUp",
      "dontYouKnock",
      "doorAgain",
      "doorGaveWay",
      "doorWasOpen",
      "dotArrives",
      "dotAsksOfHat",
      "dotAsksOfOther",
      "dotAsksPrice",
      "dotBringsOther",
      "dotGetsLyle",
      "dotGetsMoney",
      "dotIsBroke",
      "dotIsBrokeLyle",
      "dotIsBrokePoor",
      "dotIsBrokePoorLyle",
      "dotIsQuiet",
      "dotIsTold",
      "dotIsTouched",
      "dotLeaves",
      "dotLeavesFree",
      "dotPaysInKind",
      "dotPaysMoney",
      "dotPaysUsual",
      "dotRespectsThat",
      "dotWalks",
      "dressedToDance",
      "drinksWater",
      "dutyCalls",
      "endsSitIn",
      "enviesCoffee",
      "eyesFollowMe",
      "fareArrives",
      "fareLeaves",
      "fetchesMother",
      "findsNoMoneyFunny",
      "findsNothingHere",
      "findsRoomMadeUp",
      "findsRoomNotMadeUp",
      "findsThem",
      "fiveMoreMinutes",
      "forYourTrouble",
      "forgetsHome",
      "forgivesForShoe",
      "foundItLikeThis",
      "foundOutTheTime",
      "fussyArrives",
      "fussyAsks",
      "getItOut",
      "getOut",
      "getOutAgain",
      "getOutNow",
      "getsBinEmptied",
      "getsBinEmptiedLate",
      "getsBox",
      "getsBoxCold",
      "getsClaim",
      "getsCobwebSwept",
      "getsCobwebSweptLate",
      "getsCoffee",
      "getsCoffeeLate",
      "getsLuggage",
      "getsLuggageDown",
      "getsLuggageLate",
      "getsLuggageSoon",
      "getsMore",
      "getsRingBack",
      "getsSheets",
      "getsSheetsLate",
      "getsShoe",
      "getsTheKids",
      "getsTowel",
      "getsTowelLate",
      "givesAllAway",
      "givesIn",
      "givesUp",
      "givesUpOnBreakfast",
      "goesAsFastAsSheCan",
      "goesDown",
      "goesHappily",
      "goesHungry",
      "goesNowhere",
      "goesOnAlone",
      "goesToShower",
      "goodbye",
      "goodbyeHappy",
      "goodbyeUnhappy",
      "goodbyeWithLoot",
      "gooseBitMe",
      "gordonAsUsual",
      "gordonBooks",
      "gordonDrivesBehind",
      "gordonEnjoys",
      "gordonGoesOn",
      "gordonHopes",
      "gordonIsBooked",
      "gordonIsCaught",
      "gordonIsFine",
      "gordonIsPaid",
      "gordonIsRefused",
      "gordonIsSaved",
      "gordonIsThrownOut",
      "gordonIsUp",
      "gordonIsWarned",
      "gordonLeavesAgain",
      "gordonLeavesCollided",
      "gordonOffers",
      "gordonOnSettee",
      "gordonSulks",
      "gordonTalks",
      "gordonTips",
      "gordonWantsMoney",
      "gotRidOfLyle",
      "gumIsNoCigarette",
      "gumSticks",
      "hadEnough",
      "hadEnoughToo",
      "hadToGetOut",
      "hasAllBack",
      "hasBadBack",
      "hasBooked",
      "hasBusToCatch",
      "hasOneBack",
      "hasReservation",
      "hasToldEverybody",
      "headHurts",
      "heardOfHisBoat",
      "hearsDog",
      "hearsHerNotSleeping",
      "hearsLighthouse",
      "hearsMill",
      "hearsNoLyle",
      "hearsStag",
      "heartOnLock",
      "heldDoorForYou",
      "helenArrives",
      "helenArrivesKnowing",
      "helenAsUsual",
      "helenAsks",
      "helenAsksAgain",
      "helenBelieves",
      "helenCollides",
      "helenComesBack",
      "helenDoubts",
      "helenDrivesHome",
      "helenEnjoys",
      "helenForKeys",
      "helenGetsEarring",
      "helenGetsRoom",
      "helenGivesUp",
      "helenGivesUpKeys",
      "helenGoesOn",
      "helenHangsUp",
      "helenHopedSooner",
      "helenIsAtEase",
      "helenIsTold",
      "helenIsWaiting",
      "helenKnows",
      "helenKnowsAlready",
      "helenLeavesAgain",
      "helenLeavesBusiness",
      "helenLeavesCollided",
      "helenLeavesSecret",
      "helenLeavesTold",
      "helenListens",
      "helenOnBusiness",
      "helenPhones",
      "helenSeesEarrings",
      "helenSeesRoom",
      "helenSits",
      "helenSleptElsewhere",
      "helenSleptWell",
      "helenTakesKeys",
      "helenUnderstands",
      "helenWaits",
      "helpYourselves",
      "helpsHimself",
      "hensArrive",
      "hensAsk",
      "hiccups",
      "hiccupsAskForScare",
      "hiccupsWatchDoor",
      "hintsAlibi",
      "hintsBank",
      "hintsBothAgain",
      "hintsBothPells",
      "hintsBrown",
      "hintsBusiness",
      "hintsCall",
      "hintsCarKeys",
      "hintsCarla",
      "hintsCasserole",
      "hintsCrewe",
      "hintsDot",
      "hintsFriends",
      "hintsGrandmother",
      "hintsHat",
      "hintsIda",
      "hintsIdaAgain",
      "hintsIdaKnows",
      "hintsJoan",
      "hintsLastRide",
      "hintsLeaves",
      "hintsLetter",
      "hintsNeil",
      "hintsNoise",
      "hintsNovel",
      "hintsOffer",
      "hintsOstranders",
      "hintsPaysBack",
      "hintsPell",
      "hintsStays",
      "hintsStrangers",
      "hintsSuitcases",
      "hintsWedding",
      "hiredLyle",
      "holdsMyHand",
      "holdsOutForCoffee",
      "holdsOutForTowel",
      "howManyClocks",
      "hums",
      "humsAgain",
      "humsInShower",
      "iCanTasteIt",
      "idaArrives",
      "idaArrivesAgain",
      "idaArrivesKnowing",
      "idaAsUsual",
      "idaAsksForBus",
      "idaForgot",
      "idaGetsCase",
      "idaGivesBack",
      "idaHasCup",
      "idaHasHat",
      "idaHasShoe",
      "idaHeardNothing",
      "idaHeardPhone",
      "idaIsOff",
      "idaIsReady",
      "idaIsUnsure",
      "idaKeepsIt",
      "idaKnowsRoom",
      "idaKnowsWall",
      "idaLeavesAgain",
      "idaLeavesFirst",
      "idaLeavesKnowing",
      "idaLeavesRegular",
      "idaPaysLight",
      "idaPaysPacked",
      "idaPaysPoor",
      "idaSawNoSun",
      "idaSawSun",
      "idaSaysWall",
      "idaWontSay",
      "ifSheInsists",
      "inEveryTooth",
      "inLighthouseLobby",
      "inMillLobby",
      "inNoHurry",
      "inStagLobby",
      "inspectorChats",
      "inspectorChatsOn",
      "inspectorComes",
      "inspectorDrinks",
      "inspectorFines",
      "inspectorHadCoffee",
      "inspectorPasses",
      "inspectorSeesThrough",
      "introducesDog",
      "isAFeature",
      "isAPleasure",
      "isAnybodyThere",
      "isBetter",
      "isBetterToday",
      "isCalledFloor",
      "isCaught",
      "isForAFriend",
      "isGarbageDay",
      "isHerBob",
      "isIceCold",
      "isInAnother",
      "isInsulted",
      "isItMe",
      "isItMyTurn",
      "isLetOff",
      "isMiserable",
      "isMyRoom",
      "isNoBother",
      "isNotMyRoom",
      "isOnHerBreak",
      "isSurprised",
      "isThatAGoose",
      "isThatASkunk",
      "isThatBreakfast",
      "isThatDecor",
      "isThatToLieThere",
      "isThatWork",
      "isThatYou",
      "isTheDarkExtra",
      "isTheOther",
      "isTheStreetExtra",
      "isThisMyStop",
      "isTooBright",
      "isWettest",
      "itHearsUs",
      "itIsInTheRoom",
      "itsABirthday",
      "itsABrochure",
      "jonesArrives",
      "justFixedThat",
      "justWhatINeeded",
      "knowsMyWalk",
      "leafInMyMouth",
      "leaveMeAlone",
      "leavesInAHurry",
      "leavesKey",
      "leavesLobby",
      "leavesOneClock",
      "leavesTheRest",
      "leavesWithoutShoe",
      "leftBox",
      "leftItForHer",
      "leftShoe",
      "lickedMyFoot",
      "lightAgain",
      "lightsAreOn",
      "lightsMustGo",
      "likesATour",
      "likesCabinets",
      "likesCarpet",
      "likewise",
      "listsMore",
      "listsThat",
      "longsToLeave",
      "looksForJane",
      "looksOut",
      "looksOutLast",
      "looksOutToo",
      "losesCoffee",
      "losesGum",
      "lostBob",
      "lovesBreakfast",
      "lovesMornings",
      "lyleAsksOfWeb",
      "lyleAsksWhatFor",
      "lyleCalls",
      "lyleDontWalk",
      "lyleGentleman",
      "lyleGetsRaise",
      "lyleHadFood",
      "lyleHasOffer",
      "lyleHasTools",
      "lyleHasTruck",
      "lyleInSpirit",
      "lyleIsBack",
      "lyleIsOff",
      "lyleIsThirsty",
      "lyleJustWell",
      "lyleLastCoffee",
      "lyleLeavesWeb",
      "lyleNotAnymore",
      "lyleOfBoards",
      "lyleOfHer",
      "lyleOfSally",
      "lyleOnLadder",
      "lyleOnSalt",
      "lyleOnTop",
      "lylePraisesBed",
      "lyleSaysTomorrow",
      "lyleSeesSpot",
      "lyleStillHasOffer",
      "lyleSweepsWeb",
      "lyleThanksInn",
      "lyleWasFast",
      "lyleWasInWay",
      "lyleWhatWasWrong",
      "machineIsEmpty",
      "madeItWorse",
      "makesUp",
      "makesUpToo",
      "mayHaveCoffee",
      "meetsInLobby",
      "mindsNotebook",
      "missedOne",
      "missesHerThings",
      "moonOnLock",
      "mortimerComes",
      "mortimerIdle",
      "mortimerLaidOut",
      "mortimerLeaves",
      "mortimerNext",
      "motherIsInIt",
      "mouse",
      "mouseComes",
      "mouseHasNapkin",
      "mouseInMyBin",
      "mouseIsHuge",
      "mouseLookedAtMe",
      "mouseOnMyFoot",
      "mouseOut",
      "mouseOutAtOnce",
      "muchToSee",
      "mustNotBeLate",
      "mustacheIsFrozen",
      "myTeaIsSolid",
      "napArrives",
      "napBell",
      "napDoor",
      "napNoPay",
      "napPhone",
      "napRun",
      "napShout",
      "napThanks",
      "napTread",
      "nearlyAsleep",
      "needsPlunger",
      "needsRoom",
      "needsRoomAgain",
      "needsRoomAngry",
      "needsRoomByDay",
      "needsRoomEarly",
      "needsRoomForClocks",
      "needsRoomImpatient",
      "needsRoomToday",
      "needsToHide",
      "needsTrain",
      "neilArrives",
      "neilAsFriend",
      "neilAsksHowSheSlept",
      "neilAsksIfAsleep",
      "neilComesAgain",
      "neilComplains",
      "neilGetsUmbrella",
      "neilHearsAlike",
      "neilHearsTaller",
      "neilIsBack",
      "neilIsNew",
      "neilIsNotHim",
      "neilIsPleased",
      "neilIsToo",
      "neilLeaves",
      "neilLeavesAlone",
      "neilLeavesCross",
      "neilLeavesFar",
      "neilLeavesNear",
      "neilMightAsk",
      "neilOnWall",
      "neilPhones",
      "neilRemembers",
      "neilTurnedAway",
      "neverMetThisSheep",
      "neverMind",
      "nightIsYoung",
      "noCoffeeNoHurry",
      "noIWas",
      "noJaneAtAll",
      "noJaneHere",
      "noRush",
      "nobodyBeforeCoffee",
      "nobodyCounts",
      "nobodyLookAtMe",
      "notMovingTillSpring",
      "notMyLuggage",
      "notOneCobweb",
      "notSleepingInThere",
      "notSoClose",
      "notTheLady",
      "notTiredYet",
      "notYourDoor",
      "notesBin",
      "notesBoard",
      "notesIt",
      "notesLitter",
      "notesMouse",
      "notesMud",
      "notesWeb",
      "nothingToSee",
      "offToTrain",
      "ohMyBack",
      "oneMoreSlice",
      "onlyWantedOne",
      "otherArrives",
      "otherLeaves",
      "outAtLast",
      "outSoon",
      "overDeadBody",
      "ownsUp",
      "paidForABed",
      "paysForCheese",
      "pellArrives",
      "pellIsAlone",
      "pellLeaves",
      "pellOffers",
      "pellSettles",
      "percyArrives",
      "percyGetsKey",
      "percyLeaves",
      "percySettlesIn",
      "phonesLuggageDown",
      "photoOfTwo",
      "plannerAsks",
      "plumberAtWork",
      "plumberDone",
      "plumberDoneWell",
      "plumberFumblesFault",
      "plumberFumblesTools",
      "plumberFumblesWho",
      "plumberHelpsHimself",
      "plumberOffers",
      "plumberSaysFault",
      "plumberSaysTools",
      "plumberSaysWho",
      "plumberSentOff",
      "plumberStarts",
      "portersBin",
      "portersCobweb",
      "portersCoffee",
      "portersSheets",
      "portersToilet",
      "portersTowel",
      "promisedCoffee",
      "promisedNoMore",
      "promisedSheets",
      "promisedTowel",
      "proofLastYear",
      "proofLetter",
      "proofNapkin",
      "proofOtherInn",
      "proofPostcard",
      "proofWetInk",
      "prudenceArrives",
      "prudenceBlooms",
      "prudenceDidThat",
      "prudenceIsDone",
      "prudenceIsHurt",
      "prudenceIsStuck",
      "prudenceLeaves",
      "prudenceMovesIn",
      "prudenceReadsCoops",
      "prudenceReadsFirst",
      "prudenceReadsSecond",
      "prudenceSharpens",
      "prudenceSoftens",
      "prudenceSuspects",
      "putOutTheLight",
      "putWoodOnTheFire",
      "putsFeetUp",
      "rainsOnMyBed",
      "ramonaComes",
      "ramonaEatsOff",
      "ramonaIdle",
      "ramonaLeaves",
      "ramonaNext",
      "rangTooShort",
      "readFireNotice",
      "readsTheSign",
      "reassigned",
      "reassignedToday",
      "regretsComing",
      "ringIsGone",
      "ringWentDown",
      "roomIsTaken",
      "runsToTrain",
      "saidJustAShower",
      "saidToTakeOne",
      "sallyAsksForJoan",
      "sallyAsksHowLong",
      "sallyAsksOfLyle",
      "sallyAsksPay",
      "sallyAsksTomorrow",
      "sallyAsksWhere",
      "sallyAsksWhich",
      "sallyCalls",
      "sallyDontBeLong",
      "sallyForCompany",
      "sallyGetOut",
      "sallyHangsComb",
      "sallyHasBucket",
      "sallyHasComb",
      "sallyHearsCoolly",
      "sallyHearsKindly",
      "sallyIsBusy",
      "sallyIsPleased",
      "sallyIsntAsking",
      "sallyKnowsThat",
      "sallyLeftSpot",
      "sallyMadeTooMuch",
      "sallyMindStep",
      "sallyMindsJoan",
      "sallyMissesJoan",
      "sallyNamesJoan",
      "sallyNeverMadeIt",
      "sallyOnBreak",
      "sallySawHimLean",
      "sallySoTellMe",
      "sallyWalkedThere",
      "sallyWasInCloset",
      "sallyWasOnBus",
      "sallyWhatWants",
      "sallyWillTalk",
      "sallyWontSendComb",
      "sallyWontTalk",
      "sawBat",
      "sawItAll",
      "sawMouse",
      "sawRaccoon",
      "sawYouCreep",
      "saysBinIsFull",
      "saysCobweb",
      "saysHello",
      "saysSorry",
      "saysToiletBlocked",
      "scaredOutOfThem",
      "seesAWall",
      "seesLighthouse",
      "seesLyle",
      "seesMill",
      "seesStag",
      "seesTheirBreath",
      "settledIn",
      "settledInToday",
      "settledInWithClocks",
      "sheSaidGoodnight",
      "sheetsAreGone",
      "signSaysNo",
      "sings",
      "singsGoodNight",
      "singsMore",
      "singsOn",
      "singsSoftly",
      "singsSoftlyOn",
      "sitsDown",
      "sitsIn",
      "sleepsOnFloor",
      "sleptWell",
      "slippedOnEgg",
      "slippersSwim",
      "smellsGood",
      "smellsNoCoffee",
      "smithArrives",
      "smithAsks",
      "smithGetsEarring",
      "smithLeaves",
      "smithPays",
      "smithSighs",
      "smokeEverybodyOut",
      "snoreIsOpinion",
      "snoresBehindSettee",
      "snoresInBath",
      "snoresInCart",
      "snoresInCoats",
      "snoresInWardrobe",
      "snoresInYourBed",
      "snowballHitMe",
      "soapInMyEars",
      "socksAreLouder",
      "softWall",
      "somebodyCouldTrip",
      "somethingChatters",
      "spareInCloset",
      "starOnLock",
      "staysInLobby",
      "stillFirstJob",
      "stillFirstRoom",
      "stillThere",
      "stopBreathing",
      "stopShoving",
      "stopThatClock",
      "stretchesLegs",
      "stubbedMyToe",
      "stuckHearsYou",
      "stuckHello",
      "stuckLivesHere",
      "stuckMeeting",
      "stuckSoap",
      "stuckTowels",
      "stuckWashing",
      "surprise",
      "surpriseAnyway",
      "takesItBadly",
      "takesOther",
      "takesThePay",
      "takesYourBed",
      "talksAtDesk",
      "taxiGone",
      "taxiNow",
      "taxiSign",
      "tellsOfGettingLost",
      "tellsOfLake",
      "tellsOfMap",
      "tellsOfSandwich",
      "tellsOfSeat",
      "tellsOfShouting",
      "thanksAtDesk",
      "thanksForWalk",
      "thanksOnPhone",
      "thatWasMyKnee",
      "thereAreMore",
      "thereItIs",
      "thereSheIs",
      "thermosArrives",
      "thermosAsks",
      "thirtyYears",
      "toBackOfLine",
      "toStopCoughing",
      "toStopWhistling",
      "toddlerIsBack",
      "toddlerRanOff",
      "toddlerWoreOut",
      "toiletBlockedAtDesk",
      "toiletErupts",
      "toiletGurgles",
      "toiletRunsOver",
      "toiletWorks",
      "toiletWorksLate",
      "toldYouSo",
      "trevorFollows",
      "trevorIsGone",
      "trevorIsHome",
      "trevorIsOut",
      "trevorWasChased",
      "triesToSleep",
      "trodOnSomething",
      "tryNextDoor",
      "tryTheFuseBox",
      "turnedAway",
      "turnedAwayBooked",
      "turnedAwayFull",
      "turnedAwayToday",
      "twoToTheStation",
      "upForHours",
      "upSinceFiveTwice",
      "vanManOffers",
      "waitsForBox",
      "waitsForKey",
      "waitsForShoe",
      "waitsForShower",
      "waitsNoLonger",
      "waitsSeated",
      "waitsUpForBob",
      "walksAroundIt",
      "wallClockIsSlow",
      "wallWasSoft",
      "wantedItMore",
      "wantsAnother",
      "wantsAnotherSky",
      "wantsItBack",
      "wantsLuggage",
      "wantsLuggageNow",
      "wantsLuggageStill",
      "wantsMaster",
      "wantsMessenger",
      "wantsToHear",
      "warmsToIt",
      "wasAsleep",
      "wasHereAllAlong",
      "wasHereFirst",
      "wasInWrongRoom",
      "wasNotMyCoffee",
      "wasOnLastPage",
      "wasOnlyTheDemo",
      "wasQuicker",
      "washerKnocks",
      "washerPasses",
      "washerWakes",
      "watchIsNeverWrong",
      "waterEverywhere",
      "wearsABowTie",
      "wearsFourTowels",
      "wearsTheCurtains",
      "weddingAsks",
      "weddingBegins",
      "weddingCoffee",
      "weddingFire",
      "weddingMud",
      "weddingNotReady",
      "weddingRing",
      "weddingRuined",
      "weddingSeat",
      "weddingWed",
      "wentWithout",
      "whatAreYouDoing",
      "whatDidIMiss",
      "whatDidItCost",
      "whatIsIt",
      "whatIsThatNoise",
      "whatIsThatSmell",
      "whatKindOfInn",
      "whatThe",
      "whatWasThat",
      "whereDoIHide",
      "whereIsEverybody",
      "whoAreYou",
      "whoIsBreathingOnMe",
      "whoIsInMyBed",
      "whoIsRinging",
      "whoLetTheFireOut",
      "whoTurnedOffTheLights",
      "whoUsedItAll",
      "whoseAreThese",
      "whoseBathIsThis",
      "whoseHandIsThis",
      "whyStillHere",
      "willBeDirtyTomorrow",
      "willLookAgain",
      "willWait",
      "willWaitLonger",
      "willWaitUntilReady",
      "wokeInHallway",
      "wontGoUpYet",
      "wontLeave",
      "wontMakeAny",
      "wontMind",
      "wontSpeakFirst",
      "worksFullDays",
      "worksShortDays",
      "worriesInLobby",
      "wouldHaveSatAbout",
      "wouldHaveWantedIt",
      "wouldRatherBeWet",
      "writesItDown",
      "wrongKey",
      "wrongWeek",
      "yawns",
      "youAreNotJane",
      "youShouldSeeWhatTheyLeave",
    ],
    numbers: {
      valuerSteps: [100, 400],
      wantsOut: [100_000, { from: 180, to: 480 }],
      ...{ full: 100_000, craves: [100_000, { from: 110, to: 230 }] },
      hangoverUntil: 16 * 60,
      purposes: ["work", "vacation", "party", "rest"],
      // By trait: how fast they tire, and rest
      rates: [
        [
          { from: 57, to: 76 },
          { from: 160, to: 186 },
        ],
        ...Array.from({ length: 3 }, () => [
          { from: 57, to: 79 },
          { from: 160, to: 201 },
        ]),
      ],
      answerSteps: 50,
      backToSleepMinutes: 10,
      closeSteps: 14,
      inspectSteps: 72,
      batSits: [
        { from: 1, to: 8 },
        { from: 10, to: 20 },
      ],
      mouseSits: [
        { from: 10, to: 40 },
        { from: 6, to: 14 },
      ],
      ...{
        dashSteps: 140,
        mouseCostsMore: 150,
        reekSteps: 2400,
        fumesSteps: 3000,
        washSteps: 80,
        yelpSteps: 24,
      },
      longWaitSteps: 2400,
      keptWaitingMinutes: 240,
      singsAgainAfter: { from: 80, to: 160 },
      hallMudAlong: { from: 10, to: 90 },
      ...{
        mindsSteps: 40,
        shabbyLooks: 60,
        towelsOut: 9,
        cupsOut: 3,
        canHolds: 8,
        luggage: [
          { from: 1, to: 4 },
          {
            suitcase: { width: 2600, height: 1400 },
            holdall: { width: 2000, height: 1200 },
          },
        ],
        cart: [{ width: 2400, height: 1800 }, 4],
      },
      newGuests: {
        ...{ onFirst: 3, comes: { from: 810, to: 818 }, apart: 2 },
        later: {
          ...{ extra: { from: 0, to: 2 }, nights: { from: 1, to: 3 } },
          ...{ comes: { from: 630, to: 1110 }, apart: 45 },
        },
      },
      linenOf: {
        ...{ size: { width: 2400, height: 1800 }, spares: 2 },
        ...{ washes: 120, dries: 60 },
      },
      sallysCoffee: [180, 60],
      boughtHolds: { bins: 5, coffee: 8, spares: 4 },
      looks: 9,
      named: {
        neil: {
          ...{ look: 11, personality: "ordinary", trait: "ordinary" },
          ...{ purpose: "vacation", nights: 1, once: true },
        },
        carla: {
          ...{ look: 12, personality: "hurried", trait: "ordinary" },
          ...{ purpose: "vacation", nights: 1, once: true },
        },
        // The guests of stories
        smith: {
          personality: "easygoing",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
          look: 14,
        },
        jones: {
          personality: "easygoing",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
          look: 14,
        },
        neilBack: {
          personality: "ordinary",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
          look: 11,
        },
        carlaBack: {
          personality: "ordinary",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
          look: 12,
        },
        neilAgain: {
          personality: "ordinary",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
          look: 11,
        },
        carlaAgain: {
          personality: "ordinary",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
          look: 12,
        },
        neilNear: {
          personality: "ordinary",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
          look: 11,
        },
        carlaNear: {
          personality: "ordinary",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
          look: 12,
        },
        neilFriend: {
          personality: "ordinary",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
          look: 11,
        },
        carlaFriend: {
          personality: "ordinary",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
          look: 12,
        },
        carlaNew: {
          personality: "ordinary",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
          look: 12,
        },
        neilNew: {
          personality: "easygoing",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
        },
        idaFirst: {
          personality: "easygoing",
          trait: "earlyBird",
          purpose: "rest",
          nights: 1,
          look: 17,
        },
        idaAgain: {
          personality: "easygoing",
          trait: "earlyBird",
          purpose: "rest",
          nights: 1,
          look: 17,
        },
        idaKnowing: {
          personality: "easygoing",
          trait: "earlyBird",
          purpose: "rest",
          nights: 1,
          look: 17,
        },
        idaRegular: {
          personality: "easygoing",
          trait: "earlyBird",
          purpose: "rest",
          nights: 1,
          look: 17,
        },
        idaPacked: {
          personality: "easygoing",
          trait: "earlyBird",
          purpose: "rest",
          nights: 1,
          look: 17,
        },
        idaPoor: {
          personality: "easygoing",
          trait: "earlyBird",
          purpose: "rest",
          nights: 1,
          look: 17,
        },
        idaLight: {
          personality: "easygoing",
          trait: "earlyBird",
          purpose: "rest",
          nights: 1,
          look: 17,
        },
        prudence: {
          personality: "ordinary",
          trait: "ordinary",
          purpose: "work",
          nights: 1,
          look: 18,
        },
        prudenceWrites: {
          personality: "easygoing",
          trait: "ordinary",
          purpose: "work",
          nights: 7,
          look: 18,
        },
        dotsFare: {
          personality: "easygoing",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
        },
        dotsOther: {
          personality: "hurried",
          trait: "partyAnimal",
          purpose: "party",
          nights: 1,
        },
        dotGuest: {
          personality: "easygoing",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
          look: 20,
        },
        dotFree: {
          personality: "easygoing",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
          nightsFree: 1,
          look: 20,
        },
        helen: {
          personality: "easygoing",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
          look: 16,
        },
        helenKnowing: {
          personality: "easygoing",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
          look: 16,
        },
        helenTold: {
          personality: "easygoing",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
          look: 16,
        },
        helenCross: {
          personality: "easygoing",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
          look: 16,
        },
        brown: {
          personality: "easygoing",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
          look: 14,
        },
        brownSulks: {
          personality: "easygoing",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
          look: 14,
        },
        pell: {
          personality: "hurried",
          trait: "ordinary",
          purpose: "rest",
          nights: 3,
          nightsFree: 1,
          look: 14,
        },
        pellAlone: {
          personality: "hurried",
          trait: "ordinary",
          purpose: "rest",
          nights: 3,
          nightsFree: 1,
          look: 14,
        },
        helenAlone: {
          personality: "easygoing",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
          look: 16,
        },
        helenRested: {
          personality: "easygoing",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
          look: 16,
        },
        helenBusiness: {
          personality: "easygoing",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
          look: 16,
        },
        buyerOne: {
          personality: "easygoing",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
        },
        buyerTwo: {
          personality: "easygoing",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
        },
        gordonRegular: {
          personality: "easygoing",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
          look: 14,
        },
        helenRegular: {
          personality: "easygoing",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
          look: 16,
        },
        bianca: {
          personality: "easygoing",
          trait: "ordinary",
          purpose: "rest",
          nights: 1,
          look: 15,
          once: true,
          isPleased: true,
        },
        // And the others
        percy: {
          ...{ look: 9, personality: "easygoing", trait: "nightOwl" },
          purpose: "work",
        },
        edgar: {
          ...{ look: 10, personality: "easygoing", trait: "nightOwl" },
          ...{ purpose: "rest", nights: 2 },
        },
        kevin: {
          ...{ personality: "hurried", trait: "earlyBird" },
          ...{ purpose: "work", nights: 1 },
        },
      },
      leaks: {
        ...{ over: { beds: 2, hallway: 2, lobby: 1 }, apartTiles: 6 },
        ...{ every: 15, spillSteps: 200, mostPuddles: 5, buckets: 3 },
        ...{ holds: 900, bucketSize: { width: 1800, height: 1600 } },
      },
      mudEvery: 6000,
      mudPatches: 4,
      mudPatch: { height: 1200, width: 2400, x: -1200, y: -800 },
      mudWorkSteps: 40,
      patience: { easygoing: 45, ordinary: 30, hurried: 20 },
      playerHalfSize: 1600,
      ...{ phoneRings: 45, phoneTries: 3 },
      puffSteps: 50,
      replySteps: 30,
      riseSteps: 28,
      sleepwalkSteps: 200,
      runningSteps: 100,
      stepsPerSecond: 20,
      tapSteps: 5,
      ...{ wishLateAfter: 120, toiletWorkSteps: 80, toiletFloodSteps: 120 },
      fireWorkSteps: 60,
      powerWorkSteps: 70,
      smoke: [1200, 140],
      looseFusesWorkSteps: 40,
      cobwebWorkSteps: 30,
      boardWorkSteps: 60,
      unitsPerTile: 3200,
    },
    plans: [
      "ask",
      "asks",
      "atMachine",
      "bringKey",
      "checkOut",
      "comeBack",
      "comeIn",
      "complain",
      "getCoffee",
      "getOut",
      "goAsk",
      "goIn",
      "goOut",
      "goSit",
      "goSteal",
      "goUp",
      "gripes",
      "inspect",
      "leave",
      "out",
      "outside",
      "plumb",
      "potter",
      "protest",
      "return",
      "showers",
      "sit",
      "stand",
      "stay",
      "stuck",
      "takesBed",
      "toAsk",
      "toGripe",
      "toShower",
      "wait",
      "walk",
    ],
    rooms: {
      cellar: "44800 x 32000 at 137600, 80000, 2491f955898c",
      hallway: "166400 x 35200 at 0, 32000, 2d69678001ff",
      lobby: "51200 x 48000 at 163200, 28800, b8c757370698",
      kitchen: "38400 x 19200 at 179200, 92800, 9894dbb8e074",
      bar: "44800 x 28800 at 230400, 92800, d97cb80073c9",
      passage: "60800 x 22400 at 188800, 73600, f7ef4a54dd02",
      "manager-room": "32000 x 32000 at 163200, 9600, b8c74b7ef996",
      "room-3": "48000 x 51200 at 54400, 0, 3662f0114a6f",
      "room-3-bathroom": "19200 x 41600 at 54400, 0, e5e6c99043fc",
      "room-1": "57600 x 51200 at 108800, 0, 4be1b34bcb22",
      "room-1-bathroom": "19200 x 41600 at 108800, 0, c972d3659003",
      "room-5": "48000 x 51200 at 0, 0, 273595813559",
      "room-5-bathroom": "19200 x 41600 at 0, 0, 5c8b85687d58",
      "room-2": "48000 x 32000 at 70400, 64000, fd090052ba93",
      "room-2-bathroom": "19200 x 41600 at 70400, 48000, cb9667fb2753",
      "room-4": "48000 x 32000 at 16000, 64000, c5b65df152f4",
      "room-4-bathroom": "19200 x 41600 at 16000, 48000, ec3d023818ea",
      street: "41600 x 16000 at 192000, 25600, 42f0da679ddf",
      "supply-closet": "38400 x 19200 at 124800, 64000, 4aa967386721",
    },
  })
})
