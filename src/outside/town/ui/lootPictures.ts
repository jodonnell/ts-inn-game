import type { LootId } from "@/src/outside/town/sim/place"
import bandage from "./loot/bandage.svg"
import bottle from "./loot/bottle.svg"
import cartridges from "./loot/cartridges.svg"
import coffee from "./loot/coffee.svg"
import flour from "./loot/flour.svg"
import food from "./loot/food.svg"
import fuel from "./loot/fuel.svg"
import medicine from "./loot/medicine.svg"
import metal from "./loot/metal.svg"
import money from "./loot/money.svg"
import mop from "./loot/mop.svg"
import nailer from "./loot/nailer.svg"
import nails from "./loot/nails.svg"
import painting from "./loot/painting.svg"
import shells from "./loot/shells.svg"
import shotgun from "./loot/shotgun.svg"
import silver from "./loot/silver.svg"
import tins from "./loot/tins.svg"
import trophy from "./loot/trophy.svg"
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
  medicine,
  metal,
  money,
  mop,
  nailer,
  nails,
  painting,
  shells,
  shotgun,
  silver,
  tins,
  trophy,
  wood,
}
