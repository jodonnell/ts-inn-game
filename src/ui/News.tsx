import type { BobNews } from "./hud/news"
import type { FriendNews } from "@/src/shared/session/room"
import { Code, CopyLink } from "./Invite"
import type { WeddingNews } from "./hud/news"
import type {
  CheckedOut,
  LyleNews,
  Inspected,
  Inspecting,
  Words,
} from "./words"

type NewsProps = Readonly<{
  news: FriendNews | null
  /** The friend's name, or nothing. */
  friend: string
  /** The rooms of those who wait to. */
  checkingOut: readonly string[]
  /** The rooms of those who ask for their luggage to be brought down. */
  luggageDown: readonly string[]
  /** The room whose guest has vanished, while their taxi waits. */
  taxiWaits: string | null
  /** Somebody new waits at the desk, for a room. */
  isNewAtDesk: boolean
  /** Where there is a skunk that this player can't see. */
  skunkIn: "street" | "inn" | null
  /** Some complain there of a day indoors. */
  isFedUpAtDesk: boolean
  /** Somebody waits out front for the shoe that they left. */
  isShoeWaitedFor: boolean
  /** Somebody waits for their mother, who is in a box: see mothersBox.ts. */
  isMotherWaitedFor: boolean
  isMotherOnFloor: boolean
  /** Somebody waits there for who is in another one: see otherLobby.ts. */
  isLobbyWaitedIn: boolean
  bob: BobNews | null
  isEatenInKitchen: boolean
  checkedOut: readonly CheckedOut[]
  /** The rooms that the storm has just got into. */
  stormGotInto: readonly string[]
  /** The list of the health inspector while they are there, and what came of it. */
  inspecting: Inspecting | null
  inspected: Inspected | null
  /** Something has just fallen down in the hallway. */
  isClattering: boolean
  /** The rooms that are open again since this morning. */
  repaired: readonly string[]
  /** So is the kitchen, for the first time. */
  isKitchenNew: boolean
  /** And the bar. */
  isBarNew: boolean
  /** Which of these is open since this morning, if any. */
  newWing: "wing" | "floor" | null
  /** The door of the cellar has come loose. */
  isCellarNew: boolean
  /** The handyman is late today, or doesn't come. */
  lyle?: LyleNews | null
  /** A wedding in the lobby: see hud/news.ts. */
  wedding: WeddingNews | null
  /** The clocks went back last night. */
  haveClocksGoneBack: boolean
  /** Somebody has just put wood on the fire. */
  isFireFed: boolean
  /** It is late enough to go to bed. */
  isLate: boolean
  /** Who isn't in bed in an hour falls asleep. */
  isLastCall: boolean
  words: Words
}>

/**
 * Tells the host in a corner that their friend is gone, and with what they or
 * somebody else can come in, and everybody who waits to check out, or has just
 * done so, that the storm has got into a room or one is repaired, what the handyman has to say, what the health inspector finds, that the clocks
 * went back, that somebody new is at the desk or something fell down in the hallway, that there is a skunk, what a wedding needs, what a fire is good for that was just fed, and that they can go to bed. It is there without any news too, or the
 * first wouldn't be read out.
 */
export const News = ({
  news,
  friend,
  checkingOut,
  luggageDown,
  taxiWaits,
  isNewAtDesk,
  skunkIn,
  isFedUpAtDesk,
  isShoeWaitedFor,
  isMotherWaitedFor,
  isMotherOnFloor,
  isLobbyWaitedIn,
  bob,
  isEatenInKitchen,
  checkedOut,
  stormGotInto,
  inspecting,
  inspected,
  isClattering,
  repaired,
  lyle,
  isKitchenNew,
  isBarNew,
  newWing,
  isCellarNew,
  wedding,
  haveClocksGoneBack,
  isFireFed,
  isLate,
  isLastCall,
  words,
}: NewsProps) => (
  <div className="news" aria-live="polite">
    {checkingOut.map((room) => (
      <div key={`to check out: ${room}`} className="note">
        <p>{words.checkingOut(room)}</p>
      </div>
    ))}
    {luggageDown.map((room) => (
      <div key={`luggage: ${room}`} className="note">
        <p>{words.luggageDown(room)}</p>
      </div>
    ))}
    {taxiWaits !== null && (
      <div className="note">
        <p>{words.taxiWaits(taxiWaits)}</p>
      </div>
    )}
    {isNewAtDesk && (
      <div className="note">
        <p>{words.newAtDesk()}</p>
      </div>
    )}
    {skunkIn && (
      <div className="note">
        <p>{words.skunkIn(skunkIn)}</p>
      </div>
    )}
    {isFedUpAtDesk && (
      <div className="note">
        <p>{words.fedUpAtDesk()}</p>
      </div>
    )}
    {isShoeWaitedFor && (
      <div className="note">
        <p>{words.shoeWaitedFor()}</p>
      </div>
    )}
    {isMotherWaitedFor && (
      <div className="note">
        <p>{words.motherWaitedFor()}</p>
      </div>
    )}
    {bob && (
      <div className="note">
        <p>
          {bob === "knocks"
            ? words.bobKnocks()
            : bob === "lies"
              ? words.bobLies()
              : words.bobWrote()}
        </p>
      </div>
    )}
    {isLobbyWaitedIn && (
      <div className="note">
        <p>{words.waitsInLobby()}</p>
      </div>
    )}
    {isEatenInKitchen && (
      <div className="note">
        <p>{words.eatsInKitchen()}</p>
      </div>
    )}
    {isMotherOnFloor && (
      <div className="note">
        <p>{words.motherOnFloor()}</p>
      </div>
    )}
    {checkedOut.map((each) => (
      <div key={each.room} className="note">
        <p>{words.checkedOut(each)}</p>
      </div>
    ))}
    {stormGotInto.map((room) => (
      <div key={`storm: ${room}`} className="note">
        <p>{words.stormGotInto(room)}</p>
      </div>
    ))}
    {inspecting && (
      <div className="note">
        <p>{words.inspecting(inspecting)}</p>
      </div>
    )}
    {inspected && (
      <div className="note">
        <p>{words.inspected(inspected)}</p>
      </div>
    )}
    {isClattering && (
      <div className="note">
        <p>{words.clatter()}</p>
      </div>
    )}
    {repaired.map((room) => (
      <div key={`repaired: ${room}`} className="note">
        <p>{words.repaired(room)}</p>
      </div>
    ))}
    {lyle && (
      <div className="note">
        <p>{words.lyleExcuse(lyle)}</p>
      </div>
    )}
    {newWing && (
      <div className="note">
        <p>{newWing === "floor" ? words.floorNew() : words.wingNew()}</p>
      </div>
    )}
    {isKitchenNew && (
      <div className="note">
        <p>{words.kitchenNew()}</p>
      </div>
    )}
    {isBarNew && (
      <div className="note">
        <p>{words.barNew()}</p>
      </div>
    )}
    {isCellarNew && (
      <div className="note">
        <p>{words.cellarNew()}</p>
      </div>
    )}
    {wedding && (
      <div className="note">
        <p>{words.wedding(wedding)}</p>
      </div>
    )}
    {haveClocksGoneBack && (
      <div className="note">
        <p>{words.clocksBack()}</p>
      </div>
    )}
    {isFireFed && (
      <div className="note">
        <p>{words.fireFed()}</p>
      </div>
    )}
    {isLate && (
      <div className="note">
        <p>{words.bedtime()}</p>
      </div>
    )}
    {isLastCall && (
      <div className="note">
        <p>{words.lastCall()}</p>
      </div>
    )}
    {news && (
      <div className="note">
        <p>{words.friend(news.kind, friend)}</p>
        {"code" in news && (
          <>
            {!news.isFindable && <p>{words.menu("notFindable")}</p>}
            <div className="way-in">
              <Code words={words} code={news.code} />
              <CopyLink words={words} code={news.code} isInGame />
            </div>
          </>
        )}
      </div>
    )}
  </div>
)
