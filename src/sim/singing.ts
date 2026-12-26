import { isKevin } from "./alarmClocks"
import { isAsleep } from "./beds"
import { timeOf } from "./clock"
import type { Config } from "./config"
import { DIALOGUE, type LineId } from "./dialogue"
import { hearsAtNight } from "./earplugs"
import { joinsIn, otherOf, turnOf } from "./duet"
import { isSomebodyIn, toldToGetOut } from "./intruding"
import { numberIn, randomBelow } from "@/src/shared/sim/random"
import { nearestInReach } from "./reach"
import { shared } from "./shared"
import type { GameState, Guest, Player, Tipsy } from "./state"
import { distance, isInStreet, roomAt, type Place, type World } from "./world"
import { lineSteps } from "./speech"
import { bodyOf } from "./standing"

/*
 * Whoever comes home from a party is drunk, and sings on their way from the front
 * door to their own room, one line after another with a breath between them. It can
 * wake whoever sleeps behind a door that they pass, who shouts, and then lies down
 * again as who is woken by a player does: see waking.ts.
 *
 * A player beside them can ask them to keep it down. That is no talk, so both walk
 * on. They say sorry, and few of them begin again, softly, until they are asked
 * once more. Two who come home together sing in turns: see duet.ts.
 */

/** The lines of their song, in order, and those once they sing softly. */
export const SONG = {
  loudly: ["sings", "singsOn", "singsMore", "singsGoodNight"],
  softly: ["singsSoftly", "singsSoftlyOn"],
} as const satisfies Record<NonNullable<Tipsy["voice"]>, readonly LineId[]>

/** Whoever can sing: a guest, or somebody from the town on their way home from the bar. */
export type Singer = Pick<Guest, "id" | "says" | "tipsy">

/** The same without what is left of the song over their head. */
const withoutSong = <Who extends Singer>(who: Who): Who => {
  if (!who.says || DIALOGUE[who.says.line].sung === undefined) return who
  const { says: _, ...silent } = who
  void _
  return silent as Who
}

/** What a tap beside a guest who sings does: it asks them to keep it down. */
export type HushTap = Readonly<{ kind: "hush"; guest: string }>

/** Whether a guest sings. They only begin once they are in the inn. */
const isSinging = (world: World, { tipsy, place }: Guest) =>
  tipsy?.voice !== undefined && !isInStreet(world, place)

/** The guest whom a player would ask to keep it down from here. */
export const hushTapOf = (
  world: World,
  { guests }: Pick<GameState, "guests">,
  from: Place,
  config: Config,
): HushTap | null => {
  const room = roomAt(world, from)
  const singers = guests
    .filter((guest) => isSinging(world, guest))
    .filter(({ place }) => roomAt(world, place) === room)
    .map((guest) => ({ ...bodyOf(guest, config), id: guest.id }))
  const singer = nearestInReach(from, singers, config)
  return singer ? { kind: "hush", guest: singer.id } : null
}

/** A player who asks that, from the step after this one on. */
export const saysHush = (player: Player, step: number): Player => ({
  ...player,
  said: { choice: "keepItDown", since: step + 1 },
})

/**
 * The guests once a player has asked one of them to keep it down, from this step
 * on. A second who asks the same finds them quiet. Who had begun again doesn't
 * once more.
 */
export const askToHush = <Who extends Singer>(
  guests: readonly Who[],
  { guest: id }: HushTap,
  since: number,
): readonly Who[] =>
  shared(
    guests,
    guests.map((guest) => {
      const { tipsy } = guest
      if (guest.id !== id || !tipsy?.voice) return guest
      const { voice: _, ...left } = tipsy
      void _
      return { ...withoutSong(guest), tipsy: { ...left, hushed: since } }
    }),
  )

/**
 * Somebody who sets off home from a party, and the random numbers after it is
 * drawn whether they sing again once they have been asked not to, and when.
 */
export const getTipsy = (
  { singing }: Config,
  drawnBefore: number,
): Readonly<{ tipsy: Tipsy; random: number }> => {
  const { oneIn, after } = singing.again
  const chance = randomBelow(drawnBefore, oneIn)
  if (chance.value > 0)
    return { tipsy: { voice: "loudly" }, random: chance.random }
  const again = numberIn(after, chance.random)
  return {
    tipsy: { voice: "loudly", again: again.value },
    random: again.random,
  }
}

/** A guest who is in their room at last, with nothing of the song left. */
const calmedDown = ({ tipsy: _, ...guest }: Guest): Guest => {
  void _
  return withoutSong(guest)
}

/** Who was asked to keep it down says sorry, and may begin again softly later. */
export const keepQuiet = <Who extends Singer>(
  guest: Who,
  { hushed = 0, again }: Tipsy,
  step: number,
  config: Config,
  other?: Singer,
): Who => {
  if (step === hushed + config.replySteps) {
    const line = other?.tipsy?.voice ? "isTheOther" : "saysSorry"
    return { ...guest, says: { line, since: step } }
  }
  return again !== undefined && step >= hushed + again
    ? singOn({ ...guest, tipsy: { voice: "softly" } }, "softly", step, config)
    : guest
}

/** The next line of their song, once the one before is over, and a breath. */
export const singOn = <Who extends Singer>(
  guest: Who,
  voice: keyof typeof SONG,
  step: number,
  config: Config,
): Who => {
  const { says } = guest
  const lines: readonly LineId[] = SONG[voice]
  const at = says ? lines.indexOf(says.line) : -1
  const until = says
    ? says.since + lineSteps(says.line, config) + config.singing.breathSteps
    : step
  if (at >= 0 && step < until) return guest
  return {
    ...guest,
    says: { line: lines[(at + 1) % lines.length], since: step },
  }
}

/** The same for one of two, who sing it in turns. */
const singInTurn = (
  world: World,
  guest: Guest,
  other: Guest,
  step: number,
  config: Config,
): Guest => {
  const { last, isTheirs } = turnOf(world, guest, other, step, config)
  if (!isTheirs) return guest
  const lines: readonly LineId[] = SONG.loudly
  const at = last ? lines.indexOf(last.line) : -1
  return {
    ...guest,
    says: { line: lines[(at + 1) % lines.length], since: step },
  }
}

type Around = Pick<
  GameState,
  "step" | "playFrom" | "players" | "guests" | "random" | "innOwns"
>
/** The guest rooms whose doors somebody has just passed, but for their own. */
const roomsPassed = (
  { rooms, guestRooms }: World,
  here: string,
  own: string | null,
  before: Place,
  now: Place,
): readonly string[] =>
  rooms[here].doors.flatMap((door) => {
    const { room } = door.to
    if (!Object.hasOwn(guestRooms, room) || room === own) return []
    // Along the wall that it is in
    const isBeside = door.facing === "east" || door.facing === "west"
    const [from, to, middle] = isBeside
      ? [before.y, now.y, door.y + door.height / 2]
      : [before.x, now.x, door.x + door.width / 2]
    const isPassed =
      (from < middle && to >= middle) || (from > middle && to <= middle)
    return isPassed ? [room] : []
  })

/** The guest rooms whose doors are near that of another, along the same hallway. */
const roomsNear = (
  { guestRooms }: World,
  own: string,
  tiles: number,
  { unitsPerTile }: Config,
): readonly string[] => {
  const { hallwayEntrance: from } = guestRooms[own]
  return Object.keys(guestRooms).filter(
    (room) =>
      room !== own &&
      distance(from, guestRooms[room].hallwayEntrance) <= tiles * unitsPerTile,
  )
}

/**
 * Which rooms are sung at in a step, and how likely that is to wake who is there, in
 * percent. Two together, and those who have booked as several, are louder, and the latter
 * say good night in front of their own door.
 */
const wakesAt = (
  world: World,
  before: GameState["guests"],
  after: GameState["guests"],
  config: Config,
): ReadonlyMap<string, number> =>
  new Map(
    after.flatMap((guest) => {
      const { id, tipsy, place, room, booked } = guest
      const voice = tipsy?.voice
      if (!voice) return []
      const was = before.find((each) => each.id === id)
      if (!was) return []
      const here = roomAt(world, place)
      const sings = booked && config.bookings.callers[booked].sings
      const { wakes } = sings ?? config.singing
      const percent = otherOf(after, guest)
        ? config.singing.duet.wakes
        : wakes[voice]
      const isGoingIn = here === room && roomAt(world, was.place) !== here
      const heard =
        isGoingIn && sings
          ? roomsNear(world, room, sings.doorTiles, config)
          : roomAt(world, was.place) === here
            ? roomsPassed(world, here, room, was.place, place)
            : []
      return heard.map((each) => [each, percent] as const)
    }),
  )

/** What they shout, whom that wakes, or anything else that isn't in their room. */
export const WOKEN_BY_NOISE = [
  ...(["triesToSleep", "asksTheTime"] as const),
] as const satisfies readonly LineId[]

export const isShoutedAtNoise = (line: LineId): boolean =>
  WOKEN_BY_NOISE.some((each) => each === line)

/**
 * Somebody who was asleep, and sits up and shouts: at whoever is there, if anybody
 * is, to get out. Kevin Strand sleeps on: see alarms.ts.
 */
export const wokenBy = (
  heard:
    | ("heardSinging" | "heardChoir" | "heardWasher" | "heardKaraoke")
    | ("heardHiccups" | "heardQuarrel"),
  guest: Guest,
  isSomebodyThere: boolean,
  step: number,
): Guest =>
  isKevin(guest)
    ? guest
    : {
        ...{ ...guest, doing: { upset: 0 }, [heard]: true },
        ...(guest.hungover && { wantedQuiet: true }),
        says: {
          line: isSomebodyThere
            ? toldToGetOut(guest)
            : // As good as by chance, as nobody comes by at a set step
              WOKEN_BY_NOISE[step % WOKEN_BY_NOISE.length],
          since: step,
        },
      }

/**
 * The guests at the end of a step, whoever is drunk among them a bit further, and
 * the random numbers after those drawn. Each who is asleep behind a door that a
 * singer has just passed draws one, for whether it wakes them.
 */
export const stepSinging = (
  world: World,
  before: GameState["guests"],
  state: Around,
  config: Config,
): Pick<GameState, "guests" | "random"> => {
  const { step, players, guests } = state
  const now = timeOf(state, config)
  const wakes = wakesAt(world, before, guests, config)
  let { random } = state
  const next = guests.map((guest) => {
    const { tipsy, place, room } = guest
    const percent = wakes.get(room ?? "")
    if (percent !== undefined && room !== null && isAsleep(guest)) {
      const drawn = randomBelow(random, 100)
      random = drawn.random
      if (drawn.value >= hearsAtNight(state, percent, now, config)) return guest
      const isSomebodyThere = isSomebodyIn(world, players, room)
      return wokenBy("heardSinging", guest, isSomebodyThere, step)
    }
    if (!tipsy) return guest
    if (roomAt(world, place) === room) return calmedDown(guest)
    const other = otherOf(guests, guest)
    if (!tipsy.voice)
      return other && joinsIn(world, { players }, guest, other, step, config)
        ? withoutSong({ ...guest, tipsy: { voice: "loudly" } })
        : keepQuiet(guest, tipsy, step, config, other)
    if (!isSinging(world, guest)) return guest
    return other
      ? singInTurn(world, guest, other, step, config)
      : singOn(guest, tipsy.voice, step, config)
  })
  return { guests: shared(guests, next), random }
}
