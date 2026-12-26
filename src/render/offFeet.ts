import { MathUtils } from "three"
import {
  isAsleep,
  beforeUpset,
  isAtDesk,
  isInBed,
  isInSeat,
  isOffFeet,
  isRising,
  isSleepwalking,
  isUpset,
  wayToBed,
  wayToDesk,
} from "@/src/sim/beds"
import { isBarSeat } from "@/src/sim/bar"
import { waitedFor } from "@/src/sim/barWork"
import { BOB } from "@/src/sim/bob"
import type { Config } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import { isNapper } from "@/src/sim/naps"
import { isOnFloor } from "@/src/sim/onTheFloor"
import { seatWith } from "@/src/sim/seats"
import type { GameState, Guest } from "@/src/sim/state"
import { isAtWork } from "@/src/sim/stays"
import { roomAt } from "@/src/sim/world"
import { angered, appalled } from "./acting"
import { sipsAt } from "./barPoses"
import { outrageOf, STARTLED_SECONDS } from "./doing"
import { nearing, smooth } from "@/src/shared/render/easing"
import { secondsOf, type Frame } from "./frame"
import {
  asleepAt,
  COVERED,
  gettingOutOfBed,
  goingToBed,
  risingTo,
  sittingUpAt,
  TO_BED_SECONDS,
} from "./guestBed"
import { MAT_HEIGHT } from "./mats"
import { bedsIn, inBedAt, sleeperOf } from "./inBed"
import { mixLying, type Lying } from "./lying"
import {
  atDeskAt,
  inSeatAt,
  leavingSeat,
  sittingDown,
  sittingInSeat,
  standingUp,
  TO_DESK_SECONDS,
  type AtBar,
} from "./sitting"
import { isReadingAt, rhythmOf } from "./life"
import { turnBetween } from "./smoothing"
import { toSpace } from "@/src/shared/render/space"
import { groundAt } from "./stairs"
import type { Stance } from "@/src/shared/render/stance"
import type { Here } from "./stage"

/*
 * How people are drawn who are in bed, at a desk or in a seat, and as they get there
 * and up again: what they do there by themselves, and how they are about who walks in.
 */

/** A guest who is woken sits up in so many seconds, and lies down again in these. */
const SIT_UP = { up: 0.35, down: 1 }
/** Who wakes by themselves takes their time, and then to take up their phone. */
const SIT_UP_CALMLY = 1
const TAKE_PHONE = 0.6
/** Who sleeps on a mat or the floor has their hips so high above it, and lies down in so many seconds. */
const ON_MAT = 0.15
const TO_MAT_SECONDS = 0.7
/** Who is walked in on drops their phone, and is as angry as they get, in these. */
const DROP_PHONE = 0.15
const ANGER = { up: 0.12, down: 0.5 }
/** How long one shouts who lies or sits, in seconds, while they shake a fist. */
const SHOUTS = 2
/** How far round they look, and how fast, by its share in a second. */
const GLANCE = { most: 1.5, speed: 12 }

/** How someone was in the picture before, as far as they weren't on their feet. */
export type OffFeet = {
  /** They are in bed or on a chair, or get up, with no key in their hands. */
  isLying: boolean
  /** How they were drawn then. */
  lying: Stance | undefined
  /** They sit in the lobby, and have sat down. */
  isSeated: boolean
  /** They sit at their desk, and have sat down. */
  isWorking: boolean
  /** They have lain down so far that the quilt is over them. */
  isUnderQuilt: boolean
  /** How far a guest has sat up in bed, from 0 to 1. */
  isUp: number
  /** How far one who is awake there or sits has taken up their phone, from 0 to 1. */
  reads: number
  /** How angry one who lies or sits is at who walked in, from 0 to 1, */
  anger: number
  /** and which way they look for that. */
  glance: number
  /** How appalled one who sits is at the children who run past, from 0 to 1. */
  shock: number
  /** How they were drawn last, if they were on their feet. */
  stood: Lying | undefined
  /** Which way they were drawn last, if they weren't. */
  lay: number
  /** A guest who was seen as they lay or sat down: from when, and how they stood. */
  goesDown: Readonly<{ since: number; from: Lying }> | undefined
}

export const onFeet = (): OffFeet => ({
  ...{ isLying: false, lying: undefined, lay: 0 },
  ...{ isSeated: false, isWorking: false, isUnderQuilt: false },
  ...{ isUp: 0, reads: 0, anger: 0, glance: 0, shock: 0 },
  ...{ stood: undefined, goesDown: undefined },
})

/** How a guest sits in the bar, by how long they have waited or whether they drink. */
const atBarOf = (
  guest: Guest,
  step: number,
  seconds: number,
  config: Config,
): AtBar => {
  const { patience, drumsAfter } = config.bar
  const isWaiting = guest.bar?.wants !== undefined
  const drinks = guest.bar?.until !== undefined
  return {
    drums:
      isWaiting &&
      100 * waitedFor(guest, step, config) >= drumsAfter * patience.tended,
    sleeps: guest.bar?.asleep === true,
    sips: drinks ? sipsAt(guest.id, seconds) : 0,
  }
}

/** The picture's time, and how many seconds have passed since the one before. */
type Passing = Readonly<{ seconds: number; passed: number; isCalm: boolean }>

/** Whether a guest has their phone in their hand, rather than put away. */
export const isPhoneSeen = ({ isUnderQuilt, isSeated, isUp, reads }: OffFeet) =>
  (isUnderQuilt && Math.min(isUp, reads) > 0.5) || (isSeated && reads > 0.5)

/**
 * Has people lie down, sit and get up. It gives how they do, or nothing while they
 * are on their feet, and has to be asked for every picture.
 */
export const createRest = (here: Here, config: Config) => {
  const beds = bedsIn(here.world, config)
  /** The seat that a guest sits in, or gets up from. */
  const seatOf = (guest: Guest) =>
    isInSeat(guest) ? seatWith(here.world, guest.seat) : undefined
  /** The player of this id, if they have fallen asleep on the floor. */
  const onFloorIn = ({ players }: GameState, id: string) =>
    players.find(
      (player) => player.id === id && isOnFloor(here.world, player, config),
    )
  /** How someone is who is in bed or on a chair, or gets up from there. */
  const lyingOf = (
    id: string,
    /** Null for anybody but a guest */
    guest: Guest | null,
    frame: Frame,
    /** How far they have sat up, and taken up their phone, if they are a guest. */
    { isUp, reads }: OffFeet,
    isCalm: boolean,
  ) => {
    const { current, alpha } = frame
    if (guest) {
      if (!isOffFeet(guest)) return null
      const { place, says } = guest
      const seconds = secondsOf(frame, config)
      const moment = { seconds, isCalm }
      if (isAtDesk(guest)) return atDeskAt(place, moment, config)
      const seat = seatOf(guest)
      const works = isAtWork(guest)
      if (seat) {
        const bar = isBarSeat(here.world, seat.id)
          ? atBarOf(guest, current.step, seconds, config)
          : undefined
        return inSeatAt(seat, { reads, works, bar }, moment, config)
      }
      const { lying } = asleepAt(place, moment, config)
      if (isUp === 0) return lying
      // They shake a fist only at who they shout at, and not as they thank somebody.
      const since =
        says && DIALOGUE[says.line].isShouted
          ? seconds - says.since / config.stepsPerSecond
          : Infinity
      const up = sittingUpAt(place, { since, reads }, moment, config)
      return risingTo(lying, up.lying, isUp)
    }
    const player = onFloorIn(current, id)
    if (player) {
      const moment = { seconds: secondsOf(frame, config), isCalm }
      return asleepAt(player.place, moment, config).lying
    }
    const bed = beds.find((each) => sleeperOf(each, current)?.id === id)
    return bed ? inBedAt(bed, current, alpha, isCalm, config)?.lying : null
  }

  /** Who lies on a mat or on the floor does so as in a bed, but lower. */
  const lowered = (lying: ReturnType<typeof lyingOf>, floor: number | null) =>
    lying && floor !== null
      ? { ...lying, hip: { ...lying.hip, y: floor + ON_MAT } }
      : lying

  /** How far a guest has got up, from 0 to 1: with reduced motion, all at once. */
  const risenBy = (guest: Guest, alpha: number, isCalm: boolean) => {
    const doing = beforeUpset(guest.doing)
    if (!isRising(doing)) return 0
    // The step after the last of these, they stand. Who is angry is held up.
    const gone = isUpset(guest.doing) ? 0 : alpha
    const share = (doing.rises - 1 + gone) / (config.riseSteps - 1)
    return isCalm ? 1 : Math.max(0, share)
  }
  /** A guest who gets up from how they lay or sat, to stand beside there. */
  const risingFrom = (
    from: Lying,
    guest: Guest,
    { doors }: GameState,
    share: number,
    moment: Parameters<typeof gettingOutOfBed>[3],
  ) => {
    const seat = seatOf(guest)
    if (seat) return leavingSeat(seat, from, share, config)
    const room = roomAt(here.world, guest.place)
    const isFromDesk = isAtDesk(guest)
    const way = isFromDesk
      ? wayToDesk(here.world, room)
      : wayToBed(here.world, doors, room, guest.place, config)
    if (!way) return from
    const beside = toSpace(way.beside, 0, config)
    return isFromDesk
      ? standingUp(from, beside, share)
      : gettingOutOfBed(from, beside, share, moment)
  }

  /** Has a guest in bed sit up while they are awake, and take up their phone. */
  const sitUp = (
    was: OffFeet,
    guest: Guest | null,
    { seconds, passed, isCalm }: Passing,
    /** Whether they sit in the circle of a séance, where nobody reads. */
    isInCircle: boolean,
  ) => {
    if (guest && isInSeat(guest)) {
      const reads =
        was.isSeated &&
        !isInCircle &&
        !isAtWork(guest) &&
        guest.cup === undefined &&
        !isBarSeat(here.world, guest.seat) &&
        !isRising(guest.doing) &&
        isReadingAt(rhythmOf(guest.id), seconds)
      const over = isCalm ? 0 : TAKE_PHONE
      was.reads = nearing(was.reads, reads ? 1 : 0, passed, over)
      return
    }
    if (!guest || !isInBed(guest)) {
      was.isUp = was.reads = 0
      return
    }
    const isReading = guest.doing === "reading"
    const isAwake = !isAsleep(guest) && !isSleepwalking(guest.doing)
    if (isAwake) {
      const takes = isUpset(guest.doing) ? DROP_PHONE : TAKE_PHONE
      const over = isCalm || was.isUp === 0 ? 0 : takes
      was.reads = nearing(was.reads, isReading ? 1 : 0, passed, over)
    }
    const up = isReading ? SIT_UP_CALMLY : SIT_UP.up
    const over = isCalm ? 0 : isAwake ? up : SIT_UP.down
    was.isUp = nearing(was.isUp, isAwake ? 1 : 0, passed, over)
  }
  /** Has a guest who lies or sits be angry at who walked in on them. */
  const beAngry = (
    was: OffFeet,
    guest: Guest,
    lying: Lying,
    { current, alpha }: Frame,
    { seconds, passed, isCalm }: Passing,
  ): Lying => {
    const outrage = outrageOf(here.world, current, guest, config)
    const { towards, since = Infinity, isStart } = outrage ?? {}
    const later = since + alpha / config.stepsPerSecond
    if (towards) {
      const { hip, turn } = lying
      const { x, z } = toSpace(towards, 0, config)
      const round = turnBetween(turn, Math.atan2(x - hip.x, z - hip.z))
      const wanted = MathUtils.clamp(round, -GLANCE.most, GLANCE.most)
      // From one side to the other by the front, not through their back
      was.glance =
        was.anger === 0
          ? wanted
          : MathUtils.damp(was.glance, wanted, GLANCE.speed, passed)
    }
    const over = isCalm ? 0 : outrage ? ANGER.up : ANGER.down
    was.anger = nearing(was.anger, outrage ? 1 : 0, passed, over)
    if (was.anger === 0) return lying
    const starts =
      isStart && !isCalm
        ? smooth(later / 0.12) * smooth((STARTLED_SECONDS - later) / 0.2)
        : 0
    const from = isStart ? STARTLED_SECONDS - 0.2 : 0
    const shouts =
      smooth((later - from) / 0.2) * smooth((from + SHOUTS - later) / 0.3)
    const anger = {
      ...{ share: was.anger, starts, shouts, turn: was.glance },
      // In bed, that would roll them over.
      twists: lying.tip === 0,
    }
    const moment = { seconds, isCalm }
    return { ...lying, stance: angered(lying.stance, anger, moment) }
  }

  return (
    was: OffFeet,
    {
      id,
      guest,
      frame,
      stand,
      isAppalled,
      passed,
      beat,
      isCalm,
    }: Readonly<{
      id: string
      /** Null for anybody but a guest */
      guest: Guest | null
      frame: Frame
      /** How they would be on their feet. */
      stand: Lying
      /** Children run past them. */
      isAppalled: boolean
      /** How many seconds have passed since the picture before. */
      passed: number
      /** How many seconds ahead of others they are. */
      beat: number
      isCalm: boolean
    }>,
  ): Lying | undefined => {
    const seconds = secondsOf(frame, config)
    const passing = { seconds, passed, isCalm }
    const { seance } = frame.current
    const isInCircle =
      seance?.circle.some((each) => each.guest === guest?.id) ?? false
    sitUp(was, guest, passing, isInCircle)
    const isOnMat = isNapper(id)
    const fallen = guest ? undefined : onFloorIn(frame.current, id)
    const isFallen = id === BOB || fallen !== undefined
    const ground = fallen ? groundAt(here.world, fallen.place, config) : 0
    const floor = isOnMat ? MAT_HEIGHT : isFallen ? ground : null
    const down = lowered(lyingOf(id, guest, frame, was, isCalm), floor)
    const appals = isCalm ? 0 : ANGER.up
    was.shock = nearing(was.shock, down && isAppalled ? 1 : 0, passed, appals)
    if (!down) {
      was.stood = stand
      was.goesDown = was.lying = undefined
      was.anger = was.lay = 0
      was.isLying = was.isUnderQuilt = was.isSeated = was.isWorking = false
      return undefined
    }

    if ((guest || isFallen) && !was.isLying && was.stood) {
      // It goes on from the picture before, if there was one.
      was.goesDown = { since: seconds - passed, from: was.stood }
    }
    const { goesDown } = was
    const isDesk = guest !== null && isAtDesk(guest)
    const seat = guest ? seatOf(guest) : undefined
    const risen = guest ? risenBy(guest, frame.alpha, isCalm) : 0
    const isLow = floor !== null
    const takes = isLow
      ? TO_MAT_SECONDS
      : isDesk || seat
        ? TO_DESK_SECONDS
        : TO_BED_SECONDS
    const share = goesDown && !isCalm ? (seconds - goesDown.since) / takes : 1
    const moment = { seconds, isCalm }
    const onTheWay = (): Lying => {
      if (guest && risen > 0)
        return risingFrom(down, guest, frame.current, risen, moment)
      if (!goesDown || share >= 1) return down
      if (isLow) return mixLying(goesDown.from, down, smooth(share))
      if (isDesk) return sittingDown(goesDown.from, down, share)
      if (seat) return sittingInSeat(seat, goesDown.from, down, share)
      return goingToBed(goesDown.from, down, share, moment)
    }
    const calm = onTheWay()
    const angry = guest ? beAngry(was, guest, calm, frame, passing) : calm
    const shocked = { seconds: seconds + beat, isCalm }
    const lying = {
      ...angry,
      stance: appalled(angry.stance, was.shock, shocked),
    }
    was.isLying = true
    was.lying = lying.stance
    was.lay = lying.turn
    was.isUnderQuilt = !isDesk && !seat && Math.min(share, 1 - risen) >= COVERED
    const isDown = share >= 1 && !isRising(beforeUpset(guest?.doing))
    was.isSeated = seat !== undefined && isDown
    was.isWorking = isDesk && isDown
    return lying
  }
}
