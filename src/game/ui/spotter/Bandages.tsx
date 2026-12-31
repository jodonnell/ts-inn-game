import { kitOf } from "@/src/outside/combat/sim/raid/kit"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"
import "./bandages.css"

type BandagesProps = Readonly<{
  bandages: number
  /** They aren't hurt, or they are, or they are putting one on. */
  bandageUse: "later" | "now" | "goesOn"
}>

export const bandagesOf = (walker: Fighter | undefined): BandagesProps => {
  if (!walker) return { bandages: 0, bandageUse: "later" }
  const { hearts, gear, binds } = walker
  const isHurt = hearts < (gear?.hearts ?? YARD.fighter.hearts)
  return {
    bandages: kitOf(walker).bandages,
    bandageUse: binds !== undefined ? "goesOn" : isHurt ? "now" : "later",
  }
}

/** With what the walker puts on a bandage, and how many they have. */
export const Bandages = ({ bandages, bandageUse }: BandagesProps) =>
  bandages > 0 && (
    <p className="bandages" data-use={bandageUse}>
      {bandageUse === "goesOn" ? (
        "Don't run, don't shoot…"
      ) : (
        <>
          <kbd className="by-keys">F</kbd>
          <kbd className="by-pad">↓</kbd> Bandage ×{bandages}
        </>
      )}
    </p>
  )
