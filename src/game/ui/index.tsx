import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { App, type AppProps } from "./App"
import "@/src/ui/ui.css"

/**
 * The React side of the game: menus, lobby, dialogue, clock, progress, sound,
 * and notices like why there is no game.
 */
export const mountUi = (container: HTMLElement, props: AppProps) => {
  const root = createRoot(container)
  const update = (next: AppProps) =>
    root.render(
      <StrictMode>
        <App {...next} />
      </StrictMode>,
    )
  update(props)
  return {
    /** Shows this from now on. */
    update,
    unmount: () => root.unmount(),
  }
}
