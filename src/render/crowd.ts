import { isHeardSinging } from "@/src/sim/choir"
import {
  Group,
  MathUtils,
  Vector3,
  type Object3D,
  type SkinnedMesh,
} from "three"
import type { Config } from "@/src/sim/config"
import type {
  GameState,
  Guest,
  KeyHolder,
  Player,
  Person,
} from "@/src/sim/state"
import { isInBothHands } from "@/src/sim/litter"
import { isOffFeet } from "@/src/sim/beds"
import { isOut } from "@/src/sim/outings"
import { DIALOGUE } from "@/src/sim/dialogue"
import { isAtWork } from "@/src/sim/stays"
import { roomAt, type Place } from "@/src/sim/world"
import { createActor, TRAY_AT, type Reach } from "./acting"
import { glassesOf } from "@/src/sim/barWork"
import { createCamera } from "@/src/shared/render/camera"
import {
  placeCup,
  showCarried,
  withCarried,
  withNothing,
  type Carrying,
} from "./carrying"
import { carryingSide, deedOf, type Who } from "./doing"
import { nearing, smooth } from "@/src/shared/render/easing"
import { createFigurePool, type Equipped, type MakeProps } from "./figurePool"
import type { Figure } from "@/src/shared/render/figures"
import { secondsOf, type Frame } from "./frame"
import { createHandings, hookOf, reachedOut, type Handing } from "./handing"
import { layDown, upright } from "./lying"
import { createLife, rhythmOf } from "./life"
import { withCart } from "./holding"
import { hasCart } from "@/src/sim/cart"
import { createMoving, face, startingAt, type Moving } from "./moving"
import { createRest, isPhoneSeen, onFeet, type OffFeet } from "./offFeet"
import { TURN_SECONDS } from "./feelings"
import { toolAt } from "./poses"
import { placeBetween } from "./smoothing"
import { toSpace, type SpacePoint } from "@/src/shared/render/space"
import { groundAt, toStanding } from "./stairs"
import {
  SIDES,
  signOf,
  type Side,
  type Stance,
} from "@/src/shared/render/stance"
import { singing, swayAt, swayed, type Sway } from "./swaying"
import { CHEF, LYLE } from "@/src/sim/hiring"
import { SALLY } from "@/src/sim/housework"
import { timeOf } from "@/src/sim/clock"
import { isPerkedUp } from "@/src/sim/pickMeUp"
import { VALUER } from "@/src/sim/valuer"
import { visitorAt } from "@/src/sim/visitor"
import { hookWith } from "@/src/sim/wrongHook"
import { VISITOR } from "@/src/sim/ending"
import { INSPECTOR } from "@/src/sim/inspector"
import type { Here } from "./stage"

/*
 * Everyone in the inn, as they are drawn: where they are, which way they face,
 * and what they do with their hands and feet.
 */

/** A key is put into the other hand in this many seconds. */
const HAND_OVER = 0.18

/**
 * Where a key is from the hand that holds it by its ring: a little under it and
 * to the left on the screen, clear of the head, and in front of it.
 */
const IN_HAND = createCamera()
  .position.clone()
  .setLength(0.12)
  .add({ x: -0.075, y: -0.05, z: 0.075 })

/** Where a key is that someone holds, once their joints have been worked out. */
export const keyIn = (figure: Figure, side: Side, to: Vector3) =>
  figure.handAt(side, to).add(IN_HAND)

/** Who is old bends over as they walk off, and stands up again, in so many seconds. */
const BEND = 0.6

/** From how far up on they have pushed the quilt down. */
const UNCOVERED = 0.15

/** Someone as they are drawn. */
type Member = {
  /** Which figures theirs is one of: those of a player's look, or the guests'. */
  look: number
  figure: Equipped
  actor: ReturnType<typeof createActor>
  moving: Moving
  isWalking: boolean
  offFeet: OffFeet
  carrying: Carrying
  /** A key they have is in their hand, and not put away. */
  isKeyOut: boolean
  /** How far one who is old walks bent over, from 0 to 1. */
  bends: number
  live: ReturnType<typeof createLife>
  /** How far their key is from the left hand to the right, from 0 to 1. */
  inRight: number
}

export type Crowd = Readonly<{
  /** Everyone who is in the game. */
  group: Group
  /** Figures that nobody uses yet. */
  spares: Group
  /** Shows those in these rooms, for the player with this id. */
  show: (
    frame: Frame,
    playerId: string,
    maps: readonly string[],
    reducedMotion: boolean,
  ) => void
  /** A key that changes hands now, and which of the two walk. */
  passingOf: (
    room: string,
  ) => (Handing & Readonly<{ walking: readonly boolean[] }>) | null
  /**
   * Where the key is that someone has in their hand who can be seen, or null: or
   * would be, as what else they carry is held by it.
   */
  keyOf: (who: Who) => Vector3 | null
  /** Where a tray is that somebody holds who can be seen, and which way they face. */
  trayOf: (who: Who) => Readonly<{ at: Vector3; heading: number }> | null
  /** The same for whatever they carry, also if they have put their key away. */
  handOf: (who: Who) => Vector3 | null
  /** Where a hand of somebody is, the right one if no other is asked for, as for the handset of a phone, and which way they face. */
  handsetOf: (
    who: Person,
    side?: Side,
  ) => Readonly<{ at: Vector3; heading: number }> | null
  /** Where a player is drawn who can be seen, and which way they face. */
  pusherOf: (
    id: string,
  ) => Readonly<{ x: number; z: number; heading: number }> | null
  /** Where everybody is drawn who can be seen on their feet, and whether they walk. */
  feet: () => readonly Readonly<{ x: number; z: number; isWalking: boolean }>[]
  /** Where the feet of a guest with this id are drawn, or null if they aren't seen on them. */
  standingAt: (id: string) => SpacePoint | null
  /**
   * Whether the quilt lies over a guest with this id who sleeps, or is down to
   * the lap of one who sits up in bed, as they are drawn, or neither.
   */
  underQuilt: (id: string) => "asleep" | "sittingUp" | null
  /** The joint of the neck of a guest with this id, for what they wear, if they are seen. */
  headOf: (id: string) => Object3D | null
  /** Whether a guest with this id is drawn as they sit and work at their desk. */
  isWorking: (id: string) => boolean
  dispose: () => void
}>

/** Someone old, who walks bent over so far and looks up from there. */
const bentBy = (share: number, stance: Stance): Stance => {
  const { body, head } = stance
  return {
    ...stance,
    body: { ...body, lean: body.lean + 0.2 * share },
    head: { ...head, nod: head.nod - 0.12 * share },
  }
}

type Spot = Readonly<{ x: number; z: number }>
/** Where spots of the room are in the own space of who stands here and faces this way. */
const ownSpaceOf = ({ x, z }: Spot, heading: number) => {
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)]
  return (spot: Spot): Spot => {
    const [east, south] = [spot.x - x, spot.z - z]
    return { x: east * cos - south * sin, z: east * sin + south * cos }
  }
}

/** What someone who takes or gives a key reaches for: since when, and where that is. */
type Reaching = Readonly<{ since: number; isHook: boolean; at: SpacePoint }>
/** How they do so with this hand. */
const reachWith = (
  side: Side,
  { since, isHook, at }: Reaching,
  ownSpot: (spot: Spot) => Spot,
  seconds: number,
): Reach => {
  const { x, z } = ownSpot(at)
  return {
    side,
    share: reachedOut(seconds - since),
    // Two meet halfway.
    spot: isHook
      ? { x, y: at.y, z }
      : { x: x / 2 + 0.06 * signOf(side), y: at.y, z: z / 2 },
  }
}

const isSinging = ({ says }: Guest) =>
  says !== undefined && DIALOGUE[says.line].sung !== undefined

/**
 * Someone who holds themselves like this, with all that goes on top of whatever they do.
 * Each goes by what the ones before it made of them.
 */
const withHabits = (
  { bends, carrying }: Member,
  stance: Stance,
  {
    sway,
    isSinging,
    seconds,
  }: Readonly<{ sway: Sway | null; isSinging: boolean; seconds: number }>,
): Stance => {
  const bent = bentBy(smooth(bends), stance)
  const laden = withCarried(bent, carrying)
  const swaying = sway ? swayed(laden, sway) : laden
  return isSinging ? singing(swaying, seconds) : swaying
}

/** Someone who is to be shown, and in which picture. */
type Showing = Readonly<{
  who: Who
  person: Player | Guest
  /** Where they were in the state before, if they go on from there. */
  before: Place | undefined
  frame: Frame
  /** How far they are on their way. */
  along: number
  /** What they walk by themselves, if it isn't all that moves them. */
  ownWay: Frame["ownWay"]
  /** The rooms that are drawn. */
  maps: readonly string[]
  isCalm: boolean
}>

/** Who has reserved a room has their key as a guest would. */
const nameOf = ({ kind, id }: Who) =>
  `${kind === "visitor" ? "guest" : kind} ${id}`

export const createCrowd = (
  here: Here,
  make: MakeProps,
  config: Config,
): Crowd => {
  const group = new Group()
  const pool = createFigurePool(make)
  const members = new Map<string, Member>()

  const join = (
    who: Who,
    person: Player | Guest | Readonly<{ place: Place }>,
    seen: Moving["seen"],
  ): Member => {
    const taken = [...members.values()].map(({ look }) => look)
    const isPlumber = "plumber" in person && person.plumber !== undefined
    const look = pool.lookFor(who, taken, isPlumber)
    const figure = pool.take(look, who.id)
    group.add(figure.mesh)
    const member: Member = {
      ...{ look, figure, actor: createActor(), moving: startingAt(seen) },
      ...{ isWalking: false, isKeyOut: false },
      offFeet: onFeet(),
      bends: 0,
      live: createLife(rhythmOf(who.id)),
      carrying: withNothing(),
      inRight: 0,
    }
    members.set(nameOf(who), member)
    return member
  }

  const moving = createMoving(here, config)
  const rest = createRest(here, config)
  const handings = createHandings()
  /** Keys that change hands now. */
  let passing: readonly Handing[] = []

  /** What someone in a room who takes or gives a key reaches for there. */
  const reachesFor = (
    state: GameState,
    who: Who,
    room: string,
  ): Reaching | null => {
    const isWho = (holder: KeyHolder) =>
      holder !== "rack" && nameOf(holder) === nameOf(who)
    const handing = passing.find(({ from, to }) => isWho(from) || isWho(to))
    if (!handing) return null
    const { from, to, since } = handing
    const other = isWho(from) ? to : from
    if (other === "rack") {
      const { keySlot } = here.world.guestRooms[hookWith(state, handing.room)]
      if (keySlot.room !== room) return null
      return { since, isHook: true, at: hookOf(keySlot, config) }
    }
    const people = other.kind === "player" ? state.players : state.guests
    const place =
      other.id === VISITOR
        ? visitorAt(here.world, state, config)?.place
        : people.find(({ id }) => id === other.id)?.place
    // As high as hands are held out
    if (!place || roomAt(here.world, place) !== room) return null
    return {
      since,
      isHook: false,
      at: toStanding(here.world, place, 0.82, config),
    }
  }

  const showPerson = ({
    who,
    person,
    before,
    frame,
    along,
    ownWay,
    maps,
    isCalm,
  }: Showing) => {
    const { current } = frame
    const { place } = person
    const walks = ownWay ?? { previous: before ?? place, current: place }
    const inRoom = roomAt(here.world, place)
    const reached = { ...walks.current, room: inRoom }
    const first = {
      ...walks.previous,
      room: roomAt(here.world, before ?? place),
    }
    const member = members.get(nameOf(who)) ?? join(who, person, first)
    const { moving: way, figure, offFeet } = member
    // Who has reserved a room lies in bed as a guest, and gets up as themselves.
    const isUp =
      who.kind === "visitor" ||
      (who.kind === "guest" && !isOffFeet(person as Guest))
    // They have just got up, and go on from how they stand.
    const risen = isUp && offFeet.isLying ? offFeet.lay : undefined
    if (moving.goTo(way, reached, place, risen, ownWay !== undefined)) {
      member.actor = createActor()
      member.live = createLife(rhythmOf(who.id))
    }

    const step =
      before && roomAt(here.world, before) === inRoom
        ? moving.tilesBetween(walks.previous, reached)
        : 0
    const isWalking = step > 0
    member.isWalking = isWalking
    const deed = deedOf(here.world, current, who, config)
    const { pose, towards, holdsKey, holds } = deed
    const reaching = reachesFor(current, who, inRoom)
    const reachFor = isWalking ? null : reaching
    // Guests put a key away once they have been handed it, until they are at the
    // desk to give it back.
    const isGivingBack = "plan" in person && person.plan === "checkOut"
    member.isKeyOut =
      who.kind !== "guest" ||
      reaching !== null ||
      isGivingBack ||
      // In the same hand, and they have no key then.
      holds !== null
    if (!isWalking) {
      const { unitsPerTile } = config
      if (towards) face(way, towards, deed.from ?? place)
      else if (reachFor) {
        const { x, z } = reachFor.at
        face(way, { x: x * unitsPerTile, y: z * unitsPerTile }, place)
      }
    }

    const seconds = secondsOf(frame, config)
    const { passed, isStepping } = moving.goOn(way, {
      own: placeBetween(before, place, along),
      beside: deed.from,
      ...{ isWalking, isReaching: reachFor !== null, seconds },
    })
    const isOnFoot = isWalking || isStepping
    const { at, heading } = way

    // Who works with one hand carries with the other.
    const hand = deed.hand
      ? SIDES.find((side) => side !== deed.hand)!
      : carryingSide(way.wanted)
    const to = hand === "right" ? 1 : 0
    member.inRight = nearing(member.inRight, to, passed, HAND_OVER)

    const { mesh } = figure
    const walked = way.walked - (1 - along) * step
    const isDrunk = "tipsy" in person && person.tipsy !== undefined
    const sway =
      isDrunk && !isCalm ? swayAt(walked, moving.toDoor(inRoom, at)) : null
    const { x, z } = toSpace(at, 0, config)
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)]
    // To their left, by which way they face
    const aside = sway?.aside ?? 0
    mesh.position.set(
      x + aside * cos,
      groundAt(here.world, at, config),
      z - aside * sin,
    )
    mesh.rotation.set(0, heading + (sway?.turn ?? 0), 0)
    mesh.visible = maps.includes(inRoom)

    const ownSpot = ownSpaceOf({ x, z }, heading)
    const job =
      deed.job && !isOnFoot
        ? { ...ownSpot(toSpace(deed.job, 0, config)), y: deed.job.up }
        : null
    // On a tray, and that is put down while they make another.
    const hasGlasses =
      who.kind === "player" &&
      job === null &&
      glassesOf(current.bar, who.id).length > 0
    const reach = reachFor && reachWith(hand, reachFor, ownSpot, seconds)

    // The way of who is ahead of the rest is always that of one step.
    const steps = ownWay ? 1 : Math.max(1, current.step - frame.previous.step)
    const speed = isStepping
      ? config.playerSpeed
      : moving.speedOf(who, person, (step * config.unitsPerTile) / steps)
    const gotUpFrom = isUp ? offFeet.lying : undefined
    // The two who talk take turns, and so may two at the same job.
    const beat = deed.ahead ?? (who.kind === "guest" ? TURN_SECONDS / 2 : 0)
    const stance = member.actor.act(
      {
        // A key and anything else are held up in the same hand.
        // With reduced motion, nobody jumps.
        pose: pose === "jolt" && isCalm ? (deed.calm ?? "scold") : pose,
        isWalking: isOnFoot,
        carrying:
          holds !== null && isInBothHands(holds)
            ? "both"
            : (holdsKey && member.isKeyOut) || holds !== null
              ? hand
              : hasGlasses
                ? "glasses"
                : null,
        walked,
        pace: (speed * config.stepsPerSecond) / config.unitsPerTile,
        ...{ beat, job, reach, gotUpFrom, hand: deed.hand },
      },
      seconds,
      isCalm,
    )
    const guest = who.kind === "guest" ? (person as Guest) : null
    const now = { seconds, isCalm }
    const lying = rest(offFeet, {
      ...{ id: who.id, guest, frame, passed, beat, isCalm },
      stand: upright({ x, z }, heading, stance),
      isAppalled: pose === "aghast",
    })
    const { phone, cigarette, tools, towel } = figure
    if (towel) towel.visible = guest?.shower?.inTowel === true
    if (phone) phone.visible = isPhoneSeen(offFeet)
    const { isSeated, reads } = offFeet
    showCarried(member.carrying, figure, guest, {
      ...{ ...now, passed, isSeated, mug: deed.cup },
    })
    if (lying) layDown(mesh, lying)
    const hasNothing = !guest || (guest.cup === undefined && !isAtWork(guest))
    const isLookingRound = isSeated && reads === 0 && hasNothing
    const isAtRest =
      isLookingRound || (pose === "stand" && !isOnFoot && !reach && !lying)
    // Not while her coffee lasts, so that one sees whether she has had any
    const { here: her } = current.maid
    const isPerky =
      her !== undefined && isPerkedUp(her, timeOf(current, config))
    const isBent =
      who.kind === "maid" && !isPerky && (isOnFoot || pose === "stand")
    const bendsIn = isCalm ? 0 : BEND
    member.bends = nearing(member.bends, isBent ? 1 : 0, passed, bendsIn)
    const isPushing =
      who.kind === "player" && !lying && !reach && hasCart(current, who.id)
    const usual = lying?.stance ?? stance
    const held = withHabits(member, isPushing ? withCart(usual) : usual, {
      ...{ sway, seconds },
      isSinging:
        guest !== null &&
        !isCalm &&
        (isSinging(guest) || isHeardSinging(current, guest.id, config)),
    })
    figure.hold(member.live(held, isAtRest, seconds, isCalm))
    placeCup(figure, member.carrying)
    if (cigarette) {
      cigarette.group.visible = pose === "smoke" && !isOnFoot
      if (cigarette.group.visible) cigarette.show(figure, seconds, isCalm)
    }
    const moment = {
      ...{ seconds: seconds + beat, isCalm, job },
      hand: deed.hand,
    }
    tools?.show(isOnFoot ? null : toolAt(pose, moment))
    return mesh
  }

  /** All but guests who are out, or behind the curtain of their shower, of whom nothing is to be seen. */
  const everyoneIn = (state: GameState) => {
    const { players, guests, maid, handyman, valuer, inspector, bus } = state
    const { cleaners = {}, chef } = state
    const visitor = visitorAt(here.world, state, config)
    return [
      // Like a player who only walks about, as far as drawing goes
      ...(maid.here
        ? [
            {
              kind: "maid" as const,
              person: { id: SALLY, place: maid.here.place },
            },
          ]
        : []),
      ...(handyman?.here
        ? [
            {
              kind: "handyman" as const,
              person: { id: LYLE, place: handyman.here.place },
            },
          ]
        : []),
      ...Object.entries(cleaners).flatMap(([id, { here }]) =>
        here
          ? [{ kind: "cleaner" as const, person: { id, place: here.place } }]
          : [],
      ),
      ...(chef?.here
        ? [
            {
              kind: "chef" as const,
              person: { id: CHEF, place: chef.here.place },
            },
          ]
        : []),
      ...(valuer?.here
        ? [
            {
              kind: "valuer" as const,
              person: { id: VALUER, place: valuer.here.place },
            },
          ]
        : []),
      ...(inspector && !inspector.isFromBank
        ? [
            {
              kind: "inspector" as const,
              person: { id: INSPECTOR, place: inspector.place },
            },
          ]
        : []),
      ...players.map((person) => ({ kind: "player" as const, person })),
      ...guests
        .filter((guest) => !isOut(guest) && guest.plan !== "showers")
        .map((person) => ({ kind: "guest" as const, person })),
      // In the clothes of a guest, but nothing else about them is one's
      ...(bus?.riders ?? []).map(({ id, look, place }) => ({
        kind: "rider" as const,
        person: { id, look, place, wet: false },
      })),
      ...(state.snowFight?.fighters ?? []).map((person) => ({
        kind: "fighter" as const,
        person,
      })),
      // And so is who has reserved a room.
      ...(visitor
        ? [
            {
              kind: "visitor" as const,
              person: { id: VISITOR, place: visitor.place },
            },
          ]
        : []),
    ]
  }

  const inHand = { left: new Vector3(), right: new Vector3() }

  /** Where a key is in the hand of someone who can be seen on their feet, or would be. */
  const handOf = (who: Who) => {
    const member = members.get(nameOf(who))
    if (!member?.figure.mesh.visible || member.offFeet.isLying) return null
    const { figure, inRight } = member
    figure.mesh.updateWorldMatrix(true, true)
    const at = (side: Side) => keyIn(figure, side, inHand[side])
    return at("left")
      .clone()
      .lerp(at("right"), MathUtils.smoothstep(inRight, 0, 1))
  }

  return {
    ...{ group, spares: pool.spares },
    show(frame, playerId, maps, reducedMotion) {
      const { previous, current, alpha, ownAlpha = alpha, ownWay } = frame
      const { stepsPerSecond } = config
      const now = secondsOf(frame, config)
      const seen = handings.at(current.keys, now, current.step / stepsPerSecond)
      passing = reducedMotion ? [] : seen
      const everyone = everyoneIn(current)
      const here = new Set(
        everyone.map(({ kind, person }) => nameOf({ kind, id: person.id })),
      )
      // Before anyone comes in, who may then have their look.
      for (const [name, { look, figure }] of members) {
        if (here.has(name)) continue
        pool.putAway(look, figure)
        members.delete(name)
      }
      const places = new Map(
        everyoneIn(previous).map(({ kind, person }) => [
          nameOf({ kind, id: person.id }),
          person.place,
        ]),
      )
      const [wereDown, areDown] = [previous, current].map(
        ({ guests }) =>
          new Set(
            guests
              .filter(isOffFeet)
              .map(({ id }) => nameOf({ kind: "guest", id })),
          ),
      )
      for (const { kind, person } of everyone) {
        const who = { kind, id: person.id }
        // Who has just got up was drawn standing where they are now.
        const name = nameOf(who)
        const isJustUp = wereDown.has(name) && !areDown.has(name)
        const before = isJustUp ? undefined : places.get(name)
        const isOwn = kind === "player" && person.id === playerId
        const along = isOwn ? ownAlpha : alpha
        const mesh: SkinnedMesh = showPerson({
          ...{ who, person, before, frame, along, maps },
          ownWay: isOwn ? ownWay : undefined,
          isCalm: reducedMotion,
        })
        if ("wet" in person && person.id !== VISITOR)
          mesh.geometry = pool.clothesOf(person)
        if ("hits" in person) mesh.geometry = pool.dressedAs(person.look)
      }
    },
    passingOf(room) {
      const handing = passing.find((each) => each.room === room)
      if (!handing) return null
      const walking = [handing.from, handing.to].map(
        (holder) =>
          holder !== "rack" && Boolean(members.get(nameOf(holder))?.isWalking),
      )
      return { ...handing, walking }
    },
    keyOf: (who) => (members.get(nameOf(who))?.isKeyOut ? handOf(who) : null),
    handOf,
    trayOf(who) {
      const member = members.get(nameOf(who))
      if (!member?.figure.mesh.visible) return null
      const { mesh } = member.figure
      const heading = mesh.rotation.y
      const { up, ahead } = TRAY_AT
      return {
        at: new Vector3(
          mesh.position.x + ahead * Math.sin(heading),
          mesh.position.y + up,
          mesh.position.z + ahead * Math.cos(heading),
        ),
        heading,
      }
    },
    handsetOf(who, side = "right") {
      const member = members.get(nameOf(who))
      if (!member?.figure.mesh.visible) return null
      const { figure, moving } = member
      figure.mesh.updateWorldMatrix(true, true)
      return {
        at: figure.handAt(side, new Vector3()),
        heading: moving.heading,
      }
    },
    pusherOf(id) {
      const member = members.get(nameOf({ kind: "player", id }))
      if (!member?.figure.mesh.visible) return null
      const { x, z } = member.figure.mesh.position
      return { x, z, heading: member.moving.heading }
    },
    feet: () =>
      [...members.values()]
        .filter(
          ({ figure, offFeet }) => figure.mesh.visible && !offFeet.isLying,
        )
        .map(({ figure, isWalking }) => {
          const { x, z } = figure.mesh.position
          return { x, z, isWalking }
        }),
    standingAt(id) {
      const { figure, offFeet } =
        members.get(nameOf({ kind: "guest", id })) ?? {}
      const isSeen = figure?.mesh.visible && !offFeet?.isLying
      return isSeen ? figure.mesh.position : null
    },
    underQuilt(id) {
      const { offFeet } = members.get(nameOf({ kind: "guest", id })) ?? {}
      if (!offFeet?.isUnderQuilt) return null
      return offFeet.isUp > UNCOVERED ? "sittingUp" : "asleep"
    },
    headOf(id) {
      const { figure } = members.get(nameOf({ kind: "guest", id })) ?? {}
      return figure?.mesh.visible ? figure.head : null
    },
    isWorking: (id) =>
      Boolean(members.get(nameOf({ kind: "guest", id }))?.offFeet.isWorking),
    dispose: pool.dispose,
  }
}
