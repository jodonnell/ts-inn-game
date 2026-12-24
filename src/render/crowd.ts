import {
  Group,
  MathUtils,
  Vector3,
  type BufferGeometry,
  type Material,
  type Object3D,
  type SkinnedMesh,
} from "three"
import type { Config } from "@/src/sim/config"
import type { GameState, Guest, KeyHolder, Player } from "@/src/sim/state"
import { speedInShoes } from "@/src/sim/shop"
import {
  beforeUpset,
  isAsleep,
  isAtDesk,
  isInBed,
  isInSeat,
  isOffFeet,
  isRising,
  isUpset,
  wayToBed,
  wayToDesk,
} from "@/src/sim/beds"
import { isOut } from "@/src/sim/outings"
import { DIALOGUE } from "@/src/sim/dialogue"
import { paceOf } from "@/src/sim/hangovers"
import { seatWith } from "@/src/sim/seats"
import { isAtWork } from "@/src/sim/stays"
import {
  middleOf,
  roomAt,
  type Place,
  type Point,
  type World,
} from "@/src/sim/world"
import { angered, appalled, createActor, type Reach } from "./acting"
import { createCamera } from "./camera"
import {
  carryingSide,
  deedOf,
  outrageOf,
  STARTLED_SECONDS,
  type Who,
} from "./doing"
import { smooth } from "./easing"
import { createFigure, type Figure } from "./figures"
import type { Frame } from "./frame"
import { createHandings, hookOf, reachedOut, type Handing } from "./handing"
import {
  asleepAt,
  atDeskAt,
  bedsIn,
  COVERED,
  gettingOutOfBed,
  goingToBed,
  inBedAt,
  inSeatAt,
  layDown,
  leavingSeat,
  risingTo,
  sittingDown,
  sittingInSeat,
  sittingUpAt,
  sleeperOf,
  standingUp,
  TO_BED_SECONDS,
  TO_DESK_SECONDS,
  upright,
  type Lying,
} from "./inBed"
import { createLife, isReadingAt, rhythmOf } from "./life"
import { shadeWindowLight } from "./lights"
import { makePeopleShapes } from "./people"
import {
  CARRYING,
  CUP_AT,
  mixParts,
  isSippingAt,
  LIFT_CUP,
  toolAt,
  TURN_SECONDS,
  withCup,
} from "./poses"
import { putInHand } from "./phone"
import { placeLaptop, type Laptop } from "./laptop"
import { distance, goRound, placeBetween, turnTowards } from "./smoothing"
import { toSpace } from "./space"
import { SIDES, signOf, type Side, type Stance } from "./stance"
import { singing, swayAt, swayed } from "./swaying"
import { SALLY } from "@/src/sim/housework"
import { VISITOR, visitorAt } from "@/src/sim/visitor"
import type { Cigarette } from "./cigarette"
import { createTools, type MakeTools, type Tools } from "./tools"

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

/** A guest who is woken sits up in so many seconds, and lies down again in these. */
const SIT_UP = { up: 0.35, down: 1 }
/** Who wakes by themselves takes their time, and then to take up their phone. */
const SIT_UP_CALMLY = 1
const TAKE_PHONE = 0.6
/** Who goes to work takes their laptop under an arm in so many seconds. */
const TAKE_LAPTOP = 0.25
/** Who has filled a cup takes it up in so many, and lets go of it once it is empty. */
const TAKE_CUP = 0.45
/** How far a cup is tipped at their mouth. */
const TIPPED = 0.55
/** From how far up on they have pushed the quilt down. */
const UNCOVERED = 0.15
/** Who is walked in on drops their phone, and is as angry as they get, in these. */
const DROP_PHONE = 0.15
const ANGER = { up: 0.12, down: 0.5 }
/** How long one shouts who lies or sits, in seconds, while they shake a fist. */
const SHOUTS = 2
/** How far round they look, and how fast, by its share in a second. */
const GLANCE = { most: 1.5, speed: 12 }

/** Someone as they are drawn. */
type Member = {
  /** Which figures theirs is one of: those of a player's look, or the guests'. */
  look: number
  figure: Figure
  actor: ReturnType<typeof createActor>
  /** How far they had walked when last drawn, in sight or not, and the room. */
  /** Where they were drawn last, and in which room. */
  seen: Point & Readonly<{ room: string }>
  /** How many tiles they have walked. */
  walked: number
  isWalking: boolean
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
  /** How far one has taken their laptop under an arm, from 0 to 1. */
  carries: number
  /** How far one has taken up their cup of coffee, from 0 to 1. */
  drinks: number
  /** How near it still is to the machine, from 0 to 1. */
  fills: number
  /** Since when they have sat with it, in the picture's time, */
  sitsWithCup: number | undefined
  /** and how far it is on its way to their mouth, from 0 to 1. */
  sips: number
  /** How angry one who lies or sits is at who walked in, from 0 to 1, */
  anger: number
  /** and which way they look for that. */
  glance: number
  /** How appalled one who sits is at the children who run past, from 0 to 1. */
  shock: number
  /** A key they have is in their hand, and not put away. */
  isKeyOut: boolean
  /** How they were drawn last, if they were on their feet. */
  stood: Lying | undefined
  /** Which way they were drawn last, if they weren't. */
  lay: number
  /** A guest who was seen as they lay or sat down: from when, and how they stood. */
  goesDown: Readonly<{ since: number; from: Lying }> | undefined
  /** Which way they face, and which way they are turning to. */
  heading: number
  wanted: number
  /** Where they were by the rules when last drawn, and where they were drawn. */
  own: Point
  at: Point
  /** What they can have in their hands, if they are to work. */
  tools: Tools | undefined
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

/** Goes from one share to another in so many seconds from 0 to 1, or at once. */
const nearing = (from: number, to: number, passed: number, over: number) => {
  if (over === 0) return to
  const gone = passed / over
  return from < to ? Math.min(to, from + gone) : Math.max(to, from - gone)
}

/** Someone who holds themselves like this, and has a laptop under an arm so far. */
const withLaptop = (stance: Stance, share: number): Stance => {
  if (share === 0) return stance
  const left = mixParts(stance.arms.left, CARRYING, smooth(share))
  return { ...stance, arms: { ...stance.arms, left } }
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
  make: Readonly<{
    /** The material that one of them is drawn with. */
    material: () => Material
    tools: MakeTools
    /** A phone, from its middle, with its screen ahead. */
    phone: () => Object3D
    /** A laptop for who works in the lobby, open and shut. */
    laptop: () => Laptop
    /** A cup of coffee, from the middle of its underside. */
    cup: () => Object3D
    /** A cigarette and its smoke, for who smokes. */
    cigarette: () => Cigarette
  }>,
  config: Config,
): Crowd => {
  const shapes = makePeopleShapes()
  /** After those of the managers: guests share their figures, which change clothes. */
  const guestLook = shapes.managers.length
  /** And then that of the maid, of whom there is one. */
  const maidLook = guestLook + 1
  /** And that of who has reserved a room. */
  const visitorLook = maidLook + 1
  const figures: Figure[] = []
  const toolsOf = new Map<Figure, Tools>()
  /** The phone of each guest, seen only while they read. */
  const phoneOf = new Map<Figure, Object3D>()
  /** The laptop of each, seen only while they are down for work. */
  const laptopOf = new Map<Figure, Laptop>()
  /** The cup of each, seen only while there is coffee in it. */
  const cupOf = new Map<Figure, Object3D>()
  const cigaretteOf = new Map<Figure, Cigarette>()
  const unused: Figure[][] = [...shapes.managers, null, null, null].map(
    () => [],
  )
  const group = new Group()
  const spares = new Group()
  const members = new Map<string, Member>()

  const makeFigure = (shape: BufferGeometry) => {
    const figure = createFigure(shape, make.material())
    const { mesh } = figure
    mesh.castShadow = mesh.receiveShadow = true
    shadeWindowLight(mesh)
    // So that the graphics card can take it in before it is in view.
    mesh.frustumCulled = false
    figures.push(figure)
    return figure
  }
  const putAway = (look: number, figure: Figure) => {
    figure.mesh.name = "spare"
    spares.add(figure.mesh)
    unused[look].push(figure)
  }
  const makeGuest = (shape: BufferGeometry) => {
    const figure = makeFigure(shape)
    const phone = make.phone()
    putInHand(figure, phone)
    phoneOf.set(figure, phone)
    const laptop = make.laptop()
    placeLaptop(figure, laptop)
    laptopOf.set(figure, laptop)
    const cup = make.cup()
    figure.mesh.add(cup)
    cupOf.set(figure, cup)
    return figure
  }
  /** Someone who looks like this, and for a player all they work with too. */
  const makeFor = (look: number) => {
    if (look === guestLook) return makeGuest(shapes.guest.wet)
    if (look === visitorLook) return makeFigure(shapes.visitor)
    const isMaid = look === maidLook
    const figure = makeFigure(isMaid ? shapes.maid : shapes.managers[look])
    if (isMaid) {
      const cigarette = make.cigarette()
      figure.mesh.add(cigarette.group)
      cigaretteOf.set(figure, cigarette)
    }
    const tools = createTools(make.tools)
    figure.mesh.add(tools.group)
    toolsOf.set(figure, tools)
    return figure
  }
  shapes.managers.forEach((_, look) => putAway(look, makeFor(look)))
  putAway(maidLook, makeFor(maidLook))
  putAway(visitorLook, makeFor(visitorLook))
  // One of each, for the graphics card to take in: more than there are guests at
  // once, so that none is made during play. The last is used first.
  const { inBed, dry, wet } = shapes.guest
  for (const shape of [...shapes.sleepers, inBed, dry, wet])
    putAway(guestLook, makeGuest(shape))
  // They get dressed during play: the graphics card is to have these by then.
  for (const shape of shapes.dressed) {
    const { mesh } = makeFigure(shape)
    mesh.name = "spare"
    spares.add(mesh)
  }

  /**
   * The look for a player who comes into the game, which they keep: the first
   * that nobody has, or the fewest do. What guests look like is in the state, so
   * that every window shows the same.
   */
  const pickLook = ({ kind, id }: Who) => {
    // Also while they are in bed, as a guest is
    if (id === VISITOR) return visitorLook
    if (kind === "guest") return guestLook
    if (kind === "maid") return maidLook
    const taken = [...members.values()].map(({ look }) => look)
    const wearers = (look: number) =>
      taken.filter((each) => each === look).length
    return shapes.managers
      .map((_, look) => look)
      .toSorted((a, b) => wearers(a) - wearers(b))[0]
  }

  const join = (who: Who, seen: Member["seen"]): Member => {
    const look = pickLook(who)
    const figure = unused[look].pop() ?? makeFor(look)
    figure.mesh.name = who.id
    group.add(figure.mesh)
    const tools = toolsOf.get(figure)
    tools?.nameAfter(who.id)
    const phone = phoneOf.get(figure)
    if (phone) phone.name = `${who.id}: phone`
    const laptop = laptopOf.get(figure)
    if (laptop) {
      laptop.open.name = `${who.id}: laptop, open`
      laptop.shut.name = `${who.id}: laptop, shut`
    }
    const cup = cupOf.get(figure)
    if (cup) cup.name = `${who.id}: cup`
    const cigarette = cigaretteOf.get(figure)
    if (cigarette) cigarette.group.name = `${who.id}: cigarette`
    const member: Member = {
      ...{ look, figure, actor: createActor(), seen, walked: 0 },
      ...{ isWalking: false, isLying: false, isKeyOut: false },
      lying: undefined,
      ...{ isWorking: false, isSeated: false },
      isUnderQuilt: false,
      ...{
        isUp: 0,
        reads: 0,
        carries: 0,
        drinks: 0,
        fills: 0,
        sips: 0,
        anger: 0,
        glance: 0,
        shock: 0,
      },
      bends: 0,
      ...{ tools, live: createLife(rhythmOf(who.id)) },
      sitsWithCup: undefined,
      ...{ own: seen, at: seen },
      ...{ stood: undefined, goesDown: undefined, lay: 0 },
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

  const beds = bedsIn(world, config)
  /** The seat that a guest sits in, or gets up from. */
  const seatOf = (guest: Guest) =>
    isInSeat(guest) ? seatWith(world, guest.seat) : undefined
  /** How someone is who is in bed or on a chair, or gets up from there. */
  const lyingOf = (
    { id, kind }: Who,
    { current, alpha }: Frame,
    /** How far they have sat up, and taken up their phone, if they are a guest. */
    { isUp, reads }: Pick<Member, "isUp" | "reads">,
    isCalm: boolean,
  ) => {
    if (kind === "guest") {
      const guest = current.guests.find((each) => each.id === id)
      if (!guest || !isOffFeet(guest)) return null
      const { place, says } = guest
      const { stepsPerSecond } = config
      const seconds = (current.step + alpha) / stepsPerSecond
      const moment = { seconds, isCalm }
      if (isAtDesk(guest)) return atDeskAt(place, moment, config)
      const seat = seatOf(guest)
      const works = isAtWork(guest)
      if (seat) return inSeatAt(seat, { reads, works }, moment, config)
      const { lying } = asleepAt(place, moment, config)
      if (isUp === 0) return lying
      const since = says ? seconds - says.since / stepsPerSecond : Infinity
      const up = sittingUpAt(place, { since, reads }, moment, config)
      return risingTo(lying, up.lying, isUp)
    }
    const bed = beds.find((each) => sleeperOf(each, current)?.id === id)
    return bed ? inBedAt(bed, current, alpha, isCalm, config)?.lying : null
  }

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
    const room = roomAt(world, guest.place)
    const isFromDesk = isAtDesk(guest)
    const way = isFromDesk
      ? wayToDesk(world, room)
      : wayToBed(world, doors, room, guest.place, config)
    if (!way) return from
    const beside = toSpace(way.beside, 0, config)
    return isFromDesk
      ? standingUp(from, beside, share)
      : gettingOutOfBed(from, beside, share, moment)
  }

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

  /** Has a guest in bed sit up while they are awake, and take up their phone. */
  const sitUp = (
    member: Member,
    person: Player | Guest,
    passed: number,
    isCalm: boolean,
  ) => {
    if ("doing" in person && isInSeat(person)) {
      const reads =
        member.isSeated &&
        !isAtWork(person) &&
        person.cup === undefined &&
        !isRising(person.doing) &&
        isReadingAt(rhythmOf(person.id), member.last)
      const over = isCalm ? 0 : TAKE_PHONE
      member.reads = nearing(member.reads, reads ? 1 : 0, passed, over)
      return
    }
    if (!("doing" in person) || !isInBed(person)) {
      member.isUp = member.reads = 0
      return
    }
    const isReading = person.doing === "reading"
    const isAwake = !isAsleep(person)
    if (isAwake) {
      const takes = isUpset(person.doing) ? DROP_PHONE : TAKE_PHONE
      const over = isCalm || member.isUp === 0 ? 0 : takes
      member.reads = nearing(member.reads, isReading ? 1 : 0, passed, over)
    }
    const up = isReading ? SIT_UP_CALMLY : SIT_UP.up
    const over = isCalm ? 0 : isAwake ? up : SIT_UP.down
    member.isUp = nearing(member.isUp, isAwake ? 1 : 0, passed, over)
  }
  /** Has a guest who lies or sits be angry at who walked in on them. */
  const beAngry = (
    member: Member,
    guest: Guest,
    lying: Lying,
    { current, alpha }: Frame,
    passed: number,
    isCalm: boolean,
  ): Lying => {
    const outrage = outrageOf(world, current, guest, config)
    const { towards, since = Infinity, isStart } = outrage ?? {}
    const later = since + alpha / config.stepsPerSecond
    if (towards) {
      const { hip, turn } = lying
      const { x, z } = toSpace(towards, 0, config)
      const way = Math.atan2(x - hip.x, z - hip.z) - turn
      const round = way - 2 * Math.PI * Math.round(way / (2 * Math.PI))
      const wanted = MathUtils.clamp(round, -GLANCE.most, GLANCE.most)
      // From one side to the other by the front, not through their back
      member.glance =
        member.anger === 0
          ? wanted
          : MathUtils.damp(member.glance, wanted, GLANCE.speed, passed)
    }
    const over = isCalm ? 0 : outrage ? ANGER.up : ANGER.down
    member.anger = nearing(member.anger, outrage ? 1 : 0, passed, over)
    if (member.anger === 0) return lying
    const starts =
      isStart && !isCalm
        ? smooth(later / 0.12) * smooth((STARTLED_SECONDS - later) / 0.2)
        : 0
    const from = isStart ? STARTLED_SECONDS - 0.2 : 0
    const shouts =
      smooth((later - from) / 0.2) * smooth((from + SHOUTS - later) / 0.3)
    const anger = {
      ...{ share: member.anger, starts, shouts, turn: member.glance },
      // In bed, that would roll them over.
      twists: lying.tip === 0,
    }
    const moment = { seconds: member.last, isCalm }
    return { ...lying, stance: angered(lying.stance, anger, moment) }
  }
  const isPhoneSeen = ({ isUnderQuilt, isSeated, isUp, reads }: Member) =>
    (isUnderQuilt && Math.min(isUp, reads) > 0.5) || (isSeated && reads > 0.5)

  /** Puts their cup in the right hand of someone, upright but for a sip. */
  const placeCup = ({ mesh, handAt }: Figure, cup: Object3D, sip: number) => {
    mesh.updateWorldMatrix(true, true)
    mesh.worldToLocal(handAt("right", cup.position)).add(CUP_AT)
    cup.rotation.x = -TIPPED * sip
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
    const { alpha, current } = frame
    const { place } = person
    const way = ownWay ?? { previous: before ?? place, current: place }
    const here = roomAt(world, place)
    const reached = { ...way.current, room: here }
    const first = { ...way.previous, room: roomAt(world, before ?? place) }
    const member = members.get(nameOf(who)) ?? join(who, first)
    const { seen, figure } = member
    // Who has reserved a room lies in bed as a guest, and gets up as themselves.
    const isUp =
      who.kind === "visitor" ||
      (who.kind === "guest" && !isOffFeet(person as Guest))
    const face = ({ x, y }: Point, from: Point = place) => {
      if (x === from.x && y === from.y) return
      member.wanted = Math.atan2(x - from.x, y - from.y)
    }
    if (isUp && member.isLying) {
      // They have just got up, and go on from how they stand.
      member.heading = member.wanted = member.lay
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

    const seconds = (current.step + alpha) / config.stepsPerSecond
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
    const over = passed / HAND_OVER
    const to = hand === "right" ? 1 : 0
    member.inRight =
      to > member.inRight
        ? Math.min(to, member.inRight + over)
        : Math.max(to, member.inRight - over)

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
    const gotUpFrom = isUp ? member.lying : undefined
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
    sitUp(member, person, passed, reducedMotion)
    const guest = who.kind === "guest" ? (person as Guest) : null
    const isDesk = guest !== null && isAtDesk(guest)
    const down = lyingOf(who, frame, member, reducedMotion)
    if (!down) {
      member.stood = upright({ x, z }, member.heading, stance)
      member.goesDown = undefined
    } else if (guest && !member.isLying && member.stood) {
      // It goes on from the picture before, if there was one.
      const since = seconds - passed
      member.goesDown = { since, from: member.stood }
    }
    const risen = guest ? risenBy(guest, alpha, reducedMotion) : 0
    const { goesDown } = member
    const seat = guest ? seatOf(guest) : undefined
    const takes = isDesk || seat ? TO_DESK_SECONDS : TO_BED_SECONDS
    const share =
      goesDown && !reducedMotion ? (seconds - goesDown.since) / takes : 1
    const now = { seconds, isCalm: reducedMotion }
    const calm = !down
      ? down
      : guest && risen > 0
        ? risingFrom(down, guest, current, risen, now)
        : goesDown && share < 1
          ? isDesk
            ? sittingDown(goesDown.from, down, share)
            : seat
              ? sittingInSeat(seat, goesDown.from, down, share)
              : goingToBed(goesDown.from, down, share, now)
          : down
    const angry =
      calm && guest
        ? beAngry(member, guest, calm, frame, passed, reducedMotion)
        : calm
    const isAppalled = Boolean(calm) && pose === "aghast"
    const appals = reducedMotion ? 0 : ANGER.up
    member.shock = nearing(member.shock, isAppalled ? 1 : 0, passed, appals)
    const shocked = { ...now, seconds: seconds + beat }
    const lying = angry && {
      ...angry,
      stance: appalled(angry.stance, member.shock, shocked),
    }
    if (!calm) member.anger = 0
    member.isLying = Boolean(lying)
    member.lying = lying?.stance
    member.lay = lying?.turn ?? 0
    member.isUnderQuilt =
      Boolean(down) && !isDesk && !seat && Math.min(share, 1 - risen) >= COVERED
    const isDown = share >= 1 && !isRising(beforeUpset(guest?.doing))
    member.isSeated = seat !== undefined && isDown
    member.isWorking = isDesk && isDown
    const phone = phoneOf.get(figure)
    if (phone) phone.visible = isPhoneSeen(member)
    const hasLaptop = guest !== null && isAtWork(guest)
    const laptop = laptopOf.get(figure)
    if (laptop) {
      laptop.open.visible = hasLaptop && member.isSeated
      laptop.shut.visible = hasLaptop && !member.isSeated
    }
    const isCarrying = hasLaptop && !member.isSeated
    const lifts = reducedMotion ? 0 : TAKE_LAPTOP
    member.carries = nearing(member.carries, isCarrying ? 1 : 0, passed, lifts)
    if (lying) layDown(mesh, lying)
    const hasCup = guest?.cup !== undefined
    const isFilling = hasCup && guest.plan === "atMachine"
    const drinksIn = reducedMotion ? 0 : TAKE_CUP
    member.drinks = nearing(member.drinks, hasCup ? 1 : 0, passed, drinksIn)
    if (!hasCup || !member.isSeated) member.sitsWithCup = undefined
    else member.sitsWithCup ??= seconds
    const { sitsWithCup = Infinity } = member
    const isSipping = !reducedMotion && isSippingAt(seconds - sitsWithCup)
    const lifted = reducedMotion ? 0 : LIFT_CUP
    member.sips = nearing(member.sips, isSipping ? 1 : 0, passed, lifted)
    // It is taken from where it was filled.
    member.fills = nearing(member.fills, isFilling ? 1 : 0, passed, lifted)
    const sip = smooth(member.sips)
    const fills = smooth(member.fills)
    const isLookingRound =
      member.isSeated && member.reads === 0 && !hasLaptop && !hasCup
    const isAtRest =
      isLookingRound || (pose === "stand" && !isOnFoot && !reach && !lying)
    const isBent = who.kind === "maid" && (isOnFoot || pose === "stand")
    const bendsIn = reducedMotion ? 0 : TAKE_PHONE
    member.bends = nearing(member.bends, isBent ? 1 : 0, passed, bendsIn)
    const bent = bentBy(smooth(member.bends), lying?.stance ?? stance)
    const laden = withLaptop(bent, member.carries)
    const upheld = withCup(laden, { share: member.drinks, sip, fills })
    const steady = sway ? swayed(upheld, sway) : upheld
    const isSinging =
      guest?.says !== undefined &&
      DIALOGUE[guest.says.line].sung !== undefined &&
      !reducedMotion
    const held = isSinging ? singing(steady, seconds) : steady
    figure.hold(member.live(held, isAtRest, seconds, reducedMotion))
    const cup = cupOf.get(figure)
    if (cup) {
      cup.visible = hasCup
      if (hasCup) placeCup(figure, cup, sip)
    }
    const cigarette = cigaretteOf.get(figure)
    if (cigarette) {
      cigarette.group.visible = pose === "smoke" && !isOnFoot
      if (cigarette.group.visible)
        cigarette.show(figure, seconds, reducedMotion)
    }
    const moment = {
      ...{ seconds: seconds + beat, isCalm: reducedMotion, job },
      hand: deed.hand,
    }
    member.tools?.show(isOnFoot ? null : toolAt(pose, moment))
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
    ...{ group, spares },
    show(frame, playerId, maps, reducedMotion) {
      const { previous, current, alpha, ownAlpha = alpha, ownWay } = frame
      const { stepsPerSecond } = config
      const now = (current.step + frame.alpha) / stepsPerSecond
      const seen = handings.at(current.keys, now, current.step / stepsPerSecond)
      passing = reducedMotion ? [] : seen
      const everyone = everyoneIn(current)
      const here = new Set(
        everyone.map(({ kind, person }) => nameOf({ kind, id: person.id })),
      )
      // Before anyone comes in, who may then have their look.
      for (const [name, { look, figure }] of members) {
        if (here.has(name)) continue
        putAway(look, figure)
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
        if (!("wet" in person) || person.id === VISITOR) continue
        // In bed they are in their pyjamas, and else dressed.
        if (person.look > 0) {
          const worn = isInBed(person) ? shapes.sleepers : shapes.dressed
          mesh.geometry = worn[person.look - 1]
        } else {
          const { wet, dry, inBed } = shapes.guest
          mesh.geometry = isInBed(person) ? inBed : person.wet ? wet : dry
        }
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
      if (!member?.figure.mesh.visible || member.isLying || !member.isKeyOut)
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
        .filter(({ figure, isLying }) => figure.mesh.visible && !isLying)
        .map(({ figure, isWalking }) => {
          const { x, z } = figure.mesh.position
          return { x, z, isWalking }
        }),
    underQuilt(id) {
      const member = members.get(nameOf({ kind: "guest", id }))
      if (!member?.isUnderQuilt) return null
      return member.isUp > UNCOVERED ? "sittingUp" : "asleep"
    },
    isWorking: (id) =>
      Boolean(members.get(nameOf({ kind: "guest", id }))?.isWorking),
    dispose() {
      const all = [
        ...shapes.managers,
        shapes.maid,
        shapes.visitor,
        ...Object.values(shapes.guest),
        ...shapes.sleepers,
        ...shapes.dressed,
      ]
      for (const each of [...all, ...figures]) {
        each.dispose()
      }
    },
  }
}
