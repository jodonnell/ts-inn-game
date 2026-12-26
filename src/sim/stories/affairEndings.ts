import { bedOf, isAsleep } from "../beds"
import { payBill } from "../checkingOut"
import { MINUTES_PER_DAY, timeOf } from "../clock"
import type { Config, NamedId } from "../config"
import type { LineId } from "../dialogue"
import { isSomebodyIn } from "../intruding"
import { distanceSquared } from "../reach"
import { wokenBy } from "../singing"
import { lineSteps } from "../speech"
import { isTalkedTo } from "../standing"
import type { GameState, Guest } from "../state"
import { middleOf, roomAt, type World } from "../world"
import { gordonIn } from "./affairBianca"
import type { Answer } from "./answers"
import {
  asGuest,
  asksAt,
  castOf,
  doing,
  isLate,
  saying,
  walkMember,
  walkOut,
  withMember,
  withoutCue,
} from "./cast"
import { endBeat, hasDone, underWay, withDeed } from "./deeds"
import type { StoryLineId } from "./lines"
import { settleDown, upAgain } from "./seated"
import type { DeedId } from "./memory"

/*
 * How the affair comes out on the day on which all three are in the inn, see affairMeeting.ts:
 * Helen Pell is told by a player, or sees her husband or his consultant for herself, or
 * neither has happened by the next morning and it stays a secret. It is one of these for good.
 */

/** Helen Pell as a guest, under whichever name. */
const HER_NAMES = [
  ...(["helen", "helenKnowing", "helenTold", "helenCross"] as const),
] as const satisfies readonly NamedId[]

const helenGuestIn = ({ guests }: Pick<GameState, "guests">) =>
  guests.find(({ named }) => HER_NAMES.some((each) => each === named))

/** How it came out, if it has. */
const endingOf = (state: GameState): DeedId | undefined =>
  (["told", "collided", "secret"] as const).find((each) =>
    hasDone(state, "affair-3", each),
  )

/** The state in which she goes by another name from now on, by what she knows. */
const herAs = (state: GameState, named: NamedId): GameState => ({
  ...state,
  guests: state.guests.map((guest) => {
    if (guest !== helenGuestIn(state)) return guest
    const { toTell: _, ...others } = guest
    void _
    return { ...others, named }
  }),
})

/** Gordon out of his room, and no guest any more: his key is on its hook. */
const putOut = (
  world: World,
  state: GameState,
  does: "asks" | "leaves" | "comes",
  line?: LineId,
): GameState => {
  const him = gordonIn(state)
  if (!him) return state
  const { room, through } = him
  // Whoever is in bed gets up behind their door.
  const isUp = room === null || him.doing === undefined
  const place = isUp ? him.place : world.guestRooms[room].guestDestination
  const out = {
    ...state,
    guests: state.guests.filter((each) => each !== him),
    players: state.players.map((player) => {
      if (player.talk?.guest !== him.id) return player
      const { talk: _, ...others } = player
      void _
      return others
    }),
    keys:
      room === null ? state.keys : { ...state.keys, [room]: "rack" as const },
  }
  return withMember(out, {
    ...{ who: "gordon", place, does, since: state.step },
    ...(through && isUp && { through }),
    ...(line && { says: { line, since: state.step } }),
  })
}

/** Bianca on her way out, or not on her way at all. */
const sendHome = (state: GameState, line?: LineId): GameState => {
  const now = withoutCue(state, "biancaComes")
  const her = castOf(now, "bianca")
  return her && her.does !== "leaves" ? doing(now, her, "leaves", line) : now
}

/** The state once a player has told her. */
const tell = (world: World, state: GameState): GameState => {
  if (endingOf(state)) return state
  const known = withDeed(state, "affair-3", "told")
  const hasPaid = hasDone(state, "affair-1", "paid")
  const out = putOut(world, known, hasPaid ? "asks" : "leaves")
  const her = castOf(out, "helen")
  const goes = her ? doing(out, upAgain(world, her), "leaves") : out
  const isUp = castOf(goes, "bianca")?.does === "visits"
  return herAs(sendHome(goes, isUp ? undefined : "biancaNoShow"), "helenTold")
}

const TELLS: readonly Answer["choice"][] = ["heIsHere", "showEarring"]

/** What comes of what is said to her or to him. */
export const answerInMeeting = (
  world: World,
  state: GameState,
  { line, choice }: Answer,
  { stories: { affair } }: Config,
): GameState => {
  if (!underWay(state, "affair-3")) return state
  if (TELLS.includes(choice)) return tell(world, state)
  if (choice === "wifeIsHere") return withDeed(state, "affair-3", "warned")
  if (line !== "gordonWantsMoney") return state
  const him = castOf(state, "gordon")
  if (!him) return state
  const { spent } = state
  const amount = choice === "giveItBack" ? affair.pay.silence : 0
  return {
    ...doing(state, him, "leaves"),
    ...(amount > 0 && {
      spent: { ...spent, fines: (spent.fines ?? 0) + amount },
    }),
  }
}

/** Whom she sees in the room that she is in, with nothing shut between them. */
const seenBy = (
  world: World,
  state: GameState,
  her: Guest,
): "gordon" | "bianca" | undefined => {
  const here = roomAt(world, her.place)
  const isOutside = world.wayOut && roomAt(world, world.wayOut) === here
  if (isOutside || isAsleep(her) || her.plan === "out") return undefined
  const isHere = (guest?: Pick<Guest, "place">) =>
    guest !== undefined && roomAt(world, guest.place) === here
  const him = gordonIn(state)
  if (him && !isAsleep(him) && isHere(him)) return "gordon"
  return isHere(castOf(state, "bianca")) ? "bianca" : undefined
}

/** The state right after she has seen one of them: she says so to the whole inn. */
const collide = (
  world: World,
  state: GameState,
  her: Guest,
  seen: "gordon" | "bianca",
  config: Config,
): GameState => {
  const { step, players } = state
  const { wakesTiles } = config.stories.affair
  const says = { line: "helenCollides", since: step } as const
  const within = (wakesTiles * config.unitsPerTile) ** 2
  const guests = state.guests.map((guest): Guest => {
    if (guest.id === her.id) return { ...guest, says }
    const { room } = guest
    const bed = room === null ? undefined : bedOf(world, room)
    const isNear = bed && distanceSquared(middleOf(bed), her.place) <= within
    return room !== null && isNear && isAsleep(guest)
      ? wokenBy("heardQuarrel", guest, isSomebodyIn(world, players, room), step)
      : guest
  })
  const known = withDeed({ ...state, guests }, "affair-3", "collided")
  const him = gordonIn(known)
  // He pays for the night that he won't have.
  const paid =
    him && him.room !== null
      ? payBill(
          {
            ...known,
            guests: guests.map((each) =>
              each.id === him.id
                ? { ...each, plan: "checkOut" as const }
                : each,
            ),
          },
          ...([him.id, null, step, config] as const),
        )
      : known
  const out = putOut(world, paid, "comes", "gordonIsCaught")
  const home = sendHome(out, seen === "bianca" ? "biancaIsCaught" : undefined)
  const sits = castOf(home, "helen")
  const heard = sits ? withMember(home, { ...sits, says }) : home
  return herAs(heard, "helenCross")
}

/** What she and he have to say to who talks to them, while it can still go either way. */
const withWords = (state: GameState): GameState => {
  const her = helenGuestIn(state)
  const wordsFor = (guest: Guest): StoryLineId | undefined => {
    if (guest === her && UPSTAIRS.includes(guest.plan)) return "helenIsAtEase"
    const isUnwarned = her !== undefined || castOf(state, "helen") !== undefined
    return guest.named === "jones" &&
      isUnwarned &&
      UPSTAIRS.includes(guest.plan) &&
      !hasDone(state, "affair-3", "warned")
      ? "gordonIsFine"
      : undefined
  }
  const guests = state.guests.map((guest) => {
    const line = guest.toTell ? undefined : wordsFor(guest)
    return line ? { ...guest, toTell: line } : guest
  })
  return guests.every((each, i) => each === state.guests[i])
    ? state
    : { ...state, guests }
}
const UPSTAIRS: readonly Guest["plan"][] = ["stay", "sit", "goSit", "goUp"]

/** The state by the next morning, if she still doesn't know. */
const keepSecret = (state: GameState): GameState => ({
  ...sendHome(withDeed(state, "affair-3", "secret")),
  guests: state.guests.map((guest) => {
    if (guest !== helenGuestIn(state) && guest.named !== "jones") return guest
    const { toTell: _, ...others } = guest
    void _
    return others
  }),
})

/** What he says and does once he is no guest any more. */
const stepGordon = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const him = castOf(state, "gordon")
  if (!him || isTalkedTo(state.players, "gordon")) return state
  const { affair, latest } = config.stories
  if (him.does === "leaves") {
    const isDown = roomAt(world, him.place) === roomAt(world, world.desk)
    const now =
      isDown && !him.says ? saying(state, him, "gordonIsThrownOut") : state
    return walkOut(world, now, castOf(now, "gordon")!, config)
  }
  if (him.does === "asks") {
    if (him.toTell)
      return isLate(state, him, affair.gordonAsks, config)
        ? doing(state, him, "leaves")
        : state
    const at = asksAt(world, config)
    const walked = walkMember(world, state, him, at, config)
    if (!walked.isThere && !isLate(state, him, latest, config))
      return walked.state
    const now = doing(
      walked.state,
      castOf(walked.state, "gordon")!,
      "asks",
      "gordonWantsMoney",
    )
    return withMember(now, {
      ...castOf(now, "gordon")!,
      toTell: "gordonWantsMoney",
    })
  }
  const { day } = underWay(state, "affair-3")!
  const isMorning =
    timeOf(state, config) >= (day + 1) * MINUTES_PER_DAY + affair.settee.until
  if (him.does === "sits")
    return isMorning
      ? doing(state, upAgain(world, him), "leaves", "gordonLeavesCollided")
      : state
  return settleDown(world, state, him, "gordonOnSettee", config)
}

/** What she says after that, once she has got her breath: and who has no room goes home. */
const goOnShouting = (state: GameState, config: Config): GameState => {
  const sits = castOf(state, "helen")
  const her = helenGuestIn(state)
  const said = (sits ?? her)?.says
  if (!said || sits?.does === "leaves") return state
  const { step } = state
  const isSaid = step >= said.since + lineSteps(said.line, config)
  if (!isSaid) return state
  if (said.line === "helenCollides" && castOf(state, "bianca")) {
    const says = { line: "helenSeesEarrings", since: step } as const
    return sits
      ? withMember(state, { ...sits, says })
      : {
          ...state,
          guests: state.guests.map((guest) =>
            guest === her ? { ...guest, says } : guest,
          ),
        }
  }
  return sits ? doing(state, sits, "leaves", "helenLeavesCollided") : state
}

/** He pays for that as he leaves, once it has stayed a secret. */
const tipped = (
  before: GameState,
  state: GameState,
  { stories: { affair } }: Config,
): GameState => {
  const him = gordonIn(state)
  const was = before.guests.find(({ id }) => id === him?.id)
  const isPaid = was?.plan === "checkOut" && him?.plan === "leave"
  if (!isPaid || endingOf(state) !== "secret") return state
  const tip = { amount: affair.pay.tip, paidAt: state.step }
  return { ...state, rewards: [...(state.rewards ?? []), tip] }
}

/** What of it goes on in a step that began with `before`. */
export const stepEndings = (
  world: World,
  before: GameState,
  state: GameState,
  config: Config,
): GameState => {
  const beat = underWay(state, "affair-3")
  if (!beat) return state
  const { helen } = config.stories.affair
  const now = timeOf(state, config) - (beat.day + 1) * MINUTES_PER_DAY
  if (endingOf(state)) {
    const paid = tipped(before, state, config)
    const heard = hasDone(state, "affair-3", "collided")
      ? goOnShouting(paid, config)
      : paid
    const next = stepGordon(world, heard, config)
    // Nobody of it is left behind.
    if (next.stories?.cast) return next
    return now >= (gordonIn(next) ? helen.until : helen.over)
      ? endBeat(next, "affair-3")
      : next
  }
  if (now >= helen.knowsBy) return keepSecret(state)
  const sitting = castOf(state, "helen")
  const her = helenGuestIn(state) ?? (sitting && asGuest(sitting))
  const seen = her && seenBy(world, state, her)
  return seen ? collide(world, state, her, seen, config) : withWords(state)
}
