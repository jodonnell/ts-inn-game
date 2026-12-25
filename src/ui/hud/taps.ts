import { lampAt } from "@/src/sim/bats"
import { freeBedIn } from "@/src/sim/bedtime"
import { cartOnFloor } from "@/src/sim/cart"
import type { Config } from "@/src/sim/config"
import { MASTER_BEDROOM } from "@/src/sim/dialogue"
import { doorOf } from "@/src/sim/doors"
import { canChat } from "@/src/sim/grumbling"
import type { TapTarget } from "@/src/sim/interaction"
import type { Job } from "@/src/sim/jobs"
import type { Machine, Shelf } from "@/src/sim/laundry"
import {
  forgottenOf,
  litterIn,
  luggageIn,
  oldKeysIn,
  rubbishOf,
  type TidiedInto,
} from "@/src/sim/litter"
import { roomOfNumber } from "@/src/sim/numbers"
import type { GameState, Player } from "@/src/sim/state"
import { keyToGive } from "@/src/sim/talking"
import { hasTheirKey } from "@/src/sim/visit"
import { goesToWith } from "@/src/sim/wrongHook"
import { visitorAt } from "@/src/sim/visitor"
import { partyIdOf, theTwo } from "@/src/sim/weddingParty"
import { VISITOR } from "@/src/sim/ending"
import { roomAt, type Place, type Rect, type World } from "@/src/sim/world"
import type { TapHint } from "../words"
import { nameOf, numberOf, SALLY_THERE, VISITOR_THERE, areaOf } from "./places"
import { keptRoomsOf } from "@/src/sim/freeRooms"

/** Something that E would act on, which is marked where it is. */
export type Mark =
  | Readonly<{ kind: "guest" | "maid"; id: string }>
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
        | "can"
        | "rail"
        | "phone"
        | "cart"
        | "lamp"
        | Shelf
        | Machine
        | TidiedInto
        | Job["type"]
      id: string
      area: Rect
    }>

/** What lies on the floor of a room, with this id. */
const lyingIn = (world: World, state: GameState, room: string, id: string) =>
  [litterIn, luggageIn, oldKeysIn]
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
  const pieceMark = (kind: Shelf | Machine | TidiedInto): Mark => {
    const piece = here.furniture.find((each) => each.kind === kind)!
    return { kind, id: room, area: areaOf(piece) }
  }
  switch (tap.kind) {
    case "basketFull":
    case "needsHands":
      return tapMarkOf(world, state, player, tap.of, config)
    case "putDown":
    case "greet":
    case "calm":
    case "leaveCart":
    case "unload":
    case "letDogGo":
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
    case "hangBack":
    case "takeUsedTowels":
    case "hangTowels":
    case "needsTowels":
      return { kind: "rail", id: room, area: areaOf(here.rail!) }
    // The light would shine through what is said.
    case "chat":
      return canChat(state, player, config) ? SALLY_THERE : null
    case "talk": {
      const at = visitorAt(world, state, config)?.place
      if (tap.guest === VISITOR) return at ? { ...VISITOR_THERE, at } : null
      return { kind: "guest", id: tap.guest }
    }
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
    case "stall":
    case "hush":
    case "apologize":
    case "giveTowel":
    case "giveSheets":
    case "giveCoffee":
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
    case "goToBed": {
      const bed = freeBedIn(world, state, room)!
      return { kind: "bed", id: bed.kind, area: areaOf(bed) }
    }
    case "answerPhone":
      return { kind: "phone", id: "phone", area: areaOf(world.phone!) }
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
      return { kind: "litter", id: thing.id, area: thing }
    }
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
    default:
      return { kind: tap.kind }
  }
}
