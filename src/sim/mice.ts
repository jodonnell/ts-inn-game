import { isPercy } from "./named"
import { isRising, isUpset } from "./beds"
import { stepsIn } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { nearestInReach } from "./reach"
import { shared, withChanged } from "./shared"
import type {
  Doing,
  Fleeing,
  GameState,
  Guest,
  Mouse,
  MouseState,
} from "./state"
import { roomAt, type Place, type World } from "./world"
import { bodyOf } from "./standing"

/*
 * What a mouse in a guest's room means to that guest: panic.ts has what they do about
 * it, and scurrying.ts how the mouse gets about.
 */

/** What they scream, the first of them as they burst out of their door. */
export const MOUSE_SCREAMS = [
  ...(["mouse", "mouseIsHuge", "mouseLookedAtMe", "mouseOnMyFoot"] as const),
] as const satisfies readonly LineId[]

/** The same if it came for the rubbish in their room: see rubbishMouse.ts. */
export const RUBBISH_SCREAMS = [
  ...([MOUSE_SCREAMS[0], "mouseHasNapkin", "mouseInMyBin"] as const),
  "mouseLookedAtMe",
] as const satisfies readonly LineId[]

/** Whether a mouse is about in the inn now, wherever it is. */
export const isLoose = (
  mouse: MouseState | GameState["trevor"],
): mouse is Mouse => typeof mouse === "object"

/** Whether a mouse is still to frighten the guest of its room. */
export const isToCome = (mouse: MouseState | undefined): boolean =>
  mouse === "notYet" || mouse === "nesting"

/** Whether a guest runs home from a mouse. */
export const isFleeing = (doing: Doing | undefined): doing is Fleeing =>
  typeof doing === "object" && "flees" in doing

/** Whether a guest is up because of a mouse in their room, or is about to be. */
export const isUpForMouse = (doing: Doing | undefined): boolean =>
  isRising(doing) ? doing.then === "toDoor" : isInScene(doing)

/** Whether a guest is in trouble: somebody upset them, or there is a mouse in their room. */
export const isBothered = (doing: Guest["doing"]): boolean =>
  isUpset(doing) || isUpForMouse(doing)

/** Whether they are on their feet for it, and seen to by panic.ts alone. */
export const isInScene = (doing: Doing | undefined): boolean =>
  isFleeing(doing) ||
  doing === "toDoor" ||
  doing === "panics" ||
  doing === "trembles" ||
  doing === "calmsDown"

/**
 * Whether a guest doesn't leave their room for anything else: they are up for a mouse,
 * or it is still to come, as players could miss it if they were away.
 */
export const isKeptByMouse = (
  mice: GameState["mice"],
  { room, doing }: Pick<Guest, "room" | "doing">,
): boolean => isUpForMouse(doing) || (room !== null && isToCome(mice[room]))

/** What a tap beside a guest in a panic does: they plead for the mouse to be got rid of. */
export type CalmTap = Readonly<{ kind: "calm"; guest: string }>

/** The guest in the hallway for a mouse whom a player would talk to from here. */
export const calmTapOf = (
  world: World,
  { guests }: Pick<GameState, "guests">,
  from: Place,
  config: Config,
): CalmTap | null => {
  const room = roomAt(world, from)
  const near = guests
    .filter(({ doing }) => doing === "panics" || doing === "trembles")
    .filter(({ place }) => roomAt(world, place) === room)
    .map((guest) => ({ ...bodyOf(guest, config), id: guest.id }))
  const guest = nearestInReach(from, near, config)
  return guest ? { kind: "calm", guest: guest.id } : null
}

/** The guests once a player has talked to one of them so, from this step on. */
export const plead = (
  guests: GameState["guests"],
  { guest: id }: CalmTap,
  since: number,
): GameState["guests"] =>
  shared(
    guests,
    withChanged(guests, id, (guest) =>
      // There is nothing more to be done for him.
      guest.trevor === "gone"
        ? guest
        : {
            ...guest,
            says: {
              line: isPercy(guest) ? "trevorFollows" : "getItOut",
              since,
            },
          },
    ),
  )

type Frightened = Pick<Guest, "mouseSteps" | "helpedAt">

/** How many times over the mouse has cost its guest something by now. */
export const mouseCostsOf = (
  { mouseSteps = 0 }: Frightened,
  config: Config,
): number =>
  [config.panic.costsAfter, config.panic.costsMoreAfter].filter(
    (minutes) => mouseSteps >= stepsIn(minutes, config),
  ).length

/** How many steps with it are counted: until it costs them no more. */
export const mostMouseSteps = (config: Config): number =>
  stepsIn(config.panic.costsMoreAfter, config)

/** Whether it was out of their room so soon that they are pleased. */
export const isGoneAtOnce = (
  { mouseSteps, helpedAt }: Frightened,
  config: Config,
): boolean =>
  helpedAt !== undefined &&
  mouseSteps !== undefined &&
  mouseSteps <= stepsIn(config.panic.atOnceMinutes, config)
