import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { App } from "./App"

/**
 * The React side of the game: menus, lobby, dialogue, clock, prompts, sound.
 * Returns a function that takes it away again.
 */
export const mountUi = (container: HTMLElement) => {
  const root = createRoot(container)
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  return () => root.unmount()
}
