import { keepRoom } from "./bookings"
import { cartLeftBy, tapCart } from "./cart"
import { silence } from "./alarmClocks"
import { payBill } from "./checkingOut"
import { shooCat } from "./cat"
import { coax } from "./choir"
import type { Config } from "./config"
import { pressDoor } from "./doors"
import { tapEgg } from "./eggs"
import { keptRoomsOf } from "./freeRooms"
import { grumble } from "./grumbling"
import { handle } from "./handling"
import { tapKey, withoutKeysOf } from "./keys"
import { helpHiccups } from "./hiccups"
import { withoutLitterOf } from "./litter"
import { hasSuitcase } from "./luggage"
import { plead } from "./mice"
import { payEvening } from "./money"
import { takeCall } from "./phone"
import { buy } from "./shop"
import { askToHush } from "./singing"
import type { GameState } from "./state"
import type { Stepped, Did } from "./stepPlayer"
import {
  answer,
  ignore,
  letChoose,
  letWork,
  sendBack,
  startTalk,
  turnAway,
  type Outcome,
  type TalkTap,
} from "./talking"
import { search } from "./vanished"
import { showRound } from "./valuer"
import { stall } from "./stalling"
import { serve } from "./visit"
import { VISITOR } from "./ending"
import { payOff } from "./wontLeave"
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
  | "bags"
  | "towels"
  | "cups"
  | "trays"
  | "linen"
  | "luggage"
  | "cart"
  | "laundry"
  | "doors"
  | "guests"
  | "maid"
  | "inspector"
  | "inspections"
  | "phone"
  | "payments"
  | "takenBefore"
  | "earned"
  | "hen"
  | "eggMoney"
  | "spent"
  | "paidUp"
  | "fixtures"
  | "visit"
  | "closedRooms"
  | "reopensOn"
  | "innOwns"
  | "kitchen"
  | "extras"
  | ("cat" | "bookings" | "handyman")
  | "clocks"
  | "choir"
  | "valuer"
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
  const { trays } = state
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
    cat,
    bookings,
    clocks,
    choir,
  } = state
  const { hen, eggMoney, inspector, inspections } = state
  const { handyman, kitchen } = state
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
        case "keeps":
          return { ...current, bookings: keepRoom(current.bookings, config) }
        case "told":
          return answer(current, did.guest, "told")
        case "unanswered":
          return ignore(answer(current, did.guest, "none"), did.guest, config)
        case "turnAway":
          return turnAway(current, did.guest)
        case "letChoose":
          return letChoose(current, did.guest)
        case "letWork":
          return letWork(current, did.guest)
        case "sendBack":
          return sendBack(current, did.guest)
        case "payOff":
          return { ...current, guests: payOff(current.guests, did.guest) }
        case "hush":
          return {
            ...current,
            guests: askToHush(current.guests, did, step + 1),
          }
        case "scare":
        case "water":
          return {
            ...current,
            guests: helpHiccups(current.guests, did, player.id, state, config),
          }
        case "silence":
          return { ...current, clocks: silence(current.clocks, did) }
        case "coax":
          return { ...current, ...coax(current, did, player, step + 1, config) }
        case "search":
          return search(world, current, did, step + 1)
        case "calm":
          return { ...current, guests: plead(current.guests, did, step + 1) }
        case "chat":
          return { ...current, maid: grumble(state, current.maid, config) }
        case "showRound": {
          const valuer = showRound(current.valuer, player.id, step + 1, config)
          return valuer ? { ...current, valuer } : current
        }
        case "stall":
          return stall(current, did, player.id, step, config)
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
        case "cook":
        case "scrape":
        case "plate":
        case "takeTray":
        case "returnTray":
        case "toWash":
        case "notWashed":
        case "serveBreakfast":
        case "notOrdered":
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
        case "takeEgg":
        case "leaveEggs":
          return tapEgg(current, did, player.id, config)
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
      ...{
        cans,
        cups,
        trays,
        linen,
        laundry,
        fixtures,
        maid,
        spent,
        paidUp,
        visit,
      },
      ...{ closedRooms, reopensOn, innOwns, extras, takenBefore },
      ...{ luggage, cart, bookings, kitchen, clocks, inspector, inspections },
      ...(handyman && { handyman }),
      ...(earned && { earned }),
      ...(cat && { cat }),
      ...{ ...(hen && { hen }), ...(eggMoney !== undefined && { eggMoney }) },
      ...(choir && { choir }),
      ...(state.valuer && { valuer: state.valuer }),
      players: stepped.map(({ player }) => player),
    },
  )
}
