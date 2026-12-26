import type { Mesh } from "three"
import type { GameState, Snowball } from "@/src/sim/state"
import { roomAt } from "@/src/sim/world"
import { lump } from "@/src/shared/render/bodies"
import { lerp } from "@/src/shared/render/easing"
import type { Frame } from "./frame"
import { toSpace } from "@/src/shared/render/space"
import type { Stage } from "./stage"

/*
 * The snowballs in the air. Each flies in an arc from the hand of who throws it.
 */

const RADIUS = 0.1
/** How high they are thrown from, how high they hit, and how far they rise between. */
const FROM = 1.05
const TO = 0.75
const RISES = 0.5

export const createSnowballView = (stage: Stage) => {
  const { config, inn, meshOf } = stage
  const shape = lump([0, 0, 0], [RADIUS, RADIUS, RADIUS], 0xffffff)
  const balls: Mesh[] = []
  const addBall = () => {
    const mesh = meshOf(shape, "snowball")
    balls.push(mesh)
    inn.add(mesh)
    return mesh
  }
  const place = (
    mesh: Mesh,
    { from, to, since, lands }: Snowball,
    now: number,
  ) => {
    const share = Math.min(1, Math.max(0, (now - since) / (lands - since)))
    const up = FROM + (TO - FROM) * share + RISES * 4 * share * (1 - share)
    // It goes further in a moment than anybody walks: see placeBetween.
    const at = { x: lerp(from.x, to.x, share), y: lerp(from.y, to.y, share) }
    const { x, y, z } = toSpace(at, up, config)
    mesh.position.set(x, y, z)
  }
  const inAir = ({ snowFight }: GameState) => snowFight?.balls ?? []
  return {
    shape,
    /** Shows those that are thrown in these rooms. */
    show({ previous, current, alpha }: Frame, maps: readonly string[]) {
      const now = previous.step + (current.step - previous.step) * alpha
      const here = inAir(current).filter(({ to }) =>
        maps.includes(roomAt(stage.world, to)),
      )
      here.forEach((ball, i) => {
        place(balls[i] ?? addBall(), ball, now)
      })
      balls.forEach((mesh, i) => {
        mesh.visible = i < here.length
      })
    },
  }
}
