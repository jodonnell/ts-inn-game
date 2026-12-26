import { canHaveOrder, isUpToEat } from "../breakfast"
import { isGoingToRoom } from "../astray"
import { beforeUpset, isInSeat, isRising as getsUp } from "../beds"
import { isHoldingOut } from "../holdingOut"
import { isInProtest } from "../fedUp"
import { isInScene } from "../mice"
import { isHereToParty } from "../purposes"
import { isAtFrontDesk } from "../standing"
import type { Guest } from "../state"
import {
  isAboutShower,
  isDownstairs,
  isFetchingCoffee,
  isOnOuting,
  isOutForSmoke,
  isStayingOn,
} from "../stays"

/*
 * Whether what a guest does and what has come of their stay go together.
 */

/** Whether a guest may be in the hallway for a mouse. */
export const isOutForMouse = (doing: Guest["doing"]) =>
  isInScene(doing) && doing !== "toDoor" && doing !== "calmsDown"

/**
 * Only who has settled in waits for luggage, and none of it is there soon then.
 * Whoever waits has no room yet, nor does who leaves without ever having had one.
 * Only who gave up on theirs comes back.
 * Only who is at the desk has an answer there, or none, and only who waits for a first
 * room can have been let down.
 * Only who has a room and is to check out won't leave it.
 * A plumber gets no room.
 * Only who has no room yet, and may still get one, says that they booked it.
 * Who has asked for something has called, and stays on in their room.
 * Who has ordered breakfast waits for it in their room, or has the manager's bed until then.
 * Who does something in their room stays there, and so does who was here from the start, for
 * whom nothing was wrong with it.
 * Nobody gets a room before somebody has talked to them.
 * Only who is here to party, or went to one with another, or was in the bar, has a hangover, or wanted quiet
 * for it as they were bothered.
 * Only who comes back from there is drunk, or from the bar.
 * Only who came in during play had cookies at the desk.
 * Only who found their room made up found bathrobes in it.
 * Only who is on the way to their room can take another for it.
 * Only who has asked for a shower has one, from the room they have, or was cold in it.
 * Nobody goes down to sit in the lobby with a hangover, or while they wait for a
 * towel.
 */
export const isLikely = (guest: Guest) => {
  const { plan, room, wrong, waited, answer, wasHere, doing } = guest
  const isAnswered = answer || guest.kept || guest.promisedKey !== undefined
  if (isAnswered && !isAtFrontDesk(guest)) return false
  if (answer === "letDown" && plan !== "wait") return false
  if (guest.claims && plan !== "comeIn" && plan !== "wait") return false
  if (guest.claims?.sitsIn && (plan !== "wait" || !guest.satIn)) return false
  if (guest.seesLitter !== undefined && guest.sawLitter) return false
  if (guest.nearWebs !== undefined && guest.sawCobwebs) return false
  if (guest.nearBoards !== undefined && guest.sawBrokenFloor) return false
  if (guest.wants && !isStayingOn(guest)) return false
  if (guest.breakfast && !canHaveOrder(guest)) return false
  if ((plan === "goAsk" || plan === "ask") && (!guest.asks || guest.wants))
    return false
  if (guest.wontLeave && (room === null || guest.checkOutAt === undefined))
    return false
  if (isHoldingOut(guest) && plan !== "stay") return false
  if (guest.plumber && room !== null) return false
  if (guest.bitten && !guest.gooseBit) return false
  const { awaitsLuggage, luggageCame } = guest
  if (awaitsLuggage !== undefined) {
    if (!isStayingOn(guest)) return false
    if (luggageCame !== undefined && luggageCame !== "late") return false
  }
  if (luggageCame && room === null) return false
  const { asksDown, luggageDown } = guest
  // Only on their last day, once they know when they go
  if (asksDown !== undefined) {
    if (guest.checkOutAt === undefined || room === null) return false
    if (awaitsLuggage !== undefined) return false
  }
  if (luggageDown && asksDown === undefined) return false
  if ((isAboutShower(guest) || guest.coldShower) && !guest.shower) return false
  if (guest.shower && room === null) return false
  if (guest.shower?.inTowel && !guest.coldShower) return false
  if (guest.smokedOut && room === null) return false
  if (guest.promised && !guest.wants) return false
  if (guest.promised === "coffee" && !guest.craving) return false
  if (guest.onCall && plan !== "onPhone") return false
  if (guest.tells && guest.named !== "edgar") return false
  if (!isDoorLikely(guest) || !isSentLikely(guest)) return false
  if (guest.astray && (!isGoingToRoom(guest) || guest.astray.room === room))
    return false
  const hasBeenOut =
    isHereToParty(guest) || guest.duet !== undefined || guest.drank
  if ((guest.hungover || guest.wantedQuiet) && !hasBeenOut) return false
  const { disturbed, woken } = guest
  const { heardSinging, heardWasher, heardKaraoke, heardAlarm } = guest
  const { heardHiccups, heardChoir, heardQuarrel, washerBanged } = guest
  const hasHeard = [
    ...[heardSinging, heardWasher, heardKaraoke, heardAlarm, heardHiccups],
    ...[heardChoir, heardQuarrel, washerBanged],
  ].includes(true)
  // Him they can hear without a room too.
  const isBothered = disturbed || woken || hasHeard || guest.heardDog
  if (guest.wantedQuiet && !isBothered) return false
  if (heardQuarrel && room === null) return false
  if (!isNightLikely(guest)) return false
  const isFromBar = guest.bar?.had !== undefined
  const isFromParty = guest.hungover && plan === "comeBack"
  if (guest.tipsy && !isFromParty && !isFromBar) return false
  if ((hasHeard || guest.fineBed) && room === null) return false
  if (guest.coopedUp && room === null) return false
  if (isInProtest(guest) && guest.busyUntil === undefined) return false
  const hasAsked =
    guest.wants !== undefined ||
    guest.lateWish === true ||
    guest.leftOut === true
  if (!isWorkLikely(guest) || !isCoffeeLikely(guest)) return false
  if ((guest.madeUp || guest.notMadeUp) && room === null) return false
  if (guest.ring && room === null) return false
  if (hasAsked && (room === null || guest.calledAt === undefined)) return false
  if (wasHere && guest.cameLater) return false
  if (guest.cookies && !guest.cameLater) return false
  if (guest.bathrobes && !guest.madeUp) return false
  if (guest.shelters) return isShelterLikely(guest)
  if (plan === "comeIn")
    return (
      guest.cameLater === true &&
      room === null &&
      wrong === null &&
      doing === undefined
    )
  if (guest.early && !guest.cameLater) return false
  if (room === null && isDownstairs(guest)) return isWaitingInLobby(guest)
  if (guest.early && plan !== "wait") return false
  if (plan === "plumb" && !guest.plumber) return false
  if (["wait", "plumb"].includes(plan) || (plan === "leave" && room === null))
    return room === null && wrong === null && doing === undefined
  const isGoing = plan === "bringKey" || plan === "checkOut" || plan === "leave"
  if (guest.seat !== undefined || isDownstairs(guest)) {
    if (!isSeatLikely(guest)) return false
  } else if (doing !== undefined && plan !== "stay" && plan !== "takesBed")
    return false
  if (isInSeat(guest) && !isDownstairs(guest)) return false
  // Nobody sleeps on their way, but for who goes back to bed after the smoke, nor once they are up to check out.
  const isForNight = plan === "stay" || plan === "takesBed"
  if (guest.abed && !isForNight && !isUpToEat(guest) && !isOutForSmoke(guest))
    return false
  if (guest.abed && guest.checkOutAt !== undefined) return false
  if (isOutForSmoke(guest) && !guest.smokedOut) return false
  if (wasHere && !isStayingOn(guest) && !isGoing) return false
  if (wasHere && wrong !== null) return false
  const isBack = plan === "return" || plan === "complain"
  return (
    room !== null &&
    waited !== null &&
    !(isBack && wrong === null && !guest.sentTo)
  )
}

/** Whether who came in for shelter never has a room, and does nothing but that. */
const isShelterLikely = (guest: Guest) => {
  const { room, wrong, waited, wants, plan, seat, doing } = guest
  if (!guest.cameLater || room !== null || wrong !== null) return false
  if (waited !== null || wants || guest.shift) return false
  if (plan === "leave") return seat === undefined && doing === undefined
  return isDownstairs(guest) && plan !== "goUp" && isSeatLikely(guest)
}

/**
 * Whether somebody without a room is in the lobby as who came in far too early: with a
 * seat to wait in. Once they have had enough they get up from it.
 */
const isWaitingInLobby = (guest: Guest) => {
  const { plan, doing, seat, wrong, early, cameLater } = guest
  if (!cameLater || wrong !== null || seat === undefined) return false
  if (plan === "goUp" || (plan !== "sit" && !early)) return false
  if (plan !== "sit") return doing === undefined
  // They get up to fetch a coffee too.
  if (early && doing === "sitting") return true
  return getsUp(doing) && doing.from === "seat"
}

/**
 * Whether only who has got a key is sent to a room, which isn't the one that it is for,
 * and minds a stranger in theirs.
 */
const isSentLikely = (guest: Guest) => {
  const { plan, room, sentTo, strangerCameIn } = guest
  if (strangerCameIn && room === null) return false
  if (sentTo === undefined) return true
  const isGoing = plan === "walk" || plan === "inspect" || plan === "return"
  // Who got the key in their seat gets up from it first: see earlyGuest.ts.
  const getsUpToGo = plan === "sit" && getsUp(guest.doing)
  return (isGoing || getsUpToGo) && room !== null && sentTo !== room
}

/** Whether only who has a name has slept near or far from somebody, and not both. */
const isNightLikely = ({ named, room, quarreled, keptApart }: Guest) =>
  (!quarreled && !keptApart) ||
  (named !== undefined && room !== null && !(quarreled && keptApart))

/**
 * Whether only the door of somebody who has a room is left open, and has cost them
 * once they have noticed.
 */
const isDoorLikely = (guest: Guest) => {
  const { doorLeft, doorLeftOpen, tellsOfDoor, room } = guest
  if (doorLeft !== undefined && !isStayingOn(guest)) return false
  if ((doorLeft === "noticed" || tellsOfDoor) && !doorLeftOpen) return false
  return !doorLeftOpen || room !== null
}

/**
 * Whether somebody works from the lobby as they can: only who is here for work does,
 * and not on their way out of the inn. They have still to leave their room to be made
 * up until they first go down, and all others only once they are out of it.
 */
const isWorkLikely = (guest: Guest) => {
  const { purpose, worksHere, shift, outing, leavesMess, plan } = guest
  if (worksHere && purpose !== "work") return false
  if (shift === undefined) return !leavesMess || isOnOuting(guest)
  return (
    worksHere === true &&
    outing === undefined &&
    shift.from < shift.until &&
    (plan === "stay" || isDownstairs(guest) || isOutForSmoke(guest))
  )
}

/**
 * Whether only somebody who drinks coffee gets one, or has found none, and has a room
 * to come from. Whoever has a cup got it from the machine, and is done with it as they
 * get up from their seat.
 */
const isCoffeeLikely = (guest: Guest) => {
  const { craving, cup, noCoffee, plan, room } = guest
  const fetches = isFetchingCoffee(guest)
  if (guest.wants?.what === "coffee" && craving === undefined) return false
  if (cup === undefined && !noCoffee && !fetches) return true
  if (craving === undefined) return false
  // Who came in far too early has one before they have a room.
  if (room === null && !guest.cameLater && !guest.shelters) return false
  return (
    cup === undefined ||
    plan === "atMachine" ||
    plan === "goSit" ||
    plan === "sit" ||
    plan === "stand"
  )
}

/**
 * Whether somebody with a seat, or who comes back from it, does what they can then.
 * They have it from when they get up in their room until they are up from it.
 */
const isSeatLikely = ({ plan, doing, seat, ...guest }: Guest) => {
  // Who has been down to ask for something wants it on their way up.
  if (
    (guest.room === null && !guest.shelters) ||
    (guest.wants && plan !== "goUp")
  )
    return false
  // With a hangover they come down only for a coffee, or go to see to something and back
  // again: see priscilla.ts.
  const isOnErrand =
    plan === "potter" || (plan === "goUp" && seat === undefined)
  if (guest.hungover && !guest.craving && !isOnErrand) return false
  switch (plan) {
    case "stay": {
      const does = beforeUpset(doing)
      return (getsUp(does) ? does.then : does) === "toBed"
    }
    case "getCoffee":
    case "atMachine":
    case "goSit":
    case "stand":
    case "toProtest":
    case "protest":
      return seat !== undefined && doing === undefined
    case "toPhone":
    case "onPhone":
      return (
        guest.named === "edgar" && seat === undefined && doing === undefined
      )
    case "goSteal":
      return (
        seat === undefined &&
        doing === undefined &&
        guest.thief?.goes !== undefined
      )
    case "potter":
      return seat === undefined && doing === undefined
    case "sit":
      // Or they get up with the key they have just been given: see earlyGuest.ts.
      return (
        seat !== undefined &&
        (doing === "sitting" || (getsUp(doing) && doing.from === "seat"))
      )
    case "goUp":
      return seat === undefined
        ? doing === "toBed"
        : getsUp(doing) && doing.from === "seat" && doing.then === "toBed"
    default:
      return false
  }
}
