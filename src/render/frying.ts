import { Color, MathUtils, type Vector3Like } from "three"
import type { Course } from "@/src/sim/state"
import { createBacon } from "./bacon"
import {
  cooksAfter,
  puffsOver,
  secondsFor,
  secondsOn,
  wobbleAt,
  type Cooks,
} from "./cooks"
import { secondsOf, type Frame } from "./frame"
import { createFriedEggs, yolksAt } from "./friedEggs"
import { createPuffs } from "./puffs"
import type { Stage } from "./stage"
import { toastShape } from "./toast"

/*
 * Toast and eggs as they are being made. Toast pops up once it is done, with a little jump.
 * Eggs say by themselves how far they are: see friedEggs.ts. So does bacon beside them. As they get ready they jiggle
 * under a puff of steam, and go on steaming a little. Before they burn there is thin smoke,
 * and then more and darker.
 */

/** For how long toast is in the air, and how high it gets, in tiles. */
const HOP = { seconds: 0.45, height: 0.24 }
/** Where toast is from where the slots of the toaster end: while it is made, and after that. */
const TOAST_UP = { raw: -0.13, good: -0.04 }
/** Shows them on these spots: the middle of the slots of the toaster, and of the pan's floor. */
export const createFryingView = (
  { config, roomOf, materialOf, meshOf }: Stage,
  room: string,
  at: Readonly<Record<"toast" | "eggs", Vector3Like>>,
) => {
  const own = materialOf(room)
  const { group } = roomOf(room)
  const add = (shape: Parameters<typeof meshOf>[0], name: string) => {
    const mesh = meshOf(shape, name, own)
    mesh.visible = false
    group.add(mesh)
    return mesh
  }
  const toast = (["raw", "good"] as const).map((how) => {
    const mesh = add(toastShape(how), `toast: ${how}`)
    mesh.position.copy(at.toast)
    return { how, mesh }
  })
  const eggs = createFriedEggs()
  const whites = add(eggs.whites, "eggs in the pan")
  const yolks = add(eggs.yolks, "yolks in the pan")
  for (const mesh of [whites, yolks]) mesh.position.copy(at.eggs)
  const puffs = createPuffs("over the pan", {
    ...{ count: 9, size: 0.5, rises: 1.05 },
    ...{ apart: 0.24, seconds: 1.9 },
  })
  puffs.mesh.position.copy(at.eggs)
  puffs.mesh.position.y += 0.12
  group.add(puffs.mesh)
  const color = new Color()
  const thickOver = (cooks: Cooks) => puffsOver(cooks, color).thick
  const bacon = createBacon(2)
  const strips = add(bacon.shape, "bacon in the pan")
  // Across the front of the pan, on the edge of the whites
  strips.position.set(at.eggs.x, at.eggs.y + 0.03, at.eggs.z + 0.135)

  const showToast = (seconds: number | null, isCalm: boolean) => {
    const [{ takes }] = config.recipes.toast.steps
    const since = (seconds ?? 0) - secondsFor(takes, config)
    const gone = MathUtils.clamp(since / HOP.seconds, 0, 1)
    for (const { how, mesh } of toast) {
      mesh.visible = seconds !== null && (how === "good") === since >= 0
      const hop = how === "good" && !isCalm ? 4 * gone * (1 - gone) : 0
      mesh.position.y = at.toast.y + TOAST_UP[how] + HOP.height * hop
    }
  }
  const showEggs = (frying: Cooks | null, isCalm: boolean) => {
    whites.visible = yolks.visible = frying !== null
    if (!frying) return
    eggs.show(frying)
    const wobble = isCalm ? 0 : wobbleAt(frying)
    whites.scale.set(1 + wobble, 1 - 2 * wobble, 1 - wobble)
    const { up, high } = yolksAt(frying)
    yolks.scale.set(1 + wobble, high * (1 - 2 * wobble), 1 - wobble)
    yolks.position.y = at.eggs.y + up + 0.25 * Math.abs(wobble)
  }
  const showBacon = (cooks: Cooks | null, isCalm: boolean) => {
    strips.visible = cooks !== null
    if (!cooks) return
    const wobble = isCalm ? 0 : wobbleAt(cooks)
    strips.scale.set(1 + wobble, bacon.show(cooks) * (1 + 2 * wobble), 1)
  }

  return {
    /** With reduced motion nothing jumps, and puffs only get thicker and thinner. */
    show(frame: Frame, shown: readonly string[], isCalm: boolean) {
      if (!shown.includes(room)) return
      const onFor = (course: Course) => secondsOn(frame, course, config)
      showToast(onFor("toast"), isCalm)
      const [eggs, bacon] = (["eggs", "bacon"] as const).map((course) => {
        const seconds = onFor(course)
        return seconds === null ? null : cooksAfter(seconds, course, 0, config)
      })
      showEggs(eggs, isCalm)
      showBacon(bacon, isCalm)
      // Whichever steams or smokes more tells of the pan.
      const all = [eggs, bacon].flatMap((cooks) => (cooks ? [cooks] : []))
      if (all.length === 0) return puffs.show(null)
      const worst = all.reduce((most, cooks) =>
        thickOver(cooks) > thickOver(most) ? cooks : most,
      )
      const now = isCalm ? 0 : secondsOf(frame, config)
      puffs.show({ ...puffsOver(worst, color), seconds: now })
    },
    dispose: puffs.dispose,
  }
}
