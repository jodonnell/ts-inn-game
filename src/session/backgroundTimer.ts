/** Calls back once, after so many milliseconds. Returns what cancels it. */
export type ScheduleTimer = (callback: () => void, ms: number) => () => void

const onPage: ScheduleTimer = (callback, ms) => {
  const id = setTimeout(callback, ms)
  return () => clearTimeout(id)
}

/** The worker's code. It answers each request with its number once it is time. */
const WORKER = `self.onmessage = ({ data: { number, ms } }) =>
  setTimeout(() => postMessage(number), ms)`

const startWorker = (): Worker | null => {
  try {
    const code = new Blob([WORKER], { type: "text/javascript" })
    return new Worker(URL.createObjectURL(code))
  } catch {
    return null
  }
}

/**
 * A timer that keeps its pace while the page is hidden. Browsers then run the
 * page's own timers only once a second or less, but not those of a worker. Where
 * no worker runs, it goes by the page's.
 */
export const createBackgroundTimer = (): ScheduleTimer => {
  let worker = startWorker()
  const waiting = new Map<number, () => void>()
  let lastNumber = 0

  const callBack = (number: number) => {
    const callback = waiting.get(number)
    waiting.delete(number)
    callback?.()
  }
  if (worker) {
    worker.onmessage = ({ data }: MessageEvent<number>) => callBack(data)
    worker.onerror = () => {
      worker?.terminate()
      worker = null
      for (const number of waiting.keys()) onPage(() => callBack(number), 0)
    }
  }

  return (callback, ms) => {
    if (!worker) return onPage(callback, ms)
    const number = (lastNumber += 1)
    waiting.set(number, callback)
    worker.postMessage({ number, ms })
    return () => waiting.delete(number)
  }
}

let shared: ScheduleTimer | null = null

/** The one that a page uses. Its worker starts with the first use. */
export const inBackground: ScheduleTimer = (callback, ms) =>
  (shared ??= createBackgroundTimer())(callback, ms)
