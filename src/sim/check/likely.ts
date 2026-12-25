import { beforeUpset, isInSeat, isRising as getsUp } from "../beds"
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
 * Who has asked for something has called, and stays on in their room.
 * Who has ordered breakfast waits for it in their room, or has the manager's bed until then.
 * Who does something in their room stays there, and so does who was here from the start, for
 * whom nothing was wrong with it.
 * Nobody gets a room before somebody has talked to them.
 * Only who is here to party has a hangover, or wanted quiet for it as they were bothered.
 * Only who comes back from there is drunk.
 * Only who came in during play had cookies at the desk.
 * Only who found their room made up found bathrobes in it.
 * Only who has asked for a shower has one, from the room they have, or was cold in it.
 * Nobody goes down to sit in the lobby with a hangover, or while they wait for a
 * towel.
 */
export const isLikely = (guest: Guest) => {
  const { plan, room, wrong, waited, answer, wasHere, doing } = guest
  if ((answer || guest.kept) && !isAtFrontDesk(guest)) return false
  if (answer === "letDown" && plan !== "wait") return false
  if (guest.seesLitter !== undefined && guest.sawLitter) return false
  if (guest.nearWebs !== undefined && guest.sawCobwebs) return false
  if (guest.nearBoards !== undefined && guest.sawBrokenFloor) return false
  if (guest.wants && !isStayingOn(guest)) return false
  if (guest.breakfast && !["stay", "takesBed"].includes(plan)) return false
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
  if (!isDoorLikely(guest)) return false
  if ((guest.hungover || guest.wantedQuiet) && !isHereToParty(guest))
    return false
  const { disturbed, woken } = guest
  const { heardSinging, heardWasher, heardKaraoke, washerBanged } = guest
  const hasHeard = [
    ...[heardSinging, heardWasher, heardKaraoke, washerBanged],
  ].includes(true)
  if (guest.wantedQuiet && !disturbed && !woken && !hasHeard) return false
  if (guest.tipsy && !(guest.hungover && plan === "comeBack")) return false
  if ((hasHeard || guest.fineBed) && room === null) return false
  if (guest.coopedUp && room === null) return false
  if (isInProtest(guest) && guest.busyUntil === undefined) return false
  const hasAsked = guest.wants !== undefined || guest.lateWish === true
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
      waited === null &&
      doing === undefined
    )
  if (plan === "wait" || (plan === "leave" && room === null))
    return room === null && wrong === null && doing === undefined
  const isGoing = plan === "bringKey" || plan === "checkOut" || plan === "leave"
  if (guest.seat !== undefined || isDownstairs(guest)) {
    if (!isSeatLikely(guest)) return false
  } else if (doing !== undefined && plan !== "stay" && plan !== "takesBed")
    return false
  if (isInSeat(guest) && !isDownstairs(guest)) return false
  // Nobody sleeps on their way, but for who goes back to bed after the smoke, nor once they are up to check out.
  const isForNight = plan === "stay" || plan === "takesBed"
  if (guest.abed && !isForNight && !isOutForSmoke(guest)) return false
  if (guest.abed && guest.checkOutAt !== undefined) return false
  if (isOutForSmoke(guest) && !guest.smokedOut) return false
  if (wasHere && !isStayingOn(guest) && !isGoing) return false
  if (wasHere && wrong !== null) return false
  const isBack = plan === "return" || plan === "complain"
  return room !== null && waited !== null && !(isBack && wrong === null)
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
  if (craving === undefined || (room === null && !guest.shelters)) return false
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
  if ((guest.room === null && !guest.shelters) || guest.wants) return false
  // With a hangover they come down only for a coffee.
  if (guest.hungover && !guest.craving) return false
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
    case "goSteal":
      return (
        seat === undefined &&
        doing === undefined &&
        guest.thief?.goes !== undefined
      )
    case "potter":
      return seat === undefined && doing === undefined
    case "sit":
      return seat !== undefined && doing === "sitting"
    case "goUp":
      return seat === undefined
        ? doing === "toBed"
        : getsUp(doing) && doing.from === "seat" && doing.then === "toBed"
    default:
      return false
  }
}
