import { ARM_PICTURES } from "@/src/outside/combat/ui/raid/armPictures"
import type { LootId } from "@/src/outside/town/sim/place"
import bandage from "./loot/bandage.svg"
import bottle from "./loot/bottle.svg"
import cartridges from "./loot/cartridges.svg"
import coffee from "./loot/coffee.svg"
import flour from "./loot/flour.svg"
import food from "./loot/food.svg"
import fuel from "./loot/fuel.svg"
import littleFuel from "./loot/littleFuel.svg"
import medicine from "./loot/medicine.svg"
import metal from "./loot/metal.svg"
import money from "./loot/money.svg"
import nails from "./loot/nails.svg"
import painting from "./loot/painting.svg"
import shells from "./loot/shells.svg"
import silver from "./loot/silver.svg"
import tins from "./loot/tins.svg"
import trophy from "./loot/trophy.svg"
import water from "./loot/water.svg"
import wood from "./loot/wood.svg"

/** What each thing looks like that can be found, as large as the cells it lies in. */
export const LOOT_PICTURES: Readonly<Record<LootId, string>> = {
  bandage,
  bottle,
  cartridges,
  coffee,
  flour,
  food,
  fuel,
  littleFuel,
  medicine,
  metal,
  money,
  nailer: ARM_PICTURES.nailer,
  nails,
  painting,
  shells,
  shotgun: ARM_PICTURES.shotgun,
  silver,
  tins,
  trophy,
  water,
  wood,
}
