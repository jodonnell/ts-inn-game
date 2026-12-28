import { useLayoutEffect, useMemo, useSyncExternalStore } from "react"
import type { Controls } from "@/src/session/controls"
import type { FriendNews } from "@/src/shared/session/room"
import type { Config } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import type { World } from "@/src/sim/world"
import { Cheated } from "./Cheated"
import { Conversation } from "./Conversation"
import {
  GameMenu,
  useGameMenu,
  type GameMenuOptions,
} from "@/src/shared/ui/GameMenu"
import { Evening } from "./Evening"
import { createHud, type Hud } from "./hud"
import { News } from "./News"
import { Night } from "./Night"
import type { Pictures } from "./pictures"
import { Overlays } from "./Overlays"
import { Plaque } from "./Plaque"
import { Said } from "./Said"
import type { Sounds } from "./sounds"
import type { Words } from "./words"

/** A game as one player sees and plays it. */
export type Playing = Readonly<{
  world: World
  playerId: string
  pictures: Pictures
  controls: Controls
  /** The other player's name, if they gave one. */
  friend?: string | null
  /** What became of them, for the host. */
  news?: FriendNews | null
  menu?: GameMenuOptions
  /** Plays a sound, such as a guest's voice. Without it, nothing is heard. */
  play?: Sounds["play"]
  /** Breaks one off. */
  cut?: Sounds["cut"]
}>

/** What E does here, which only screen readers tell: on screen it distracts. */
const Hint = ({
  hud: { tap, hold },
  words,
}: Readonly<{ hud: Hud; words: Words }>) => (
  <div className="hint" aria-live="polite">
    {tap && <p>{`E ${words.tap(tap)}`}</p>}
    {hold && <p>{`${words.hold()} E ${words.job(hold)}`}</p>}
  </div>
)

type GameHudProps = Readonly<{
  words: Words
  playing: Playing
  /** Whether the game has stopped, as nothing comes from the other player. */
  isLost?: boolean
  /** By which config a game goes, if it isn't the usual one. */
  configOf?: (state: GameState) => Config
  /** Called as the menu over the game opens and closes. */
  onMenu?: (isOpen: boolean) => void
}>

/** Everything over the game: the plaque, progress and conversations. */
export const GameHud = ({
  words,
  playing,
  isLost = false,
  configOf,
  onMenu,
}: GameHudProps) => {
  const { world, playerId, pictures, controls, news, menu } = playing
  const friend = playing.friend ?? ""
  const getHud = useMemo(
    () => createHud(world, pictures, playerId, configOf),
    [world, pictures, playerId, configOf],
  )
  const hud = useSyncExternalStore(pictures.watch, getHud)
  // A conversation ends with its last line, and what comes at the end of the day
  // with Escape too.
  const isReading = Boolean(hud?.report ?? hud?.shop)
  const canOpen = Boolean(menu && hud && !hud.told && !isReading)
  const { isOpen, open, close } = useGameMenu(menu, controls, canOpen)
  useLayoutEffect(() => {
    if (!isOpen) return
    onMenu?.(true)
    return () => onMenu?.(false)
  }, [isOpen, onMenu])
  if (!hud) return null
  const sayings = (
    <div className="sayings" aria-live="polite">
      {hud.saying.map((said) => (
        <Said
          // Its own for each line, so that each is said from its start.
          key={`${said.by.kind} ${said.by.id} ${"line" in said ? said.line : said.choice} ${said.since}`}
          said={said}
          world={playing.world}
          playerId={playing.playerId}
          words={words}
          pictures={pictures}
          play={playing.play}
          cut={playing.cut}
        />
      ))}
    </div>
  )
  const over = (
    <div className="hud" inert={isOpen || isReading}>
      <Night hud={hud} words={words} friend={friend} />
      {!hud.inBed && (
        <Plaque
          clock={hud.clock}
          money={hud.money}
          isBellShaking={hud.isBellShaking}
          words={words}
        />
      )}
      {/* Under the report too, for the focus to go back to it. */}
      {(canOpen || isOpen || (menu && isReading)) && (
        <button
          type="button"
          className="open-menu"
          // So that a click never gives it focus.
          onMouseDown={(event) => event.preventDefault()}
          onClick={open}
        >
          {words.menu("menu")}
        </button>
      )}
      <News
        news={news ?? null}
        friend={friend}
        checkingOut={hud.checkingOut}
        luggageDown={hud.luggageDown}
        isFedUpAtDesk={hud.isFedUpAtDesk}
        isNewAtDesk={hud.isNewAtDesk}
        checkedOut={hud.checkedOut}
        repaired={hud.repaired}
        lyle={hud.lyle}
        isKitchenNew={hud.isKitchenNew}
        isBarNew={hud.isBarNew}
        newWing={hud.newWing}
        isFireFed={hud.isFireFed}
        isLate={hud.isLate}
        isLastCall={hud.isLastCall}
        words={words}
      />
      <Overlays hud={hud} words={words} pictures={pictures}>
        {sayings}
      </Overlays>
      <Hint hud={hud} words={words} />
      <div aria-live="polite">
        {hud.told && hud.told.choices.length > 0 && (
          // Its own for each line, so no button keeps focus for the next one.
          <Conversation
            key={hud.told.line}
            told={hud.told}
            words={words}
            controls={controls}
            playerId={playerId}
            pictures={pictures}
          />
        )}
      </div>
    </div>
  )
  return (
    <>
      {over}
      {isReading && !isOpen && (
        <Evening hud={hud} words={words} controls={controls} friend={friend} />
      )}
      {hud.inBed && !hud.shop && !isOpen && (
        <Cheated controls={controls} words={words} />
      )}
      {menu && isOpen && (
        <GameMenu
          words={words}
          controls={controls}
          menu={menu}
          isLost={isLost}
          onClose={close}
        />
      )}
    </>
  )
}
