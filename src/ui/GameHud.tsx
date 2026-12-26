import { useLayoutEffect, useMemo, useSyncExternalStore } from "react"
import type { Controls } from "@/src/session/controls"
import type { FriendNews } from "@/src/session/room"
import type { World } from "@/src/sim/world"
import { Breakfast } from "./Breakfast"
import { Cheated } from "./Cheated"
import { Conversation } from "./Conversation"
import { Floating, overManager } from "./Floating"
import { GameMenu, useGameMenu, type GameMenuOptions } from "./GameMenu"
import { Evening } from "./Evening"
import { createHud, type Hud } from "./hud"
import { News } from "./News"
import { Night } from "./Night"
import type { Pictures } from "./pictures"
import { Overlays } from "./Overlays"
import { Plaque } from "./Plaque"
import { Said } from "./Said"
import type { Sounds } from "./sounds"
import { SkipScene } from "./SkipScene"
import { StaffTexts } from "./StaffTexts"
import { Title } from "./Title"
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
  /** Called as the menu over the game opens and closes. */
  onMenu?: (isOpen: boolean) => void
}>

/** Everything over the game: the plaque, progress and conversations. */
export const GameHud = ({
  words,
  playing,
  isLost = false,
  onMenu,
}: GameHudProps) => {
  const { world, playerId, pictures, controls, news, menu } = playing
  const friend = playing.friend ?? ""
  const getHud = useMemo(
    () => createHud(world, pictures, playerId),
    [world, pictures, playerId],
  )
  const overShout = useMemo(() => overManager(world), [world])
  const hud = useSyncExternalStore(pictures.watch, getHud)
  // The scene ends by itself, a conversation with its last line, and what comes at
  // the end of the day with Escape too.
  const isReading = Boolean(hud?.report ?? hud?.mortgage ?? hud?.shop)
  const looksOn = Boolean(hud?.ending)
  const canOpen = Boolean(
    menu && hud && !hud.scene && !hud.told && !isReading && !looksOn,
  )
  const { isOpen, open, close } = useGameMenu(menu, controls, canOpen)
  // With a friend the game goes on under the menu, and nobody is to miss this.
  useLayoutEffect(() => {
    if (looksOn) close()
  }, [looksOn, close])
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
  if (hud.ending) {
    const { title } = hud.ending
    return (
      <div className="hud">
        <Night hud={hud} words={words} friend={friend} />
        {sayings}
        {title !== null && <Title come={title} />}
      </div>
    )
  }
  const over = (
    <div className="hud" inert={isOpen || isReading}>
      <Night hud={hud} words={words} friend={friend} />
      {hud.clock && !hud.inBed && (
        <Plaque
          clock={hud.clock}
          money={hud.money}
          isBellShaking={hud.isBellShaking}
          words={words}
        />
      )}
      {hud.stock && <p className="stock note">{words.stock(hud.stock)}</p>}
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
        taxiWaits={hud.taxiWaits}
        isFedUpAtDesk={hud.isFedUpAtDesk}
        isNewAtDesk={hud.isNewAtDesk}
        skunkIn={hud.skunkIn}
        isShoeWaitedFor={hud.isShoeWaitedFor}
        isMotherWaitedFor={hud.isMotherWaitedFor}
        isMotherOnFloor={hud.isMotherOnFloor}
        bob={hud.bob}
        isEatenInKitchen={hud.isEatenInKitchen}
        isLobbyWaitedIn={hud.isLobbyWaitedIn}
        checkedOut={hud.checkedOut}
        stormGotInto={hud.stormGotInto}
        inspecting={hud.inspecting}
        inspected={hud.inspected}
        isClattering={hud.isClattering}
        repaired={hud.repaired}
        lyle={hud.lyle}
        isKitchenNew={hud.isKitchenNew}
        isBarNew={hud.isBarNew}
        newWing={hud.newWing}
        isCellarNew={hud.isCellarNew}
        wedding={hud.wedding}
        haveClocksGoneBack={hud.haveClocksGoneBack}
        isFireFed={hud.isFireFed}
        isLate={hud.isLate}
        isLastCall={hud.isLastCall}
        words={words}
      />
      <Breakfast hud={hud} words={words} />
      {hud.scene && (
        <SkipScene
          scene={hud.scene}
          words={words}
          friend={friend}
          onSkip={controls.skip}
        />
      )}
      <div className="shouts" aria-live="polite">
        {hud.shout && (
          <Floating pictures={pictures} by={overShout}>
            <p className="shout note">{words.shout()}</p>
          </Floating>
        )}
      </div>
      <StaffTexts texts={hud.texts} words={words} />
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
      {hud.inBed && !hud.mortgage && !hud.shop && !isOpen && (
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
