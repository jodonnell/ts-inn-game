import { useEffect, useState } from "react"
import { createControls } from "@/src/session/controls"
import type { ReportHud } from "./hud/evening"
import { Report } from "./Report"
import type { Words } from "./words"

/** With one of everything that a report can have on it. */
const SAMPLE: ReportHud = {
  taken: 50,
  checkedOut: [
    {
      ...{ room: "1", amount: 50, fullPrice: 200 },
      ...{ stars: 1, reasons: ["mouse"] },
    },
  ],
  undone: [{ room: "2", isMaster: false, price: 50, lacks: ["bed"] }],
  staff: { paid: [{ id: "sally", pay: 60 }], before: 60, left: 60 },
  ...{ binsLeft: [], leaving: [], forecast: "rain" },
  revealed: { stars: [1], taken: 50, isAllShown: true, canClose: true },
}

/** What is pressed meanwhile is nothing to it. */
const UNHEARD = createControls([])

/** Longer than the sign and its stars take to come, in ms. */
const WARM_UP_MS = 1500
/** A frame counts for no more, as nothing is painted while the inn is built. */
const LONGEST_FRAME_MS = 50

/**
 * The first time a browser paints the sign, and a star on it, its graphics card has to
 * learn how, and the game stands still for some frames. So this has it do so as the
 * page opens, too faint to be seen, and is gone after.
 */
export const ReportWarmUp = ({ words }: Readonly<{ words: Words }>) => {
  const [isDone, setIsDone] = useState(false)
  useEffect(() => {
    let left = WARM_UP_MS
    let last: number | null = null
    const onFrame = (now: number) => {
      left -= Math.min(LONGEST_FRAME_MS, now - (last ?? now))
      last = now
      if (left <= 0) setIsDone(true)
      else nextFrame = requestAnimationFrame(onFrame)
    }
    let nextFrame = requestAnimationFrame(onFrame)
    return () => cancelAnimationFrame(nextFrame)
  }, [])
  if (isDone) return null
  return (
    <div className="warm-up" aria-hidden="true" inert>
      <div className="report">
        <Report report={SAMPLE} words={words} controls={UNHEARD} />
      </div>
    </div>
  )
}
