type AppProps = Readonly<{
  /** Whether the game can be drawn behind the UI. */
  canDraw: boolean
}>

export const App = ({ canDraw }: AppProps) =>
  canDraw ? (
    <h1>New game</h1>
  ) : (
    <p role="alert">
      This game needs 3D graphics (WebGL), and your browser can&apos;t start
      them. Try updating it, turning on hardware acceleration in its settings,
      or using another browser.
    </p>
  )
