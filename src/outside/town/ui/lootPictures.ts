import { ARM_PICTURES } from "@/src/outside/combat/ui/raid/armPictures"
import type { LootId } from "@/src/outside/town/sim/place"
import bandage from "./loot/bandage.svg"
import battery from "./loot/battery.svg"
import blanket from "./loot/blanket.svg"
import book from "./loot/book.svg"
import breadTin from "./loot/breadTin.svg"
import burner from "./loot/burner.svg"
import butter from "./loot/butter.svg"
import cartridges from "./loot/cartridges.svg"
import coffee from "./loot/coffee.svg"
import comb from "./loot/comb.svg"
import flour from "./loot/flour.svg"
import food from "./loot/food.svg"
import fuel from "./loot/fuel.svg"
import jamPan from "./loot/jamPan.svg"
import kettle from "./loot/kettle.svg"
import littleFuel from "./loot/littleFuel.svg"
import medicine from "./loot/medicine.svg"
import metal from "./loot/metal.svg"
import money from "./loot/money.svg"
import nails from "./loot/nails.svg"
import painting from "./loot/painting.svg"
import panSign from "./loot/panSign.svg"
import pots from "./loot/pots.svg"
import seal from "./loot/seal.svg"
import shells from "./loot/shells.svg"
import silver from "./loot/silver.svg"
import soap from "./loot/soap.svg"
import starter from "./loot/starter.svg"
import tins from "./loot/tins.svg"
import trophy from "./loot/trophy.svg"
import water from "./loot/water.svg"
import wine from "./loot/wine.svg"
import wood from "./loot/wood.svg"

const { nailer, nailer1, nailer2, nailer3 } = ARM_PICTURES
const { shotgun, shotgun1, shotgun2, shotgun3 } = ARM_PICTURES

/** What each thing looks like that can be found, as large as the cells it lies in. */
export const LOOT_PICTURES: Readonly<Record<LootId, string>> = {
  ...{ nailer, nailer1, nailer2, nailer3 },
  ...{ shotgun, shotgun1, shotgun2, shotgun3 },
  bandage,
  battery,
  blanket,
  book,
  breadTin,
  burner,
  butter,
  cartridges,
  coffee,
  comb,
  flour,
  food,
  fuel,
  jamPan,
  kettle,
  littleFuel,
  medicine,
  metal,
  money,
  nails,
  painting,
  panSign,
  pots,
  seal,
  shells,
  silver,
  soap,
  starter,
  tins,
  trophy,
  water,
  wine,
  wood,
}
