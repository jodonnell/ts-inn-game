import { keepWarm, takenFromLamp } from "./warmer"
import { setOnDesk } from "./boxOnDesk"
import { tapBucket, type BucketTap } from "./bucketTaps"
import type { Config } from "./config"
import { hasKey, tapKitchen, type KitchenTap } from "./cooking"
import { tapCup, type CupTap } from "./cups"
import { giveKeepsake, type GiveKeepsakeTap } from "./keepsakes"
import { tapLaundry, type LaundryTap } from "./laundry"
import {
  stripBed,
  swapSheets,
  type NeedsTap,
  type StripTap,
  type SwapSheetsTap,
} from "./linen"
import {
  emptyCan,
  putInCan,
  takeOut,
  tapLitter,
  throwAway,
  type LitterTap,
} from "./litter"
import { dumpBag, isFillingUp } from "./garbage"
import type { Carriables, Carrier } from "./loose"
import { serveBreakfast, type ServeTap } from "./serving"
import { hangNumber } from "./numbers"
import { tapShoe, type TakeShoeTap } from "./shoe"
import type { GameState, Player } from "./state"
import { tapTowel, type NeedsTowelsTap, type TowelTap } from "./towels"
import { roomAt, type World } from "./world"

/*
 * What comes of a tap with something in hand, or for something: for players and for Sally
 * alike.
 */

export type HandlingTap =
  | LitterTap
  | TowelTap
  | NeedsTowelsTap
  | CupTap
  | StripTap
  | SwapSheetsTap
  | NeedsTap
  | LaundryTap
  | KitchenTap
  | ServeTap
  | BucketTap
  | TakeShoeTap
  | GiveKeepsakeTap

type Handled = Carriables &
  Pick<
    GameState,
    | ("bins" | "cans" | "dumpsters" | "guests" | "fixtures" | "laundry")
    | ("innOwns" | "kitchen" | "keys" | "wrongNumbers")
    | ("leaks" | "closedRooms")
  >

/**
 * The state after such a tap by somebody at a place, in the step after `before`. It changes
 * nothing if someone settled before them has left it nothing to do.
 */
export const handle = <T extends Handled>(
  world: World,
  state: T,
  tap: HandlingTap,
  by: Carrier & Pick<Player, "place">,
  before: Pick<GameState, "step" | "playFrom" | "power" | "foam" | "stormIn">,
  config: Config,
): T => {
  const { step, playFrom, power, foam } = before
  switch (tap.kind) {
    case "serveBreakfast":
    case "notOrdered":
      return serveBreakfast(state, tap, by.id, before, config)
    case "pickUp":
      // A tray takes both hands, and somebody may have been given a key in this step.
      if (Object.hasOwn(state.trays, tap.id) && hasKey(state, by.id))
        return state
      return takenFromLamp(
        { ...state, ...tapLitter(world, state, tap, by, config) },
        ...([tap.id, step] as const),
      )
    case "keepWarm":
      return keepWarm(world, state, by.id, step, config)
    case "putDown":
    case "putBack":
    case "hangBack":
    case "tidyAway":
      return { ...state, ...tapLitter(world, state, tap, by, config) }
    case "throwAway":
      return { ...state, ...throwAway(world, state, tap, by.id, config) }
    case "takeOut":
      return { ...state, ...takeOut(state, tap, by.id, step) }
    case "dump":
      return {
        ...state,
        ...dumpBag(
          ...([state, tap.id, roomAt(world, by.place), by.id] as const),
          ...([isFillingUp(before, config), config] as const),
        ),
      }
    case "putInCan":
      return { ...state, ...putInCan(state, tap, by.id, config) }
    case "emptyCan":
      return { ...state, ...emptyCan(state, tap, by.id, step) }
    case "setOnDesk":
      return setOnDesk(world, state, by.id, config)
    case "hangNumber":
      return hangNumber(world, state, tap, by.id, config)
    case "setBucket":
    case "emptyBucket":
      return {
        ...state,
        buckets: tapBucket(
          world,
          { ...state, step, playFrom },
          tap,
          by.id,
          config,
        ),
      }
    case "stripBed":
      return stripBed(world, state, tap, by.id, config)
    case "giveSheets":
    case "leaveSheets":
      return swapSheets(world, state, tap, by.id, step, config)
    // A full one takes nothing, nor does a stripped bed or a rail take what isn't clean.
    case "canFull":
    case "bigBinFull":
    case "binFull":
    case "needsLinen":
    case "needsTowels":
      return state
    case "takeShoe":
      return tapShoe(state, tap, by.id)
    case "takeTowel":
    case "returnTowel":
    case "giveTowel":
    case "leaveTowel":
    case "takeUsedTowels":
    case "hangTowels":
      return tapTowel(world, state, tap, by, step, config)
    case "giveKeepsake":
      return giveKeepsake(state, tap, by.id, step + 1)
    case "pourCoffee":
    case "returnCup":
    case "giveCoffee":
    case "leaveCoffee":
      return tapCup(world, state, tap, by.id, before, config)
    case "cook":
    case "turn":
    case "outOfFood":
    case "plate":
    case "takeTray":
    case "returnTray":
    case "toWash":
    case "notWashed":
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
    case "lampFull":
    case "isInAlready":
    case "keyInHand":
      return tapKitchen(state, tap, by.id, step, config)
    default: {
      const now = { ...state, step, playFrom, power, foam }
      const after = tapLaundry(world, now, tap, by, config)
      const { linen, towels, laundry } = after
      return { ...state, linen, towels, laundry }
    }
  }
}
