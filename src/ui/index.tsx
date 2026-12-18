import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { App } from "./App"

/**
 * The React side of the game: menus, lobby, dialogue, clock, prompts, sound.
 * If the game can't be drawn, it says so instead. Returns a function that takes
 * it away again.
 */
export const mountUi = (container: HTMLElement, canDraw: boolean) => {
  const root = createRoot(container)
  root.render(
    <StrictMode>
      <App canDraw={canDraw} />
    </StrictMode>,
  )
  return () => root.unmount()
}
