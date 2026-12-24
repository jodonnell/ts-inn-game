import { freeBedIn } from "@/src/sim/bedtime"
import { CONFIG } from "@/src/sim/config"
import { MASTER_BEDROOM } from "@/src/sim/dialogue"
import { canChat } from "@/src/sim/grumbling"
import type { TapTarget } from "@/src/sim/interaction"
import type { Job } from "@/src/sim/jobs"
import type { Machine, Shelf } from "@/src/sim/laundry"
import { litterIn, type TidiedInto } from "@/src/sim/litter"
import type { GameState, Player } from "@/src/sim/state"
import { keyToGive } from "@/src/sim/talking"
import { hasTheirKey } from "@/src/sim/visit"
import { VISITOR, visitorAt } from "@/src/sim/visitor"
import { roomAt, type Place, type Rect, type World } from "@/src/sim/world"
import type { TapHint } from "../words"
import { SALLY_THERE, VISITOR_THERE, areaOf } from "./places"
import { keptRoomOf } from "@/src/sim/freeRooms"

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
): Mark | null => {
  const room = roomAt(world, player.place)
  const here = world.rooms[room]
  switch (tap.kind) {
    case "putDown":
    case "greet":
    case "calm":
      return null
    case "putBack":
    case "leaveCoffee":
    case "leaveTowel":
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
    case "tidyAway": {
      const piece = here.furniture.find(({ kind }) => kind === tap.into)!
      return { kind: tap.into, id: room, area: areaOf(piece) }
    }
    case "hangBack":
    case "takeUsedTowels":
    case "hangTowels":
    case "needsTowels":
      return { kind: "rail", id: room, area: areaOf(here.rail!) }
    // The light would shine through what is said.
    case "chat":
      return canChat(state, player, CONFIG) ? SALLY_THERE : null
    case "talk": {
      const at = visitorAt(world, state, CONFIG)?.place
      if (tap.guest === VISITOR) return at ? { ...VISITOR_THERE, at } : null
      return { kind: "guest", id: tap.guest }
    }
    case "hush":
    case "giveTowel":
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
      const piece = here.furniture.find(({ kind }) => kind === shelf)!
      return { kind: shelf, id: room, area: areaOf(piece) }
    }
    case "washLinen":
    case "swapWash":
    case "takeWash":
    case "dryLinen":
    case "swapDry":
    case "takeDry": {
      const { machine } = tap
      const piece = here.furniture.find(({ kind }) => kind === machine)!
      return { kind: machine, id: room, area: areaOf(piece) }
    }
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
  const named = (room: string) => ({
    room: world.guestRooms[room].keySlot.label,
    isMaster: room === MASTER_BEDROOM,
  })
  switch (tap.kind) {
    case "talk": {
      const isTheirs =
        tap.guest === VISITOR && hasTheirKey(state.keys, player.id)
      const kept = keptRoomOf(world, state)
      const room = isTheirs
        ? MASTER_BEDROOM
        : keyToGive(state, player.id, tap.guest, kept)
      return room === null
        ? { kind: "talk" }
        : { kind: "giveKey", ...named(room) }
    }
    case "door":
      return { kind: tap.opens ? "openDoor" : "closeDoor" }
    case "pickUp": {
      const lying = litterIn(world, state, roomAt(world, player.place))
      const { kind } = lying.find(({ id }) => id === tap.id)!
      return { kind: "pickUp", thing: kind }
    }
    case "putDown":
      return { kind: tap.kind, thing: tap.thing }
    case "putBack":
      return { kind: tap.kind, thing: tap.thing }
    case "tidyAway":
      return { kind: tap.kind, thing: tap.thing }
    case "throwAway":
      return { kind: tap.kind, thing: tap.thing }
    case "binFull":
    case "takeOut":
    case "putInCan":
    case "canFull":
    case "emptyCan":
    case "dump":
    case "hangBack":
    case "answerPhone":
    case "takeTowel":
    case "returnTowel":
    case "giveTowel":
    case "leaveTowel":
    case "pourCoffee":
    case "returnCup":
    case "giveCoffee":
    case "leaveCoffee":
    case "greet":
    case "calm":
    case "chat":
    case "hush":
    case "goToBed":
    case "takeUsedTowels":
    case "hangTowels":
    case "needsTowels":
    case "stripBed":
    case "needsLinen":
    case "washLinen":
    case "swapWash":
    case "takeWash":
    case "dryLinen":
    case "swapDry":
    case "takeDry":
    case "shelveLinen":
    case "takeLinen":
    case "notClean":
    case "noneClean":
      return { kind: tap.kind }
    default:
      return { kind: tap.kind, ...named(tap.room) }
  }
}
