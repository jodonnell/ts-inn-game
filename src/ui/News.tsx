import type { FriendNews } from "@/src/session/room"
import { Code, CopyLink } from "./Invite"
import type { WeddingNews } from "./hud/news"
import type { CheckedOut, Words } from "./words"

type NewsProps = Readonly<{
  news: FriendNews | null
  /** The friend's name, or nothing. */
  friend: string
  /** The rooms of those who wait to. */
  checkingOut: readonly string[]
  /** The rooms of those who ask for their luggage to be brought down. */
  luggageDown: readonly string[]
  /** Somebody new waits at the desk, for a room. */
  isNewAtDesk: boolean
  /** Where there is a skunk that this player can't see. */
  skunkIn: "street" | "inn" | null
  checkedOut: readonly CheckedOut[]
  /** The rooms that the storm has just got into. */
  stormGotInto: readonly string[]
  /** Something has just fallen down in the hallway. */
  isClattering: boolean
  /** The rooms that are open again since this morning. */
  repaired: readonly string[]
  /** A wedding in the lobby: see hud/news.ts. */
  wedding: WeddingNews | null
  /** It is late enough to go to bed. */
  isLate: boolean
  words: Words
}>

/**
 * Tells the host in a corner that their friend is gone, and with what they or
 * somebody else can come in, and everybody who waits to check out, or has just
 * done so, that the storm has got into a room or one is repaired, that somebody new is
 * at the desk or something fell down in the hallway, that there is a skunk, what a wedding needs, and that they can go to bed. It is there without any news too, or the
 * first wouldn't be read out.
 */
export const News = ({
  news,
  friend,
  checkingOut,
  luggageDown,
  isNewAtDesk,
  skunkIn,
  checkedOut,
  stormGotInto,
  isClattering,
  repaired,
  wedding,
  isLate,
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
    {wedding && (
      <div className="note">
        <p>{words.wedding(wedding)}</p>
      </div>
    )}
    {isLate && (
      <div className="note">
        <p>{words.bedtime()}</p>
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
