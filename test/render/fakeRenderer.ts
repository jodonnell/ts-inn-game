import { vi } from "vitest"
import { Color, Scene, type Camera, type Object3D } from "three"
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

  readonly shadowMap = {
    ...{ enabled: false, type: 0 },
    ...{ autoUpdate: true, needsUpdate: false },
  }
  /** Whether shadows were worked out anew in each drawing. */
  readonly withShadows: boolean[] = []
  readonly setPixelRatio = vi.fn()
  readonly setSize = vi.fn()
  readonly dispose = vi.fn()
  readonly forceContextLoss = vi.fn()
  readonly setRenderTarget = vi.fn()
  readonly clear = vi.fn()
  readonly compileAsync = vi.fn(async () => {})
  readonly setClearColor = vi.fn()
  readonly setClearAlpha = vi.fn()
  readonly getClearAlpha = () => 1
  readonly getClearColor = (color: Color) => color
  /** What was shown in each drawing. */
  readonly drawings: string[][] = []
  readonly drawScene = vi.fn<(scene: Scene, camera: Camera) => void>(
    (scene) => {
      this.drawings.push(shownIn(scene))
    },
  )
  /** What is done to a picture after it is drawn isn't a scene. */
  render(object: Object3D, camera: Camera) {
    if (!(object instanceof Scene)) return
    this.drawScene(object, camera)
    const { autoUpdate, needsUpdate } = this.shadowMap
    this.withShadows.push(autoUpdate || needsUpdate)
    this.shadowMap.needsUpdate = false
  }
  /** What the graphics card says it is. */
  static card = "A real one"
  getContext() {
    return {
      getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 1 }),
      getParameter: () => FakeRenderer.card,
    }
  }

  constructor({ canvas }: { canvas: HTMLCanvasElement }) {
    if (!FakeRenderer.canStart) throw new Error("No WebGL")
    this.canvas = canvas
    FakeRenderer.last = this
  }
  readonly canvas: HTMLCanvasElement
}
