import { Group, type Mesh } from "three"
import { ball, join, rod } from "@/src/shared/render/shapes"
import { CIGARETTE_AT } from "./feelings"
import type { Figure } from "@/src/shared/render/figures"

/*
 * What Sally smokes: a cigarette in her right hand, and little clouds that rise from
 * its end, grow and are gone.
 */

const PAPER = 0xf6f0e4
const FILTER = 0xd08a4a
const EMBER = 0xff7a30
const SMOKE = 0xe6e3df

/** How long it is, and how thick: more than a real one, to be seen from afar. */
const STICK = { long: 0.13, thick: 0.012 }

export const cigaretteShapes = () => ({
  /** From its middle, with its lit end ahead. */
  stick: join([
    rod(
      [
        [0, 0, -STICK.long / 2],
        [0, 0, -STICK.long / 5],
      ],
      ...([STICK.thick, FILTER, 7] as const),
    ),
    rod(
      [
        [0, 0, -STICK.long / 5],
        [0, 0, STICK.long / 2],
      ],
      ...([STICK.thick, PAPER, 7] as const),
    ),
    ball({ x: 0, z: STICK.long / 2 }, 0, 1.15 * STICK.thick, EMBER),
  ]),
  cloud: join([
    ball({ x: 0, z: 0 }, 0, 0.05, SMOKE),
    ball({ x: 0.035, z: 0.01 }, 0.025, 0.035, SMOKE),
  ]),
})

/** How many clouds there are at once, how long each lasts, and how far it goes. */
export const CLOUDS = 4
const LASTS = 2.6
const RISES = { up: 0.85, aside: 0.14 }

export type Cigarette = Readonly<{
  /** In the space of whoever has it. */
  group: Group
  show: (figure: Figure, seconds: number, isCalm: boolean) => void
}>

export const createCigarette = (
  stick: Mesh,
  clouds: readonly Mesh[],
): Cigarette => {
  const group = new Group()
  // It would lie on her as spots.
  for (const cloud of clouds) cloud.castShadow = cloud.receiveShadow = false
  group.add(stick, ...clouds)
  return {
    group,
    show({ mesh, handAt }, seconds, isCalm) {
      mesh.updateWorldMatrix(true, true)
      mesh.worldToLocal(handAt("right", stick.position)).add(CIGARETTE_AT)
      stick.rotation.set(-0.35, -0.5, 0)
      clouds.forEach((cloud, i) => {
        // Calm, they hang in the air.
        const at = isCalm ? 0 : seconds / LASTS
        const share = (at + (i + 0.5) / clouds.length) % 1
        const { x, y, z } = stick.position
        cloud.position.set(
          x - 0.06 + RISES.aside * share * Math.sin(5 * share + i),
          y + 0.04 + RISES.up * share,
          z + 0.06,
        )
        // It grows, and then thins out.
        cloud.scale.setScalar(
          Math.max(0.01, 1.7 * Math.sin(Math.PI * Math.sqrt(share))),
        )
      })
    },
  }
}
