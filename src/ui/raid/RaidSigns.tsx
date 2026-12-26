import { useRef } from "react"
import { useEachPicture } from "../pictures"
import { arenaOf } from "@/src/sim/yard/arena"
import { heardFrom } from "@/src/sim/raid/hearing"
import type { YardPictures } from "../yard/YardHud"
import type { Locale } from "../words"
import { LINES } from "../yard/yardWords"
import { sayingOf } from "./saying"
import { marksIn, MOST_MARKS, placeOfMark, signOf } from "./signs"
import "./raid.css"

/** More signs than there can be in the window */
const MOST_SIGNS = 14
const SIGNS = { dozes: "z z", wonders: "?", seeks: "?!", sees: "!" }

type SignsProps = Readonly<{
  pictures: YardPictures
  playerId: string
  locale: Locale
}>

/**
 * What tells of those who are about: over who is in sight what they are at, and round the
 * player, softly, where somebody is to be heard whom they don't see. All of it moves with
 * each picture, so React only makes the elements.
 */
export const RaidSigns = ({ pictures, playerId, locale }: SignsProps) => {
  const ref = useRef<HTMLDivElement>(null)
  /** Whose mark each is, so that it doesn't jump from one to the other. */
  const owners = useRef<(string | null)[]>(Array(MOST_MARKS).fill(null))
  useEachPicture(pictures, ({ yard, now, placeOf, toScreen }) => {
    const all = ref.current
    const own = placeOf(playerId)
    const ear = yard.fighters[playerId]
    if (!all || !own || !ear) return
    const elements = [...all.children] as HTMLElement[]
    const put = (
      element: HTMLElement,
      { x, y }: Readonly<{ x: number; y: number }>,
    ) => (element.style.transform = `translate(${x}px, ${y}px)`)

    let used = 0
    for (const id in yard.foes) {
      const place = placeOf(id)
      const sign = place && signOf(yard.foes[id], now)
      if (!sign || used === MOST_SIGNS) continue
      const element = elements[used]
      used += 1
      element.hidden = false
      if (element.dataset.sign !== sign) {
        element.dataset.sign = sign
        element.firstElementChild!.textContent = SIGNS[sign]
      }
      const { sure = 0 } = yard.foes[id].mind!
      element.style.setProperty("--sure", `${sure}%`)
      put(element, toScreen({ ...place, y: 1.85 }))
    }
    for (let i = used; i < MOST_SIGNS; i += 1) elements[i].hidden = true

    const heard = ear.down
      ? []
      : heardFrom(arenaOf(yard.arena), yard, Math.floor(now), ear)
    const marks = marksIn(heard, (id) => placeOf(id) !== undefined)
    const whose = owners.current
    whose.forEach((id, i) => {
      if (id !== null && marks.some((mark) => mark.id === id)) return
      whose[i] = null
      elements[MOST_SIGNS + i].style.opacity = "0"
    })
    const middle = toScreen(own)
    for (const mark of marks) {
      let i = whose.indexOf(mark.id)
      if (i < 0) whose[(i = whose.indexOf(null))] = mark.id
      const element = elements[MOST_SIGNS + i]
      const spot = toScreen(placeOfMark(own, mark.at))
      const turn = Math.atan2(spot.y - middle.y, spot.x - middle.x)
      element.style.opacity = `${0.3 + 0.7 * mark.loud}`
      element.style.setProperty("--turn", `${turn}rad`)
      put(element, spot)
      const says = sayingOf(yard, mark)
      const text = says ? LINES[locale][says.kind][says.line] : ""
      const line = element.lastElementChild!
      if (line.textContent !== text) line.textContent = text
    }
  })
  return (
    <div ref={ref} className="raid-signs" aria-hidden>
      {Array.from({ length: MOST_SIGNS }, (_, i) => (
        <div key={`sign ${i}`} className="raid-sign" hidden>
          <b />
        </div>
      ))}
      {Array.from({ length: MOST_MARKS }, (_, i) => (
        <div key={`mark ${i}`} className="raid-mark" style={{ opacity: 0 }}>
          <i />
          <span />
        </div>
      ))}
    </div>
  )
}
