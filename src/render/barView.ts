import { type BufferGeometry, Group, type Mesh, Vector3 } from "three"
import { glassesOf } from "@/src/sim/barWork"
import { barStationsIn, glassAt, type Station } from "@/src/sim/barStations"
import type { Drink, GameState, Guest } from "@/src/sim/state"
import { seatWith } from "@/src/sim/seats"
import { middleOf } from "@/src/sim/world"
import { TRAY_AT } from "./acting"
import { areaOf } from "./areas"
import { sipsAt } from "./barPoses"
import {
  beerInMug,
  GLASS_LOOKS,
  glassShape,
  IN_MUG,
  lookOf,
  mug,
  type GlassLook,
} from "./barGlasses"
import {
  BAR_TOP,
  beerTap,
  bottle,
  STOOL,
  TABLE_TOP,
  tapHandle,
} from "./barRoom"
import type { Crowd } from "./crowd"
import { lerp, smooth } from "@/src/shared/render/easing"
import { secondsOf, type Frame } from "./frame"
import { COUNTER } from "./kitchen"
import { SEATED } from "./seatPoses"
import {
  BRASS,
  cutout,
  glazed,
  join,
  polished,
  post,
  spindle,
  varnished,
  type Corner,
} from "@/src/shared/render/shapes"
import { toSpace } from "@/src/shared/render/space"
import type { Stage } from "./stage"

/*
 * What goes on in the bar: its glasses, clean, full, empty and in the sink, the drink that
 * somebody makes, and over each guest who waits a card with what they have ordered. The
 * room itself is in barRoom.ts.
 */

/** Which way the camera is, for a card to face it. */
const TO_CAMERA = Math.PI / 4
/** How high the middle of a card is over the seat of a guest. */
const OVER_SEAT = 1.42
/** Full glasses are a little larger on it than they are. */
const ON_CARD = 2.1
/** How much brighter it is than what is around it. */
const CARD_LIGHT = 1.9
/** Where the clean glasses stand: on the board beside the sink, in rows of three. */
const RACK = { x: 1.24, z: 0.28, apart: 0.27, rows: 0.24, up: COUNTER + 0.02 }
/** Where the glass is of who pours, from the hand with the bottle: to their right, and down. */
const POURS = { right: 0.3, down: 0.2, ahead: 0.14 }
const TAP_SIZE = 1.35
/** Where the mug stands under the spout, from the middle of the tap. */
const UNDER_SPOUT = { x: 0, z: -0.16 * TAP_SIZE - 0.02 }
/** From the hand that holds it, how far down the middle of a bottle or a shaker is. */
const HELD_DOWN = 0.12

/** A round card with a rim, and a point at its foot, over whom it is about. */
const card = (): BufferGeometry[] => {
  const round = (radius: number): Corner[] => [
    [0, -radius - 0.13],
    ...Array.from({ length: 25 }, (_, i): Corner => {
      const turn = -Math.PI / 2 + 0.35 + ((2 * Math.PI - 0.7) * i) / 24
      return [radius * Math.cos(turn), radius * Math.sin(turn)]
    }),
  ]
  return [
    varnished(cutout(round(0.36), -0.03, 0.03, 0x6b2f1e)),
    cutout(round(0.32), 0, 0.012, 0xfbf1da),
  ]
}

/** Brighter than anything else in the same light, as if with a lamp of its own. */
const brightened = (shape: BufferGeometry, by: number) => {
  const colors = shape.getAttribute("color")
  for (let i = 0; i < colors.count; i += 1)
    colors.setXYZ(
      i,
      by * colors.getX(i),
      by * colors.getY(i),
      by * colors.getZ(i),
    )
  return shape
}

const orderShape = (drink: Drink) =>
  brightened(
    join([
      ...card(),
      glassShape(drink)
        .scale(ON_CARD, ON_CARD, 0.35 * ON_CARD)
        .translate(-0.02, drink === "whiskey" ? -0.15 : -0.24, 0.08),
    ]),
    CARD_LIGHT,
  )

/** Of steel, with a cap. Around its middle. */
const shaker = () =>
  join([
    polished(
      spindle(
        { x: 0, z: 0 },
        [
          [0, -0.13],
          [0.06, -0.13],
          [0.08, 0.05],
          [0.05, 0.1],
          [0.045, 0.15],
          [0, 0.16],
        ],
        ...([0xd3d8dc, 16] as const),
      ),
    ),
    polished(post({ x: 0, z: 0 }, 0.083, 0.083, 0.035, 0.014, BRASS)),
  ])

const tray = () =>
  join([
    varnished(
      spindle(
        { x: 0, z: 0 },
        [
          [0, 0],
          [0.27, 0],
          [0.29, 0.035],
          [0.265, 0.035],
          [0.25, 0.012],
          [0, 0.012],
        ],
        ...([0x4a2016, 24] as const),
      ),
    ),
  ])

/** Beer that runs down the side of a mug, and lies about its foot. */
const overflow = () =>
  join([
    spindle(
      { x: 0, z: 0 },
      [
        [0, 0.27],
        [0.09, 0.24],
        [0.092, 0.03],
        [0.17, 0.008],
        [0.18, 0],
      ],
      ...([0xfff1cf, 12] as const),
    ),
  ])

const isOnStool = (guest: Guest) => guest.seat?.includes("stool") ?? false

/** What goes on in a room, if that is the bar. */
export const createBarView = (
  stage: Stage,
  map: string,
  { trayOf, handsetOf }: Pick<Crowd, "trayOf" | "handsetOf">,
) => {
  const { world, config, inn, materialOf, material, meshOf, roomOf } = stage
  if (map !== world.bar) return undefined
  const own = materialOf(map)
  const { furniture } = world.rooms[map]
  const group = new Group()
  roomOf(map).group.add(group)
  const add = (shape: BufferGeometry, name: string) => {
    const mesh = meshOf(shape, name, own)
    mesh.visible = false
    group.add(mesh)
    return mesh
  }
  const looks = Object.fromEntries(
    GLASS_LOOKS.map((look) => [look, glassShape(look)]),
  ) as Record<GlassLook, BufferGeometry>
  const stations = Object.fromEntries(
    barStationsIn(world).map((area) => [
      area.id,
      toSpace(middleOf(area), 0, config),
    ]),
  ) as Partial<Record<Station, ReturnType<typeof toSpace>>>

  const sink = furniture.find(({ kind }) => kind === "barsink")
  const basin = sink && areaOf(sink, config)
  const clean = Array.from({ length: config.bar.glasses }, (_, i) => {
    const mesh = add(looks.empty, `clean glass ${i + 1}`)
    if (basin)
      mesh.position.set(
        basin.x + RACK.x + (i % 3) * RACK.apart,
        RACK.up,
        basin.z + RACK.z + Math.floor(i / 3) * RACK.rows,
      )
    return mesh
  })
  const glasses = Array.from({ length: config.bar.glasses }, (_, i) => ({
    id: `glass-${i + 1}`,
    mesh: add(looks.empty, `glass-${i + 1}`),
  }))
  const orderShapes: Readonly<Record<Drink, BufferGeometry>> = {
    whiskey: orderShape("whiskey"),
    beer: orderShape("beer"),
    cocktail: orderShape("cocktail"),
  }
  const orders = (world.barSeats ?? []).map(() => {
    const mesh = add(orderShapes.beer, "order")
    mesh.castShadow = false
    mesh.rotation.order = "YXZ"
    mesh.rotation.set(-0.3, TO_CAMERA, 0)
    return mesh
  })

  const tap = stations.beer
  const column = add(join(beerTap()), "beer tap")
  const handle = add(join(tapHandle()), "tap handle")
  const filled = add(join(mug()), "mug under the tap")
  const beer = add(join(beerInMug()), "beer in the glass")
  const over = add(overflow(), "beer running over")
  const stream = add(
    join([glazed(post({ x: 0, z: 0 }, 0.012, 0.012, 0, 1, 0xf0ab2c))]),
    "what is poured",
  )
  if (tap) {
    const spot = [tap.x + UNDER_SPOUT.x, tap.z + UNDER_SPOUT.z] as const
    column.visible = handle.visible = true
    // Larger than life, as it is behind so many heads
    column.scale.setScalar(TAP_SIZE)
    handle.scale.setScalar(TAP_SIZE)
    column.position.set(tap.x, BAR_TOP, tap.z)
    handle.position.set(tap.x, BAR_TOP + 0.38 * TAP_SIZE, tap.z)
    filled.position.set(spot[0], BAR_TOP + 0.015, spot[1])
    beer.position.set(spot[0], BAR_TOP + 0.015 + IN_MUG.from, spot[1])
    over.position.copy(filled.position)
  }
  const whiskey = add(
    join(
      bottle(
        { x: 0, z: 0 },
        -0.2,
        0.42,
        { glass: 0xb8742a, label: 0xf4e6c8 },
        0.07,
      ),
    ),
    "bottle being poured",
  )
  const shaken = add(shaker(), "shaker")
  shaken.scale.setScalar(1.3)
  const made = add(looks.whiskey, "glass being filled")

  const trayShape = tray()
  const trays = new Map<string, { board: Mesh; group: Group }>()
  /** One for whoever plays, made as they join. */
  const trayFor = (id: string) => {
    const known = trays.get(id)
    if (known) return known
    const board = meshOf(trayShape, `tray of ${id}`, material)
    board.castShadow = false
    const one = { board, group: new Group() }
    one.group.add(board)
    inn.add(one.group)
    trays.set(id, one)
    return one
  }

  const hand = new Vector3()

  /** The glass of a guest goes up to their mouth now and then. */
  const sipped = (
    mesh: Mesh,
    guest: Guest | undefined,
    seconds: number,
    isCalm: boolean,
  ) => {
    if (!guest || isCalm || guest.bar?.until === undefined) return
    const up = sipsAt(guest.id, seconds)
    if (up === 0) return
    const held = handsetOf({ kind: "guest", id: guest.id })
    if (!held) return
    hand.copy(held.at)
    hand.y -= 0.07
    mesh.position.lerp(inRoom(hand), up)
  }
  /** Where a place in the inn is in the group of the room. */
  const inRoom = (at: Vector3) => {
    group.updateWorldMatrix(true, false)
    return group.worldToLocal(at)
  }

  const showGlasses = (state: GameState, seconds: number, isCalm: boolean) => {
    const used = state.bar?.glasses ?? {}
    const out = Object.keys(used).length
    clean.forEach((mesh, i) => {
      mesh.visible = i < config.bar.glasses - out
    })
    let sunk = 0
    for (const { id, mesh } of glasses) {
      const glass = used[id]
      mesh.visible = glass !== undefined
      if (!glass) continue
      mesh.geometry = looks[lookOf(glass)]
      mesh.rotation.set(0, 0.6, 0)
      const { at } = glass
      if (at.kind === "seat") {
        const seat = seatWith(stage.world, at.seat)
        if (!seat) continue
        const { x, z } = toSpace(glassAt(stage.world, seat), 0, config)
        const top = seat.kind === "stool" ? BAR_TOP : TABLE_TOP
        mesh.position.set(x, top, z)
        sipped(
          mesh,
          state.guests.find((guest) => guest.seat === at.seat),
          ...([seconds, isCalm] as const),
        )
      } else if (at.kind === "sink") {
        if (!basin) continue
        // They lie about in it.
        mesh.position.set(
          basin.x + 0.32 + (sunk % 3) * 0.17,
          COUNTER + 0.08 + 0.05 * Math.floor(sunk / 3),
          basin.z + 0.32 + 0.12 * (sunk % 2),
        )
        mesh.rotation.set(1.2, 1.3 * sunk, 0)
        sunk += 1
      } else {
        const held = trayOf({ kind: "player", id: at.by })
        mesh.visible = held !== null
        if (!held) continue
        const all = glassesOf(state.bar, at.by)
        const aside =
          all.length < 2 ? 0 : all.findIndex((each) => each.id === id) - 0.5
        mesh.position.set(
          held.at.x + 0.24 * aside * Math.cos(held.heading),
          held.at.y + TRAY_AT.glasses + 0.015,
          held.at.z - 0.24 * aside * Math.sin(held.heading),
        )
        inRoom(mesh.position)
      }
    }
  }

  const showTrays = (state: GameState) => {
    for (const { id } of state.players) {
      const has = glassesOf(state.bar, id).length > 0
      if (!has && !trays.has(id)) continue
      const one = trayFor(id)
      const held = has ? trayOf({ kind: "player", id }) : null
      one.group.visible = held !== null
      if (!held) continue
      one.group.position.copy(held.at)
      one.group.position.y += TRAY_AT.glasses
    }
    for (const [id, one] of trays)
      if (!state.players.some((player) => player.id === id))
        one.group.visible = false
  }

  const showOrders = (state: GameState, seconds: number, isCalm: boolean) => {
    const waiting = state.guests.filter(
      ({ plan, bar: visit }) => plan === "sit" && visit?.wants !== undefined,
    )
    orders.forEach((mesh, i) => {
      const guest = waiting[i]
      mesh.visible = guest !== undefined
      if (!guest) return
      const wants = guest.bar!.wants!
      mesh.name = `order: ${wants}`
      mesh.geometry = orderShapes[wants]
      const seat = seatWith(stage.world, guest.seat)
      if (!seat) return
      const { x, z } = toSpace(seat.down, 0, config)
      const bobs = isCalm ? 0 : 0.025 * Math.sin(2 * seconds + 2 * i)
      const up = isOnStool(guest) ? STOOL : SEATED
      mesh.position.set(x, up + OVER_SEAT + bobs, z)
    })
  }

  const showMaking = (state: GameState, seconds: number, isCalm: boolean) => {
    const { pours = {} } = state.bar ?? {}
    const going = (id: Drink) => (pours[id]?.over ? undefined : pours[id])
    const pint = going("beer")
    filled.visible = beer.visible = pint !== undefined
    over.visible = (pint?.steps ?? 0) >= config.bar.tap.over
    // Pulled towards who serves
    handle.rotation.x = pint ? -0.9 : 0
    const strong = going("whiskey")
    const mixed = going("cocktail")
    whiskey.visible = strong !== undefined
    shaken.visible = mixed !== undefined
    made.visible = strong !== undefined
    stream.visible = pint !== undefined || strong !== undefined
    if (pint && tap) {
      const { workSteps } = config.bar.drinks.beer
      beer.scale.y = Math.max(0.03, Math.min(1.1, pint.steps / workSteps))
      const from = beer.position.y + IN_MUG.high * beer.scale.y
      stream.scale.set(1, BAR_TOP + 0.28 * TAP_SIZE - from, 1)
      stream.position.set(beer.position.x, from, beer.position.z)
    }
    const pouring =
      strong && handsetOf({ kind: "player", id: strong.by }, "left")
    if (strong && pouring) {
      const { heading } = pouring
      hand.copy(pouring.at)
      hand.x += POURS.ahead * Math.sin(heading)
      hand.z += POURS.ahead * Math.cos(heading)
      const { x: from, y: high, z: deep } = inRoom(hand)
      const x = from - POURS.right * Math.cos(heading)
      const z = deep + POURS.right * Math.sin(heading)
      const low = high - POURS.down
      made.position.set(x, low, z)
      const down = smooth(
        strong.steps / Math.max(1, 0.25 * config.bar.drinks.whiskey.workSteps),
      )
      whiskey.position.set(from, high + 0.14, deep)
      whiskey.rotation.set(0, heading, lerp(0, 1.95, down), "YXZ")
      stream.scale.set(0.8, 0.22 * down, 0.8)
      stream.position.set(x, low + 0.09, z)
    }
    if (mixed) {
      const held = handsetOf({ kind: "player", id: mixed.by }, "left")
      if (held) {
        hand.copy(held.at)
        shaken.position.copy(inRoom(hand)).y += HELD_DOWN - 0.02
      }
      shaken.rotation.z = isCalm ? 0.5 : 0.5 + 0.35 * Math.sin(26 * seconds)
    }
  }

  return {
    show: (frame: Frame, maps: readonly string[], isCalm: boolean) => {
      const { current } = frame
      group.visible = maps.includes(map)
      if (current.bar?.glasses || trays.size > 0) showTrays(current)
      if (!group.visible) return
      const seconds = secondsOf(frame, config)
      showGlasses(current, seconds, isCalm)
      showOrders(current, seconds, isCalm)
      showMaking(current, seconds, isCalm)
    },
    /** Takes away what isn't in the room itself. */
    dispose: () => {
      for (const one of trays.values()) inn.remove(one.group)
    },
  }
}
