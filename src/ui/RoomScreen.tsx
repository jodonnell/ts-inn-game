import type { Menu, MenuView } from "@/src/session/menu"
import type { RoomView } from "@/src/shared/session/room"
import { Sheet } from "./FriendScreens"
import { Code, CopyLink } from "./Invite"
import type { Words } from "./words"

type InRoom = Extract<MenuView, { kind: "room" }>
type Lobby = Extract<RoomView, { kind: "lobby" }>

const lobbyStatus = (
  words: Words,
  { friend, isReady, note, isFindable }: Lobby,
) => {
  if (friend) {
    if (isReady) return words.friend("waitingFor", friend.name)
    return words.friend(friend.isReady ? "isReady" : "isHere", friend.name)
  }
  if (!isFindable) return words.menu("notFindable")
  if (note?.kind === "gone") return words.friend("hasGone", note.name)
  return words.menu(note ? "otherVersion" : "waiting")
}

const statusOf = (words: Words, { role, room, isSaved }: InRoom) => {
  if (room.kind === "lobby") return lobbyStatus(words, room)
  if (room.kind === "failed") return words.problem(room.problem, isSaved)
  if (room.isBack) return words.menu("comingBack")
  return words.menu(role === "host" ? "opening" : "connecting")
}

/** The code, and the link with it, for the host to send to their friend. */
const Invite = ({ words, code }: Readonly<{ words: Words; code: string }>) => (
  <div className="invite">
    <p>{words.menu("share")}</p>
    <Code words={words} code={code} />
    <CopyLink words={words} code={code} />
  </div>
)

const readyMark = (words: Words, isReady: boolean) => (
  <small>{isReady ? `✓ ${words.menu("ready")}` : words.menu("notReady")}</small>
)

const Players = ({
  words,
  lobby: { name, friend, isReady },
}: Readonly<{ words: Words; lobby: Lobby }>) => {
  const you = words.menu("you")
  return (
    <ul className="players">
      <li data-ready={isReady}>
        <span>
          {name && <b>{name}</b>} <i>{name ? `(${you})` : you}</i>
        </span>
        {friend && readyMark(words, isReady)}
      </li>
      {friend && (
        <li data-ready={friend.isReady}>
          <b>{friend.name || words.menu("someone")}</b>
          {readyMark(words, friend.isReady)}
        </li>
      )}
    </ul>
  )
}

/** A room from when it opens, or is looked for, until the game starts. */
export const RoomScreen = ({
  words,
  menu,
  view,
}: Readonly<{ words: Words; menu: Menu; view: InRoom }>) => {
  const { role, room } = view
  const hasFailed = room.kind === "failed"
  /** There is no room to try again, as the host ended the game. */
  const isOver = hasFailed && room.problem === "gameOver"
  return (
    <Sheet title={words.menu(isOver ? "over" : hasFailed ? "failed" : "room")}>
      {room.kind === "lobby" && role === "host" && (
        <Invite words={words} code={room.code} />
      )}
      {/* Always the same one, as screen readers tell only of what changes. */}
      <p key="status" className="status" role="status">
        {statusOf(words, view)}
      </p>
      {room.kind === "lobby" && (
        <>
          <Players words={words} lobby={room} />
          {room.begins !== undefined && (
            <p>{words.menu(room.begins ? "fromSaturday" : "fromFriday")}</p>
          )}
          <button
            type="button"
            className="primary ready"
            data-focus={role === "guest" ? true : undefined}
            aria-pressed={room.isReady}
            disabled={!room.friend}
            onClick={() => menu.setReady(!room.isReady)}
          >
            {words.menu("ready")}
          </button>
        </>
      )}
      {hasFailed && !isOver && (
        <button
          type="button"
          className="primary"
          data-focus
          onClick={menu.tryAgain}
        >
          {words.menu(room.problem === "otherVersion" ? "reload" : "tryAgain")}
        </button>
      )}
      <button
        type="button"
        className={isOver ? "primary" : "quiet"}
        data-focus={isOver ? true : undefined}
        onClick={hasFailed ? menu.goToMain : menu.goBack}
      >
        {words.menu(hasFailed ? "toMain" : "leave")}
      </button>
    </Sheet>
  )
}
