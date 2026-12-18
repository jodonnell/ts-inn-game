import { useLayoutEffect } from "react"
import type { Picture } from "@/src/render/gameView"

/**
 * The pictures of the game as they are drawn, for whatever is shown over them.
 * Give `show` to the view as its `onDraw`.
 */
export type Pictures = Readonly<{
  show: (picture: Picture | null) => void
  /** It is null until the first, and while the player isn't in the game. */
  latest: () => Picture | null
  /** Calls back right after each drawing. Returns a function that stops it. */
  watch: (listener: () => void) => () => void
}>

export const createPictures = (): Pictures => {
  let latest: Picture | null = null
  const listeners = new Set<() => void>()
  return {
    show(picture) {
      latest = picture
      listeners.forEach((listener) => listener())
    },
    latest: () => latest,
    watch(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

/**
 * Calls back for the latest picture after every rendering, and then right after
 * each drawing. It is for moving elements along with the game without rendering.
 */
export const useEachPicture = (
  pictures: Pictures,
  listener: (picture: Picture) => void,
) =>
  useLayoutEffect(() => {
    const onPicture = () => {
      const picture = pictures.latest()
      if (picture) listener(picture)
    }
    onPicture()
    return pictures.watch(onPicture)
  })
