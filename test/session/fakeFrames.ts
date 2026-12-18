/** Time, and a browser's frames, that go by only when told to. */
export const fakeFrames = () => {
  let time = 1000
  let frames: (() => void)[] = []
  return {
    options: {
      now: () => time,
      scheduleFrame: (callback: () => void) => {
        frames.push(callback)
        return () => {
          frames = frames.filter((each) => each !== callback)
        }
      },
    },
    /** Lets time go by, and then the browser draws a frame. */
    pass(ms: number) {
      time += ms
      const due = frames
      frames = []
      due.forEach((callback) => callback())
    },
  }
}

export const setVisibility = (visibility: DocumentVisibilityState) => {
  Object.defineProperty(document, "visibilityState", {
    value: visibility,
    configurable: true,
  })
  document.dispatchEvent(new Event("visibilitychange"))
}
