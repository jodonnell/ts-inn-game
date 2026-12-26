import { Color, MathUtils, type Vector3Like } from "three"
import { stepsIn } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import type { Course, GameState } from "@/src/sim/state"
import { secondsOf, type Frame } from "./frame"
import { createFriedEggs, yolksAt, type Frying } from "./friedEggs"
import { createPuffs, type Puffing } from "./puffs"
import type { Stage } from "./stage"
import { toastShape } from "./toast"

/*
 * Toast and eggs as they are being made. Toast pops up once it is done, with a little jump.
 * Eggs say by themselves how far they are: see friedEggs.ts. As they get ready they jiggle
 * under a puff of steam, and go on steaming a little. Before they burn there is thin smoke,
 * and then more and darker.
 */

const { smoothstep, lerp } = MathUtils

/** For how many seconds they jiggle, by how much of their size, and how often a second. */
const JIGGLE = { seconds: 0.9, by: 0.13, often: 4 }
/** How long the puff of steam goes on for, in seconds, and how much steam there is after it. */
const PUFF = { seconds: 2.6, after: 0.13 }
/** For how long toast is in the air, and how high it gets, in tiles. */
const HOP = { seconds: 0.45, height: 0.24 }
/** Where toast is from where the slots of the toaster end: while it is made, and after that. */
const TOAST_UP = { raw: -0.13, good: -0.04 }
const STEAM = new Color(0xfbfcfa)
const SMOKE = { thin: new Color(0x5d554d), dark: new Color(0x1c1a1a) }

/** For how many seconds something has been on, or null if nothing is. */
const secondsOn = (frame: Frame, course: Course, config: Config) => {
  const since = frame.current.kitchen?.[course]
  if (since === undefined) return null
  const steps = frame.current.step + frame.alpha - since
  return Math.max(0, steps) / config.stepsPerSecond
}

const secondsFor = (minutes: number, config: Config) =>
  stepsIn(minutes, config) / config.stepsPerSecond

/** How far eggs are that have been on for so many seconds, and how long they have been ready. */
const fryingAfter = (
  seconds: number,
  config: Config,
): Frying & Readonly<{ ready: number; burnt: number }> => {
  const [{ takes, burnsAfter }] = config.recipes.eggs.steps
  const until = secondsFor(takes, config)
  const ready = seconds - until
  const lasts = burnsAfter === null ? Infinity : secondsFor(burnsAfter, config)
  return {
    done: Math.min(1, seconds / until),
    burns: Math.min(1, Math.max(0, ready / lasts)),
    ...{ ready, burnt: ready - lasts },
  }
}

const puffsOver = (
  { burns, ready, burnt }: ReturnType<typeof fryingAfter>,
  color: Color,
): Omit<Puffing, "seconds"> => {
  const smokes = smoothstep(burns, 0.35, 0.8)
  const steams =
    ready < 0
      ? 0
      : lerp(1, PUFF.after, smoothstep(ready, 0.3 * PUFF.seconds, PUFF.seconds))
  const burnsOn = smoothstep(burnt, -1.5, 2)
  return {
    thick: Math.max(steams * (1 - smokes), lerp(0.45, 0.95, burnsOn) * smokes),
    color: color
      .copy(STEAM)
      .lerp(SMOKE.thin, smoothstep(burns, 0.3, 0.5))
      .lerp(SMOKE.dark, burnsOn),
  }
}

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
  const showEggs = (seconds: number | null, now: number, isCalm: boolean) => {
    whites.visible = yolks.visible = seconds !== null
    if (seconds === null) return puffs.show(null)
    const frying = fryingAfter(seconds, config)
    eggs.show(frying)
    const { ready } = frying
    const isJiggling = !isCalm && ready >= 0 && ready < JIGGLE.seconds
    const wobble = isJiggling
      ? JIGGLE.by *
        (1 - ready / JIGGLE.seconds) *
        Math.sin(2 * Math.PI * JIGGLE.often * ready)
      : 0
    whites.scale.set(1 + wobble, 1 - 2 * wobble, 1 - wobble)
    const { up, high } = yolksAt(frying)
    yolks.scale.set(1 + wobble, high * (1 - 2 * wobble), 1 - wobble)
    yolks.position.y = at.eggs.y + up + 0.25 * Math.abs(wobble)
    puffs.show({ ...puffsOver(frying, color), seconds: isCalm ? 0 : now })
  }

  return {
    /** With reduced motion nothing jumps, and puffs only get thicker and thinner. */
    show(frame: Frame, shown: readonly string[], isCalm: boolean) {
      if (!shown.includes(room)) return
      const onFor = (
        course: keyof NonNullable<GameState["kitchen"]> & Course,
      ) => secondsOn(frame, course, config)
      showToast(onFor("toast"), isCalm)
      showEggs(onFor("eggs"), secondsOf(frame, config), isCalm)
    },
    dispose: puffs.dispose,
  }
}
