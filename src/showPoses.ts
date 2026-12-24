import { innWorld } from "./sim/rooms"

/**
 * Shows everybody in every pose, for screenshots. It is loaded only when asked
 * for. Returns a function that ends it.
 */
export const showPoses = (page: number) => {
  const stage = document.createElement("div")
  document.body.append(stage)
  let end: (() => void) | undefined = () => {}
  void import("./render/poseLineUp").then((lineUp) => {
    // It may have ended before it began.
    if (end) end = lineUp.showPoses(innWorld, stage, page)?.dispose
  })
  return () => {
    end?.()
    end = undefined
    stage.remove()
  }
}
