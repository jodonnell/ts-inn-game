import { useEffect, useMemo, useState } from "react"

/** How long each number is shown on the way to another, in milliseconds. */
const EACH_MS = 60
/** Into how many of them what is still to go is divided, so that it slows down at the end. */
const SHARE = 6

/**
 * Has a number count to what it is by now, one step after another, and tells how often it has
 * changed, for what jumps with it. At first it is there at once, and with reduced motion always.
 */
export const useCounting = (amount: number) => {
  const motion = useMemo(
    () => window.matchMedia?.("(prefers-reduced-motion: reduce)"),
    [],
  )
  const [shown, setShown] = useState(amount)
  const [{ last, changes }, setChange] = useState({ last: amount, changes: 0 })
  if (amount !== last) setChange({ last: amount, changes: changes + 1 })
  useEffect(() => {
    if (shown === amount) return
    const rest = amount - shown
    const step = Math.sign(rest) * Math.ceil(Math.abs(rest) / SHARE)
    const timer = setTimeout(() => setShown(shown + step), EACH_MS)
    return () => clearTimeout(timer)
  }, [shown, amount])
  return motion?.matches ? { shown: amount, changes: 0 } : { shown, changes }
}
