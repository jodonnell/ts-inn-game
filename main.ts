import "./style.css"
import { startSpotter } from "./src/spotterGame"

/** Browser tests look into the game, and say what it begins as: only with `?e2e`. */
const isBrowserTest = () =>
  import.meta.env.MODE !== "production" &&
  new URLSearchParams(window.location.search).has("e2e")

try {
  startSpotter(() => window.location.reload(), isBrowserTest())
} catch (error) {
  // Surface boot errors without crashing silently.
  console.error("Failed to start game:", error)
}
