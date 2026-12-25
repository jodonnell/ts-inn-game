import { isUpset, offOf } from "./beds"
import { dayOf, MINUTES_PER_DAY, stepsIn, timeAfter, timeOf } from "./clock"
import type { Config } from "./config"
import { headOut } from "./days"
import type { LineId } from "./dialogue"
import { restingAt } from "./meters"
import { isFree, isWorkTime, type Around } from "./routine"
import { shared, withChanged } from "./shared"
import { withoutSaid } from "./speech"
import { isTalkedTo } from "./standing"
import type { GameState, Guest } from "./state"
import { isAboutShower } from "./stays"
import type { Place, World } from "./world"

/*
 * An evening on which the hot water runs short: see laterEvents.ts for when. Whoever is up in
 * their room, or sits in the lobby, comes out to their door to ask whether they may shower, one of each room. So
 * players go from door to door and tell them who may, and who is to wait. Who hears nothing
 * for long goes anyway. As long as few enough do at once, all is well. With one too many it
 * turns ice cold, and all of them come out in their towels to complain. It ends by itself.
 */

/** What those say whom it has turned cold on, by turns. */
export const ICE_COLD = [
  ...(["isIceCold", "soapInMyEars", "whoUsedItAll"] as const),
] as const satisfies readonly LineId[]
/** What is said by them otherwise, with nobody talking to them. */
export const ABOUT_SHOWER = [
  ...(["isItMyTurn", "waitsNoLonger", "humsInShower"] as const),
  ...ICE_COLD,
] as const satisfies readonly LineId[]

/** From when until when it is short on this day, in minutes since the first midnight, if it is. */
const shortageOf = (
  { due }: GameState["troubles"],
  { hotWater }: Config,
): Readonly<{ from: number; until: number }> | undefined => {
  const from = due.find(({ id }) => id === "hot-water")?.at
  return from === undefined ? undefined : { from, until: from + hotWater.lasts }
}

/** Whether there is too little hot water now. */
export const isWaterShort = (
  state: Pick<GameState, "troubles" | "step" | "playFrom">,
  config: Config,
): boolean => {
  const water = shortageOf(state.troubles, config)
  const now = timeOf(state, config)
  return water !== undefined && now >= water.from && now < water.until
}

/** Where the guest of a room stands to ask: in the hallway, beside their door. */
export const asksAt = (
  { guestRooms }: World,
  room: string,
  { unitsPerTile }: Config,
): Place => {
  const { x, y } = guestRooms[room].hallwayEntrance
  return { x: x + unitsPerTile, y }
}

/** Where they get into the shower from: beside the bath of their room, if it has one. */
export const showerSpotOf = (
  { guestRooms, rooms }: World,
  room: string,
  config: Config,
): Place | null => {
  const { bathroom } = guestRooms[room]
  const bath =
    bathroom === undefined
      ? undefined
      : rooms[bathroom].furniture.find(({ kind }) => kind === "bath")
  return bath
    ? {
        x: bath.x + bath.width + offOf(config),
        y: Math.round(bath.y + (3 * bath.height) / 4),
      }
    : null
}

/** Somebody who goes back up to their room, and on with their evening there. */
const goesBack = (guest: Guest): Guest => {
  const { says: _, ...quiet } = guest
  void _
  return { ...quiet, plan: "goUp", doing: "toBed" }
}

/** Somebody who has a time from which they wait, shower or complain. */
const showering = ({ shower }: Guest): NonNullable<Guest["shower"]> => shower!

/** How long before they go out somebody still asks: for a shower after a while of waiting. */
const beforeOuting = ({ hotWater }: Config) =>
  hotWater.patience + hotWater.showers

/** Whether somebody up in their room is to come out now, to ask. */
const isToAsk = (
  world: World,
  around: Around,
  guest: Guest,
  now: number,
  today: number,
  config: Config,
): boolean =>
  guest.plan === "stay" &&
  guest.doing !== undefined &&
  guest.room !== null &&
  guest.shower?.on !== today &&
  guest.seat === undefined &&
  // They are to go out before they could be done with it, or down to work.
  now + beforeOuting(config) <= (guest.outing?.at ?? Infinity) &&
  !isWorkTime(guest, now) &&
  !isUpset(guest.doing) &&
  restingAt(guest, now, config) !== "sleeping" &&
  showerSpotOf(world, guest.room, config) !== null &&
  !around.guests.some(
    (other) =>
      other.id !== guest.id &&
      other.room === guest.room &&
      other.shower?.on === today,
  ) &&
  isFree(around, guest, now, config)

/** The guests as they begin a step, some of whom come out to ask, go to shower, or are done. */
export const stepShowers = (
  world: World,
  state: Around & Pick<GameState, "troubles">,
  config: Config,
): Pick<GameState, "guests"> => {
  const { hotWater } = config
  const { step: before, players, troubles } = state
  const { day } = troubles
  const water = shortageOf(troubles, config)
  if (!water && !state.guests.some(isAboutShower))
    return { guests: state.guests }
  const now = timeAfter(state, config)
  const step = before + 1
  const isShort = water !== undefined && now >= water.from && now < water.until
  const isLastCall = !water || now >= water.until - hotWater.lastCall

  const stepOne = (around: Around, each: Guest): Guest => {
    const guest = withoutSaid(each, ABOUT_SHOWER, step, config)
    if (guest.plan === "stay" && guest.shower?.inTowel) {
      const { inTowel: _, ...shower } = guest.shower
      void _
      return { ...guest, shower }
    }
    // Who only sits in the lobby comes up for it, but for who has a coffee.
    const isIdle =
      guest.plan === "sit" &&
      guest.cup === undefined &&
      guest.shower?.on !== day &&
      !isWorkTime(guest, now)
    if (isShort && !isLastCall && isIdle)
      return { ...guest, busyUntil: Math.floor(now) }
    if (isToAskNow(around, guest)) {
      const going = headOut(guest, "toAsk")
      return going.plan === "toAsk"
        ? { ...going, shower: { on: day, since: step } }
        : going
    }
    if (!isAboutShower(guest) || isTalkedTo(players, guest.id)) return guest
    const { since } = showering(guest)
    const isDone = (minutes: number) => step >= since + stepsIn(minutes, config)
    switch (guest.plan) {
      case "asks": {
        // There is enough for everybody again.
        if (!isShort) return goesBack(guest)
        if (isDone(hotWater.patience))
          return {
            ...{ ...guest, plan: "toShower" },
            says: { line: "waitsNoLonger", since: step },
          }
        const isAgain =
          (step - since) % stepsIn(hotWater.asksEvery, config) === 0
        return isAgain && !guest.says
          ? { ...guest, says: { line: "isItMyTurn", since: step } }
          : guest
      }
      case "showers":
        if (isDone(hotWater.showers)) return goesBack(guest)
        return guest.says
          ? guest
          : { ...guest, says: { line: "humsInShower", since: step } }
      case "gripes":
        return isDone(hotWater.gripes) ? goesBack(guest) : guest
      default:
        return guest
    }
  }
  const isToAskNow = (around: Around, guest: Guest) =>
    isShort && !isLastCall && isToAsk(world, around, guest, now, day, config)

  // One at a time, so that two of a room don't both come
  const { guests } = state.guests.reduce<Around>(
    (around, guest) => ({
      ...around,
      guests: withChanged(around.guests, guest.id, (each) =>
        stepOne(around, each),
      ),
    }),
    state,
  )
  const inShower = guests.filter(({ plan }) => plan === "showers")
  if (!isShort || inShower.length <= hotWater.atOnce)
    return { guests: shared(state.guests, guests) }
  return {
    guests: guests.map((guest) => {
      const which = inShower.indexOf(guest)
      if (which < 0) return guest
      const line = ICE_COLD[which % ICE_COLD.length]
      return {
        ...{ ...guest, plan: "toGripe", coldShower: true },
        shower: { ...showering(guest), inTowel: true },
        says: { line, since: step },
      }
    }),
  }
}

/** The state as it begins to run short, of which each player says so. */
export const startHotWater = (_: World, state: GameState): GameState => ({
  ...state,
  players: state.players.map((player) =>
    player.away || player.inBed !== undefined || player.talk
      ? player
      : { ...player, said: { choice: "hotWaterForTwo", since: state.step } },
  ),
})

/** Everybody in the inn, who stays for two nights more at least: to try it out with enough of them. */
export const stayForShowers = (
  _: World,
  state: GameState,
  config: Config,
): GameState => {
  const leaves = dayOf(timeOf(state, config), config) + 2
  return {
    ...state,
    guests: state.guests.map((guest) => {
      const later = Math.max(0, leaves - guest.checksOut)
      return {
        ...{ ...guest, checksOut: guest.checksOut + later },
        ...(guest.alarm !== undefined && {
          alarm: guest.alarm + later * MINUTES_PER_DAY,
        }),
      }
    }),
  }
}

/** The guests once one who asks has been told that they may, or are to wait a while longer. */
export const tellOfShower = (
  guests: GameState["guests"],
  id: string,
  isAllowed: boolean,
  since: number,
): GameState["guests"] =>
  shared(
    guests,
    withChanged(guests, id, (guest) => {
      if (guest.plan !== "asks" || !guest.shower) return guest
      return isAllowed
        ? { ...guest, plan: "toShower" }
        : { ...guest, shower: { ...guest.shower, since } }
    }),
  )
