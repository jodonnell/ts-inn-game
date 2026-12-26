import {
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  SphereGeometry,
  type BufferGeometry,
  type Mesh,
} from "three"
import { isPowerOut } from "@/src/sim/power"
import type { GameState } from "@/src/sim/state"
import type { Junk } from "@/src/sim/world"
import { areaOf } from "./areas"
import { smooth } from "./easing"
import { secondsOf, type Frame } from "./frame"
import { junkShape, splinter, SPLINTERS, STAGES } from "./junkShapes"
import { createPatchwork } from "./patchwork"
import { makeReady } from "./readyMesh"
import type { Stage } from "./stage"

/*
 * The junk in the cellar: see src/sim/junk.ts. What stands still is one mesh. A piece that
 * somebody hits is drawn by itself, for it to shake at each blow, and one that breaks falls
 * apart in a cloud of dust. The game only knows which pieces are gone, and not since when:
 * that is seen here, in the first picture without it.
 */

/** How long after somebody was last seen to work on it a piece still shakes, in seconds. */
const LASTS = 0.25
/** How far it shakes at a blow, how fast to and fro, and how soon that is over. */
const SHAKES = { by: 0.075, shoves: 0.05, perSecond: 7, fades: 7 }

/** How long what is left of one is seen to fly and lie about, and the dust of it, in seconds. */
const FALLS = { for: 1.7, lies: 1.2, bits: 22, gravity: 7 }
const DUST = { for: 1.5, puffs: 24, most: 48, color: 0xb9a78c, opacity: 0.17 }
/** What flies off at a blow. */
const CHIPS = { for: 0.5, bits: 5 }

/** A number from 0 to 1 for each bit, the same every time. */
const lookOf = (i: number, which: number) =>
  Math.abs(Math.sin((i + 1) * 12.9898 + which * 78.233) * 43758.5453) % 1

type Piece = Junk &
  Readonly<{
    x3: number
    z3: number
    width3: number
    depth3: number
    seed: number
  }>

export const createJunkView = ({
  world,
  config,
  roomOf,
  materialOf,
  meshOf,
}: Stage): Readonly<{
  show: (frame: Frame, maps: readonly string[], isCalm: boolean) => void
  dispose: () => void
}> => {
  const { cellar } = world
  const all = cellar === undefined ? [] : (world.rooms[cellar].junk ?? [])
  if (cellar === undefined || all.length === 0)
    return { show: () => {}, dispose: () => {} }
  const own = materialOf(cellar)
  const { onFloor: group } = roomOf(cellar)

  const pieces = all.map((piece, seed): Piece => {
    const { x, z, width, depth } = areaOf(piece, config)
    return {
      ...{ ...piece, seed, width3: width, depth3: depth },
      ...{ x3: x + width / 2, z3: z + depth / 2 },
    }
  })
  const shapeOf = ({ kind, width3, depth3, seed }: Piece, stage: number) =>
    junkShape(kind, { width: width3, depth: depth3 }, seed, stage)
  const standing = createPatchwork(
    pieces.flatMap((piece) =>
      Array.from({ length: STAGES }, (_, stage) => ({
        id: `${piece.id} ${stage}`,
        shape: shapeOf(piece, stage).translate(piece.x3, 0, piece.z3),
      })),
    ),
  )
  const still = meshOf(standing.shape, "junk", own)
  group.add(still)

  const stageOf = ({ junk }: GameState, { id, kind }: Piece) => {
    const now = junk[id]
    if (now === "gone") return null
    const share = (now?.work ?? 0) / config.cellar.junk[kind].workSteps
    return Math.min(STAGES - 1, Math.floor(share * STAGES))
  }

  /** For those that shake. Each has the shape of its piece, which is made as it is needed. */
  const loose = new Group()
  group.add(loose)
  const hit = new Map<string, Mesh>()
  const hitMesh = (piece: Piece, stage: number) => {
    const key = `${piece.id} ${stage}`
    const mesh = hit.get(key) ?? meshOf(shapeOf(piece, stage), "junk hit", own)
    if (!hit.has(key)) {
      hit.set(key, mesh)
      loose.add(mesh)
    }
    return mesh
  }

  /** All that flies about, of one shape for each colour. */
  const bits = new Group()
  bits.name = "splinters"
  group.add(bits)
  const pools = Object.entries(SPLINTERS).map(([of, colors]) => ({
    of,
    shapes: colors.map(splinter),
    meshes: colors.map((): Mesh[] => []),
    used: colors.map(() => 0),
  }))
  const nextBit = (isMetal: boolean, i: number) => {
    const pool = pools.find(({ of }) => of === (isMetal ? "metal" : "wood"))!
    const which = i % pool.shapes.length
    const its = pool.meshes[which]
    const at = pool.used[which]++
    if (!its[at]) {
      its[at] = meshOf(pool.shapes[which] as BufferGeometry, "splinter", own)
      bits.add(its[at])
    }
    its[at].visible = true
    return its[at]
  }

  const haze = new MeshBasicMaterial({
    ...{ color: DUST.color, transparent: true, depthWrite: false },
    opacity: DUST.opacity,
  })
  const cloud = makeReady(
    new InstancedMesh(new SphereGeometry(1, 10, 7), haze, DUST.most),
    "junk dust",
  )
  // Nobody can know beforehand where in the room it is.
  cloud.frustumCulled = false
  group.add(cloud)
  const at = new Matrix4()

  /** Bits that fly from a piece, so long after, and end up around it. */
  const fly = (
    piece: Piece,
    age: number,
    { count, out, up, size }: Record<"count" | "out" | "up" | "size", number>,
    lies: number,
    lasts: number,
  ) => {
    const { x3, z3, width3, depth3 } = piece
    const isIron = piece.kind === "bedframe"
    const shrinks = 1 - smooth((age - lies) / (lasts - lies))
    for (let i = 0; i < count; i += 1) {
      const look = (which: number) => lookOf(i + 31 * piece.seed, which)
      const mesh = nextBit(isIron && i % 5 < 2, i)
      const way = 2 * Math.PI * look(0)
      const rises = up * (0.4 + 0.8 * look(1))
      const from = 0.15 + 0.6 * look(2)
      // As long as it falls, it goes on and turns.
      const { gravity } = FALLS
      const lands =
        (rises + Math.sqrt(rises ** 2 + 2 * gravity * from)) / gravity
      const since = Math.min(age, lands)
      const far = out * (0.4 + 0.8 * look(3)) * since
      mesh.position.set(
        x3 + (look(4) - 0.5) * 0.6 * width3 + far * Math.cos(way),
        Math.max(0.03, from + rises * since - (gravity / 2) * since ** 2),
        z3 + (look(5) - 0.5) * 0.6 * depth3 + far * Math.sin(way),
      )
      const turns = (lands - since) * (4 + 6 * look(6))
      mesh.rotation.set(turns, 2 * Math.PI * look(7), 0.7 * turns)
      const long = size * (0.5 + 0.9 * look(8))
      mesh.scale
        .set(long, 0.035, 0.05 + 0.06 * look(9))
        .multiplyScalar(Math.max(0.001, shrinks))
    }
  }

  /** Dust that wells up and spreads, and is gone. */
  const puffUp = (piece: Piece, age: number, first: number) => {
    const { x3, z3, width3, depth3 } = piece
    const life = age / DUST.for
    for (let i = 0; i < DUST.puffs && first + i < DUST.most; i += 1) {
      const look = (which: number) => lookOf(i + 17 * piece.seed, which)
      const way = (2 * Math.PI * (i + look(0))) / DUST.puffs
      const far = 0.6 * look(5) + (0.3 + 0.5 * look(1)) * Math.sqrt(life)
      const size =
        (0.3 + 0.4 * look(2)) * smooth(life / 0.1) * (1 - smooth(life))
      at.makeScale(size, 0.8 * size, size).setPosition(
        x3 + far * 0.7 * width3 * Math.cos(way),
        0.15 + (0.3 + 0.6 * look(3)) * life + 0.25 * look(4),
        z3 + far * 0.7 * depth3 * Math.sin(way),
      )
      cloud.setMatrixAt(first + i, at)
    }
    return Math.min(DUST.most, first + DUST.puffs)
  }

  /** The work on each and what is gone in the last picture, and when that was. */
  let before: Readonly<{ junk: GameState["junk"]; seconds: number }> | null =
    null
  /** When somebody was last seen to work on each, and when each was seen to break. */
  const workedAt = new Map<string, number>()
  const brokeAt = new Map<string, number>()
  const workOf = (junk: GameState["junk"], id: string) => {
    const piece = junk[id]
    return piece === undefined ? 0 : piece === "gone" ? Infinity : piece.work
  }

  const follow = ({ junk }: GameState, seconds: number, isCalm: boolean) => {
    // Too long since the last picture for anything to go on from it
    const isApart =
      !before || seconds < before.seconds || seconds - before.seconds > 1
    if (isApart || isCalm) {
      workedAt.clear()
      brokeAt.clear()
    } else if (junk !== before!.junk)
      for (const { id } of pieces) {
        const [then, now] = [before!.junk, junk].map((each) => workOf(each, id))
        if (now <= then) continue
        if (now === Infinity) brokeAt.set(id, seconds)
        else workedAt.set(id, seconds)
      }
    before = { junk, seconds }
  }

  const show = (frame: Frame, maps: readonly string[], isCalm: boolean) => {
    const { current } = frame
    const seconds = secondsOf(frame, config)
    follow(current, seconds, isCalm)
    if (!maps.includes(cellar)) return
    for (const mesh of hit.values()) mesh.visible = false
    for (const { meshes, used } of pools) {
      meshes.flat().forEach((mesh) => (mesh.visible = false))
      used.fill(0)
    }
    const every = config.cellar.hitEvery / config.stepsPerSecond
    const sinceBlow = seconds % every
    const isHit = (id: string) =>
      seconds - (workedAt.get(id) ?? -Infinity) <= LASTS
    const seen = new Set<string>()
    for (const piece of pieces) {
      const stage = stageOf(current, piece)
      if (stage === null) continue
      if (!isHit(piece.id)) {
        seen.add(`${piece.id} ${stage}`)
        continue
      }
      const mesh = hitMesh(piece, stage)
      const by = Math.exp(-SHAKES.fades * sinceBlow)
      const swings = by * Math.cos(2 * Math.PI * SHAKES.perSecond * sinceBlow)
      mesh.visible = true
      mesh.position.set(
        piece.x3 + SHAKES.shoves * swings * 0.6,
        0.03 * by * Math.abs(swings),
        piece.z3 - SHAKES.shoves * swings,
      )
      mesh.rotation.set(-SHAKES.by * swings, 0, -0.7 * SHAKES.by * swings)
      if (sinceBlow < CHIPS.for)
        fly(
          piece,
          sinceBlow,
          { count: CHIPS.bits, out: 1.7, up: 2.2, size: 0.13 },
          ...([0.3 * CHIPS.for, CHIPS.for] as const),
        )
    }
    standing.show((id) => seen.has(id))
    let puffs = 0
    for (const piece of pieces) {
      const age = seconds - (brokeAt.get(piece.id) ?? -Infinity)
      if (age > Math.max(FALLS.for, DUST.for)) {
        brokeAt.delete(piece.id)
        continue
      }
      if (age < FALLS.for)
        fly(
          piece,
          age,
          {
            count: Math.round(FALLS.bits * (piece.kind === "chair" ? 0.6 : 1)),
            ...{ out: 1.3, up: 1.9, size: 0.5 },
          },
          ...([FALLS.lies, FALLS.for] as const),
        )
      if (age < DUST.for) puffs = puffUp(piece, age, puffs)
    }
    bits.visible = pools.some(({ used }) => used.some((count) => count > 0))
    cloud.visible = puffs > 0
    cloud.count = puffs
    cloud.instanceMatrix.needsUpdate = puffs > 0
    haze.color.set(DUST.color)
    if (isPowerOut(current)) haze.color.multiplyScalar(0.25)
  }
  return {
    show,
    dispose() {
      haze.dispose()
      cloud.dispose()
    },
  }
}
