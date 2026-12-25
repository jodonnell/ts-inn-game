import { cartLeftBy, tapCart } from "./cart"
import { payBill } from "./checkingOut"
import { shooCat } from "./cat"
import type { Config } from "./config"
import { pressDoor } from "./doors"
import { keptRoomsOf } from "./freeRooms"
import { grumble } from "./grumbling"
import { handle } from "./handling"
import { tapKey, withoutKeysOf } from "./keys"
import { withoutLitterOf } from "./litter"
import { hasSuitcase } from "./luggage"
import { passMessage } from "./messages"
import { plead } from "./mice"
import { payEvening } from "./money"
import { takeCall } from "./phone"
import { buy } from "./shop"
import { askToHush } from "./singing"
import type { GameState } from "./state"
import type { Stepped, Did } from "./stepPlayer"
import { tapParty } from "./surpriseParty"
import {
  answer,
  ignore,
  letChoose,
  sendBack,
  startTalk,
  turnAway,
  type Outcome,
  type TalkTap,
} from "./talking"
import { serve } from "./visit"
import { VISITOR } from "./ending"
import { passRing, showToSeat } from "./wedding"
import type { World } from "./world"

/*
 * What comes of all that the players of a step did to what others can use too.
 */

/** What was done to who has reserved a room, or null if it was to anybody or anything else. */
const doneToVisitor = (did: Did): TalkTap | Outcome | null =>
  "guest" in did && did.guest === VISITOR ? (did as TalkTap | Outcome) : null

/** What several players can act on in the same step. */
type Shared = Pick<
  GameState,
  | "players"
  | "keys"
  | "litter"
  | "bins"
  | "cans"
  | "dumpsters"
  | "bags"
  | "towels"
  | "cups"
  | "linen"
  | "luggage"
  | "cart"
  | "laundry"
  | "doors"
  | "guests"
  | "maid"
  | "phone"
  | "payments"
  | "takenBefore"
  | "earned"
  | "tips"
  | "spent"
  | "party"
  | "power"
  | "paidUp"
  | "fixtures"
  | "visit"
  | "closedRooms"
  | "reopensOn"
  | "innOwns"
  | "extras"
  | "cat"
  | "feud"
  | "wedding"
>

/**
 * The state after everything done to what is shared, one player at a time in
 * the order they are listed. So the first of two reaching for a key or a guest
 * gets it.
 */
export const settle = (
  world: World,
  state: GameState,
  stepped: readonly Stepped[],
  config: Config,
): Shared => {
  const { step, keys, litter, bins, cans, bags, towels, cups, linen } = state
  const { doors, guests, maid, phone, payments, spent, paidUp, fixtures } =
    state
  const kept = keptRoomsOf(world, state)
  const { laundry, visit, closedRooms, reopensOn, innOwns } = state
  const {
    extras,
    takenBefore,
    luggage,
    cart,
    earned,
    tips,
    party,
    power,
    cat,
    dumpsters,
    feud,
    wedding,
  } = state
  const all = stepped.flatMap(({ player, did }) =>
    did.map((each) => ({ player, did: each })),
  )
  return all.reduce<Shared>(
    (current, { player, did }) => {
      const served = doneToVisitor(did)
      if (served) return serve(current, served, player.id, step + 1)
      switch (did.kind) {
        case "talk":
          return startTalk(
            current,
            player.id,
            did.guest,
            step + 1,
            config,
            kept,
          )
        case "answerPhone":
          return takeCall(current, player.id, step + 1)
        case "answered": {
          // With both hands full they have the key hung on its hook.
          const taker = hasSuitcase(current, player.id) ? null : player.id
          return payBill(
            answer(current, did.guest, "given"),
            ...([did.guest, taker, step + 1, config, kept] as const),
          )
        }
        case "told":
          return answer(current, did.guest, "told")
        case "unanswered":
          return ignore(answer(current, did.guest, "none"), did.guest, config)
        case "tookMessage":
        case "comesCloser":
        case "takesOffence":
          return passMessage(current, did.guest, did.kind)
        case "turnAway":
          return turnAway(current, did.guest)
        case "letChoose":
          return letChoose(current, did.guest)
        case "sendBack":
          return sendBack(current, did.guest)
        case "hush":
          return {
            ...current,
            guests: askToHush(current.guests, did, step + 1),
          }
        case "hideFriend":
        case "pullFuses":
        case "stall":
          return tapParty(world, current, did, step + 1)
        case "calm":
          return { ...current, guests: plead(current.guests, did, step + 1) }
        case "chat":
          return { ...current, maid: grumble(state, current.maid, config) }
        case "pickUp":
        case "putDown":
        case "putBack":
        case "hangBack":
        case "tidyAway":
        case "throwAway":
        case "takeOut":
        case "dump":
        case "stripBed":
        case "giveSheets":
        case "leaveSheets":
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
        case "putInCan":
        case "emptyCan":
        case "canFull":
        case "bigBinFull":
        case "binFull":
        case "needsLinen":
        case "needsTowels":
        case "takeTowel":
        case "returnTowel":
        case "giveTowel":
        case "leaveTowel":
        case "takeUsedTowels":
        case "hangTowels":
        case "pourCoffee":
        case "returnCup":
        case "giveCoffee":
        case "leaveCoffee":
          return handle(world, current, did, player, state, config)
        case "takeCart":
        case "leaveCart":
        case "loadCart":
        case "unload":
          return tapCart(world, current, did, player, config)
        // It is only said, so that nothing is put down.
        case "basketFull":
        case "needsHands":
          return current
        case "showToSeat":
          return showToSeat(current, did, step + 1)
        case "takeRing":
        case "giveRing":
          return passRing(current, did, player.id, step + 1, config)
        case "door":
          return { ...current, doors: pressDoor(world, current, did, config) }
        case "shoo":
          return shooCat(current, did, state, config)
        case "payMortgage":
          return payEvening(current, did.day, config)
        case "buy":
          return buy(world, current, player.id, did, config)
        // They hang up their keys, and put down what they carry.
        case "leave":
          return {
            ...current,
            keys: withoutKeysOf(current.keys, player.id),
            ...withoutLitterOf(world, current, player, config),
            cart: cartLeftBy(world, current, player, config),
          }
        default:
          return { ...current, keys: tapKey(current.keys, did, player) }
      }
    },
    {
      ...{ keys, litter, bins, bags, towels, doors, guests, phone, payments },
      ...{ cans, cups, linen, laundry, fixtures, maid, spent, paidUp, visit },
      ...{ closedRooms, reopensOn, innOwns, extras, takenBefore },
      ...{ luggage, cart, dumpsters, feud, wedding },
      ...(earned && { earned }),
      ...{ tips, party, power },
      ...(cat && { cat }),
      players: stepped.map(({ player }) => player),
    },
  )
}
