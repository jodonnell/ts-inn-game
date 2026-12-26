/** Everyone who is told of each new value. */
export type Watchers<T> = Readonly<{
  /** Gives the latest value at once. Returns a function that stops watching. */
  watch: (listener: (value: T) => void) => () => void
  tell: (value: T) => void
}>

export const createWatchers = <T>(getLatest: () => T): Watchers<T> => {
  const listeners = new Set<(value: T) => void>()
  return {
    watch(listener) {
      listeners.add(listener)
      listener(getLatest())
      return () => listeners.delete(listener)
    },
    tell(value) {
      for (const listener of listeners) {
        try {
          listener(value)
        } catch (error) {
          // It shows up as uncaught, but everyone else is still told.
          reportError(error)
        }
      }
    },
  }
}
