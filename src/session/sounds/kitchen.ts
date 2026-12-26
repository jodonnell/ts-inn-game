import type { Config } from "@/src/sim/config"
import { cookedOn, isToTurn } from "@/src/sim/cooking"
import { COURSES } from "@/src/sim/recipes"
import type { GameState, Tray } from "@/src/sim/state"
import { middleOf, type Place, type World } from "@/src/sim/world"
import type { Play } from "../sounds"
import type { Heard, Listener } from "./listener"

/** The pan is heard in all of the kitchen, and a little outside its door. */
const HEARS_PAN: Heard = { loud: 4, silent: 13, throughWalls: 0.3 }
/** The toaster is what one waits for, also from the lobby. */
const HEARS_TOASTER: Heard = { loud: 6, silent: 20, throughWalls: 0.5 }
/** Less than the pan, and only in there. */
const HEARS_KNIFE: Heard = { loud: 3, silent: 11 }
const HEARS_TRASH: Heard = { loud: 4, silent: 14 }
/** How much burnt eggs still sizzle. */
const BURNT = 0.4

type KitchenEarsOptions = Readonly<{
  world: World
  listener: Listener
  play: Play
  config: Config
}>

const hasFood = (tray: Tray) =>
  COURSES.some((course) => tray[course] !== undefined)

/** What cooks in the kitchen, and what is thrown away there: see cooking.ts in src/sim. */
export const createKitchenEars = ({
  world,
  listener: { placeIn, loudnessAt },
  play,
  config,
}: KitchenEarsOptions) => {
  const { furniture = [] } =
    world.kitchen === undefined ? {} : world.rooms[world.kitchen]
  const placeOf = (kind: string): Place | undefined => {
    const piece = furniture.find((each) => each.kind === kind)
    return piece && middleOf(piece)
  }
  const toaster = placeOf(config.recipes.toast.madeOn)
  /** All that is fried, and where. */
  const fried = COURSES.flatMap((course) => {
    const { vessel, madeOn } = config.recipes[course]
    const at = placeOf(madeOn)
    return vessel && at ? [{ course, at }] : []
  })
  const trash = placeOf("trash")

  /**
   * How loud what is in the pans is: raw, and once it is ready, or ready to be turned. The
   * loudest of each is what one hears.
   */
  const panHeard = (state: GameState) => {
    const heard = { frying: 0, sizzle: 0 }
    if (!placeIn(state)) return heard
    for (const { course, at } of fried) {
      const how = cookedOn(state, course, config)
      if (how === null) continue
      const isRaw = how === "raw" && !isToTurn(state, course, config)
      const by = how === "burnt" ? BURNT : 1
      const loudness = by * loudnessAt(state, at, HEARS_PAN)
      const sound = isRaw ? "frying" : "sizzle"
      heard[sound] = Math.max(heard[sound], loudness)
    }
    return heard
  }

  const hearKitchen = (last: GameState, state: GameState) => {
    const hasPopped =
      state.kitchen?.toast !== undefined &&
      cookedOn(last, "toast", config) === "raw" &&
      cookedOn(state, "toast", config) === "good"
    if (toaster && hasPopped) {
      const loudness = loudnessAt(state, toaster, HEARS_TOASTER)
      if (loudness > 0) play("toaster", { loudness })
    }
    const isTipped = Object.entries(state.trays).some(([id, tray]) => {
      const before = Object.hasOwn(last.trays, id) ? last.trays[id] : undefined
      return (
        before?.kind === "carried" &&
        tray.kind === "carried" &&
        hasFood(before) &&
        !hasFood(tray)
      )
    })
    if (trash && isTipped) {
      const loudness = loudnessAt(state, trash, HEARS_TRASH)
      if (loudness > 0) play("splat", { loudness })
    }
  }
  /** How loud the chef chops, where he stands. */
  const choppingHeard = (state: GameState) => {
    const { busy, place } = state.chef?.here ?? {}
    return place && busy?.id === "chop" && placeIn(state)
      ? loudnessAt(state, place, HEARS_KNIFE)
      : 0
  }

  return { panHeard, choppingHeard, hearKitchen }
}
