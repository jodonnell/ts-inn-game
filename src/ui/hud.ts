import type { Frame } from "@/src/render/frame"
import { clockAt, playStepAt, type Clock } from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import { MASTER_BEDROOM } from "@/src/sim/dialogue"
import { interactionsOf, type TapTarget } from "@/src/sim/interaction"
import { jobsIn, type Job } from "@/src/sim/jobs"
import { litterIn } from "@/src/sim/litter"
import { sceneAt, sceneTexts } from "@/src/sim/scene"
import type { GameState, Player, Report } from "@/src/sim/state"
import {
  gotBackBy,
  keyToGive,
  otherRoomFor,
  paidBy,
  toldTo,
  type Told,
} from "@/src/sim/talking"
import { roomAt, type Rect, type World } from "@/src/sim/world"
import type { Pictures } from "./pictures"
import type { AboutGuest, OtherRoom, TapHint, TextId, Undone } from "./words"

/** Someone in the inn. */
export type Person = Readonly<{ kind: "player" | "guest"; id: string }>

/** A job that has had some work. How much of it changes all the time. */
export type StartedJob = Omit<Job, "work"> &
  Readonly<{
    /** Otherwise the work is slowly being lost. */
    isWorkedOn: boolean
  }>

/**
 * - on: nobody has asked to skip it
 * - waiting: this player has asked, and waits for the others
 * - waitedFor: someone else has asked, and waits for this player
 */
export type SceneHud = "on" | "waiting" | "waitedFor"

const sceneFor = (
  { players, playFrom }: GameState,
  viewer: Player,
): SceneHud | null => {
  if (playFrom !== null) return null
  if (viewer.skips) return "waiting"
  return players.some(({ skips }) => skips) ? "waitedFor" : "on"
}

/** How long the manager's shout stays, from when it is heard: to read it twice. */
const SHOUT_SECONDS = 2.6

const isShouting = (state: GameState, config: Config) => {
  const now = sceneAt(state, 0, config)
  if (now?.part === "shout") return true
  // It stays a little into the next part.
  const { steps } = config.scene
  return (
    now?.part === "texts" &&
    now.seconds + steps.shout / config.stepsPerSecond < SHOUT_SECONDS
  )
}

/** The texts of the staff in the order they come. */
const TEXT_IDS: readonly TextId[] = ["sick", "quits"]

export type TextsHud = Readonly<{
  /** Those that are there. */
  come: readonly TextId[]
  /** They fade out, as the manager gets up. */
  isLeaving: boolean
}>

/** How long they still are there to fade: a little longer than ui.css takes. */
const LEAVING_SECONDS = 0.35

const textsFor = (state: GameState, config: Config): TextsHud | null => {
  const now = sceneAt(state, 0, config)
  if (!now) return null
  const isLeaving = now.part === "getUp"
  if (isLeaving && now.seconds > LEAVING_SECONDS) return null
  const at = sceneTexts(config)
  const come = TEXT_IDS.filter((_, i) => at[i] <= state.step)
  return come.length > 0 ? { come, isLeaving } : null
}

/** What a guest tells a player, and all there is to say about it. */
export type ToldHud = Told &
  Readonly<{ about: AboutGuest; other: OtherRoom | null }>

const toldFor = (
  world: World,
  state: GameState,
  viewer: Player,
  { roomPrices }: Config,
): ToldHud | null => {
  const told = toldTo(world, state, viewer.id)
  const guest = state.guests.find(({ id }) => id === viewer.talk?.guest)
  if (!told || !guest) return null
  const { payments } = state
  const paid = paidBy(payments, guest.id)
  const gotBack = gotBackBy(payments, guest.id)
  const isOffered = told.choices.includes("offerOther")
  const room = isOffered ? otherRoomFor(world, state) : null
  return {
    ...told,
    about: { paid, gotBack, wrong: guest.wrong },
    other:
      room === null
        ? null
        : {
            room: world.guestRooms[room].keySlot.label,
            back: paid - roomPrices[room],
          },
  }
}

/** The report, with each room by what it is called. */
export type ReportHud = Omit<Report, "undone"> &
  Readonly<{ undone: readonly Undone[] }>

const reportFor = (
  { guestRooms }: World,
  { report }: GameState,
  { reads }: Player,
  { roomPrices }: Config,
): ReportHud | null => {
  if (reads === undefined || report === null || typeof report === "number") {
    return null
  }
  const undone = report.undone.map((room) => ({
    room: guestRooms[room].keySlot.label,
    isMaster: room === MASTER_BEDROOM,
    price: roomPrices[room],
  }))
  return { ...report, undone }
}

/** Something that E would act on, which is marked where it is. */
export type Mark =
  | Readonly<{ kind: "guest"; id: string }>
  | Readonly<{
      kind: "door" | "hook" | "litter" | "bin" | "rail" | Job["type"]
      id: string
      area: Rect
    }>

const areaOf = ({ x, y, width, height }: Rect): Rect => ({
  x,
  y,
  width,
  height,
})

/** What a tap would act on, if it is anything but what they hold. */
const tapMarkOf = (
  world: World,
  state: GameState,
  player: Player,
  tap: TapTarget,
): Mark | null => {
  const room = roomAt(world, player.place)
  const here = world.rooms[room]
  switch (tap.kind) {
    case "putDown":
      return null
    case "putBack": {
      const bed = here.fixtures.find(({ id }) => id === tap.bed)!
      return { kind: "bed", id: bed.id, area: areaOf(bed) }
    }
    case "throwAway":
    case "binFull":
    case "takeOut":
      return {
        ...{ kind: "bin", id: tap.room },
        area: areaOf(world.rooms[tap.room].bin!),
      }
    case "dump":
      return { kind: "bin", id: room, area: areaOf(here.dumpster!) }
    case "hangBack":
      return { kind: "rail", id: room, area: areaOf(here.rail!) }
    case "talk":
      return { kind: "guest", id: tap.guest }
    case "door": {
      const door = here.doors.find(({ id }) => id === tap.door)!
      return { kind: "door", id: door.id, area: door }
    }
    // Where it lies now
    case "pickUp": {
      const lying = litterIn(world, state, room)
      const thing = lying.find(({ id }) => id === tap.id)!
      return { kind: "litter", id: thing.id, area: thing }
    }
    default:
      return {
        kind: "hook",
        id: tap.room,
        area: world.guestRooms[tap.room].keySlot,
      }
  }
}

/**
 * All that is shown over the game for one player, but for where it is and how
 * far jobs are: those change all the time, and this only now and then.
 */
export type Hud = Readonly<{
  /** It is null in the opening scene, which nothing is shown over. */
  clock: Omit<Clock, "night"> | null
  /** The opening scene, or null once play has begun. */
  scene: SceneHud | null
  /** Whether the manager in bed shouts now, or just has. */
  shout: boolean
  /** What the staff have texted, or null when nothing of it is shown. */
  texts: TextsHud | null
  /** What they are being told, and can answer. */
  told: ToldHud | null
  /** The report on how it went, until they close it. */
  report: ReportHud | null
  /** What a tap and a hold would do, for the hint. Null while they work. */
  tap: TapHint | null
  hold: Job["type"] | null
  /** What the tap and the hold would act on. None while they work. */
  marks: readonly Mark[]
  /** The jobs in their room that have been started on, by anyone. */
  jobs: readonly StartedJob[]
  /** Everyone else in their room who is in a conversation. */
  talking: readonly Person[]
  /** Everyone else in their room whose window is gone. */
  away: readonly Person[]
}>

const hintFor = (
  world: World,
  state: GameState,
  player: Player,
  tap: TapTarget,
): TapHint => {
  const named = (room: string) => ({
    room: world.guestRooms[room].keySlot.label,
    isMaster: room === MASTER_BEDROOM,
  })
  switch (tap.kind) {
    case "talk": {
      const room = keyToGive(state, player.id, tap.guest)
      return room === null
        ? { kind: "talk" }
        : { kind: "giveKey", ...named(room) }
    }
    case "door":
      return { kind: tap.opens ? "openDoor" : "closeDoor" }
    case "pickUp": {
      const lying = litterIn(world, state, roomAt(world, player.place))
      const { kind } = lying.find(({ id }) => id === tap.id)!
      return { kind: "pickUp", thing: kind }
    }
    case "putDown":
      return { kind: tap.kind, thing: tap.thing }
    case "putBack":
      return { kind: tap.kind, thing: tap.thing }
    case "throwAway":
      return { kind: tap.kind, thing: tap.thing }
    case "binFull":
    case "takeOut":
    case "dump":
    case "hangBack":
      return { kind: tap.kind }
    default:
      return { kind: tap.kind, ...named(tap.room) }
  }
}

/** It is null for someone who isn't in the game. */
export const hudOf = (
  world: World,
  { previous, current }: Frame,
  playerId: string,
  config: Config,
): Hud | null => {
  const player = current.players.find(({ id }) => id === playerId)
  if (!player) return null
  const map = roomAt(world, player.place)
  const { tap, hold } = interactionsOf(world, current, player, config)
  const isWorking = hold !== null && player.workIn === 0
  const { night: _, ...clock } = clockAt(playStepAt(current), config)
  void _
  const before = new Map(
    jobsIn(world, previous, map, config).map(({ id, work }) => [id, work]),
  )
  const scene = sceneFor(current, player)
  const tapMark = tap && tapMarkOf(world, current, player, tap)
  return {
    clock: scene ? null : clock,
    scene,
    shout: isShouting(current, config),
    texts: textsFor(current, config),
    told: toldFor(world, current, player, config),
    report: reportFor(world, current, player, config),
    tap: tap && !isWorking ? hintFor(world, current, player, tap) : null,
    hold: hold && !isWorking ? hold.type : null,
    marks: isWorking
      ? []
      : [
          ...(tapMark ? [tapMark] : []),
          // Once, if the tap is at the same thing
          ...(hold && !(tapMark?.kind === hold.type && tapMark.id === hold.id)
            ? [{ kind: hold.type, id: hold.id, area: areaOf(hold) }]
            : []),
        ],
    jobs: jobsIn(world, current, map, config)
      .filter(({ work }) => work > 0)
      .map(({ work, ...job }) => ({
        ...job,
        isWorkedOn: work > (before.get(job.id) ?? 0),
      })),
    talking: current.players.flatMap(({ id, place, talk }): Person[] =>
      talk && id !== playerId && roomAt(world, place) === map
        ? [
            { kind: "player", id },
            { kind: "guest", id: talk.guest },
          ]
        : [],
    ),
    away: current.players.flatMap(({ id, place, away }): Person[] =>
      away && !scene && id !== playerId && roomAt(world, place) === map
        ? [{ kind: "player", id }]
        : [],
    ),
  }
}

/**
 * What to show over the last picture. It is the same object for as long as it
 * says the same, so React has nothing to do for most pictures.
 */
export const createHud = (
  world: World,
  pictures: Pictures,
  playerId: string,
): (() => Hud | null) => {
  let seen: GameState | undefined
  let hud: Hud | null = null
  return () => {
    const frame = pictures.latest()?.frame
    if (frame?.current === seen) return hud
    seen = frame?.current
    const next = frame ? hudOf(world, frame, playerId, CONFIG) : null
    if (JSON.stringify(next) !== JSON.stringify(hud)) hud = next
    return hud
  }
}
