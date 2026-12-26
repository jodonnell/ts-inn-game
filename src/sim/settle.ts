import { keepRoom } from "./bookings"
import { tapBar } from "./barWork"
import { cartLeftBy, tapCart } from "./cart"
import { silence } from "./alarmClocks"
import { seeToLamps } from "./bats"
import { payBill } from "./checkingOut"
import { shooCat } from "./cat"
import { coax } from "./choir"
import { ruleAgainst, ruleFor } from "./claims"
import { tellTime } from "./clocksBack"
import type { Config } from "./config"
import { callDog, letDogGo } from "./dog"
import { settleCheese } from "./cheese"
import { accuse } from "./confronting"
import { pressDoor } from "./doors"
import { tapEgg } from "./eggs"
import { keptRoomsOf } from "./freeRooms"
import { grumble } from "./grumbling"
import { soothe } from "./fedUp"
import { handle } from "./handling"
import { tellOfShower } from "./hotWater"
import { withoutKeysOf } from "./keys"
import { helpHiccups } from "./hiccups"
import { withoutLitterOf } from "./litter"
import { hasSuitcase } from "./luggage"
import { tapLock } from "./lockedIn"
import { passMessage } from "./messages"
import { plead } from "./mice"
import { payEvening } from "./money"
import { chillyFor } from "./cold"
import { takeCall } from "./phone"
import { meetChild } from "./mothersBox"
import { seeToBob } from "./bob"
import { calmWaiting } from "./otherLobby"
import { meetOwner } from "./shoe"
import { apologize } from "./shoeSorry"
import { buy, sellForBill } from "./shop"
import { askToHush } from "./singing"
import { hushTown } from "./townspeople"
import { tapTeeth } from "./teeth"
import { hushFight, throwBack } from "./snowTaps"
import { takeHold } from "./spareBed"
import type { GameState } from "./state"
import { catchRing } from "./stepRing"
import type { Stepped, Did } from "./stepPlayer"
import { tapParty } from "./surpriseParty"
import {
  answer,
  ignore,
  letWork,
  sendBack,
  startTalk,
  turnAway,
  type Outcome,
  type TalkTap,
} from "./talking"
import { flipSign } from "./vacancy"
import { search } from "./vanished"
import { showRound } from "./valuer"
import { stall } from "./stalling"
import { serve } from "./visit"
import { VISITOR } from "./ending"
import { readBoard } from "./stories/board"
import { readCard } from "./stories/card"
import { isInCast, startCastTalk } from "./stories/cast"
import { isStaff, startStaffTalk } from "./stories/staff"
import { handOver } from "./stories/things"
import { payOff } from "./wontLeave"
import { passRing, showToSeat } from "./wedding"
import { catchToddler } from "./toddler"
import type { World } from "./world"
import { promiseKey } from "./whoseKey"
import { acceptSorry, tapHook, tellOfRoom } from "./wrongHook"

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
  | "wrongHook"
  | "litter"
  | "bins"
  | "cans"
  | "dumpsters"
  | "bags"
  | "towels"
  | "cups"
  | "trays"
  | "keepsakes"
  | "linen"
  | "luggage"
  | "cart"
  | "numbers"
  | "wrongNumbers"
  | "buckets"
  | "leaks"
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
  | "tips"
  | "rewards"
  | "shoe"
  | "mother"
  | "otherLobby"
  | "strayBob"
  | "spent"
  | "party"
  | "power"
  | "paidUp"
  | "fixtures"
  | "visit"
  | "closedRooms"
  | "wings"
  | "reopensOn"
  | "innOwns"
  | "kitchen"
  | "extras"
  | ("cat" | "bookings" | "handyman" | "cleaners" | "chef")
  | "clocks"
  | "choir"
  | "valuer"
  | "valued"
  | "bat"
  | "dog"
  | "lockedIn"
  | "oldKeys"
  | "feud"
  | "wedding"
  | "ring"
  | "seance"
  | "snowFight"
  | "toddler"
  | "brokenBed"
  | "noVacancy"
  | "junk"
  | "junkSpent"
  | "stories"
  | "bar"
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
  const { laundry, visit, closedRooms, reopensOn, wings, innOwns } = state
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
  const { hen, eggMoney, inspector, inspections, bat, ring } = state
  const { handyman, cleaners, chef, kitchen } = state
  const { wrongHook, lockedIn, oldKeys, numbers, wrongNumbers } = state
  const { tips, party, power, dumpsters, feud, wedding } = state
  const { buckets, leaks, snowFight, toddler } = state
  const { brokenBed, rewards, shoe, keepsakes, noVacancy, junk } = state
  const all = stepped.flatMap(({ player, did }) =>
    did.map((each) => ({ player, did: each })),
  )
  return all.reduce<Shared>(
    (current, { player, did }) => {
      const served = doneToVisitor(did)
      if (served) return serve(current, served, player.id, step + 1)
      switch (did.kind) {
        case "talk":
          if (isInCast(current, did.guest))
            return startCastTalk(current, player.id, did.guest, step + 1)
          if (isStaff(did.guest))
            return startStaffTalk(current, player.id, did.guest, step + 1)
          return startTalk(
            current,
            player.id,
            did.guest,
            step + 1,
            config,
            kept,
          )
        case "answerPhone":
          return takeCall(
            ...([current, player.id, step + 1] as const),
            chillyFor(state, config) !== undefined,
          )
        case "answered": {
          // With both hands full they have the key hung on its hook.
          const taker = hasSuitcase(current, player.id) ? null : player.id
          const known = did.room
            ? tellOfRoom(current, did.guest, did.room)
            : current
          const choice = player.said?.choice
          return payBill(
            promiseKey(
              answer(known, did.guest, "given"),
              ...([did.guest, choice, step + 1] as const),
            ),
            ...([did.guest, taker, step + 1, config, kept] as const),
          )
        }
        case "keeps":
          return { ...current, bookings: keepRoom(current.bookings, config) }
        case "told":
          return answer(current, did.guest, "told")
        case "unanswered":
          return ignore(answer(current, did.guest, "none"), did.guest, config)
        case "ruleFor":
          return {
            ...current,
            guests: ruleFor(current.guests, did.guest, step + 1),
          }
        case "ruleAgainst":
          return {
            ...current,
            guests: ruleAgainst(current.guests, did.guest, step + 1),
          }
        case "tookMessage":
        case "comesCloser":
        case "takesOffence":
          return passMessage(current, did.guest, did.kind)
        case "turnAway":
          return turnAway(current, did.guest)
        case "letWork":
          return letWork(current, did.guest)
        case "sendBack":
          return sendBack(current, did.guest)
        case "payOff":
          return { ...current, guests: payOff(current.guests, did.guest) }
        case "mayShower":
        case "mustWait":
          return {
            ...current,
            guests: tellOfShower(
              ...([current.guests, did.guest] as const),
              ...([did.kind === "mayShower", step + 1] as const),
            ),
          }
        case "leavesFood":
        case "mayEat":
        case "goesWithout":
        case "paysForFood":
        case "isLetOff":
          return settleCheese(
            ...([current, did.kind, did.guest, step + 1, config] as const),
          )
        case "accuse":
          return accuse(current, did.guest)
        case "hush":
          return {
            ...current,
            guests: askToHush(current.guests, did, step + 1),
            bar: hushTown(current.bar, did, step + 1),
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
        case "apologize":
          return {
            ...current,
            guests: acceptSorry(current.guests, did, step + 1),
          }
        case "hideFriend":
        case "pullFuses":
        case "keepTalking":
          return tapParty(world, current, did, step + 1)
        case "tellTime":
          return {
            ...current,
            guests: tellTime(state, current.guests, did, config),
          }
        case "hushFight":
          return { ...current, ...hushFight(current, did) }
        case "throwSnow":
          return {
            ...current,
            ...throwBack(current, did, player, step + 1, config),
          }
        case "soothe":
          return {
            ...current,
            guests: soothe(current.guests, did, step + 1, config),
          }
        case "calm":
          return { ...current, guests: plead(current.guests, did, step + 1) }
        case "callDog":
          return callDog(state, current, player.id, config)
        case "letDogGo":
          return letDogGo(current, player.id)
        case "catchRing":
          return catchRing(world, current, step + 1, config)
        case "takeTeeth":
        case "showTeeth":
          return tapTeeth(current, did, player.id)
        case "takeBob":
        case "knockForBob":
          return seeToBob(current, did, player.id, step + 1, config)
        case "catch":
          return {
            ...current,
            toddler: catchToddler(current.toddler, player.id),
          }
        case "chat":
          return { ...current, maid: grumble(state, current.maid, config) }
        case "showRound": {
          const valuer = showRound(current.valuer, player.id, step + 1, config)
          return valuer ? { ...current, valuer } : current
        }
        case "stall":
          return stall(current, did, player.id, step, config)
        case "lamp":
          return { ...current, bat: seeToLamps(current.bat, did) }
        case "flipSign":
          return flipSign(current, did)
        case "apologizeForShoe":
          return apologize(current, did, player.id, step + 1)
        case "giveShoe":
        case "askToWait":
          return meetOwner(current, did, player.id, step + 1, config)
        case "giveBox":
        case "holdOnForBox":
          return meetChild(current, did, player.id, step + 1, config)
        case "calmWaiting":
          return calmWaiting(current, player.id, step + 1, config)
        case "pickUp":
        case "putDown":
        case "putBack":
        case "hangBack":
        case "tidyAway":
        case "throwAway":
        case "takeOut":
        case "dump":
        case "hangNumber":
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
        case "takeShoe":
        case "setOnDesk":
        case "takeTowel":
        case "returnTowel":
        case "giveTowel":
        case "leaveTowel":
        case "takeUsedTowels":
        case "hangTowels":
        case "setBucket":
        case "emptyBucket":
        case "giveKeepsake":
        case "pourCoffee":
        case "returnCup":
        case "giveCoffee":
        case "leaveCoffee":
        case "cook":
        case "turn":
        case "plate":
        case "takeTray":
        case "returnTray":
        case "toWash":
        case "outOfFood":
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
        case "keepWarm":
        case "lampFull":
        case "isInAlready":
        case "keyInHand":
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
        case "readCard":
          return readCard(current, player, step + 1)
        case "readBoard":
          return readBoard(state, current, player, step + 1, config)
        case "giveThing":
        case "keepThing":
        case "leaveForLyle":
        case "binThing":
        case "findThing":
          return handOver(current, did, player.id, step + 1, config)
        case "showToSeat":
          return showToSeat(current, did, step + 1)
        case "takeRing":
        case "giveRing":
          return passRing(current, did, player.id, step + 1, config)
        case "holdBed":
        case "letGoOfBed":
          return {
            ...current,
            brokenBed: takeHold(current.brokenBed, did, player.id),
          }
        case "door":
          return { ...current, doors: pressDoor(world, current, did, config) }
        case "shoo":
          return shooCat(current, did, state, config)
        case "serveDrink":
        case "lastOne":
        case "sendHome":
        case "clearGlass":
        case "toBarSink":
          return tapBar(current, did, player.id, state, config)
        case "tryKey":
        case "askAtDoor":
        case "keyIsStuck":
          return tapLock(current, did, player.id, step + 1, config)
        case "payMortgage":
          return payEvening(current, did.day, config)
        case "sellForBill":
          return sellForBill(world, current, did.day, config)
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
          return tapHook(current, did, player)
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
      ...{ closedRooms, reopensOn, innOwns, extras, takenBefore, junk },
      ...(wings && { wings }),
      ...(state.bar && { bar: state.bar }),
      ...(state.junkSpent && { junkSpent: state.junkSpent }),
      ...{
        luggage,
        cart,
        bookings,
        kitchen,
        clocks,
        inspector,
        inspections,
        bat,
        wrongHook,
        lockedIn,
        oldKeys,
      },
      ...(handyman && { handyman }),
      ...(cleaners && { cleaners }),
      ...(chef && { chef }),
      ...{
        numbers,
        wrongNumbers,
        dumpsters,
        feud,
        wedding,
        ring,
        brokenBed,
        shoe,
        keepsakes,
      },
      ...(rewards && { rewards }),
      ...(state.stories && { stories: state.stories }),
      ...(state.mother && { mother: state.mother }),
      ...(state.otherLobby && { otherLobby: state.otherLobby }),
      ...(state.strayBob && { strayBob: state.strayBob }),
      ...(earned && { earned }),
      ...{ tips, party, power },
      ...(cat && { cat }),
      ...{ ...(hen && { hen }), ...(eggMoney !== undefined && { eggMoney }) },
      ...(choir && { choir }),
      ...(state.valuer && { valuer: state.valuer }),
      // The bill goes by it.
      ...(state.valued && { valued: state.valued }),
      ...(state.dog && { dog: state.dog }),
      ...{ buckets, leaks },
      ...(state.seance && { seance: state.seance }),
      ...(snowFight && { snowFight }),
      ...(toddler && { toddler }),
      ...(noVacancy && { noVacancy }),
      players: stepped.map(({ player }) => player),
    },
  )
}
