import { createHash } from "node:crypto"
import { expect, it } from "vitest"
import { SAVE_VERSION, writeSave } from "@/src/save/format"
import { awaitBat, bringBat } from "@/src/sim/bat"
import { isRising, isUpset } from "@/src/sim/beds"
import { brokenIn } from "@/src/sim/boards"
import { isBroken } from "@/src/sim/disrepair"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import { isLooseGoose, sendGoose } from "@/src/sim/goose"
import { NO_INPUT } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { bigBagIdOf } from "@/src/sim/litter"
import { sendSkunk } from "@/src/sim/skunk"
import { lockIn } from "@/src/sim/lockedIn"
import { dropNumbers } from "@/src/sim/numbers"
import { innWorld } from "@/src/sim/rooms"
import {
  createGame,
  type GameState,
  type Goose,
  type Guest,
} from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { WRAPPERS } from "@/src/sim/wrappers"
import { blownTo, WIND } from "@/src/sim/wind"
import { at, DAY, fridayNight, stayingFriday, until } from "../sim/saturday"
import { MACHINE, wanting } from "../sim/coffeeTime"
import {
  EAGER,
  morning as quietMorning,
  NEVER,
  untilSo,
} from "../sim/downstairs"
import { beforeEarly, isSeated, playedUntil } from "../sim/earlyMorning"
import { partyNight, singerOf } from "../sim/party"
import { nightOfTwo } from "../sim/twoSingers"
import { aTowel, towelsOf } from "../sim/towelsOf"
import { ASKS_AT, beforeAsking, playedTo } from "../sim/weddingDay"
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
          field.replace(/^(webs|boards|numbers|wrongNumbers)\.[\w-]+/, "$1[]"),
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
  "arrivals.met[]: string",
  "arrivals.named[]: string",
  "bags.big-bag-supply-closet-0.count: number",
  "bags.big-bag-supply-closet-0.room: string",
  "bags.big-bag-supply-closet-0.x: number",
  "bags.big-bag-supply-closet-0.y: number",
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
  "bins.room-1: number",
  "bins.room-3: number",
  "bins.room-5: number",
  "boards[].work: number",
  "boards[]: number",
  "bus.blocked.room-1: number",
  "bus.came: number",
  "bus.random: number",
  "bus.riders[].does: string",
  "bus.riders[].id: string",
  "bus.riders[].look: number",
  "bus.riders[].place.room: string",
  "bus.riders[].place.x: number",
  "bus.riders[].place.y: number",
  "bus.riders[].room: string",
  "bus.riders[].says.line: string",
  "bus.riders[].says.since: number",
  "bus.riders[].since: number",
  "bus.riders[].through.from: string",
  "bus.riders[].through.shut: boolean",
  "bus.riders[].through.to: string",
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
  "doors.lobby/manager-room: boolean",
  "doors.lobby/street: boolean",
  "dumpsters.street: number",
  "earned.day: number",
  "earned.inAll: number",
  "earned.onDay: number",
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
  "fumes.left: number",
  "fumes.room: string",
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
  "guests[][12].astray.looked: number",
  "guests[][12].astray.room: string",
  "guests[][12].awaitsLuggage: number",
  "guests[][12].bat.outAt: number",
  "guests[][12].bat.steps: number",
  "guests[][12].bids: string",
  "guests[][12].bitten.back.room: string",
  "guests[][12].bitten.back.x: number",
  "guests[][12].bitten.back.y: number",
  "guests[][12].bitten.returns: boolean",
  "guests[][12].bitten.steps: number",
  "guests[][12].bitten.way[].room: string",
  "guests[][12].bitten.way[].x: number",
  "guests[][12].bitten.way[].y: number",
  "guests[][12].busyUntil: number",
  "guests[][12].calledAt: number",
  "guests[][12].checkOutAt: number",
  "guests[][12].claims.proof: string",
  "guests[][12].claims.room: string",
  "guests[][12].claims.sitsIn: boolean",
  "guests[][12].cup: number",
  "guests[][12].decided: number",
  "guests[][12].doing.flees: number",
  "guests[][12].doing.from: string",
  "guests[][12].doing.rises: number",
  "guests[][12].doing.then.from: string",
  "guests[][12].doing.then.rises: number",
  "guests[][12].doing.then.then: string",
  "guests[][12].doing.then: string",
  "guests[][12].doing.upset: number",
  "guests[][12].doing: string",
  "guests[][12].doorLeft: number",
  "guests[][12].doorLeft: string",
  "guests[][12].duet.back: number",
  "guests[][12].duet.with: string",
  "guests[][12].early.told.boards: number",
  "guests[][12].early.told.coffee: number",
  "guests[][12].early.told.litter: number",
  "guests[][12].early.told.webs: number",
  "guests[][12].early.until: number",
  "guests[][12].freedAt: number",
  "guests[][12].gooseBit: string",
  "guests[][12].hallMud: number",
  "guests[][12].helpedAt: number",
  "guests[][12].is: number",
  "guests[][12].kept: number",
  "guests[][12].lastOutburst: string",
  "guests[][12].looked: number",
  "guests[][12].luggageCame: string",
  "guests[][12].luggageDown: string",
  "guests[][12].mouseSteps: number",
  "guests[][12].mudLeft: number",
  "guests[][12].name: string",
  "guests[][12].nearBoards: number",
  "guests[][12].nearWebs: number",
  "guests[][12].outing.at: number",
  "guests[][12].outing.lasts: number",
  "guests[][12].reserves: string",
  "guests[][12].says.line: string",
  "guests[][12].says.since: number",
  "guests[][12].seat: string",
  "guests[][12].seesLitter: number",
  "guests[][12].sentTo: string",
  "guests[][12].shift.from: number",
  "guests[][12].shift.until: number",
  "guests[][12].sinceMud: number",
  "guests[][12].snack.day: number",
  "guests[][12].snack.dropsAt: number",
  "guests[][12].snack.left: string",
  "guests[][12].through.from: string",
  "guests[][12].through.shut: boolean",
  "guests[][12].through.to: string",
  "guests[][12].tipsy.again: number",
  "guests[][12].tipsy.hushed: number",
  "guests[][12].tipsy.voice: string",
  "guests[][12].unanswered: number",
  "guests[][12].waited: null",
  "guests[][12].waited: number",
  "guests[][12].wants.since: number",
  "guests[][12].wants.what: string",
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
  "guests[][4]: string",
  "guests[][5]: number",
  "guests[][6]: number",
  "guests[][7]: string",
  "guests[][8]: null",
  "guests[][8]: string",
  "guests[][9]: string",
  "innOwns[]: string",
  "keys.room-1.id: string",
  "keys.room-1.kind: string",
  "keys.room-3.id: string",
  "keys.room-3.kind: string",
  "laundry.dryer.sheets: number",
  "laundry.dryer.towels: number",
  "laundry.dryer.until: number",
  "laundry.lent.room-1: number",
  "laundry.sheets: number",
  "laundry.towels: number",
  "laundry.washer.sheets: number",
  "laundry.washer.towels: number",
  "laundry.washer.until: number",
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
  "nap.awake[].by: string",
  "nap.awake[].since: number",
  "nap.awake[].who: number",
  "nap.leaves: number",
  "nap.random: number",
  "nap.since: number",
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
  "phone.calls[]: number",
  "phone.calls[][0]: number",
  "phone.calls[][1]: string",
  "phone.calls[][2]: string",
  "phone.calls[][3]: number",
  "phone.calls[][4]: number",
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
  "random: number",
  "reopensOn.room-5: number",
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
  "spent.mortgage: number",
  "spent.shop: number",
  "spent.wages: number",
  "step: number",
  "stormHit.room-4: number",
  "stormHit.room-5: number",
  "takenBefore: number",
  "tips: number",
  "towels.towel-1.by: string",
  "towels.towel-1.count: number",
  "towels.towel-1.is: string",
  "towels.towel-1.kind: string",
  "towels.towel-1.room: string",
  "towels.towel-1.x: number",
  "towels.towel-1.y: number",
  "troubles.bookedAt: number",
  "troubles.day: number",
  "troubles.due[][0]: string",
  "troubles.due[][1]: number",
  "troubles.hurry: boolean",
  "troubles.random: number",
  "troubles.reservation.room: string",
  "troubles.reservation.sold: boolean",
  "troubles.seen: string",
  "troubles.stuckAt: number",
  "visit.alone: boolean",
  "visit.served: number",
  "visit.told: number",
  "visit: null",
  "webs[]: number",
  "webs[]: string",
  "webs[][0]: number",
  "webs[][1].work: number",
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
      guest.plan === "wait" ? { ...guest, sawMouse: true } : guest,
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
  const nap = { since: step, random: 1, leaves: step }
  const awake = [{ who: 0, since: step, by: "door" as const }]
  const naps: GameState = { ...known, nap: { ...nap, awake }, tips: 8 }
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
  const [walker] = known.players
  const walksDog: GameState = {
    ...barking,
    guests: known.guests.map((each) => ({
      ...each,
      ...{ heardDog: true, dogWalked: true },
    })),
    dog: {
      ...{ ...barking.dog!, does: "led", room: "room-1" },
      ...{ leader: walker.id, out: 1, content: DAY },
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
  const [neil, carla, ...others] = known.guests
  const divorced: GameState = {
    ...known,
    arrivals: { ...known.arrivals, named: ["carla"], met: ["neil"] },
    phone: {
      ...known.phone,
      calls: [{ at: DAY, by: "sleeper", what: "towel", envies: true }],
    },
    guests: [
      { ...neil, name: "neil", quarreled: true, heardQuarrel: true },
      { ...carla, name: "carla", keptApart: true },
      ...others,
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
  const states = [
    ...[mouseComes, singersGo, early, freezing, batComes, ...bats, ledOut],
    ...[dogComes, barking, walksDog, skunkComes],
    ...[mouseComes, reserved, doubleBooked, divorced, mixedUp],
    ...[stuck, freed, numbered, lost],
    ...[mouseComes, fallingOut, busStops, naps, partied, ...wed],
    ...[dusted, ...linens, washing, ...maids, ...cuts, windy, flooded],
    ...[
      boardedUp,
      paidFor,
      equipped,
      longDays,
      coffeeDay,
      withLuggage,
      cartLeft,
    ],
    ...[closing, bothering, snacked, gumDay, parroting, purring],
    ...[...goosed.filter((_, i) => i % 5 === 0), bangs],
    ...[...visited, { ...chased, goose: "gone" as const }],
    ...[comesIn, atWork, ...coffees, ...rested, ...sung, two],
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
      numbers: numbers(),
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
    version: 94,
    runDown: ["52, e77962796d9e", "61, 0f0173900e95"],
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
      "anybodyCouldWalkIn",
      "askedForQuiet",
      "asksAboutGettingLost",
      "asksAboutLake",
      "asksAboutMap",
      "asksAboutSandwich",
      "asksAboutSeat",
      "asksAboutShouting",
      "asksForCoffee",
      "asksForHisCoffee",
      "asksForHisSheets",
      "asksForHisTowel",
      "asksForPromised",
      "asksForReserved",
      "asksForReservedAgain",
      "asksForSheets",
      "asksForTowel",
      "asksIfReady",
      "asksLuggageDown",
      "asksLuggageDownAgain",
      "asksTheTime",
      "asksToPass",
      "asksToShutDoor",
      "assigned",
      "assignedToday",
      "bat",
      "batComes",
      "batInMyHair",
      "batLovesMyLamp",
      "batOut",
      "batOutAtOnce",
      "bedIsTaken",
      "bidsAgain",
      "bidsForRoom",
      "boardIsLoose",
      "bookedRoom",
      "bringAMop",
      "burnMyCoat",
      "busAsks",
      "busBlocked",
      "busComesIn",
      "busFindsOne",
      "busMissed",
      "busStrays",
      "busThanks",
      "buysSnack",
      "callsOut",
      "callsOutAngry",
      "canFeelMyToes",
      "cannotSeeMyHand",
      "cantStayDown",
      "carlaArrives",
      "carlaComplains",
      "carlaIsPleased",
      "carlaLeaves",
      "carlaLeavesCross",
      "carlaTurnedAway",
      "chantsFloor",
      "chantsKnees",
      "chantsRoom",
      "chantsWhen",
      "charmingPlace",
      "checksOut",
      "checksOutAgain",
      "chewsGum",
      "choosesMaster",
      "cloverOnLock",
      "coldAndTired",
      "comeBackLater",
      "complaint",
      "complaintAgain",
      "concedes",
      "couldDoWithCoffee",
      "countsCobwebs",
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
      "dressedToDance",
      "dutyCalls",
      "endsSitIn",
      "eyesFollowMe",
      "findsRoomMadeUp",
      "findsRoomNotMadeUp",
      "fiveMoreMinutes",
      "forYourTrouble",
      "forgetsHome",
      "getItOut",
      "getOut",
      "getOutAgain",
      "getOutNow",
      "getsBinEmptied",
      "getsBinEmptiedLate",
      "getsClaim",
      "getsCobwebSwept",
      "getsCobwebSweptLate",
      "getsCoffee",
      "getsCoffeeLate",
      "getsLuggage",
      "getsLuggageDown",
      "getsLuggageLate",
      "getsLuggageSoon",
      "getsSheets",
      "getsSheetsLate",
      "getsTheKids",
      "getsTowel",
      "getsTowelLate",
      "givesUp",
      "goesAsFastAsSheCan",
      "goesDown",
      "goodbye",
      "goodbyeHappy",
      "goodbyeUnhappy",
      "gooseBitMe",
      "gumIsNoCigarette",
      "gumSticks",
      "hadEnough",
      "hadEnoughToo",
      "hadToGetOut",
      "hasBadBack",
      "hasBusToCatch",
      "hasReservation",
      "hasToldEverybody",
      "headHurts",
      "hearsDog",
      "hearsHerNotSleeping",
      "heartOnLock",
      "heldDoorForYou",
      "helpsHimself",
      "hums",
      "humsAgain",
      "iCanTasteIt",
      "introducesDog",
      "isBetter",
      "isBetterToday",
      "isGarbageDay",
      "isMiserable",
      "isMyRoom",
      "isNoBother",
      "isNotMyRoom",
      "isOnHerBreak",
      "isSurprised",
      "isThatAGoose",
      "isThatASkunk",
      "isThatDecor",
      "isThatToLieThere",
      "isThatYou",
      "isTheDarkExtra",
      "isTheOther",
      "isTooBright",
      "isWettest",
      "itsABirthday",
      "justWhatINeeded",
      "leafInMyMouth",
      "leaveMeAlone",
      "leavesInAHurry",
      "leavesKey",
      "lickedMyFoot",
      "lightAgain",
      "lightsAreOn",
      "lightsMustGo",
      "likesCabinets",
      "likesCarpet",
      "longsToLeave",
      "looksOut",
      "looksOutLast",
      "looksOutToo",
      "losesCoffee",
      "losesGum",
      "lovesMornings",
      "machineIsEmpty",
      "makesUp",
      "makesUpToo",
      "mayHaveCoffee",
      "moonOnLock",
      "mouse",
      "mouseComes",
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
      "needsRoom",
      "needsRoomAgain",
      "needsRoomAngry",
      "needsRoomByDay",
      "needsRoomEarly",
      "needsRoomImpatient",
      "needsRoomToday",
      "needsToHide",
      "neilArrives",
      "neilComplains",
      "neilIsPleased",
      "neilLeaves",
      "neilLeavesCross",
      "neilTurnedAway",
      "nightIsYoung",
      "noCoffeeNoHurry",
      "noIWas",
      "noRush",
      "nobodyBeforeCoffee",
      "notMovingTillSpring",
      "notMyLuggage",
      "notOneCobweb",
      "notSleepingInThere",
      "notSoClose",
      "notTiredYet",
      "ohMyBack",
      "onlyWantedOne",
      "outAtLast",
      "outSoon",
      "overDeadBody",
      "proofLastYear",
      "proofLetter",
      "proofNapkin",
      "proofOtherInn",
      "proofPostcard",
      "proofWetInk",
      "putOutTheLight",
      "putWoodOnTheFire",
      "putsFeetUp",
      "reassigned",
      "reassignedToday",
      "regretsComing",
      "roomIsTaken",
      "sawBat",
      "sawItAll",
      "sawMouse",
      "saysBinIsFull",
      "saysCobweb",
      "saysHello",
      "saysSorry",
      "saysToiletBlocked",
      "seesAWall",
      "seesTheirBreath",
      "settledIn",
      "settledInToday",
      "sings",
      "singsGoodNight",
      "singsMore",
      "singsOn",
      "singsSoftly",
      "singsSoftlyOn",
      "sitsDown",
      "sitsIn",
      "sleptWell",
      "smellsGood",
      "smellsNoCoffee",
      "snoreIsOpinion",
      "somebodyCouldTrip",
      "starOnLock",
      "stillThere",
      "stopBreathing",
      "stopShoving",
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
      "talksAtDesk",
      "tellsOfGettingLost",
      "tellsOfLake",
      "tellsOfMap",
      "tellsOfSandwich",
      "tellsOfSeat",
      "tellsOfShouting",
      "thanksForWalk",
      "thanksOnPhone",
      "thereAreMore",
      "toBackOfLine",
      "toStopCoughing",
      "toStopWhistling",
      "toiletRunsOver",
      "toiletWorks",
      "toiletWorksLate",
      "triesToSleep",
      "tryTheFuseBox",
      "turnedAway",
      "turnedAwayFull",
      "turnedAwayToday",
      "upForHours",
      "waitsForKey",
      "waitsSeated",
      "wantedItMore",
      "wantsAnother",
      "wantsLuggage",
      "wantsLuggageNow",
      "wantsLuggageStill",
      "wantsMaster",
      "wantsMessenger",
      "wantsToHear",
      "warmsToIt",
      "wasHereFirst",
      "wasInWrongRoom",
      "wasNotMyCoffee",
      "wasOnLastPage",
      "waterEverywhere",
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
      "whatAreYouDoing",
      "whatDidIMiss",
      "whatDidItCost",
      "whatIsThatSmell",
      "whatKindOfInn",
      "whatThe",
      "whatWasThat",
      "whereDoIHide",
      "whoAreYou",
      "whoIsBreathingOnMe",
      "whoLetTheFireOut",
      "whoTurnedOffTheLights",
      "whoseAreThese",
      "whoseHandIsThis",
      "whyStillHere",
      "willBeDirtyTomorrow",
      "willLookAgain",
      "willWait",
      "willWaitLonger",
      "willWaitUntilReady",
      "wontMakeAny",
      "wontMind",
      "wontSpeakFirst",
      "worksFullDays",
      "worksShortDays",
      "writesItDown",
      "wrongKey",
      "wrongWeek",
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
          ...{ look: 9, personality: "ordinary", trait: "ordinary" },
          ...{ purpose: "vacation", nights: 1 },
        },
        carla: {
          ...{ look: 10, personality: "hurried", trait: "ordinary" },
          ...{ purpose: "vacation", nights: 1 },
        },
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
      runningSteps: 100,
      stepsPerSecond: 20,
      tapSteps: 5,
      ...{ wishLateAfter: 120, toiletWorkSteps: 80, toiletFloodSteps: 120 },
      fireWorkSteps: 60,
      powerWorkSteps: 70,
      cobwebWorkSteps: 30,
      boardWorkSteps: 60,
      unitsPerTile: 3200,
    },
    plans: [
      "atMachine",
      "bringKey",
      "checkOut",
      "comeBack",
      "comeIn",
      "complain",
      "getCoffee",
      "goOut",
      "goSit",
      "goUp",
      "inspect",
      "leave",
      "out",
      "return",
      "sit",
      "stay",
      "stuck",
      "wait",
      "walk",
    ],
    rooms: {
      hallway: "166400 x 35200 at 0, 32000, 2d69678001ff",
      lobby: "51200 x 48000 at 163200, 28800, b8c757370698",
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
