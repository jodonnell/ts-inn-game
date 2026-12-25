import { isAsleep } from "./beds"
import { timeOf } from "./clock"
import type { Config } from "./config"
import { DIALOGUE, type LineId } from "./dialogue"
import { hearsAtNight } from "./earplugs"
import { joinsIn, otherOf, turnOf } from "./duet"
import { isSomebodyIn, toldToGetOut } from "./intruding"
import { numberIn, randomBelow } from "./random"
import { nearestInReach } from "./reach"
import { shared } from "./shared"
import type { GameState, Guest, Player, Tipsy } from "./state"
import { isInStreet, roomAt, type Place, type World } from "./world"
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

/** The same without what is left of the song over their head. */
const withoutSong = ({ says, ...guest }: Guest): Guest =>
  says && DIALOGUE[says.line].sung === undefined ? { ...guest, says } : guest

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
export const askToHush = (
  guests: GameState["guests"],
  { guest: id }: HushTap,
  since: number,
): GameState["guests"] =>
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
const keepQuiet = (
  guest: Guest,
  { hushed = 0, again }: Tipsy,
  step: number,
  config: Config,
  other?: Guest,
): Guest => {
  if (step === hushed + config.replySteps) {
    const line = other?.tipsy?.voice ? "isTheOther" : "saysSorry"
    return { ...guest, says: { line, since: step } }
  }
  return again !== undefined && step >= hushed + again
    ? singOn({ ...guest, tipsy: { voice: "softly" } }, "softly", step, config)
    : guest
}

/** The next line of their song, once the one before is over, and a breath. */
const singOn = (
  guest: Guest,
  voice: keyof typeof SONG,
  step: number,
  config: Config,
): Guest => {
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

/** Which rooms are sung at in a step, and how likely that is to wake who is there. */
const voicesAt = (
  world: World,
  before: GameState["guests"],
  after: GameState["guests"],
  { singing: { wakes, duet } }: Config,
): ReadonlyMap<string, number> =>
  new Map(
    after.flatMap((guest) => {
      const { id, tipsy, place, room } = guest
      const was = before.find((each) => each.id === id)
      const voice = tipsy?.voice
      const here = roomAt(world, place)
      if (!was || !voice || roomAt(world, was.place) !== here) return []
      const percent = otherOf(after, guest) ? duet.wakes : wakes[voice]
      return roomsPassed(world, here, room, was.place, place).map(
        (passed) => [passed, percent] as const,
      )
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
 * is, to get out.
 */
export const wokenBy = (
  heard: "heardSinging" | "heardWasher" | "heardKaraoke",
  guest: Guest,
  isSomebodyThere: boolean,
  step: number,
): Guest => ({
  ...{ ...guest, doing: { upset: 0 }, [heard]: true },
  ...(guest.hungover && { wantedQuiet: true }),
  says: {
    line: isSomebodyThere
      ? toldToGetOut(guest)
      : // As good as by chance, as nobody comes by at a set step
        WOKEN_BY_NOISE[step % WOKEN_BY_NOISE.length],
    since: step,
  },
})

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
  const voices = voicesAt(world, before, guests, config)
  let { random } = state
  const next = guests.map((guest) => {
    const { tipsy, place, room } = guest
    const percent = voices.get(room ?? "")
    if (percent !== undefined && room !== null && isAsleep(guest)) {
      const drawn = randomBelow(random, 100)
      random = drawn.random
      const wakes = drawn.value < hearsAtNight(state, percent, now, config)
      if (!wakes) return guest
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
