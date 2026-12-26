import { useState } from "react"
import type { Controls } from "@/src/session/controls"
import { CONFIG } from "@/src/sim/config"
import { MENU } from "@/src/sim/menu"
import { isBought } from "@/src/sim/shop"
import type { MenuId } from "@/src/sim/state"
import { sizeFor } from "./brass"
import type { ItemHud } from "./hud/evening"
import { MENU_PICTURES } from "./menuPictures"
import { units } from "./Sign"
import { WARE_PICTURES } from "./shopPictures"
import type { Words } from "./words"

/*
 * What the kitchen can make, as a tree on a page of the shop: from the kitchen a branch for
 * each thing that needs nothing else, and along it what comes after. A click on one has it
 * told of under the tree, with its price to buy it by.
 */

export type MenuItemHud = Extract<ItemHud, { kind: "menu" }>

/** The room that it takes on the paper, and what the kitchen has of it on the left. */
export const TREE = { width: 880, height: 326, root: 124 }
const NODE = { width: 232, height: 100, picture: 62 }

const depthOf = (id: MenuId): number => {
  const { after } = CONFIG.menu[id]
  return after === null ? 0 : 1 + depthOf(after)
}
const rootOf = (id: MenuId): MenuId => {
  const { after } = CONFIG.menu[id]
  return after === null ? id : rootOf(after)
}
const ROOTS = MENU.filter((id) => depthOf(id) === 0)
const COLUMNS = 3

/** The middle of each, from the upper left. */
const placeOf = (id: MenuId) => ({
  x: TREE.root + ((TREE.width - TREE.root) / COLUMNS) * (depthOf(id) + 0.5) + 4,
  y: (TREE.height / ROOTS.length) * (ROOTS.indexOf(rootOf(id)) + 0.5),
})
const KITCHEN = { x: TREE.root / 2 - 6, y: TREE.height / 2 }

/** A branch to one, from what comes before it. */
const branchTo = (id: MenuId) => {
  const { after } = CONFIG.menu[id]
  const { x, y } = placeOf(id)
  if (after !== null) return `M${placeOf(after).x} ${y}H${x}`
  const bend = TREE.root + 6
  return `M${KITCHEN.x} ${KITCHEN.y}C${bend} ${KITCHEN.y} ${bend - 40} ${y} ${bend + 22} ${y}H${x}`
}

const stateOfItem = (item: MenuItemHud) => {
  if (isBought(item)) return "owned"
  return item.isOpen ? "open" : "later"
}

type MenuTreeProps = Readonly<{
  items: readonly MenuItemHud[]
  /** What of the shop is marked, if it is on the tree. */
  marked: MenuItemHud | undefined
  words: Words
  controls: Controls
  /** Shows what is told of one. */
  children: (item: MenuItemHud) => React.ReactNode
}>

export const MenuTree = ({
  items,
  marked,
  words,
  controls,
  children,
}: MenuTreeProps) => {
  // Clicked last, until the arrows go to another
  const [picked, pick] = useState<
    Readonly<{ item: MenuId; marked: MenuId | undefined }> | undefined
  >()
  const isPicked = picked !== undefined && picked.marked === marked?.item
  const told =
    (isPicked ? items.find(({ item }) => item === picked.item) : marked) ??
    items.find(({ canBuy }) => canBuy) ??
    items.find((item) => stateOfItem(item) === "open") ??
    items[0]
  const Kitchen = WARE_PICTURES.kitchen
  return (
    <>
      <div className="menu-tree" style={{ height: units(TREE.height) }}>
        <svg
          className="branches"
          viewBox={`0 0 ${TREE.width} ${TREE.height}`}
          aria-hidden="true"
        >
          {items.map((item) => (
            <path
              key={item.id}
              data-is={stateOfItem(item)}
              d={branchTo(item.item)}
            />
          ))}
        </svg>
        <div
          className="kitchen"
          style={{ left: units(KITCHEN.x), top: units(KITCHEN.y) }}
        >
          <Kitchen />
        </div>
        {items.map((item) => {
          const { x, y } = placeOf(item.item)
          const { name } = words.kitchenMenu(item.item)
          const Picture = MENU_PICTURES[item.item]
          const is = stateOfItem(item)
          return (
            <button
              key={item.id}
              type="button"
              // The arrows go to its price, below.
              tabIndex={-1}
              data-is={is}
              aria-pressed={item === told}
              onClick={() => {
                pick({
                  item: item.item,
                  marked: item.canBuy ? item.item : marked?.item,
                })
                if (item.canBuy) controls.pointAt(item.id)
              }}
              style={{
                ...{ left: units(x), top: units(y) },
                ...{ width: units(NODE.width), height: units(NODE.height) },
              }}
            >
              <Picture />
              {is === "owned" ? (
                <svg className="check" viewBox="0 0 60 50" aria-hidden="true">
                  <path d="M8 26L24 42L52 8" />
                </svg>
              ) : (
                <b>{words.money(item.price)}</b>
              )}
              <span style={{ fontSize: units(sizeFor(name, 36, 212, 0.44)) }}>
                {name}
              </span>
            </button>
          )
        })}
      </div>
      {children(told)}
    </>
  )
}
