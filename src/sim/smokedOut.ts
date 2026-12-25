import { isInBed, isRising } from "./beds"
import type { Config } from "./config"
import { headOut } from "./days"
import type { LineId } from "./dialogue"
import { isKeptByMouse } from "./mice"
import { nearestSays } from "./mouseOut"
import { shared } from "./shared"
import { smokingStove } from "./smoke"
import { withoutSaid } from "./speech"
import { isInTalk } from "./standing"
import type { GameState, Guest } from "./state"
import { isOutForSmoke } from "./stays"
import { middleOf, placeOf, type Place, type World } from "./world"
import { frontDoorOf } from "./visitor"

/*
 * Guests whom the smoke in the lobby drives out: see smoke.ts. Once it is thick enough all
 * who stay get up, also from their bed, and walk out to the street, where they stand about
 * in their pajamas until most of it has gone. Who is at the desk for something doesn't
 * give up their place for it, nor do those on their way in or out.
 */

/** What they shout as they go, in turns, */
export const LEAVING = [
  ...(["smokeEverybodyOut", "isThatBreakfast", "isItMe"] as const),
] as const satisfies readonly LineId[]
/** and out there. */
export const IN_STREET = [
  ...(["isTheStreetExtra", "paidForABed", "nobodyLookAtMe"] as const),
] as const satisfies readonly LineId[]
const LINES: readonly LineId[] = [...LEAVING, ...IN_STREET]

/** How far apart they stand there, in tiles: along the street, and every other one across it. */
const APART = { along: 0.65, across: 0.8, fromDoor: 1.4, inRow: 7 }

/** Where one of them stands in the street, by their number: beside the front door. */
export const spotInStreet = (
  world: World,
  index: number,
  { unitsPerTile }: Config,
): Place | null => {
  const door = frontDoorOf(world)
  const { wayOut } = world
  if (!door || !wayOut) return null
  const { x, y } = placeOf(world.rooms, door.to)
  const { along, across, fromDoor, inRow } = APART
  const nth = index % inRow
  const far = Math.round((fromDoor + along * nth) * unitsPerTile)
  return {
    x: wayOut.x < x ? x - far : x + far,
    y: y - (nth % 2) * Math.round(across * unitsPerTile),
  }
}

/** Somebody who gets up to go out, or sets off if they are up. */
const goesOut = (guest: Guest): Guest => {
  switch (guest.plan) {
    case "stay": {
      const goes = headOut(guest, "getOut")
      if (goes === guest) return guest
      if (isInBed(guest)) return { ...goes, smokedOut: "inPajamas" }
      return { ...goes, smokedOut: guest.smokedOut ?? "dressed" }
    }
    case "sit":
      // Their time there is over: see sitting.ts.
      return guest.busyUntil === 0
        ? guest
        : { ...guest, busyUntil: 0, smokedOut: "dressed" }
    case "goUp":
    case "goSit":
    case "getCoffee":
    case "atMachine": {
      if (isRising(guest.doing) || guest.through) return guest
      const { seat: _, busyUntil: __, cup: ___, doing: ____, ...up } = guest
      void [_, __, ___, ____]
      return { ...up, plan: "getOut", smokedOut: "dressed" }
    }
    default:
      return guest
  }
}

/** Whether somebody went out as they were in bed, and isn't back there yet. */
export const isOutInPajamas = ({
  plan,
  doing,
  smokedOut,
}: Partial<Pick<Guest, "plan" | "doing" | "smokedOut">>): boolean =>
  smokedOut === "inPajamas" &&
  plan !== undefined &&
  (isOutForSmoke({ plan }) || (plan === "stay" && doing === "toBed"))

type Around = Pick<
  GameState,
  "step" | "smoke" | "players" | "guests" | "phone" | "mice"
>

/** The guests as they begin a step, some of whom go out for the smoke, or back in. */
export const stepSmokedOut = (
  _: World,
  { step, smoke, players, guests, phone, mice }: Around,
  config: Config,
): Pick<GameState, "guests"> => {
  const { drivesOut, letsIn, shoutEvery } = config.smoke
  const thick = smoke?.thick ?? 0
  if (thick < drivesOut && !guests.some(({ smokedOut }) => smokedOut))
    return { guests }
  const since = step + 1
  const isTime = since % shoutEvery === 0
  const turn = Math.floor(since / shoutEvery)
  const outside = guests.filter(({ plan }) => plan === "outside")
  const next = guests.map((each, index): Guest => {
    const guest = withoutSaid(each, LINES, step, config)
    const { id, plan } = guest
    if (plan === "outside" && thick <= letsIn) return { ...guest, plan: "goIn" }
    const isOnPhone = phone.rings?.by === id || isInTalk(players, id)
    if (isOnPhone) return guest
    if (isTime && !guest.says && outside[turn % outside.length]?.id === id) {
      const line = IN_STREET[turn % IN_STREET.length]
      return { ...guest, says: { line, since } }
    }
    if (thick < drivesOut || isKeptByMouse(mice, guest)) return guest
    const goes = goesOut(guest)
    return goes.plan === "getOut" && plan !== "getOut"
      ? { ...goes, says: { line: LEAVING[index % LEAVING.length], since } }
      : goes
  })
  return { guests: shared(guests, next) }
}

/** The players at the end of a step: one says once where the smoke comes from. */
export const sayWhereFrom = (
  world: World,
  { step, smoke, players }: Pick<GameState, "step" | "smoke" | "players">,
  { smoke: { said }, stepsPerSecond }: Config,
): GameState["players"] => {
  const stove = smokingStove(world)
  if (!smoke || !stove || step !== smoke.since + said * stepsPerSecond)
    return players
  return nearestSays(players, middleOf(stove), "theChimney", step)
}
