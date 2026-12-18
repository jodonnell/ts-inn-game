import { vi } from "vitest"
import type { Camera, Object3D } from "three"
import { shownIn } from "./looking"

/*
 * Stands in for three.js's renderer, which needs a graphics card. Use it as
 *
 *   vi.mock("three", async (original) => ({
 *     ...(await original<typeof import("three")>()),
 *     WebGLRenderer: (await import("./fakeRenderer")).FakeRenderer,
 *   }))
 */

export class FakeRenderer {
  /** The last one made. */
  static last: FakeRenderer
  static canStart = true

  readonly shadowMap = { enabled: false, type: 0 }
  readonly setPixelRatio = vi.fn()
  readonly setSize = vi.fn()
  readonly dispose = vi.fn()
  readonly forceContextLoss = vi.fn()
  /** What was shown in each drawing. */
  readonly drawings: string[][] = []
  readonly render = vi.fn<(scene: Object3D, camera: Camera) => void>(
    (scene) => {
      this.drawings.push(shownIn(scene))
    },
  )

  constructor({ canvas }: { canvas: HTMLCanvasElement }) {
    if (!FakeRenderer.canStart) throw new Error("No WebGL")
    this.canvas = canvas
    FakeRenderer.last = this
  }
  readonly canvas: HTMLCanvasElement
}
