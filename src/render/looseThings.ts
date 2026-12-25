import { Mesh, Vector3, type BufferGeometry } from "three"
import type { Config } from "@/src/sim/config"
import { isUsedCup } from "@/src/sim/cups"
import { SALLY } from "@/src/sim/housework"
import { bagKindOf } from "@/src/sim/litter"
import { lootInHand } from "@/src/sim/loot"
import type { GameState, Linen, Loose, Whereabouts } from "@/src/sim/state"
import { roomAt, type Litter, type Point } from "@/src/sim/world"
import { areaOf, areaRound } from "./areas"
import { bagShape, bigBagShape } from "./bins"
import type { Crowd } from "./crowd"
import {
  cleanLinen,
  foldedTowel,
  usedLinen,
  usedTowels,
  wetLinen,
  wetTowels,
} from "./linen"
import { litterShape } from "./litter"
import type { Spot } from "./seeThrough"
import { toSpace } from "./space"
import type { Stage } from "./stage"

/*
 * What can lie on a floor or be carried: what lay about at first, bags, cups, sheets and
 * towels.
 */

/**
 * Where something carried is from where a key would be in the same hand: under
 * it, so that both are seen.
 */
const BELOW_HAND = new Vector3(0, -0.32, 0)
/** Towels are held a little higher, on top of any sheets. */
const ON_LINEN = new Vector3(0, -0.12, 0)
/** A big bag hangs lower, with its knot in the hand. */
const BIG_BAG_FROM_HAND = new Vector3(0, -0.53, 0)
/** A cup is held by its side. */
const CUP_FROM_HAND = new Vector3(0, -0.04, 0)

type Size = Readonly<{ width: number; height: number }>

/** The middle of something on a floor, from its corner, and how far it reaches from there. */
export const spotOn = (
  { x, y }: Point,
  { width, height }: Size,
  config: Config,
): Spot => ({
  ...toSpace({ x: x + width / 2, y: y + height / 2 }, 0, config),
  reach: Math.max(width, height) / 2 / config.unitsPerTile,
})

export const createLooseThings = (
  { world, config, inn, material, meshOf, materialOf }: Stage,
  /** Where a key would be in the hand of someone who can be seen: see `Crowd`. */
  handOf: Crowd["handOf"],
  shapes: Readonly<{ cup: BufferGeometry; emptyCup: BufferGeometry }>,
) => {
  const thingShapes = new Map<string, BufferGeometry>()
  /** One for all things of a kind, if they are of one size. */
  const thingShapeOf = (thing: Litter) => {
    const { width, depth } = areaOf(thing, config)
    const name = `${thing.kind}, ${width} x ${depth}`
    const around = { x: -width / 2, z: -depth / 2, width, depth }
    const shape = thingShapes.get(name) ?? litterShape(thing.kind, around)
    thingShapes.set(name, shape)
    return shape
  }
  /**
   * What can lie on a floor, wherever it is now: on a floor, in a room in view,
   * or in the hand of whoever carries it, below any key.
   */
  const things = Object.values(world.rooms).flatMap((room) =>
    room.litter.map((thing) => {
      const mesh = meshOf(thingShapeOf(thing), thing.id)
      inn.add(mesh)
      return { thing, mesh }
    }),
  )
  /**
   * The bags taken out of bins, and the big ones out of cans, by their ids. They are
   * made during play, so each has a mesh only from when it is first seen, of one of two
   * shapes made now.
   */
  const shapeOfBag = bagShape(areaRound(config.bagSize, config))
  const shapeOfBigBag = bigBagShape(areaRound(config.bigBagSize, config))
  const isBig = (id: string) => bagKindOf(id) === "bigBag"
  const bags = new Map<string, Mesh>()
  /** And for the cups of coffee that players bring up, and the empty ones. */
  const cups = new Map<string, Mesh>()
  /**
   * And for sheets and towels that are out of the closet, by what they are, which the
   * machines change.
   */
  const ofCloset = (
    size: Size,
    shapes: Readonly<Record<Linen["is"], BufferGeometry>>,
    fromHand: Vector3,
  ) =>
    (["used", "wet", "clean"] as const).map((is) => ({
      ...{ is, meshes: new Map<string, Mesh>() },
      kind: { shape: shapes[is], size, fromHand },
    }))
  const linens = ofCloset(
    config.linen.size,
    { used: usedLinen(), wet: wetLinen(), clean: cleanLinen() },
    BELOW_HAND,
  )
  const closetTowels = ofCloset(
    config.towel.size,
    { used: usedTowels(), wet: wetTowels(), clean: foldedTowel() },
    ON_LINEN,
  )

  /** The guests who are thieves, by their ids: only those of them carry anything. */
  let thieves: readonly string[] = []
  const carrierOf = (id: string) => {
    if (id === SALLY) return "maid"
    return thieves.includes(id) ? "guest" : "player"
  }

  /**
   * Shows one thing or bag where it is. On a floor, by its room's light,
   * casting a shadow only in the room one is in, as everything there does. In
   * hand, like a key: lit as one, and with no shadow, which beside whoever
   * carries it would look like mud.
   */
  const showThing = (
    mesh: Mesh,
    at: Whereabouts,
    { width, height }: Size,
    maps: readonly string[],
    own: string,
    /** Where it is from the hand it is in. */
    fromHand = BELOW_HAND,
  ) => {
    if (at.kind === "floor") {
      const middle = { x: at.x + width / 2, y: at.y + height / 2 }
      const room = roomAt(world, middle)
      mesh.visible = maps.includes(room)
      mesh.material = materialOf(room)
      mesh.castShadow = room === own
      mesh.position.copy(toSpace(middle, 0, config))
      return
    }
    const hand =
      at.kind === "carried" && handOf({ kind: carrierOf(at.by), id: at.by })
    mesh.visible = Boolean(hand)
    if (!hand) return
    mesh.material = material
    mesh.castShadow = false
    mesh.position.copy(hand).add(fromHand)
  }

  /** What there can be several of, all of one shape. */
  type LooseKind = Readonly<{
    shape: BufferGeometry
    size: Size
    fromHand?: Vector3
  }>
  type LooseThings = Readonly<{
    loose: Readonly<Record<string, Loose>>
    /** Their meshes by their ids */
    meshes: Map<string, Mesh>
    kindOf: (id: string) => LooseKind
  }>
  const bagKind: LooseKind = { shape: shapeOfBag, size: config.bagSize }
  const bigBagKind: LooseKind = {
    ...{ shape: shapeOfBigBag, size: config.bigBagSize },
    fromHand: BIG_BAG_FROM_HAND,
  }
  const cupKind: LooseKind = {
    ...{ shape: shapes.cup, size: config.coffee.cupSize },
    fromHand: CUP_FROM_HAND,
  }
  const usedCupKind: LooseKind = { ...cupKind, shape: shapes.emptyCup }
  /**
   * Shows bags or towels where they are. Each gets a mesh when it is first seen,
   * and loses it once it is gone.
   */
  const showLoose = (
    { loose, meshes, kindOf }: LooseThings,
    maps: readonly string[],
    own: string,
  ) => {
    for (const [id, mesh] of meshes) {
      if (Object.hasOwn(loose, id)) continue
      inn.remove(mesh)
      meshes.delete(id)
    }
    for (const id in loose) {
      const { shape, size, fromHand } = kindOf(id)
      let mesh = meshes.get(id)
      if (!mesh) {
        mesh = meshOf(shape, id)
        meshes.set(id, mesh)
        inn.add(mesh)
      }
      showThing(mesh, loose[id], size, maps, own, fromHand)
    }
  }

  /** The state with what thieves have in hand among all else that is carried. */
  const withStolen = (state: GameState): GameState =>
    state.guests.reduce((all, guest): GameState => {
      const loot = lootInHand(guest)
      if (!loot) return all
      const id = `taken by ${guest.id}`
      const at = { kind: "carried", by: guest.id, is: "clean" } as const
      switch (loot) {
        case "towel":
          return {
            ...all,
            towels: { ...all.towels, [id]: { ...at, count: 1 } },
          }
        case "sheets":
          return { ...all, linen: { ...all.linen, [id]: at } }
        case "mug":
          return { ...all, cups: { ...all.cups, [id]: at } }
      }
    }, state)

  /** All that there can be several of, and is now. */
  const looseIn = (state: GameState): readonly LooseThings[] => [
    {
      ...{ loose: state.bags, meshes: bags },
      kindOf: (id) => (isBig(id) ? bigBagKind : bagKind),
    },
    {
      ...{ loose: state.cups, meshes: cups },
      kindOf: (id) => (isUsedCup(id) ? usedCupKind : cupKind),
    },
    ...(
      [
        [linens, state.linen],
        [closetTowels, state.towels],
      ] as const
    ).flatMap(([kinds, all]) =>
      kinds.map(({ is, meshes, kind }) => ({
        loose: Object.fromEntries(
          Object.entries<Linen>(all).filter(([, at]) => at.is === is),
        ),
        ...{ meshes, kindOf: () => kind },
      })),
    ),
  ]

  /**
   * Everything that lay on a floor at first, every bag, and every towel from the
   * closet, where they are.
   */
  const show = (state: GameState, maps: readonly string[], own: string) => {
    for (const { thing, mesh } of things) {
      showThing(mesh, state.litter[thing.id], thing, maps, own)
    }
    thieves = state.guests.filter(({ thief }) => thief).map(({ id }) => id)
    for (const each of looseIn(withStolen(state))) showLoose(each, maps, own)
  }

  /** Everything of these that lies on a floor. */
  const spotsOnFloors = (state: GameState): Spot[] => {
    const spotOf = (at: Whereabouts, size: Size) =>
      at.kind === "floor" ? [spotOn(at, size, config)] : []
    return [
      ...things.flatMap(({ thing }) => spotOf(state.litter[thing.id], thing)),
      ...looseIn(state).flatMap(({ loose, kindOf }) =>
        Object.entries(loose).flatMap(([id, at]) =>
          spotOf(at, kindOf(id).size),
        ),
      ),
    ]
  }

  return {
    ...{ show, spotsOnFloors },
    /** What there may be none of as play starts. */
    spares: [
      ...[shapeOfBag, shapeOfBigBag, shapes.emptyCup],
      ...[...linens, ...closetTowels].map(({ kind }) => kind.shape),
    ],
  }
}
