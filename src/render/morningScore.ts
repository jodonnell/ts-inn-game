import lengths from "@/assets/music/morning.json"
import heard from "@/assets/music/snores.json"
import { CONFIG } from "@/src/sim/config"
import type { Leaving } from "@/src/sim/morningAfter"
import { SNORE_SECONDS, SNORES_EVERY } from "@/src/sim/morningPlan"

/*
 * What is in the music of the morning after the first day, and when: the pieces that
 * src/ui/morningMood.ts plays, and in them the snores, notes and drums that the children go
 * by who sleep in the inn. scripts/make-morning-mood.mjs writes down both. They are lined
 * up from the end, as the last beat is when the front door shuts behind the children.
 */

type PieceName = "asleep" | "groove" | "awake"

/** The pieces, by how many seconds after each of them the next one begins. */
export const LENGTHS: Readonly<Record<PieceName, number>> = lengths

/** So long before the door shuts, in seconds, a piece begins. */
export type Piece = Readonly<{ name: PieceName; before: number }>

/**
 * What is played in a morning of so many seconds until the door shuts. With time left
 * over, the groove goes round, and what is too short for it is quiet before it all.
 */
export const piecesFor = (seconds: number): readonly Piece[] => {
  const over = seconds - LENGTHS.asleep - LENGTHS.awake
  const rounds = Math.max(0, Math.floor(over / LENGTHS.groove))
  const names: readonly PieceName[] = [
    "asleep",
    ...Array<PieceName>(rounds).fill("groove"),
    "awake",
  ]
  return names.map((name, i) => ({
    name,
    before: names.slice(i).reduce((sum, each) => sum + LENGTHS[each], 0),
  }))
}

/** Which of the three who snore in it is the one that whistles as they breathe out. */
export const WHISTLES = 2
const VOICES = 3

/** As the snores are: breathed in for so many seconds, and out from then on. */
const BREATHES = { in: 1.12, out: 1.3 }

const smooth = (share: number) => {
  const by = Math.min(1, Math.max(0, share))
  return by * by * (3 - 2 * by)
}
/** How far breathing out is, so many seconds after a snore began. */
const outAt = (since: number) =>
  (since - BREATHES.out) / (SNORE_SECONDS - BREATHES.out)

/** How full their chest is, so many seconds after a snore of theirs began. */
export const breathAt = (since: number) =>
  smooth(since / BREATHES.in) * (1 - smooth(outAt(since)))

/** How far they are with blowing it out: from 0, up to 1, and 0 again after it. */
export const blowsAt = (since: number) => {
  const share = outAt(since)
  return share > 0 && share < 1 ? share : 0
}

/** An eye opens in so many seconds, and shuts again, and each a bit after another. */
const EYE = { opens: 0.12, shuts: 0.3, apart: 0.03, most: 0.3 }

/** Who twitches is on their way up for so many seconds before a note, and down after. */
const TWITCH = { up: 0.15, down: 0.45 }
const BOUNCE = { up: 0.12, down: 0.35 }
/** With fewer in a room than this, nobody twitches at some of the notes. */
const FEWEST = 4

/** How far up something is that comes right at a time, so many seconds after that. */
const jolt = (since: number, { up, down }: typeof TWITCH) =>
  since < 0 ? smooth(1 + since / up) : 1 - smooth(since / down)

export type Rest = Readonly<{
  /** How many seconds ago the last snore of each of the three began. */
  snored: readonly number[]
  /** Whether nobody but the whistler has breathed since the others held their breath. */
  isAlone: boolean
  /** How far the first and so on in a room has opened one eye, and the other. */
  stirs: (rank: number) => readonly [one: number, other: number]
  /**
   * How far each of so many in a room is into a twitch: they take turns, one with each
   * note of the tune.
   */
  twitches: (nth: number, count: number) => number
  /** How far all of them are off what they lie on, by the drums. */
  bounce: number
}>

/** All there is to hear, in seconds since players got up. */
const scoreFor = (seconds: number) => {
  const all = (
    timesOf: (piece: (typeof heard)["asleep"]) => readonly number[],
  ) =>
    piecesFor(seconds).flatMap(({ name, before }) =>
      timesOf(heard[name]).map((time) => seconds - before + time),
    )
  const [first] = piecesFor(seconds)
  return {
    seconds,
    starts: seconds - first.before,
    snores: Array.from({ length: VOICES }, (_, voice) =>
      all(({ snores }) => snores[voice]),
    ),
    alone: all(({ alone }) => alone),
    notes: all(({ notes }) => notes),
    thumps: all(({ thumps }) => thumps),
    /** The notes that wake them, apart for each time that the tune comes. */
    kings: piecesFor(seconds)
      .map(({ name, before }) =>
        heard[name].king.map((time) => seconds - before + time),
      )
      .filter((notes) => notes.length > 0),
  }
}
let known: ReturnType<typeof scoreFor> | null = null

const lastOf = (times: readonly number[], now: number) =>
  now - (times.findLast((time) => time <= now) ?? -Infinity)

/**
 * What the children do in their sleep, so many seconds into the game. Without music, or
 * before it, they go by the snore that the game has at every so many steps.
 */
export const restAt = (leaving: Leaving | null, seconds: number): Rest => {
  const every = SNORES_EVERY / CONFIG.stepsPerSecond
  const own = seconds % every
  if (!leaving)
    return {
      ...{ snored: [own, own, own], isAlone: false, bounce: 0 },
      ...{ stirs: () => [0, 0], twitches: () => 0 },
    }
  const { since: now, left } = leaving
  const whole = now + left
  if (!known || Math.abs(known.seconds - whole) > 0.001) known = scoreFor(whole)
  const { starts, snores, alone, kings, thumps } = known
  /** The notes that somebody still twitches at, or already. */
  const near = known.notes.flatMap((time, turn) =>
    time - now < TWITCH.up && now - time < TWITCH.down
      ? [{ turn, share: jolt(now - time, TWITCH) }]
      : [],
  )
  // The game has none that would run on into the music.
  const isOwn = now - own + SNORE_SECONDS <= starts
  const snored = snores.map((times) =>
    Math.min(lastOf(times, now), isOwn ? own : Infinity),
  )
  const wakes = kings.findLast(([first]) => first <= now)
  const over = wakes && alone.find((time) => time > wakes[0])
  const relief = over === undefined ? Infinity : over + BREATHES.out
  return {
    snored,
    isAlone: alone.some((time) => lastOf([time], now) < SNORE_SECONDS),
    bounce: Math.max(0, ...thumps.map((time) => jolt(now - time, BOUNCE))),
    twitches: (nth, count) =>
      near
        .filter(({ turn }) => turn % Math.max(count, FEWEST) === nth)
        .reduce((most, { share }) => Math.max(most, share), 0),
    stirs(rank) {
      if (!wakes) return [0, 0]
      const last = wakes.length - 1
      const late = Math.min(EYE.most, rank * EYE.apart)
      const shuts = 1 - smooth((now - relief - late) / EYE.shuts)
      const openAt = (note: number) =>
        smooth((now - wakes[note]) / EYE.opens) * shuts
      return [openAt(Math.min(rank, last)), openAt(last)]
    },
  }
}
