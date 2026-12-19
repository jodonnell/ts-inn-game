import { useEffect } from "react"
import type { Controls } from "@/src/session/controls"
import type { Words } from "./words"

/** The same in every language. */
const GAME_NAME = "Inn Game"

export type Start = Readonly<{
  controls: Controls
  onPlay: () => void
}>

/** Calls back when interact goes down, on the keyboard or a gamepad. */
const useInteract = ({ controls, onPlay }: Start) =>
  useEffect(() => {
    let nextFrame = 0
    const look = () => {
      controls.update()
      if (controls.takeInput(null).interactPressed) onPlay()
    }
    // A gamepad doesn't tell of its presses.
    const onFrame = () => {
      nextFrame = requestAnimationFrame(onFrame)
      look()
    }
    nextFrame = requestAnimationFrame(onFrame)
    // The controls have heard of the key by now. Safari may allow sound only
    // within the press itself, so this doesn't wait for the next frame.
    window.addEventListener("keydown", look)
    return () => {
      cancelAnimationFrame(nextFrame)
      window.removeEventListener("keydown", look)
    }
  }, [controls, onPlay])

/**
 * What comes before a game. Browsers let no sound be heard before the player
 * presses something, and the game opens with nothing but sound.
 */
export const StartScreen = ({
  words,
  start,
}: Readonly<{ words: Words; start: Start }>) => {
  useInteract(start)
  return (
    <main
      className="start"
      // So that a click beside the button doesn't take the focus from it.
      onMouseDown={(event) => event.preventDefault()}
    >
      <h1>{GAME_NAME}</h1>
      <button type="button" autoFocus onClick={start.onPlay}>
        {words.play()}
      </button>
    </main>
  )
}
