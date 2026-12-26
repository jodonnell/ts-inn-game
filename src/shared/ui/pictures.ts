import { useLayoutEffect } from "react"

/**
 * The pictures of a game as they are drawn, for whatever is shown over them.
 * Give `show` to the view as its `onDraw`.
 */
export type Pictures<P> = Readonly<{
  show: (picture: P | null) => void
  /** It is null until the first, and while the player isn't in the game. */
  latest: () => P | null
  /** Calls back right after each drawing. Returns a function that stops it. */
  watch: (listener: () => void) => () => void
}>

/** Pictures for who only looks at them. */
export type PicturesSeen<P> = Omit<Pictures<P>, "show">

export const createPictures = <P>(): Pictures<P> => {
  let latest: P | null = null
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
export const useEachPicture = <P>(
  pictures: PicturesSeen<P>,
  listener: (picture: P) => void,
) =>
  useLayoutEffect(() => {
    const onPicture = () => {
      const picture = pictures.latest()
      if (picture) listener(picture)
    }
    onPicture()
    return pictures.watch(onPicture)
  })
