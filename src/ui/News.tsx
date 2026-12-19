import type { FriendNews } from "@/src/session/room"
import { Code, CopyLink } from "./Invite"
import type { Words } from "./words"

type NewsProps = Readonly<{
  news: FriendNews | null
  /** The friend's name, or nothing. */
  friend: string
  words: Words
}>

/**
 * Tells the host in a corner that their friend is gone, and with what they or
 * somebody else can come in. It is there without any news too, or the first
 * wouldn't be read out.
 */
export const News = ({ news, friend, words }: NewsProps) => (
  <div className="news" aria-live="polite">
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
