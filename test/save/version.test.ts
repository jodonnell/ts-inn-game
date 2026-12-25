import { createHash } from "node:crypto"
import { expect, it } from "vitest"
import { SAVE_VERSION, writeSave } from "@/src/save/format"
import { isRising, isUpset } from "@/src/sim/beds"
import { brokenIn } from "@/src/sim/boards"
import { isBroken } from "@/src/sim/disrepair"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import { foamSpotsOf } from "@/src/sim/foam"
import { isLooseGoose, sendGoose } from "@/src/sim/goose"
import { bedNight as nightOf } from "../sim/bedNight"
import { NO_INPUT } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { leakSpots } from "@/src/sim/leaks"
import { bigBagIdOf } from "@/src/sim/litter"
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
import { partyNight, singerOf } from "../sim/party"
import { beforeWalk } from "../sim/sleepwalkNight"
import { priscillasEvening } from "../sim/stagedEvening"
import { aTowel, towelsOf } from "../sim/towelsOf"
import { NINE, stormyMorning, untilStormy } from "../sim/stormyDay"
import { playTogether } from "./stories"

/** A scene that one of two has asked to skip. */
const askedToSkip = () => {
  const players = ["ann", "bob"]
  const scene = createGame(innWorld, { seed: 1, players, scene: true })
  return tick(innWorld, scene, { ann: { ...NO_INPUT, interactPressed: true } })
}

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

/** Every field in the states as a save writes them. */
const shapeOf = (states: readonly GameState[]) =>
  [
    ...new Set(
      states.flatMap((state) => {
        const { state: saved } = JSON.parse(writeSave(state)) as {
          state: unknown
        }
        return fieldsIn(saved)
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
    yelpSteps: CONFIG.goose.yelpSteps,
    mouseCostsMore: panic.costsMoreAfter,
    sleepwalkSteps: mostSleepwalkSteps(CONFIG),
    ...{ runningSteps: running.steps, puffSteps: running.puffSteps },
    ...{ phoneRings: phone.ringMinutes, phoneTries: phone.tries },
    ...{ wishLateAfter: phone.lateAfter, towelsOut: towel.mostOut },
    canHolds: CONFIG.canHolds,
    luggage: [CONFIG.luggage.pieces, CONFIG.luggage.sizes],
    cart: [CONFIG.luggage.cart.size, CONFIG.luggage.cart.holds],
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
      const { x, y, width, height, walls, furniture, fixtures } = room
      const solid = hashOf([walls, furniture, fixtures])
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
  "bags.big-bag-supply-closet-0.room: string",
  "bags.big-bag-supply-closet-0.x: number",
  "bags.big-bag-supply-closet-0.y: number",
  "bedWaits: number",
  "bins.room-1: number",
  "bins.room-3: number",
  "bins.room-5: number",
  "boards[].work: number",
  "boards[]: number",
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
  "closedRooms[]: string",
  "cups.cup-1.by: string",
  "cups.cup-1.kind: string",
  "cups.cup-1.room: string",
  "cups.cup-1.x: number",
  "cups.cup-1.y: number",
  "doors.hallway/lobby: boolean",
  "doors.hallway/room-1: boolean",
  "doors.hallway/room-2: boolean",
  "doors.hallway/room-3: boolean",
  "doors.hallway/room-4: boolean",
  "doors.hallway/room-5: boolean",
  "doors.hallway/supply-closet: boolean",
  "doors.lobby/manager-room: boolean",
  "doors.lobby/street: boolean",
  "earned.day: number",
  "earned.inAll: number",
  "earned.onDay: number",
  "extras.coffeeBreaks[]: number",
  "extras.fullDays[]: number",
  "extras.gum[]: number",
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
  "guests[][0]: string",
  "guests[][10]: number",
  "guests[][11]: number",
  "guests[][12].alarm: number",
  "guests[][12].answer: string",
  "guests[][12].asksDown: number",
  "guests[][12].ate.costs: number",
  "guests[][12].ate.were[]: string",
  "guests[][12].awaitsLuggage: number",
  "guests[][12].bitten.back.room: string",
  "guests[][12].bitten.back.x: number",
  "guests[][12].bitten.back.y: number",
  "guests[][12].bitten.returns: boolean",
  "guests[][12].bitten.steps: number",
  "guests[][12].bitten.way[].room: string",
  "guests[][12].bitten.way[].x: number",
  "guests[][12].bitten.way[].y: number",
  "guests[][12].booked: string",
  "guests[][12].breakfast.by: number",
  "guests[][12].breakfast.what: string",
  "guests[][12].busyUntil: number",
  "guests[][12].calledAt: number",
  "guests[][12].checkOutAt: number",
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
  "guests[][12].fedUp: number",
  "guests[][12].gooseBit: string",
  "guests[][12].hallMud: number",
  "guests[][12].helpedAt: number",
  "guests[][12].hourOff.told: number",
  "guests[][12].hourOff: string",
  "guests[][12].is: number",
  "guests[][12].keepsakes: string",
  "guests[][12].kept: number",
  "guests[][12].lastOutburst: string",
  "guests[][12].looked: number",
  "guests[][12].luggageCame: string",
  "guests[][12].luggageDown: string",
  "guests[][12].mouseSteps: number",
  "guests[][12].mudLeft: number",
  "guests[][12].nearBoards: number",
  "guests[][12].nearWebs: number",
  "guests[][12].newBed.at: number",
  "guests[][12].newBed.came: string",
  "guests[][12].outing.at: number",
  "guests[][12].outing.lasts: number",
  "guests[][12].pottersTo.room: string",
  "guests[][12].pottersTo.x: number",
  "guests[][12].pottersTo.y: number",
  "guests[][12].ring: string",
  "guests[][12].says.line: string",
  "guests[][12].says.since: number",
  "guests[][12].seat: string",
  "guests[][12].seesLitter: number",
  "guests[][12].shift.from: number",
  "guests[][12].shift.until: number",
  "guests[][12].shower.inTowel: boolean",
  "guests[][12].shower.on: number",
  "guests[][12].shower.since: number",
  "guests[][12].sinceMud: number",
  "guests[][12].smokedOut: string",
  "guests[][12].snack.day: number",
  "guests[][12].snack.dropsAt: number",
  "guests[][12].snack.left: string",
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
  "guests[][12].unanswered: number",
  "guests[][12].waited: null",
  "guests[][12].waited: number",
  "guests[][12].wants.since: number",
  "guests[][12].wants.what: string",
  "guests[][12].woken: number",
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
  "guests[][6].is: number",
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
  "innOwns[]: string",
  "keepsakes.keepsake-candlestick.room: string",
  "keepsakes.keepsake-candlestick.x: number",
  "keepsakes.keepsake-candlestick.y: number",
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
  "keepsakes.keepsake-teapot.by: string",
  "keepsakes.keepsake-teapot.kind: string",
  "keepsakes.keepsake-teapot.room: string",
  "keepsakes.keepsake-teapot.x: number",
  "keepsakes.keepsake-teapot.y: number",
  "keys.room-1.id: string",
  "keys.room-1.kind: string",
  "keys.room-3.id: string",
  "keys.room-3.kind: string",
  "kitchen.eaten.breakfast-tray-3.room: string",
  "kitchen.eaten.breakfast-tray-3.until: number",
  "kitchen.eggs: number",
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
  "luggage.holdall-2-guest-1.by: string",
  "luggage.holdall-2-guest-1.kind: string",
  "luggage.holdall-3-guest-1.kind: string",
  "luggage.suitcase-1-guest-1.room: string",
  "luggage.suitcase-1-guest-1.x: number",
  "luggage.suitcase-1-guest-1.y: number",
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
  "mice.room-3.place.room: string",
  "mice.room-3.place.x: number",
  "mice.room-3.place.y: number",
  "mice.room-3.random: number",
  "mice.room-3.sits: number",
  "mice.room-3.way[].room: string",
  "mice.room-3.way[].x: number",
  "mice.room-3.way[].y: number",
  "mice.room-3: string",
  "mud[][0]: number",
  "mud[][1]: number",
  "mud[][1]: string",
  "mud[][2]: number",
  "mud[][3]: string",
  "mud[][4]: string",
  "mud[][5].work: number",
  "paidUp: number",
  "parrot.heard: string",
  "parrot.says.line: string",
  "parrot.says.since: number",
  "payments[][0]: string",
  "payments[][1]: string",
  "payments[][2]: number",
  "payments[][3]: number",
  "payments[][4]: number",
  "payments[][5][]: string",
  "payments[][6]: number",
  "phone.calls[].at: number",
  "phone.calls[].by: string",
  "phone.calls[].missed: number",
  "phone.calls[].what: string",
  "phone.calls[]: number",
  "phone.day: number",
  "phone.last: string",
  "phone.random: number",
  "phone.rings.by: string",
  "phone.rings.since: number",
  "pileUp: number",
  "playFrom: null",
  "playFrom: number",
  "players[].away: boolean",
  "players[].bitten.left: number",
  "players[].bitten.moveX: number",
  "players[].bitten.moveY: number",
  "players[].id: string",
  "players[].inBed: number",
  "players[].lastKindWord: string",
  "players[].owns[]: string",
  "players[].page: string",
  "players[].place.room: string",
  "players[].place.x: number",
  "players[].place.y: number",
  "players[].reads: number",
  "players[].said.choice: string",
  "players[].said.room: string",
  "players[].said.since: number",
  "players[].skips: boolean",
  "players[].talk.guest: string",
  "players[].talk.line: string",
  "players[].talk.since: number",
  "players[].workIn: number",
  "power.back: number",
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
  "random: number",
  "reopensOn.room-5: number",
  "ring.by: string",
  "ring.since: number",
  "ring.up: number",
  "ring.work: number",
  "ring: string",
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
  "spent.mortgage: number",
  "spent.shop: number",
  "spent.stolen: number",
  "spent.wages: number",
  "step: number",
  "stormHit.room-4: number",
  "stormHit.room-5: number",
  "stormIn.due[]: number",
  "stormIn.from: number",
  "stormIn.random: number",
  "stormIn.until: number",
  "takenBefore: number",
  "thiefWaits: number",
  "tips[].amount: number",
  "tips[].paidAt: number",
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
  "troubles.day: number",
  "troubles.due[][0]: string",
  "troubles.due[][1]: number",
  "troubles.random: number",
  "troubles.seen: string",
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
  "webs[].work: number",
  "webs[]: number",
  "wind.again: number",
  "wind.blows: number",
  "wind.over: number",
  "wind: null",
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
            ...{ ...guest, sawMouse: true, inFoam: true, wetBed: true },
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
    bags: {
      [bigBagIdOf("supply-closet", 0)]: {
        ...{
          kind: "floor",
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
  const dusted = {
    ...known,
    // Somebody has seen those.
    guests: known.guests.map((each) => ({
      ...each,
      sawCobwebs: true as const,
    })),
    webs: { [gone.id]: { backAt: 3 * DAY }, [begun.id]: { work: 1 } },
    boards: { [good.id]: "mended" as const, [loose.id]: { work: 1 } },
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
  const flooded = { ...known, pileUp: step }
  const stormHit = { "room-5": step }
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
    tips: [{ amount: 1, paidAt: step }],
  }
  // Somebody gives her belongings away, somebody takes one, and she wants them back.
  const gives = untilSo(
    priscillasEvening(innWorld, { seed: 1, players: ["ann"] }),
    ({ priscilla }) => priscilla?.asked === true,
    CONFIG,
    DAY,
  )
  const lost = untilSo(gives.at(-1)!, ({ priscilla }) => !priscilla, CONFIG).at(
    -1,
  )!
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
  const states = [
    ...[
      mouseComes,
      erupts,
      leaky,
      ringComes,
      { ...known, ring: "toLose" as const },
    ],
    ...[booked, ...showers, ...foamy, ...washers],
    ...[...walks.filter((_, i) => i % 10 === 0), walks.at(-1)!],
    ...[byTrain, clocksBack, ...smoky, ...drivenOut],
    ...[...seances, snowed, crowds, crowded, complains],
    ...[...sleepwalks.filter((_, i) => i % 10 === 0), sleepwalks.at(-1)!],
    ...[toddlerComes, ...toddlers, thiefComes, steals],
    ...[missesShoe, toldOfShoe],
    ...[{ ...lost, priscillaWaits: 4 * DAY }, gives.at(-1)!],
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
    ],
    ...[closing, bothering, snacked, gumDay, parroting, purring, hired],
    ...[...goosed.filter((_, i) => i % 5 === 0), bangs],
    ...[...visited, { ...chased, goose: "gone" as const }],
    ...[comesIn, atWork, ...coffees, ...rested, ...sung],
    ...[muddy, kind, angry, ...left, bothered, leaving, ...finds],
    ...[ringing, called[0], known, late, serving, ...minded, shrieks, ...flees],
    ...[askedToSkip(), ...playTogether().history, inBed, shops, kept],
    ...[...morning, ...outing].filter((_, i) => i % 10 === 0),
    ...[morning.at(-1)!, outing.at(-1)!, withBags],
  ]
  const { guestRooms, desk, counter, wayOut, seats, coffee } = innWorld
  expect(
    {
      version: SAVE_VERSION,
      shape: shapeOf(states),
      plans: plansIn(states).sort(),
      lines: Object.keys(DIALOGUE).sort(),
      // A save code has a character for each: see code.ts.
      minded: Object.keys(CONFIG.stars).sort(),
      numbers: numbers(),
      ...{ rooms: rooms(), runDown: runDown() },
      ...{ guestRooms: Object.keys(guestRooms), desk, counter, wayOut },
      seats: seats.map(({ id }) => id),
      // A save has the place of each in the list, so new ones go to its end.
      events: LATER_EVENTS.map(({ id }) => id),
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
    version: 95,
    events: [
      "mouse",
      "geyser",
      "ring",
      "hot-water",
      "foam",
      "walking-washer",
      "roof-leaks",
      ...["train", "clocks", "smoke", "seance", "snowball-fight"],
      "storm-in",
      ...["sleepwalker", "toddler", "broken-bed", "thief", "shoe", "priscilla"],
    ],
    runDown: ["55, 078c59cef510", "61, d1db3da53dfb"],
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
    minded: [
      "accused",
      "burntBreakfast",
      "carriedLuggage",
      "coldBreakfast",
      "coldShower",
      "complained",
      "coopedUp",
      "couldChoose",
      "disturbed",
      "doorLeftOpen",
      "expectedMore",
      "foundInBed",
      "goodBreakfast",
      "goodSeance",
      "gooseBit",
      "heardKaraoke",
      "heardSinging",
      "heardWasher",
      "hourEarly",
      "hungover",
      "ignored",
      "inFoam",
      "keepsakesBack",
      "keepsakesLost",
      "lateBreakfast",
      "lateWish",
      "least",
      "longWait",
      "luggageLate",
      "luggageSoon",
      "madeUp",
      "most",
      "mouse",
      "mouseGoneAtOnce",
      "newBedSoon",
      "noBreakfast",
      "noCoffee",
      "noNewBed",
      "notMadeUp",
      "ready",
      "ringBack",
      "ringLost",
      "sawBrokenFloor",
      "sawCobwebs",
      "sawGhost",
      "sawLitter",
      "sawMouse",
      "smokedOut",
      "snowed",
      "toddlerBack",
      "toddlerLate",
      "washerBanged",
      "wetBed",
      "wetSlippers",
      "woken",
    ],
    lines: [
      "angryInRoom",
      "anybodyCouldWalkIn",
      "areThoseMine",
      "askWhereTheSpoonsAre",
      "askedForQuiet",
      "asksElsewhere",
      "asksForCoffee",
      "asksForPromised",
      "asksForSheets",
      "asksForTowel",
      "asksIfReady",
      "asksLuggageDown",
      "asksLuggageDownAgain",
      "asksTheTime",
      "asksToPass",
      "asksToShower",
      "asksToShutDoor",
      "assigned",
      "assignedToday",
      "beFirmWithIt",
      "bedBroke",
      "bedIsHere",
      "bedIsHereLate",
      "breakfastIsBurnt",
      "breakfastIsCold",
      "breakfastIsLate",
      "bringAMop",
      "buysSnack",
      "callsOut",
      "callsOutAngry",
      "callsTrain",
      "cameForShoe",
      "cannotSeeMyHand",
      "cannotSeeMyShoes",
      "charmingPlace",
      "checksOut",
      "checksOutAgain",
      "chewsGum",
      "choosesMaster",
      "coffeeWouldHelp",
      "coldAndTired",
      "comeBackLater",
      "comesForShoe",
      "comesToDie",
      "comesTomorrow",
      "complaint",
      "complaintAgain",
      "couldDoWithCoffee",
      "couldHaveSlept",
      "countedTheBoards",
      "didItBite",
      "doYouMind",
      "doesNobodyTidy",
      "doneForToday",
      "dontWaitUp",
      "dontYouKnock",
      "doorAgain",
      "doorWasOpen",
      "dressedToDance",
      "dutyCalls",
      "eyesFollowMe",
      "findsRoomMadeUp",
      "findsRoomNotMadeUp",
      "fiveMoreMinutes",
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
      "getsCobwebSwept",
      "getsCobwebSweptLate",
      "getsCoffee",
      "getsCoffeeLate",
      "getsLuggage",
      "getsLuggageDown",
      "getsLuggageLate",
      "getsLuggageSoon",
      "getsRingBack",
      "getsSheets",
      "getsSheetsLate",
      "getsShoe",
      "getsTheKids",
      "getsTowel",
      "getsTowelLate",
      "givesAllAway",
      "givesUp",
      "givesUpOnBreakfast",
      "goesAsFastAsSheCan",
      "goesToShower",
      "goodbye",
      "goodbyeHappy",
      "goodbyeUnhappy",
      "goodbyeWithLoot",
      "gooseBitMe",
      "gotRidOfLyle",
      "gumIsNoCigarette",
      "gumSticks",
      "hadToGetOut",
      "hasAllBack",
      "hasBadBack",
      "hasBooked",
      "hasBusToCatch",
      "hasOneBack",
      "hasReservation",
      "headHurts",
      "heardOfHisBoat",
      "hearsNoLyle",
      "heldDoorForYou",
      "helpYourselves",
      "helpsHimself",
      "hensArrive",
      "hensAsk",
      "hiredLyle",
      "holdsMyHand",
      "hums",
      "humsAgain",
      "humsInShower",
      "ifSheInsists",
      "isAPleasure",
      "isAnybodyThere",
      "isBetter",
      "isBetterToday",
      "isCalledFloor",
      "isCaught",
      "isForAFriend",
      "isIceCold",
      "isInsulted",
      "isItMe",
      "isItMyTurn",
      "isMiserable",
      "isNoBother",
      "isOnHerBreak",
      "isThatAGoose",
      "isThatBreakfast",
      "isThatToLieThere",
      "isThatWork",
      "isThatYou",
      "isTheDarkExtra",
      "isTheStreetExtra",
      "isThisMyStop",
      "isTooBright",
      "isWettest",
      "itHearsUs",
      "itIsInTheRoom",
      "justFixedThat",
      "justWhatINeeded",
      "leafInMyMouth",
      "leaveMeAlone",
      "leavesKey",
      "leavesTheRest",
      "leavesWithoutShoe",
      "leftItForHer",
      "leftShoe",
      "lickedMyFoot",
      "lightAgain",
      "likewise",
      "longsToLeave",
      "looksOut",
      "looksOutLast",
      "looksOutToo",
      "losesCoffee",
      "losesGum",
      "lovesBreakfast",
      "lovesMornings",
      "machineIsEmpty",
      "mayHaveCoffee",
      "missedOne",
      "missesHerThings",
      "mouse",
      "mouseComes",
      "mouseIsHuge",
      "mouseLookedAtMe",
      "mouseOnMyFoot",
      "mouseOut",
      "mouseOutAtOnce",
      "muchToSee",
      "mustNotBeLate",
      "nearlyAsleep",
      "needsPlunger",
      "needsRoom",
      "needsRoomAgain",
      "needsRoomAngry",
      "needsRoomByDay",
      "needsRoomImpatient",
      "needsRoomToday",
      "needsTrain",
      "neverMetThisSheep",
      "nightIsYoung",
      "noCoffeeNoHurry",
      "noIWas",
      "noRush",
      "nobodyBeforeCoffee",
      "nobodyLookAtMe",
      "notMyLuggage",
      "notTiredYet",
      "nothingToSee",
      "offToTrain",
      "ohMyBack",
      "onlyWantedOne",
      "overDeadBody",
      "paidForABed",
      "plannerAsks",
      "putsFeetUp",
      "rainsOnMyBed",
      "readFireNotice",
      "reassigned",
      "reassignedToday",
      "regretsComing",
      "ringIsGone",
      "ringWentDown",
      "runsToTrain",
      "saidJustAShower",
      "saidToTakeOne",
      "sawMouse",
      "saysBinIsFull",
      "saysCobweb",
      "saysHello",
      "saysSorry",
      "saysToiletBlocked",
      "seesLyle",
      "settledIn",
      "settledInToday",
      "sheSaidGoodnight",
      "sings",
      "singsGoodNight",
      "singsMore",
      "singsOn",
      "singsSoftly",
      "singsSoftlyOn",
      "sleepsOnFloor",
      "sleptWell",
      "slippersSwim",
      "smellsGood",
      "smokeEverybodyOut",
      "snowballHitMe",
      "soapInMyEars",
      "socksAreLouder",
      "somebodyCouldTrip",
      "somethingChatters",
      "spareInCloset",
      "stillFirstJob",
      "stillFirstRoom",
      "stillThere",
      "stopShoving",
      "stretchesLegs",
      "stubbedMyToe",
      "takesYourBed",
      "thanksOnPhone",
      "thatWasMyKnee",
      "thereAreMore",
      "thereItIs",
      "thermosArrives",
      "thermosAsks",
      "thirtyYears",
      "toBackOfLine",
      "toddlerIsBack",
      "toddlerRanOff",
      "toddlerWoreOut",
      "toiletErupts",
      "toiletGurgles",
      "toiletRunsOver",
      "toiletWorks",
      "toiletWorksLate",
      "toldYouSo",
      "triesToSleep",
      "trodOnSomething",
      "tryTheFuseBox",
      "turnedAway",
      "turnedAwayBooked",
      "turnedAwayFull",
      "turnedAwayToday",
      "twoToTheStation",
      "upForHours",
      "upSinceFiveTwice",
      "waitsForKey",
      "waitsForShoe",
      "waitsForShower",
      "waitsNoLonger",
      "walksAroundIt",
      "wallClockIsSlow",
      "wantsAnotherSky",
      "wantsItBack",
      "wantsLuggage",
      "wantsLuggageNow",
      "wantsLuggageStill",
      "wantsMaster",
      "wasHereFirst",
      "wasNotMyCoffee",
      "wasOnLastPage",
      "washerKnocks",
      "washerPasses",
      "washerWakes",
      "watchIsNeverWrong",
      "waterEverywhere",
      "whatAreYouDoing",
      "whatDidIMiss",
      "whatDidItCost",
      "whatIsIt",
      "whatIsThatNoise",
      "whatKindOfInn",
      "whatThe",
      "whatWasThat",
      "whereIsEverybody",
      "whoIsBreathingOnMe",
      "whoIsInMyBed",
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
      "wontMakeAny",
      "wontMind",
      "worksFullDays",
      "worksShortDays",
      "wouldHaveSatAbout",
      "wouldHaveWantedIt",
      "wouldRatherBeWet",
      "yawns",
      "youShouldSeeWhatTheyLeave",
    ],
    numbers: {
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
      mouseSits: [
        { from: 10, to: 40 },
        { from: 6, to: 14 },
      ],
      ...{ dashSteps: 140, mouseCostsMore: 150, yelpSteps: 24 },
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
      "asks",
      "atMachine",
      "bringKey",
      "checkOut",
      "comeBack",
      "comeIn",
      "complain",
      "getCoffee",
      "getOut",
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
      "potter",
      "protest",
      "return",
      "showers",
      "sit",
      "stand",
      "stay",
      "takesBed",
      "toAsk",
      "toGripe",
      "toShower",
      "wait",
      "walk",
    ],
    rooms: {
      hallway: "166400 x 35200 at 0, 32000, 2d69678001ff",
      lobby: "51200 x 48000 at 163200, 28800, b8c757370698",
      kitchen: "38400 x 19200 at 179200, 73600, c89c38c795a7",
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
