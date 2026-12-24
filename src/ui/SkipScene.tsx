import { useEffect, useState } from "react"
import type { SceneHud } from "./hud/scene"
import type { Words } from "./words"

/** A mouse that moves less than this, in pixels, was only bumped. */
const BUMP = 8

/** Whether a key or the mouse has been used since this was first shown. */
const useIsUsed = () => {
  const [isUsed, setIsUsed] = useState(false)
  useEffect(() => {
    if (isUsed) return
    let start: Readonly<{ x: number; y: number }> | null = null
    const onUse = () => setIsUsed(true)
    const onKeyDown = ({ repeat }: KeyboardEvent) => {
      // That one is still down from before.
      if (!repeat) onUse()
    }
    const onMove = ({ clientX: x, clientY: y }: PointerEvent) => {
      start ??= { x, y }
      if (Math.hypot(x - start.x, y - start.y) > BUMP) onUse()
    }
    window.addEventListener("keydown", onKeyDown)
    window.addEventListener("pointerdown", onUse)
    window.addEventListener("pointermove", onMove)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      window.removeEventListener("pointerdown", onUse)
      window.removeEventListener("pointermove", onMove)
    }
  }, [isUsed])
  return isUsed
}

type SkipSceneProps = Readonly<{
  scene: SceneHud
  words: Words
  /** The other player's name, or nothing. */
  friend: string
  onSkip: () => void
}>

/**
 * A quiet way to skip the opening scene. There is nothing of it until the player
 * does something, or someone else has asked to skip.
 */
export const SkipScene = ({ scene, words, friend, onSkip }: SkipSceneProps) => {
  const isUsed = useIsUsed()
  return (
    <div className="skip">
      <div aria-live="polite">
        {scene === "waiting" && <p>{words.skipWaiting(friend)}</p>}
        {scene === "waitedFor" && <p>{words.skipWaitedFor(friend)}</p>}
      </div>
      {(scene === "waitedFor" || (scene === "on" && isUsed)) && (
        <button
          type="button"
          // So that a click never gives it focus.
          onMouseDown={(event) => event.preventDefault()}
          onClick={onSkip}
        >
          {words.skip()}
        </button>
      )}
    </div>
  )
}
