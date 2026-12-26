import { useLayoutEffect, useRef, useSyncExternalStore } from "react"
import type { Controls } from "@/src/session/controls"
import type { ItemHud, ShopHud } from "./hud/evening"
import { CONFIG } from "@/src/sim/config"
import { isBedId } from "@/src/sim/betterBeds"
import { isBought } from "@/src/sim/shop"
import { Gold, sizeFor } from "./brass"
import {
  BedPicture,
  ChefPicture,
  CleanerPicture,
  LylePicture,
  RepairPicture,
  SalePicture,
  SHELF_PICTURES,
  WARE_PICTURES,
  WingPicture,
} from "./shopPictures"
import { CHEF, LYLE } from "@/src/sim/hiring"
import { MANY_PRESSES } from "@/src/shared/ui/menuKeys"
import { MENU_PICTURES } from "./menuPictures"
import { MenuTree } from "./MenuTree"
import { SIGN } from "./ReportSign"
import { Sign, Takings, units } from "./Sign"
import { StockLine } from "./StockSign"
import type { Words } from "./words"

/** How high each thing is, with two lines on what it does. */
const HIGH = 166
/** Always as for a full page, so that nothing moves as one goes from shelf to shelf. */
const PAPER = HIGH * CONFIG.shelf.perPage
const MIDDLE = SIGN.paperTop - SIGN.top + SIGN.paperPadding + PAPER / 2
/** How wide the text of each can be, beside its picture and its price. */
const TEXT_WIDTH = 446
/** The same for both lines, which seldom are full. */
const TWO_LINES = 1.8 * TEXT_WIDTH
/** And what its button says. */
const BUTTON_WIDTH = 212

const pictureOf = (item: ItemHud) => {
  if (item.kind === "repair") return <RepairPicture />
  if (item.kind === "wing") return <WingPicture />
  if (item.kind === "sell") return <SalePicture />
  if (item.kind === "hire") {
    if (item.hand === CHEF) return <ChefPicture />
    return item.hand === LYLE ? <LylePicture /> : <CleanerPicture />
  }
  if (item.kind === "menu") {
    const Picture = MENU_PICTURES[item.item]
    return <Picture />
  }
  const id = item.kind === "extra" ? item.extra : item.id
  if (isBedId(id)) return <BedPicture />
  const Picture = WARE_PICTURES[id]
  return <Picture />
}

/** What it is called, and what it does. */
const textsOf = (item: ItemHud, words: Words) => {
  switch (item.kind) {
    case "repair":
      return {
        name: words.repairRoom(item.room),
        about: words.aboutRepair(),
      }
    case "sell":
      return {
        name: words.choice(item.id, null),
        about: words.aboutSale(item.sells),
      }
    case "wing":
      return item.isFloor
        ? { name: words.floor(), about: words.aboutFloor(item) }
        : { name: words.wing(), about: words.aboutWing(item) }
    case "menu":
      return words.kitchenMenu(item.item)
    case "extra":
      return {
        name: words.item(item.extra),
        about: item.isAgreed
          ? words.untilTakenBack(item.perDay)
          : words.aboutExtra(item.extra),
      }
    case "hire":
      if (item.hand !== LYLE)
        return words.hand(item.hand, item.isAgreed, item.perDay)
      return {
        name: words.lyle("name"),
        about: item.isAgreed
          ? words.untilLetGo(item.perDay)
          : words.lyle("about"),
      }
    default:
      return { name: words.item(item.id), about: words.aboutItem(item.id) }
  }
}

/** What its button says: a price, unless there is nothing to pay at once. */
const labelOf = (item: ItemHud, words: Words) => {
  if (item.kind === "sell") return words.gain(item.pays)
  if (item.kind === "extra")
    return item.isAgreed ? words.shop("takeBack") : words.aDay(item.perDay)
  if (item.kind === "hire")
    return item.isAgreed ? words.lyle("letGo") : words.aDay(item.perDay)
  return isBought(item) ? words.shop("yours") : words.money(item.price)
}

type ItemProps = Readonly<{
  item: ItemHud
  isMarked: boolean
  words: Words
  controls: Controls
}>

const Item = ({ item, isMarked, words, controls }: ItemProps) => {
  const { id, missing, canBuy } = item
  const { name, about } = textsOf(item, words)
  const isShort = Object.values(missing).some((amount) => amount > 0)
  const needs = item.kind === "repair" ? item.needs : null
  const takesStock = needs !== null && needs.wood + needs.metal > 0
  // Under its price there is only room for that, or for how much money is missing.
  const isToldBeside = isShort && takesStock
  const told = isToldBeside ? words.missing(missing) : about
  const comesAfter =
    item.kind === "menu" && !item.isOpen ? CONFIG.menu[item.item].after : null
  const button = useRef<HTMLButtonElement>(null)
  // The one with the focus is always the marked one.
  useLayoutEffect(() => {
    if (isMarked) button.current?.focus()
  }, [isMarked])
  const label = labelOf(item, words)
  return (
    <div className="item" style={{ height: units(HIGH) }}>
      {pictureOf(item)}
      <dt style={{ fontSize: units(sizeFor(name, 50, TEXT_WIDTH, 0.42)) }}>
        {name}
      </dt>
      <dd
        className="about"
        data-is-missing={isToldBeside}
        style={{ fontSize: units(sizeFor(told, 47, TWO_LINES, 0.43)) }}
      >
        {told}
      </dd>
      <dd className="price">
        <button
          ref={button}
          type="button"
          aria-label={`${name}, ${label}`}
          aria-disabled={!canBuy}
          // Or E would close the shop while this has the focus.
          tabIndex={canBuy ? 0 : -1}
          onFocus={() => controls.pointAt(id)}
          onClick={canBuy ? () => controls.choose(id) : undefined}
          style={{ fontSize: units(sizeFor(label, 46, BUTTON_WIDTH, 0.46)) }}
        >
          {label}
        </button>
        {takesStock && (
          <StockLine stock={needs} told={words.needs(needs)} isPrice />
        )}
        {isShort && !isToldBeside && !comesAfter && (
          <span className="missing">{words.missing(missing)}</span>
        )}
        {comesAfter && (
          <span className="missing">
            {words.menuAfter(words.kitchenMenu(comesAfter).name)}
          </span>
        )}
      </dd>
    </div>
  )
}

type ShelvesProps = Readonly<{
  shop: Pick<ShopHud, "shelves" | "leaves">
  /** The page that is open. */
  leaf: number
  words: Words
  controls: Controls
}>

/**
 * The shelves beside the sign, and an arrow on each side of its paper that turns the page.
 * A keyboard and a gamepad turn it with left and right, so nothing here takes the focus,
 * which stays with what is marked.
 */
const Shelves = ({
  shop: { shelves, leaves },
  leaf,
  words,
  controls,
}: ShelvesProps) => {
  const turns = [
    ["previous", -1, "M50 12L16 60L50 108"],
    ["next", 1, "M16 12L50 60L16 108"],
  ] as const
  const {
    id: open,
    from,
    pages,
  } = shelves.find(({ id }) => id === leaves[leaf].shelf)!
  return (
    <div
      // Or the sign would have it close the shop.
      onKeyDown={(event) => {
        if (event.key === "Enter") event.stopPropagation()
      }}
    >
      <p className="hint" aria-live="polite">
        {pages > 1
          ? words.shelfPage(open, { page: leaf - from + 1, pages })
          : words.shelf(open)}
      </p>
      <div role="tablist" className="shelves">
        {shelves.map(({ id, from, pages, hasNews }) => {
          const Picture = SHELF_PICTURES[id]
          const isOpen = leaves[leaf].shelf === id
          const name = words.shelf(id)
          return (
            <button
              key={id}
              type="button"
              role="tab"
              tabIndex={-1}
              aria-selected={isOpen}
              aria-label={hasNews ? words.shelfWithNews(id) : name}
              onClick={() => controls.turnTo(from)}
            >
              <Picture />
              <span>{name}</span>
              {isOpen && pages > 1 && (
                <span className="page">{`${leaf - from + 1}/${pages}`}</span>
              )}
              {hasNews && <i className="news-mark" />}
            </button>
          )
        })}
      </div>
      {leaves.length > 1 &&
        turns.map(([id, by, arrow]) => (
          <button
            key={id}
            type="button"
            tabIndex={-1}
            className={`turns ${id}`}
            style={{ top: units(MIDDLE) }}
            aria-label={words.shop(id)}
            {...MANY_PRESSES}
            onClick={() =>
              controls.turnTo((leaf + by + leaves.length) % leaves.length)
            }
          >
            <svg viewBox="0 0 66 120" aria-hidden="true">
              <Gold d={arrow} width={14} />
            </svg>
          </button>
        ))}
    </div>
  )
}

type ShopProps = Readonly<{
  shop: ShopHud
  words: Words
  controls: Controls
}>

/** What can be bought before the night, on the same sign as the report. */
export const Shop = ({
  shop: { money, owes, stock, shelves, leaves, canClose },
  words,
  controls,
}: ShopProps) => {
  const cursor = useSyncExternalStore(controls.watchCursor, controls.cursor)
  const turnedTo = useSyncExternalStore(controls.watchCursor, controls.leaf)
  // A shelf can be gone before the controls know of it.
  const leaf = Math.min(turnedTo, leaves.length - 1)
  const { shelf, items } = leaves[leaf]
  const itemOf = (item: ItemHud) => (
    <Item
      key={item.id}
      isMarked={cursor === item.id}
      {...{ item, words, controls }}
    />
  )
  const onMenu = items.filter((item) => item.kind === "menu")
  return (
    <Sign
      heading={words.shop("title")}
      paper={PAPER}
      close={words.choice("goodNight", null)}
      onClose={() => controls.choose("goodNight")}
      onFocus={() => controls.pointAt("goodNight")}
      isMarked={cursor === "goodNight"}
      beside={
        <Shelves shop={{ shelves, leaves }} {...{ leaf, words, controls }} />
      }
      {...{ canClose, controls }}
    >
      <Takings
        label={owes > 0 ? words.inDebt(owes) : words.shop("have")}
        amount={words.money(money)}
        under={
          stock
            ? {
                label: words.shop("stock"),
                amount: <StockLine stock={stock} told={words.stock(stock)} />,
                isPlain: true,
              }
            : undefined
        }
      />
      <div className="paper">
        {shelf === "menu" ? (
          <MenuTree
            items={onMenu}
            marked={onMenu.find(({ id }) => id === cursor)}
            {...{ words, controls }}
          >
            {itemOf}
          </MenuTree>
        ) : (
          items.map(itemOf)
        )}
      </div>
    </Sign>
  )
}
