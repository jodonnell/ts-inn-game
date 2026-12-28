import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react"
import type { Mark, Side } from "@/src/outside/town/session/places"
import type { Pocket } from "@/src/outside/town/session/pocket"
import {
  cellsIn,
  fitsAt,
  hasSuch,
  shapeOf,
  type Pack,
  type Packed,
  type Room,
} from "@/src/outside/town/sim/packing"
import { atCell, roomOfChest } from "@/src/outside/town/sim/chest"
import { OWN_PLACES } from "@/src/outside/town/sim/gives"
import type { LootId } from "@/src/outside/town/sim/place"

/* Has the mouse carry something from cell to cell, and R turn it on the way. */

type Spot = Readonly<{ x: number; y: number }>

export type Dragged = Mark &
  Readonly<{
    what: LootId
    isTurned: boolean
    /** Where the mouse is, and which point of the thing it holds, in cells. */
    mouse: Spot
    grip: Spot
    /** Its upper left corner, in the window, in pixels. */
    corner: Spot
    /** How large a cell is, in pixels. */
    cell: number
    /**
     * What it is over: the cells that it would take of the backpack or the chest, or the other
     * side, where no cell is any different: what lies there has no order, or this goes elsewhere.
     */
    over: (Packed & Readonly<{ fits: boolean; side: Side }>) | "there" | null
  }>

/** A press that moves less than this is a click, in pixels. */
const STILL = 6

const isIn = ({ x, y }: Spot, { left, right, top, bottom }: DOMRect) =>
  x >= left && x < right && y >= top && y < bottom

const clamped = (at: number, most: number) =>
  Math.max(0, Math.min(Math.round(at), most))

/** What a thing would take of a side as it is held now, or null if it isn't over that. */
const targetOf = (
  {
    side: from,
    i,
    what,
    isTurned,
    mouse,
    grip,
  }: Omit<Dragged, "over" | "cell" | "corner">,
  side: Side,
  box: DOMRect | undefined,
  lies: Pack,
  room: Room,
): Dragged["over"] => {
  if (!box || !isIn(mouse, box)) return null
  const { columns, rows } = cellsIn(room)
  const { width, height } = shapeOf(what, isTurned)
  const cell = box.width / columns
  const one: Packed = {
    what,
    x: clamped((mouse.x - box.left) / cell - grip.x, columns - width),
    y: clamped((mouse.y - box.top) / cell - grip.y, rows - height),
    ...(isTurned && { isTurned }),
  }
  const at = side === "pack" ? i : atCell(lies, i)
  const others = side === from ? lies.toSpliced(at, 1) : lies
  const isOne = side === "there" || !hasSuch(others, what)
  return { ...one, side, fits: fitsAt(others, room, one) && isOne }
}

type Seen = Readonly<{
  pack: Pack
  most: number
  /** What is on the other side has places of its own there. */
  chest?: Pack
  /** How many shelves were built for that. */
  shelves?: number
  /** Nothing goes from one side to the other. */
  sells?: boolean
}>

export const useDragging = (
  windowRef: RefObject<HTMLElement | null>,
  pocket: Pocket,
  seen: Seen,
) => {
  const [dragged, setDragged] = useState<Dragged | null>(null)
  const stopRef = useRef<(() => void) | null>(null)
  /** What lies in the backpack may change on the way. */
  const seenRef = useRef(seen)
  useEffect(() => {
    seenRef.current = seen
  })
  const wasDragged = useRef(false)
  useEffect(() => () => stopRef.current?.(), [])

  const boxOf = (side: Side) =>
    windowRef.current
      ?.querySelector(`[data-side=${side}]`)
      ?.getBoundingClientRect()

  /** What has something dragged by this, and calls back if it is only clicked. */
  const handlesOf = (
    { side, i }: Mark,
    what: LootId,
    isTurned: boolean,
    onClick: () => void,
  ) => ({
    onPointerDown(event: ReactPointerEvent<HTMLElement>) {
      if (event.button !== 0) return
      stopRef.current?.()
      wasDragged.current = false
      const from = { x: event.clientX, y: event.clientY }
      const box = event.currentTarget.getBoundingClientRect()
      const packBox = boxOf("pack")
      const cell = packBox
        ? packBox.width / cellsIn(seenRef.current.most).columns
        : 1
      const { width, height } = shapeOf(what, isTurned)
      /** Which part of it was taken hold of, from 0 to 1. */
      const part = (at: number, start: number, long: number) =>
        long > 0 ? (at - start) / long : 0.5
      let now: Dragged = {
        ...{ side, i, what, isTurned, cell, over: null, mouse: from },
        corner: from,
        grip: {
          x: part(from.x, box.left, box.width) * Math.max(1, width),
          y: part(from.y, box.top, box.height) * Math.max(1, height),
        },
      }
      let letGo: (() => void) | null = null
      const show = (next: Partial<Dragged>) => {
        const held = { ...now, ...next }
        const [pack, there] = [boxOf("pack"), boxOf("there")]
        const { pack: lies, most, chest, shelves, sells } = seenRef.current
        const isOther =
          (!chest || OWN_PLACES.includes(what)) &&
          side === "pack" &&
          there !== undefined &&
          isIn(held.mouse, there)
        const isTo = (other: Side) => !sells || other === side
        const own = windowRef.current
        const box = own?.getBoundingClientRect()
        now = {
          ...held,
          corner: {
            x:
              held.mouse.x -
              held.grip.x * cell -
              (box?.left ?? 0) -
              (own?.clientLeft ?? 0),
            y:
              held.mouse.y -
              held.grip.y * cell -
              (box?.top ?? 0) -
              (own?.clientTop ?? 0),
          },
          over:
            isOther && !sells
              ? "there"
              : (isTo("pack") && targetOf(held, "pack", pack, lies, most)) ||
                (chest && isTo("there")
                  ? targetOf(held, "there", there, chest, roomOfChest(shelves))
                  : null),
        }
        setDragged(now)
      }
      const turn = () => {
        const next = shapeOf(what, !now.isTurned)
        if (next.width === next.height) return
        show({
          isTurned: !now.isTurned,
          grip: { x: next.width / 2, y: next.height / 2 },
        })
      }
      const onMove = ({ clientX: x, clientY: y }: PointerEvent) => {
        if (!letGo && Math.hypot(x - from.x, y - from.y) < STILL) return
        wasDragged.current = true
        letGo ??= pocket.hold(turn)
        show({ mouse: { x, y } })
      }
      const stop = () => {
        window.removeEventListener("pointermove", onMove)
        window.removeEventListener("pointerup", onUp)
        window.removeEventListener("pointercancel", stop)
        letGo?.()
        stopRef.current = null
        setDragged(null)
      }
      const onUp = () => {
        // Something may have been put there since the mouse was moved last.
        if (letGo) show({})
        stop()
        const { over } = now
        if (over === "there") pocket.choose(`drop ${i}`)
        else if (over?.fits) {
          const does =
            over.side === side ? "move" : side === "there" ? "take" : "drop"
          const isThere = does === "move" && side === "there"
          pocket.choose(
            `${does} ${i} ${over.x} ${over.y}${over.isTurned ? " turned" : ""}${isThere ? " there" : ""}`,
          )
        }
      }
      window.addEventListener("pointermove", onMove)
      window.addEventListener("pointerup", onUp)
      window.addEventListener("pointercancel", stop)
      stopRef.current = stop
    },
    onClick() {
      if (!wasDragged.current) onClick()
    },
  })
  return { dragged, handlesOf }
}
