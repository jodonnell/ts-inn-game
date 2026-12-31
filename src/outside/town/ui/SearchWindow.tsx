import {
  useRef,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react"
import {
  COLUMNS,
  type Mark,
  type Side,
} from "@/src/outside/town/session/places"
import type { Pocket } from "@/src/outside/town/session/pocket"
import { atCell, partingOf, roomOfChest } from "@/src/outside/town/sim/chest"
import { FOUND, isPaidFor, LOOT, takenUp } from "@/src/outside/town/sim/gives"
import { CHEST, SHELVES } from "@/src/outside/town/sim/numbers"
import {
  cellsIn,
  placeOf,
  shapeOf,
  whatIn,
  type Place,
} from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"
import { useDragging, type Dragged } from "./dragging"
import { Loud } from "./Loud"
import { LOOT_PICTURES } from "./lootPictures"
import { RARITY_COLORS } from "./rarity"
import type { Open } from "./townHud"
import type { TownWords, TripWords } from "./townWords"
import "./search.css"

const cellsOf = ({ x, y, width, height }: Place): CSSProperties => ({
  gridColumn: `${x + 1} / span ${width}`,
  gridRow: `${y + 1} / span ${height}`,
})

const rarityOf = (what: LootId) =>
  ({ "--rarity": RARITY_COLORS[FOUND[what].rarity] }) as CSSProperties

const Thing = ({
  what,
  place,
  text,
  isTurned,
  isPriced,
  isMarked,
  isHeld,
  gone,
  fits = true,
  onPoint,
  ...handles
}: Readonly<{
  what: LootId
  place: Place
  text: TownWords
  isTurned: boolean
  /** Whether it has a price here. */
  isPriced: boolean
  isMarked: boolean
  /** The mouse has it, and only its place is still there. */
  isHeld: boolean
  /** How far it is thrown away, from 0 to 1. */
  gone: number
  fits?: boolean
  onPoint: () => void
}> &
  ReturnType<ReturnType<typeof useDragging>["handlesOf"]>) => {
  const price =
    isPriced && isPaidFor(what) ? text.worth(FOUND[what].worth) : null
  return (
    <button
      type="button"
      className="town-thing"
      style={
        {
          ...{ ...rarityOf(what), ...cellsOf(place) },
          ...(gone > 0 && { "--gone": gone }),
        } as CSSProperties
      }
      aria-label={[text.loot[what], price].filter(Boolean).join(", ")}
      data-is-marked={isMarked}
      data-is-turned={isTurned}
      data-is-held={isHeld}
      data-fits={fits}
      // So that a click never gives it focus.
      onMouseDown={(event) => event.preventDefault()}
      onMouseEnter={onPoint}
      {...handles}
    >
      <img src={LOOT_PICTURES[what]} alt="" draggable={false} />
      {price && <small>{price}</small>}
    </button>
  )
}

/** What the mouse has, right where it is. */
const Held = ({
  dragged: { what, isTurned, corner, cell },
}: Readonly<{ dragged: Dragged }>) => {
  const { width, height } = shapeOf(what, isTurned)
  // What takes no place is as large as one all the same.
  const [across, down] = [Math.max(1, width), Math.max(1, height)]
  return (
    <div
      className="town-thing town-held"
      data-is-turned={isTurned}
      style={{
        ...rarityOf(what),
        left: corner.x,
        top: corner.y,
        width: across * cell,
        height: down * cell,
      }}
    >
      <img src={LOOT_PICTURES[what]} alt="" draggable={false} />
    </div>
  )
}

const Cells = ({
  side,
  columns,
  rows,
  shelves = 0,
  children,
}: Readonly<{
  side: Side
  columns: number
  rows: number
  /** So many of its last rows are on shelves, of which each shows its board. */
  shelves?: number
  children: ReactNode
}>) => (
  <div
    className="town-cells"
    data-side={side}
    style={
      {
        "--columns": columns,
        gridTemplateRows: `repeat(${rows}, var(--cell))`,
      } as CSSProperties
    }
  >
    {Array.from({ length: shelves }, (_, i) => (
      <i
        key={i}
        className="town-board"
        style={{ gridRow: CHEST.rows + 1 + i * SHELVES.rows }}
      />
    ))}
    {children}
  </div>
)

const Mouse = () => (
  <svg viewBox="0 0 22 30" aria-hidden="true">
    <rect
      x="1.500"
      y="1.500"
      width="19"
      height="27"
      rx="9.500"
      fill="#f7e8c8"
    />
    <path d="M11 2V13M2 13H20" stroke="#2b2118" strokeWidth="2" />
    <path d="M10 3Q3 4 2.500 12H10Z" fill="#a63a2a" />
  </svg>
)

export const Key = ({
  name,
  does,
}: Readonly<{ name: string; does: string }>) => (
  <span>
    <kbd>{name}</kbd> {does}
  </span>
)

/** What is under the mark, with room for whatever is said of any thing, so that nothing moves. */
const About = ({
  marked,
  text,
  uses,
}: Readonly<{
  marked: LootId | null | undefined
  text: TownWords
  uses: TownWords["uses"]
}>) => (
  <div className="town-about">
    <div>
      <h4>{marked && text.loot[marked]}</h4>
      {LOOT.map((what) => (
        <i key={what} aria-hidden="true" data-name={text.loot[what]} />
      ))}
    </div>
    <div>
      <p>
        {marked && uses[marked]}
        {marked && FOUND[marked].draws && <b>{text.draws}</b>}
      </p>
      {LOOT.map((what) => (
        <i
          key={what}
          aria-hidden="true"
          data-uses={uses[what]}
          data-draws={FOUND[what].draws && text.draws}
        />
      ))}
    </div>
  </div>
)

/** What lies in a cupboard, beside what is in the backpack, each as large as its place. */
export const SearchWindow = ({
  open: { there, pack, share, used, most, loud, isOwn, chest, shelves, sells },
  text,
  pocket,
  trip,
}: Readonly<{
  open: Open
  text: TownWords
  pocket: Pocket
  trip?: TripWords
}>) => {
  const mark = useSyncExternalStore(pocket.watch, pocket.mark)
  const places = useSyncExternalStore(pocket.watch, pocket.places)
  const gone = useSyncExternalStore(pocket.watch, pocket.throwing)
  const ref = useRef<HTMLDivElement>(null)
  const { dragged, handlesOf } = useDragging(ref, pocket, {
    ...{ pack, most, chest, shelves, sells },
  })
  const next = there.findIndex((each) => "isCovered" in each)
  const toCome = there.filter((each) => "isCovered" in each).length
  // The chest shows by itself that nothing is in it.
  const isEmpty = !chest && there.every((each) => "what" in each && !each.what)
  const whatAt = ({ side, i }: Mark): LootId | null | undefined => {
    if (side === "pack") return pack[i]?.what
    const each = there[i]
    return each && "what" in each ? each.what : null
  }
  const marked = mark && whatAt(mark)
  const { columns, rows } = cellsIn(most)
  const lowest = Math.max(
    chest ? roomOfChest(shelves).rows : rows,
    ...(places?.there ?? []).map(({ y, height }) => y + height),
  )
  const thing = (side: Side, i: number, what: LootId, fits?: boolean) => {
    // The backpack and the chest are as this picture has them. Else the pocket keeps the order.
    const lies = side === "pack" ? pack[i] : chest?.[atCell(chest, i)]
    const place = lies ? placeOf(lies) : places?.there[i]
    const isTurned = lies?.isTurned === true
    return (
      place && (
        <Thing
          key={`${i} ${what}`}
          {...{ what, place, text, fits, isTurned }}
          isPriced={!trip && (!chest || sells === true)}
          isMarked={mark?.side === side && mark.i === i}
          gone={mark?.side === side && mark.i === i ? gone : 0}
          isHeld={dragged?.side === side && dragged.i === i}
          onPoint={() => {
            if (!dragged) pocket.pointAt({ side, i })
          }}
          {...handlesOf({ side, i }, what, isTurned, () => {
            if (sells)
              pocket.choose(partingOf("sell", what, i, side === "there"))
            else if (side === "there") pocket.choose(`take ${i}`)
            else if (!isOwn) pocket.choose(`drop ${i}`)
          })}
        />
      )
    )
  }
  const over = dragged?.over
  /** The cells of this side that what the mouse has would take. */
  const target = (side: Side) =>
    over &&
    over !== "there" &&
    over.side === side &&
    FOUND[over.what].size > 0 && (
      <div
        className="town-target"
        data-fits={over.fits}
        style={cellsOf(placeOf(over))}
      />
    )
  return (
    <div
      ref={ref}
      className="town-search"
      style={{ "--rows": lowest } as CSSProperties}
      role="dialog"
      aria-label={
        sells
          ? text.sells
          : chest
            ? text.chest
            : isOwn
              ? text.pack
              : text.does.search
      }
    >
      {!isOwn && (
        <div className="town-side">
          <h3 className="framed-plate">
            {chest
              ? `${text.chest} ${takenUp(whatIn(chest))} / ${there.length}`
              : text.found}
          </h3>
          <Cells
            side="there"
            columns={chest ? CHEST.columns : COLUMNS}
            rows={lowest}
            shelves={shelves}
          >
            {isEmpty && <p>{text.empty}</p>}
            {there.map((each, i) => {
              if ("what" in each)
                return each.what && thing("there", i, each.what, each.fits)
              const place = places?.there[i]
              return (
                place && (
                  <div
                    key={i}
                    className="town-covered"
                    role="img"
                    aria-label={text.unknown}
                    data-is-next={i === next}
                    style={
                      {
                        ...cellsOf(place),
                        ...(i === next && { "--share": share }),
                      } as CSSProperties
                    }
                  />
                )
              )
            })}
            {target("there")}
          </Cells>
          {trip && toCome > 0 && (
            <p className="town-to-come">{trip.toCome(toCome)}</p>
          )}
        </div>
      )}
      <div className="town-side">
        <h3 className="framed-plate">
          {text.pack} {used} / {most}
        </h3>
        <Cells side="pack" columns={columns} rows={rows}>
          {pack.map(({ what }, i) =>
            thing("pack", i, what, !sells || isPaidFor(what)),
          )}
          {target("pack")}
        </Cells>
        <Loud {...{ loud, text }} isSaid />
      </div>
      <About {...{ marked, text }} uses={(trip ?? text).uses} />
      <p className="town-how">
        <span>
          <Mouse /> {text.drag}
        </span>
        <Key name="R" does={text.turn} />
        {isOwn ? (
          <Key name={text.arrows} does={text.shove} />
        ) : sells ? (
          <Key name="E" does={text.sell} />
        ) : (
          <>
            <Key name="E" does={text.take} />
            <Key name="F" does={chest ? text.putAway : text.takeAll} />
          </>
        )}
        {chest && <Key name="X" does={text.trash} />}
        <Key name="Tab" does={text.leave} />
      </p>
      {dragged && <Held dragged={dragged} />}
    </div>
  )
}
