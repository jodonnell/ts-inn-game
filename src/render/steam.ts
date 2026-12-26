import { Color, Group, type Object3D } from "three"
import { stepsIn } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { allTrayIds, coolsFor, isHot } from "@/src/sim/cooking"
import { secondsOf, type Frame } from "./frame"
import { createPuffs } from "./puffs"

/*
 * The steam of what is on trays, in hand or lying: less and less of it, until that is cold.
 * It is the only sign of how hot a meal is.
 */

const STEAM = new Color(0xfbfcfa)
/** How thick it is as it comes off the fire, and right before it stops. */
const THICK = { hot: 0.95, last: 0.2 }
/** How far over the tray it begins, in tiles. */
const OVER = 0.12

export const createSteamView = (
  config: Config,
  /** Where a tray is drawn, or nothing if it isn't. */
  trayOn: (id: string) => Object3D | undefined,
) => {
  const group = new Group()
  const coldAfter = stepsIn(config.breakfast.coldAfter, config)
  const all = allTrayIds(config).map((id) => {
    const puffs = createPuffs(`steam of ${id}`, {
      ...{ count: 7, size: 0.42, rises: 0.85 },
      ...{ apart: 0.3, seconds: 2.1 },
    })
    group.add(puffs.mesh)
    return { id, puffs }
  })
  return {
    group,
    /** After the trays. With reduced motion it only gets thinner. */
    show(frame: Frame, isCalm: boolean) {
      const { trays, step } = frame.current
      for (const { id, puffs } of all) {
        const tray = Object.hasOwn(trays, id) ? trays[id] : undefined
        const at = trayOn(id)
        if (!tray || !at?.visible || !isHot(tray, step, config)) {
          puffs.show(null)
          continue
        }
        const heat = 1 - coolsFor(tray, step) / coldAfter
        puffs.mesh.position.copy(at.position)
        puffs.mesh.position.y += OVER
        puffs.show({
          thick: THICK.last + (THICK.hot - THICK.last) * heat,
          color: STEAM,
          seconds: isCalm ? 0 : secondsOf(frame, config),
        })
      }
    },
    dispose() {
      for (const { puffs } of all) puffs.dispose()
    },
  }
}
