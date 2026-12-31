import { createRoot } from "react-dom/client"
import { SpotterApp, type SpotterPlaying } from "./SpotterApp"
import "./spotter.css"

type Links = Readonly<{
  alone: string
  here: string
  walk: string
  watch: string
  inn: string
}>
export type SpotterScreen =
  | Readonly<{ kind: "start"; links: Links }>
  | Readonly<{ kind: "note"; text: string; link?: string; alone?: string }>
  | Readonly<{ kind: "playing"; playing: SpotterPlaying }>

const Start = ({ links }: Readonly<{ links: Links }>) => (
  <main className="spotter-start">
    <h1>One walks. One flies.</h1>
    <p>
      Four people in a diner need medicine, food and a battery. One of you goes
      out for it, and the other flies ahead.
    </p>
    <a href={links.walk}>Play with a friend elsewhere</a>
    <a href={links.alone}>Play alone, with a helper</a>
    <a href={links.here}>Play both, in two windows</a>
    <a className="other" href={links.inn}>
      The inn
    </a>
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
            {screen.alone && (
              <a href={screen.alone}>Play with a helper instead</a>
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
