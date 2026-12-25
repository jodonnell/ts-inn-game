import { useRef } from "react"
import type { Controls } from "@/src/session/controls"
import type { Hud } from "./hud"
import { ONE_PRESS, useFocusBack, useScreenFocus } from "./menuKeys"
import { Hire } from "./Hire"
import { Mortgage } from "./Mortgage"
import { Report } from "./Report"
import { Shop } from "./Shop"
import type { Words } from "./words"

type EveningProps = Readonly<{
  hud: Pick<Hud, "report" | "mortgage" | "shop">
  words: Words
  controls: Controls
}>

/**
 * What comes at the end of the day for who goes to bed, one after another. The focus
 * goes from each to the next, and back to what had it before them in the end.
 */
export const Evening = ({
  hud: { report, mortgage, shop },
  words,
  controls,
}: EveningProps) => {
  const screen = useRef<HTMLDivElement>(null)
  useFocusBack()
  useScreenFocus(screen, report ? "report" : mortgage ? "mortgage" : "shop")
  return (
    <div ref={screen} className="report" {...ONE_PRESS}>
      {report && <Report {...{ report, words, controls }} />}
      {mortgage && <Mortgage {...{ mortgage, words, controls }} />}
      {shop && <Shop {...{ shop, words, controls }} />}
      {shop?.hire && <Hire {...{ hire: shop.hire, words, controls }} />}
    </div>
  )
}
