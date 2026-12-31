import "./sheets"
import type { ComponentProps } from "react"
import { createRoot } from "react-dom/client"
import { SpotterApp, type SpotterPlaying } from "./SpotterApp"
import { Note, Start, type StartLinks } from "./Start"
import "./spotter.css"

export type SpotterScreen =
  | Readonly<{ kind: "start"; links: StartLinks }>
  | Readonly<{ kind: "note" } & ComponentProps<typeof Note>>
  | Readonly<{ kind: "playing"; playing: SpotterPlaying }>

export const mountSpotter = (container: HTMLElement) => {
  const root = createRoot(container)
  return {
    show(screen: SpotterScreen) {
      root.render(
        screen.kind === "start" ? (
          <Start links={screen.links} />
        ) : screen.kind === "note" ? (
          <Note {...screen} />
        ) : (
          <SpotterApp playing={screen.playing} />
        ),
      )
    },
    unmount: () => root.unmount(),
  }
}
