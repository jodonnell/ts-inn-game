import type { Config } from "@/src/sim/config"
import { cookedOn } from "@/src/sim/cooking"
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

const hasFood = ({ toast, eggs }: Tray) =>
  toast !== undefined || eggs !== undefined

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
  const [toaster, cooker] = [
    placeOf(config.recipes.toast.madeOn),
    placeOf(config.recipes.eggs.madeOn),
  ]
  const trash = placeOf("trash")

  /** How loud eggs are in the pan: raw ones, and those that are ready. */
  const panHeard = (state: GameState) => {
    const how = cooker ? cookedOn(state, "eggs", config) : null
    if (how === null || !placeIn(state)) return { frying: 0, sizzle: 0 }
    const loudness = loudnessAt(state, cooker!, HEARS_PAN)
    return {
      frying: how === "raw" ? loudness : 0,
      sizzle: how === "raw" ? 0 : (how === "burnt" ? BURNT : 1) * loudness,
    }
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
