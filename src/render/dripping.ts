import type { GameState } from "@/src/sim/state"
import type { Crowd } from "./crowd"
import { secondsOf, type Frame } from "./frame"
import { chance, rhythmOf } from "./life"
import { ball, join, glazed } from "@/src/shared/render/shapes"
import type { SpacePoint } from "@/src/shared/render/space"
import type { Stage } from "./stage"

/*
 * What drips off the coat of a guest who came in from the storm, for as long as they are
 * wet. Each drop is gone as it reaches the floor: water there would look like a job.
 */

/** So many can be in the air at once, of each guest and for so many guests. */
export const DRIPS = { most: 4, guests: 4 }

/** Where they come from: its hem, and the cuffs. How far out that is, and how high. */
const EDGES = [
  { out: 0.15, height: 0.18 },
  { out: 0.17, height: 0.4 },
]
/** In seconds: from one drop of a spot to its next, and how long it first hangs there. */
const EVERY = 1.7
const HANGS = 0.45
/** In tiles, and seconds. It is a bit slow, for the drops to be seen. */
const FALLS = 5

type Drip = SpacePoint & Readonly<{ size: number }>

/** Those of somebody at some time, from where they stand. */
export const dripsAt = (id: string, seconds: number): Drip[] => {
  const rhythm = rhythmOf(id)
  return Array.from({ length: DRIPS.most }, (_, spot): Drip | null => {
    const now = seconds + EVERY * chance(rhythm, spot, 0)
    const turn = Math.floor(now / EVERY)
    const draw = (what: number) =>
      chance(rhythm, turn * DRIPS.most + spot, what)
    const since = now - turn * EVERY - 0.4 * draw(1)
    if (since < 0) return null
    const { out, height } = EDGES[spot % EDGES.length]
    // Never behind them, where nobody would see it
    const round = Math.PI * (draw(2) * 1.3 - 0.4)
    const at = { x: out * Math.sin(round), z: out * Math.cos(round) }
    if (since < HANGS) return { ...at, y: height, size: 0.4 + since / HANGS }
    const y = height - (FALLS / 2) * (since - HANGS) ** 2
    return y > 0.02 ? { ...at, y, size: 1.4 } : null
  }).filter((drip) => drip !== null)
}

/** The drops of all who are wet and in sight. They need the crowd to be shown first. */
export const createDripsView = (
  { config, inn, meshOf }: Stage,
  standingAt: Crowd["standingAt"],
) => {
  const shape = join([glazed(ball({ x: 0, z: 0 }, 0, 0.017, 0xcdeefa, 1.7))])
  const drops = Array.from({ length: DRIPS.most * DRIPS.guests }, () => {
    const mesh = meshOf(shape, "drop off a coat")
    mesh.castShadow = false
    mesh.visible = false
    inn.add(mesh)
    return mesh
  })
  const dripsOf = ({ guests }: GameState, seconds: number) =>
    guests
      .filter(({ wet }) => wet)
      .flatMap(({ id }) => {
        const at = standingAt(id)
        if (!at) return []
        return dripsAt(id, seconds).map(({ x, y, z, size }) => ({
          ...{ x: at.x + x, y: at.y + y, z: at.z + z, size },
        }))
      })
  return (frame: Frame, isCalm: boolean) => {
    const drips = isCalm ? [] : dripsOf(frame.current, secondsOf(frame, config))
    drops.forEach((mesh, index) => {
      const drip = drips[index]
      mesh.visible = drip !== undefined
      if (!drip) return
      mesh.position.copy(drip)
      mesh.scale.setScalar(drip.size)
    })
  }
}
