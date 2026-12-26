import { Group, MeshPhongMaterial, TorusGeometry } from "three"
import type { Config } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import { ringOf } from "@/src/sim/weddingParty"
import { partWay, roomAt } from "@/src/sim/world"
import { makeReady, readyMesh } from "@/src/shared/render/readyMesh"
import { toStanding } from "./stairs"
import type { Here } from "./stage"

/*
 * The ring of a wedding, once it has rolled off: see weddingParty.ts in src/sim/. It is far
 * too large, and glows, for one to find it. Whoever has it holds it up over their head.
 */

const RING = { radius: 0.13, tube: 0.035, color: 0xffc93c }
/** It rolls for so many seconds, */
const ROLLS = 1.4
/** and then turns once in so many. */
const TURNS = 2.4
/** How high it is over whoever has it, in tiles. */
const HELD_UP = 1.75

export const createWeddingRingView = (here: Here, config: Config) => {
  const group = new Group()
  const ring = readyMesh(
    new TorusGeometry(RING.radius, RING.tube, 10, 28),
    new MeshPhongMaterial({
      ...{ color: RING.color, emissive: 0xb87a08, shininess: 120 },
      specular: 0xffffff,
    }),
    "wedding ring",
  )
  makeReady(ring, "wedding ring", { casts: true })
  ring.visible = false
  group.add(ring)
  return {
    group,
    show(
      state: GameState,
      alpha: number,
      /** The rooms that are drawn. */
      shown: readonly string[],
      isCalm: boolean,
    ) {
      const lost = ringOf(here.world, state, config)
      const holder = state.players.find(({ id }) => id === lost?.by)
      const seconds = lost ? (lost.since + alpha) / config.stepsPerSecond : 0
      const share = isCalm ? 1 : Math.min(1, seconds / ROLLS)
      const place =
        lost &&
        (holder?.place ?? partWay(lost.from, lost.place, share * (2 - share)))
      ring.visible = Boolean(place && shown.includes(roomAt(here.world, place)))
      if (!place) return
      const lies = RING.radius + RING.tube
      const up = holder ? HELD_UP : lies
      ring.position.copy(toStanding(here.world, place, up, config))
      ring.rotation.y = isCalm ? 0.8 : (2 * Math.PI * seconds) / TURNS
    },
    // Its shape is freed with all others of the scene.
    dispose: () => ring.material.dispose(),
  }
}
