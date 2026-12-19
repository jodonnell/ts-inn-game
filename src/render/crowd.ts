import {
  Group,
  MathUtils,
  Vector3,
  type BufferGeometry,
  type Material,
  type SkinnedMesh,
} from "three"
import type { Config } from "@/src/sim/config"
import type { GameState, Guest, Player } from "@/src/sim/state"
import type { Place, Point, World } from "@/src/sim/world"
import { createActor, TURN_SECONDS } from "./acting"
import { createCamera } from "./camera"
import { carryingSide, deedOf, type Who } from "./doing"
import { createFigure, type Figure } from "./figures"
import type { Frame } from "./frame"
import { shadeWindowLight } from "./lights"
import { makePeopleShapes } from "./people"
import { placeBetween, turnTowards } from "./smoothing"
import { toSpace } from "./space"
import type { Side } from "./stance"

/*
 * Everyone in the inn, as they are drawn: where they are, which way they face,
 * and what they do with their hands and feet.
 */

/** How many guests there are figures for from the start. Any more are made. */
const GUESTS = 2

/** A key is put into the other hand in this many seconds. */
const HAND_OVER = 0.18

/**
 * Where a key is from the hand that holds it by its ring: a little under it and
 * to the left on the screen, clear of the head, and in front of it.
 */
const IN_HAND = createCamera()
  .position.clone()
  .setLength(0.12)
  .add({ x: -0.045, y: -0.05, z: 0.045 })

/** Where a key is that someone holds, once their joints have been worked out. */
export const keyIn = (figure: Figure, side: Side, to: Vector3) =>
  figure.handAt(side, to).add(IN_HAND)

/** Someone as they are drawn. */
type Member = {
  /** Their place among the looks, the last of which is a guest's. */
  look: number
  figure: Figure
  actor: ReturnType<typeof createActor>
  /** Where they were when last drawn, whether that was in sight or not. */
  seen: Place
  /** How many tiles they have walked. */
  walked: number
  /** Which way they face, and which way they are turning to. */
  heading: number
  wanted: number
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
  show: (frame: Frame, map: string, reducedMotion: boolean) => void
  /** Where the key is of someone who can be seen, or null. */
  keyOf: (who: Who) => Vector3 | null
  dispose: () => void
}>

const nameOf = ({ kind, id }: Who) => `${kind} ${id}`

export const createCrowd = (
  world: World,
  /** Makes the material that one of them is drawn with. */
  makeMaterial: () => Material,
  config: Config,
): Crowd => {
  const shapes = makePeopleShapes()
  const looks = [...shapes.managers, shapes.guest.wet]
  const guestLook = shapes.managers.length
  const figures: Figure[] = []
  const unused: Figure[][] = looks.map(() => [])
  const group = new Group()
  const spares = new Group()
  const members = new Map<string, Member>()

  const makeFigure = (shape: BufferGeometry) => {
    const figure = createFigure(shape, makeMaterial())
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
  shapes.managers.forEach((shape, look) => putAway(look, makeFigure(shape)))
  for (let i = 0; i < GUESTS; i += 1) {
    const { wet, dry } = shapes.guest
    // One of each, for the graphics card to take in.
    putAway(guestLook, makeFigure(i % 2 === 0 ? dry : wet))
  }

  /**
   * The look for a player who comes into the game, which they keep: the first
   * that nobody has, or the fewest do.
   */
  const pickLook = ({ kind }: Who) => {
    if (kind === "guest") return guestLook
    const taken = [...members.values()].map(({ look }) => look)
    const wearers = (look: number) =>
      taken.filter((each) => each === look).length
    return shapes.managers
      .map((_, look) => look)
      .toSorted((a, b) => wearers(a) - wearers(b))[0]
  }

  const join = (who: Who, seen: Place): Member => {
    const look = pickLook(who)
    const figure = unused[look].pop() ?? makeFigure(looks[look])
    figure.mesh.name = who.id
    group.add(figure.mesh)
    const member: Member = {
      ...{ look, figure, actor: createActor(), seen, walked: 0 },
      ...{ heading: 0, wanted: 0, inRight: 0, last: -Infinity },
    }
    members.set(nameOf(who), member)
    return member
  }

  const tilesBetween = (from: Point, to: Point) =>
    Math.hypot(to.x - from.x, to.y - from.y) / config.unitsPerTile

  const showPerson = (
    who: Who,
    { place }: Player | Guest,
    before: Place | undefined,
    { alpha, current }: Frame,
    map: string,
    reducedMotion: boolean,
  ) => {
    const member = members.get(nameOf(who)) ?? join(who, before ?? place)
    const { seen, figure } = member
    const face = ({ x, y }: Point) => {
      if (x === place.x && y === place.y) return
      member.wanted = Math.atan2(x - place.x, y - place.y)
    }
    if (seen.map !== place.map) {
      // Everyone comes in through a door at the back, so they face away from it.
      member.heading = member.wanted = 0
      member.actor = createActor()
      // And nothing goes on from the room before, like a key changing hands.
      member.last = -Infinity
    } else {
      member.walked += tilesBetween(seen, place)
      face({ x: 2 * place.x - seen.x, y: 2 * place.y - seen.y })
    }
    member.seen = place

    const step = before?.map === place.map ? tilesBetween(before, place) : 0
    const isWalking = step > 0
    const { pose, towards, holdsKey } = deedOf(world, current, who, config)
    if (towards && !isWalking) face(towards)

    const seconds = (current.step + alpha) / config.stepsPerSecond
    const passed = Math.max(0, seconds - member.last)
    member.last = seconds
    member.heading = turnTowards(member.heading, member.wanted, passed)

    const hand = carryingSide(member.wanted)
    const over = passed / HAND_OVER
    const to = hand === "right" ? 1 : 0
    member.inRight =
      to > member.inRight
        ? Math.min(to, member.inRight + over)
        : Math.max(to, member.inRight - over)

    const speed = who.kind === "player" ? config.playerSpeed : config.guestSpeed
    figure.hold(
      member.actor.act(
        {
          ...{ pose, isWalking, carrying: holdsKey ? hand : null },
          walked: member.walked - (1 - alpha) * step,
          pace: (speed * config.stepsPerSecond) / config.unitsPerTile,
          // The two who talk take turns.
          beat: who.kind === "guest" ? TURN_SECONDS / 2 : 0,
        },
        seconds,
        reducedMotion,
      ),
    )
    const { mesh } = figure
    const { x, z } = toSpace(placeBetween(before, place, alpha), 0, config)
    mesh.position.set(x, 0, z)
    mesh.rotation.y = member.heading
    mesh.visible = place.map === map
    return mesh
  }

  const everyoneIn = ({ players, guests }: GameState) => [
    ...players.map((person) => ({ kind: "player" as const, person })),
    ...guests.map((person) => ({ kind: "guest" as const, person })),
  ]

  const inHand = { left: new Vector3(), right: new Vector3() }

  return {
    ...{ group, spares },
    show(frame, map, reducedMotion) {
      const { previous, current } = frame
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
      for (const { kind, person } of everyone) {
        const who = { kind, id: person.id }
        const before = places.get(nameOf(who))
        const mesh: SkinnedMesh = showPerson(
          ...([who, person, before, frame, map, reducedMotion] as const),
        )
        if ("wet" in person) {
          mesh.geometry = person.wet ? shapes.guest.wet : shapes.guest.dry
        }
      }
    },
    keyOf(who) {
      const member = members.get(nameOf(who))
      if (!member?.figure.mesh.visible) return null
      const { figure, inRight } = member
      figure.mesh.updateWorldMatrix(true, true)
      const at = (side: Side) => keyIn(figure, side, inHand[side])
      return at("left").lerp(at("right"), MathUtils.smoothstep(inRight, 0, 1))
    },
    dispose() {
      const { wet, dry } = shapes.guest
      for (const each of [...shapes.managers, wet, dry, ...figures]) {
        each.dispose()
      }
    },
  }
}
