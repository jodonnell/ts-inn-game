import { isOnPass } from "@/src/sim/pass"
import { CARD } from "@/src/sim/stories/card"
import { toolsIn } from "@/src/sim/stories/things"
import { boardIn } from "@/src/sim/stories/board"
import { barStationsIn, glassAt } from "@/src/sim/barStations"
import { seatWith } from "@/src/sim/seats"
import { clockSpots } from "@/src/sim/alarmClocks"
import { lampAt } from "@/src/sim/bats"
import { freeBedIn } from "@/src/sim/bedtime"
import { cartOnFloor } from "@/src/sim/cart"
import type { Config } from "@/src/sim/config"
import { placeOfTap, type KitchenPiece } from "@/src/sim/cooking"
import { MASTER_BEDROOM } from "@/src/sim/dialogue"
import { deskOf, eggArea } from "@/src/sim/eggs"
import { doorOf } from "@/src/sim/doors"
import { canChat } from "@/src/sim/grumbling"
import type { TapTarget } from "@/src/sim/interaction"
import type { Job } from "@/src/sim/jobs"
import type { Machine, Shelf } from "@/src/sim/laundry"
import {
  forgottenOf,
  luggageIn,
  oldKeysIn,
  rubbishOf,
  toPickUpIn,
  type TidiedInto,
} from "@/src/sim/litter"
import { roomOfNumber } from "@/src/sim/numbers"
import { basinWithRing, RING_JOB } from "@/src/sim/ring"
import { teethIn } from "@/src/sim/teeth"
import type { GameState, Player } from "@/src/sim/state"
import { keyToGive } from "@/src/sim/talking"
import { hidingPlaces } from "@/src/sim/vanished"
import { hasTheirKey } from "@/src/sim/visit"
import { goesToWith } from "@/src/sim/wrongHook"
import { CHILD } from "@/src/sim/mothersBox"
import { BOB } from "@/src/sim/bob"
import { WAITS } from "@/src/sim/otherLobby"
import { OWNER } from "@/src/sim/shoe"
import { visitorAt } from "@/src/sim/visitor"
import { partyIdOf, theTwo } from "@/src/sim/weddingParty"
import { VISITOR } from "@/src/sim/ending"
import { spareAreaOf } from "@/src/sim/spareBed"
import { roomAt, type Place, type Rect, type World } from "@/src/sim/world"
import type { TapHint } from "../words"
import {
  nameOf,
  numberOf,
  INSPECTOR_THERE,
  SALLY_THERE,
  talkerOf,
  VALUER_THERE,
  VISITOR_THERE,
  areaOf,
} from "./places"
import { keptRoomsOf } from "@/src/sim/freeRooms"

/** Something that E would act on, which is marked where it is. */
export type Mark =
  | Readonly<{
      kind: "guest" | "maid" | "handyman" | "valuer" | "inspector" | "fighter"
      id: string
    }>
  /** Who has reserved a room, and where they stand. */
  | Readonly<{ kind: "visitor"; id: string; at: Place }>
  /** The dog, who comes along if he is called. */
  | Readonly<{ kind: "dog"; id: string; at: Place }>
  | Readonly<{
      kind:
        | "door"
        | "hook"
        | "litter"
        | "bin"
        | "desk"
        | "can"
        | "rail"
        | "phone"
        | "cart"
        | "clock"
        | "lamp"
        | "switch"
        | "glass"
        | Shelf
        | Machine
        | KitchenPiece
        | TidiedInto
        | "hideout"
        | Job["type"]
      id: string
      area: Rect
    }>

/** What lies on the floor of a room, with this id. */
const lyingIn = (world: World, state: GameState, room: string, id: string) =>
  [toPickUpIn, luggageIn, oldKeysIn]
    .flatMap((lies) => lies(world, state, room))
    .find((thing) => thing.id === id)

const cartMark = (state: GameState, config: Config): Mark | null => {
  const area = cartOnFloor(state, config)
  return area && { kind: "cart", id: "cart", area }
}

/**
 * What a tap would act on, if it is anything but what they hold. A guest to say
 * something kind to isn't marked, or a light would come on over all who pass by.
 */
export const tapMarkOf = (
  world: World,
  state: GameState,
  player: Player,
  tap: TapTarget,
  config: Config,
): Mark | null => {
  const room = roomAt(world, player.place)
  const here = world.rooms[room]
  const pieceMark = (
    kind: Shelf | Machine | KitchenPiece | TidiedInto,
  ): Mark => {
    const piece = here.furniture.find((each) => each.kind === kind)!
    return { kind, id: room, area: areaOf(piece) }
  }
  switch (tap.kind) {
    case "basketFull":
    case "needsHands":
      return tapMarkOf(world, state, player, tap.of, config)
    case "silence": {
      const spots = clockSpots(world, state.clocks!.room, config)
      return {
        kind: "clock",
        id: `${tap.clock}`,
        area: areaOf(spots[tap.clock]),
      }
    }
    case "flipSign":
      return {
        ...{ kind: "switch", id: "vacancy" },
        area: areaOf(world.vacancy!.switch),
      }
    case "putDown":
    case "greet":
    case "calm":
    case "leaveCart":
    case "unload":
    case "letDogGo":
    case "setBucket":
    case "emptyBucket":
    case "catch":
    case "letGoOfBed":
      return null
    case "takeCart":
      return cartMark(state, config)
    // What stands there, or the cart if it is in hand
    case "loadCart": {
      const thing = lyingIn(world, state, room, tap.id)
      return thing
        ? { kind: "litter", id: thing.id, area: thing }
        : cartMark(state, config)
    }
    case "callDog":
      return { kind: "dog", id: "dog", at: state.dog!.place }
    case "holdBed":
      return {
        ...{ kind: "bed", id: "spare-bed" },
        area: spareAreaOf(state.brokenBed!, config),
      }
    case "putBack":
    case "leaveCoffee":
    case "leaveTowel":
    case "leaveSheets":
    case "stripBed":
    case "shoo":
    case "needsLinen": {
      const bed = here.fixtures.find(({ id }) => id === tap.bed)!
      return { kind: "bed", id: bed.id, area: areaOf(bed) }
    }
    case "throwAway":
    case "binThing":
    case "binFull":
    case "takeOut":
      return {
        ...{ kind: "bin", id: tap.room },
        area: areaOf(world.rooms[tap.room].bin!),
      }
    case "putInCan":
    case "canFull":
    case "emptyCan":
      return { kind: "can", id: room, area: areaOf(here.can!) }
    case "dump":
    case "bigBinFull":
      return { kind: "bin", id: room, area: areaOf(here.dumpster!) }
    case "tidyAway":
      return pieceMark(tap.into)
    case "takeShoe":
    case "findThing":
      return pieceMark("wardrobe")
    case "hangBack":
    case "takeUsedTowels":
    case "hangTowels":
    case "needsTowels":
      return { kind: "rail", id: room, area: areaOf(here.rail!) }
    // The light would shine through what is said.
    case "chat":
      return canChat(state, player, config) ? SALLY_THERE : null
    case "showRound":
      return VALUER_THERE
    case "stall":
      return INSPECTOR_THERE
    case "talk": {
      const at = visitorAt(world, state, config)?.place
      if (tap.guest === VISITOR) return at ? { ...VISITOR_THERE, at } : null
      return talkerOf(tap.guest)
    }
    case "coax":
      return { kind: "guest", id: tap.singer }
    case "hideFriend":
      return { kind: "guest", id: tap.friend }
    case "pullFuses":
      return { kind: "fuses", id: "fuses", area: areaOf(world.fuseBox!) }
    case "showToSeat":
      return { kind: "guest", id: partyIdOf(tap.guest) }
    // It glitters by itself.
    case "takeRing":
      return null
    case "giveRing": {
      const [{ id }] = theTwo(world, config)
      return { kind: "guest", id }
    }
    case "giveBox":
    case "holdOnForBox":
      return { kind: "guest", id: CHILD }
    case "takeBob":
      return { kind: "guest", id: BOB }
    case "knockForBob": {
      const door = here.doors.find(({ to }) => to.room === tap.room)!
      return { kind: "door", id: door.id, area: door }
    }
    case "calmWaiting":
      return { kind: "guest", id: WAITS }
    case "setOnDesk":
      return { kind: "desk", id: room, area: areaOf(deskOf(world)!) }
    case "keepTalking":
    case "askToWait":
    case "giveShoe":
      return { kind: "guest", id: OWNER }
    case "takeTeeth":
      return {
        ...{ kind: "litter", id: "teeth" },
        area: areaOf(teethIn(world, state, config)!),
      }
    case "hushFight":
    case "throwSnow":
      return { kind: "fighter", id: tap.fighter }
    case "showTeeth":
    case "apologizeForShoe":
    case "hush":
    case "scare":
    case "water":
    case "apologize":
    case "tellTime":
    case "soothe":
    case "giveTowel":
    case "giveSheets":
    case "giveCoffee":
    case "serveBreakfast":
    case "notOrdered":
    case "giveKeepsake":
    case "giveThing":
      return { kind: "guest", id: tap.guest }
    case "takeTowel":
    case "returnTowel":
    case "takeLinen":
    case "shelveLinen":
    case "notClean":
    case "noneClean": {
      const isTowels = tap.kind === "takeTowel" || tap.kind === "returnTowel"
      const shelf = "shelf" in tap ? tap.shelf : isTowels ? "towels" : "linens"
      return pieceMark(shelf)
    }
    case "washLinen":
    case "swapWash":
    case "takeWash":
    case "dryLinen":
    case "swapDry":
    case "takeDry":
      return pieceMark(tap.machine)
    case "pourCoffee":
    case "returnCup": {
      const id = world.coffee!.machine
      const machine = here.fixtures.find((fixture) => fixture.id === id)!
      return { kind: "coffee", id, area: areaOf(machine) }
    }
    case "serveDrink":
    case "lastOne":
    case "sendHome":
      return { kind: "guest", id: tap.guest }
    case "clearGlass": {
      const { bar } = state
      const at = bar?.glasses?.[tap.glass].at
      const seat = seatWith(world, at?.kind === "seat" ? at.seat : undefined)!
      return {
        ...{ kind: "glass", id: tap.glass },
        area: { ...glassAt(world, seat), width: 0, height: 0 },
      }
    }
    case "toBarSink": {
      const { id, ...area } = barStationsIn(world).find(
        ({ id }) => id === "glasses",
      )!
      return { kind: id, id, area }
    }
    case "cook":
    case "turn":
    case "outOfFood":
    case "plate":
    case "takeTray":
    case "returnTray":
    case "notWashed":
    case "toWash":
    case "takeWashed":
    case "tipTray":
    case "liftPan":
    case "tipPan":
    case "returnPan":
    case "panFull":
    case "noPan":
    case "noTrays":
    case "fill":
    case "trayFirst":
    case "keepWarm":
    case "lampFull":
    case "isInAlready":
    case "keyInHand":
      return pieceMark(placeOfTap(tap, config))
    case "search": {
      const place = hidingPlaces(world, config).find(({ id }) => id === tap.at)!
      return { kind: "hideout", id: tap.at, area: areaOf(place) }
    }
    case "goToBed": {
      const bed = freeBedIn(world, state, room, config)!
      return { kind: "bed", id: bed.kind, area: areaOf(bed) }
    }
    case "catchRing": {
      const { basin } = basinWithRing(world, state)!
      return { kind: "ring", id: RING_JOB, area: areaOf(basin) }
    }
    case "answerPhone":
      return { kind: "phone", id: "phone", area: areaOf(world.phone!) }
    case "tryStuckDoor":
      return { kind: "door", id: "stuck", area: here.stuckDoor! }
    case "tryKey":
    case "askAtDoor":
    case "keyIsStuck": {
      const { door: id } = state.lockedIn!
      const door = here.doors.find((each) => each.id === id)!
      return { kind: "door", id, area: door }
    }
    case "door": {
      const door = here.doors.find(({ id }) => id === tap.door)!
      return { kind: "door", id: door.id, area: door }
    }
    case "lamp": {
      const lamp = lampAt(world, tap.room, player.place)
      const area = { ...lamp, width: 0, height: 0 }
      return { kind: "lamp", id: tap.room, area }
    }
    case "hangNumber": {
      const { id } = doorOf(world, tap.room)!
      const door = here.doors.find((each) => each.id === id)!
      return { kind: "door", id, area: areaOf(door) }
    }
    // Where it lies now
    case "pickUp": {
      const thing = lyingIn(world, state, room, tap.id)!
      // On the pass in the kitchen it is as high up as that.
      return !isOnPass(world, state.trays[tap.id], config)
        ? { kind: "litter", id: thing.id, area: thing }
        : { kind: "pass", id: room, area: thing }
    }
    case "takeEgg": {
      const egg = state.hen!.eggs.find(({ id }) => id === tap.id)!
      return { kind: "litter", id: egg.id, area: eggArea(egg, config) }
    }
    case "leaveEggs":
    case "keepThing":
      return { kind: "desk", id: room, area: areaOf(deskOf(world)!) }
    case "leaveForLyle":
      return { kind: "linens", id: room, area: areaOf(toolsIn(world, room)!) }
    case "readCard":
      return { kind: "desk", id: CARD, area: areaOf(deskOf(world)!) }
    case "readBoard":
      return { kind: "desk", id: "board", area: areaOf(boardIn(world)!) }
    default:
      return {
        kind: "hook",
        id: tap.room,
        area: world.guestRooms[tap.room].keySlot,
      }
  }
}

export const hintFor = (
  world: World,
  state: GameState,
  player: Player,
  tap: TapTarget,
): TapHint => {
  switch (tap.kind) {
    case "talk": {
      const isTheirs =
        tap.guest === VISITOR && hasTheirKey(state.keys, player.id)
      const kept = keptRoomsOf(world, state)
      const room = isTheirs
        ? MASTER_BEDROOM
        : keyToGive(state, player.id, tap.guest, kept)
      const goesTo = room && goesToWith(state, room, tap.guest)
      return room === null || goesTo === null
        ? { kind: "talk" }
        : goesTo === room
          ? { kind: "giveKey", ...nameOf(world, room) }
          : { kind: "sendWithKey", ...nameOf(world, goesTo) }
    }
    case "stall":
      return { kind: tap.by === "chat" ? "stallInspector" : "offerCoffee" }
    case "door":
      return { kind: tap.opens ? "openDoor" : "closeDoor" }
    case "pickUp": {
      const here = roomAt(world, player.place)
      const { kind } = lyingIn(world, state, here, tap.id)!
      return kind === "number"
        ? { kind: "takeNumber", room: numberOf(world, roomOfNumber(tap.id)) }
        : { kind: "pickUp", thing: kind }
    }
    case "lamp":
      return { kind: tap.lights ? "lightLamps" : "putOutLamps" }
    case "flipSign":
      return { kind: tap.lights ? "lightSign" : "putOutSign" }
    case "putDown":
      return tap.thing === "number"
        ? { kind: "dropNumber", room: numberOf(world, roomOfNumber(tap.id)) }
        : { kind: tap.kind, thing: tap.thing }
    case "hangNumber":
      return { kind: tap.kind, room: numberOf(world, roomOfNumber(tap.id)) }
    case "putBack":
      return { kind: tap.kind, thing: tap.thing }
    case "tidyAway":
      return forgottenOf(world, state, player.id, tap).length > 1
        ? { kind: tap.kind, thing: "several", into: tap.into }
        : { kind: tap.kind, thing: tap.thing }
    case "throwAway": {
      const isOne = rubbishOf(world, state, player.id).length === 1
      return { kind: tap.kind, thing: isOne ? tap.thing : "several" }
    }
    case "takeKey":
    case "returnKey": {
      const isOdd = state.wrongHook?.hook === tap.room
      const odd = { takeKey: "takeFromHook", returnKey: "hangOnHook" } as const
      const kind = isOdd ? odd[tap.kind] : tap.kind
      return { kind, ...nameOf(world, tap.room) }
    }
    case "cook":
    case "turn":
    case "outOfFood":
    case "plate":
      return { kind: tap.kind, course: tap.course }
    case "fill":
      return { kind: tap.kind, filling: tap.filling }
    case "liftPan":
    case "tipPan":
    case "returnPan":
    case "panFull":
    case "noPan":
      return tap.vessel
        ? { kind: tap.kind, vessel: tap.vessel }
        : { kind: tap.kind }
    default:
      return { kind: tap.kind }
  }
}
