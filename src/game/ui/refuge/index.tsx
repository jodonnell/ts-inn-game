import { createRoot } from "react-dom/client"
import { RefugeApp, type RefugePlaying } from "./RefugeApp"

/** All that is written over the diner, and over the town while one is out. */
export const mountRefuge = (container: HTMLElement, playing: RefugePlaying) => {
  const root = createRoot(container)
  root.render(<RefugeApp playing={playing} />)
  return () => root.unmount()
}
