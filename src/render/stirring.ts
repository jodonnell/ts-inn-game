import {
  Float32BufferAttribute,
  type BufferGeometry,
  type Material,
} from "three"
import { playStepAt } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { rainIn } from "@/src/sim/storm"
import type { OnWall } from "@/src/sim/world"
import { lerp, smooth } from "@/src/shared/render/easing"
import { secondsOf, type Frame } from "./frame"
import { gustsOf } from "./leaves"
import { changeShader, replaceIn } from "@/src/shared/render/shaders"

/*
 * The draught of an old house, in which curtains stir a little: more in a storm, and most
 * in the lobby as the wind throws the front door open. They hang from their rods, so the
 * shader moves each corner by how low it is.
 */

/** This much of a piece at its top is its rod, and cloth so long moves as far as any. */
const ROD = 0.05
const LONG = 0.7

/**
 * Tells of each corner of what hangs on a wall, built as if on one that faces south, how
 * far it stirs, away from the wall that it goes on: x east and y south, up to 1 together.
 * What isn't cloth stays as it is, but has to tell it too, to be joined with the rest.
 */
export const stirring = (
  shapes: readonly BufferGeometry[],
  { facing }: Pick<OnWall, "facing">,
  isCloth: boolean,
) => {
  const boxes = shapes.map((shape) => {
    shape.computeBoundingBox()
    return shape.boundingBox!
  })
  const top = Math.max(...boxes.map(({ max }) => max.y)) - ROD
  const tall = top - Math.min(...boxes.map(({ min }) => min.y))
  const most = Math.min(1, tall / LONG)
  return shapes.map((shape) => {
    const places = shape.getAttribute("position")
    const values = Array.from({ length: places.count }, (_, i) => {
      const down = Math.max(0, (top - places.getY(i)) / tall)
      const far = isCloth ? most * down ** 1.3 : 0
      return facing === "south" ? [0, far] : [far, 0]
    })
    return shape.setAttribute(
      "stir",
      new Float32BufferAttribute(values.flat(), 2),
    )
  })
}

/** How far the hem of a curtain goes, in tiles. */
const DRAUGHT = { fine: 0.035, storm: 0.09, gust: 0.2 }
/** It comes and goes, over so many seconds and by such a share. */
const COMES = { seconds: 11, by: 0.35 }
/** How long a gust takes to rise, and to be gone again. */
const GUST = { rises: 0.3, falls: 3.6 }

/** How far curtains stir at a moment, in tiles: by the front door, and everywhere else. */
export const drawsAt = (frame: Frame, config: Config) => {
  const { current, alpha } = frame
  const storm = rainIn(current, playStepAt(current, alpha), config)
  const turn = (2 * Math.PI * secondsOf(frame, config)) / COMES.seconds
  const wave = 0.6 * Math.sin(turn) + 0.4 * Math.sin(2.7 * turn + 1)
  const everywhere =
    lerp(DRAUGHT.fine, DRAUGHT.storm, storm) * (1 + COMES.by * wave)
  const gusts = gustsOf(current, config).map(({ at }) => {
    const since = (current.step + alpha - at) / config.stepsPerSecond
    return (
      smooth(since / GUST.rises) *
      (1 - smooth((since - GUST.rises) / GUST.falls))
    )
  })
  const gust = Math.max(0, ...gusts)
  return { everywhere, byFrontDoor: lerp(everywhere, DRAUGHT.gust, gust) }
}

/** Only ever away from the wall, and half as far along it, each fold after the other. */
const STIR = /* glsl */ `
  float along = position.x - position.z;
  float swing = 0.6 * sin( along * 4.0 - uSeconds * 1.9 ) +
                0.4 * sin( along * 11.0 + position.y * 3.0 + uSeconds * 3.1 );
  float aside = sin( along * 2.0 + uSeconds * 1.3 );
  transformed.xz += uDraught * ( stir * ( 0.5 + 0.5 * swing ) + 0.5 * stir.yx * aside );
`

export const createStirring = (config: Config) => {
  const uSeconds = { value: 0 }
  const everywhere = { value: 0 }
  const byFrontDoor = { value: 0 }
  return {
    /** Has what is of this material stir, in the draught of its room. */
    stir(material: Material, isByFrontDoor: boolean) {
      changeShader(
        material,
        (before) => `${before} stir`,
        (shader) => {
          const uDraught = isByFrontDoor ? byFrontDoor : everywhere
          Object.assign(shader.uniforms, { uSeconds, uDraught })
          shader.vertexShader = replaceIn(
            `attribute vec2 stir;\nuniform float uSeconds;\nuniform float uDraught;\n${shader.vertexShader}`,
            "#include <begin_vertex>",
            `$&\n${STIR}`,
          )
        },
      )
    },
    /** Nothing stirs with reduced motion. */
    follow(frame: Frame, isCalm: boolean) {
      const now = drawsAt(frame, config)
      uSeconds.value = secondsOf(frame, config)
      everywhere.value = isCalm ? 0 : now.everywhere
      byFrontDoor.value = isCalm ? 0 : now.byFrontDoor
    },
  }
}
