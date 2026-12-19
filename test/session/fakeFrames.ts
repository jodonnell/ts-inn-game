/** Time, and a browser's frames and timers, that go by only when told to. */
export const fakeFrames = () => {
  let time = 1000
  let frames: (() => void)[] = []
  let timers: { callback: () => void; at: number }[] = []

  const runTimers = () => {
    const due = timers.filter(({ at }) => at <= time)
    timers = timers.filter(({ at }) => at > time)
    due.forEach(({ callback }) => callback())
  }
  return {
    options: {
      now: () => time,
      scheduleFrame: (callback: () => void) => {
        frames.push(callback)
        return () => {
          frames = frames.filter((each) => each !== callback)
        }
      },
      scheduleTimer: (callback: () => void, ms: number) => {
        const timer = { callback, at: time + ms }
        timers.push(timer)
        return () => {
          timers = timers.filter((each) => each !== timer)
        }
      },
    },
    /** Lets time go by at once, and then the browser draws a frame. */
    pass(ms: number) {
      time += ms
      runTimers()
      const due = frames
      frames = []
      due.forEach((callback) => callback())
    },
    /** Lets time go by evenly while nothing is drawn, as in a hidden page. */
    passUnseen(ms: number) {
      for (const end = time + ms; time < end; time += 1) runTimers()
      runTimers()
    },
    /** Lets time go by at once, and all that is due in it is still to come. */
    passHeldUp(ms: number) {
      time += ms
    },
    /** How many timers are set. */
    timers: () => timers.length,
  }
}

export const setVisibility = (visibility: DocumentVisibilityState) => {
  Object.defineProperty(document, "visibilityState", {
    value: visibility,
    configurable: true,
  })
  document.dispatchEvent(new Event("visibilitychange"))
}
