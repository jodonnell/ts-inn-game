import {
  useRef,
  useSyncExternalStore,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react"
import {
  COLUMNS,
  gridOf,
  type Mark,
  type Place,
  type Side,
} from "@/src/outside/town/session/places"
import type { Pocket } from "@/src/outside/town/session/pocket"
import { FOUND } from "@/src/outside/town/sim/gives"
import type { LootId } from "@/src/outside/town/sim/place"
import { LOOT_PICTURES } from "./lootPictures"
import { RARITY_COLORS } from "./rarity"
import type { Open } from "./townHud"
import type { TownWords } from "./townWords"
import "./search.css"

const cellsOf = ({ x, y, width, height }: Place): CSSProperties => ({
  gridColumn: `${x + 1} / span ${width}`,
  gridRow: `${y + 1} / span ${height}`,
})

/** A press that moves less than this is a click, in pixels. */
const STILL = 6

/** Moves something along with the mouse, and calls back if it is let go over the other side. */
const useDrag = (side: Side, onMove: () => void) => {
  const wasDragged = useRef(false)
  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return
    const element = event.currentTarget
    const [fromX, fromY] = [event.clientX, event.clientY]
    wasDragged.current = false
    const onPointerMove = ({ clientX, clientY }: PointerEvent) => {
      const [dx, dy] = [clientX - fromX, clientY - fromY]
      if (!wasDragged.current && Math.hypot(dx, dy) < STILL) return
      wasDragged.current = true
      element.dataset.isDragged = "true"
      element.style.translate = `${dx}px ${dy}px`
    }
    const stop = () => {
      window.removeEventListener("pointermove", onPointerMove)
      window.removeEventListener("pointerup", onPointerUp)
      window.removeEventListener("pointercancel", stop)
      delete element.dataset.isDragged
      element.style.translate = ""
    }
    const onPointerUp = ({ clientX, clientY }: PointerEvent) => {
      // What is dragged isn't in the way of this.
      const under = document.elementFromPoint(clientX, clientY)
      stop()
      const to = under?.closest<HTMLElement>("[data-side]")?.dataset.side
      if (wasDragged.current && to && to !== side) onMove()
    }
    window.addEventListener("pointermove", onPointerMove)
    window.addEventListener("pointerup", onPointerUp)
    window.addEventListener("pointercancel", stop)
  }
  return {
    onPointerDown,
    onClick: () => {
      if (!wasDragged.current) onMove()
    },
  }
}

const Thing = ({
  what,
  place,
  text,
  side,
  isMarked,
  fits = true,
  onPoint,
  onMove,
}: Readonly<{
  what: LootId
  place: Place
  text: TownWords
  side: Side
  isMarked: boolean
  fits?: boolean
  onPoint: () => void
  onMove: () => void
}>) => {
  const { rarity, worth } = FOUND[what]
  return (
    <button
      type="button"
      className="town-thing"
      style={
        {
          "--rarity": RARITY_COLORS[rarity],
          ...cellsOf(place),
        } as CSSProperties
      }
      aria-label={`${text.loot[what]}, ${text.worth(worth)}`}
      data-is-marked={isMarked}
      data-fits={fits}
      // So that a click never gives it focus.
      onMouseDown={(event) => event.preventDefault()}
      onMouseEnter={onPoint}
      {...useDrag(side, onMove)}
    >
      <img src={LOOT_PICTURES[what]} alt="" draggable={false} />
      <small>{text.worth(worth)}</small>
    </button>
  )
}

const Cells = ({
  side,
  columns,
  rows,
  children,
}: Readonly<{
  side: Side
  columns: number
  rows: number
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

const Key = ({ name, does }: Readonly<{ name: string; does: string }>) => (
  <span>
    <kbd>{name}</kbd> {does}
  </span>
)

/** What lies in a cupboard, beside what is in the backpack, each as large as its place. */
export const SearchWindow = ({
  open: { there, pack, share, used, most },
  text,
  pocket,
}: Readonly<{ open: Open; text: TownWords; pocket: Pocket }>) => {
  const mark = useSyncExternalStore(pocket.watch, pocket.mark)
  const places = useSyncExternalStore(pocket.watch, pocket.places)
  const next = there.findIndex((each) => "isCovered" in each)
  const isEmpty = there.every((each) => "what" in each && !each.what)
  const whatAt = ({ side, i }: Mark): LootId | null | undefined => {
    if (side === "pack") return pack[i]
    const each = there[i]
    return each && "what" in each ? each.what : null
  }
  const marked = mark && whatAt(mark)
  const { columns, rows } = gridOf(most)
  const lowest = Math.max(
    rows,
    ...(places?.there ?? []).map(({ y, height }) => y + height),
  )
  const thing = (side: Side, i: number, what: LootId, fits?: boolean) => {
    const place = places?.[side][i]
    return (
      place && (
        <Thing
          key={`${i} ${what}`}
          {...{ what, place, text, side, fits }}
          isMarked={mark?.side === side && mark.i === i}
          onPoint={() => pocket.pointAt({ side, i })}
          onMove={() =>
            pocket.choose(`${side === "there" ? "take" : "drop"} ${i}`)
          }
        />
      )
    )
  }
  return (
    <div className="town-search" role="dialog" aria-label={text.does.search}>
      <div className="town-side">
        <h3 className="framed-plate">{text.found}</h3>
        <Cells side="there" columns={COLUMNS} rows={lowest}>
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
        </Cells>
      </div>
      <div className="town-side">
        <h3 className="framed-plate">
          {text.pack} {used} / {most}
        </h3>
        <Cells side="pack" columns={columns} rows={rows}>
          {pack.map((what, i) => thing("pack", i, what))}
        </Cells>
      </div>
      <div className="town-about">
        <h4>{marked && text.loot[marked]}</h4>
        <p>{marked && text.uses[marked]}</p>
      </div>
      <p className="town-how">
        <span>
          <Mouse /> {text.drag}
        </span>
        <Key name="E" does={text.take} />
        <Key name="F" does={text.takeAll} />
        <Key name="Q" does={text.leave} />
      </p>
    </div>
  )
}
