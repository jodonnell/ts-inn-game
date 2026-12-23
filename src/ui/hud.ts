import type { Frame } from "@/src/render/frame"
import { dayReportOf, type DayReport } from "@/src/sim/report"
import { freeBedIn, isBedtime, isNight } from "@/src/sim/bedtime"
import { clockAt, playStepAt, stepsIn, type Clock } from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import { DIALOGUE, MASTER_BEDROOM } from "@/src/sim/dialogue"
import { doorTowards, roomsInView, shutDoorBetween } from "@/src/sim/doors"
import { interactionsOf, type TapTarget } from "@/src/sim/interaction"
import { jobsIn, type Job } from "@/src/sim/jobs"
import { litterIn } from "@/src/sim/litter"
import { billOf } from "@/src/sim/checkingOut"
import { sceneAt, sceneTexts } from "@/src/sim/scene"
import type { GameState, Guest, Player, Report } from "@/src/sim/state"
import {
  heardAt,
  isSaidBy,
  keyToGive,
  otherRoomFor,
  toldTo,
  type Told,
} from "@/src/sim/talking"
import type { LineId, SaidId } from "@/src/sim/dialogue"
import { shelvesIn } from "@/src/sim/towels"
import { middleOf, roomAt, type Rect, type World } from "@/src/sim/world"
import type { Pictures } from "./pictures"
import type {
  AboutGuest,
  CheckedOut,
  LongJob,
  OtherRoom,
  RoomName,
  TapHint,
  TextId,
  Undone,
} from "./words"

/** Someone in the inn. */
export type Person = Readonly<{ kind: "player" | "guest"; id: string }>

/**
 * A job that has had some work. How much of it changes all the time. Mud is left
 * out: it is gone so soon that its bars would only flash up along a trail.
 */
export type StartedJob = Omit<Job, "work" | "type"> &
  Readonly<{
    type: LongJob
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
const TEXT_IDS: readonly TextId[] = ["sick"]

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
  Readonly<{
    about: AboutGuest
    other: OtherRoom | null
    /** The phone that the guest is on, unless they are there. */
    phone?: Rect
  }>

/** What a guest's words say of them. */
const aboutOf = (
  { guestRooms }: World,
  guest: Guest,
  config: Config,
): AboutGuest => ({
  bill: billOf(guest, config),
  wrong: guest.wrong,
  room: guest.room === null ? "" : guestRooms[guest.room].keySlot.label,
})

/** The phone at the front desk, if a line comes out of it. */
const phoneOf = ({ phone }: World, line: LineId) =>
  phone && DIALOGUE[line].isByPhone ? { phone: areaOf(phone) } : {}

/**
 * What someone says over their head, since the step it began: a line of a
 * guest, or the answer a player gave, or something kind they said.
 */
export type SaidHud = Readonly<{
  by: Person
  since: number
  /** The shut door that it is heard through, if it is shouted behind one. */
  door?: Rect
  /** The phone that it comes out of, if who says it is on the phone. */
  phone?: Rect
}> &
  (
    | Readonly<{ line: LineId; about: AboutGuest }>
    | Readonly<{ choice: SaidId; other: OtherRoom | null }>
  )

/** The room a guest could have instead of theirs. */
const otherFor = (world: World, state: GameState): OtherRoom | null => {
  const room = otherRoomFor(world, state)
  return room === null ? null : { room: world.guestRooms[room].keySlot.label }
}

const toldFor = (
  world: World,
  state: GameState,
  viewer: Player,
  config: Config,
): ToldHud | null => {
  const told = toldTo(world, state, viewer.id, config)
  const guest = state.guests.find(({ id }) => id === viewer.talk?.guest)
  if (!told || !guest) return null
  const isOffered = told.choices.includes("offerOther")
  return {
    ...told,
    ...phoneOf(world, told.line),
    about: aboutOf(world, guest, config),
    other: isOffered ? otherFor(world, state) : null,
  }
}

const lineOf = ({ line, since }: NonNullable<Player["talk"]>) => ({
  line,
  since,
})

/**
 * What a player and the guest they talk to say, over their heads, for whoever
 * is in a room in view. On the phone, what the guest says is over that. A guest's reply to an answer is said from when it
 * begins, once the answer has been said. Another room offered can't be named
 * once the talk it was offered in is over, and isn't said then.
 */
const saidBy = (
  world: World,
  state: GameState,
  { id, place, talk, said }: Player,
  inView: readonly string[],
  config: Config,
): SaidHud[] => {
  const guest = state.guests.find((each) => each.id === talk?.guest)
  const about = guest && aboutOf(world, guest, config)
  const onPhone = talk && phoneOf(world, talk.line)
  const from = onPhone?.phone ? middleOf(onPhone.phone) : guest?.place
  const theirs: SaidHud[] =
    talk &&
    talk.since <= state.step &&
    guest &&
    about &&
    from &&
    inView.includes(roomAt(world, from))
      ? [
          {
            by: { kind: "guest", id: guest.id },
            ...{ ...lineOf(talk), ...onPhone, about },
          },
        ]
      : []
  if (!said || !inView.includes(roomAt(world, place))) return theirs
  const { choice, since } = said
  const isOffered = choice === "offerOther"
  // The talk it was given in: what comes of it is said once it has been, and
  // later talks later. Its answers have no others.
  const isSameTalk = talk?.since === since + config.replySteps
  const other = isOffered && isSameTalk ? otherFor(world, state) : null
  if (isOffered && other === null) return theirs
  return [...theirs, { by: { kind: "player", id }, choice, since, other }]
}

/** The door of a room that is first on the way to another. */
const firstDoorTo = (world: World, here: string, there: string) => {
  const first = doorTowards(world, here, [there])
  return world.rooms[here].doors.find(({ id }) => id === first)
}

/**
 * What a guest says with nobody talking to them, until it has been said: in a
 * room in view, or shouted or sung so that the viewer hears it through a shut door.
 */
const calledBy = (
  world: World,
  state: GameState,
  guest: Guest,
  viewer: Player,
  inView: readonly string[],
  config: Config,
): SaidHud[] => {
  const { id, says, place } = guest
  if (!says || isSaidBy(says, state.step, config)) return []
  const said: SaidHud = {
    by: { kind: "guest", id },
    ...says,
    about: aboutOf(world, guest, config),
  }
  const [here, there] = [viewer.place, place].map((at) => roomAt(world, at))
  if (inView.includes(there)) return [said]
  const { doors } = state
  // A song comes from further away, by the first door on the way.
  const door = DIALOGUE[says.line].sung
    ? firstDoorTo(world, here, there)
    : shutDoorBetween(world, doors, here, there)
  const heard = heardAt(world, doors, viewer.place, place, config, says.line)
  return door && heard > 0 ? [{ ...said, door: areaOf(door) }] : []
}

/** How long the news stays that a guest has checked out. */
const CHECKED_OUT_SECONDS = 6

const checkedOutFor = (
  { guestRooms }: World,
  { payments, step }: GameState,
  { stepsPerSecond }: Config,
): CheckedOut[] =>
  payments
    .filter(
      ({ paidAt }) => step < paidAt + CHECKED_OUT_SECONDS * stepsPerSecond,
    )
    .map(({ room, amount, stars }) => ({
      ...{ room: guestRooms[room].keySlot.label, amount, stars },
    }))

/** The report, with each room by what it is called. */
export type ReportHud = Omit<Report, "undone" | "binsLeft"> &
  Readonly<{ undone: readonly Undone[]; binsLeft: readonly RoomName[] }>

/** What is left undone, with each room by what it is called. */
const namedIn = (
  { guestRooms }: World,
  { undone, binsLeft }: Pick<Report, "undone" | "binsLeft">,
  { roomPrices }: Config,
) => {
  const nameOf = (room: string): RoomName => ({
    room: guestRooms[room].keySlot.label,
    isMaster: room === MASTER_BEDROOM,
  })
  return {
    undone: undone.map((room) => ({
      ...nameOf(room),
      price: roomPrices[room],
    })),
    binsLeft: binsLeft.map(nameOf),
  }
}

const reportFor = (
  world: World,
  { report }: GameState,
  { reads, inBed }: Player,
  config: Config,
): ReportHud | null =>
  reads === undefined ||
  inBed !== undefined ||
  report === null ||
  typeof report === "number"
    ? null
    : { ...report, ...namedIn(world, report, config) }

/** The report on the day, with each room by what it is called. */
export type DayReportHud = Pick<DayReport, "taken" | "takenInAll"> &
  Pick<ReportHud, "undone" | "binsLeft"> &
  Readonly<{ checkedOut: readonly CheckedOut[] }>

const dayReportFor = (
  world: World,
  state: GameState,
  { reads, inBed }: Player,
  config: Config,
): DayReportHud | null => {
  if (reads === undefined || inBed === undefined) return null
  const report = dayReportOf(world, state, inBed, config)
  return {
    ...{ ...report, ...namedIn(world, report, config) },
    checkedOut: report.checkedOut.map((each) => ({
      ...{ ...each, room: world.guestRooms[each.room].keySlot.label },
    })),
  }
}

/**
 * - reading: they have the report on the day open
 * - waiting: they are in bed, and somebody else isn't
 * - night: everybody is, and it goes by
 */
export type InBedHud = "reading" | "waiting" | "night"

const inBedFor = (
  state: GameState,
  { inBed, reads }: Player,
): InBedHud | null => {
  if (inBed === undefined) return null
  if (reads !== undefined) return "reading"
  return isNight(state) ? "night" : "waiting"
}

/** For how many minutes of the clock they are told that they can go to bed: 9 seconds. */
const TELLS_BEDTIME = 15

/** Whether one could go to bed since just now. */
const isLateNow = (state: GameState, config: Config) => {
  const before = { ...state, step: state.step - stepsIn(TELLS_BEDTIME, config) }
  return (
    state.playFrom !== null &&
    isBedtime(state, config) &&
    !isBedtime(before, config)
  )
}

/** Something that E would act on, which is marked where it is. */
export type Mark =
  | Readonly<{ kind: "guest"; id: string }>
  | Readonly<{
      kind:
        | "door"
        | "hook"
        | "litter"
        | "bin"
        | "rail"
        | "phone"
        | "shelves"
        | Job["type"]
      id: string
      area: Rect
    }>

const areaOf = ({ x, y, width, height }: Rect): Rect => ({
  x,
  y,
  width,
  height,
})

/**
 * What a tap would act on, if it is anything but what they hold. A guest to say
 * something kind to isn't marked, or a light would come on over all who pass by.
 */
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
    case "greet":
      return null
    case "putBack":
    case "leaveTowel": {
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
    case "hush":
    case "giveTowel":
      return { kind: "guest", id: tap.guest }
    case "takeTowel":
    case "returnTowel": {
      const [shelves] = shelvesIn(world, state, room, player, CONFIG)
      return { kind: "shelves", id: room, area: areaOf(shelves) }
    }
    case "goToBed": {
      const bed = freeBedIn(world, state, room)!
      return { kind: "bed", id: bed.kind, area: areaOf(bed) }
    }
    case "answerPhone":
      return { kind: "phone", id: "phone", area: areaOf(world.phone!) }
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
  /** Who has just checked out, for everybody wherever they are. */
  checkedOut: readonly CheckedOut[]
  /** The report on how it went, until they close it. */
  report: ReportHud | null
  /** The one on the day, for who has gone to bed, until they close it. */
  dayReport: DayReportHud | null
  /** What a tap and a hold would do, for the hint. Null while they work. */
  tap: TapHint | null
  hold: Job["type"] | null
  /** What the tap and the hold would act on. None while they work. */
  marks: readonly Mark[]
  /** The jobs in their room that have been started on, by anyone. */
  jobs: readonly StartedJob[]
  /**
   * What the guests in their room, or in one that an open door joins to it, say
   * to anyone, themselves too, and what is shouted behind a shut one.
   */
  saying: readonly SaidHud[]
  /** Everyone else in their room who is listening to a guest. */
  talking: readonly Person[]
  /** Everyone else in their room whose window is gone. */
  away: readonly Person[]
  /** Everyone else in their room who is in bed. */
  asleep: readonly Person[]
  /** Whether they are in bed themselves: then they see none of the rest but the clock. */
  inBed: InBedHud | null
  /** They are told that it is late enough to go to bed. */
  isLate: boolean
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
    case "answerPhone":
    case "takeTowel":
    case "returnTowel":
    case "giveTowel":
    case "leaveTowel":
    case "greet":
    case "hush":
    case "goToBed":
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
  const isInBed = player.inBed !== undefined
  // Nothing is said to who sleeps.
  const inView = isInBed ? [] : roomsInView(world, current.doors, map)
  const tapMark = tap && tapMarkOf(world, current, player, tap)
  return {
    clock: scene ? null : clock,
    scene,
    shout: isShouting(current, config),
    texts: textsFor(current, config),
    told: toldFor(world, current, player, config),
    checkedOut: checkedOutFor(world, current, config),
    report: reportFor(world, current, player, config),
    dayReport: dayReportFor(world, current, player, config),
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
    jobs: jobsIn(world, current, map, config).flatMap(
      ({ work, type, ...job }) =>
        work > 0 && type !== "mud"
          ? [{ ...job, type, isWorkedOn: work > (before.get(job.id) ?? 0) }]
          : [],
    ),
    saying: [
      ...current.players.flatMap((each) =>
        saidBy(world, current, each, inView, config),
      ),
      ...(isInBed ? [] : current.guests).flatMap((each) =>
        calledBy(world, current, each, player, inView, config),
      ),
    ],
    // Over the head of who gives an answer, it is said.
    talking: current.players.flatMap(({ id, place, talk, said }): Person[] =>
      talk && !said && id !== playerId && roomAt(world, place) === map
        ? [{ kind: "player", id }]
        : [],
    ),
    away: current.players.flatMap(({ id, place, away }): Person[] =>
      away && !scene && id !== playerId && roomAt(world, place) === map
        ? [{ kind: "player", id }]
        : [],
    ),
    asleep: current.players.flatMap(({ id, place, away, inBed }): Person[] =>
      inBed !== undefined &&
      !away &&
      id !== playerId &&
      roomAt(world, place) === map
        ? [{ kind: "player", id }]
        : [],
    ),
    inBed: inBedFor(current, player),
    isLate: !isInBed && isLateNow(current, config),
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
