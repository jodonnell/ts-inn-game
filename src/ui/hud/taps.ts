import { freeBedIn } from "@/src/sim/bedtime"
import type { Config } from "@/src/sim/config"
import { MASTER_BEDROOM } from "@/src/sim/dialogue"
import { doorOf } from "@/src/sim/doors"
import { canChat } from "@/src/sim/grumbling"
import type { TapTarget } from "@/src/sim/interaction"
import type { Job } from "@/src/sim/jobs"
import type { Machine, Shelf } from "@/src/sim/laundry"
import { litterIn, type TidiedInto } from "@/src/sim/litter"
import { roomOfNumber } from "@/src/sim/numbers"
import type { GameState, Player } from "@/src/sim/state"
import { keyToGive } from "@/src/sim/talking"
import { hasTheirKey } from "@/src/sim/visit"
import { visitorAt } from "@/src/sim/visitor"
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
  | Readonly<{
      kind:
        | "door"
        | "hook"
        | "litter"
        | "bin"
        | "can"
        | "rail"
        | "phone"
        | Shelf
        | Machine
        | TidiedInto
        | Job["type"]
      id: string
      area: Rect
    }>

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
    case "putDown":
    case "greet":
    case "calm":
      return null
    case "putBack":
    case "leaveCoffee":
    case "leaveTowel":
    case "leaveSheets":
    case "stripBed":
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
    case "hush":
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
    case "door": {
      const door = here.doors.find(({ id }) => id === tap.door)!
      return { kind: "door", id: door.id, area: door }
    }
    case "hangNumber": {
      const { id } = doorOf(world, tap.room)!
      const door = here.doors.find((each) => each.id === id)!
      return { kind: "door", id, area: areaOf(door) }
    }
    // Where it lies now
    case "pickUp": {
      const lying = litterIn(world, state, room)
      const thing = lying.find(({ id }) => id === tap.id)!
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
      return room === null
        ? { kind: "talk" }
        : { kind: "giveKey", ...nameOf(world, room) }
    }
    case "door":
      return { kind: tap.opens ? "openDoor" : "closeDoor" }
    case "pickUp": {
      const lying = litterIn(world, state, roomAt(world, player.place))
      const { kind } = lying.find(({ id }) => id === tap.id)!
      return kind === "number"
        ? { kind: "takeNumber", room: numberOf(world, roomOfNumber(tap.id)) }
        : { kind: "pickUp", thing: kind }
    }
    case "putDown":
      return tap.thing === "number"
        ? { kind: "dropNumber", room: numberOf(world, roomOfNumber(tap.id)) }
        : { kind: tap.kind, thing: tap.thing }
    case "hangNumber":
      return { kind: tap.kind, room: numberOf(world, roomOfNumber(tap.id)) }
    case "putBack":
      return { kind: tap.kind, thing: tap.thing }
    case "tidyAway":
      return { kind: tap.kind, thing: tap.thing }
    case "throwAway":
      return { kind: tap.kind, thing: tap.thing }
    case "takeKey":
    case "returnKey":
      return { kind: tap.kind, ...nameOf(world, tap.room) }
    default:
      return { kind: tap.kind }
  }
}
