import { type Group, Mesh, Vector3, type BufferGeometry } from "three"
import { roomOnTag } from "@/src/sim/bringing"
import { BOX, isOnDesk } from "@/src/sim/boxOnDesk"
import type { Config } from "@/src/sim/config"
import { isAnyOn, isVessel, VESSELS } from "@/src/sim/cooking"
import { COURSES, eatenAtNight, FILLINGS } from "@/src/sim/recipes"
import { isUsedCup } from "@/src/sim/cups"
import { GOODS } from "@/src/sim/goods"
import { KEEPSAKES, keepsakeIdOf, STORY_THINGS } from "@/src/sim/keepsakes"
import { CHEF } from "@/src/sim/hiring"
import { SALLY } from "@/src/sim/housework"
import { bagKindOf } from "@/src/sim/litter"
import { isOnPass } from "@/src/sim/pass"
import { lootInHand } from "@/src/sim/loot"
import { luggageKindOf, pieceOf } from "@/src/sim/luggage"
import { numberIdOf } from "@/src/sim/numbers"
import { isUnpacked } from "@/src/sim/unpacking"
import { OLD_KEYS } from "@/src/sim/oldKeys"
import type {
  GameState,
  Linen,
  Loose,
  Luggage,
  Tray,
  Whereabouts,
} from "@/src/sim/state"
import { isOn, roomAt, type Litter, type Point } from "@/src/sim/world"
import { areaOf, areaRound } from "./areas"
import {
  BASKET_FROM_HAND,
  basketShape,
  inBasketOf,
  placeInBasket,
  scaleInBasket,
} from "./basket"
import { ON_BED } from "./beds"
import { TOPS } from "./furniture"
import { bagShape, bigBagShape } from "./bins"
import type { CartView, OnCart } from "./cartView"
import { BUCKET_LOOKS, bucketShape } from "./buckets"
import type { Crowd } from "./crowd"
import {
  COUNTER,
  inSandwich,
  leftOnTray,
  onTray,
  trayShape,
  VESSEL_SHAPES,
} from "./kitchen"
import { roomCard } from "./orderSlips"
import { goodShape } from "./goods"
import { lyingNumber } from "./doorSigns"
import { keepsakeShape } from "./keepsakes"
import {
  cleanLinen,
  foldedTowel,
  usedLinen,
  usedTowels,
  wetLinen,
  wetTowels,
} from "./linen"
import { litterShape } from "./litter"
import { luggageShape } from "./luggage"
import type { Hooks } from "./keyViews"
import { oldKeyShape } from "./oldKeys"
import type { Spot } from "./seeThrough"
import { toSpace } from "@/src/shared/render/space"
import { toStanding } from "./stairs"
import { workedOut, type Stage } from "./stage"

/*
 * What can lie on a floor or be carried: what lay about at first, bags, cups, trays, sheets,
 * towels, luggage and the numbers of rooms that have fallen off. And the baskets that players carry some of them in.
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
/** Luggage is held by its handle. */
const SUITCASE_FROM_HAND = new Vector3(0, -0.38, 0)
const HOLDALL_FROM_HAND = new Vector3(0, -0.3, 0)
/** Each piece of a guest who has several is so far from the one before it. */
const APART = new Vector3(-0.3, 0, 0.1)
/** A bucket hangs from its handle. */
const BUCKET_FROM_HAND = new Vector3(0, -0.47, 0)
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

/** What there can be several of, all of one shape. */
type LooseKind = Readonly<{
  shape: BufferGeometry
  size: Size
  fromHand?: Vector3 | null
}>
type LuggageOf = Readonly<{
  /** The room on its tag, or null for none yet */
  room: string | null
  into: Group
  meshes: Map<string, Mesh>
  /** One for each that somebody has in hand at once */
  suitcase: readonly LooseKind[]
  holdall: readonly LooseKind[]
  unpacked: Readonly<Record<"suitcase" | "holdall", LooseKind>>
}>
/** What there is for a room: what lies about in it at first, and what has its number on it. */
export type LooseOfRoom = Readonly<{
  things: readonly Readonly<{ thing: Litter; mesh: Mesh }>[]
  number?: LooseKind & Readonly<{ id: string }>
  luggage?: LuggageOf
  /** The card on a tray that the chef has made ready for it. */
  card?: LooseKind & Readonly<{ room: string }>
  /** What there may be none of as it is first shown. */
  spares: readonly BufferGeometry[]
}>

export const createLooseThings = (
  stage: Stage,
  /** Where a key would be in the hand of someone who can be seen: see `Crowd`. */
  { handOf, trayOf }: Pick<Crowd, "handOf" | "trayOf">,
  shapes: Readonly<{ cup: BufferGeometry; emptyCup: BufferGeometry }>,
  {
    ofRooms,
    piecesOn,
  }: Readonly<{
    /** What there is for each room that there is now: see `ofRoom`. */
    ofRooms: () => readonly LooseOfRoom[]
    piecesOn: CartView["piecesOn"]
  }>,
) => {
  const { config, inn, material, meshOf, materialOf } = stage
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
   * The bags taken out of bins, and the big ones out of cans, by their ids. They are
   * made during play, so each has a mesh only from when it is first seen, of one of two
   * shapes made now.
   */
  const shapeOfBag = bagShape(areaRound(config.bagSize, config))
  const shapeOfBigBag = bigBagShape(areaRound(config.bigBagSize, config))
  const isBig = (id: string) => bagKindOf(id) === "bigBag"
  const bags = new Map<string, Mesh>()
  /** The good things of the inn, which are kept among them, each of its own shape. */
  const goodKinds = new Map<string, LooseKind>(
    GOODS.map(({ id, kind }) => [
      id,
      { shape: goodShape(kind), size: config.goodSize, fromHand: BELOW_HAND },
    ]),
  )
  /** And for the cups of coffee that players bring up, and the empty ones. */
  const cups = new Map<string, Mesh>()
  const oldKeys = new Map<string, Mesh>()
  /** And for the numbers of rooms that are off their doors, each of its own shape. */
  const numbers = new Map<string, Mesh>()
  /** And for what a guest has given away, of which there is one each. */
  const keepsakes = new Map<string, Mesh>()
  const keepsakeKinds: Readonly<
    Record<string, Readonly<{ shape: BufferGeometry; size: Size }>>
  > = {
    ...Object.fromEntries(
      [...KEEPSAKES, ...STORY_THINGS].map((kind) => [
        keepsakeIdOf(kind),
        { shape: keepsakeShape(kind), size: config.keepsakes.size },
      ]),
    ),
    [BOX]: { shape: keepsakeShape("box"), size: config.mother.size },
  }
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

  const shapeOfBasket = basketShape()
  /** Of each player who has had something in theirs, by the ids of players. */
  const baskets = new Map<string, Mesh>()
  /** Which one each thing in a basket is of all in there, by the ids of things. */
  const packed = new Map<string, number>()
  const inBasket = new Vector3()
  /** Shows the baskets with something in them, and notes what is in there. */
  const showBaskets = (state: GameState) => {
    packed.clear()
    for (const mesh of baskets.values()) mesh.visible = false
    for (const player of state.players) {
      const ids = inBasketOf(state, player)
      if (ids.length === 0) continue
      ids.forEach((id, i) => packed.set(id, i))
      let mesh = baskets.get(player.id)
      if (!mesh) {
        mesh = meshOf(shapeOfBasket, `${player.id}: basket`)
        mesh.material = material
        mesh.castShadow = false
        baskets.set(player.id, mesh)
        inn.add(mesh)
      }
      const hand = handOf({ kind: "player", id: player.id })
      mesh.visible = hand !== null
      if (hand) mesh.position.copy(hand).add(BASKET_FROM_HAND)
    }
  }

  /** The guests who are there, by their ids: they carry luggage, loot, and what one gave away. */
  let guestIds: ReadonlySet<string> = new Set()

  /**
   * Shows one thing or bag where it is. On a floor, by its room's light,
   * casting a shadow only in the room one is in, as everything there does. In
   * hand, like a key: lit as one, and with no shadow, which beside whoever
   * carries it would look like mud.
   */
  const showThing = (
    mesh: Mesh,
    id: string,
    at: Whereabouts,
    { width, height }: Size,
    maps: readonly string[],
    own: string,
    /** Where it is from the hand it is in, or null for a tray, which is in both. */
    fromHand: Vector3 | null = BELOW_HAND,
  ) => {
    const index = at.kind === "carried" ? packed.get(id) : undefined
    const widest = Math.max(width, height) / config.unitsPerTile
    mesh.scale.setScalar(index === undefined ? 1 : scaleInBasket(widest))
    if (at.kind === "floor") {
      const middle = { x: at.x + width / 2, y: at.y + height / 2 }
      const room = roomAt(stage.world, middle)
      mesh.visible = maps.includes(room)
      mesh.material = materialOf(room)
      mesh.castShadow = room === own
      mesh.rotation.y = 0
      const isOnBed = beds().some((bed) => isOn(middle, bed))
      const isUp = id === BOX && isOnDesk(stage.world, at, config)
      const isReady = fromHand === null && isOnPass(stage.world, at, config)
      const from = isOnBed ? ON_BED : isUp ? TOPS.desk : isReady ? COUNTER : 0
      mesh.position.copy(toStanding(stage.world, middle, from, config))
      return
    }
    const tray =
      fromHand === null &&
      at.kind === "carried" &&
      trayOf({ kind: holderOf(at.by), id: at.by })
    if (tray) {
      mesh.visible = true
      mesh.material = material
      mesh.castShadow = false
      mesh.position.copy(tray.at)
      mesh.rotation.y = tray.heading
      return
    }
    const hand =
      fromHand !== null &&
      at.kind === "carried" &&
      handOf({ kind: holderOf(at.by), id: at.by })
    mesh.visible = Boolean(hand)
    if (!hand) return
    mesh.material = material
    mesh.castShadow = false
    mesh.rotation.y = 0
    mesh.position
      .copy(hand)
      .add(index === undefined ? fromHand : placeInBasket(index, inBasket))
  }

  /** Who has something in hand, by the id of whoever it is. */
  const holderOf = (by: string) => {
    if (by === SALLY) return "maid"
    if (Object.hasOwn(config.cleaners, by)) return "cleaner"
    if (by === CHEF) return "chef"
    return guestIds.has(by) ? "guest" : "player"
  }

  /** A bucket for each of the ways that one looks, by how full it is. */
  const buckets = new Map<string, Mesh>()
  const bucketShapes = Array.from({ length: BUCKET_LOOKS }, (_, i) =>
    bucketShape(
      i / (BUCKET_LOOKS - 1),
      areaRound(config.leaks.bucketSize, config),
    ),
  )
  const beds = workedOut(stage, ({ rooms }) =>
    Object.values(rooms).flatMap(({ fixtures }) =>
      fixtures.filter(({ type }) => type === "bed"),
    ),
  )

  type LooseThings = Readonly<{
    loose: Readonly<Record<string, Loose | Luggage>>
    /** Their meshes by their ids */
    meshes: Map<string, Mesh>
    kindOf: (id: string) => LooseKind
    /** Where they go, if not in the inn as all others */
    into?: Group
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
  const oldKeyKinds = new Map(
    OLD_KEYS.map((id): [string, LooseKind] => [
      id,
      {
        ...{ shape: oldKeyShape(id), size: config.lockedIn.keySize },
        fromHand: ON_LINEN,
      },
    ]),
  )
  const usedCupKind: LooseKind = { ...cupKind, shape: shapes.emptyCup }
  const { sizes, pieces } = config.luggage
  /** The luggage of the guest of a room, or of one who has none yet, as that is on its tag. */
  const luggageFor = (hook: Hooks[number] | null, into: Group): LuggageOf => {
    const unpackedOf = (kind: keyof typeof sizes): LooseKind => {
      const size = sizes[kind]
      const shape = luggageShape(kind, areaRound(size, config), hook, true)
      return { shape, size, fromHand: null }
    }
    const kindFor = (kind: keyof typeof sizes, fromHand: Vector3) => {
      const size = sizes[kind]
      const shape = luggageShape(kind, areaRound(size, config), hook)
      // Only guests have more than one in hand, all of which are theirs.
      return Array.from({ length: pieces.to }, (_, i) => ({
        ...{ shape, size },
        fromHand: APART.clone().multiplyScalar(i).add(fromHand),
      }))
    }
    return {
      ...{ room: hook?.room ?? null, into },
      meshes: new Map<string, Mesh>(),
      suitcase: kindFor("suitcase", SUITCASE_FROM_HAND),
      holdall: kindFor("holdall", HOLDALL_FROM_HAND),
      unpacked: {
        suitcase: unpackedOf("suitcase"),
        holdall: unpackedOf("holdall"),
      },
    }
  }
  const spareLuggage = ({ suitcase, holdall, unpacked }: LuggageOf) => [
    suitcase[0].shape,
    holdall[0].shape,
    unpacked.suitcase.shape,
    unpacked.holdall.shape,
  ]
  const ofNobody = luggageFor(null, inn)
  const ofRoom = (
    { world, inn: into }: Pick<Stage, "world" | "inn">,
    map: string,
    /** Where its key hangs, if it has one. */
    hook: Hooks[number] | undefined,
  ): LooseOfRoom => {
    /**
     * What can lie on a floor, wherever it is now: on a floor, in a room in view,
     * or in the hand of whoever carries it, below any key.
     */
    const things = world.rooms[map].litter.map((thing) => {
      const mesh = meshOf(thingShapeOf(thing), thing.id)
      into.add(mesh)
      return { thing, mesh }
    })
    const number = hook && {
      id: numberIdOf(hook.room),
      ...{ shape: lyingNumber(hook), size: config.numbers.size },
    }
    const luggage = hook && luggageFor(hook, into)
    const guestRoom = Object.hasOwn(world.guestRooms, map)
      ? world.guestRooms[map]
      : undefined
    const card = guestRoom && {
      ...{ room: map, shape: roomCard(guestRoom.keySlot.label) },
      ...{ size: config.breakfast.traySize, fromHand: null },
    }
    return {
      ...{ things, number, luggage, card },
      spares: [
        ...(number ? [number.shape] : []),
        ...(card ? [card.shape] : []),
        ...(luggage ? spareLuggage(luggage) : []),
      ],
    }
  }
  /** Shows a piece of luggage on the cart, if that is in view. */
  const showOnCart = (mesh: Mesh, piece: OnCart | undefined, own: string) => {
    mesh.visible = piece !== undefined
    if (!piece) return
    const { at, heading, room } = piece
    mesh.position.copy(at)
    mesh.rotation.y = heading
    mesh.material = room === null ? material : materialOf(room)
    mesh.castShadow = room === own
  }
  const luggageThings = (state: GameState): LooseThings[] =>
    [
      ofNobody,
      ...ofRooms().flatMap(({ luggage }) => (luggage ? [luggage] : [])),
    ].map(({ room, meshes, into, unpacked, ...kinds }) => ({
      loose: Object.fromEntries(
        Object.entries(state.luggage).filter(
          ([id]) => roomOnTag(state, id) === room,
        ),
      ),
      ...{ meshes, into },
      kindOf: (id) => {
        if (isUnpacked(stage.world, state, id, config))
          return unpacked[luggageKindOf(id)]
        const at = state.luggage[id]
        const piece = pieceOf(id)
        const isOwn = at.kind === "carried" && at.by === piece?.owner
        return kinds[luggageKindOf(id)][isOwn ? piece!.number - 1 : 0]
      },
    }))
  /** A tray or a pan, and each thing that can be on it, in the same place. */
  const partOf = (
    shape: BufferGeometry,
    isOn: (tray: Tray, id: string) => boolean,
  ) => ({
    ...{ isOn, meshes: new Map<string, Mesh>() },
    kind: {
      ...{ shape, size: config.breakfast.traySize },
      fromHand: null,
    },
  })
  const ofTray = (shape: BufferGeometry, isOn: (tray: Tray) => boolean) =>
    partOf(shape, (tray, id) => !isVessel(id) && isOn(tray))
  const wholeTrays = ofTray(trayShape(), () => true)
  const trayParts = [
    ...VESSELS.flatMap((vessel) => {
      const { empty, burnt } = VESSEL_SHAPES[vessel]
      return [
        // Who carries a pan has its handle to them.
        partOf(empty().rotateY(Math.PI), (_, id) => id === vessel),
        partOf(burnt(), (pan, id) => id === vessel && isAnyOn(pan)),
      ]
    }),
    wholeTrays,
    ofTray(leftOnTray(), ({ used }) => used === true),
    ...COURSES.flatMap((course) =>
      (["good", "burnt"] as const).map((how) =>
        ofTray(onTray[course](how), (tray) => tray[course] === how),
      ),
    ),
    ...FILLINGS.map((each) =>
      ofTray(
        inSandwich(each),
        ({ fillings }) => fillings?.includes(each) === true,
      ),
    ),
  ]
  /** The cards on trays that the chef has made ready, each with the number of a room. */
  const cards = new Map<string, Mesh>()
  const cardThings = ({ trays, guests }: GameState): LooseThings => {
    const rooms = new Map<string, string>()
    const loose: Record<string, Loose> = {}
    for (const [id, tray] of Object.entries(trays)) {
      const room = guests.find((guest) => guest.id === tray.for)?.room
      if (!room) continue
      rooms.set(`card of ${id}`, room)
      loose[`card of ${id}`] = tray
    }
    return {
      loose,
      meshes: cards,
      kindOf: (id) =>
        ofRooms().find(({ card }) => card?.room === rooms.get(id))!.card!,
    }
  }
  /**
   * Shows bags or towels where they are. Each gets a mesh when it is first seen,
   * and loses it once it is gone.
   */
  const showLoose = (
    { loose, meshes, kindOf, into = inn }: LooseThings,
    maps: readonly string[],
    own: string,
    onCart: ReturnType<typeof piecesOn>,
  ) => {
    for (const [id, mesh] of meshes) {
      if (Object.hasOwn(loose, id)) continue
      into.remove(mesh)
      meshes.delete(id)
    }
    for (const id in loose) {
      const { shape, size, fromHand } = kindOf(id)
      let mesh = meshes.get(id)
      if (!mesh) {
        mesh = meshOf(shape, id)
        meshes.set(id, mesh)
        into.add(mesh)
      }
      mesh.geometry = shape
      if (loose[id].kind === "onCart") showOnCart(mesh, onCart.get(id), own)
      else showThing(mesh, id, loose[id], size, maps, own, fromHand)
    }
  }

  /** The state with what thieves and who eats at night have in hand among all else that is carried. */
  const withStolen = (state: GameState): GameState =>
    state.guests.reduce((all, guest): GameState => {
      const id = `taken by ${guest.id}`
      if (guest.cheese?.does === "eats") {
        const tray: Tray = {
          ...{ kind: "carried", by: guest.id },
          ...eatenAtNight(config),
        }
        return { ...all, trays: { ...all.trays, [id]: tray } }
      }
      const loot = lootInHand(guest)
      if (!loot) return all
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
      kindOf: (id) => goodKinds.get(id) ?? (isBig(id) ? bigBagKind : bagKind),
    },
    {
      ...{ loose: state.cups, meshes: cups },
      kindOf: (id) => (isUsedCup(id) ? usedCupKind : cupKind),
    },
    ...luggageThings(state),
    ...trayParts.map(({ isOn, meshes, kind }) => ({
      loose: Object.fromEntries(
        Object.entries(state.trays).filter(([id, tray]) => isOn(tray, id)),
      ),
      ...{ meshes, kindOf: () => kind },
    })),
    cardThings(state),
    {
      ...{ loose: state.oldKeys, meshes: oldKeys },
      kindOf: (id) => oldKeyKinds.get(id)!,
    },
    {
      ...{ loose: state.numbers, meshes: numbers },
      kindOf: (id) =>
        ofRooms().find(({ number }) => number?.id === id)!.number!,
    },
    {
      ...{ loose: state.buckets, meshes: buckets },
      kindOf: (id) => {
        const share = state.buckets[id].water / config.leaks.holds
        return {
          shape: bucketShapes[Math.ceil(share * (BUCKET_LOOKS - 1))],
          size: config.leaks.bucketSize,
          fromHand: BUCKET_FROM_HAND,
        }
      },
    },
    {
      ...{ loose: state.keepsakes, meshes: keepsakes },
      kindOf: (id) => keepsakeKinds[id],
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
    showBaskets(state)
    for (const { things } of ofRooms())
      for (const { thing, mesh } of things)
        showThing(mesh, thing.id, state.litter[thing.id], thing, maps, own)
    const onCart = piecesOn(state)
    guestIds = new Set(state.guests.map(({ id }) => id))
    for (const each of looseIn(withStolen(state)))
      showLoose(each, maps, own, onCart)
  }

  /** Everything of these that lies on a floor. */
  const spotsOnFloors = (state: GameState): Spot[] => {
    const spotOf = (at: Whereabouts, size: Size) =>
      at.kind === "floor" ? [spotOn(at, size, config)] : []
    return [
      ...ofRooms().flatMap(({ things }) =>
        things.flatMap(({ thing }) => spotOf(state.litter[thing.id], thing)),
      ),
      ...looseIn(state).flatMap(({ loose, kindOf }) =>
        Object.entries(loose).flatMap(([id, at]) =>
          spotOf(at, kindOf(id).size),
        ),
      ),
    ]
  }

  return {
    ...{ ofRoom, show, spotsOnFloors },
    /** What a tray is drawn as, once it has been. */
    trayOn: (id: string) => wholeTrays.meshes.get(id),
    /** What there may be none of as play starts. */
    spares: [
      ...[shapeOfBag, shapeOfBigBag, shapeOfBasket, shapes.emptyCup],
      ...bucketShapes,
      ...[...goodKinds.values()].map(({ shape }) => shape),
      ...[...linens, ...closetTowels, ...trayParts].map(
        ({ kind }) => kind.shape,
      ),
      ...spareLuggage(ofNobody),
      ...[...oldKeyKinds.values()].map(({ shape }) => shape),
      ...Object.values(keepsakeKinds).map(({ shape }) => shape),
    ],
  }
}
