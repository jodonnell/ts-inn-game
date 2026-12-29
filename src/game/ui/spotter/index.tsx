import { createRoot } from "react-dom/client"
import { SpotterApp, type SpotterPlaying } from "./SpotterApp"
import "./spotter.css"

type Links = Readonly<{ here: string; walk: string; watch: string }>
export type SpotterScreen =
  | Readonly<{ kind: "start"; links: Links }>
  | Readonly<{ kind: "note"; text: string; link?: string }>
  | Readonly<{ kind: "playing"; playing: SpotterPlaying }>

const Start = ({ links }: Readonly<{ links: Links }>) => (
  <main className="spotter-start">
    <h1>One walks. One watches.</h1>
    <p>
      Four people in a diner need medicine, food and a battery. One goes out for
      it, and the other flies ahead.
    </p>
    <a href={links.walk}>I walk, and a friend elsewhere watches</a>
    <a href={links.here}>Try it alone, in two windows</a>
  </main>
)

export const mountSpotter = (container: HTMLElement) => {
  const root = createRoot(container)
  return {
    show(screen: SpotterScreen) {
      root.render(
        screen.kind === "start" ? (
          <Start links={screen.links} />
        ) : screen.kind === "note" ? (
          <main className="spotter-start">
            <p>{screen.text}</p>
            {screen.link && (
              <a href={screen.link} target="_blank" rel="noreferrer">
                {screen.link}
              </a>
            )}
          </main>
        ) : (
          <SpotterApp playing={screen.playing} />
        ),
      )
    },
    unmount: () => root.unmount(),
  }
}
