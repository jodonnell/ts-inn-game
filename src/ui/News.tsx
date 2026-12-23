import type { FriendNews } from "@/src/session/room"
import { Code, CopyLink } from "./Invite"
import type { CheckedOut, Words } from "./words"

type NewsProps = Readonly<{
  news: FriendNews | null
  /** The friend's name, or nothing. */
  friend: string
  checkedOut: readonly CheckedOut[]
  /** It is late enough to go to bed. */
  isLate: boolean
  words: Words
}>

/**
 * Tells the host in a corner that their friend is gone, and with what they or
 * somebody else can come in, and everybody who has just checked out, and that they
 * can go to bed. It is there
 * without any news too, or the first wouldn't be read out.
 */
export const News = ({
  news,
  friend,
  checkedOut,
  isLate,
  words,
}: NewsProps) => (
  <div className="news" aria-live="polite">
    {checkedOut.map((each) => (
      <div key={each.room} className="note">
        <p>{words.checkedOut(each)}</p>
      </div>
    ))}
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
