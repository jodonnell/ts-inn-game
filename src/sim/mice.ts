import { isPercy } from "./named"
import { isRising, isSleepwalking, isUpset } from "./beds"
import type { Config } from "./config"
import { fearOf } from "./fears"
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

/**
 * Whether a guest is in trouble: somebody upset them, or there is a mouse in their room, or
 * they walk in their sleep.
 */
export const isBothered = (doing: Guest["doing"]): boolean =>
  isUpset(doing) || isUpForMouse(doing) || isSleepwalking(doing)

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

/** What a tap beside a guest in a panic does: they plead for the mouse or the bat to be got rid of. */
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
              line: isPercy(guest) ? "trevorFollows" : fearOf(guest).pleads,
              since,
            },
          },
    ),
  )
