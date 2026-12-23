import type { FriendNews } from "@/src/session/room"
import { Code, CopyLink } from "./Invite"
import type { CheckedOut, Words } from "./words"

type NewsProps = Readonly<{
  news: FriendNews | null
  /** The friend's name, or nothing. */
  friend: string
  /** The rooms of those who wait to. */
  checkingOut: readonly string[]
  checkedOut: readonly CheckedOut[]
  words: Words
}>

/**
 * Tells the host in a corner that their friend is gone, and with what they or
 * somebody else can come in, and everybody who waits to check out, or has just
 * done so. It is there without any news too, or the first wouldn't be read out.
 */
export const News = ({
  news,
  friend,
  checkingOut,
  checkedOut,
  words,
}: NewsProps) => (
  <div className="news" aria-live="polite">
    {checkingOut.map((room) => (
      <div key={`to check out: ${room}`} className="note">
        <p>{words.checkingOut(room)}</p>
      </div>
    ))}
    {checkedOut.map((each) => (
      <div key={each.room} className="note">
        <p>{words.checkedOut(each)}</p>
      </div>
    ))}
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
