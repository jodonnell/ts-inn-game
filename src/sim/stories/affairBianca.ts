import { isAsleep } from "../beds"
import { timeOf } from "../clock"
import type { Config } from "../config"
import { isInSuite } from "../intruding"
import type { GameState, Guest } from "../state"
import { isTalkedTo } from "../standing"
import { frontDoorOf } from "../visitor"
import { placeOf, roomAt, type Place, type World } from "../world"
import type { Answer } from "./answers"
import {
  asksAt,
  besideOf,
  castOf,
  cueAt,
  doing,
  enter,
  isDue,
  isLate,
  saying,
  walkMember,
  walkOut,
  withMember,
  withoutCue,
} from "./cast"
import { underWay } from "./deeds"
import type { CastMember } from "./memory"
import { withThing } from "./things"

/*
 * Bianca, who comes to see Gordon Pell in his room and leaves two hours later: in the affair,
 * see affair.ts. The first time she asks for him at the desk. The second time she waits out
 * front for a moment first, where she can be asked to wait for longer, and then knows the way.
 * If he isn't up there, awake, she leaves at once, from wherever she is.
 */

/** Under which names she comes to see him. */
const HIS_NAMES: readonly Guest["named"][] = ["smith", "jones"]

/** Gordon Pell, under whichever of these he is there. */
export const gordonIn = ({ guests }: Pick<GameState, "guests">) =>
  guests.find(({ named }) => named !== undefined && HIS_NAMES.includes(named))

const isAtHome = (world: World, state: GameState): boolean => {
  const him = gordonIn(state)
  return (
    him?.room != null &&
    him.plan === "stay" &&
    !isAsleep(him) &&
    isInSuite(world, him.room, him.place)
  )
}

/** Where she stands out front, beside the door. */
const outFront = (world: World, config: Config): Place | undefined => {
  const door = frontDoorOf(world)
  if (!door) return undefined
  const outside = placeOf(world.rooms, door.to)
  return besideOf(world, outside, config) ?? outside
}

/** She is on her way out, with this to say as she goes, or once she is down in the lobby. */
const leave = (
  state: GameState,
  her: CastMember,
  line?: "biancaNoShow" | "biancaGoesHome",
): GameState => doing(state, her, "leaves", line)

/** Her as she waits out front, and what she can be told there. */
const waitOut = (state: GameState, her: CastMember, times: number) => {
  const line = times === 0 ? "biancaIsBack" : "biancaAgain"
  const now = doing(state, her, "waits", line)
  return withMember(now, {
    ...{ ...castOf(now, "bianca")!, toTell: line },
    ...(times > 0 && { times }),
  })
}

/** What comes of what a player says to her there. */
export const answerBianca = (
  state: GameState,
  { choice }: Answer,
): GameState => {
  const her = castOf(state, "bianca")
  if (!her) return state
  if (choice === "goRightUp") return doing(state, her, "goesUp")
  if (choice !== "pleaseWait") return state
  return withMember(state, {
    ...{ who: her.who, place: her.place, since: state.step },
    ...{ does: "waitsLonger", times: (her.times ?? 0) + 1 },
    ...(her.through && { through: her.through }),
  })
}

/** Whether she comes, on this day, if it is time for it. */
const arrive = (world: World, state: GameState, config: Config): GameState => {
  const now = withoutCue(state, "biancaComes")
  const { within } = config.stories.affair.bianca
  // As it was night meanwhile, she doesn't come at all.
  const isTooLate =
    timeOf(state, config) >= cueAt(state, "biancaComes")! + within
  return isTooLate ? now : enter(world, now, "bianca")
}

/** Her a step further. */
export const stepBianca = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { affair, latest } = config.stories
  const { bianca } = affair
  if (isDue(state, "biancaComes", config)) return arrive(world, state, config)
  const her = castOf(state, "bianca")
  if (!her || isTalkedTo(state.players, "bianca")) return state
  const isHome = isAtHome(world, state)
  const isStuck = isLate(state, her, latest, config)
  /** The state with her a step nearer, and then at the next of what she does. */
  const goTo = (
    at: Place,
    next: (there: GameState, her: CastMember) => GameState,
  ) => {
    const walked = walkMember(world, state, her, at, config)
    return walked.isThere || isStuck
      ? next(walked.state, castOf(walked.state, "bianca")!)
      : walked.state
  }
  switch (her.does) {
    case "comes": {
      const front = outFront(world, config)
      if (front && underWay(state, "affair-3"))
        return goTo(front, (there, now) => waitOut(there, now, 0))
      return goTo(asksAt(world, config), (there, now) =>
        doing(there, now, "asks", "biancaArrives"),
      )
    }
    case "waits":
      return isLate(state, her, bianca.front, config)
        ? doing(state, her, "goesUp")
        : state
    case "waitsLonger": {
      if (!isLate(state, her, bianca.waits, config))
        return walkMember(
          ...([world, state, her, outFront(world, config)!, config] as const),
        ).state
      const { times = 1 } = her
      return times >= bianca.mostWaits
        ? leave(state, her, "biancaGoesHome")
        : waitOut(state, her, times)
    }
    case "asks":
      if (!isLate(state, her, bianca.asks, config)) return state
      return isHome
        ? doing(state, her, "goesUp")
        : leave(state, her, "biancaNoShow")
    case "goesUp": {
      if (!isHome || isStuck) return leave(state, her, "biancaNoShow")
      const { guestDestination } = world.guestRooms[gordonIn(state)!.room!]
      const at = besideOf(world, guestDestination, config) ?? guestDestination
      return goTo(at, (there, now) => doing(there, now, "visits"))
    }
    case "visits": {
      if (isHome && !isLate(state, her, bianca.stays, config)) return state
      // The first time she leaves something behind.
      const now = underWay(state, "affair-1")
        ? withThing(state, "earring", her.place, config)
        : state
      return leave(now, her)
    }
    default: {
      const isDown = roomAt(world, her.place) === roomAt(world, world.desk)
      const now =
        isDown && !her.says ? saying(state, her, "biancaLeaves") : state
      return walkOut(world, now, castOf(now, "bianca")!, config)
    }
  }
}
