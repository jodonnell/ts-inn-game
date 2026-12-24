import { Group, MathUtils, Vector3, type SkinnedMesh } from "three"
import type { Config } from "@/src/sim/config"
import type { GameState, Guest, KeyHolder, Player } from "@/src/sim/state"
import { speedInShoes } from "@/src/sim/shop"
import { isOffFeet } from "@/src/sim/beds"
import { isOut } from "@/src/sim/outings"
import { DIALOGUE } from "@/src/sim/dialogue"
import { paceOf } from "@/src/sim/hangovers"
import { isAtWork } from "@/src/sim/stays"
import {
  middleOf,
  roomAt,
  type Place,
  type Point,
  type World,
} from "@/src/sim/world"
import { createActor, type Reach } from "./acting"
import { createCamera } from "./camera"
import {
  placeCup,
  showCarried,
  withCarried,
  withNothing,
  type Carrying,
} from "./carrying"
import { carryingSide, deedOf, type Who } from "./doing"
import { nearing, smooth } from "./easing"
import { createFigurePool, type Equipped, type MakeProps } from "./figurePool"
import type { Figure } from "./figures"
import { secondsOf, type Frame } from "./frame"
import { createHandings, hookOf, reachedOut, type Handing } from "./handing"
import { layDown, upright } from "./inBed"
import { createLife, rhythmOf } from "./life"
import { createRest, isPhoneSeen, onFeet, type OffFeet } from "./offFeet"
import { toolAt, TURN_SECONDS } from "./poses"
import { distance, goRound, placeBetween, turnTowards } from "./smoothing"
import { toSpace } from "./space"
import { SIDES, signOf, type Side, type Stance } from "./stance"
import { singing, swayAt, swayed } from "./swaying"
import { SALLY } from "@/src/sim/housework"
import { VISITOR, visitorAt } from "@/src/sim/visitor"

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
  /** How far they had walked when last drawn, in sight or not, and the room. */
  /** Where they were drawn last, and in which room. */
  seen: Point & Readonly<{ room: string }>
  /** How many tiles they have walked. */
  walked: number
  isWalking: boolean
  offFeet: OffFeet
  carrying: Carrying
  /** A key they have is in their hand, and not put away. */
  isKeyOut: boolean
  /** Which way they face, and which way they are turning to. */
  heading: number
  wanted: number
  /** Where they were by the rules when last drawn, and where they were drawn. */
  own: Point
  at: Point
  /** How far one who is old walks bent over, from 0 to 1. */
  bends: number
  live: ReturnType<typeof createLife>
  /** How far their key is from the left hand to the right, from 0 to 1. */
  inRight: number
  /** The picture's time when they were last drawn. */
  last: number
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
  /** Where a player who is on the phone has its handset, and which way they face. */
  handsetOf: (id: string) => Readonly<{ at: Vector3; heading: number }> | null
  /** Where everybody is drawn who can be seen on their feet, and whether they walk. */
  feet: () => readonly Readonly<{ x: number; z: number; isWalking: boolean }>[]
  /**
   * Whether the quilt lies over a guest with this id who sleeps, or is down to
   * the lap of one who sits up in bed, as they are drawn, or neither.
   */
  underQuilt: (id: string) => "asleep" | "sittingUp" | null
  /** Whether a guest with this id is drawn as they sit and work at their desk. */
  isWorking: (id: string) => boolean
  dispose: () => void
}>

/** Which way they face who look this way. */
const HEADINGS = {
  south: 0,
  east: Math.PI / 2,
  west: -Math.PI / 2,
  north: Math.PI,
}

/** Someone old, who walks bent over so far and looks up from there. */
const bentBy = (share: number, stance: Stance): Stance => {
  const { body, head } = stance
  return {
    ...stance,
    body: { ...body, lean: body.lean + 0.2 * share },
    head: { ...head, nod: head.nod - 0.12 * share },
  }
}

/** Who has reserved a room has their key as a guest would. */
const nameOf = ({ kind, id }: Who) =>
  `${kind === "visitor" ? "guest" : kind} ${id}`

export const createCrowd = (
  world: World,
  make: MakeProps,
  config: Config,
): Crowd => {
  const group = new Group()
  const pool = createFigurePool(make)
  const members = new Map<string, Member>()

  const join = (who: Who, seen: Member["seen"]): Member => {
    const taken = [...members.values()].map(({ look }) => look)
    const look = pool.lookFor(who, taken)
    const figure = pool.take(look, who.id)
    group.add(figure.mesh)
    const member: Member = {
      ...{ look, figure, actor: createActor(), seen, walked: 0 },
      ...{ isWalking: false, isKeyOut: false },
      offFeet: onFeet(),
      bends: 0,
      live: createLife(rhythmOf(who.id)),
      carrying: withNothing(),
      ...{ own: seen, at: seen },
      ...{ heading: 0, wanted: 0, inRight: 0, last: -Infinity },
    }
    members.set(nameOf(who), member)
    return member
  }

  const tilesBetween = (from: Point, to: Point) =>
    Math.hypot(to.x - from.x, to.y - from.y) / config.unitsPerTile

  /** How many tiles it is from here to the nearest door of the room. */
  const toDoor = (room: string, from: Point) =>
    Math.min(
      ...world.rooms[room].doors.map((door) =>
        tilesBetween(middleOf(door), from),
      ),
    )

  /** Whoever comes in through a door faces away from it, into the room. */
  const headingFrom = (before: string, room: string) => {
    const door = world.rooms[room].doors.find((each) => each.to.room === before)
    return HEADINGS[door?.facing ?? "south"]
  }

  /** The speed someone goes at who came so far in a step: walls can stop them. */
  const speedOf = ({ kind }: Who, person: Player | Guest, came: number) => {
    if (kind === "maid") return config.maid.speed
    if (kind === "visitor") return came
    const { playerSpeed, running } = config
    if ("plan" in person) return paceOf(person, config)
    const [walks, runs] = [playerSpeed, running.speed].map((speed) =>
      speedInShoes(person, speed, config),
    )
    return came > (walks + runs) / 2 ? runs : walks
  }

  const rest = createRest(world, config)
  const handings = createHandings()
  /** Keys that change hands now. */
  let passing: readonly Handing[] = []

  /** What someone in a room who takes or gives a key reaches for there. */
  const reachesFor = (state: GameState, who: Who, room: string) => {
    const isWho = (holder: KeyHolder) =>
      holder !== "rack" && nameOf(holder) === nameOf(who)
    const handing = passing.find(({ from, to }) => isWho(from) || isWho(to))
    if (!handing) return null
    const { from, to, since } = handing
    const other = isWho(from) ? to : from
    if (other === "rack") {
      const { keySlot } = world.guestRooms[handing.room]
      if (keySlot.room !== room) return null
      return { since, isHook: true, at: hookOf(keySlot, config) }
    }
    const people = other.kind === "player" ? state.players : state.guests
    const place =
      other.id === VISITOR
        ? visitorAt(world, state, config)?.place
        : people.find(({ id }) => id === other.id)?.place
    // As high as hands are held out
    if (!place || roomAt(world, place) !== room) return null
    return { since, isHook: false, at: toSpace(place, 0.82, config) }
  }

  const showPerson = (
    who: Who,
    person: Player | Guest,
    before: Place | undefined,
    frame: Frame,
    /** How far they are on their way. */
    along: number,
    /** What they walk by themselves, if it isn't all that moves them. */
    ownWay: Frame["ownWay"],
    maps: readonly string[],
    reducedMotion: boolean,
  ) => {
    const { current } = frame
    const { place } = person
    const way = ownWay ?? { previous: before ?? place, current: place }
    const here = roomAt(world, place)
    const reached = { ...way.current, room: here }
    const first = { ...way.previous, room: roomAt(world, before ?? place) }
    const member = members.get(nameOf(who)) ?? join(who, first)
    const { seen, figure, offFeet } = member
    // Who has reserved a room lies in bed as a guest, and gets up as themselves.
    const isUp =
      who.kind === "visitor" ||
      (who.kind === "guest" && !isOffFeet(person as Guest))
    const face = ({ x, y }: Point, from: Point = place) => {
      if (x === from.x && y === from.y) return
      member.wanted = Math.atan2(x - from.x, y - from.y)
    }
    if (isUp && offFeet.isLying) {
      // They have just got up, and go on from how they stand.
      member.heading = member.wanted = offFeet.lay
    } else if (seen.room !== here) {
      member.heading = member.wanted = headingFrom(seen.room, here)
      member.actor = createActor()
      member.live = createLife(rhythmOf(who.id))
      // And nothing goes on from the room before, like a key changing hands.
      member.last = -Infinity
    } else {
      member.walked += tilesBetween(seen, reached)
      face({ x: place.x + reached.x - seen.x, y: place.y + reached.y - seen.y })
    }
    member.seen = reached

    const step =
      before && roomAt(world, before) === here
        ? tilesBetween(way.previous, reached)
        : 0
    const isWalking = step > 0
    member.isWalking = isWalking
    const deed = deedOf(world, current, who, config)
    const { pose, towards, holdsKey, holds } = deed
    const reaching = reachesFor(current, who, here)
    const reachFor = isWalking ? null : reaching
    // Guests put a key away once they have been handed it, until they are at the
    // desk to give it back.
    const isGivingBack = "plan" in person && person.plan === "checkOut"
    member.isKeyOut = who.kind !== "guest" || reaching !== null || isGivingBack
    if (!isWalking) {
      const { unitsPerTile } = config
      if (towards) face(towards, deed.from)
      else if (reachFor) {
        const { x, z } = reachFor.at
        face({ x: x * unitsPerTile, y: z * unitsPerTile })
      }
    }

    const seconds = secondsOf(frame, config)
    const passed = Math.max(0, seconds - member.last)
    member.last = seconds

    const own = placeBetween(before, place, along)
    const from = isWalking ? own : (deed.from ?? own)
    // They walk up to it and back, as fast as they can beside what they walk anyway.
    const gone = distance(member.own, own)
    const most = passed * config.stepsPerSecond * config.playerSpeed + gone
    const wasBeside = distance(member.own, member.at) > 0
    const at =
      wasBeside || deed.from
        ? goRound(world, member.at, from, most, config)
        : own
    // They turn that way, and have nothing in hand until they are there.
    const isStepping = !isWalking && !reachFor && distance(at, from) > 0
    if (isStepping) {
      face(at, member.at)
      member.walked += tilesBetween(member.at, at)
    }
    const isOnFoot = isWalking || isStepping
    member.own = own
    member.at = at

    member.heading = turnTowards(member.heading, member.wanted, passed)

    // Who works with one hand carries with the other.
    const hand = deed.hand
      ? SIDES.find((side) => side !== deed.hand)!
      : carryingSide(member.wanted)
    const to = hand === "right" ? 1 : 0
    member.inRight = nearing(member.inRight, to, passed, HAND_OVER)

    const { mesh } = figure
    const walked = member.walked - (1 - along) * step
    const isDrunk = "tipsy" in person && person.tipsy !== undefined
    const sway =
      isDrunk && !reducedMotion ? swayAt(walked, toDoor(here, at)) : null
    const { x, z } = toSpace(at, 0, config)
    const { heading } = member
    // To their left, by which way they face
    const aside = sway?.aside ?? 0
    mesh.position.set(
      x + aside * Math.cos(heading),
      0,
      z - aside * Math.sin(heading),
    )
    mesh.rotation.set(0, heading + (sway?.turn ?? 0), 0)
    mesh.visible = maps.includes(here)

    const [sin, cos] = [Math.sin(member.heading), Math.cos(member.heading)]
    /** Where a spot of the room is in their own space. */
    const ownSpot = (spot: Readonly<{ x: number; z: number }>) => {
      const [east, south] = [spot.x - x, spot.z - z]
      return { x: east * cos - south * sin, z: east * sin + south * cos }
    }

    const job =
      deed.job && !isOnFoot
        ? { ...ownSpot(toSpace(deed.job, 0, config)), y: deed.job.up }
        : null
    let reach: Reach | null = null
    if (reachFor) {
      const { at, isHook, since } = reachFor
      const spot = ownSpot(at)
      reach = {
        side: hand,
        share: reachedOut(seconds - since),
        // Two meet halfway.
        spot: isHook
          ? { ...spot, y: at.y }
          : { x: spot.x / 2 + 0.06 * signOf(hand), y: at.y, z: spot.z / 2 },
      }
    }

    // The way of who is ahead of the rest is always that of one step.
    const steps = ownWay ? 1 : Math.max(1, current.step - frame.previous.step)
    const speed = isStepping
      ? config.playerSpeed
      : speedOf(who, person, (step * config.unitsPerTile) / steps)
    const gotUpFrom = isUp ? offFeet.lying : undefined
    // The two who talk take turns, and so may two at the same job.
    const beat = deed.ahead ?? (who.kind === "guest" ? TURN_SECONDS / 2 : 0)
    const stance = member.actor.act(
      {
        // A key and anything else are held up in the same hand.
        // With reduced motion, nobody jumps.
        pose: pose === "jolt" && reducedMotion ? (deed.calm ?? "scold") : pose,
        isWalking: isOnFoot,
        carrying: (holdsKey && member.isKeyOut) || holds !== null ? hand : null,
        walked,
        pace: (speed * config.stepsPerSecond) / config.unitsPerTile,
        ...{ beat, job, reach, gotUpFrom, hand: deed.hand },
      },
      seconds,
      reducedMotion,
    )
    const guest = who.kind === "guest" ? (person as Guest) : null
    const now = { seconds, isCalm: reducedMotion }
    const lying = rest(offFeet, {
      ...{ id: who.id, guest, frame, passed, beat, isCalm: reducedMotion },
      stand: upright({ x, z }, heading, stance),
      isAppalled: pose === "aghast",
    })
    const { phone, cigarette, tools } = figure
    if (phone) phone.visible = isPhoneSeen(offFeet)
    const { isSeated, reads } = offFeet
    showCarried(member.carrying, figure, guest, { ...now, passed, isSeated })
    if (lying) layDown(mesh, lying)
    const hasNothing = !guest || (guest.cup === undefined && !isAtWork(guest))
    const isLookingRound = isSeated && reads === 0 && hasNothing
    const isAtRest =
      isLookingRound || (pose === "stand" && !isOnFoot && !reach && !lying)
    const isBent = who.kind === "maid" && (isOnFoot || pose === "stand")
    const bendsIn = reducedMotion ? 0 : BEND
    member.bends = nearing(member.bends, isBent ? 1 : 0, passed, bendsIn)
    const bent = bentBy(smooth(member.bends), lying?.stance ?? stance)
    const upheld = withCarried(bent, member.carrying)
    const steady = sway ? swayed(upheld, sway) : upheld
    const isSinging =
      guest?.says !== undefined &&
      DIALOGUE[guest.says.line].sung !== undefined &&
      !reducedMotion
    const held = isSinging ? singing(steady, seconds) : steady
    figure.hold(member.live(held, isAtRest, seconds, reducedMotion))
    placeCup(figure, member.carrying)
    if (cigarette) {
      cigarette.group.visible = pose === "smoke" && !isOnFoot
      if (cigarette.group.visible)
        cigarette.show(figure, seconds, reducedMotion)
    }
    const moment = {
      ...{ seconds: seconds + beat, isCalm: reducedMotion, job },
      hand: deed.hand,
    }
    tools?.show(isOnFoot ? null : toolAt(pose, moment))
    return mesh
  }

  /** All but guests who are out, of whom nothing is to be seen. */
  const everyoneIn = (state: GameState) => {
    const { players, guests, maid } = state
    const visitor = visitorAt(world, state, config)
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
      ...players.map((person) => ({ kind: "player" as const, person })),
      ...guests
        .filter((guest) => !isOut(guest))
        .map((person) => ({ kind: "guest" as const, person })),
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
        const way = isOwn ? ownWay : undefined
        const mesh: SkinnedMesh = showPerson(
          ...([
            who,
            person,
            before,
            frame,
            along,
            way,
            maps,
            reducedMotion,
          ] as const),
        )
        if ("wet" in person && person.id !== VISITOR)
          mesh.geometry = pool.clothesOf(person)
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
    keyOf(who) {
      const member = members.get(nameOf(who))
      if (
        !member?.figure.mesh.visible ||
        member.offFeet.isLying ||
        !member.isKeyOut
      )
        return null
      const { figure, inRight } = member
      figure.mesh.updateWorldMatrix(true, true)
      const at = (side: Side) => keyIn(figure, side, inHand[side])
      return at("left")
        .clone()
        .lerp(at("right"), MathUtils.smoothstep(inRight, 0, 1))
    },
    handsetOf(id) {
      const member = members.get(nameOf({ kind: "player", id }))
      if (!member?.figure.mesh.visible) return null
      const { figure, heading } = member
      figure.mesh.updateWorldMatrix(true, true)
      return { at: figure.handAt("right", new Vector3()), heading }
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
    underQuilt(id) {
      const { offFeet } = members.get(nameOf({ kind: "guest", id })) ?? {}
      if (!offFeet?.isUnderQuilt) return null
      return offFeet.isUp > UNCOVERED ? "sittingUp" : "asleep"
    },
    isWorking: (id) =>
      Boolean(members.get(nameOf({ kind: "guest", id }))?.offFeet.isWorking),
    dispose: pool.dispose,
  }
}
