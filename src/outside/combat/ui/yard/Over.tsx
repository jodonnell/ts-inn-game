import { useRef, type ReactNode } from "react"
import type { YardPicture } from "@/src/outside/combat/render/yard/picture"
import { useEachPicture, type PicturesSeen } from "@/src/shared/ui/pictures"

export type YardPictures = PicturesSeen<YardPicture>

/** Keeps what is in it over somebody's head, without React in each picture. */
export const Over = ({
  pictures,
  id,
  up,
  children,
}: Readonly<{
  pictures: YardPictures
  id: string
  /** How high over the ground, in tiles. */
  up: number
  children: ReactNode
}>) => {
  const ref = useRef<HTMLDivElement>(null)
  useEachPicture(pictures, ({ placeOf, toScreen }) => {
    const element = ref.current
    if (!element) return
    const place = placeOf(id)
    element.style.visibility = place ? "visible" : "hidden"
    if (!place) return
    const { x, y } = toScreen({ ...place, y: up })
    element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`
  })
  return (
    <div ref={ref} className="yard-over">
      {children}
    </div>
  )
}

/** A bar that fills up: how far, from 0 to 1, or null for none. */
export const Bar = <P,>({
  pictures,
  kind,
  share,
}: Readonly<{
  pictures: PicturesSeen<P>
  kind: string
  share: (picture: P) => number | null
}>) => {
  const ref = useRef<HTMLDivElement>(null)
  useEachPicture(pictures, (picture) => {
    const element = ref.current
    if (!element) return
    const now = share(picture)
    element.hidden = now === null
    if (now !== null) element.style.setProperty("--share", `${now}`)
  })
  return <div ref={ref} className={`yard-bar ${kind}`} hidden />
}
