import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { App } from "./App"

/** The React side of the game: menus, lobby, dialogue, clock, prompts, sound. */
export const mountUi = (container: HTMLElement) => {
  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
