import { Color, type BufferGeometry } from "three"
import { dishOf, isAtDinner, isDinnerOn } from "@/src/sim/dinner"
import type { GameState } from "@/src/sim/state"
import { roomAt } from "@/src/sim/world"
import { areaOf, middleOf } from "./areas"
import type { Daylight, Shine } from "./daylight"
import { secondsOf, type Frame } from "./frame"
import { TOPS } from "./furniture"
import { createPuffs } from "./puffs"
import type { createShine } from "./shine"
import { potShape } from "./soup"
import {
  ball,
  block,
  glazed,
  join,
  rod,
  spindle,
  varnished,
  type Area,
  type Spot,
} from "@/src/shared/render/shapes"
import { toSpace } from "@/src/shared/render/space"
import type { Stage } from "./stage"

/*
 * A hot dinner in the lobby: a pot that steams between candles on the low table, and steam
 * over what each of them has in hand. For soup nobody has lit any, and at a feast there is a roast. Only an inn that has dinners has any of it, so it is made
 * when it is first shown. The first of all has candles all along the front desk as well. What they hold is their cup: see carrying.ts.
 */

const STEAM = new Color(0xfff4e2)
/** Where candles stand, from the middle of the table, and how tall they are. */
const CANDLES = [
  { x: -0.84, z: -0.32, tall: 0.24 },
  { x: -0.84, z: 0.34, tall: 0.15 },
  { x: 0.02, z: 0.36, tall: 0.18 },
  { x: 0.9, z: -0.36, tall: 0.27 },
] as const
/** And the pot, clear of the flowers in the middle. */
const POT_AT = { x: 0.5, z: -0.02 }
/** How high the cup of who sits or stands is, from the floor. */
const CUP = { sits: 0.78, stands: 0.8 }
/** And where, from the middle of who has it. */
const IN_HAND = { ahead: 0.42, right: 0.26 }
/** How far east and south each way of looking goes. */
const AHEAD = {
  ...{ south: [0, 1], north: [0, -1], east: [1, 0], west: [-1, 0] },
} as const

const candle = ({ x, z }: Spot, up: number, tall: number) => [
  glazed(
    spindle(
      { x, z },
      [
        [0, up],
        [0.07, up],
        [0.085, up + 0.02],
        [0.03, up + 0.015],
      ],
      ...([0x2f8f86, 16] as const),
    ),
  ),
  spindle(
    { x, z },
    [
      [0.032, up + 0.01],
      [0.03, up + tall],
      [0, up + tall],
    ],
    ...([0xf3e6c8, 12] as const),
  ),
]

const flame = (at: Spot, up: number) =>
  ball(at, up + 0.045, 0.03, 0xffcf7a, 1.8)

/** What is in the pot. */
const inPot = (up: number, color: number) =>
  ball(POT_AT, up + 0.24, 0.27, color, 0.08)

const [CHINA, ROAST, BONE, CRUST] = [0xf1ece0, 0xa8561f, 0xf7efdc, 0xc98a45]
/** Where the roast of a feast lies, and the bread beside it. */
const ROAST_AT = { x: -0.42, z: 0.06 }
const LOAVES = [
  { x: 0.02, z: -0.33 },
  { x: -0.36, z: -0.34 },
] as const

/** What there is at a feast besides: a bird on a dish with all that goes with it, and bread. */
const feastOn = (up: number) => {
  const { x, z } = ROAST_AT
  const at = (east: number, south: number) => ({ x: x + east, z: z + south })
  const leg = (side: number) => [
    ball({ x: 0, z: 0 }, 0, 0.065, ROAST)
      .scale(1.5, 1, 1)
      .translate(x + 0.13, up + 0.12, z + side * 0.1),
    rod(
      [
        [x + 0.2, up + 0.13, z + side * 0.1],
        [x + 0.31, up + 0.17, z + side * 0.08],
      ],
      ...([0.014, BONE] as const),
    ),
    ball(at(0.315, side * 0.08), up + 0.175, 0.024, BONE),
  ]
  return join([
    glazed(
      spindle(
        { x: 0, z: 0 },
        [
          [0, 0.008],
          [0.2, 0.008],
          [0.3, 0.035],
          [0.29, 0.04],
          [0, 0.02],
        ],
        ...([CHINA, 28] as const),
      )
        .scale(1.25, 1, 0.9)
        .translate(x, up, z),
    ),
    glazed(
      ball({ x: 0, z: 0 }, 0, 0.14, ROAST, 0.85)
        .scale(1.35, 1, 1)
        .translate(x - 0.02, up + 0.12, z),
    ),
    ...[-1, 1].flatMap(leg),
    ...[-0.24, -0.1, 0.06, 0.2].flatMap((east, i) => [
      ball(at(east, 0.19), up + 0.05, 0.04, i % 2 ? 0x5f8f35 : 0xf0a63a),
      ball(at(east, -0.19), up + 0.05, 0.04, i % 2 ? 0xf0a63a : 0x5f8f35),
    ]),
    ...LOAVES.map((loaf) =>
      ball({ x: 0, z: 0 }, 0, 0.09, CRUST, 0.85)
        .scale(1.9, 1, 1)
        .translate(loaf.x, up + 0.045, loaf.z),
    ),
  ])
}

/** Where candles stand on the front desk, in pairs near its front edge. */
const alongIt = ({ x, z, width, depth }: Area) =>
  [0.09, 0.3, 0.45, 0.6, 0.78].flatMap((share) => [
    { x: x + share * width, z: z + depth - 0.2, tall: 0.26 },
    { x: x + share * width + 0.2, z: z + depth - 0.13, tall: 0.16 },
  ])

/** Nothing if this isn't the room where the inn has its dinners. */
export const createDinnerView = (
  { world, config, roomOf, materialOf, meshOf }: Stage,
  map: string,
  shine: ReturnType<typeof createShine>,
) => {
  if (roomAt(world, world.desk) !== map) return undefined
  const make = () => {
    const { group, room } = roomOf(map)
    const table = room.furniture.find(({ kind }) => kind === "table")
    const add = <T extends Parameters<typeof group.add>[0]>(mesh: T): T => {
      group.add(mesh)
      return mesh
    }
    const steamOver = (name: string, size: number) => {
      const puffs = createPuffs(name, {
        ...{ count: 7, size, rises: 2 * size, apart: 0.5 * size },
        seconds: 2.3,
      })
      add(puffs.mesh)
      return puffs
    }
    const onTable = table && middleOf(areaOf(table, config))
    const up = TOPS.table
    const set =
      onTable &&
      add(
        meshOf(
          join([
            varnished(
              block(
                {
                  x: POT_AT.x - 0.33,
                  z: POT_AT.z - 0.3,
                  width: 0.66,
                  depth: 0.6,
                },
                ...([up, 0.03, 0x7a4a2a, 0.02] as const),
              ),
            ),
            potShape().translate(POT_AT.x, up + 0.03, POT_AT.z),
          ]).translate(onTable.x, 0, onTable.z),
          ...(["dinner on the table", materialOf(map)] as const),
        ),
      )
    /** Something on the table by itself, as it isn't there at each dinner. */
    const besides = (shape: BufferGeometry, name: string) =>
      onTable &&
      add(
        meshOf(
          shape.translate(onTable.x, 0, onTable.z),
          ...([name, materialOf(map)] as const),
        ),
      )
    const soup = besides(inPot(up, 0xd9cf96), "soup in the pot")
    const stew = besides(inPot(up, 0xe2561c), "stew in the pot")
    const candles = besides(
      join(CANDLES.flatMap((spot) => candle(spot, up, spot.tall))),
      "candles at dinner",
    )
    const feast = besides(feastOn(up), "feast on the table")
    const flames =
      onTable &&
      add(
        meshOf(
          join(CANDLES.map((spot) => flame(spot, up + spot.tall))).translate(
            onTable.x,
            0,
            onTable.z,
          ),
          ...(["flames of candles", shine.shade] as const),
        ),
      )
    if (flames) flames.castShadow = false
    const desk = room.furniture.find(({ kind }) => kind === "desk")
    const along = desk && alongIt(areaOf(desk, config))
    const onDesk =
      along &&
      add(
        meshOf(
          join(along.flatMap((spot) => candle(spot, TOPS.desk, spot.tall))),
          ...(["candles on the desk", materialOf(map)] as const),
        ),
      )
    const lit =
      along &&
      add(
        meshOf(
          join(along.map((spot) => flame(spot, TOPS.desk + spot.tall))),
          ...(["flames on the desk", shine.shade] as const),
        ),
      )
    if (lit) lit.castShadow = false
    const overPot = onTable && steamOver("steam of dinner", 0.55)
    overPot?.mesh.position.set(
      onTable!.x + POT_AT.x,
      up + 0.4,
      onTable!.z + POT_AT.z,
    )
    const places = [...world.seats, ...(world.spots ?? [])].map((seat) => {
      const puffs = steamOver(`steam at ${seat.id}`, 0.3)
      const isSeat = world.seats.includes(seat)
      const high = isSeat ? CUP.sits : CUP.stands
      const { x, z } = toSpace(seat.down, 0, config)
      const [east, south] = AHEAD[seat.facing]
      const { ahead, right } = IN_HAND
      puffs.mesh.position.set(
        x + ahead * east - right * south,
        high,
        z + ahead * south + right * east,
      )
      return { id: seat.id, puffs }
    })
    return {
      set,
      soup,
      stew,
      candles,
      feast,
      flames,
      onDesk,
      lit,
      overPot,
      places,
    }
  }
  let made: ReturnType<typeof make> | undefined
  return {
    show(frame: Frame, isCalm: boolean) {
      const { current } = frame
      const isOn = isDinnerOn(current, config)
      if (!isOn && !made) return
      made ??= make()
      const { set, soup, stew, candles, feast, flames } = made
      const { onDesk, lit, overPot, places } = made
      const dish = isOn ? dishOf(current.dinner!) : null
      const isMore = isOn && dish !== "soup"
      for (const [mesh, isShown] of [
        ...([
          [set, isOn],
          [soup, dish === "soup"],
          [stew, isMore],
        ] as const),
        // By candlelight, but for soup
        ...([
          [candles, isMore],
          [flames, isMore],
          [feast, dish === "feast"],
        ] as const),
      ])
        if (mesh) mesh.visible = isShown
      const isFirst = isOn && current.dinner?.isFirst === true
      for (const mesh of [onDesk, lit]) if (mesh) mesh.visible = isFirst
      const seconds = isCalm ? 0 : secondsOf(frame, config)
      const steam = { thick: 0.8, color: STEAM, seconds }
      overPot?.show(isOn ? steam : null)
      const taken = current.guests
        .filter((guest) => isOn && isAtDinner(world, current, guest, config))
        .map(({ seat }) => seat)
      places.forEach(({ id, puffs }, i) =>
        puffs.show(
          // Not all as one
          taken.includes(id)
            ? { ...steam, thick: 0.75, seconds: seconds + 0.7 * i }
            : null,
        ),
      )
    },
    dispose() {
      made?.overPot?.dispose()
      made?.places.forEach(({ puffs }) => puffs.dispose())
    },
  }
}

const warmed = ({ color, strength }: Shine, share: number): Shine => ({
  color: color.clone().lerp(new Color(0xffb066), 0.5),
  strength: strength * share,
})

/** The light in the lobby at dinner: all of it from the lamps and candles, and warm. */
export const atDinner = (
  daylight: Daylight,
  state: GameState,
  { world, config }: Pick<Stage, "world" | "config">,
  /** The room that the player is in. */
  map: string | undefined,
): Daylight =>
  map === roomAt(world, world.desk) && isDinnerOn(state, config)
    ? {
        ...daylight,
        key: warmed(daylight.key, 1.15),
        sky: {
          ...daylight.sky,
          ...warmed(daylight.sky, 1.05),
        },
        // Also while it is light out
        lamps: 1.5,
      }
    : daylight
